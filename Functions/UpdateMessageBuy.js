const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, Attachment, AttachmentBuilder} = require("discord.js")
const { JsonDatabase } = require("wio.db")
const dbe = new JsonDatabase({ databasePath: "./json/emojis.json"})
const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json"})
const dbp = new JsonDatabase({ databasePath: "./json/personalizados.json"})
const db = new JsonDatabase({ databasePath: "./json/produtos.json"})
const fs = require("fs")
const Discord = require("discord.js")
const { estoqueLabel, resumoVariacoes } = require("./Estoque")

function fmtPreco(valor) {
    return Number(valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function textoPrecoResumo(resumo) {
    if (!resumo) return null
    if (resumo.precoMinimo === resumo.precoMaximo) return fmtPreco(resumo.precoMinimo)
    return `${fmtPreco(resumo.precoMinimo)} ~ ${fmtPreco(resumo.precoMaximo)}`
}

function buildPainelOptions(interaction, x) {
    const modo = dbp.get(`modo`) || "embed"
    const produtos = Array.isArray(x.produtos) ? x.produtos : []
    const visiveis = produtos.filter(p => p && !p.variacaoDe)
    const listaVisivel = visiveis.length ? visiveis : produtos
    const firstProduct = listaVisivel[0] || { nome: "", preco: 0, estoque: [] }
    const resumoPrimeiro = resumoVariacoes(produtos, firstProduct)
    const precoPrimeiro = textoPrecoResumo(resumoPrimeiro) || fmtPreco(firstProduct.preco)
    const estoquePrimeiro = resumoPrimeiro ? resumoPrimeiro.estoqueLabel : estoqueLabel(firstProduct)

    const button = new ButtonBuilder()
        .setStyle(db.get(`${x.id}.button.style`) || dbp.get(`painel_button.button.style`) || 2)
        .setCustomId(`${x.id}_${firstProduct.nome}_produtopainel`)
        .setLabel(`${db.get(`${x.id}.button.text`) || dbp.get(`painel_button.button.text`) || "Adquirir"}`.slice(0, 80))

    const buttonEmoji = db.get(`${x.id}.button.emoji`) || dbp.get(`painel_button.button.emoji`)
    if (buttonEmoji) {
        try { button.setEmoji(buttonEmoji) } catch {}
    }

    const actionrowselect = new StringSelectMenuBuilder()
        .setCustomId(x.id)
        .setPlaceholder((dbp.get(`painel_select.select.place`) || "Selecione um produto.").slice(0, 150))

    for (const c of listaVisivel.slice(0, 25)) {
        const resumo = resumoVariacoes(produtos, c)
        const precoFmt = textoPrecoResumo(resumo) || fmtPreco(c.preco)
        const estoqueLen = resumo ? resumo.estoqueLabel : estoqueLabel(c)
        let itemTitulo = String(dbp.get(`painel_select.select.text`) || "{nome}")
            .replace("{nome}", c.nome || "")
            .replace("{valor}", precoFmt)
            .replace("{estoque}", estoqueLen)
        let itemDesc = String(dbp.get(`painel_select.select.desc`) || "Valor: R${valor} | Disponível: {estoque}")
            .replace("{nome}", c.nome || "")
            .replace("{desc}", c.desc || "")
            .replace("{valor}", precoFmt)
            .replace("{estoque}", estoqueLen)
        if (resumo) itemDesc += ` | ${resumo.quantidade} variações`
        const option = {
            label: (itemTitulo || c.nome || "Produto").slice(0, 100),
            description: (itemDesc || "Sem descrição").slice(0, 100),
            value: `${c.nome}`,
        }
        if (c.emoji) option.emoji = c.emoji
        actionrowselect.addOptions(option)
    }

    const row = new ActionRowBuilder().addComponents(
        (listaVisivel.length === 1 && !resumoPrimeiro) ? button : actionrowselect
    )

    if (modo === "embed") {
        const embed = new EmbedBuilder()
            .setFooter({ text: interaction.guild.name, iconURL: interaction.guild.iconURL({ dynamic: true }) })
            .setTimestamp()

        let titulo = String(dbp.get(`painel_button.titulo`) || "{nome}")
            .replace("{nome}", x.titulo || "")
            .replace("{valor}", precoPrimeiro)
            .replace("{estoque}", estoquePrimeiro)
        let desc = String(dbp.get(`painel_button.msg`) || "{desc}\n\n**Valor:**\n`R${valor}`\n**Disponível:**\n`{estoque}`")
            .replace("{nome}", x.titulo || "")
            .replace("{valor}", precoPrimeiro)
            .replace("{estoque}", estoquePrimeiro)
            .replace("{desc}", x.desc || "")

        if (listaVisivel.length > 1) {
            titulo = String(dbp.get(`painel_select.titulo`) || "{nome}")
                .replace("{nome}", x.titulo || "")
            desc = String(dbp.get(`painel_select.msg`) || "{desc}")
                .replace("{nome}", x.titulo || "")
                .replace("{desc}", x.desc || "")
        }

        const dataa = x.button || {}
        if (titulo) embed.setTitle(titulo.slice(0, 256))
        embed.setDescription((desc || x.desc || "Selecione uma opção abaixo.").slice(0, 4096))
        embed.setColor(dataa.color || dbc.get(`color`) || "Default")

        const options = { embeds: [embed], components: [row], content: "", files: [] }

        if (x.banner && fs.existsSync(`./Imagens/banners/${x.id}.png`)) {
            const filePathBanner = `./Imagens/banners/${x.id}.png`
            const sanitizedIdBanner = x.id.replace(/[\s+]/g, "-").replace(/[^\w-]/g, "-")
            const banner = new AttachmentBuilder(filePathBanner, { name: `${sanitizedIdBanner}.png` })
            options.files.push(banner)
            embed.setImage(`attachment://${sanitizedIdBanner}.png`)
        }

        if (x.thumb) {
            embed.setThumbnail(x.thumb)
        }

        return options
    }

    let desc = String(dbp.get(`painel_button.msg`) || "{desc}\n\n**Valor:**\n`R${valor}`\n**Disponível:**\n`{estoque}`")
        .replace("{nome}", x.titulo || "")
        .replace("{valor}", precoPrimeiro)
        .replace("{estoque}", estoquePrimeiro)
        .replace("{desc}", x.desc || "")

    if (listaVisivel.length > 1) {
        desc = String(dbp.get(`painel_select.msg`) || "{desc}")
            .replace("{nome}", x.titulo || "")
            .replace("{desc}", x.desc || "")
    }

    const options = { embeds: [], components: [row], content: desc || x.titulo || "Produtos", files: [] }

    if (x.banner && fs.existsSync(`./Imagens/banners/${x.id}.png`)) {
        const filePathBanner = `./Imagens/banners/${x.id}.png`
        const sanitizedIdBanner = x.id.replace(/[\s+]/g, "-").replace(/[^\w-]/g, "-")
        const banner = new AttachmentBuilder(filePathBanner, { name: `${sanitizedIdBanner}.png` })
        options.files.push(banner)
    }

    return options
}

async function sendMessage(interaction, painelId, channelId) {
    const x = db.get(`${painelId}`)
    if (!x || !Array.isArray(x.produtos) || x.produtos.length === 0) {
        throw new Error("Painel não encontrado ou sem produtos cadastrados.")
    }
    const channel = interaction.guild.channels.cache.get(channelId)
    if (!channel) {
        throw new Error("Canal de destino inválido.")
    }

    const options = buildPainelOptions(interaction, x)
    const msg = await channel.send(options)
    db.set(`${painelId}.idmsg`, `${msg.id}`)
    db.set(`${painelId}.idchannel`, `${channel.id}`)
    return msg
}

async function updateEspecifico(interaction, painelId) {
    if (!painelId) return
    let x = typeof painelId === "object" && painelId.titulo ? painelId : db.get(`${painelId}`)
    if (!x || !Array.isArray(x.produtos) || x.produtos.length === 0) return

    const channel = interaction.guild.channels.cache.get(x.idchannel)
    if (!channel || !x.idmsg) return

    try {
        const msg = await channel.messages.fetch(x.idmsg)
        const options = buildPainelOptions(interaction, x)
        const edited = await msg.edit(options)
        db.set(`${x.id}.idmsg`, `${edited.id}`)
        db.set(`${x.id}.idchannel`, `${edited.channel.id}`)
    } catch (err) {
        console.log(err)
    }
}

module.exports = {
    updateEspecifico,
    sendMessage,
    buildPainelOptions
}
