const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder} = require("discord.js")
const { JsonDatabase } = require("wio.db")
const dbp = new JsonDatabase({ databasePath: "./json/perms.json"})
const dbe = new JsonDatabase({ databasePath: "./json/emojis.json"})
const pkg = new JsonDatabase({ databasePath: "./package.json"})
const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json"})
const Discord = require("discord.js")
const dbep = new JsonDatabase({ databasePath: "./json/emojisGlob.json"})
const cfg = new JsonDatabase({ databasePath: "./json/configGlob.json"})
const dbs = new JsonDatabase({ databasePath: "./json/saldo.json"})
const { horariosAutoRepost, normalizarHorario, testarAutoRepost } = require("../../Functions/AutoRepost")
const { limiteConfigurado } = require("../../Functions/RestockAlert")

function montarEmbedRestock(interaction) {
    const ligado = dbc.get("restock.sistema") === "ON"
    const canal = dbc.get("restock.canal")
    const limite = limiteConfigurado()

    const embed = new EmbedBuilder()
        .setAuthor({ name: "Configurando Alerta de Estoque", iconURL: interaction.user.displayAvatarURL({ dynamic: true }) })
        .setColor(dbc.get("color"))
        .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- O bot avisa no canal escolhido quando o estoque de um produto ficar baixo ou zerar.`)
        .setThumbnail(interaction.guild.iconURL({ dynamic: true }))
        .addFields(
            { name: `Sistema:`, value: ligado ? `${dbep.get("4")} Ligado` : `${dbep.get("2")} Desligado`, inline: true },
            { name: `Canal:`, value: canal ? `<#${canal}>` : "Não definido", inline: true },
            { name: `Avisar com:`, value: `\`${limite}\` item(ns) ou menos`, inline: true },
        )

    const canalSelect = new ActionRowBuilder()
        .addComponents(
            new Discord.ChannelSelectMenuBuilder()
                .setChannelTypes(Discord.ChannelType.GuildText)
                .setCustomId("config_mod_restock_canal")
                .setPlaceholder("Selecione o canal dos avisos.")
                .setMaxValues(1)
        )

    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setStyle(ligado ? 4 : 3)
                .setCustomId(`config_mod_restock_sistema`)
                .setLabel(ligado ? "Desligar Sistema" : "Ligar Sistema")
                .setEmoji(dbep.get(ligado ? "4" : "2")),
            new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_mod_restock_limite`)
                .setLabel(`Alterar Limite`)
                .setEmoji(dbep.get("34")),
            new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_mod`)
                .setLabel(`Voltar`)
                .setEmoji(dbep.get("29")),
        )

    return { embeds: [embed], components: [canalSelect, row], content: "" }
}

function montarEmbedAutoRepost(interaction) {
    const horarios = horariosAutoRepost()
    const ligado = dbc.get("autorepost.sistema") === "ON"

    const embed = new EmbedBuilder()
    .setAuthor({ name: "Configurando Auto Repost", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
    .setColor(dbc.get("color"))
    .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- O Auto Repost reenvia todos os painéis de venda no horário definido, deixando eles sempre no fim do canal.`)
    .setThumbnail(interaction.guild.iconURL({ dynamic: true }))
    .addFields(
        { name: `Sistema:`, value: ligado ? "`✅ Ligado`" : "`❌ Desligado`", inline: true },
        { name: `Horários:`, value: horarios.length ? horarios.map(h => `\`${h}\``).join(", ") : "Nenhum horário definido.", inline: true },
    )

    const row = new ActionRowBuilder()
    .addComponents(
        new ButtonBuilder()
        .setStyle(ligado ? 3 : 4)
        .setCustomId(`config_mod_autorepost_sistema`)
        .setLabel(ligado ? "Desligar Sistema" : "Ligar Sistema")
        .setEmoji(dbep.get(ligado ? "4" : "2")),
        new ButtonBuilder()
        .setStyle(2)
        .setCustomId(`config_mod_autorepost_horarios`)
        .setLabel(`Alterar Horários`)
        .setEmoji(dbep.get("34")),
        new ButtonBuilder()
        .setStyle(2)
        .setCustomId(`config_mod_autorepost_agora`)
        .setLabel(`Repostar Agora`)
        .setEmoji(dbep.get("6")),
        new ButtonBuilder()
        .setStyle(1)
        .setCustomId(`config_mod`)
        .setLabel(`Voltar`)
        .setEmoji(dbep.get("29")),
    )

    return { embeds: [embed], components: [row], content: "" }
}

module.exports = {
    name: "interactionCreate",
    run: async (interaction, client) => {
      try {
        if (interaction.customId === "config_mod") {

            const embed = new EmbedBuilder()
            .setAuthor({ name: "Configurando Sistemas", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
            .setColor(dbc.get("color"))
            .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Configure os sistemas que o seu bot tem incluso.`)
            .setThumbnail(interaction.guild.iconURL({ dynamic:true }))

            let emjvol = dbep.get(`29`)
            let emjesc = dbep.get(`22`)
            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_mod_logs`)
                .setLabel(`Moderação`)
                .setEmoji(emjesc),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_mod_autorepost`)
                .setLabel(`Auto Repost`)
                .setEmoji(dbep.get("6")),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_mod_restock`)
                .setLabel(`Alerta de Estoque`)
                .setEmoji(dbep.get("23")),
            )
            const rowvol = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_voltar`)
                .setLabel(`Voltar`)
                .setEmoji(emjvol),
            )
            interaction.update({ embeds: [embed], components: [row, rowvol], content: "", ephemeral:true})
        }
        if (interaction.customId === "config_mod_autorepost") {
            await interaction.update(montarEmbedAutoRepost(interaction))
        }
        if (interaction.customId === "config_mod_autorepost_sistema") {
            const ligado = dbc.get(`autorepost.sistema`) === "ON"
            dbc.set(`autorepost.sistema`, ligado ? "OFF" : "ON")
            await interaction.update(montarEmbedAutoRepost(interaction))
        }
        if (interaction.customId === "config_mod_autorepost_horarios") {
            const modal = new ModalBuilder()
            .setTitle("Auto Repost • Horários")
            .setCustomId(`modal_config_mod_autorepost_horarios`)

            const text = new TextInputBuilder()
            .setStyle(1)
            .setCustomId("text1")
            .setLabel(`Horários (HH:MM, separados por vírgula)`)
            .setPlaceholder(`Ex: 09:00, 15:00, 21:00`)
            .setMaxLength(100)
            .setRequired(true)
            .setValue(horariosAutoRepost().join(", "))

            modal.addComponents(new ActionRowBuilder().addComponents(text))

            await interaction.showModal(modal)
        }
        if (interaction.isModalSubmit() && interaction.customId === "modal_config_mod_autorepost_horarios") {
            const texto = interaction.fields.getTextInputValue("text1")
            const partes = String(texto || "").split(/[,\s;]+/).filter(Boolean)
            const validos = []
            const invalidos = []

            for (const parte of partes) {
                const normal = normalizarHorario(parte)
                if (normal) {
                    if (!validos.includes(normal)) validos.push(normal)
                } else {
                    invalidos.push(parte)
                }
            }

            if (invalidos.length || validos.length === 0) {
                return interaction.reply({ content: `${dbe.get("13")} | Horário inválido: ${invalidos.map(v => `\`${v}\``).join(", ") || "nenhum horário informado"}.\nUse o formato \`HH:MM\`, ex: \`09:00, 15:00, 21:00\`.`, ephemeral: true })
            }

            validos.sort()
            dbc.set(`autorepost.horarios`, validos)

            await interaction.update(montarEmbedAutoRepost(interaction))
            await interaction.followUp({ content: `${dbe.get("6")} | Horários salvos: ${validos.map(h => `\`${h}\``).join(", ")}.`, ephemeral: true }).catch(() => {})
        }
        if (interaction.customId === "config_mod_autorepost_agora") {
            await interaction.deferReply({ ephemeral: true })
            const resultado = await testarAutoRepost(interaction.client).catch(() => null)
            if (!resultado) {
                return interaction.editReply({ content: `${dbe.get("13")} | Não consegui repostar os painéis agora.` })
            }
            return interaction.editReply({ content: `${dbe.get("6")} | Repostagem concluída: **${resultado.enviados}** painel(is) reenviado(s)${resultado.falhas ? `, **${resultado.falhas}** falha(s)` : ""}.` })
        }
        if (interaction.customId === "config_mod_restock") {
            await interaction.update(montarEmbedRestock(interaction))
        }
        if (interaction.customId === "config_mod_restock_sistema") {
            const ligado = dbc.get(`restock.sistema`) === "ON"
            if (!ligado && !dbc.get(`restock.canal`)) {
                return interaction.reply({ content: `${dbe.get("13")} | Selecione o canal dos avisos antes de ligar o sistema!`, ephemeral: true })
            }
            dbc.set(`restock.sistema`, ligado ? "OFF" : "ON")
            await interaction.update(montarEmbedRestock(interaction))
        }
        if (interaction.customId === "config_mod_restock_limite") {
            const modal = new ModalBuilder()
                .setTitle("Alerta de Estoque • Limite")
                .setCustomId(`modal_config_mod_restock_limite`)

            const text = new TextInputBuilder()
                .setStyle(1)
                .setCustomId("text1")
                .setLabel(`Avisar quando o estoque for <= a`)
                .setPlaceholder(`Ex: 3 (0 = avisar só quando zerar)`)
                .setMaxLength(5)
                .setRequired(true)
                .setValue(String(limiteConfigurado()))

            modal.addComponents(new ActionRowBuilder().addComponents(text))
            await interaction.showModal(modal)
        }
        if (interaction.isModalSubmit() && interaction.customId === "modal_config_mod_restock_limite") {
            const texto = String(interaction.fields.getTextInputValue("text1") || "").trim()
            const limite = Number(texto)

            if (!Number.isInteger(limite) || limite < 0) {
                return interaction.reply({ content: `${dbe.get("13")} | Limite inválido! Informe um número inteiro igual ou maior que zero.`, ephemeral: true })
            }

            dbc.set(`restock.limite`, limite)
            await interaction.update(montarEmbedRestock(interaction))
            await interaction.followUp({ content: `${dbe.get("6")} | Limite de aviso atualizado para \`${limite}\`.`, ephemeral: true }).catch(() => {})
        }
        if (interaction.customId === "config_mod_logs") {
            const embed = new EmbedBuilder()
            .setAuthor({ name: "Configurando Moderação", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
            .setColor(dbc.get("color"))
            .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Configure os sistemas de moderação para gerenciar melhor o seu servidor.`)
            .setThumbnail(interaction.guild.iconURL({ dynamic:true }))
            .addFields()

            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId("config_mod_logs_entrada")
                .setLabel("Entrada & Saída")
                .setEmoji(dbep.get(`41`)),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId("config_mod_logs_staff")
                .setLabel("Logs Staff")
                .setEmoji(dbep.get(`34`)),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId("config_mod_logs_block")
                .setLabel("Bloqueador de frases")
                .setEmoji(dbep.get(`17`)),
            )
            const rowvol = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_mod`)
                .setLabel(`Voltar`)
                .setEmoji(dbep.get("29")),
            )
            interaction.update({ embeds: [embed], components: [row, rowvol]})
        }
        async function config_mod_logs_block(interaction) {
            let frases = "";

            const arrayFrases = await dbc.get(`blockerFrases.frases`) || [];
            frases = arrayFrases.map(entry => `\`${entry}\``).join(', ') + '.';

            const embed = new EmbedBuilder()
            .setAuthor({ name: "Configurando Bloqueador de Frases", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
            .setColor(dbc.get("color"))
            .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Configure o bloqueador de frases para um ambiente controlado no seu servidor.`)
            .setThumbnail(interaction.guild.iconURL({ dynamic:true }))
            .addFields(
                { name: `Frases Registradas:`, value: `${frases !== "." ? frases : "Nenhuma frase registrada."}`, inline:true }
            )

            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId("config_mod_logs_block_editar")
                .setLabel("Editar Frases")
                .setEmoji(dbep.get("1")),
                new ButtonBuilder()
                .setStyle(4)
                .setCustomId("config_mod_logs_block_resetar")
                .setLabel("Resetar")
                .setEmoji(dbep.get("6")),
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId("config_mod_logs")
                .setLabel("Voltar")
                .setEmoji(dbep.get("29"))
            )

            await interaction.update({ embeds: [embed], components: [row] })
        }
        if (interaction.customId === "config_mod_logs_block") {
            await config_mod_logs_block(interaction)
        }
        if (interaction.customId === "config_mod_logs_block_resetar") {
            dbc.delete("blockerFrases.frases")

            await config_mod_logs_block(interaction)
            interaction.followUp({ content: `${dbe.get("6")} | Resetado!`, ephemeral:true })
        }
        if (interaction.customId === "config_mod_logs_block_editar") {
            let frases = "";

            const arrayFrases = await dbc.get(`blockerFrases.frases`) || [];
            frases = arrayFrases.map(entry => `${entry}`).join(', ');

            const modal = new ModalBuilder()
            .setTitle("Modificando Frases")
            .setCustomId("modal_config_mod_logs_block_editar")

            const text1 = new TextInputBuilder()
            .setStyle(2)
            .setPlaceholder("Separe elas por vírgulas. Exemplo: frase1, frase2")
            .setLabel("Frases")
            .setCustomId("text1")
            .setRequired(false)
            .setValue(frases || "")

            modal.addComponents(new ActionRowBuilder().addComponents(text1))

            interaction.showModal(modal)
        }
        if (interaction.isModalSubmit() && interaction.customId === "modal_config_mod_logs_block_editar") {
            const text = interaction.fields.getTextInputValue("text1")

            const array = text ? text.split(", ") : ""

            text ? dbc.set("blockerFrases.frases", array) : dbc.delete("blockerFrases.frases")

            await config_mod_logs_block(interaction)
            interaction.followUp({ content: `${dbe.get("6")} | Frases alteradas!`, ephemeral:true })
        }
        async function config_mod_logs_staff(interaction) {
            const channelLogs = interaction.guild.channels.cache.get(dbc.get("logsStaff.channel"))

            const embed = new EmbedBuilder()
            .setAuthor({ name: "Configurando Logs Staff", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
            .setColor(dbc.get("color"))
            .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Configure as logs do sistema para gerenciar melhor o seu servidor.`)
            .setThumbnail(interaction.guild.iconURL({ dynamic:true }))
            .addFields(
                { name: `Canal Logs`, value: `${channelLogs || "Não Definido"}`, inline:true },
                { name: `Sistemas Ativos/Desativados`, value: `- Mensagens (apagadas e editadas): ${dbc.get(`logsStaff.messages`) === "ON" ? "<:nl_green_circle:1583987760744894577> `Ligado`" : "<:nl_red_circle:1583988000902348840> `Desligado`"}\n- Membros (banidos, desbanidos e expulsos): ${dbc.get(`logsStaff.members`) === "ON" ? "<:nl_green_circle:1583987760744894577> `Ligado`" : "<:nl_red_circle:1583988000902348840> `Desligado`"}\n- Canal de voz (registra a entrada e saida): ${dbc.get(`logsStaff.channelVoice`) === "ON" ? "<:nl_green_circle:1583987760744894577> `Ligado`" : "<:nl_red_circle:1583988000902348840> `Desligado`"}\n`, inline:false },
            )

            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId("config_mod_logs_staff_messages")
                .setLabel("Mensagens")
                .setEmoji(dbc.get(`logsStaff.messages`) === "ON" ? dbep.get("4") : dbep.get("2")),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId("config_mod_logs_staff_members")
                .setLabel("Membros")
                .setEmoji(dbc.get(`logsStaff.members`) === "ON" ? dbep.get("4") : dbep.get("2")),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId("config_mod_logs_staff_voice")
                .setLabel("Canal Voz")
                .setEmoji(dbc.get(`logsStaff.channelVoice`) === "ON" ? dbep.get("4") : dbep.get("2")),
            )
            const row2 = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(3)
                .setCustomId("config_mod_logs_staff_channel")
                .setLabel("Canal logs")
                .setEmoji(dbep.get("1")),
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId("config_mod_logs")
                .setLabel("Voltar")
                .setEmoji(dbep.get("29"))
            )
            await interaction.update({ content: ``, embeds: [embed], components: [row, row2] })
        }
        if (interaction.customId === "config_mod_logs_staff_channel") {
            
            const select = new ActionRowBuilder()
            .addComponents(
                new Discord.ChannelSelectMenuBuilder()
                .setChannelTypes(Discord.ChannelType.GuildText)
                .setCustomId(`select_config_mod_logs_staff_channel`)
                .setMaxValues(1)
                .setPlaceholder(`Selecionar canal`),
            )
            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_mod_logs_staff`)
                .setLabel(`Voltar`)
                .setEmoji(dbep.get(`29`)),
            )

            interaction.update({ content: `Defina um canal para que seja enviado as mensagens de logs.`, components: [select, row], embeds: [] })
        }
        if (interaction.isChannelSelectMenu() && interaction.customId === "select_config_mod_logs_staff_channel") {
            const channel = interaction.values[0]

            dbc.set("logsStaff.channel", channel)

            await config_mod_logs_staff(interaction)
            interaction.followUp({ content: `${dbe.get("6")} | Canal <#${channel}> definido com sucesso!`, ephemeral:true })
        }
        if (interaction.customId === "config_mod_logs_staff_messages") {

            dbc.get(`logsStaff.messages`) === "ON" ? dbc.set("logsStaff.messages", "OFF") : dbc.set("logsStaff.messages", "ON")
            
            await config_mod_logs_staff(interaction)
        }
        if (interaction.customId === "config_mod_logs_staff_members") {

            dbc.get(`logsStaff.members`) === "ON" ? dbc.set("logsStaff.members", "OFF") : dbc.set("logsStaff.members", "ON")
            
            await config_mod_logs_staff(interaction)
        }
        if (interaction.customId === "config_mod_logs_staff_voice") {

            dbc.get(`logsStaff.channelVoice`) === "ON" ? dbc.set("logsStaff.channelVoice", "OFF") : dbc.set("logsStaff.channelVoice", "ON")
            
            await config_mod_logs_staff(interaction)
        }
        if (interaction.customId === "config_mod_logs_staff") {
            await config_mod_logs_staff(interaction)
        }
        async function config_mod_logs_entrada(interaction) {
            const logsentrou = interaction.guild.channels.cache.get(dbc.get("logs.entrada.entrou"))
            const logsaiu = interaction.guild.channels.cache.get(dbc.get("logs.entrada.saiu"))
            const embed = new EmbedBuilder()
            .setAuthor({ name: "Configurando Logs Moderação", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
            .setColor(dbc.get("color"))
            .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Configure as logs do sistema para gerenciar melhor o seu servidor.`)
            .setThumbnail(interaction.guild.iconURL({ dynamic:true }))
            .addFields(
                { name: `Canal Logs Entrada`, value: `${logsentrou || "Não Definido"}`, inline:true },
                { name: `Canal Logs Saída`, value: `${logsaiu || "Não Definido"}`, inline:true },
            )

            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId("config_mod_logs_entrada_entrou")
                .setLabel("Logs Entrada"),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId("config_mod_logs_entrada_saida")
                .setLabel("Logs Saida"),
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId('config_mod_logs')
                .setLabel("Voltar")
                .setEmoji(dbep.get("29"))
            )
            await interaction.update({ content: ``, embeds: [embed], components: [row]})
        }
        if (interaction.customId === "config_mod_logs_entrada") {
            await config_mod_logs_entrada(interaction)
        }
        if (interaction.customId === "config_mod_logs_entrada_entrou") {
            const select = new ActionRowBuilder()
            .addComponents(
                new Discord.ChannelSelectMenuBuilder()
                .setChannelTypes(Discord.ChannelType.GuildText)
                .setCustomId(`channel_config_mod_logs_entrada_entrou`)
                .setMaxValues(1)
                .setPlaceholder(`Selecione um canal.`),
            )
            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(4)
                .setCustomId("config_mod_logs_entrada_resetar_entrou")
                .setLabel("Resetar")
                .setEmoji(dbep.get("6")),
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_mod_logs_entrada`)
                .setEmoji(dbep.get(`29`))
            )

            interaction.update({ embeds: [], content: `Selecione um canal que será mandada as logs de entrada de membros do servidor.`, components: [select, row]})
        }
        if (interaction.customId === "config_mod_logs_entrada_saida") {
            const select = new ActionRowBuilder()
            .addComponents(
                new Discord.ChannelSelectMenuBuilder()
                .setChannelTypes(Discord.ChannelType.GuildText)
                .setCustomId(`channel_config_mod_logs_entrada_saida`)
                .setMaxValues(1)
                .setPlaceholder(`Selecione um canal.`),
            )
            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(4)
                .setCustomId("config_mod_logs_entrada_resetar_saida")
                .setLabel("Resetar")
                .setEmoji(dbep.get("6")),
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_mod_logs_entrada`)
                .setEmoji(dbep.get(`29`))
            )

            interaction.update({ embeds: [], content: `Selecione um canal que será mandada as logs de saída de membros do servidor.`, components: [select, row]})
        }
        if (interaction.isButton()) {
            const customId = interaction.customId;

            if (customId.startsWith("config_mod_logs_entrada_resetar")) {
                const valor = customId.split('_')[5]
                if (valor === "entrou") {
                    dbc.delete("logs.entrada.entrou")
                }
                if (valor === 'saida') {
                    dbc.delete("logs.entrada.saiu")
                }
                await config_mod_logs_entrada(interaction)
            }
        }
        if (interaction.isChannelSelectMenu()) {
            const option = interaction.customId;

            if (option === "channel_config_mod_logs_entrada_entrou") {
                const canal = interaction.values[0]
                dbc.set("logs.entrada.entrou", canal)
                config_mod_logs_entrada(interaction)
            }
            if (option === "channel_config_mod_logs_entrada_saida") {
                const canal = interaction.values[0]
                dbc.set("logs.entrada.saiu", canal)
                config_mod_logs_entrada(interaction)
            }
            if (option === "config_mod_restock_canal") {
                dbc.set("restock.canal", interaction.values[0])
                await interaction.update(montarEmbedRestock(interaction))
            }
        }
        if (interaction.customId === "config_pagamentos_canais") {
            let canal_publicv = interaction.guild.channels.cache.get(dbc.get(`canais.vendas_public`))
            let canal_privv = interaction.guild.channels.cache.get(dbc.get(`canais.vendas_privado`))
            let feedback = interaction.guild.channels.cache.get(dbc.get(`canais.feedback`))
            let cargoCliente = interaction.guild.roles.cache.get(dbc.get(`canais.cargo_cliente`))
            let cargoStaff = interaction.guild.roles.cache.get(dbc.get(`canais.cargo_staff`))

            const embed = new EmbedBuilder()
            .setAuthor({ name: "Configurando Canais", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
            .setColor(dbc.get("color"))
            .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Configure os canais de vendas do seu bot.`)
            .addFields(
                {
                    name: `Sistema Logs Carrinho:`,
                    value: dbc.get(`canais.sistema_carrinho`) === "ON" ? "<:nl_green_circle:1583987760744894577> `Ligado`" : "<:nl_red_circle:1583988000902348840> `Desligado`",
                    inline:true
                },
                {
                    name: `Canal Vendas Privado:`,
                    value: `${canal_privv || "Não Definido"}`,
                    inline:true
                },
                {
                    name: `Canal Vendas Públicas:`,
                    value: `${canal_publicv || "Não Definido"}`,
                    inline:true
                },
                {
                    name: `Canal FeedBacks:`,
                    value: `${feedback || "Não Definido"}`,
                    inline:true
                },
                {
                    name: `Cargo Cliente:`,
                    value: `${cargoCliente || "Não Definido"}`,
                    inline:true
                },
                {
                    name: `Cargo Staff:`,
                    value: `${cargoStaff || "Não Definido"}`,
                    inline:true
                },
            )
            .setThumbnail(interaction.guild.iconURL({ dynamic:true }))
            let emjon = dbep.get(`4`)
            let emjoff = dbep.get(`2`)
            let emjvol = dbep.get(`29`)
            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(dbc.get(`canais.sistema_carrinho`) === "ON" ? 3 : 4)
                .setCustomId(`config_pagamentos_canais_sistemacarrinho`)
                .setLabel("Sistema Logs Carrinho")
                .setEmoji(dbc.get(`canais.sistema_carrinho`) === "ON" ? emjon : emjoff),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_pagamentos_canais_priv`)
                .setLabel(`Canal Vendas Privada`),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_pagamentos_canais_public`)
                .setLabel(`Canal Vendas Publicas`),
            )
            const row2 = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_pagamentos_canais_feedback`)
                .setLabel(`Canal FeedBacks`),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_pagamentos_canais_cargocliente`)
                .setLabel(`Cargo Cliente`),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_pagamentos_canais_cargostaff`)
                .setLabel(`Cargo Staff`),
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_pagamentos`)
                .setLabel(`Voltar`)
                .setEmoji(emjvol),
            )
            await interaction.update({ embeds: [embed], components: [row, row2], content: "", ephemeral:true})
        }
        if (interaction.customId === "config_pagamentos_canais_sistemacarrinho") {
            if (dbc.get(`canais.sistema_carrinho`) === "ON" ) {
                dbc.set(`canais.sistema_carrinho`, "OFF") 
            } else {
                dbc.set(`canais.sistema_carrinho`, "ON") 
            }
            let canal_publicv = interaction.guild.channels.cache.get(dbc.get(`canais.vendas_public`))
            let canal_privv = interaction.guild.channels.cache.get(dbc.get(`canais.vendas_privado`))
            let feedback = interaction.guild.channels.cache.get(dbc.get(`canais.feedback`))
            let cargoCliente = interaction.guild.roles.cache.get(dbc.get(`canais.cargo_cliente`))
            let cargoStaff = interaction.guild.roles.cache.get(dbc.get(`canais.cargo_staff`))

            const embed = new EmbedBuilder()
            .setAuthor({ name: "Configurando Canais", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
            .setColor(dbc.get("color"))
            .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Configure os canais de vendas do seu bot.`)
            .addFields(
                {
                    name: `Sistema Logs Carrinho:`,
                    value: dbc.get(`canais.sistema_carrinho`) === "ON" ? "<:nl_green_circle:1583987760744894577> `Ligado`" : "<:nl_red_circle:1583988000902348840> `Desligado`",
                    inline:true
                },
                {
                    name: `Canal Vendas Privado:`,
                    value: `${canal_privv || "Não Definido"}`,
                    inline:true
                },
                {
                    name: `Canal Vendas Públicas:`,
                    value: `${canal_publicv || "Não Definido"}`,
                    inline:true
                },
                {
                    name: `Canal FeedBacks:`,
                    value: `${feedback || "Não Definido"}`,
                    inline:true
                },
                {
                    name: `Cargo Cliente:`,
                    value: `${cargoCliente || "Não Definido"}`,
                    inline:true
                },
                {
                    name: `Cargo Staff:`,
                    value: `${cargoStaff || "Não Definido"}`,
                    inline:true
                },
            )
            .setThumbnail(interaction.guild.iconURL({ dynamic:true }))
            let emjon = dbep.get(`4`)
            let emjoff = dbep.get(`2`)
            let emjvol = dbep.get(`29`)
            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(dbc.get(`canais.sistema_carrinho`) === "ON" ? 3 : 4)
                .setCustomId(`config_pagamentos_canais_sistemacarrinho`)
                .setLabel("Sistema Logs Carrinho")
                .setEmoji(dbc.get(`canais.sistema_carrinho`) === "ON" ? emjon : emjoff),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_pagamentos_canais_priv`)
                .setLabel(`Canal Vendas Privada`),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_pagamentos_canais_public`)
                .setLabel(`Canal Vendas Publicas`),
            )
            const row2 = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_pagamentos_canais_feedback`)
                .setLabel(`Canal FeedBacks`),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_pagamentos_canais_cargocliente`)
                .setLabel(`Cargo Cliente`),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_pagamentos_canais_cargostaff`)
                .setLabel(`Cargo Staff`),
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_pagamentos`)
                .setLabel(`Voltar`)
                .setEmoji(emjvol),
            )
            await interaction.update({ embeds: [embed], components: [row, row2], content: "", ephemeral:true})
        }
        if (interaction.customId === "config_pagamentos_canais_feedback") {
            const select = new ActionRowBuilder()
            .addComponents(
                new Discord.ChannelSelectMenuBuilder()
                .setChannelTypes(Discord.ChannelType.GuildText)
                .setCustomId(`channel_config_pagamentos_canais_feedback`)
                .setMaxValues(1)
                .setPlaceholder(`Selecione um canal...`),
            )
            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_pagamentos_canais`)
                .setEmoji(dbep.get(`29`))
            )
            interaction.update({ embeds: [
                new EmbedBuilder()
                .setAuthor({ name: "Configurando Canais", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
                .setColor(dbc.get("color"))
                .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Selecione o canal que será definido como canal de feedbacks. Será um canal que após alguém fizer alguma compra o bot marcará o cliente no canal de feedbacks para fazer uma avaliação do produto comprado.`)
            ], components: [select, row]})
        }
        if (interaction.customId === "config_pagamentos_canais_public") {
            const select = new ActionRowBuilder()
            .addComponents(
                new Discord.ChannelSelectMenuBuilder()
                .setChannelTypes(Discord.ChannelType.GuildText)
                .setCustomId(`channel_config_pagamentos_canais_public`)
                .setMaxValues(1)
                .setPlaceholder(`Selecione um canal...`),
            )
            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_pagamentos_canais`)
                .setEmoji(dbep.get(`29`))
            )
            interaction.update({ embeds: [
                new EmbedBuilder()
                .setAuthor({ name: "Configurando Canais", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
                .setColor(dbc.get("color"))
                .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Selecione o canal que será definido como canal vendas públicas. Ele ficará visível para todos verem as suas vendas.`)
            ], components: [select, row]})
        }
        if (interaction.customId === "config_pagamentos_canais_priv") {
            const select = new ActionRowBuilder()
            .addComponents(
                new Discord.ChannelSelectMenuBuilder()
                .setChannelTypes(Discord.ChannelType.GuildText)
                .setCustomId(`channel_config_pagamentos_canais_priv`)
                .setMaxValues(1)
                .setPlaceholder(`Selecione um canal...`),
            )
            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_pagamentos_canais`)
                .setEmoji(dbep.get(`29`))
            )
            interaction.update({ embeds: [
                new EmbedBuilder()
                .setAuthor({ name: "Configurando Canais", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
                .setColor(dbc.get("color"))
                .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Selecione o canal que será definido como canal vendas privada. É importante que você selecione um canal privado, pois algumas informações do produto vendido serão informadas.`)
            ], components: [select, row]})
        }
        if (interaction.customId === "config_pagamentos_canais_cargocliente") {
            const select = new ActionRowBuilder()
            .addComponents(
                new Discord.RoleSelectMenuBuilder()
                .setCustomId(`channel_config_pagamentos_canais_cargocliente`)
                .setMaxValues(1)
                .setPlaceholder(`Selecione um cargo...`),
            )
            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_pagamentos_canais`)
                .setEmoji(dbep.get(`29`))
            )
            interaction.update({ embeds: [
                new EmbedBuilder()
                .setAuthor({ name: "Configurando Canais", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
                .setColor(dbc.get("color"))
                .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Selecione o cargo que será dado após alguém fazer uma compra no seu bot.`)
            ], components: [select, row]})
        }
        if (interaction.customId === "config_pagamentos_canais_cargostaff") {
            const select = new ActionRowBuilder()
            .addComponents(
                new Discord.RoleSelectMenuBuilder()
                .setCustomId(`channel_config_pagamentos_canais_cargostaff`)
                .setMaxValues(1)
                .setPlaceholder(`Selecione um cargo...`),
            )
            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_pagamentos_canais`)
                .setEmoji(dbep.get(`29`))
            )
            interaction.update({ embeds: [
                new EmbedBuilder()
                .setAuthor({ name: "Configurando Canais", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
                .setColor(dbc.get("color"))
                .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Selecione o cargo que poderá aprovar os pagamentos e será marcado em informações importantes.`)
            ], components: [select, row]})
        }
        if (interaction.isChannelSelectMenu()) {
            const option = interaction.customId;

            if (option === "channel_config_pagamentos_canais_public") {
                const channel = interaction.values[0]
                dbc.set(`canais.vendas_public`, channel)
            
                let canal_publicv = interaction.guild.channels.cache.get(dbc.get(`canais.vendas_public`))
                let canal_privv = interaction.guild.channels.cache.get(dbc.get(`canais.vendas_privado`))
                let feedback = interaction.guild.channels.cache.get(dbc.get(`canais.feedback`))
                let cargoCliente = interaction.guild.roles.cache.get(dbc.get(`canais.cargo_cliente`))
                let cargoStaff = interaction.guild.roles.cache.get(dbc.get(`canais.cargo_staff`))

                const embed = new EmbedBuilder()
                .setAuthor({ name: "Configurando Canais", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
                .setColor(dbc.get("color"))
                .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Configure os canais de vendas do seu bot.`)
                .addFields(
                    {
                        name: `Sistema Logs Carrinho:`,
                        value: dbc.get(`canais.sistema_carrinho`) === "ON" ? "<:nl_green_circle:1583987760744894577> `Ligado`" : "<:nl_red_circle:1583988000902348840> `Desligado`",
                        inline:true
                    },
                    {
                        name: `Canal Vendas Privado:`,
                        value: `${canal_privv || "Não Definido"}`,
                        inline:true
                    },
                    {
                        name: `Canal Vendas Públicas:`,
                        value: `${canal_publicv || "Não Definido"}`,
                        inline:true
                    },
                    {
                        name: `Canal FeedBacks:`,
                        value: `${feedback || "Não Definido"}`,
                        inline:true
                    },
                    {
                        name: `Cargo Cliente:`,
                        value: `${cargoCliente || "Não Definido"}`,
                        inline:true
                    },
                    {
                        name: `Cargo Staff:`,
                        value: `${cargoStaff || "Não Definido"}`,
                        inline:true
                    },
                )
                .setThumbnail(interaction.guild.iconURL({ dynamic:true }))
                let emjon = dbep.get(`4`)
                let emjoff = dbep.get(`2`)
                let emjvol = dbep.get(`29`)
                const row = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                    .setStyle(dbc.get(`canais.sistema_carrinho`) === "ON" ? 3 : 4)
                    .setCustomId(`config_pagamentos_canais_sistemacarrinho`)
                    .setLabel("Sistema Logs Carrinho")
                    .setEmoji(dbc.get(`canais.sistema_carrinho`) === "ON" ? emjon : emjoff),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_priv`)
                    .setLabel(`Canal Vendas Privada`),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_public`)
                    .setLabel(`Canal Vendas Publicas`),
                )
                const row2 = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_feedback`)
                    .setLabel(`Canal FeedBacks`),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_cargocliente`)
                    .setLabel(`Cargo Cliente`),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_cargostaff`)
                    .setLabel(`Cargo Staff`),
                    new ButtonBuilder()
                    .setStyle(1)
                    .setCustomId(`config_pagamentos`)
                    .setLabel(`Voltar`)
                    .setEmoji(emjvol),
                )
                await interaction.update({ embeds: [embed], components: [row, row2], content: "", ephemeral:true})
                interaction.followUp({ content: `${dbe.get(`6`)} | Alterado! Novo canal é ${canal_publicv}.`, ephemeral:true})
            }
            if (option === "channel_config_pagamentos_canais_priv") {
                const channel = interaction.values[0]
                dbc.set(`canais.vendas_privado`, channel)
            
                let canal_publicv = interaction.guild.channels.cache.get(dbc.get(`canais.vendas_public`))
                let canal_privv = interaction.guild.channels.cache.get(dbc.get(`canais.vendas_privado`))
                let feedback = interaction.guild.channels.cache.get(dbc.get(`canais.feedback`))
                let cargoCliente = interaction.guild.roles.cache.get(dbc.get(`canais.cargo_cliente`))
                let cargoStaff = interaction.guild.roles.cache.get(dbc.get(`canais.cargo_staff`))

                const embed = new EmbedBuilder()
                .setAuthor({ name: "Configurando Canais", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
                .setColor(dbc.get("color"))
                .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Configure os canais de vendas do seu bot.`)
                .addFields(
                    {
                        name: `Sistema Logs Carrinho:`,
                        value: dbc.get(`canais.sistema_carrinho`) === "ON" ? "<:nl_green_circle:1583987760744894577> `Ligado`" : "<:nl_red_circle:1583988000902348840> `Desligado`",
                        inline:true
                    },
                    {
                        name: `Canal Vendas Privado:`,
                        value: `${canal_privv || "Não Definido"}`,
                        inline:true
                    },
                    {
                        name: `Canal Vendas Públicas:`,
                        value: `${canal_publicv || "Não Definido"}`,
                        inline:true
                    },
                    {
                        name: `Canal FeedBacks:`,
                        value: `${feedback || "Não Definido"}`,
                        inline:true
                    },
                    {
                        name: `Cargo Cliente:`,
                        value: `${cargoCliente || "Não Definido"}`,
                        inline:true
                    },
                    {
                        name: `Cargo Staff:`,
                        value: `${cargoStaff || "Não Definido"}`,
                        inline:true
                    },
                )
                .setThumbnail(interaction.guild.iconURL({ dynamic:true }))
                let emjon = dbep.get(`4`)
                let emjoff = dbep.get(`2`)
                let emjvol = dbep.get(`29`)
                const row = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                    .setStyle(dbc.get(`canais.sistema_carrinho`) === "ON" ? 3 : 4)
                    .setCustomId(`config_pagamentos_canais_sistemacarrinho`)
                    .setLabel("Sistema Logs Carrinho")
                    .setEmoji(dbc.get(`canais.sistema_carrinho`) === "ON" ? emjon : emjoff),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_priv`)
                    .setLabel(`Canal Vendas Privada`),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_public`)
                    .setLabel(`Canal Vendas Publicas`),
                )
                const row2 = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_feedback`)
                    .setLabel(`Canal FeedBacks`),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_cargocliente`)
                    .setLabel(`Cargo Cliente`),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_cargostaff`)
                    .setLabel(`Cargo Staff`),
                    new ButtonBuilder()
                    .setStyle(1)
                    .setCustomId(`config_pagamentos`)
                    .setLabel(`Voltar`)
                    .setEmoji(emjvol),
                )
                await interaction.update({ embeds: [embed], components: [row, row2], content: "", ephemeral:true})
                interaction.followUp({ content: `${dbe.get(`6`)} | Alterado! Novo canal é ${canal_privv}.`, ephemeral:true})
            }
            if (option === "channel_config_pagamentos_canais_feedback") {
                const channel = interaction.values[0]
                dbc.set(`canais.feedback`, channel)
            
                let canal_publicv = interaction.guild.channels.cache.get(dbc.get(`canais.vendas_public`))
                let canal_privv = interaction.guild.channels.cache.get(dbc.get(`canais.vendas_privado`))
                let feedback = interaction.guild.channels.cache.get(dbc.get(`canais.feedback`))
                let cargoCliente = interaction.guild.roles.cache.get(dbc.get(`canais.cargo_cliente`))
                let cargoStaff = interaction.guild.roles.cache.get(dbc.get(`canais.cargo_staff`))

                const embed = new EmbedBuilder()
                .setAuthor({ name: "Configurando Canais", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
                .setColor(dbc.get("color"))
                .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Configure os canais de vendas do seu bot.`)
                .addFields(
                    {
                        name: `Sistema Logs Carrinho:`,
                        value: dbc.get(`canais.sistema_carrinho`) === "ON" ? "<:nl_green_circle:1583987760744894577> `Ligado`" : "<:nl_red_circle:1583988000902348840> `Desligado`",
                        inline:true
                    },
                    {
                        name: `Canal Vendas Privado:`,
                        value: `${canal_privv || "Não Definido"}`,
                        inline:true
                    },
                    {
                        name: `Canal Vendas Públicas:`,
                        value: `${canal_publicv || "Não Definido"}`,
                        inline:true
                    },
                    {
                        name: `Canal FeedBacks:`,
                        value: `${feedback || "Não Definido"}`,
                        inline:true
                    },
                    {
                        name: `Cargo Cliente:`,
                        value: `${cargoCliente || "Não Definido"}`,
                        inline:true
                    },
                    {
                        name: `Cargo Staff:`,
                        value: `${cargoStaff || "Não Definido"}`,
                        inline:true
                    },
                )
                .setThumbnail(interaction.guild.iconURL({ dynamic:true }))
                let emjon = dbep.get(`4`)
                let emjoff = dbep.get(`2`)
                let emjvol = dbep.get(`29`)
                const row = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                    .setStyle(dbc.get(`canais.sistema_carrinho`) === "ON" ? 3 : 4)
                    .setCustomId(`config_pagamentos_canais_sistemacarrinho`)
                    .setLabel("Sistema Logs Carrinho")
                    .setEmoji(dbc.get(`canais.sistema_carrinho`) === "ON" ? emjon : emjoff),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_priv`)
                    .setLabel(`Canal Vendas Privada`),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_public`)
                    .setLabel(`Canal Vendas Publicas`),
                )
                const row2 = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_feedback`)
                    .setLabel(`Canal FeedBacks`),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_cargocliente`)
                    .setLabel(`Cargo Cliente`),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_cargostaff`)
                    .setLabel(`Cargo Staff`),
                    new ButtonBuilder()
                    .setStyle(1)
                    .setCustomId(`config_pagamentos`)
                    .setLabel(`Voltar`)
                    .setEmoji(emjvol),
                )
                await interaction.update({ embeds: [embed], components: [row, row2], content: "", ephemeral:true})
                interaction.followUp({ content: `${dbe.get(`6`)} | Alterado! Novo canal é ${feedback}.`, ephemeral:true})
            }
        }
        if (interaction.isRoleSelectMenu()) {
            const option = interaction.customId;

            if (option === "channel_config_pagamentos_canais_cargostaff") {
                const cargo = interaction.values[0]
                dbc.set(`canais.cargo_staff`, cargo)
            
                let canal_publicv = interaction.guild.channels.cache.get(dbc.get(`canais.vendas_public`))
                let canal_privv = interaction.guild.channels.cache.get(dbc.get(`canais.vendas_privado`))
                let feedback = interaction.guild.channels.cache.get(dbc.get(`canais.feedback`))
                let cargoCliente = interaction.guild.roles.cache.get(dbc.get(`canais.cargo_cliente`))
                let cargoStaff = interaction.guild.roles.cache.get(dbc.get(`canais.cargo_staff`))

                const embed = new EmbedBuilder()
                .setAuthor({ name: "Configurando Canais", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
                .setColor(dbc.get("color"))
                .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Configure os canais de vendas do seu bot.`)
                .addFields(
                    {
                        name: `Sistema Logs Carrinho:`,
                        value: dbc.get(`canais.sistema_carrinho`) === "ON" ? "<:nl_green_circle:1583987760744894577> `Ligado`" : "<:nl_red_circle:1583988000902348840> `Desligado`",
                        inline:true
                    },
                    {
                        name: `Canal Vendas Privado:`,
                        value: `${canal_privv || "Não Definido"}`,
                        inline:true
                    },
                    {
                        name: `Canal Vendas Públicas:`,
                        value: `${canal_publicv || "Não Definido"}`,
                        inline:true
                    },
                    {
                        name: `Canal FeedBacks:`,
                        value: `${feedback || "Não Definido"}`,
                        inline:true
                    },
                    {
                        name: `Cargo Cliente:`,
                        value: `${cargoCliente || "Não Definido"}`,
                        inline:true
                    },
                    {
                        name: `Cargo Staff:`,
                        value: `${cargoStaff || "Não Definido"}`,
                        inline:true
                    },
                )
                .setThumbnail(interaction.guild.iconURL({ dynamic:true }))
                let emjon = dbep.get(`4`)
                let emjoff = dbep.get(`2`)
                let emjvol = dbep.get(`29`)
                const row = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                    .setStyle(dbc.get(`canais.sistema_carrinho`) === "ON" ? 3 : 4)
                    .setCustomId(`config_pagamentos_canais_sistemacarrinho`)
                    .setLabel("Sistema Logs Carrinho")
                    .setEmoji(dbc.get(`canais.sistema_carrinho`) === "ON" ? emjon : emjoff),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_priv`)
                    .setLabel(`Canal Vendas Privada`),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_public`)
                    .setLabel(`Canal Vendas Publicas`),
                )
                const row2 = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_feedback`)
                    .setLabel(`Canal FeedBacks`),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_cargocliente`)
                    .setLabel(`Cargo Cliente`),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_cargostaff`)
                    .setLabel(`Cargo Staff`),
                    new ButtonBuilder()
                    .setStyle(1)
                    .setCustomId(`config_pagamentos`)
                    .setLabel(`Voltar`)
                    .setEmoji(emjvol),
                )
                await interaction.update({ embeds: [embed], components: [row, row2], content: "", ephemeral:true})
                interaction.followUp({ content: `${dbe.get(`6`)} | Alterado! Novo cargo staff é ${cargoStaff}.`, ephemeral:true})
            }

            if (option === "channel_config_pagamentos_canais_cargocliente") {
                const cargo = interaction.values[0]
                dbc.set(`canais.cargo_cliente`, cargo)
            
                let canal_publicv = interaction.guild.channels.cache.get(dbc.get(`canais.vendas_public`))
                let canal_privv = interaction.guild.channels.cache.get(dbc.get(`canais.vendas_privado`))
                let feedback = interaction.guild.channels.cache.get(dbc.get(`canais.feedback`))
                let cargoCliente = interaction.guild.roles.cache.get(dbc.get(`canais.cargo_cliente`))
                let cargoStaff = interaction.guild.roles.cache.get(dbc.get(`canais.cargo_staff`))

                const embed = new EmbedBuilder()
                .setAuthor({ name: "Configurando Canais", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
                .setColor(dbc.get("color"))
                .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Configure os canais de vendas do seu bot.`)
                .addFields(
                    {
                        name: `Sistema Logs Carrinho:`,
                        value: dbc.get(`canais.sistema_carrinho`) === "ON" ? "<:nl_green_circle:1583987760744894577> `Ligado`" : "<:nl_red_circle:1583988000902348840> `Desligado`",
                        inline:true
                    },
                    {
                        name: `Canal Vendas Privado:`,
                        value: `${canal_privv || "Não Definido"}`,
                        inline:true
                    },
                    {
                        name: `Canal Vendas Públicas:`,
                        value: `${canal_publicv || "Não Definido"}`,
                        inline:true
                    },
                    {
                        name: `Canal FeedBacks:`,
                        value: `${feedback || "Não Definido"}`,
                        inline:true
                    },
                    {
                        name: `Cargo Cliente:`,
                        value: `${cargoCliente || "Não Definido"}`,
                        inline:true
                    },
                    {
                        name: `Cargo Staff:`,
                        value: `${cargoStaff || "Não Definido"}`,
                        inline:true
                    },
                )
                .setThumbnail(interaction.guild.iconURL({ dynamic:true }))
                let emjon = dbep.get(`4`)
                let emjoff = dbep.get(`2`)
                let emjvol = dbep.get(`29`)
                const row = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                    .setStyle(dbc.get(`canais.sistema_carrinho`) === "ON" ? 3 : 4)
                    .setCustomId(`config_pagamentos_canais_sistemacarrinho`)
                    .setLabel("Sistema Logs Carrinho")
                    .setEmoji(dbc.get(`canais.sistema_carrinho`) === "ON" ? emjon : emjoff),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_priv`)
                    .setLabel(`Canal Vendas Privada`),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_public`)
                    .setLabel(`Canal Vendas Publicas`),
                )
                const row2 = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_feedback`)
                    .setLabel(`Canal FeedBacks`),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_cargocliente`)
                    .setLabel(`Cargo Cliente`),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_canais_cargostaff`)
                    .setLabel(`Cargo Staff`),
                    new ButtonBuilder()
                    .setStyle(1)
                    .setCustomId(`config_pagamentos`)
                    .setLabel(`Voltar`)
                    .setEmoji(emjvol),
                )
                await interaction.update({ embeds: [embed], components: [row, row2], content: "", ephemeral:true})
                interaction.followUp({ content: `${dbe.get(`6`)} | Alterado! Novo cargo cliente é ${cargoCliente}.`, ephemeral:true})
            }
        }
        if (interaction.customId === "config_pagamentos") {
            let sistema = `<:nl_red_circle:1583988000902348840> \`Desligado\``
            if (dbc.get(`pagamentos.sistema`) === "ON") sistema = `<:nl_green_circle:1583987760744894577> \`Ligado\``

            const embed = new EmbedBuilder()
            .setAuthor({ name: "Configurando Pagamentos", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
            .setColor(dbc.get("color"))
            .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Ajuste o sistema de vendas, escolha o método de pagamento e configure canais e cargos.`)
            .addFields(
                {
                    name: `Sistema Geral:`,
                    value: `${sistema}`,
                    inline:true
                },
                {
                    name: "Latência",
                    value: `${client.ws.ping} ms`,
                    inline:true
                }
            )
            .setThumbnail(interaction.guild.iconURL({ dynamic:true }))
            let emjon = dbep.get(`4`)
            let emjoff = dbep.get(`2`)
            let emjmp = dbep.get(`16`)
            let emjdin = dbep.get(`9`)
            let emjpas = dbep.get(`30`)
            let emjvol = dbep.get(`29`)

            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(dbc.get(`pagamentos.sistema`) === "ON" ? 3 : 4)
                .setCustomId(`config_pagamentos_sistema`)
                .setLabel("Sistema")
                .setEmoji(dbc.get(`pagamentos.sistema`) === "ON" ? emjon : emjoff),
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId("config_pagamentos_método")
                .setLabel('Método de Pagamento')
                .setEmoji(dbep.get("15")),
            )
            const row2 = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_pagamentos_canais`)
                .setLabel("Canais & Cargos")
                .setEmoji(emjpas),
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_voltar`)
                .setLabel(`Voltar`)
                .setEmoji(emjvol),
            )
            await interaction.update({ embeds: [embed], components: [row, row2], content: "", ephemeral:true})
        }
        if (interaction.customId === "config_pagamentos_método") {
            const Pagamentos = require("../../Functions/Pagamentos")
            const atual = Pagamentos.getMetodo()

            const embed = new EmbedBuilder()
            .setAuthor({ name: "Método de Pagamento", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
            .setColor(dbc.get("color"))
            .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Escolha qual gateway o bot vai usar para gerar as cobranças Pix.`)
            .addFields({
                name: `Método ativo:`,
                value: `\`${Pagamentos.getNome()}\``,
                inline: true
            })
            .setThumbnail(interaction.guild.iconURL({ dynamic:true }))

            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(atual === "mercadopago" ? 3 : 2)
                .setCustomId(`config_pagamentos_auto`)
                .setLabel(`Mercado Pago`)
                .setEmoji(dbep.get(`16`)),
                new ButtonBuilder()
                .setStyle(atual === "kavropay" ? 3 : 2)
                .setCustomId(`config_pagamentos_kavropay`)
                .setLabel(`KavroPay`)
                .setEmoji(dbep.get(`9`)),
                new ButtonBuilder()
                .setStyle(atual === "nubank" ? 3 : 2)
                .setCustomId(`config_pagamentos_nubank`)
                .setLabel(`Nubank (Pix manual)`)
                .setEmoji(dbep.get(`32`)),
                new ButtonBuilder()
                .setStyle(atual === "imap" ? 3 : 2)
                .setCustomId(`config_pagamentos_imap`)
                .setLabel(`IMAP (Auto por e-mail)`)
                .setEmoji(dbep.get(`32`)),
            )
            const rowVoltar = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_pagamentos`)
                .setLabel(`Voltar`)
                .setEmoji(dbep.get(`29`)),
            )
            await interaction.update({ embeds: [embed], components: [row, rowVoltar], content: "" })
        }

        if (interaction.customId === "config_pagamentos_sistema") {
            if (dbc.get(`pagamentos.sistema`) === "ON") {
                dbc.set(`pagamentos.sistema`, "OFF") 
            } else {
                dbc.set(`pagamentos.sistema`, "ON") 
            }
            let sistema = `<:nl_red_circle:1583988000902348840> \`Desligado\``
            if (dbc.get(`pagamentos.sistema`) === "ON") sistema = `<:nl_green_circle:1583987760744894577> \`Ligado\``

            const embed = new EmbedBuilder()
            .setAuthor({ name: "Configurando Pagamentos", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
            .setColor(dbc.get("color"))
            .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Ajuste o sistema de vendas, escolha o método de pagamento e configure canais e cargos.`)
            .addFields(
                {
                    name: `Sistema Geral:`,
                    value: `${sistema}`,
                    inline:true
                },
                {
                    name: "Latência",
                    value: `${client.ws.ping} ms`,
                    inline:true
                }
            )
            .setThumbnail(interaction.guild.iconURL({ dynamic:true }))
            let emjon = dbep.get(`4`)
            let emjoff = dbep.get(`2`)
            let emjmp = dbep.get(`16`)
            let emjdin = dbep.get(`9`)
            let emjpas = dbep.get(`30`)
            let emjvol = dbep.get(`29`)

            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(dbc.get(`pagamentos.sistema`) === "ON" ? 3 : 4)
                .setCustomId(`config_pagamentos_sistema`)
                .setLabel("Sistema")
                .setEmoji(dbc.get(`pagamentos.sistema`) === "ON" ? emjon : emjoff),
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId("config_pagamentos_método")
                .setLabel('Método de Pagamento')
                .setEmoji(dbep.get("15")),
            )
            const row2 = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_pagamentos_canais`)
                .setLabel("Canais & Cargos")
                .setEmoji(emjpas),
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_voltar`)
                .setLabel(`Voltar`)
                .setEmoji(emjvol),
            )
            await interaction.update({ embeds: [embed], components: [row, row2], content: "", ephemeral:true})
        }
        if (interaction.customId === "config_pagamentos_auto") {
            let sistema = `<:nl_red_circle:1583988000902348840> \`Desligado\``
            if (dbc.get(`pagamentos.sistema_auto`) === "ON") sistema = `<:nl_green_circle:1583987760744894577> \`Ligado\``
            var banksBloqued = '';
            (dbc.get(`pagamentos.blockbank`) || []).map((entry, index) => {banksBloqued += `||${entry}||\n`;});
            if((dbc.get("pagamentos.blockbank") || []).length <= 0) banksBloqued = "`Nenhum Banco foi Bloqueado`";
            const embed = new EmbedBuilder()
            .setAuthor({ name: "Configurando Pagamentos", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
            .setColor(dbc.get("color"))
            .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Configure o sistema de vendas automáticas e veja algumas informações abaixo.`)
            .addFields(
                {
                    name: `Sistema Automático:`,
                    value: `${sistema}`,
                    inline:true
                },
                {
                    name: "Acess Token:",
                    value: `||${dbc.get(`pagamentos.acess_token_tipo`) === "menor" ? "Autenticação Rápida Abilitada" : dbc.get(`pagamentos.acess_token`) || "Não Definido"}||`,
                    inline:true
                },
                {
                    name: "Bancos Bloqueados:",
                    value: `${banksBloqued}`,
                    inline:true
                },
            )
            .setThumbnail(interaction.guild.iconURL({ dynamic:true }))
            let emjon = dbep.get(`4`)
            let emjoff = dbep.get(`2`)
            let emjmp = dbep.get(`16`)
            let emjesc = dbep.get(`22`)
            let emjvol = dbep.get(`29`)

            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(dbc.get(`pagamentos.sistema_auto`) === "ON" ? 3 : 4)
                .setCustomId(`config_pagamentos_auto_sistema`)
                .setLabel("Sistema")
                .setEmoji(dbc.get(`pagamentos.sistema_auto`) === "ON" ? emjon : emjoff),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_pagamentos_auto_acesstk`)
                .setLabel(`Alterar Acess Token`)
                .setEmoji(emjmp),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_pagamentos_auto_bank`)
                .setLabel(`Bloquear Bancos`)
                .setEmoji(emjesc),
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_pagamentos_método`)
                .setLabel(`Voltar`)
                .setEmoji(emjvol),
            )
            await interaction.update({ embeds: [embed], components: [row], content: "", ephemeral:true})
        }
        if (interaction.customId === "config_pagamentos_auto_sistema") {
            const Pagamentos = require("../../Functions/Pagamentos")
            if (dbc.get(`pagamentos.sistema_auto`) === "ON") {
                dbc.set(`pagamentos.sistema_auto`, "OFF")
            } else {
                Pagamentos.setMetodo("mercadopago")
            }
            let sistema = `<:nl_red_circle:1583988000902348840> \`Desligado\``
            if (dbc.get(`pagamentos.sistema_auto`) === "ON") sistema = `<:nl_green_circle:1583987760744894577> \`Ligado\``
            var banksBloqued = '';
            (dbc.get(`pagamentos.blockbank`) || []).map((entry, index) => {banksBloqued += `||${entry}||\n`;});
            if((dbc.get("pagamentos.blockbank") || []).length <= 0) banksBloqued = "`Nenhum Banco foi Bloqueado`";
            const embed = new EmbedBuilder()
            .setAuthor({ name: "Configurando Pagamentos", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
            .setColor(dbc.get("color"))
            .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Configure o sistema de vendas automáticas e veja algumas informações abaixo.`)
            .addFields(
                {
                    name: `Sistema Automático:`,
                    value: `${sistema}`,
                    inline:true
                },
                {
                    name: "Acess Token:",
                    value: `||${dbc.get(`pagamentos.acess_token_tipo`) === "menor" ? "Autenticação Rápida Abilitada" : dbc.get(`pagamentos.acess_token`) || "Não Definido"}||`,
                    inline:true
                },
                {
                    name: "Bancos Bloqueados:",
                    value: `${banksBloqued}`,
                    inline:true
                },
            )
            .setThumbnail(interaction.guild.iconURL({ dynamic:true }))
            let emjon = dbep.get(`4`)
            let emjoff = dbep.get(`2`)
            let emjmp = dbep.get(`16`)
            let emjesc = dbep.get(`22`)
            let emjvol = dbep.get(`29`)

            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(dbc.get(`pagamentos.sistema_auto`) === "ON" ? 3 : 4)
                .setCustomId(`config_pagamentos_auto_sistema`)
                .setLabel("Sistema")
                .setEmoji(dbc.get(`pagamentos.sistema_auto`) === "ON" ? emjon : emjoff),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_pagamentos_auto_acesstk`)
                .setLabel(`Alterar Acess Token`)
                .setEmoji(emjmp),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_pagamentos_auto_bank`)
                .setLabel(`Bloquear Bancos`)
                .setEmoji(emjesc),
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_pagamentos_método`)
                .setLabel(`Voltar`)
                .setEmoji(emjvol),
            )
            await interaction.update({ embeds: [embed], components: [row], content: "", ephemeral:true})
        }
        if (interaction.customId === "config_pagamentos_auto_bank") {
            let sistema = `<:nl_red_circle:1583988000902348840> \`Desligado\``
            if (dbc.get(`pagamentos.sistema_auto`) === "ON") sistema = `<:nl_green_circle:1583987760744894577> \`Ligado\``
            var banksBloqued = '';

            (dbc.get(`pagamentos.blockbank`) || []).map((entry, index) => {banksBloqued += `||${entry}||\n`;});
            if((dbc.get("pagamentos.blockbank") || []).length <= 0) banksBloqued = "`Nenhum Banco foi Bloqueado`";
            const embed = new EmbedBuilder()
            .setAuthor({ name: "Bloqueando Bancos", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
            .setColor(dbc.get("color"))
            .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Escreva os nomes de bancos que será bloqueados de serem usados para efetuar as compras.`)            
            .addFields(
                {
                    name: "Bancos Bloqueados:",
                    value: `${banksBloqued}`,
                    inline:true
                }
            )
            .setThumbnail(interaction.guild.iconURL({ dynamic:true }))
            let emjesc = dbep.get(`22`)
            let emjvol = dbep.get(`29`)
            const row2 = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_pagamentos_auto_bank_ar`)
                .setLabel(`Adicionar/Remover Banco`)
                .setEmoji(emjesc),
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_pagamentos_auto`)
                .setLabel(`Voltar`)
                .setEmoji(emjvol)
            )
            await interaction.update({ content: ``, embeds: [embed], components: [row2]})
        }
        if (interaction.customId === "config_pagamentos_auto_bank_ar") {
            const modal = new ModalBuilder()
            .setCustomId("modal_config_pagamentos_auto_bank_ar")
            .setTitle("Adicionar ou Remover Banco")

            const text = new TextInputBuilder()
            .setCustomId("text_modal")
            .setLabel("Digite o nome do banco.")
            .setPlaceholder("Para cada banco você deve colocar uma vírgula e espaço! Ex: inter, picpay")
            .setStyle(2)

            modal.addComponents(new ActionRowBuilder().addComponents(text))
            
            return interaction.showModal(modal)
        }
        if (interaction.isModalSubmit() && interaction.customId === "modal_config_pagamentos_auto_bank_ar") {
            const text = interaction.fields.getTextInputValue("text_modal").toLowerCase();
            let pagamentos = dbc.get("pagamentos.blockbank") || [];
            
            const msg = await interaction.update({ content: `${dbe.get(`16`)} | Aguarde...`, ephemeral:true})

            const bancos = text.split(", ")

            dbc.set("pagamentos.blockbank", bancos);
            interaction.followUp({ content: `${dbe.get(`6`)} | Informações atualizadas com sucesso!`, ephemeral:true})
            let sistema = `<:nl_red_circle:1583988000902348840> \`Desligado\``
            if (dbc.get(`pagamentos.sistema_auto`) === "ON") sistema = `<:nl_green_circle:1583987760744894577> \`Ligado\``
            var banksBloqued = '';

            (dbc.get(`pagamentos.blockbank`) || []).map((entry, index) => {banksBloqued += `||${entry}||\n`;});
            if((dbc.get("pagamentos.blockbank") || []).length <= 0) banksBloqued = "`Nenhum Banco foi Bloqueado`";
            const embed = new EmbedBuilder()
            .setAuthor({ name: "Bloqueando Bancos", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
            .setColor(dbc.get("color"))
            .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Escreva os nomes de bancos que será bloqueados de serem usados para efetuar as compras.`)            
            .addFields(
                {
                    name: "Bancos Bloqueados:",
                    value: `${banksBloqued}`,
                    inline:true
                }
            )
            .setThumbnail(interaction.guild.iconURL({ dynamic:true }))
            let emjesc = dbep.get(`22`)
            let emjvol = dbep.get(`29`)
            const row2 = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_pagamentos_auto_bank_ar`)
                .setLabel(`Adicionar/Remover Banco`)
                .setEmoji(emjesc),
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_pagamentos_auto`)
                .setLabel(`Voltar`)
                .setEmoji(emjvol)
            )
            msg.edit({ content: ``, embeds: [embed], components: [row2]})
        }
        if (interaction.customId === "config_pagamentos_auto_acesstk") {
            let sistema = `<:nl_red_circle:1583988000902348840> \`Desligado\``
            if (dbc.get(`pagamentos.sistema_auto`) === "ON") sistema = `<:nl_green_circle:1583987760744894577> \`Ligado\``
            var banksBloqued = '';
            (dbc.get(`pagamentos.blockbank`) || []).map((entry, index) => {banksBloqued += `||${entry}||\n`;});
            if((dbc.get("pagamentos.blockbank") || []).length <= 0) banksBloqued = "`Nenhum Banco foi Bloqueado`";
            const embed = new EmbedBuilder()
            .setAuthor({ name: "Configurando Pagamentos", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
            .setColor(dbc.get("color"))
            .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Selecione abaixo qual opção você deseja atribuír o seu **ACESS TOKEN** ao **BOT**.`)
            .addFields()
            .setThumbnail(interaction.guild.iconURL({ dynamic:true }))
            let emjvol = dbep.get(`29`)

            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_pagamentos_auto_acessmaior`)
                .setLabel(`Alterar Acess Token`),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_pagamentos_auto_acessmenor`)
                .setDisabled(true)
                .setLabel(`Autenticação Rápida`),
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_pagamentos_auto`)
                .setLabel(`Voltar`)
                .setEmoji(emjvol),
            )
            await interaction.update({ embeds: [embed], components: [row], content: "", ephemeral:true})
        }
        if (interaction.customId === "config_pagamentos_auto_acessmenor") {
            const msg = await interaction.update({ content: `${dbe.get(`16`)} | Aguarde...`, ephemeral:true})

            let c = await dbaa.create({
                code: "indefinida"
            })
            let string = c._id
            const link = `https://auth.mercadopago.com.br/authorization?client_id=${info.clientId}&response_type=code&platform_id=mp&state=${string}&redirerect_uri=${info.red}`;
            let sistema = `<:nl_red_circle:1583988000902348840> \`Desligado\``
            if (dbc.get(`pagamentos.sistema_auto`) === "ON") sistema = `<:nl_green_circle:1583987760744894577> \`Ligado\``
            var banksBloqued = '';
            (dbc.get(`pagamentos.blockbank`) || []).map((entry, index) => {banksBloqued += `||${entry}||\n`;});
            if((dbc.get("pagamentos.blockbank") || []).length <= 0) banksBloqued = "`Nenhum Banco foi Bloqueado`";
            const embed = new EmbedBuilder()
            .setAuthor({ name: "Configurando Pagamentos", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
            .setColor(dbc.get("color"))
            .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Clique no botão **AUTORIZAR MERCADO PAGO** para que o seu acess token seja gerado.\n-`)
            .addFields()
            .setThumbnail(interaction.guild.iconURL({ dynamic:true }))
            let emjvol = dbep.get(`29`)

            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(5)
                .setURL(link)
                .setLabel(`Autorizar Mercado Pago`),
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_pagamentos_auto_acesstk`)
                .setLabel(`Voltar`)
                .setEmoji(emjvol),
            )
            msg.edit({ embeds: [embed], components: [row], content: "", ephemeral:true})

            const interval = await setInterval(async() => {
                let stringDB = await dbaa.findOne({ _id: string })
                let info = await dbac.findOne({ id: "teste" })
                if (stringDB.code !== "indefinida") {
                    clearInterval(interval)
                    const axios = require("axios")
                    const tokenUrl = 'https://api.mercadopago.com/oauth/token';
  
                    axios.post(tokenUrl, null, {
                        params: {
                            grant_type: 'authorization_code',
                            client_id: info.clientId,
                            client_secret: info.clientSecret,
                            code: stringDB.code,
                            redirect_uri: info.red,
                        },
                    }).then(response => {
                        dbc.set(`pagamentos.acess_token`, response.data.access_token)
                        dbc.set(`pagamentos.acess_token_tipo`, "menor")
                        interaction.followUp({ content: `${dbe.get(`6`)} | Acess token gerado e setado com sucesso!`, ephemeral:true})
                    }).catch(() => {
                        interaction.followUp({ content: `${dbe.get(`13`)} | Ocorreu um erro ao gerar o acess token!`, ephemeral:true})
                    })
                    let sistema = `<:nl_red_circle:1583988000902348840> \`Desligado\``
                    if (dbc.get(`pagamentos.sistema_auto`) === "ON") sistema = `<:nl_green_circle:1583987760744894577> \`Ligado\``
                    var banksBloqued = '';
                    (dbc.get(`pagamentos.blockbank`) || []).map((entry, index) => {banksBloqued += `||${entry}||\n`;});
                    if((dbc.get("pagamentos.blockbank") || []).length <= 0) banksBloqued = "`Nenhum Banco foi Bloqueado`";
                    const embed = new EmbedBuilder()
                    .setAuthor({ name: "Configurando Pagamentos", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
                    .setColor(dbc.get("color"))
                    .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Configure o sistema de vendas automáticas e veja algumas informações abaixo.`)
                    .addFields(
                        {
                            name: `Sistema Automático:`,
                            value: `${sistema}`,
                            inline:true
                        },
                        {
                            name: "Acess Token:",
                            value: `||${dbc.get(`pagamentos.acess_token_tipo`) === "menor" ? "Autenticação Rápida Abilitada" : dbc.get(`pagamentos.acess_token`) || "Não Definido"}||`,
                            inline:true
                        },
                        {
                            name: "Bancos Bloqueados:",
                            value: `${banksBloqued}`,
                            inline:true
                        },
                    )
                    .setThumbnail(interaction.guild.iconURL({ dynamic:true }))
                    let emjon = dbep.get(`4`)
                    let emjoff = dbep.get(`2`)
                    let emjmp = dbep.get(`16`)
                    let emjesc = dbep.get(`22`)
                    let emjvol = dbep.get(`29`)
        
                    const row = new ActionRowBuilder()
                    .addComponents(
                        new ButtonBuilder()
                        .setStyle(dbc.get(`pagamentos.sistema_auto`) === "ON" ? 3 : 4)
                        .setCustomId(`config_pagamentos_auto_sistema`)
                        .setLabel("Sistema")
                        .setEmoji(dbc.get(`pagamentos.sistema_auto`) === "ON" ? emjon : emjoff),
                        new ButtonBuilder()
                        .setStyle(2)
                        .setCustomId(`config_pagamentos_auto_acesstk`)
                        .setLabel(`Alterar Acess Token`)
                        .setEmoji(emjmp),
                        new ButtonBuilder()
                        .setStyle(2)
                        .setCustomId(`config_pagamentos_auto_bank`)
                        .setLabel(`Bloquear Bancos`)
                        .setEmoji(emjesc),
                        new ButtonBuilder()
                        .setStyle(1)
                        .setCustomId(`config_pagamentos_método`)
                        .setLabel(`Voltar`)
                        .setEmoji(emjvol),
                    )
                    msg.edit({ embeds: [embed], components: [row], content: "", ephemeral:true})
                }
            }, 10000);
            setTimeout(() => {
                clearInterval(interval)
            }, 1000 * 60 * 5);
        }
        if (interaction.customId === "config_pagamentos_auto_acessmaior") {
            const modal = new ModalBuilder()
            .setCustomId("modal_alterar_acesstoken")
            .setTitle("Alterar Acess Token")

            const text = new TextInputBuilder()
            .setCustomId("text_modal")
            .setLabel("Altere o Acess Token do Mercado Pago")
            .setPlaceholder("Digite aqui ✏")
            .setStyle(1)

            modal.addComponents(new ActionRowBuilder().addComponents(text))
            
            return interaction.showModal(modal)
        }
        if (interaction.isModalSubmit() && interaction.customId === "modal_alterar_acesstoken") {
            const text = interaction.fields.getTextInputValue("text_modal");

            if (text.startsWith("APP_USR-")) {
                dbc.set(`pagamentos.acess_token`, text)
                dbc.set(`pagamentos.acess_token_tipo`, "maior")
                let sistema = `<:nl_red_circle:1583988000902348840> \`Desligado\``
                if (dbc.get(`pagamentos.sistema_auto`) === "ON") sistema = `<:nl_green_circle:1583987760744894577> \`Ligado\``
                var banksBloqued = '';
                (dbc.get(`pagamentos.blockbank`) || []).map((entry, index) => {banksBloqued += `||${entry}||\n`;});
                if((dbc.get("pagamentos.blockbank") || []).length <= 0) banksBloqued = "`Nenhum Banco foi Bloqueado`";
                const embed = new EmbedBuilder()
                .setAuthor({ name: "Configurando Pagamentos", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
                .setColor(dbc.get("color"))
                .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Configure o sistema de vendas automáticas e veja algumas informações abaixo.`)
                .addFields(
                    {
                        name: `Sistema Automático:`,
                        value: `${sistema}`,
                        inline:true
                    },
                    {
                        name: "Acess Token:",
                        value: `||${dbc.get(`pagamentos.acess_token_tipo`) === "menor" ? "Autenticação Rápida Abilitada" : dbc.get(`pagamentos.acess_token`) || "Não Definido"}||`,
                        inline:true
                    },
                    {
                        name: "Bancos Bloqueados:",
                        value: `${banksBloqued}`,
                        inline:true
                    },
                )
                .setThumbnail(interaction.guild.iconURL({ dynamic:true }))
                let emjon = dbep.get(`4`)
                let emjoff = dbep.get(`2`)
                let emjmp = dbep.get(`16`)
                let emjesc = dbep.get(`22`)
                let emjvol = dbep.get(`29`)
    
                const row = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                    .setStyle(dbc.get(`pagamentos.sistema_auto`) === "ON" ? 3 : 4)
                    .setCustomId(`config_pagamentos_auto_sistema`)
                    .setLabel("Sistema")
                    .setEmoji(dbc.get(`pagamentos.sistema_auto`) === "ON" ? emjon : emjoff),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_auto_acesstk`)
                    .setLabel(`Alterar Acess Token`)
                    .setEmoji(emjmp),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_pagamentos_auto_bank`)
                    .setLabel(`Bloquear Bancos`)
                    .setEmoji(emjesc),
                    new ButtonBuilder()
                    .setStyle(1)
                    .setCustomId(`config_pagamentos`)
                    .setLabel(`Voltar`)
                    .setEmoji(emjvol),
                )
                await interaction.update({ embeds: [embed], components: [row], content: "", ephemeral:true})
                interaction.followUp({ content: `${dbe.get(`6`)} | Alterado!`, ephemeral:true})
            } else {
                interaction.reply({ content: `${dbe.get(`13`)}  | Coloque um Acess Token válido!`, ephemeral: true})
            }
        }
        if (interaction.customId === "config_voltar") {
            const embed = new EmbedBuilder()
            .setAuthor({ name: "Configurando Bot", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
            .setColor(dbc.get("color"))
            .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Selecione abaixo qual opção você deseja configurar.`)
            .addFields(
                {
                    name: `Versão:`,
                    value: `\`${pkg.get(`version`)}\``,
                    inline:true
                },
                {
                    name: "Latência",
                    value: `${client.ws.ping} ms`,
                    inline:true
                }
            )
            .setTimestamp()
            if (cfg.get("imgConfig")) embed.setImage(cfg.get("imgConfig"))

            let emjeng = dbep.get(`10`)
            let emjdin = dbep.get(`9`)
            let emjesc = dbep.get(`22`)

            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_bot`)
                .setLabel(`Bot`)
                .setEmoji(emjeng),
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_pagamentos`)
                .setLabel("Gerenciar Financeiro")
                .setEmoji(emjdin),
            )
            const row2 = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_mod`)
                .setLabel("Gerenciar Sistemas")
                .setEmoji(emjesc),
            )
            const rowvoltarprincipal = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_painel_home`)
                .setLabel(`Painel Principal`)
                .setEmoji("<:nl_home:1583987768906743900>"),
            )
            interaction.update({ embeds: [embed], components: [row, row2, rowvoltarprincipal], content: "", ephemeral:true})
        }
        if (interaction.customId === "config_bot") {
            
            const embed = new EmbedBuilder()
            .setAuthor({ name: "Configurando Bot", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
            .setColor(dbc.get("color"))
            .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Configure o seu bot e veja algumas informações abaixo.`)
            .addFields(
                {
                    name: `Nome do Bot:`,
                    value: `${interaction.client.user.username}`,
                    inline:true
                },
                {
                    name: "Avatar do Bot:",
                    value: `[Clique aqui para ver!](${interaction.client.user.displayAvatarURL({ dynamic: true })})`,
                    inline:true
                },
                {
                    name: `Cor Atual:`,
                    value: `\`${dbc.get(`color`)}\` (Em HEX)`
                }
            )
            .setThumbnail(interaction.client.user.displayAvatarURL({ dynamic: true }))
            let emjnam = dbep.get(`11`)
            let emjvol = dbep.get(`29`)
            let emjava = dbep.get(`12`)
            let emjcor = dbep.get(`7`)

            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_bot_nome`)
                .setLabel(`Alterar Nome`)
                .setEmoji(emjnam),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_bot_avatar`)
                .setLabel(`Alterar Avatar`)
                .setEmoji(emjava),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_bot_cor`)
                .setLabel(`Alterar Cor`)
                .setEmoji(emjcor),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_bot_status`)
                .setLabel(`Alterar Status`)
                .setEmoji(`<:nl_green_circle:1583987760744894577>`),
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_voltar`)
                .setLabel(`Voltar`)
                .setEmoji(emjvol),
            )
            await interaction.update({ content: ``, embeds: [embed], components: [row]})
        }
        if (interaction.customId === "config_bot_nome") {
            const modal = new ModalBuilder()
            .setCustomId("modalconfigname")
            .setTitle("Alterar nome do BOT");
            const text = new TextInputBuilder()
            .setCustomId("text")
            .setLabel("Qual sera o novo nome do bot?")
            .setStyle(1)
            .setPlaceholder("Coloque o nome que você deseja")
            .setRequired(true)

            modal.addComponents(new ActionRowBuilder().addComponents(text))
            await interaction.showModal(modal)
        }
        if (interaction.customId === "config_bot_avatar") {
            const modal = new ModalBuilder()
            .setCustomId("modalconfigavatar")
            .setTitle("Alterar avatar do BOT");
            const text = new TextInputBuilder()
            .setCustomId("text")
            .setLabel("Qual sera o novo avatar do bot?")
            .setStyle(1)
            .setPlaceholder("Coloque a url que você deseja")
            .setRequired(true)

            modal.addComponents(new ActionRowBuilder().addComponents(text))
            await interaction.showModal(modal)
        }
        if (interaction.customId === "config_bot_cor") {
            const modal = new ModalBuilder()
            .setCustomId("modalconfigcor")
            .setTitle("Alterar cor do BOT");
            const text = new TextInputBuilder()
            .setCustomId("text")
            .setLabel("Qual sera a nova cor do bot?")
            .setStyle(1)
            .setPlaceholder("Ex: #ff00b4")
            .setRequired(true)

            modal.addComponents(new ActionRowBuilder().addComponents(text))
            await interaction.showModal(modal)
        }
        if (interaction.customId === "config_bot_status") {
            const modal = new ModalBuilder()
            .setCustomId("modalconfigstatus")
            .setTitle("Alterar Status do seu BOT");

            const text = new TextInputBuilder()
            .setCustomId("presence")
            .setRequired(true)
            .setPlaceholder("Online, Ausente, Invisivel ou Ocupado")
            .setLabel("ESCOLHA O TIPO DE PRESENÇA:")
            .setStyle(1);

            const text1 = new TextInputBuilder()
            .setCustomId("atividade")
            .setRequired(true)
            .setPlaceholder("Jogando, Assistindo, Competindo, Transmitindo, Ouvindo")
            .setLabel("ESCOLHA O TIPO DE ATIVIDADE:")
            .setStyle(1);

            const text2 = new TextInputBuilder()
            .setCustomId("text_ativd")
            .setRequired(true)
            .setPlaceholder("Digite aqui")
            .setLabel("ESCREVA O TEXTO DA ATIVIDADE:")
            .setStyle(1);

            const text3 = new TextInputBuilder()
            .setCustomId("url")
            .setRequired(false)
            .setLabel("URL DO CANAL:")
            .setPlaceholder("Se a escolha foi Transmitindo, Coloque a Url aqui, ex: https://www.twitch.tv/discord")
            .setStyle(2);

            modal.addComponents(new ActionRowBuilder().addComponents(text))
            modal.addComponents(new ActionRowBuilder().addComponents(text1))
            modal.addComponents(new ActionRowBuilder().addComponents(text2))
            modal.addComponents(new ActionRowBuilder().addComponents(text3))

            await interaction.showModal(modal)
        }
        if(interaction.isModalSubmit() && interaction.customId === "modalconfigname") {
            const text = interaction.fields.getTextInputValue("text");

            interaction.client.user.setUsername(`${text}`)


            
            const embed = new EmbedBuilder()
            .setAuthor({ name: "Configurando Bot", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
            .setColor(dbc.get("color"))
            .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Configure o seu bot e veja algumas informações abaixo.`)
            .addFields(
                {
                    name: `Nome do Bot:`,
                    value: `${text}`,
                    inline:true
                },
                {
                    name: "Avatar do Bot:",
                    value: `[Clique aqui para ver!](${interaction.client.user.displayAvatarURL({ dynamic: true })})`,
                    inline:true
                },
                {
                    name: `Cor Atual:`,
                    value: `\`${dbc.get(`color`)}\` (Em HEX)`
                }
            )
            .setThumbnail(interaction.client.user.displayAvatarURL({ dynamic: true }))
            let emjnam = dbep.get(`11`)
            let emjvol = dbep.get(`29`)
            let emjava = dbep.get(`12`)
            let emjcor = dbep.get(`7`)

            const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_bot_nome`)
                .setLabel(`Alterar Nome`)
                .setEmoji(emjnam),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_bot_avatar`)
                .setLabel(`Alterar Avatar`)
                .setEmoji(emjava),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_bot_cor`)
                .setLabel(`Alterar Cor`)
                .setEmoji(emjcor),
                new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`config_bot_status`)
                .setLabel(`Alterar Status`)
                .setEmoji(`<:nl_green_circle:1583987760744894577>`),
                new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`config_voltar`)
                .setLabel(`Voltar`)
                .setEmoji(emjvol),
            )
            await interaction.update({ content: ``, embeds: [embed], components: [row]})
            interaction.followUp({ content: `${dbe.get(`6`)} | Nome Alterada!`, ephemeral:true})
        }
        if(interaction.isModalSubmit() && interaction.customId === "modalconfigavatar") {
            const text = interaction.fields.getTextInputValue("text");

            if (text.startsWith('https')) {
                interaction.client.user.setAvatar(`${text}`)

            
                const embed = new EmbedBuilder()
                .setAuthor({ name: "Configurando Bot", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
                .setColor(dbc.get("color"))
                .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Configure o seu bot e veja algumas informações abaixo.`)
                .addFields(
                    {
                        name: `Nome do Bot:`,
                        value: `${interaction.client.user.username}`,
                        inline:true
                    },
                    {
                        name: "Avatar do Bot:",
                        value: `[Clique aqui para ver!](${text})`,
                        inline:true
                    },
                    {
                        name: `Cor Atual:`,
                        value: `\`${dbc.get(`color`)}\` (Em HEX)`
                    }
                )
                .setThumbnail(text)
                let emjnam = dbep.get(`11`)
                let emjvol = dbep.get(`29`)
                let emjava = dbep.get(`12`)
                let emjcor = dbep.get(`7`)

                const row = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_bot_nome`)
                    .setLabel(`Alterar Nome`)
                    .setEmoji(emjnam),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_bot_avatar`)
                    .setLabel(`Alterar Avatar`)
                    .setEmoji(emjava),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_bot_cor`)
                    .setLabel(`Alterar Cor`)
                    .setEmoji(emjcor),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_bot_status`)
                    .setLabel(`Alterar Status`)
                    .setEmoji(`<:nl_green_circle:1583987760744894577>`),
                    new ButtonBuilder()
                    .setStyle(1)
                    .setCustomId(`config_voltar`)
                    .setLabel(`Voltar`)
                    .setEmoji(emjvol),
                )
                await interaction.update({ content: ``, embeds: [embed], components: [row]})
                interaction.followUp({ content: `${dbe.get(`6`)} | Avatar Alterado!`, ephemeral:true})
            } else {
                interaction.reply({ content: `${dbe.get(`13`)} | Coloque um link válido!`, ephemeral:true})
            }
        }
        if (interaction.isModalSubmit() && interaction.customId === "modalconfigcor") {
            const text = interaction.fields.getTextInputValue("text");

            if (text.startsWith("#")) {
                dbc.set(`color`, text)

            
                const embed = new EmbedBuilder()
                .setAuthor({ name: "Configurando Bot", iconURL: interaction.user.displayAvatarURL({ dynamic: true })})
                .setColor(dbc.get("color"))
                .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Configure o seu bot e veja algumas informações abaixo.`)
                .addFields(
                    {
                        name: `Nome do Bot:`,
                        value: `${interaction.client.user.username}`,
                        inline:true
                    },
                    {
                        name: "Avatar do Bot:",
                        value: `[Clique aqui para ver!](${interaction.client.user.displayAvatarURL({ dynamic: true })})`,
                        inline:true
                    },
                    {
                        name: `Cor Atual:`,
                        value: `\`${dbc.get(`color`)}\` (Em HEX)`
                    }
                )
                .setThumbnail(interaction.client.user.displayAvatarURL({ dynamic: true }))
                let emjnam = dbep.get(`11`)
                let emjvol = dbep.get(`29`)
                let emjava = dbep.get(`12`)
                let emjcor = dbep.get(`7`)

                const row = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_bot_nome`)
                    .setLabel(`Alterar Nome`)
                    .setEmoji(emjnam),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_bot_avatar`)
                    .setLabel(`Alterar Avatar`)
                    .setEmoji(emjava),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_bot_cor`)
                    .setLabel(`Alterar Cor`)
                    .setEmoji(emjcor),
                    new ButtonBuilder()
                    .setStyle(2)
                    .setCustomId(`config_bot_status`)
                    .setLabel(`Alterar Status`)
                    .setEmoji(`<:nl_green_circle:1583987760744894577>`),
                    new ButtonBuilder()
                    .setStyle(1)
                    .setCustomId(`config_voltar`)
                    .setLabel(`Voltar`)
                    .setEmoji(emjvol),
                )
                await interaction.update({ content: ``, embeds: [embed], components: [row]})
                interaction.followUp({ content: `${dbe.get(`6`)} | Cor Alterada!`, ephemeral:true})
            } else {
                interaction.reply({ content: `${dbe.get(`13`)} | Cor inválida!`, ephemeral:true})
            }
        }
        if(interaction.isModalSubmit() && interaction.customId === "modalconfigstatus") {
            const text = interaction.fields.getTextInputValue("presence");
            const text1 = interaction.fields.getTextInputValue("atividade");
            const text2 = interaction.fields.getTextInputValue("text_ativd");
            const url = interaction.fields.getTextInputValue("url") || "https://www.twitch.tv/discord";
          
            const statusMap = {
                "online": "online",
                "ausente": "idle",
                "ocupado": "dnd",
                "invisivel": "invisible",
            };
          
            const activityMap = {
                "jogando": "Playing",
                "assistindo": "Watching",
                "competindo": "Competing",
                "transmitindo": "Streaming",
                "ouvindo": "Listening"
            };
            if(Object.keys(statusMap).includes(text.toLowerCase()) && Object.keys(activityMap).includes(text1.toLowerCase())) {
                
                if(text1.toLowerCase() === "transmitindo") {
                    try{
                        interaction.client.user.setPresence({
                            activities: [{
                                name: `${text2}`,
                                type: Discord.ActivityType[activityMap[text1.toLowerCase()]],
                                url: url
                            }]
                        })
                
                        interaction.client.user.setStatus(statusMap[text.toLowerCase()]);
                        interaction.reply({
                            content:"Status Alterado com sucesso!",
                            ephemeral:true
                        })
                    } catch(err){
                        console.log(err)
                            interaction.reply({
                            content:"Ocorreu um erro ao tentar mudar os status do bot",
                            ephemeral:true
                            })
                    }
                } else {
                    try{
                    
                    interaction.client.user.setPresence({
                        activities: [{
                            name: `${text2}`,
                            type: Discord.ActivityType[activityMap[text1.toLowerCase()]],
                        }]
                    })
                    interaction.client.user.setStatus(statusMap[text.toLowerCase()]);
                    interaction.reply({
                        content:"Status Alterado com sucesso!",
                        ephemeral:true
                    })
                    } catch(err){
                        console.log(err)
                        interaction.reply({
                            content:"Ocorreu um erro ao tentar mudar os status do bot",
                            ephemeral:true
                        })
                    }
                }
            } else {
                interaction.reply({content:"Desculpe, mas a atividade fornecida não é válida. Por favor, forneça uma das seguintes atividades: jogando, assistindo, competindo, transmitindo, ouvindo.", ephemeral:true});
            }

        }

      } catch (error) {
        console.error("[painel bot] Erro ao processar interação:", error)
        if (interaction.deferred && !interaction.replied) {
            interaction.editReply({ content: "<:nl_close:1583987671381057766> Ocorreu um erro ao processar essa ação." }).catch(() => {})
        } else if (!interaction.replied) {
            interaction.reply({ content: "<:nl_close:1583987671381057766> Ocorreu um erro ao processar essa ação.", ephemeral: true }).catch(() => {})
        }
      }
    }
}
