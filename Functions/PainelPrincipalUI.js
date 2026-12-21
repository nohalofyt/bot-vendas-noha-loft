const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js")
const { JsonDatabase } = require("wio.db")
const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" })

// Banner fixo do painel principal - de proposito nao vem do configGlob.json e
// nao tem botao pra trocar por dentro do bot, pra ninguem conseguir alterar.
const BANNER_PAINEL = "https://media3.giphy.com/media/v1.Y2lkPTc5MGI3NjExdmJ6dnBoOTY1cHEycDl3NmJnNnU1bG9ka2hqNnBieWZvMmpjNGJiOCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/8xBYV2jjMkaYleWtfp/giphy.gif"

function saudacao() {
    const hora = new Date().getHours()
    if (hora < 12) return "Bom dia"
    if (hora < 18) return "Boa tarde"
    return "Boa noite"
}

/**
 * Monta o payload (embed classico + botoes) do hub principal do /painel.
 * Ponto unico de entrada pra Loja, Tickets e Configuracoes do Bot.
 */
function painelPrincipalPayload(interaction) {
    const embed = new EmbedBuilder()
        .setAuthor({ name: "Noha Loft - Painel de Controle", iconURL: interaction.guild.iconURL({ dynamic: true }) })
        .setColor(dbc.get("color") || "Default")
        .setDescription(`${saudacao()}, ${interaction.user} <:nl_wave:1583987121532698745>\n\nGerencie sua loja, atendimento, pagamentos e automacoes em um so lugar.\n\n**Escolha uma area para comecar:**`)
        .addFields(
            { name: "<:nl_shopping_bags:1583988058045423697> Loja", value: "Produtos, cupons e hierarquia de cargos.", inline: true },
            { name: "<:nl_ticket:1583988089859080313> Atendimento", value: "Paineis e fluxo de tickets.", inline: true },
            { name: "<:nl_settings:1583988049824583703> Operacao", value: "Bot, sistemas e financeiro.", inline: true },
        )
        .setTimestamp()
        .setImage(BANNER_PAINEL)

    const row1 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Primary).setCustomId("config_produtos_voltar").setLabel("Minha Loja").setEmoji("<:nl_store:1583988073971327037>"),
        new ButtonBuilder().setStyle(ButtonStyle.Primary).setCustomId("config_ticket_voltar").setLabel("Tickets").setEmoji("<:nl_ticket:1583988089859080313>"),
    )
    const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Primary).setCustomId("config_voltar").setLabel("Configurar Bot").setEmoji("<:nl_robot:1583988032607096923>"),
        new ButtonBuilder().setStyle(ButtonStyle.Primary).setCustomId("config_pagamentos").setLabel("Financeiro").setEmoji("<:nl_money_bag:1583987865510084618>"),
        new ButtonBuilder().setStyle(ButtonStyle.Primary).setCustomId("config_mod").setLabel("Sistemas").setEmoji("<:nl_settings:1583988049824583703>"),
    )
    const row3 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Primary).setCustomId("config_cupom").setLabel("Cupons").setEmoji("<:nl_coupon:1583987695397511283>"),
        new ButtonBuilder().setStyle(ButtonStyle.Primary).setCustomId("config_hierarquiacargo").setLabel("Hierarquia de Cargos").setEmoji("<:nl_crown:1583987712497557534>"),
    )

    return { content: "", embeds: [embed], components: [row1, row2, row3] }
}

module.exports = { painelPrincipalPayload }
