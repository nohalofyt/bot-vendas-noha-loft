const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ModalBuilder, TextInputBuilder } = require("discord.js")
const { JsonDatabase } = require("wio.db")

const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" })
const dbep = new JsonDatabase({ databasePath: "./json/emojisGlob.json" })
const dbe = new JsonDatabase({ databasePath: "./json/emojis.json" })

const Pagamentos = require("../../Functions/Pagamentos")
const KavroPay = require("../../Functions/KavroPay")
const { formatarChave } = require("../../Functions/PixEstatico")

function linhaStatus(metodo) {
    return Pagamentos.getMetodo() === metodo
        ? `<:nl_green_circle:1577490744317452429> \`Ativo\``
        : `<:nl_red_circle:1577490818887852124> \`Inativo\``
}

function botaoAtivar(metodo, emoji) {
    const ativo = Pagamentos.getMetodo() === metodo
    return new ButtonBuilder()
        .setStyle(ativo ? 3 : 2)
        .setCustomId(`config_pagamentos_usar_${metodo}`)
        .setLabel(ativo ? "Método ativo" : "Usar este método")
        .setEmoji(emoji)
        .setDisabled(ativo)
}

function botaoVoltar() {
    return new ButtonBuilder()
        .setStyle(1)
        .setCustomId(`config_pagamentos_método`)
        .setLabel("Voltar")
        .setEmoji(dbep.get("29"))
}

/////// KAVROPAY //////

async function painelKavroPay(interaction) {
    const chave = KavroPay.getApiKey()

    const embed = new EmbedBuilder()
        .setAuthor({ name: "Configurando KavroPay", iconURL: interaction.user.displayAvatarURL({ dynamic: true }) })
        .setColor(dbc.get("color"))
        .setDescription(`Olá ${interaction.user} <:nl_wave:1577490782947123200>.\n- A KavroPay gera cobranças Pix automáticas com confirmação por webhook/polling.`)
        .addFields(
            { name: "Método:", value: linhaStatus("kavropay"), inline: true },
            { name: "API Key:", value: chave ? `\`${chave.slice(0, 10)}...${chave.slice(-4)}\`` : "`Não configurada`", inline: true },
            { name: "Documentação:", value: "[docs.kavropay.online](https://docs.kavropay.online)", inline: true },
        )
        .setThumbnail(interaction.guild.iconURL({ dynamic: true }))

    const row = new ActionRowBuilder().addComponents(
        botaoAtivar("kavropay", dbep.get("9")),
        new ButtonBuilder()
            .setStyle(2)
            .setCustomId("config_pagamentos_kavropay_chave")
            .setLabel("Alterar API Key")
            .setEmoji(dbep.get("32")),
        botaoVoltar(),
    )

    const payload = { embeds: [embed], components: [row], content: "" }
    if (interaction.deferred || interaction.replied) return interaction.editReply(payload).catch(() => {})
    return interaction.update(payload).catch(() => {})
}

/////// NUBANK (PIX MANUAL) //////

async function painelNubank(interaction) {
    const chave = String(dbc.get("pagamentos.nubank.chave") || dbc.get("pagamentos.semiauto.chave") || "").trim()
    const tipo = dbc.get("pagamentos.nubank.tipo") || dbc.get("pagamentos.semiauto.tipo") || "Não informado"
    const nome = dbc.get("pagamentos.nubank.nome") || "Não informado"
    const cidade = dbc.get("pagamentos.nubank.cidade") || "Não informado"

    const embed = new EmbedBuilder()
        .setAuthor({ name: "Configurando Nubank (Pix manual)", iconURL: interaction.user.displayAvatarURL({ dynamic: true }) })
        .setColor(dbc.get("color"))
        .setDescription(
            `Olá ${interaction.user} <:nl_wave:1577490782947123200>.\n- Neste método o Pix vai direto para a sua chave, sem gateway. ` +
            `O bot gera o **Pix Copia e Cola** e a staff aprova o carrinho manualmente após conferir o comprovante.`
        )
        .addFields(
            { name: "Método:", value: linhaStatus("nubank"), inline: true },
            { name: "Chave:", value: `\`${formatarChave(chave)}\``, inline: true },
            { name: "Tipo:", value: `\`${tipo}\``, inline: true },
            { name: "Recebedor:", value: `\`${nome}\` / \`${cidade}\``, inline: true },
        )
        .setThumbnail(interaction.guild.iconURL({ dynamic: true }))

    const row = new ActionRowBuilder().addComponents(
        botaoAtivar("nubank", dbep.get("32")),
        new ButtonBuilder()
            .setStyle(2)
            .setCustomId("config_pagamentos_nubank_chave")
            .setLabel("Alterar Chave Pix")
            .setEmoji(dbep.get("32")),
        new ButtonBuilder()
            .setStyle(2)
            .setCustomId("config_pagamentos_nubank_dados")
            .setLabel("Dados do Recebedor")
            .setEmoji(dbep.get("33")),
        botaoVoltar(),
    )

    const payload = { embeds: [embed], components: [row], content: "" }
    if (interaction.deferred || interaction.replied) return interaction.editReply(payload).catch(() => {})
    return interaction.update(payload).catch(() => {})
}

module.exports = {
    name: "interactionCreate",
    run: async (interaction) => {
        const customId = interaction.customId || ""

        try {
            // ── Abertura dos painéis ───────────────────────────────────────
            if (customId === "config_pagamentos_kavropay") return painelKavroPay(interaction)
            if (customId === "config_pagamentos_nubank") return painelNubank(interaction)

            // ── Troca de método ────────────────────────────────────────────
            if (customId === "config_pagamentos_usar_kavropay") {
                Pagamentos.setMetodo("kavropay")
                return painelKavroPay(interaction)
            }
            if (customId === "config_pagamentos_usar_nubank") {
                Pagamentos.setMetodo("nubank")
                return painelNubank(interaction)
            }

            // ── KavroPay: credenciais ──────────────────────────────────────
            if (customId === "config_pagamentos_kavropay_chave") {
                const modal = new ModalBuilder()
                    .setCustomId("modal_config_pagamentos_kavropay_chave")
                    .setTitle("API Key da KavroPay")
                    .addComponents(
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder()
                                .setCustomId("text")
                                .setLabel("API Key (kvk_live_...)")
                                .setPlaceholder("Cole aqui a sua API Key")
                                .setStyle(1)
                                .setRequired(false)
                                .setValue(KavroPay.getApiKey())
                        )
                    )
                return interaction.showModal(modal)
            }

            if (interaction.isModalSubmit() && customId === "modal_config_pagamentos_kavropay_chave") {
                const valor = interaction.fields.getTextInputValue("text").trim()

                if (valor) {
                    dbc.set("pagamentos.kavropay.api_key", valor)
                } else {
                    dbc.delete("pagamentos.kavropay.api_key")
                }

                await interaction.deferUpdate().catch(() => {})
                await painelKavroPay(interaction)
                return interaction.followUp({
                    content: `${dbe.get("6")} | API Key ${valor ? "salva" : "removida"} com sucesso!`,
                    flags: 64,
                }).catch(() => {})
            }

            // ── Nubank: chave Pix ──────────────────────────────────────────
            if (customId === "config_pagamentos_nubank_chave") {
                const modal = new ModalBuilder()
                    .setCustomId("modal_config_pagamentos_nubank_chave")
                    .setTitle("Chave Pix do Nubank")
                    .addComponents(
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder()
                                .setCustomId("chave")
                                .setLabel("Chave Pix")
                                .setPlaceholder("CPF, CNPJ, e-mail, telefone ou chave aleatória")
                                .setStyle(1)
                                .setRequired(true)
                                .setValue(String(dbc.get("pagamentos.nubank.chave") || dbc.get("pagamentos.semiauto.chave") || ""))
                        ),
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder()
                                .setCustomId("tipo")
                                .setLabel("Tipo da chave")
                                .setPlaceholder("CPF / CNPJ / EMAIL / TELEFONE / ALEATORIA")
                                .setStyle(1)
                                .setRequired(false)
                                .setValue(String(dbc.get("pagamentos.nubank.tipo") || dbc.get("pagamentos.semiauto.tipo") || "CPF"))
                        )
                    )
                return interaction.showModal(modal)
            }

            if (interaction.isModalSubmit() && customId === "modal_config_pagamentos_nubank_chave") {
                const chave = interaction.fields.getTextInputValue("chave").trim()
                const tipo = interaction.fields.getTextInputValue("tipo").trim() || "CPF"

                dbc.set("pagamentos.nubank.chave", chave)
                dbc.set("pagamentos.nubank.tipo", tipo.toUpperCase())
                // Mantém compatibilidade com o painel antigo (semiauto).
                dbc.set("pagamentos.semiauto.chave", chave)
                dbc.set("pagamentos.semiauto.tipo", tipo.toUpperCase())

                await interaction.deferUpdate().catch(() => {})
                await painelNubank(interaction)
                return interaction.followUp({ content: `${dbe.get("6")} | Chave Pix salva com sucesso!`, flags: 64 }).catch(() => {})
            }

            // ── Nubank: dados do recebedor ─────────────────────────────────
            if (customId === "config_pagamentos_nubank_dados") {
                const modal = new ModalBuilder()
                    .setCustomId("modal_config_pagamentos_nubank_dados")
                    .setTitle("Dados do Recebedor")
                    .addComponents(
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder()
                                .setCustomId("nome")
                                .setLabel("Nome do recebedor")
                                .setPlaceholder("Como aparece no extrato (máx. 25)")
                                .setStyle(1)
                                .setRequired(false)
                                .setValue(String(dbc.get("pagamentos.nubank.nome") || ""))
                        ),
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder()
                                .setCustomId("cidade")
                                .setLabel("Cidade do recebedor")
                                .setPlaceholder("Ex: SAO PAULO (máx. 15)")
                                .setStyle(1)
                                .setRequired(false)
                                .setValue(String(dbc.get("pagamentos.nubank.cidade") || ""))
                        )
                    )
                return interaction.showModal(modal)
            }

            if (interaction.isModalSubmit() && customId === "modal_config_pagamentos_nubank_dados") {
                const nome = interaction.fields.getTextInputValue("nome").trim()
                const cidade = interaction.fields.getTextInputValue("cidade").trim()

                if (nome) dbc.set("pagamentos.nubank.nome", nome)
                else dbc.delete("pagamentos.nubank.nome")

                if (cidade) dbc.set("pagamentos.nubank.cidade", cidade)
                else dbc.delete("pagamentos.nubank.cidade")

                await interaction.deferUpdate().catch(() => {})
                await painelNubank(interaction)
                return interaction.followUp({ content: `${dbe.get("6")} | Dados do recebedor salvos!`, flags: 64 }).catch(() => {})
            }
        } catch (error) {
            console.error("[Pagamentos] Erro ao processar painel:", error)
            if (interaction.deferred || interaction.replied) {
                await interaction.followUp({ content: `${dbe.get("13")} | Ocorreu um erro ao processar essa ação.`, flags: 64 }).catch(() => {})
            } else {
                await interaction.reply({ content: `${dbe.get("13")} | Ocorreu um erro ao processar essa ação.`, flags: 64 }).catch(() => {})
            }
        }
    },
}
