const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js")
const { JsonDatabase } = require("wio.db")
const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" })

// Banner fixo do painel principal — de propósito não vem do configGlob.json e
// não tem botão pra trocar por dentro do bot, pra ninguém conseguir alterar.
const BANNER_PAINEL = "https://i.pinimg.com/1200x/ad/1f/c7/ad1fc7ab1980da60be534aeb9cb5f69f.jpg"

function saudacao() {
    const hora = new Date().getHours()
    if (hora < 12) return "Bom dia"
    if (hora < 18) return "Boa tarde"
    return "Boa noite"
}

/**
 * Monta o payload (embed clássico + botões) do hub principal do /painel.
 * Ponto único de entrada pra Loja, Tickets e Configurações do Bot.
 */
function painelPrincipalPayload(interaction) {
    const embed = new EmbedBuilder()
        .setAuthor({ name: "🐾 Noha Loft • Painel de Controle", iconURL: interaction.guild.iconURL({ dynamic: true }) })
        .setColor(dbc.get("color") || "Default")
        .setDescription(`${saudacao()}, ${interaction.user} <:nl_wave:1577490782947123200>\n\nGerencie sua loja, atendimento, pagamentos e automações em um só lugar.\n\n**Escolha uma área para começar:**`)
        .addFields(
            { name: "<:nl_shopping_bags:1577490777326751754> Loja", value: "Produtos, cupons e hierarquia de cargos.", inline: true },
            { name: "<:nl_ticket:1577490781734834206> Atendimento", value: "Painéis e fluxo de tickets.", inline: true },
            { name: "<:nl_settings:1577490773946142740> Operação", value: "Bot, sistemas e financeiro.", inline: true },
        )
        .setTimestamp()
        .setImage(BANNER_PAINEL)

    const row1 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Success).setCustomId("config_produtos_voltar").setLabel("Minha Loja").setEmoji("<:nl_store:1577490778148577371>"),
        new ButtonBuilder().setStyle(ButtonStyle.Primary).setCustomId("config_ticket_voltar").setLabel("Tickets").setEmoji("<:nl_ticket:1577490781734834206>"),
    )
    const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Primary).setCustomId("config_voltar").setLabel("Configurar Bot").setEmoji("<:nl_robot:1577490776550809700>"),
        new ButtonBuilder().setStyle(ButtonStyle.Success).setCustomId("config_pagamentos").setLabel("Financeiro").setEmoji("<:nl_money_bag:1577490756891836526>"),
        new ButtonBuilder().setStyle(ButtonStyle.Primary).setCustomId("config_mod").setLabel("Sistemas").setEmoji("<:nl_settings:1577490773946142740>"),
    )
    const row3 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Success).setCustomId("config_cupom").setLabel("Cupons").setEmoji("<:nl_coupon:1577490734682996937>"),
        new ButtonBuilder().setStyle(ButtonStyle.Primary).setCustomId("config_hierarquiacargo").setLabel("Hierarquia de Cargos").setEmoji("<:nl_crown:1577490734188331159>"),
    )

    return { content: "", embeds: [embed], components: [row1, row2, row3] }
}

module.exports = { painelPrincipalPayload }
