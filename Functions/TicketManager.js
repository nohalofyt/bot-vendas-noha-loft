const {
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize,
    MediaGalleryBuilder,
    MediaGalleryItemBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelType,
    PermissionFlagsBits,
    MessageFlags,
    EmbedBuilder,
} = require("discord.js")
const { JsonDatabase } = require("wio.db")
const dbt = new JsonDatabase({ databasePath: "./json/tickets.json" })
const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" })
const { aplicarEmoji, estiloValido } = require("./UiKit")

function gerarId() {
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

/**
 * Converte o nome configurado do canal em algo válido para o Discord.
 * Aceita letras "estilizadas" (𝗗𝗨𝗩𝗜𝗗𝗔𝗦, áéí etc.) porque o NFKD as converte em ASCII.
 * Se sobrar só traço (nome com apenas emojis/símbolos), usa o fallback.
 */
function limparNomeCanal(valor, fallback) {
    const sanitizar = (texto, limite) => String(texto || "")
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, limite)

    const principal = sanitizar(valor, 90)
    if (/[a-z0-9]/.test(principal)) return principal

    const reserva = sanitizar(fallback, 80)
    if (/[a-z0-9]/.test(reserva)) return `ticket-${reserva}`

    return `ticket-${Date.now().toString(36).slice(-4)}`
}

function parseColor(cor) {
    if (!cor) return null
    const limpo = `${cor}`.replace("#", "").trim()
    if (!/^[0-9a-f]{6}$/i.test(limpo)) return null
    const num = parseInt(limpo, 16)
    return Number.isNaN(num) ? null : num
}

/**
 * Valida o emoji digitado pelo usuário para um botão. Aceita emojis padrão (unicode)
 * e emojis customizados de servidores (<:nome:id>), mas recusa emojis animados (<a:nome:id>).
 */
function validarEmoji(input) {
    if (!input || !input.trim()) return { ok: true, value: null }
    const texto = input.trim()

    const customCompleto = texto.match(/^<(a)?:(\w{2,32}):(\d{15,25})>$/)
    if (customCompleto) {
        if (customCompleto[1]) return { ok: false, reason: "animado" }
        return { ok: true, value: `<:${customCompleto[2]}:${customCompleto[3]}>` }
    }

    const customSemSinais = texto.match(/^(a)?:(\w{2,32}):(\d{15,25})$/)
    if (customSemSinais) {
        if (customSemSinais[1]) return { ok: false, reason: "animado" }
        return { ok: true, value: `<:${customSemSinais[2]}:${customSemSinais[3]}>` }
    }

    if (/^\d+$/.test(texto)) return { ok: false, reason: "invalido" }

    return { ok: true, value: texto }
}

function getPainel(panelId) {
    return dbt.get(`painels.${panelId}`) || null
}

function getTodosPaineis() {
    return dbt.get(`painels`) || {}
}

function salvarPainel(panelId, data) {
    dbt.set(`painels.${panelId}`, data)
}

function getTicketAberto(channelId) {
    return dbt.get(`abertos.${channelId}`) || null
}

/**
 * Monta o Container V2 do painel público de tickets (banner, título, descrição e botões).
 */
function buildPainelContainer(panel) {
    const container = new ContainerBuilder()
    const cor = parseColor(panel.corBarra) ?? parseColor(dbc.get("color")) ?? null
    if (cor !== null) container.setAccentColor(cor)

    if (panel.banner) {
        container.addMediaGalleryComponents(
            new MediaGalleryBuilder().addItems(
                new MediaGalleryItemBuilder().setURL(panel.banner)
            )
        )
    }

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`# ${panel.titulo || "Central de Atendimento"}`)
    )

    if (panel.descricao) {
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(panel.descricao)
        )
    }

    const botoes = (panel.botoes || []).slice(0, 5)
    if (botoes.length) {
        container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small))

        const row = new ActionRowBuilder().addComponents(
            botoes.map(b => {
                const btn = new ButtonBuilder()
                    .setCustomId(`tkopen_${panel.id}_${b.id}`)
                    .setLabel((b.label || "Abrir Ticket").slice(0, 80))
                    .setStyle(estiloValido(b.style || ButtonStyle.Primary))
                return aplicarEmoji(btn, b.emoji, "<:nl_ticket:1577490781734834206>")
            })
        )
        container.addActionRowComponents(row)
    }

    if (panel.rodape) {
        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${panel.rodape}`))
    }

    return container
}

/**
 * Monta o Container V2 enviado dentro do canal do ticket recém criado.
 */
function buildTicketContainer(panel, botao, respostas, opener, channelId, staffClaim) {
    const container = new ContainerBuilder()
    const cor = parseColor(panel.corBarra) ?? parseColor(dbc.get("color")) ?? null
    if (cor !== null) container.setAccentColor(cor)

    const cargosStaff = (botao.cargosStaff || []).map(id => `<@&${id}>`).join(" ")
    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`${opener}${cargosStaff ? ` ${cargosStaff}` : ""}`)
    )

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`# <:nl_ticket:1577490781734834206> ${botao.label || "Ticket"}`)
    )

    const mensagem = (botao.mensagemAbertura || "Olá {user}, em breve alguém da nossa equipe vai te atender por aqui. Aguarde com atenção. <:nl_wave:1577490782947123200>")
        .replace(/{user}/g, `${opener}`)
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(mensagem))

    if (respostas && Object.keys(respostas).length) {
        container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small))
        let texto = "**<:nl_clipboard:1577490731403186198> Respostas do formulário:**\n"
        for (const [pergunta, resposta] of Object.entries(respostas)) {
            texto += `\n> **${pergunta}**\n> ${resposta || "-"}\n`
        }
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(texto))
    }

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`tkclaim_${channelId}`)
            .setLabel(staffClaim ? `Reivindicado` : `Reivindicar`)
            .setStyle(staffClaim ? ButtonStyle.Secondary : ButtonStyle.Success)
            .setDisabled(!!staffClaim),
        new ButtonBuilder()
            .setCustomId(`tkadd_${channelId}`)
            .setLabel(`Adicionar`)
            .setStyle(ButtonStyle.Secondary)
            .setEmoji("<:nl_plus:1577490764009832518>"),
        new ButtonBuilder()
            .setCustomId(`tkremove_${channelId}`)
            .setLabel(`Remover`)
            .setStyle(ButtonStyle.Secondary)
            .setEmoji("<:nl_minus:1577490760385691742>"),
        new ButtonBuilder()
            .setCustomId(`tkclose_${channelId}`)
            .setLabel(`Fechar`)
            .setStyle(ButtonStyle.Danger)
            .setEmoji("<:nl_lock:1577490749954728117>"),
    )
    aplicarEmoji(row.components[0], "<:nl_raise_hand:1577490770259218517>", "<:nl_raise_hand:1577490770259218517>")
    aplicarEmoji(row.components[1], "<:nl_plus:1577490764009832518>", "<:nl_plus:1577490764009832518>")
    aplicarEmoji(row.components[2], "<:nl_minus:1577490760385691742>", "<:nl_minus:1577490760385691742>")
    aplicarEmoji(row.components[3], "<:nl_lock:1577490749954728117>", "<:nl_lock:1577490749954728117>")
    container.addActionRowComponents(row)

    if (staffClaim) {
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# Reivindicado por <@${staffClaim}>`))
    }

    return container
}

/**
 * Cria o canal do ticket, ajusta as permissões e envia a mensagem de boas-vindas em Components V2.
 */
async function createTicketChannel(interaction, panel, botao, respostas) {
    const guild = interaction.guild

    const abertos = dbt.get(`abertos`) || {}
    // Limite: 1 ticket aberto por usuário (independente do painel/botão).
    for (const [canalId, t] of Object.entries(abertos)) {
        if (t.userId !== interaction.user.id || t.status !== "aberto") continue
        const canalExistente = guild.channels.cache.get(canalId) || await guild.channels.fetch(canalId).catch(() => null)
        if (canalExistente) return { erro: "ja_aberto", channel: canalExistente }
        delete abertos[canalId]
    }
    dbt.set(`abertos`, abertos)

    const modeloNome = String(botao.nomeCanal || "ticket-{user}").replace(/{user}/g, interaction.user.username)
    const nomeCanal = limparNomeCanal(modeloNome, interaction.user.username)

    const overwrites = [
        { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
        {
            id: interaction.user.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles],
        },
    ]
    if (guild.members.me) {
        overwrites.push({
            id: guild.members.me.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.AttachFiles],
        })
    }
    for (const cargoId of botao.cargosStaff || []) {
        if (guild.roles.cache.has(cargoId)) {
            overwrites.push({
                id: cargoId,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles],
            })
        }
    }

    const categoria = botao.categoria && guild.channels.cache.get(botao.categoria)
    const parent = categoria && categoria.type === ChannelType.GuildCategory ? categoria.id : undefined

    const criar = (parentId) => guild.channels.create({
        name: nomeCanal,
        type: ChannelType.GuildText,
        parent: parentId,
        permissionOverwrites: overwrites,
        reason: `Ticket aberto por ${interaction.user.tag} (${interaction.user.id})`,
    })

    let channel
    try {
        channel = await criar(parent)
    } catch (erro) {
        // Categoria cheia (limite de 50 canais) ou inválida: cria fora da categoria.
        if (!parent) throw erro
        console.error("[ticket] falha ao criar na categoria, tentando sem categoria:", erro?.message)
        channel = await criar(undefined)
    }

    const container = buildTicketContainer(panel, botao, respostas, interaction.user, channel.id, null)
    await channel.send({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: ["users", "roles"] },
    })

    abertos[channel.id] = {
        panelId: panel.id,
        botaoId: botao.id,
        userId: interaction.user.id,
        staffClaim: null,
        respostas: respostas || {},
        criadoEm: Date.now(),
        status: "aberto",
    }
    dbt.set(`abertos`, abertos)

    return { channel }
}

/**
 * Fecha um ticket: gera um transcript simples, registra no canal de logs (se configurado) e apaga o canal.
 */
async function closeTicket(channel, closedBy, guild, motivo) {
    const ticket = getTicketAberto(channel.id)

    let transcriptBuffer = null
    try {
        const mensagens = await channel.messages.fetch({ limit: 100 })
        const ordenadas = [...mensagens.values()].reverse()
        const linhas = ordenadas.map(m => `[${new Date(m.createdTimestamp).toLocaleString("pt-BR")}] ${m.author?.tag || m.author?.id}: ${m.content || "[anexo/embed/componente]"}`)
        transcriptBuffer = Buffer.from(linhas.join("\n") || "Sem mensagens registradas.", "utf-8")
    } catch (err) {
        transcriptBuffer = null
    }

    if (ticket) {
        ticket.status = "fechado"
        ticket.fechadoPor = closedBy.id
        ticket.fechadoEm = Date.now()
        dbt.set(`abertos.${channel.id}`, ticket)
    }

    const logChannelId = dbt.get(`settings.logChannel`)
    if (logChannelId) {
        const logChannel = guild.channels.cache.get(logChannelId)
        if (logChannel) {
            const embed = new EmbedBuilder()
                .setAuthor({ name: "🔒 Ticket Fechado", iconURL: guild.iconURL({ dynamic: true }) })
                .setColor("Red")
                .addFields(
                    { name: "Canal", value: `${channel.name}`, inline: true },
                    { name: "Aberto por", value: ticket ? `<@${ticket.userId}>` : "Desconhecido", inline: true },
                    { name: "Fechado por", value: `${closedBy}`, inline: true },
                )
                .setTimestamp()
            if (motivo) embed.addFields({ name: "Motivo", value: motivo })

            const files = transcriptBuffer ? [{ attachment: transcriptBuffer, name: `transcript-${channel.name}.txt` }] : []
            await logChannel.send({ embeds: [embed], files }).catch(() => {})
        }
    }

    if (ticket && transcriptBuffer) {
        const opener = await guild.members.fetch(ticket.userId).catch(() => null)
        if (opener) {
            const embedDm = new EmbedBuilder()
                .setAuthor({ name: "🔒 Seu ticket foi fechado", iconURL: guild.iconURL({ dynamic: true }) })
                .setColor("Red")
                .setDescription(`- O seu ticket em **${guild.name}** foi fechado. Segue em anexo o histórico da conversa.`)
                .setTimestamp()
            await opener.send({ embeds: [embedDm], files: [{ attachment: transcriptBuffer, name: `transcript-${channel.name}.txt` }] }).catch(() => {})
        }
    }

    await channel.send({ content: `<:nl_lock:1577490749954728117> | Ticket fechado por ${closedBy}. Este canal será apagado em alguns segundos...` }).catch(() => {})
    setTimeout(() => channel.delete(`Ticket fechado por ${closedBy.tag}`).catch(() => {}), 5000)
}

module.exports = {
    dbt,
    gerarId,
    limparNomeCanal,
    parseColor,
    validarEmoji,
    getPainel,
    getTodosPaineis,
    salvarPainel,
    getTicketAberto,
    buildPainelContainer,
    buildTicketContainer,
    createTicketChannel,
    closeTicket,
}
