const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, MessageFlags } = require("discord.js")
const { JsonDatabase } = require("wio.db")

const dbe = new JsonDatabase({ databasePath: "./json/emojis.json" })
const dc = new JsonDatabase({ databasePath: "./json/carrinho.json" })
const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" })
const db = new JsonDatabase({ databasePath: "./json/produtos.json" })
const dbr = new JsonDatabase({ databasePath: "./json/rendimentos.json" })
const dbru = new JsonDatabase({ databasePath: "./json/rankUsers.json" })
const dbrp = new JsonDatabase({ databasePath: "./json/rankProdutos.json" })
const dbcp = new JsonDatabase({ databasePath: "./json/perfil.json" })
const dbinfopag = new JsonDatabase({ databasePath: "./json/infoPagamento.json" })
const dbep = new JsonDatabase({ databasePath: "./json/emojisGlob.json" })

const fs = require("fs")
const { updateEspecifico } = require("./UpdateMessageBuy")
const Pagamentos = require("./Pagamentos")
const { estoqueInfinito } = require("./Estoque")
const { acharCupomGlobal, acharCupomProduto, incrementarUsoNoObjeto, registrarUsoGlobal } = require("./Cupons")

async function deleteMessages(interaction) {
    while (true) {
        try {
            const messages = await interaction.channel.messages.fetch({ limit: 100 })
            if (messages.size === 0) break
            await interaction.channel.bulkDelete(messages)
        } catch {
            return
        }
    }
}

async function formatValor(valor) {
    return Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function calcularValorForm(produto, canalId) {
    let valor = Number(produto.preco * dc.get(`${canalId}.quantidade`))
    if (dc.get(`${canalId}.cupom`) !== "nenhum") {
        valor = valor * (1 - Number(dc.get(`${canalId}.desconto`) || 0) / 100)
    }
    return Number(valor).toFixed(2)
}

/**
 * Tenta estornar o pagamento no gateway usado.
 * Mercado Pago tem API de reembolso; KavroPay e Nubank não têm,
 * então o estorno fica marcado como manual (staff resolve no painel).
 */
async function estornar(metodo, doc) {
    const gateway = metodo || Pagamentos.getMetodo()

    if (gateway !== "mercadopago") {
        return {
            ok: false,
            manual: true,
            motivo: `${Pagamentos.getNome(gateway)} não possui estorno automático. Reembolse manualmente pelo painel do gateway.`,
        }
    }

    const paymentId = doc?.data?.id || doc?.id
    if (!paymentId) {
        return { ok: false, manual: true, motivo: "ID do pagamento não encontrado para estorno." }
    }

    try {
        const { MercadoPagoConfig, PaymentRefund } = require("mercadopago")
        const client = new MercadoPagoConfig({ accessToken: `${dbc.get("pagamentos.acess_token")}` })
        const refund = new PaymentRefund(client)
        await refund.create({ payment_id: paymentId, body: {} })
        return { ok: true, manual: false }
    } catch (error) {
        console.error("[Estorno] Falha no reembolso Mercado Pago:", error?.response?.data || error)
        return { ok: false, manual: true, motivo: error?.message || "Erro ao reembolsar no Mercado Pago." }
    }
}

async function avisarStaff(interaction, embed, textoExtra = "") {
    const canal = interaction.guild.channels.cache.get(dbc.get("canais.vendas_privado"))
    if (!canal) return
    await canal.send({ content: textoExtra || undefined, embeds: [embed] }).catch(() => {})
}

/**
 * Reembolsa e fecha o carrinho quando o banco do pagador está bloqueado.
 * Só faz sentido no Mercado Pago, que informa o banco pagador.
 */
async function bloquearBanco(interaction, doc, banco) {
    try {
        const cliente = interaction.guild.members.cache.get(dc.get(`${interaction.channel.id}.user`))
        const painel = dc.get(`${interaction.channel.id}.painel`)
        const pd = db.get(`${painel}`)
        const pdd = pd?.produtos?.find(a => a.nome === dc.get(`${interaction.channel.id}.produto`))

        await deleteMessages(interaction)

        const valorForm = pdd ? calcularValorForm(pdd, interaction.channel.id) : 0

        dbinfopag.set(`${interaction.channel.id}.id`, interaction.channel.id)
        dbinfopag.set(`${interaction.channel.id}.status`, "Recusado")
        dbinfopag.set(`${interaction.channel.id}.valor`, Number(valorForm))
        dbinfopag.set(`${interaction.channel.id}.banco`, banco)
        dbinfopag.set(`${interaction.channel.id}.produtoEntregue`, [])

        const estorno = await estornar("mercadopago", doc)

        const embed = new EmbedBuilder()
            .setAuthor({ name: "❌ Erro na compra!", iconURL: interaction.guild.iconURL({}) })
            .setColor("Red")
            .setDescription(
                `Olá ${interaction.user}.\n- Notificamos que você está utilizando o banco **${banco}**.\n` +
                `> Infelizmente, este banco está bloqueado em nossos registros pelos administradores do servidor.\n` +
                (estorno.ok
                    ? "> Não se preocupe! Seu dinheiro já foi reembolsado. Se desejar adquirir o produto, utilize outro banco."
                    : "> O reembolso será feito manualmente pela equipe. Se desejar adquirir o produto, utilize outro banco.")
            )
            .setThumbnail(interaction.user.displayAvatarURL({}))
            .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({}) })
            .setTimestamp()

        interaction.channel.send({ embeds: [embed], components: [] }).catch(() => {})

        const embeda = new EmbedBuilder()
            .setAuthor({ name: "❌ Carrinho fechado!", iconURL: interaction.user.displayAvatarURL({}) })
            .setColor("Red")
            .setDescription(`Olá ${interaction.user} <:nl_wave:1577490782947123200>.\n- Seu carrinho foi fechado por ter um banco bloqueado nos registros!`)
            .setThumbnail(interaction.user.displayAvatarURL({}))
            .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({}) })
            .setTimestamp()

        if (cliente) cliente.send({ embeds: [embeda] }).catch(() => {})

        if (dbc.get("canais.sistema_carrinho") === "ON") {
            const embedLog = new EmbedBuilder()
                .setAuthor({ name: "❌ Carrinho fechado!", iconURL: interaction.guild.iconURL({}) })
                .setColor("Red")
                .setDescription(`- O usuário ${interaction.user} (${interaction.user.username}) teve o carrinho fechado por usar o banco bloqueado **${banco}**.`)
                .setThumbnail(interaction.user.displayAvatarURL({}))
                .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({}) })
                .setTimestamp()

            await avisarStaff(interaction, embedLog, estorno.ok ? "" : `${dbe.get("13")} | ${estorno.motivo}`)
        }

        dc.set(`${interaction.channel.id}.status`, "banco_bloqueado")
        setTimeout(() => interaction.channel.delete().catch(() => {}), 1000 * 30)
    } catch (error) {
        console.error("[bloquearBanco] Erro ao processar bloqueio:", error)
        interaction.channel.send({ content: "Ocorreu um erro ao processar o bloqueio do banco. Tente novamente mais tarde." }).catch(() => {})
    }
}

/**
 * Entrega o produto, registra a venda e fecha o carrinho.
 * @param {object} interaction
 * @param {object|string} doc Documento do pagamento (ou "manual")
 * @param {string} banco Nome do banco / forma de pagamento
 * @param {string} [metodo] Gateway usado (mercadopago | kavropay | nubank)
 */
async function enviarProduto(interaction, doc, banco, metodo) {
    const canalId = interaction.channel.id
    const painel = dc.get(`${canalId}.painel`)
    const carrinho = dc.get(`${canalId}`) || {}
    const pd = db.get(`${painel}`)
    const index = pd?.produtos?.findIndex(a => a.nome === dc.get(`${canalId}.produto`)) ?? -1
    const produto = index >= 0 ? pd.produtos[index] : null
    const cliente = interaction.guild.members.cache.get(dc.get(`${canalId}.user`))
    const gateway = metodo || Pagamentos.getMetodo()

    if (!produto) {
        console.error("[enviarProduto] Produto não encontrado no painel:", painel, dc.get(`${canalId}.produto`))
        return
    }

    await deleteMessages(interaction)

    let valorTotal = `R$${Number(produto.preco * dc.get(`${canalId}.quantidade`)).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    if (dc.get(`${canalId}.cupom`) !== "nenhum") {
        valorTotal = `~~R$${Number(produto.preco * dc.get(`${canalId}.quantidade`)).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}~~ **R$${Number(produto.preco * dc.get(`${canalId}.quantidade`) * (1 - Number(dc.get(`${canalId}.desconto`) || 0) / 100)).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}**\n- Cupom usado: **${dc.get(`${canalId}.cupom`)}** (**${dc.get(`${canalId}.desconto`)}%** de desconto).`
    }
    const valorForm = calcularValorForm(produto, canalId)

    const nmrentregas = Number(dc.get(`${canalId}.quantidade`))
    const disponivelAntes = estoqueInfinito(produto) ? Infinity : (Array.isArray(produto.estoque) ? produto.estoque.length : 0)

    if (disponivelAntes <= 0) {
        const embedsBase = new EmbedBuilder()
            .setAuthor({ name: "❌ Erro na compra!", iconURL: interaction.guild.iconURL({}) })
            .setColor("Red")
            .setTimestamp()
            .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({}) })
            .addFields(
                { name: "Produto:", value: `${produto.nome} \`x${nmrentregas}\``, inline: true },
                { name: "Valor Total:", value: `${valorTotal}`, inline: true },
                { name: "Data / Horário:", value: `<t:${Math.floor(new Date() / 1000)}:f> \n(<t:${~~(new Date() / 1000)}:R>)`, inline: true }
            )

        if (doc === "manual") {
            interaction.channel.send({ embeds: [embedsBase.setDescription("- Produto sem estoque! O carrinho será fechado.")] }).catch(() => {})
            setTimeout(() => interaction.channel.delete().catch(() => {}), 1000 * 60)
            return
        }

        const estorno = await estornar(gateway, doc)

        const embedStaff = EmbedBuilder.from(embedsBase).setDescription(
            `- A venda ${estorno.ok ? "foi reembolsada automaticamente" : "precisa de reembolso MANUAL"} porque o produto estava sem estoque.`
        )

        await avisarStaff(interaction, embedStaff, estorno.ok ? "" : `${dbe.get("13")} | ${estorno.motivo}`)

        const embedCliente = new EmbedBuilder()
            .setAuthor({ name: "❌ Erro na compra!", iconURL: interaction.user.displayAvatarURL({}) })
            .setColor("Red")
            .setTimestamp()
            .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({}) })
            .setDescription(
                `Olá ${cliente || interaction.user} <:nl_wave:1577490782947123200>.\n- O estoque do produto acabou.\n` +
                (estorno.ok
                    ? "- O valor total foi reembolsado."
                    : "- A equipe fará o reembolso manualmente. Guarde o comprovante.")
            )
            .addFields(
                { name: "Produto:", value: `${produto.nome} \`x${nmrentregas}\``, inline: true },
                { name: "Valor Total:", value: `${valorTotal}`, inline: true },
                { name: "Data / Horário:", value: `<t:${Math.floor(new Date() / 1000)}:f> \n(<t:${~~(new Date() / 1000)}:R>)`, inline: true }
            )
            .setThumbnail(interaction.guild.iconURL({}))

        interaction.channel.send({ embeds: [embedsBase.setDescription("- O estoque do produto acabou.")] }).catch(() => {})
        if (cliente) cliente.send({ embeds: [embedCliente] }).catch(() => {})

        dc.set(`${canalId}.status`, "cancelado")
        setTimeout(() => interaction.channel.delete().catch(() => {}), 1000 * 30)
        return
    }

    const produtos = estoqueInfinito(produto)
        ? Array.from({ length: Math.max(1, nmrentregas) }, () => String(produto.entregaInfinito || "Entrega não configurada. Fale com o suporte."))
        : produto.estoque.splice(0, nmrentregas)
    const total = produtos.reduce((acc, item) => acc + String(item).length, 0)
    db.set(`${painel}`, pd)

    // Registra o uso do cupom (validade / limite por pessoa)
    if (carrinho.cupom && carrinho.cupom !== "nenhum" && !dc.get(`${canalId}.cupomContado`)) {
        const userCupomId = String(carrinho.user || dc.get(`${canalId}.user`) || "")
        const cupomGlobalUsado = acharCupomGlobal(carrinho.cupom)
        if (cupomGlobalUsado) {
            registrarUsoGlobal(cupomGlobalUsado, userCupomId)
        } else {
            const cupomProdutoUsado = acharCupomProduto(produto, carrinho.cupom)
            if (cupomProdutoUsado) {
                incrementarUsoNoObjeto(cupomProdutoUsado, userCupomId)
                db.set(`${painel}`, pd)
            }
        }
        dc.set(`${canalId}.cupomContado`, true)
    }

    const faltando = estoqueInfinito(produto) ? 0 : Math.max(0, nmrentregas - produtos.length)
    for (let i = 0; i < faltando; i++) {
        produtos.push("Peça para um staff reembolsar você! Faltou produto.")
    }

    let arquivo = `./entrega-${canalId}.txt`
    let usarArquivo = false
    let conteudo = ""
    if (produtos.length <= 5 && total < 1500 && faltando === 0) {
        conteudo = produtos.map(item => `${item}`).join("\n")
    } else {
        usarArquivo = true
        fs.writeFileSync(arquivo, `${produtos.join("\n")}`)
    }

    const roleClient = interaction.guild.roles.cache.get(dbc.get("canais.cargo_cliente"))
    if (roleClient && cliente) cliente.roles.add(roleClient).catch(() => {})

    dbinfopag.set(`${canalId}.id`, canalId)
    dbinfopag.set(`${canalId}.status`, "Aprovado")
    dbinfopag.set(`${canalId}.valor`, Number(valorForm))
    dbinfopag.set(`${canalId}.banco`, banco)
    dbinfopag.set(`${canalId}.gateway`, gateway)
    dbinfopag.set(`${canalId}.produtoEntregue`, produtos)

    const formatador = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" })
    const brasilDate = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }))
    const formattedDate = formatador.format(brasilDate)
    const valor = Number(valorForm)

    dbr.add("pedidostotal", 1)
    dbr.add("gastostotal", valor)
    dbr.add(`${formattedDate}.pedidos`, 1)
    dbr.add(`${formattedDate}.recebimentos`, valor)

    if (cliente) {
        dbru.add(`${cliente.id}.gastosaprovados`, valor)
        dbru.add(`${cliente.id}.pedidosaprovados`, 1)
        dbcp.set(`${cliente.id}.userid`, cliente.id)
        dbcp.add(`${cliente.id}.comprasrealizadas`, 1)
        dbcp.add(`${cliente.id}.valoresganhos`, valor)
    }

    dbrp.set(`${produto.nome}.idproduto`, `${produto.nome}`)
    dbrp.add(`${produto.nome}.vendasfeitas`, 1)
    dbrp.add(`${produto.nome}.valoresganhos`, valor)

    setTimeout(() => {
        if (usarArquivo) {
            fs.unlink(arquivo, err => {
                if (err) console.error(`Erro ao apagar o arquivo de entrega: ${err}`)
            })
        }
    }, 1000 * 120)

    const x = db.get(`${painel}`) || { idchannel: canalId, idmsg: "", thumb: interaction.guild.iconURL({}) }
    if (db.get(`${painel}`)) await updateEspecifico(interaction, x).catch(error => console.error("[enviarProduto] Falha ao atualizar o painel:", error))

    // Canal público de entregas — embed estilo "Compra Realizada".
    const emj = (db, k) => (db.get ? db.get(k) : null) || ""
    const embedPublic = new EmbedBuilder()
        .setAuthor({ name: `${emj(dbe, "6")} Compra Realizada`.trim(), iconURL: cliente?.displayAvatarURL({}) || interaction.user.displayAvatarURL({}) })
        .setColor("Green")
        .setTimestamp()
        .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({}) })
        .setDescription(`${emj(dbep, "4")} Obrigado pela compra! Pagamento **confirmado** e produto **entregue**.`.trim())
        .addFields(
            { name: `${emj(dbep, "23")} Produto`.trim(), value: `\`${produto.nome}\` x${carrinho.quantidade || 1}`, inline: true },
            { name: `${emj(dbe, "3")} Valor`.trim(), value: `R$${await formatValor(valor)}`, inline: true },
            { name: `${emj(dbep, "31")} Comprador`.trim(), value: `\`${cliente?.user?.username || interaction.user.username}\``, inline: true },
            { name: `${emj(dbep, "34")} ID da compra`.trim(), value: `\`${canalId}\``, inline: true },
            { name: `${emj(dbep, "9")} Método de pagamento`.trim(), value: `Pix · ${Pagamentos.getNome(gateway)}`, inline: true },
            { name: `${emj(dbep, "17")} Banco`.trim(), value: `\`${banco || "não informado"}\``, inline: true },
            { name: `${emj(dbep, "34")} Data / Horário`.trim(), value: `<t:${Math.floor(new Date() / 1000)}:f> (<t:${~~(new Date() / 1000)}:R>)`, inline: false }
        )
    embedPublic.setThumbnail(x.thumb || cliente?.displayAvatarURL({}) || interaction.user.displayAvatarURL({}))

    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setStyle(5)
                .setLabel("Comprar Produto")
                .setURL(`https://discord.com/channels/${interaction.guild.id}/${x.idchannel}/${x.idmsg}`)
        )

    const vendasPublic = interaction.guild.channels.cache.get(
        dbc.get("canais.vendas_public") || dbc.get("canais.entregas") || dbc.get("canais.entregas_publicas")
    )
    if (vendasPublic) vendasPublic.send({ embeds: [embedPublic], components: [row] }).catch(() => {})

    const embedentrega = new EmbedBuilder()
        .setAuthor({ name: "✅ Carrinho aprovado!", iconURL: cliente?.displayAvatarURL({}) || interaction.user.displayAvatarURL({}) })
        .setColor(dbc.get("color"))
        .setTimestamp()
        .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({}) })
        .setDescription(`Olá ${cliente || interaction.user} <:nl_wave:1577490782947123200>\n- Seu carrinho foi aprovado com sucesso!`)
        .addFields(
            { name: "Detalhes do carrinho:", value: `\`${carrinho.quantidade}x\` __${produto.nome}__ | R$${await formatValor(valor)}` },
            { name: "Entrega do pedido:", value: `${usarArquivo ? "**Todos os produtos estão no arquivo abaixo.**" : `${conteudo}`}` }
        )
        .setThumbnail(interaction.guild.iconURL({}))

    const rowPd = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId(`${canalId}_pedidos_mostrar`)
                .setStyle(1)
                .setLabel("Copiar Produto(s)")
                .setEmoji(dbep.get("13"))
        )

    const opcoesEntrega = { embeds: [embedentrega], components: [rowPd] }
    if (usarArquivo) opcoesEntrega.files = [arquivo]

    if (!cliente) {
        await interaction.channel.send({ content: `${dbe.get("2")} Cliente não encontrado no servidor. Entrega enviada abaixo.`, embeds: [embedentrega] }).catch(() => {})
        if (usarArquivo) await interaction.channel.send({ files: [arquivo] }).catch(() => {})
        // Sem membro no servidor → entrega no carrinho; fecha em 5 minutos.
        setTimeout(() => interaction.channel.delete().catch(() => {}), 1000 * 60 * 5)
        return
    }

    await cliente.send(opcoesEntrega).then(async msg => {
        const embed = new EmbedBuilder()
            .setAuthor({ name: "✅ Carrinho aprovado!", iconURL: cliente.displayAvatarURL({}) })
            .setColor("Green")
            .setTimestamp()
            .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({}) })
            .setDescription(`Olá ${cliente} <:nl_wave:1577490782947123200>.\n- Seu carrinho foi aprovado!`)
            .addFields(
                { name: "Detalhes do Carrinho:", value: `\`${carrinho.quantidade}x\` __${produto.nome}__ | ${valorTotal}` },
                { name: "Data / Horário:", value: `<t:${Math.floor(new Date() / 1000)}:f> \n(<t:${~~(new Date() / 1000)}:R>)`, inline: true }
            )
            .setThumbnail(interaction.guild.iconURL({}))

        const rowDm = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setStyle(5)
                    .setLabel("Atalho para a DM")
                    .setURL(msg.url)
            )
        await interaction.channel.send({ embeds: [embed], components: [rowDm] }).catch(() => {})

        const canalFeedback = interaction.guild.channels.cache.get(dbc.get("canais.feedback"))
        if (canalFeedback) {
            const rowAvaliar = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setStyle(5)
                        .setLabel("Avaliar Compra")
                        .setEmoji(dbe.get("28"))
                        .setURL(canalFeedback.url)
                )
            setTimeout(() => {
                cliente.send({ content: `Olá ${cliente}, tudo certo com a compra? Se sim, deixe uma avaliação por gentileza. <:nl_kiss:1577490747471437825>`, components: [rowAvaliar] }).catch(() => {})
                canalFeedback.send({ content: `${dbe.get("28")} | ${cliente}, avalie a sua compra por gentileza!` })
                    .then(m => setTimeout(() => m.delete().catch(() => {}), 1000 * 20))
                    .catch(() => {})
            }, 1000 * 60)
        }

        const logspriv = interaction.guild.channels.cache.get(dbc.get("canais.vendas_privado"))
        if (logspriv) {
            const embedLog = new EmbedBuilder()
                .setAuthor({ name: "🎉 Nova Venda!", iconURL: cliente.displayAvatarURL({}) })
                .setColor(dbc.get("color"))
                .setTimestamp()
                .setDescription(`O carrinho de ${cliente} (${cliente.user.username}) foi aprovado!\n- Veja outras informações abaixo.`)
                .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({}) })
                .addFields(
                    { name: "Detalhes do carrinho:", value: `\`${carrinho.quantidade}x\` __${produto.nome}__ | ${valorTotal}` },
                    { name: "Banco Usado:", value: `\`${banco}\``, inline: true },
                    { name: "Gateway:", value: `\`${Pagamentos.getNome(gateway)}\``, inline: true },
                    { name: "Data / Horário:", value: `<t:${Math.floor(new Date() / 1000)}:f> \n(<t:${~~(new Date() / 1000)}:R>)`, inline: true }
                )
                .setThumbnail(interaction.guild.iconURL({}))

            let rowReembolso = null
            if (gateway === "mercadopago" && doc !== "manual") {
                const paymentId = doc?.data?.id
                if (paymentId) {
                    rowReembolso = new ActionRowBuilder()
                        .addComponents(
                            new ButtonBuilder()
                                .setStyle(4)
                                .setCustomId(`${paymentId}_${canalId}_reembolsarproduto`)
                                .setLabel("Reembolsar Compra")
                                .setEmoji(dbep.get("3"))
                        )
                }
            }

            const embedResumo = new EmbedBuilder()
                .setColor(dbc.get("color"))
                .setFields([{ name: "Entrega do pedido:", value: `${usarArquivo ? "**Todos os produtos estão no arquivo abaixo.**" : `${conteudo}`}` }])

            const opcoesLog = { embeds: [embedLog, embedResumo] }
            if (rowReembolso) opcoesLog.components = [rowReembolso]
            if (usarArquivo) opcoesLog.files = [arquivo]
            await logspriv.send(opcoesLog).catch(() => {})
        }

        // PV entregue com sucesso → fecha o carrinho em 30s.
        setTimeout(() => interaction.channel.delete().catch(() => {}), 1000 * 30)
    }).catch(async () => {
        // PV fechado/privado → avisa o que não pôde ser enviado no PV e manda no carrinho mesmo.
        const embed = new EmbedBuilder()
            .setAuthor({ name: `${dbe.get("2")} Não consegui enviar no PV`, iconURL: cliente.displayAvatarURL({}) })
            .setColor(dbc.get("color"))
            .setTimestamp()
            .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({}) })
            .setDescription(`Olá ${cliente} <:nl_wave:1577490782947123200>.\n- Seu carrinho foi aprovado!\n- ${dbe.get("2")} Não consegui te enviar no **privado (PV)** (DM fechada/privada). O que não pôde ser enviado no PV está **abaixo**. Este canal fecha em **5 minutos**.`)
            .addFields(
                { name: "Detalhes do carrinho:", value: `\`${carrinho.quantidade}x\` __${produto.nome}__ | R$${await formatValor(valor)}` },
                { name: `${dbe.get("6")} Não enviado no PV`, value: `${usarArquivo ? "**Produtos no arquivo abaixo.**" : `${conteudo}`}`.slice(0, 1024) || "ver arquivo abaixo" }
            )
            .setThumbnail(interaction.guild.iconURL({}))

        await interaction.channel.send({ embeds: [embed], content: `${cliente} ${dbe.get("2")}` }).catch(() => {})
        if (usarArquivo) {
            await interaction.channel.send({ content: `**${dbe.get("2")} Sua DM estava fechada, então enviei os produtos aqui mesmo.**`, files: [arquivo] }).catch(() => {})
        } else {
            await interaction.channel.send({ content: `**${dbe.get("2")} Sua DM estava fechada, então enviei os produtos aqui mesmo.**\n\n${conteudo}` }).catch(() => {})
        }

        // DM fechada → entrega no carrinho; fecha em 5 minutos.
        setTimeout(() => interaction.channel.delete().catch(() => {}), 1000 * 60 * 5)
    })
}

module.exports = {
    deleteMessages,
    formatValor,
    estornar,
    bloquearBanco,
    enviarProduto,
}
