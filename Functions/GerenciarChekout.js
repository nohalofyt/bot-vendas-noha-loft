const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, AttachmentBuilder } = require("discord.js")
const { JsonDatabase } = require("wio.db")

const dbe = new JsonDatabase({ databasePath: "./json/emojis.json" })
const dc = new JsonDatabase({ databasePath: "./json/carrinho.json" })
const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" })
const dbep = new JsonDatabase({ databasePath: "./json/emojisGlob.json" })

const KavroPay = require("./KavroPay")
const { gerarPayloadPix } = require("./PixEstatico")

/////// MERCADO PAGO //////

async function formatValor(valor) {
    return Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

async function paymentMP(interaction, msg, produto, valor) {
    const { MercadoPagoConfig, Payment } = require("mercadopago")
    try {
        const access_token = await dbc.get("pagamentos.acess_token")
        if (!access_token) throw new Error("Access token do Mercado Pago não configurado.")

        const client = new MercadoPagoConfig({ accessToken: `${access_token}` })
        const payment = new Payment(client)

        const payment_data = {
            transaction_amount: Number(valor),
            description: `Cobrança produto: ${produto.nome} (${interaction.user.username})`,
            payment_method_id: "pix",
            payer: {
                email: dbc.get("pagamentos.email_pagador") || "cliente@exemplo.com",
            },
        }

        await msg.edit({ content: `${dbe.get("16")} | Gerando pagamento...` })

        const data = await payment.create({ body: payment_data })

        const embed = new EmbedBuilder()
            .setAuthor({ name: "🛒 Carrinho criado!", iconURL: interaction.user.displayAvatarURL({}) })
            .setColor(dbc.get("color") || "Default")
            .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>\n- Você abriu um carrinho!`)
            .addFields(
                { name: "Detalhes do carrinho:", value: `\`${dc.get(`${interaction.channel.id}.quantidade`)}x\` __${produto.nome}__ | R$${await formatValor(valor)}` }
            )
            .setThumbnail(interaction.user.displayAvatarURL({}))
            .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({}) })
            .setTimestamp()

        const cliente = interaction.guild.members.cache.get(dc.get(`${interaction.channel.id}.user`))
        if (cliente) await cliente.send({ embeds: [embed] }).catch(() => {})

        return { data, acess_token: access_token }
    } catch (err) {
        console.error("[MercadoPago] Erro ao gerar pagamento:", err?.response?.data || err)
        await paymentMPError(interaction, msg, produto, valor)
        return "error"
    }
}

async function paymentMPError(interaction, msg, produto, valor) {
    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`${interaction.channel.id}_pagarpix`)
                .setLabel("Pix")
                .setEmoji(dbep.get("39")),
            new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`${interaction.channel.id}_carrinhovoltar`)
                .setLabel("Voltar")
                .setEmoji(dbep.get("29"))
        )

    await msg.edit({ embeds: [], content: "Escolha qual a forma de pagamento.", components: [row] }).catch(() => {})
    interaction.followUp({ content: `${dbe.get("13")} | Ocorreu um erro ao tentar gerar o pagamento. Tente novamente.`, flags: 64 }).catch(() => {})
}

/////// KAVROPAY //////

async function paymentKavroPay(interaction, msg, produto, valor) {
    try {
        await msg.edit({ content: `${dbe.get("16")} | Gerando pagamento...` })

        const carrinho = dc.get(`${interaction.channel.id}`) || {}
        const cobranca = await KavroPay.criarCobranca({
            valor,
            descricao: `Pedido: ${produto.nome} x${carrinho.quantidade || 1}`,
            externalId: interaction.channel.id,
            cliente: {
                nome: interaction.user.username,
                email: dbc.get("pagamentos.email_pagador") || undefined,
            },
        })

        const pix = KavroPay.extrairPix(cobranca)
        if (!pix.copiaECola) throw new Error("KavroPay não retornou o código Pix Copia e Cola.")

        const embed = new EmbedBuilder()
            .setAuthor({ name: "🛒 Carrinho criado!", iconURL: interaction.user.displayAvatarURL({}) })
            .setColor(dbc.get("color") || "Default")
            .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>\n- Você abriu um carrinho!`)
            .addFields(
                { name: "Detalhes do carrinho:", value: `\`${carrinho.quantidade || 1}x\` __${produto.nome}__ | R$${await formatValor(valor)}` }
            )
            .setThumbnail(interaction.user.displayAvatarURL({}))
            .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({}) })
            .setTimestamp()

        const cliente = interaction.guild.members.cache.get(carrinho.user)
        if (cliente) await cliente.send({ embeds: [embed] }).catch(() => {})

        return { data: { ...cobranca, ...pix, pix_copy_paste: pix.copiaECola } }
    } catch (err) {
        console.error("[KavroPay] Erro ao gerar pagamento:", err.message)
        await paymentMPError(interaction, msg, produto, valor)
        return "error"
    }
}

/////// PIX SEMI-MANUAL (chave est?tica) //////

async function paymentNubank(interaction, msg, produto, valor) {
    try {
        const chave = String(dbc.get("pagamentos.nubank.chave") || "").trim()
        if (!chave) throw new Error("Chave Pix do Nubank não configurada.")

        await msg.edit({ content: `${dbe.get("16")} | Gerando pagamento...` })

        const carrinho = dc.get(`${interaction.channel.id}`) || {}
        const txid = String(interaction.channel.id).replace(/\D/g, "").slice(0, 25) || "PEDIDO"

        const copiaECola = gerarPayloadPix({
            chave,
            nome: dbc.get("pagamentos.nubank.nome") || interaction.guild.name,
            cidade: dbc.get("pagamentos.nubank.cidade") || "SAO PAULO",
            valor: Number(valor),
            txid,
        })

        return { data: { pix_copy_paste: copiaECola, id: txid, valor: Number(valor), produto: produto.nome, quantidade: carrinho.quantidade || 1 } }
    } catch (err) {
        console.error("[Nubank] Erro ao gerar cobrança:", err.message)
        await paymentMPError(interaction, msg, produto, valor)
        return "error"
    }
}

module.exports = {
    paymentMP,
    paymentMPError,
    paymentKavroPay,
    paymentNubank,
    formatValor,
}
