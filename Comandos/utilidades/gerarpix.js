const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ApplicationCommandType, ApplicationCommandOptionType, AttachmentBuilder, MessageFlags } = require("discord.js")
const { JsonDatabase } = require("wio.db")
const Discord = require("discord.js")

const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" })
const dbe = new JsonDatabase({ databasePath: "./json/emojis.json" })
const dbep = new JsonDatabase({ databasePath: "./json/emojisGlob.json" })
const dbp = new JsonDatabase({ databasePath: "./json/perms.json" })

const { sendMessagePixGerado, sendMessagePixCancelado, formatValor, sendMessagePixExpirado, sendMessagePixSucesso, sendMessagePixBlocked } = require("../../Functions/GerarPix")
const Pagamentos = require("../../Functions/Pagamentos")
const KavroPay = require("../../Functions/KavroPay")
const { gerarPayloadPix } = require("../../Functions/PixEstatico")
const ImapPixMonitor = require("../../Functions/ImapPixMonitor")

const EXPIRACAO_MS = 1000 * 60 * 20

module.exports = {
    name: "gerar",
    description: "🤖 | Gere uma cobrança",
    type: ApplicationCommandType.ChatInput,
    options: [
        {
            name: "pix",
            description: "🤖 | Gere uma cobrança",
            type: ApplicationCommandOptionType.Subcommand,
            options: [
                {
                    name: "valor",
                    description: "Valor da cobrança",
                    type: ApplicationCommandOptionType.String,
                    required: true
                }
            ]
        }
    ],

    run: async (client, interaction) => {
        if (interaction.options.getSubcommand() !== "pix") return

        if (interaction.user.id !== dbp.get(`${interaction.user.id}`)) {
            return interaction.reply({ flags: MessageFlags.Ephemeral, content: `${dbe.get("13")} | Você não tem permissão para usar este comando!` })
        }

        const canalLogs = interaction.guild.channels.cache.get(dbc.get("canais.vendas_privado"))
        if (!canalLogs) return interaction.reply({ flags: MessageFlags.Ephemeral, content: `${dbe.get("13")} | Canal de logs inválido! Configure em **/painel bot** → Gerenciar Financeiro → Vendas Privadas.` })

        const metodo = Pagamentos.getMetodo()

        const valorStr = interaction.options.getString("valor").trim().replace(",", ".")
        if (isNaN(valorStr) || Number(valorStr) <= 0) {
            return interaction.reply({ flags: MessageFlags.Ephemeral, content: `${dbe.get("13")} | Valor inválido! Informe um número maior que 0: ex. \`3.27\`.` })
        }
        const valor = Number(valorStr).toFixed(2)

        let status = "aguardando"

        await interaction.deferReply().catch(() => {})

        try {
            await sendMessagePixGerado(interaction, valor)
        } catch (error) {
            console.error("[gerarpix] Erro ao enviar log do pix:", error)
        }

        const time = Math.floor((Date.now() + EXPIRACAO_MS) / 1000)

        const embedSolicitacao = new EmbedBuilder()
            .setAuthor({ name: `Solicitação de pagamento.`, iconURL: interaction.user.displayAvatarURL() })
            .setThumbnail(interaction.guild.iconURL())
            .setDescription(`- O usuário ${interaction.user} gerou um pix e está fazendo uma solicitação de pagamento. Deseja pagar?`)
            .setFields(
                { name: `Valor:`, value: `R$${await formatValor(valor)}`, inline: true },
                { name: `Método:`, value: `\`${Pagamentos.getNome(metodo)}\``, inline: true },
                { name: `Expira em:`, value: `<t:${time}:f> (<t:${time}:R>)`, inline: true }
            )

        const rowSolicitacao = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setStyle(1).setCustomId("gp_pagar").setLabel("Realizar Pagamento").setEmoji(dbep.get("9")),
            new ButtonBuilder().setStyle(2).setCustomId("gp_cancelar").setLabel("Cancelar").setEmoji(dbep.get("37"))
        )

        const msgSolicitacao = await interaction.editReply({ embeds: [embedSolicitacao], components: [rowSolicitacao] })

        const expirarSolicitacao = setTimeout(() => {
            if (status === "aguardando") {
                status = "expirado"
                sendMessagePixExpirado(interaction, valor).catch(() => {})
                msgSolicitacao.delete().catch(() => {})
                interaction.channel.send({ content: `${dbe.get("13")} | Solicitação de pagamento expirada!` }).catch(() => {})
            }
        }, EXPIRACAO_MS)

        const coletorExterno = msgSolicitacao.createMessageComponentCollector({
            componentType: Discord.ComponentType.Button,
        })

        coletorExterno.on("collect", async (i) => {
            if (i.user.id !== interaction.user.id) {
                return i.reply({ content: `${dbe.get("13")} | Só ${interaction.user} pode interagir aqui!`, flags: MessageFlags.Ephemeral }).catch(() => {})
            }

            if (i.customId === "gp_cancelar") {
                status = "cancelado"
                clearTimeout(expirarSolicitacao)
                coletorExterno.stop()
                sendMessagePixCancelado(i, valor).catch(() => {})
                await i.update({ embeds: [], components: [], content: `${dbe.get("13")} | Pix cancelado!` }).catch(() => {})
                setTimeout(() => { msgSolicitacao.delete().catch(() => {}) }, 30000)
                return
            }

            if (i.customId !== "gp_pagar") return

            status = "pagando"
            clearTimeout(expirarSolicitacao)
            coletorExterno.stop()

            const msgPagamento = await i.update({
                embeds: [],
                components: [],
                content: `${dbe.get("16")} | Aguarde, gerando pagamento...`,
                fetchReply: true,
            }).catch(() => null)

            if (!msgPagamento) return

            try {
                if (metodo === "mercadopago") {
                    await _fluxoMercadoPago(i, msgPagamento, valor)
                } else if (metodo === "kavropay") {
                    await _fluxoKavroPay(i, msgPagamento, valor)
                } else if (metodo === "imap") {
                    await _fluxoImap(i, msgPagamento, valor)
                } else {
                    await _fluxoNubank(i, msgPagamento, valor)
                }
            } catch (err) {
                console.error("[gerarpix] Erro ao gerar pagamento:", err?.response?.data || err)
                msgPagamento.edit({ content: `${dbe.get("13")} | ${err?.message || "Erro ao gerar pagamento."} Tente novamente.`, embeds: [], components: [] }).catch(() => {})
            }
        })
    }
}

// ═══════════════════════════════════════════════════════════
//  TELA E MONITORAMENTO COMPARTILHADOS
// ═══════════════════════════════════════════════════════════

async function _telaPagamento({ i, msgPag, valor, copiaECola, attachment, intervaloMs, verificar, comReembolso }) {
    let estadoPagamento = "pendente"
    let coletorInterno = null
    let timerExpiracao = null

    const encerrar = () => {
        clearInterval(checkInterval)
        clearTimeout(timerExpiracao)
        if (coletorInterno) coletorInterno.stop()
    }

    const checkInterval = setInterval(async () => {
        if (estadoPagamento !== "pendente") { clearInterval(checkInterval); return }

        try {
            const resultado = await verificar()
            if (!resultado) return

            if (resultado.bloqueado) {
                estadoPagamento = "bloqueado"
                encerrar()
                sendMessagePixBlocked(i, valor, resultado.banco).catch(() => {})
                const embedBloq = new EmbedBuilder()
                    .setColor("Red")
                    .setDescription(`Olá ${i.user}.\n- O banco **${resultado.banco}** está bloqueado. Seu dinheiro foi reembolsado.`)
                msgPag.edit({ content: "", embeds: [embedBloq], components: [] }).catch(() => {})
                return
            }

            if (resultado.pago) {
                estadoPagamento = "aprovado"
                encerrar()
                sendMessagePixSucesso(i, valor, { data: { id: resultado.id } }, comReembolso).catch(() => {})
                msgPag.edit({ content: `<:nl_check:1583987655501152431> | Pagamento aprovado! Obrigado.`, embeds: [], components: [] }).catch(() => {})
            }
        } catch (error) {
            console.warn("[gerarpix] Falha temporária ao consultar status:", error.message)
        }
    }, intervaloMs)

    timerExpiracao = setTimeout(() => {
        if (estadoPagamento === "pendente") {
            estadoPagamento = "expirado"
            encerrar()
            sendMessagePixExpirado(i, valor).catch(() => {})
            msgPag.edit({ content: `${dbe.get("13")} | Pagamento expirado!`, embeds: [], components: [] }).catch(() => {})
        }
    }, EXPIRACAO_MS)

    const time2 = Math.floor((Date.now() + EXPIRACAO_MS) / 1000)

    const embedPag = new EmbedBuilder()
        .setAuthor({ name: `Pagamento Gerado!`, iconURL: i.user.displayAvatarURL() })
        .setColor(dbc.get("color") || "Default")
        .setDescription(`<:nl_wave:1583987121532698745> Olá ${i.user}\n- Seu pagamento foi gerado com sucesso! Efetue o pagamento via PIX abaixo.`)
        .addFields(
            { name: `Valor:`, value: `R$${await formatValor(valor)}`, inline: true },
            { name: `Expira em:`, value: `<t:${time2}:f> (<t:${time2}:R>)`, inline: true }
        )

    const rowPag = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setLabel("Pix Copia e Cola").setEmoji(dbep.get("32")).setCustomId("gp_cpc").setStyle(1),
        new ButtonBuilder().setLabel("Qr Code").setEmoji(dbep.get("33")).setCustomId("gp_qrc").setStyle(1).setDisabled(!attachment),
        new ButtonBuilder().setEmoji(dbep.get("37")).setCustomId("gp_cancelarpix").setStyle(4)
    )

    await msgPag.edit({ content: "", embeds: [embedPag], components: [rowPag] }).catch(() => {})

    coletorInterno = msgPag.createMessageComponentCollector({ componentType: Discord.ComponentType.Button })

    coletorInterno.on("collect", async (i2) => {
        if (i2.user.id !== i.user.id) {
            return i2.reply({ content: `${dbe.get("13")} | Só ${i.user} pode interagir aqui!`, flags: MessageFlags.Ephemeral }).catch(() => {})
        }

        if (i2.customId === "gp_cpc") {
            await i2.reply({ content: `\`\`\`\n${copiaECola}\n\`\`\``, flags: MessageFlags.Ephemeral }).catch(() => {})
        }

        if (i2.customId === "gp_qrc") {
            if (!attachment) {
                return i2.reply({ content: `${dbe.get("13")} | QR Code indisponível. Use o Pix Copia e Cola.`, flags: MessageFlags.Ephemeral }).catch(() => {})
            }
            await i2.reply({ files: [attachment], flags: MessageFlags.Ephemeral }).catch(() => {})
        }

        if (i2.customId === "gp_cancelarpix") {
            estadoPagamento = "cancelado"
            encerrar()
            sendMessagePixCancelado(i, valor).catch(() => {})
            await i2.update({ content: `${dbe.get("13")} | Pagamento cancelado.`, embeds: [], components: [] }).catch(() => {})
        }
    })
}

async function _gerarQrCode(payload) {
    try {
        const { qrGenerator } = require("../../Lib/QRCodeLib")
        const qr = new qrGenerator({ imagePath: null })
        const resultado = await qr.generate(payload)
        if (resultado.status !== "success") return null
        return new AttachmentBuilder(Buffer.from(resultado.response, "base64"), { name: "payment.png" })
    } catch (error) {
        console.error("[gerarpix] Falha ao gerar QR Code:", error)
        return null
    }
}

function _bancoBloqueado(longName) {
    const lista = dbc.get("pagamentos.blockbank") || []
    if (!Array.isArray(lista) || !longName) return false
    return lista.some(termo => String(longName).toLowerCase().includes(String(termo).toLowerCase()))
}

// ═══════════════════════════════════════════════════════════
//  MERCADO PAGO
// ═══════════════════════════════════════════════════════════

async function _fluxoMercadoPago(i, msgPag, valor) {
    const { MercadoPagoConfig, Payment, PaymentRefund } = require("mercadopago")

    const accessToken = dbc.get("pagamentos.acess_token")
    if (!accessToken) throw new Error("Access token do Mercado Pago não configurado.")

    const clientMP = new MercadoPagoConfig({ accessToken: `${accessToken}` })
    const payment = new Payment(clientMP)
    const refund = new PaymentRefund(clientMP)

    const data = await payment.create({
        body: {
            transaction_amount: Number(valor),
            description: `Cobrança gerada - ${i.user.username}`,
            payment_method_id: "pix",
            payer: { email: dbc.get("pagamentos.email_pagador") || dbc.get("email") || "cliente@exemplo.com" }
        }
    })

    const copiaECola = data?.point_of_interaction?.transaction_data?.qr_code
    if (!copiaECola) throw new Error("O Mercado Pago não retornou o código Pix.")

    const attachment = await _gerarQrCode(copiaECola)

    await _telaPagamento({
        i,
        msgPag,
        valor,
        copiaECola,
        attachment,
        intervaloMs: 5000,
        comReembolso: true,
        verificar: async () => {
            const doc = await payment.get({ id: data.id })
            if (doc.status !== "approved") return null

            const longName = String(doc?.point_of_interaction?.transaction_data?.bank_info?.payer?.long_name || "Não informado")

            if (_bancoBloqueado(longName)) {
                await refund.create({ payment_id: data.id, body: {} }).catch(() => {})
                return { bloqueado: true, banco: longName }
            }

            return { pago: true, id: data.id }
        }
    })
}

// ═══════════════════════════════════════════════════════════
//  KAVROPAY
// ═══════════════════════════════════════════════════════════

async function _fluxoKavroPay(i, msgPag, valor) {
    const cobranca = await KavroPay.criarCobranca({
        valor,
        descricao: `Cobrança gerada - ${i.user.username}`,
        externalId: `manual_${i.user.id}_${Date.now()}`,
        cliente: { nome: i.user.username },
    })

    const pix = KavroPay.extrairPix(cobranca)
    if (!pix.copiaECola) throw new Error("A KavroPay não retornou o código Pix.")

    const attachment = await _gerarQrCode(pix.copiaECola)

    await _telaPagamento({
        i,
        msgPag,
        valor,
        copiaECola: pix.copiaECola,
        attachment,
        intervaloMs: 3000,
        comReembolso: false,
        verificar: async () => {
            const status = await KavroPay.consultarStatus(pix.txid)
            if (KavroPay.estaPago(status)) return { pago: true, id: pix.txid }
            return null
        }
    })
}

// ═══════════════════════════════════════════════════════════
//  PIX SEMI-MANUAL (Nubank/qualquer chave)
// ═══════════════════════════════════════════════════════════

async function _fluxoImap(i, msgPag, valor) {
    const chave = String(dbc.get("pagamentos.imap.chave") || dbc.get("pagamentos.nubank.chave") || dbc.get("pagamentos.semiauto.chave") || "").trim()
    if (!chave) throw new Error("Chave Pix do IMAP não configurada. Configure em /config > Pagamentos > IMAP.")

    const copiaECola = gerarPayloadPix({
        chave,
        nome: dbc.get("pagamentos.imap.nome") || dbc.get("pagamentos.nubank.nome") || i.guild.name,
        cidade: dbc.get("pagamentos.imap.cidade") || dbc.get("pagamentos.nubank.cidade") || "SAO PAULO",
        valor: Number(valor),
        txid: `PIX${Date.now()}`,
    })

    const attachment = await _gerarQrCode(copiaECola)

    await _telaPagamento({
        i,
        msgPag,
        valor,
        copiaECola,
        attachment,
        intervaloMs: 15000,
        comReembolso: false,
        verificar: async () => {
            const r = await ImapPixMonitor.confirmarPagamento({ valor, gateway: "imap" }, { pendentesMesmoValor: 1, canalId: `gerarpix_${i.user.id}` })
            if (r && r.ok && r.pix) {
                return { pago: true, id: r.pix.messageId || r.pix.chave || "imap", banco: r.pix.bancoNome || "Pix (IMAP)" }
            }
            return null
        }
    })
}

async function _fluxoNubank(i, msgPag, valor) {
    const chave = String(dbc.get("pagamentos.nubank.chave") || dbc.get("pagamentos.semiauto.chave") || "").trim()
    if (!chave) throw new Error("Chave Pix do Nubank não configurada.")

    const copiaECola = gerarPayloadPix({
        chave,
        nome: dbc.get("pagamentos.nubank.nome") || i.guild.name,
        cidade: dbc.get("pagamentos.nubank.cidade") || "SAO PAULO",
        valor: Number(valor),
        txid: `PIX${Date.now()}`,
    })

    const attachment = await _gerarQrCode(copiaECola)

    await _telaPagamento({
        i,
        msgPag,
        valor,
        copiaECola,
        attachment,
        intervaloMs: 60000,
        comReembolso: false,
        // Pix manual: sem gateway para consultar. A confirmação é feita pela staff.
        verificar: async () => null,
    })

    msgPag.channel?.send({
        content: `${dbe.get("13")} | Pagamento manual: após pagar, envie o comprovante e peça para um **ADM** confirmar a cobrança.`,
    }).catch(() => {})
}
