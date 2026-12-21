const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, AttachmentBuilder, MessageFlags } = require("discord.js")
const { JsonDatabase } = require("wio.db")

const dbe = new JsonDatabase({ databasePath: "./json/emojis.json" })
const dc = new JsonDatabase({ databasePath: "./json/carrinho.json" })
const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" })
const db = new JsonDatabase({ databasePath: "./json/produtos.json" })
const dbep = new JsonDatabase({ databasePath: "./json/emojisGlob.json" })

const Pagamentos = require("../../Functions/Pagamentos")
const KavroPay = require("../../Functions/KavroPay")
const { paymentMP, paymentKavroPay, paymentNubank, formatValor } = require("../../Functions/GerenciarChekout")
const { gerarPayloadPix } = require("../../Functions/PixEstatico")
const { bloquearBanco, enviarProduto, deleteMessages } = require("../../Functions/CarrinhoAprovado")
const { qrGenerator } = require("../../Lib/QRCodeLib")
const ImapPixMonitor = require("../../Functions/ImapPixMonitor")

// Guarda os pollings ativos por canal para nunca deixar dois rodando no mesmo carrinho.
const pollings = new Map()

function contarPendentesMesmoValor(valor, ignorarCanalId) {
    try {
        const dados = dc.toJSON() || {}
        return Object.entries(dados).filter(([id, cart]) => {
            if (!cart || id === ignorarCanalId) return false
            if (cart.status !== "esperando2") return false
            if (String(cart.gateway || "") !== "imap") return false
            return Math.abs(Number(cart.valor) - Number(valor)) <= 0.009
        }).length
    } catch {
        return 0
    }
}

function calcularValor(produto, canalId) {
    const qtd = Number(dc.get(`${canalId}.quantidade`) || 1)
    let total = Number(produto.preco) * qtd
    if (dc.get(`${canalId}.cupom`) !== "nenhum") {
        total = total * (1 - Number(dc.get(`${canalId}.desconto`) || 0) / 100)
    }
    return total.toFixed(2)
}

function getBankNameFromCode(bankCode) {
    const ispbCodes = {
        "31872495": "Banco C6 S.A.",
        "10573521": "Mercadopago.com Representações Ltda.",
        "00416968": "Banco Inter S.A.",
        "22896431": "PicPay Serviços S.A.",
        "18236120": "Nu Pagamentos S.A.",
        "10264663": "BancoSeguro S.A.",
        "60746948": "Banco Bradesco S.A.",
        "90400888": "Banco Santander (Brasil) S.A.",
        "00360305": "Caixa Econômica Federal",
        "00000000": "Banco do Brasil S.A.",
        "34177793": "Itaú Unibanco S.A.",
    }
    return ispbCodes[bankCode] || null
}

function bancoPorEndToEnd(endToEndId) {
    if (!endToEndId) return null
    const codigo = String(endToEndId).substring(1, 9)
    return getBankNameFromCode(codigo) || `Código do Banco: ${codigo}`
}

function pararPolling(canalId) {
    const atual = pollings.get(canalId)
    if (atual) {
        clearInterval(atual)
        pollings.delete(canalId)
    }
}

function bancoBloqueado(nomeBanco) {
    const lista = dbc.get("pagamentos.blockbank") || []
    if (!Array.isArray(lista) || !nomeBanco) return false
    return lista.some(termo => String(nomeBanco).toLowerCase().includes(String(termo).toLowerCase()))
}

async function fecharPorInatividade(interaction) {
    const canalId = interaction.channel.id
    if (dc.get(`${canalId}.status`) !== "esperando2") return

    // Nunca fechar carrinho pago: re-consulta o gateway/IMAP ANTES de encerrar por inatividade.
    // Se estiver pago, libera a entrega em vez de fechar.
    try {
        const metodo = dc.get(`${canalId}.gateway`) || Pagamentos.getMetodo()
        const gatewayId = dc.get(`${canalId}.gateway_id`)

        if (metodo === "imap") {
            const cart = dc.get(canalId) || {}
            const resultado = await ImapPixMonitor.confirmarPagamento(cart, {
                canalId,
                pendentesMesmoValor: contarPendentesMesmoValor(Number(cart.valor) || 0, canalId),
            }).catch(() => null)
            if (resultado?.ok && resultado.pix) {
                const banco = resultado.pix.bancoNome ? `Pix (${resultado.pix.bancoNome})` : "Pix (IMAP)"
                await liberarEntrega(interaction, { id: gatewayId, imap: resultado.pix }, banco, metodo)
                return
            }
        } else if (gatewayId && metodo !== "nubank") {
            if (metodo === "kavropay") {
                const status = await KavroPay.consultarStatus(gatewayId).catch(() => null)
                if (KavroPay.estaPago(status)) {
                    const cobranca = await KavroPay.consultarCobranca(gatewayId).catch(() => null)
                    const banco = bancoPorEndToEnd(cobranca?.end_to_end_id || cobranca?.endToEndId) || "Pix (KavroPay)"
                    await liberarEntrega(interaction, { ...cobranca, id: gatewayId }, banco, metodo)
                    return
                }
            } else if (metodo === "mercadopago") {
                try {
                    const { MercadoPagoConfig, Payment } = require("mercadopago")
                    const client = new MercadoPagoConfig({ accessToken: `${dbc.get("pagamentos.acess_token")}` })
                    const doc = await new Payment(client).get({ id: gatewayId }).catch(() => null)
                    if (doc?.status === "approved") {
                        const banco = doc?.point_of_interaction?.transaction_data?.bank_info?.payer?.long_name || "Banco não informado"
                        if (bancoBloqueado(banco)) {
                            await bloquearBanco(interaction, { data: doc }, banco)
                            return
                        }
                        await liberarEntrega(interaction, { data: doc }, banco, metodo)
                        return
                    }
                } catch (error) {
                    console.warn("[inatividade] Falha ao reconsultar Mercado Pago:", error?.message || error)
                }
            }
        }
    } catch (error) {
        console.error("[inatividade] Erro ao reconsultar pagamento antes de fechar:", error?.message || error)
    }

    // Re-checa o status (a reconsulta acima pode ter aprovado o carrinho).
    if (dc.get(`${canalId}.status`) !== "esperando2") return

    dc.set(`${canalId}.status`, "inatividade")
    pararPolling(canalId)

    const cliente = interaction.guild.members.cache.get(dc.get(`${canalId}.user`))

    if (cliente) {
        if (dbc.get("canais.sistema_carrinho") === "ON") {
            const embedLog = new EmbedBuilder()
                .setAuthor({ name: "❌ Carrinho fechado!", iconURL: interaction.guild.iconURL({}) })
                .setColor("Red")
                .setDescription(`- O usuário ${cliente} (${cliente.user.username}) teve o carrinho fechado por inatividade.`)
                .setThumbnail(cliente.user.displayAvatarURL({}))
                .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({}) })
                .setTimestamp()

            const canalLogs = interaction.guild.channels.cache.get(dbc.get("canais.vendas_privado"))
            if (canalLogs) canalLogs.send({ embeds: [embedLog] }).catch(() => {})
        }

        const embedCliente = new EmbedBuilder()
            .setAuthor({ name: "❌ Carrinho fechado", iconURL: cliente.user.displayAvatarURL({}) })
            .setColor("Red")
            .setDescription(`Olá ${cliente} <:nl_wave:1583987121532698745>.\n- Seu carrinho foi fechado por inatividade!`)
            .setThumbnail(cliente.user.displayAvatarURL({}))
            .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({}) })
            .setTimestamp()

        cliente.send({ embeds: [embedCliente] }).catch(() => {})
    }

    setTimeout(() => interaction.channel.delete().catch(() => {}), 1000)
}

function linhaDoTempoPagamento(interaction, produto, valor) {
    let valorTotal = `R$${Number(produto.preco * dc.get(`${interaction.channel.id}.quantidade`)).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    if (dc.get(`${interaction.channel.id}.cupom`) !== "nenhum") {
        valorTotal = `~~R$${Number(produto.preco * dc.get(`${interaction.channel.id}.quantidade`)).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}~~ **R$${Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}**\n- Cupom usado: **${dc.get(`${interaction.channel.id}.cupom`)}** (**${dc.get(`${interaction.channel.id}.desconto`)}%** de desconto).`
    }
    return valorTotal
}

function botoesPagamento(interaction) {
    return new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setStyle(2)
                .setCustomId("cpc")
                .setLabel("Pix Copia e Cola")
                .setEmoji(dbep.get("32")),
            new ButtonBuilder()
                .setStyle(2)
                .setCustomId("qrc")
                .setLabel("Qr Code")
                .setEmoji(dbep.get("33")),
            new ButtonBuilder()
                .setStyle(4)
                .setCustomId(`${interaction.channel.id}_cancelarcarrinho`)
                .setLabel("Fechar")
                .setEmoji(dbep.get("37"))
        )
}

async function gerarQr(payload) {
    try {
        const qr = new qrGenerator({ imagePath: null })
        const resultado = await qr.generate(payload)
        if (resultado.status !== "success") return null
        return new AttachmentBuilder(Buffer.from(resultado.response, "base64"), { name: "payment.png" })
    } catch (error) {
        console.error("[Pagamento] Falha ao gerar QR Code:", error)
        return null
    }
}

async function liberarEntrega(interaction, doc, banco, metodo) {
    const canalId = interaction.channel.id
    pararPolling(canalId)
    if (dc.get(`${canalId}.status`) === "aprovado") return
    dc.set(`${canalId}.status`, "aprovado")
    dc.set(`${canalId}.banco`, banco)
    await deleteMessages(interaction)
    await enviarProduto(interaction, doc, banco, metodo)
}

async function iniciarPagamento(interaction) {
    const canalId = interaction.channel.id
    const msg = await interaction.update({ embeds: [], components: [], content: `${dbe.get("16")} | Um momento, estou processando...` })

    const painel = dc.get(`${canalId}.painel`)
    const pd = db.get(`${painel}`)
    const produto = pd?.produtos?.find(a => a.nome === dc.get(`${canalId}.produto`))

    if (!produto) {
        return msg.edit({ content: `${dbe.get("13")} | Produto não encontrado. Feche o carrinho e abra novamente.`, embeds: [], components: [] })
    }

    if (!Pagamentos.sistemaLigado()) {
        return msg.edit({ content: `${dbe.get("13")} | O sistema de vendas está desligado.`, embeds: [], components: [] })
    }

    const metodo = Pagamentos.getMetodo()
    const valor = calcularValor(produto, canalId)

    dc.set(`${canalId}.gateway`, metodo)
    dc.set(`${canalId}.valor`, Number(valor))
    dc.set(`${canalId}.forma`, "pix")

    const anterior = dc.get(`${canalId}.gateway_id`)
    if (anterior && dc.get(`${canalId}.metodo_anterior`) === metodo && metodo !== "nubank" && metodo !== "imap") {
        // Evita duplicar cobrança quando o usuário clica duas vezes em Pix.
        let pago = false
        if (metodo === "kavropay") {
            const statusAnterior = await KavroPay.consultarStatus(anterior).catch(() => null)
            pago = KavroPay.estaPago(statusAnterior)
        } else if (metodo === "mercadopago") {
            try {
                const { MercadoPagoConfig, Payment } = require("mercadopago")
                const client = new MercadoPagoConfig({ accessToken: `${dbc.get("pagamentos.acess_token")}` })
                const anteriorDoc = await new Payment(client).get({ id: anterior })
                pago = anteriorDoc?.status === "approved"
                if (pago) {
                    const bancoAnterior = anteriorDoc?.point_of_interaction?.transaction_data?.bank_info?.payer?.long_name || "Banco não informado"
                    if (bancoBloqueado(bancoAnterior)) {
                        await bloquearBanco(interaction, { data: anteriorDoc }, bancoAnterior)
                        return
                    }
                    return liberarEntrega(interaction, { data: anteriorDoc }, bancoAnterior, metodo)
                }
            } catch (error) {
                console.warn("[pagamento] Não foi possível reaproveitar o pagamento anterior:", error?.message || error)
            }
        }
        if (pago) return liberarEntrega(interaction, { id: anterior }, "Pix", metodo)
    }

    let pagamento
    if (metodo === "mercadopago") {
        pagamento = await paymentMP(interaction, msg, produto, valor)
    } else if (metodo === "kavropay") {
        pagamento = await paymentKavroPay(interaction, msg, produto, valor)
    } else if (metodo === "imap") {
        // IMAP: gera Pix estático (chave do IMAP) e confirma por e-mail
        try {
            const chave = String(dbc.get("pagamentos.imap.chave") || dbc.get("pagamentos.nubank.chave") || dbc.get("pagamentos.semiauto.chave") || "").trim()
            if (!chave) {
                await msg.edit({ content: `${dbe.get("13")} | Chave Pix do IMAP não configurada. Configure em /config > Pagamentos > IMAP.`, embeds: [], components: [] })
                return
            }
            await msg.edit({ content: `${dbe.get("16")} | Gerando pagamento...` })
            const txid = String(interaction.channel.id).replace(/\D/g, "").slice(0, 25) || "PEDIDO"
            const copiaECola = gerarPayloadPix({
                chave,
                nome: dbc.get("pagamentos.imap.nome") || dbc.get("pagamentos.nubank.nome") || interaction.guild.name,
                cidade: dbc.get("pagamentos.imap.cidade") || dbc.get("pagamentos.nubank.cidade") || "SAO PAULO",
                valor: Number(valor),
                txid,
            })
            pagamento = { data: { pix_copy_paste: copiaECola, id: txid, valor: Number(valor), produto: produto.nome, quantidade: dc.get(`${interaction.channel.id}.quantidade`) || 1 } }
        } catch (err) {
            console.error("[IMAP] Erro ao gerar cobrança:", err?.message || err)
            await msg.edit({ content: `${dbe.get("13")} | Erro ao gerar Pix para o modo IMAP.`, embeds: [], components: [] }).catch(() => {})
            return
        }
    } else {
        pagamento = await paymentNubank(interaction, msg, produto, valor)
    }

    if (!pagamento || pagamento === "error" || !pagamento.data) return

    const dados = pagamento.data
    const copiaECola = metodo === "mercadopago"
        ? dados?.point_of_interaction?.transaction_data?.qr_code
        : (dados.pix_copy_paste || dados.copiaECola)

    if (!copiaECola) {
        return msg.edit({ content: `${dbe.get("13")} | O gateway não retornou o código Pix. Tente novamente.`, embeds: [], components: [] })
    }

    const gatewayId = metodo === "mercadopago" ? dados.id : (dados.id || dados.txid)
    dc.set(`${canalId}.gateway_id`, gatewayId)
    dc.set(`${canalId}.metodo_anterior`, metodo)
    dc.set(`${canalId}.pix_payload`, copiaECola)
    dc.set(`${canalId}.status`, "esperando2")

    const attachment = await gerarQr(copiaECola)

    // Tela de pagamento
    const valorTotal = linhaDoTempoPagamento(interaction, produto, valor)

    if (metodo === "nubank") {
        const embed = new EmbedBuilder()
            .setAuthor({ name: `Carrinho de ${interaction.user.displayName}.`, iconURL: interaction.user.displayAvatarURL({}) })
            .setColor(dbc.get("color"))
            .setTimestamp()
            .setFooter({ text: "Após pagar, envie o comprovante no chat!", iconURL: interaction.guild.iconURL({}) })
            .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Pague o valor total via Pix. Após pagar, envie o comprovante aqui para um **ADM** aprovar o carrinho.`)
            .addFields(
                { name: "Detalhes do Carrinho:", value: `\`${dc.get(`${canalId}.quantidade`)}x\` __${produto.nome}__ | ${valorTotal}` }
            )
            .setThumbnail(interaction.guild.iconURL({}))

        const cargoStaff = interaction.guild.roles.cache.get(dbc.get("canais.cargo_staff"))
        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setStyle(1)
                    .setCustomId(`${canalId}_mostrarchave`)
                    .setLabel("Pix Copia e Cola")
                    .setEmoji(dbep.get("6")),
                new ButtonBuilder()
                    .setStyle(1)
                    .setCustomId(`${canalId}_mostrarqrcode`)
                    .setLabel("QR Code")
                    .setEmoji(dbep.get("38")),
                new ButtonBuilder()
                    .setStyle(1)
                    .setCustomId(`${canalId}_aprovarpedido`)
                    .setLabel("Aprovar Carrinho")
                    .setEmoji(dbep.get("38")),
                new ButtonBuilder()
                    .setStyle(4)
                    .setCustomId(`${canalId}_cancelarcarrinho`)
                    .setLabel("Fechar")
                    .setEmoji(dbep.get("37"))
            )

        setTimeout(() => {
            if (dc.get(`${canalId}.gateway_id`) !== gatewayId) return
            fecharPorInatividade(interaction).catch(() => {})
        }, 30 * 60 * 1000)

        return msg.edit({ content: `${interaction.user}${cargoStaff ? ` | ${cargoStaff}` : ""}`, embeds: [embed], components: [row] })
    }

    const descricaoAuto = metodo === "imap"
        ? `Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Pague o valor total via Pix. A confirmação será **automática** quando o e-mail de \"Pix recebido\" chegar na caixa IMAP configurada.\n- Se não confirmar automaticamente, a equipe pode usar **Aprovar (Staff)**.`
        : `Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Pague o valor total. O carrinho será aprovado automaticamente após a confirmação do Pix.`

    const embed = new EmbedBuilder()
        .setAuthor({ name: `Carrinho de ${interaction.user.displayName}.`, iconURL: interaction.user.displayAvatarURL({}) })
        .setColor(dbc.get("color"))
        .setTimestamp()
        .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({}) })
        .setDescription(descricaoAuto)
        .addFields(
            { name: "Detalhes do Carrinho:", value: `\`${dc.get(`${canalId}.quantidade`)}x\` __${produto.nome}__ | ${valorTotal}` }
        )
        .setThumbnail(interaction.guild.iconURL({}))

    const row = botoesPagamento(interaction)
    if (metodo === "imap") {
        row.addComponents(
            new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`${canalId}_aprovarpedido`)
                .setLabel("Aprovar (Staff)")
                .setEmoji(dbep.get("38"))
        )
    }
    const mensagem = await msg.edit({ content: `${interaction.user}`, embeds: [embed], components: [row] })

    const coletor = mensagem.createMessageComponentCollector({ componentType: 2 })
    coletor.on("collect", async botao => {
        if (botao.user.id !== interaction.user.id) {
            return botao.reply({ content: "Só o dono do carrinho pode usar esses botões.", flags: MessageFlags.Ephemeral }).catch(() => {})
        }
        if (botao.customId === "cpc") {
            await botao.reply({ content: `\`\`\`\n${copiaECola}\n\`\`\``, flags: MessageFlags.Ephemeral })
        }
        if (botao.customId === "qrc") {
            if (!attachment) return botao.reply({ content: "QR Code indisponível, use o Pix Copia e Cola.", flags: MessageFlags.Ephemeral })
            await botao.reply({ files: [attachment], flags: MessageFlags.Ephemeral })
        }
    })

    // Inatividade (IMAP ganha janela maior por atraso de e-mail)
    setTimeout(() => {
        if (dc.get(`${canalId}.gateway_id`) !== gatewayId) return
        fecharPorInatividade(interaction).catch(() => {})
    }, metodo === "imap" ? 30 * 60 * 1000 : 10 * 60 * 1000)

    // Polling
    pararPolling(canalId)

    if (metodo === "mercadopago") {
        const token = dbc.get("pagamentos.acess_token")
        const intervalo = setInterval(async () => {
            const statusAtual = String(dc.get(`${canalId}.status`) || "").toLowerCase()
            if (["cancelado", "inatividade", "aprovado", "banco_bloqueado"].includes(statusAtual)) {
                pararPolling(canalId)
                return
            }

            try {
                const { MercadoPagoConfig, Payment } = require("mercadopago")
                const client = new MercadoPagoConfig({ accessToken: `${token}` })
                const payment = new Payment(client)
                const doc = await payment.get({ id: gatewayId })
                if (doc.status !== "approved") return

                const longName = doc?.point_of_interaction?.transaction_data?.bank_info?.payer?.long_name || "Banco não informado"

                if (bancoBloqueado(longName)) {
                    pararPolling(canalId)
                    await bloquearBanco(interaction, { data: doc }, longName)
                    return
                }

                await liberarEntrega(interaction, { data: doc }, longName, metodo)
            } catch (error) {
                if (error?.status === 404 || error?.message?.includes("not found")) return
                console.error("[MercadoPago] Erro no polling:", error?.message || error)
            }
        }, 5000)

        pollings.set(canalId, intervalo)
        return
    }

    if (metodo === "kavropay") {
        const intervalo = setInterval(async () => {
            const statusAtual = String(dc.get(`${canalId}.status`) || "").toLowerCase()
            if (["cancelado", "inatividade", "aprovado"].includes(statusAtual)) {
                pararPolling(canalId)
                return
            }

            try {
                const status = await KavroPay.consultarStatus(gatewayId)

                if (KavroPay.estaPago(status)) {
                    const cobranca = await KavroPay.consultarCobranca(gatewayId).catch(() => null)
                    const banco = bancoPorEndToEnd(cobranca?.end_to_end_id || cobranca?.endToEndId) || "Pix (KavroPay)"
                    await liberarEntrega(interaction, { ...cobranca, id: gatewayId }, banco, metodo)
                    return
                }

                if (KavroPay.estaExpirado(status)) {
                    pararPolling(canalId)
                    dc.set(`${canalId}.status`, "cancelado")
                    if (dc.get(`${canalId}.status`) === "cancelado") {
                        interaction.channel.send({ content: `${dbe.get("13")} | O Pix expirou. Gere um novo pagamento se ainda quiser comprar.` }).catch(() => {})
                    }
                }
            } catch (error) {
                console.error("[KavroPay] Erro no polling:", error.message)
            }
        }, 3000)

        pollings.set(canalId, intervalo)
        return
    }

    if (metodo === "imap") {
        const intervalo = setInterval(async () => {
            const statusAtual = String(dc.get(`${canalId}.status`) || "").toLowerCase()
            if (["cancelado", "inatividade", "aprovado", "banco_bloqueado"].includes(statusAtual)) {
                pararPolling(canalId)
                return
            }

            try {
                const cart = dc.get(canalId) || {}
                const resultado = await ImapPixMonitor.confirmarPagamento(cart, {
                    canalId,
                    pendentesMesmoValor: contarPendentesMesmoValor(Number(cart.valor) || 0, canalId),
                })

                if (!resultado?.ok || !resultado.pix) return

                const banco = resultado.pix.bancoNome ? `Pix (${resultado.pix.bancoNome})` : "Pix (IMAP)"
                await liberarEntrega(interaction, { id: gatewayId, imap: resultado.pix }, banco, metodo)
            } catch (error) {
                console.error("[IMAP] Erro no polling:", error?.message || error)
            }
        }, 15000)

        pollings.set(canalId, intervalo)
    }
}

module.exports = {
    name: "interactionCreate",
    // Exposto para reconciliação periódica (recuperar pagamentos se polling se perder, ex.: restart).
    liberarEntrega,
    pararPolling,
    bancoBloqueado,
    bancoPorEndToEnd,
    run: async (interaction) => {
        if (!interaction.isButton() || !interaction.customId.endsWith("_pagarpix")) return

        try {
            await iniciarPagamento(interaction)
        } catch (error) {
            console.error("[pagamento] Erro ao iniciar pagamento:", error)
            const resposta = { content: `${dbe.get("13")} | Ocorreu um erro ao gerar o pagamento. Tente novamente.`, embeds: [], components: [] }
            if (interaction.deferred || interaction.replied) {
                await interaction.editReply(resposta).catch(() => {})
            } else {
                await interaction.reply({ ...resposta, flags: MessageFlags.Ephemeral }).catch(() => {})
            }
        }
    },
}
