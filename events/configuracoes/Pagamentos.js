const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ModalBuilder, TextInputBuilder, StringSelectMenuBuilder } = require("discord.js")
const { JsonDatabase } = require("wio.db")

const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" })
const dbep = new JsonDatabase({ databasePath: "./json/emojisGlob.json" })
const dbe = new JsonDatabase({ databasePath: "./json/emojis.json" })

const Pagamentos = require("../../Functions/Pagamentos")
const KavroPay = require("../../Functions/KavroPay")
const { formatarChave } = require("../../Functions/PixEstatico")
const ImapPixMonitor = require("../../Functions/ImapPixMonitor")
const { listarBancos } = require("../../Functions/BankPixParsers")

function linhaStatus(metodo) {
    return Pagamentos.getMetodo() === metodo
        ? `<:nl_green_circle:1583987760744894577> \`Ativo\``
        : `<:nl_red_circle:1583988000902348840> \`Inativo\``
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
        .setCustomId(`config_pagamentos_metodo`)
        .setLabel("Voltar")
        .setEmoji(dbep.get("29"))
}

/////// KAVROPAY //////

async function painelKavroPay(interaction) {
    const chave = KavroPay.getApiKey()

    const embed = new EmbedBuilder()
        .setAuthor({ name: "Configurando KavroPay", iconURL: interaction.user.displayAvatarURL({ dynamic: true }) })
        .setColor(dbc.get("color"))
        .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- A KavroPay gera cobranças Pix automáticas com confirmação por webhook/polling.`)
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

async function painelNubank(interaction) { // semi-manual
    const chave = String(dbc.get("pagamentos.nubank.chave") || dbc.get("pagamentos.semiauto.chave") || "").trim()
    const tipo = dbc.get("pagamentos.nubank.tipo") || dbc.get("pagamentos.semiauto.tipo") || "Não informado"
    const nome = dbc.get("pagamentos.nubank.nome") || "Não informado"
    const cidade = dbc.get("pagamentos.nubank.cidade") || "Não informado"

    const embed = new EmbedBuilder()
        .setAuthor({ name: "Configurando Pix semi-manual", iconURL: interaction.user.displayAvatarURL({ dynamic: true }) })
        .setColor(dbc.get("color"))
        .setDescription(
            `Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Neste método o Pix vai direto para a sua chave, sem gateway. ` +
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



function limparConfigIMAP() {
    dbc.delete("pagamentos.imap.host")
    dbc.delete("pagamentos.imap.port")
    dbc.delete("pagamentos.imap.user")
    dbc.delete("pagamentos.imap.pass")
    dbc.delete("pagamentos.imap.secure")
    dbc.delete("pagamentos.imap.mailbox")
    dbc.delete("pagamentos.imap.banco")
    dbc.delete("pagamentos.imap.janela_minutos")
}

async function painelImap(interaction) {
    try {
    const cfg = dbc.get("pagamentos.imap") || {}
    const metodoAtual = Pagamentos.getMetodo() === "imap"
    const bancos = listarBancos()
    const selecionadoRaw = String(cfg.banco || "todos").toLowerCase()
    const selecionadosArr = selecionadoRaw.split(",").map(x => x.trim()).filter(Boolean)
    const nomeBanco = (selecionadosArr.length === 0 || selecionadosArr.includes("todos"))
        ? "Todos (detecta pelo e-mail)"
        : selecionadosArr.map(id => bancos.find(b => b.id === id)?.nome || id).join(", ")

    const embed = new EmbedBuilder()
        .setAuthor({ name: "Pagamentos • IMAP (Pix automático por e-mail)", iconURL: interaction.guild?.iconURL?.({}) || interaction.user?.displayAvatarURL?.({}) })
        .setColor(dbc.get("color") || "#5865F2")
        .setDescription(
            "<:nl_robot:1583988037133918329> **Como funciona:** o bot lê o e-mail onde seu banco envia \"Pix recebido\" e aprova o carrinho automaticamente quando o valor bater.\n" +
            "<:nl_bank:1583987623268196444> **Selecione seu(s) banco(s)** no menu abaixo (ou deixe em **Todos**).\n\n" +
            "<:nl_warning:1583988134457122918> **Importante:**\n" +
            "- Use um e-mail dedicado e **senha de app** (não a senha normal).\n" +
            "- Configure a **chave Pix de recebimento** para gerar o QR Code.\n" +
            "- Confirma por **valor + janela de tempo** e evita e-mails duplicados. Se houver 2 carrinhos com o mesmo valor ao mesmo tempo, não confirma automaticamente (segurança)."
        )
        .addFields(
            { name: "<:nl_green_circle:1583987760744894577> Status do método", value: metodoAtual ? "`Ativo`" : "`Inativo`", inline: true },
            { name: "<:nl_bank:1583987623268196444> Banco selecionado", value: "`" + nomeBanco + "`", inline: true },
            { name: "<:nl_hourglass:1583987776586653839> Janela / Pasta", value: "`" + (cfg.janela_minutos || 30) + " min` / `" + (cfg.mailbox || "INBOX") + "`", inline: true },
            { name: "<:nl_link:1583987828306628700> Host IMAP", value: cfg.host ? "```\n" + cfg.host + "\n```" : "`Não configurado.`", inline: true },
            { name: "<:nl_lock:1583987832886657024> Porta / SSL", value: "```\n" + (cfg.port || 993) + " / " + (String(cfg.secure || "true") !== "false" ? "SSL ON" : "SSL OFF") + "\n```", inline: true },
            { name: "<:nl_mail:1583987840927273000> E-mail (usuário)", value: cfg.user ? "```\n" + cfg.user + "\n```" : "`Não configurado.`", inline: true },
            { name: "<:nl_key:1583987800246587424> Senha / Senha de app", value: cfg.pass ? "`Configurada (oculta)`" : "`Não configurada.`", inline: true },
            { name: "<:nl_money_bag:1583987865510084618> Chave Pix (recebimento)", value: (cfg.chave || dbc.get("pagamentos.nubank.chave") || dbc.get("pagamentos.semiauto.chave")) ? "```\n" + (cfg.chave || dbc.get("pagamentos.nubank.chave") || dbc.get("pagamentos.semiauto.chave")) + "\n```" : "`Use a mesma do Pix semi-manual ou configure aqui.`", inline: false },
        )

    const selecionados = new Set(String(cfg.banco || "todos").toLowerCase().split(",").map(x => x.trim()).filter(Boolean))
    const todosSelecionado = selecionados.has("todos") || selecionados.size === 0
    const prioridade = ["mercadopago","nubank","itau","bradesco","bb","caixa","santander","inter","c6","picpay","pagbank","btg","sicredi","sicoob","neon","original","stone","infinitepay","will","next","pan","bv","agibank"];
    const porId = new Map(bancos.map(b => [b.id, b]));
    const ordenados = [];
    for (const id of prioridade) { const b = porId.get(id); if (b) { ordenados.push(b); porId.delete(id); } }
    for (const b of bancos) { if (porId.has(b.id)) { ordenados.push(b); porId.delete(b.id); } }
    const top = ordenados.slice(0, 24);

    const opcoes = [
        {
            label: "Todos os bancos (auto)",
            value: "todos",
            description: "Detecta automaticamente pelo e-mail (recomendado)",
            emoji: { name: "\uD83C\uDFE6" },
            default: todosSelecionado,
        },
        ...top.map(b => ({
            label: b.nome.slice(0, 100),
            value: b.id,
            description: ("Confirmar Pix recebido via " + b.nome).slice(0, 100),
            default: !todosSelecionado && selecionados.has(b.id),
        }))
    ]

    const rowBanco = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId("config_pagamentos_imap_banco")
            .setPlaceholder("Selecione seu(s) banco(s) (ou Todos)")
            .setMinValues(1)
            .setMaxValues(Math.min(25, opcoes.length))
            .addOptions(opcoes.slice(0, 25))
    )

    const row1 = new ActionRowBuilder().addComponents(
        botaoAtivar("imap", dbep.get("16")),
        new ButtonBuilder().setStyle(1).setCustomId("config_pagamentos_imap_conexao").setLabel("Configurar conexão IMAP").setEmoji(dbep.get("10")),
        new ButtonBuilder().setStyle(1).setCustomId("config_pagamentos_imap_pix").setLabel("Configurar chave Pix").setEmoji(dbep.get("15")),
    )

    const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(2).setCustomId("config_pagamentos_imap_testar").setLabel("Testar conexão").setEmoji(dbep.get("4")),
        new ButtonBuilder().setStyle(4).setCustomId("config_pagamentos_imap_limpar").setLabel("Limpar config IMAP").setEmoji(dbep.get("2")),
        botaoVoltar(),
    )

    const payload = { embeds: [embed], components: [rowBanco, row1, row2], content: "" }
    try {
        if (interaction.deferred || interaction.replied) return await interaction.editReply(payload)
        return await interaction.update(payload)
    } catch (e) {
        try {
            if (!interaction.deferred && !interaction.replied) await interaction.deferUpdate()
            return await interaction.editReply(payload)
        } catch (e2) {
            console.error("[Pagamentos] Erro ao renderizar painel IMAP:", e2?.message || e2)
            try {
                if (interaction.deferred || interaction.replied) return await interaction.followUp({ content: "<:nl_warning:1583988134457122918> | Erro ao abrir painel IMAP: " + String(e2?.message || e2).slice(0, 180), flags: 64 })
                return await interaction.reply({ content: "<:nl_warning:1583988134457122918> | Erro ao abrir painel IMAP: " + String(e2?.message || e2).slice(0, 180), flags: 64 })
            } catch {}
        }
    }
    } catch (err) {
        console.error("[Pagamentos] Erro interno painelImap:", err)
        try {
            const msg = { content: "<:nl_warning:1583988134457122918> | Erro ao abrir painel IMAP: " + String(err?.message || err).slice(0, 180), flags: 64 }
            if (interaction.deferred || interaction.replied) return await interaction.followUp(msg)
            return await interaction.reply(msg)
        } catch {}
    }
}

module.exports = {
    name: "interactionCreate",
    run: async (interaction) => {
        const customId = interaction.customId || ""

        try {
            // ── Abertura dos painéis ───────────────────────────────────────
            if (customId === "config_pagamentos_kavropay") return painelKavroPay(interaction)
            if (customId === "config_pagamentos_nubank") return painelNubank(interaction)
            if (customId === "config_pagamentos_imap") {
                try {
                    // ack rápido para nunca cair no watchdog ("não respondeu a tempo")
                    if (!interaction.deferred && !interaction.replied) {
                        await interaction.deferUpdate().catch(() => {})
                    }
                    return await painelImap(interaction)
                } catch (e) {
                    console.error("[Pagamentos] Erro ao abrir painel IMAP:", e)
                    const msg = { content: "<:nl_warning:1583988134457122918> | Erro ao abrir painel IMAP: " + String(e?.message || e).slice(0, 180), flags: 64 }
                    if (interaction.deferred || interaction.replied) return interaction.followUp(msg).catch(() => {})
                    return interaction.reply(msg).catch(() => {})
                }
            }

            if (customId === "config_pagamentos_imap_banco" && interaction.isStringSelectMenu()) {
                let values = Array.isArray(interaction.values) ? interaction.values.map(v => String(v).toLowerCase()).filter(Boolean) : []
                if (values.length === 0) values = ["todos"]
                // se "todos" foi selecionado junto com outros, prioriza "todos"
                const banco = values.includes("todos") ? "todos" : values.join(",")
                dbc.set("pagamentos.imap.banco", banco)
                if (!interaction.deferred && !interaction.replied) await interaction.deferUpdate().catch(() => {})
                return painelImap(interaction)
            }

            // ── Troca de método ────────────────────────────────────────────
            if (customId === "config_pagamentos_usar_kavropay") {
                Pagamentos.setMetodo("kavropay")
                return painelKavroPay(interaction)
            }
            if (customId === "config_pagamentos_usar_nubank") {
                Pagamentos.setMetodo("nubank")
                return painelNubank(interaction)
            }

            if (customId === "config_pagamentos_usar_imap") {
                Pagamentos.setMetodo("imap")
                return painelImap(interaction)
            }

            if (customId === "config_pagamentos_imap_conexao") {
                const modal = new ModalBuilder()
                    .setCustomId("modal_config_pagamentos_imap_conexao")
                    .setTitle("Configurar IMAP (e-mail)")
                    .addComponents(
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder().setCustomId("host").setLabel("Host IMAP (ex: imap.gmail.com)").setPlaceholder("imap.seuprovedor.com").setStyle(1).setRequired(true).setValue(String(dbc.get("pagamentos.imap.host") || ""))
                        ),
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder().setCustomId("port_secure").setLabel("Porta e SSL (porta;ssl)").setPlaceholder("993;true").setStyle(1).setRequired(false).setValue(String(dbc.get("pagamentos.imap.port") || 993) + ";" + String(dbc.get("pagamentos.imap.secure") || "true"))
                        ),
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder().setCustomId("user").setLabel("E-mail (usuário IMAP)").setPlaceholder("seuemail@provedor.com").setStyle(1).setRequired(true).setValue(String(dbc.get("pagamentos.imap.user") || ""))
                        ),
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder().setCustomId("pass").setLabel("Senha / Senha de app").setPlaceholder("Cole a senha de app aqui").setStyle(1).setRequired(true)
                        ),
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder().setCustomId("mailbox_janela").setLabel("Pasta IMAP e janela (min)").setPlaceholder("INBOX;30").setStyle(1).setRequired(false).setValue(String(dbc.get("pagamentos.imap.mailbox") || "INBOX") + ";" + String(dbc.get("pagamentos.imap.janela_minutos") || 30))
                        ),
                    )
                return interaction.showModal(modal)
            }

            if (interaction.isModalSubmit() && customId === "modal_config_pagamentos_imap_conexao") {
                const host = interaction.fields.getTextInputValue("host").trim()
                const portSecure = (interaction.fields.getTextInputValue("port_secure") || "993;true").trim()
                const user = interaction.fields.getTextInputValue("user").trim()
                const pass = interaction.fields.getTextInputValue("pass")
                const extra = (interaction.fields.getTextInputValue("mailbox_janela") || "INBOX;30").trim()
                const parts1 = portSecure.split(";")
                const parts2 = extra.split(";")
                const port = Math.max(1, Number((parts1[0] || "993").trim()) || 993)
                const secure = String(parts1[1] === undefined ? "true" : parts1[1]).trim().toLowerCase() !== "false"
                const mailbox = String(parts2[0] || "INBOX").trim() || "INBOX"
                const banco = String(dbc.get("pagamentos.imap.banco") || "todos").trim().toLowerCase() || "todos"
                const janela = Math.max(5, Number((parts2[1] || "30").trim()) || 30)
                dbc.set("pagamentos.imap.host", host)
                dbc.set("pagamentos.imap.port", port)
                dbc.set("pagamentos.imap.secure", secure ? "true" : "false")
                dbc.set("pagamentos.imap.user", user)
                dbc.set("pagamentos.imap.pass", pass)
                dbc.set("pagamentos.imap.mailbox", mailbox)
                dbc.set("pagamentos.imap.banco", banco)
                dbc.set("pagamentos.imap.janela_minutos", janela)
                await interaction.deferUpdate().catch(() => {})
                await painelImap(interaction)
                return interaction.followUp({ content: "<:nl_green_circle:1583987760744894577> Configuração IMAP salva. Use **Testar conexão** para validar.", ephemeral: true }).catch(() => {})
            }

            if (customId === "config_pagamentos_imap_pix") {
                const modal = new ModalBuilder()
                    .setCustomId("modal_config_pagamentos_imap_pix")
                    .setTitle("Chave Pix para o modo IMAP")
                    .addComponents(
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder().setCustomId("chave").setLabel("Chave Pix de recebimento").setPlaceholder("CPF/CNPJ/e-mail/telefone/aleatória").setStyle(1).setRequired(true).setValue(String(dbc.get("pagamentos.imap.chave") || dbc.get("pagamentos.nubank.chave") || dbc.get("pagamentos.semiauto.chave") || ""))
                        ),
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder().setCustomId("tipo_chave").setLabel("Tipo da chave (texto livre)").setPlaceholder("CPF / CNPJ / Email / Telefone / Aleatória").setStyle(1).setRequired(false).setValue(String(dbc.get("pagamentos.imap.tipo_chave") || dbc.get("pagamentos.nubank.tipo_chave") || ""))
                        ),
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder().setCustomId("nome").setLabel("Nome do recebedor (Pix)").setPlaceholder("NOME").setStyle(1).setRequired(false).setValue(String(dbc.get("pagamentos.imap.nome") || dbc.get("pagamentos.nubank.nome") || "PAGAMENTO"))
                        ),
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder().setCustomId("cidade").setLabel("Cidade do recebedor (Pix)").setPlaceholder("SAO PAULO").setStyle(1).setRequired(false).setValue(String(dbc.get("pagamentos.imap.cidade") || dbc.get("pagamentos.nubank.cidade") || "SAO PAULO"))
                        ),
                    )
                return interaction.showModal(modal)
            }

            if (interaction.isModalSubmit() && customId === "modal_config_pagamentos_imap_pix") {
                const chave = interaction.fields.getTextInputValue("chave").trim()
                const tipo = (interaction.fields.getTextInputValue("tipo_chave") || "").trim()
                const nome = (interaction.fields.getTextInputValue("nome") || "PAGAMENTO").trim()
                const cidade = (interaction.fields.getTextInputValue("cidade") || "SAO PAULO").trim()
                if (chave) dbc.set("pagamentos.imap.chave", chave)
                if (tipo) dbc.set("pagamentos.imap.tipo_chave", tipo); else dbc.delete("pagamentos.imap.tipo_chave")
                dbc.set("pagamentos.imap.nome", nome || "PAGAMENTO")
                dbc.set("pagamentos.imap.cidade", cidade || "SAO PAULO")
                await interaction.deferUpdate().catch(() => {})
                await painelImap(interaction)
                return interaction.followUp({ content: "Chave Pix do IMAP salva.", ephemeral: true }).catch(() => {})
            }

            if (customId === "config_pagamentos_imap_testar") {
                await interaction.deferReply({ ephemeral: true }).catch(() => {})
                const r = await ImapPixMonitor.testarConexao().catch(e => ({ ok: false, erro: e?.message || String(e) }))
                if (r && r.ok) {
                    return interaction.editReply({ content: "<:nl_green_circle:1583987760744894577> Conexão IMAP OK. " + (r.info || "") }).catch(() => {})
                }
                return interaction.editReply({ content: "<:nl_red_circle:1583988000902348840> Falha na conexão IMAP: " + ((r && r.erro) || "erro desconhecido") }).catch(() => {})
            }

            if (customId === "config_pagamentos_imap_limpar") {
                limparConfigIMAP()
                await interaction.deferUpdate().catch(() => {})
                await painelImap(interaction)
                return interaction.followUp({ content: "<:nl_trash:1583988107059925049> Configuração IMAP limpa (chave Pix IMAP também removida; a do Pix semi-manual permanece).", ephemeral: true }).catch(() => {})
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
