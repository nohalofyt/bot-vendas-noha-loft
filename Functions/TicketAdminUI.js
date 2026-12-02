const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    ChannelSelectMenuBuilder,
    RoleSelectMenuBuilder,
    ChannelType,
} = require("discord.js")
const { JsonDatabase } = require("wio.db")
const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" })
const dbe = new JsonDatabase({ databasePath: "./json/emojis.json" })
const dbep = new JsonDatabase({ databasePath: "./json/emojisGlob.json" })
const { getPainel, getTodosPaineis, dbt } = require("./TicketManager")
const { emoji } = require("./UiKit")

const ESTILOS = { 1: "Azul", 2: "Cinza", 3: "Verde", 4: "Vermelho" }

function baseEmbed(interaction, titulo) {
    return new EmbedBuilder()
        .setAuthor({ name: titulo, iconURL: interaction.user.displayAvatarURL({ dynamic: true }) })
        .setColor(dbc.get("color") || "Default")
        .setThumbnail(interaction.guild.iconURL({ dynamic: true }))
        .setTimestamp()
}

function hubPayload(interaction) {
    const paineis = getTodosPaineis()
    const total = Object.keys(paineis).length

    const embed = baseEmbed(interaction, "Configurando Tickets")
        .setDescription(`Olá ${interaction.user} <:nl_wave:1577490782947123200>.\n- Crie e gerencie os painéis de ticket do seu servidor. Cada painel pode ter banner, título, descrição, vários botões e um formulário de perguntas antes de abrir o atendimento.`)
        .addFields(
            { name: "Painéis Criados:", value: `\`${total}\``, inline: true },
            { name: "Canal de Logs:", value: `${dbt.get("settings.logChannel") ? `<#${dbt.get("settings.logChannel")}>` : "Não Definido"}`, inline: true },
        )

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Success).setCustomId("config_ticket_criar").setLabel("Criar Painel").setEmoji(emoji(dbep, "20", "<:nl_plus:1577490764009832518>")),
        new ButtonBuilder().setStyle(ButtonStyle.Primary).setCustomId("config_ticket_listar").setLabel("Gerenciar Painéis").setEmoji(emoji(dbep, "10", "<:nl_puzzle:1577490765976698930>")),
        new ButtonBuilder().setStyle(ButtonStyle.Secondary).setCustomId("config_ticket_logs").setLabel("Canal de Logs").setEmoji(emoji(dbep, "44", "<:nl_memo:1577490752622170235>")),
        new ButtonBuilder().setStyle(ButtonStyle.Secondary).setCustomId("config_ticket_stats").setLabel("Estatísticas").setEmoji("<:nl_bar_chart:1577490726684598414>"),
    )
    const rowvoltar = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Secondary).setCustomId("config_painel_home").setLabel("Painel Principal").setEmoji("<:nl_home:1577490741482225816>"),
    )

    return { content: "", embeds: [embed], components: [row, rowvoltar] }
}

function statsPayload(interaction) {
    const abertos = dbt.get("abertos") || {}
    const tickets = Object.values(abertos)
    const total = tickets.length
    const fechados = tickets.filter(t => t.status === "fechado")
    const ativos = tickets.filter(t => t.status === "aberto")

    let somaResolucaoMs = 0
    let comTempo = 0
    const porStaff = {}
    for (const t of fechados) {
        if (t.fechadoEm && t.criadoEm) {
            somaResolucaoMs += (t.fechadoEm - t.criadoEm)
            comTempo++
        }
        if (t.fechadoPor) porStaff[t.fechadoPor] = (porStaff[t.fechadoPor] || 0) + 1
    }
    const tempoMedioMin = comTempo ? Math.round(somaResolucaoMs / comTempo / 60000) : null

    const rankingStaff = Object.entries(porStaff)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([id, qtd], i) => `${i + 1}. <@${id}> — ${qtd} ticket(s) fechado(s)`)
        .join("\n") || "Nenhum ticket fechado ainda."

    const porPainel = {}
    for (const t of tickets) {
        const painel = getPainel(t.panelId)
        const nome = painel ? painel.nome : "Painel removido"
        porPainel[nome] = (porPainel[nome] || 0) + 1
    }
    const rankingPaineis = Object.entries(porPainel)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([nome, qtd]) => `**${nome}**: ${qtd} ticket(s)`)
        .join("\n") || "Nenhum ticket registrado ainda."

    const embed = baseEmbed(interaction, "<:nl_bar_chart:1577490726684598414> Estatísticas de Tickets")
        .setDescription(`Olá ${interaction.user} <:nl_wave:1577490782947123200>.\n- Resumo de todos os tickets já abertos neste servidor.`)
        .addFields(
            { name: "Total de Tickets:", value: `\`${total}\``, inline: true },
            { name: "Abertos Agora:", value: `\`${ativos.length}\``, inline: true },
            { name: "Já Fechados:", value: `\`${fechados.length}\``, inline: true },
            { name: "Tempo Médio até Fechar:", value: tempoMedioMin !== null ? `\`${tempoMedioMin} minuto(s)\`` : "Sem dados suficientes.", inline: true },
            { name: "Ranking de Staff:", value: rankingStaff },
            { name: "Tickets por Painel:", value: rankingPaineis },
        )

    const rowvoltar = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Secondary).setCustomId("config_ticket_voltar").setLabel("Voltar").setEmoji(emoji(dbep, "29", "<:nl_return:1577490771529965578>")),
    )

    return { content: "", embeds: [embed], components: [rowvoltar] }
}

function panelListPayload(interaction) {
    const paineis = getTodosPaineis()
    const entradas = Object.values(paineis)

    const rowvoltar = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Secondary).setCustomId("config_ticket_voltar").setLabel("Voltar").setEmoji(emoji(dbep, "29", "<:nl_return:1577490771529965578>")),
    )

    if (!entradas.length) {
        const embed = baseEmbed(interaction, "Gerenciando Painéis")
            .setDescription(`${dbe.get("13")} | Nenhum painel de ticket foi criado ainda. Use o botão **Criar Painel** no menu anterior.`)
        return { content: "", embeds: [embed], components: [rowvoltar] }
    }

    const select = new StringSelectMenuBuilder()
        .setCustomId("select_config_ticket_selecionar")
        .setPlaceholder("Selecione um painel para configurar.")
        .addOptions(entradas.slice(0, 25).map(p => ({
            label: (p.nome || p.titulo || "Painel").slice(0, 100),
            description: `${(p.botoes || []).length} botão(ões) | ${p.canalEnvio ? "Publicado" : "Não publicado"}`.slice(0, 100),
            value: p.id,
            emoji: dbe.get("33"),
        })))

    const embed = baseEmbed(interaction, "Gerenciando Painéis")
        .setDescription(`Olá ${interaction.user} <:nl_wave:1577490782947123200>.\n- Selecione abaixo o painel que deseja configurar.`)

    return { content: "", embeds: [embed], components: [new ActionRowBuilder().addComponents(select), rowvoltar] }
}

function panelDetailPayload(interaction, panelId) {
    const painel = getPainel(panelId)
    if (!painel) return panelListPayload(interaction)

    const embed = baseEmbed(interaction, `Painel: ${painel.nome}`)
        .setDescription(`- Configure o conteúdo, os botões e a publicação deste painel de ticket.`)
        .addFields(
            { name: "Título Atual:", value: `${painel.titulo || "Não Definido"}`, inline: true },
            { name: "Cor da Barra:", value: `${painel.corBarra || "Padrão do bot"}`, inline: true },
            { name: "Banner:", value: `${painel.banner ? "Definido" : "Não Definido"}`, inline: true },
            { name: "Botões Cadastrados:", value: `\`${(painel.botoes || []).length}/5\``, inline: true },
            { name: "Publicado em:", value: `${painel.canalEnvio ? `<#${painel.canalEnvio}>` : "Não publicado"}`, inline: true },
        )
    if (painel.banner) embed.setImage(painel.banner)

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Secondary).setCustomId(`config_ticket_editar_${painel.id}`).setLabel("Editar Conteúdo").setEmoji(emoji(dbep, "1", "<:nl_pencil:1577490762189373512>")),
        new ButtonBuilder().setStyle(ButtonStyle.Primary).setCustomId(`config_ticket_botoes_${painel.id}`).setLabel("Gerenciar Botões").setEmoji(emoji(dbep, "24", "<:nl_knobs:1577490746678972489>")),
    )
    const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Success).setCustomId(`config_ticket_publicar_${painel.id}`).setLabel(painel.canalEnvio ? "Atualizar Painel" : "Publicar Painel").setEmoji(emoji(dbep, "44", "<:nl_megaphone:1577490751217074310>")),
        new ButtonBuilder().setStyle(ButtonStyle.Danger).setCustomId(`config_ticket_deletar_${painel.id}`).setLabel("Deletar Painel").setEmoji(emoji(dbe, "17", "<:nl_trash:1577490779629424760>")),
    )
    const rowvoltar = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Secondary).setCustomId("config_ticket_voltarlista").setLabel("Voltar").setEmoji(emoji(dbep, "29", "<:nl_return:1577490771529965578>")),
    )

    return { content: "", embeds: [embed], components: [row, row2, rowvoltar] }
}

function buttonListPayload(interaction, panelId) {
    const painel = getPainel(panelId)
    if (!painel) return panelListPayload(interaction)

    const botoes = painel.botoes || []
    const rowvoltar = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Secondary).setCustomId(`config_ticket_painel_${painel.id}`).setLabel("Voltar").setEmoji(emoji(dbep, "29", "<:nl_return:1577490771529965578>")),
    )
    const rowadd = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Success).setCustomId(`config_ticket_botao_add_${painel.id}`).setLabel("Adicionar Botão").setEmoji(emoji(dbep, "20", "<:nl_plus:1577490764009832518>")).setDisabled(botoes.length >= 5),
    )

    const embed = baseEmbed(interaction, `Botões: ${painel.nome}`)
        .setDescription(`Olá ${interaction.user} <:nl_wave:1577490782947123200>.\n- Cada painel pode ter até **5 botões**, cada um abrindo um tipo diferente de ticket (categoria, cargos de staff e formulário próprios).`)

    if (!botoes.length) {
        embed.addFields({ name: "Botões:", value: "Nenhum botão cadastrado ainda." })
        return { content: "", embeds: [embed], components: [rowadd, rowvoltar] }
    }

    const select = new StringSelectMenuBuilder()
        .setCustomId(`select_config_ticket_botao_${painel.id}`)
        .setPlaceholder("Selecione um botão para configurar.")
        .addOptions(botoes.map(b => ({
            label: (b.label || "Botão").slice(0, 100),
            description: `Categoria: ${b.categoria ? "Definida" : "Não Definida"} | Formulário: ${b.form?.ativo ? "Ativo" : "Inativo"}`.slice(0, 100),
            value: b.id,
        })))

    return { content: "", embeds: [embed], components: [new ActionRowBuilder().addComponents(select), rowadd, rowvoltar] }
}

function buttonDetailPayload(interaction, panelId, botaoId) {
    const painel = getPainel(panelId)
    const botao = painel?.botoes?.find(b => b.id === botaoId)
    if (!painel || !botao) return buttonListPayload(interaction, panelId)

    const cargos = (botao.cargosStaff || []).map(id => `<@&${id}>`).join(", ") || "Nenhum"
    const embed = baseEmbed(interaction, `Botão: ${botao.label}`)
        .setDescription(`- Configure este botão de ticket. Ele aparece no painel público e cria um canal privado ao ser clicado.`)
        .addFields(
            { name: "Label:", value: `${botao.label}`, inline: true },
            { name: "Estilo:", value: `${ESTILOS[botao.style] || "Cinza"}`, inline: true },
            { name: "Emoji:", value: `${botao.emoji || "Nenhum"}`, inline: true },
            { name: "Nome do Canal:", value: `\`${botao.nomeCanal || "ticket-{user}"}\``, inline: true },
            { name: "Categoria:", value: `${botao.categoria ? `<#${botao.categoria}>` : "Não Definida"}`, inline: true },
            { name: "Formulário:", value: `${botao.form?.ativo ? `<:nl_green_circle:1577490744317452429> \`Ativo (${botao.form.perguntas?.length || 0} pergunta(s))\`` : "<:nl_red_circle:1577490818887852124> \`Inativo\`"}`, inline: true },
            { name: "Cargos com Acesso:", value: cargos, inline: false },
        )

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Secondary).setCustomId(`config_ticket_botao_editar_${panelId}_${botaoId}`).setLabel("Editar Textos").setEmoji(emoji(dbep, "1", "<:nl_pencil:1577490762189373512>")),
        new ButtonBuilder().setStyle(ButtonStyle.Secondary).setCustomId(`config_ticket_botao_categoria_${panelId}_${botaoId}`).setLabel("Categoria").setEmoji(emoji(dbep, "10", "<:nl_folder:1577490740143984734>")),
        new ButtonBuilder().setStyle(ButtonStyle.Secondary).setCustomId(`config_ticket_botao_cargos_${panelId}_${botaoId}`).setLabel("Cargos Staff").setEmoji(emoji(dbep, "24", "<:nl_users:1577490788236005500>")),
    )
    const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Primary).setCustomId(`config_ticket_botao_form_${panelId}_${botaoId}`).setLabel("Formulário").setEmoji(emoji(dbe, "25", "<:nl_clipboard:1577490731403186198>")),
        new ButtonBuilder().setStyle(ButtonStyle.Danger).setCustomId(`config_ticket_botao_remover_${panelId}_${botaoId}`).setLabel("Remover Botão").setEmoji(emoji(dbe, "17", "<:nl_trash:1577490779629424760>")),
    )
    const rowvoltar = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Secondary).setCustomId(`config_ticket_botoes_${panelId}`).setLabel("Voltar").setEmoji(emoji(dbep, "29", "<:nl_return:1577490771529965578>")),
    )

    return { content: "", embeds: [embed], components: [row, row2, rowvoltar] }
}

function formPayload(interaction, panelId, botaoId) {
    const painel = getPainel(panelId)
    const botao = painel?.botoes?.find(b => b.id === botaoId)
    if (!painel || !botao) return buttonListPayload(interaction, panelId)

    const perguntas = botao.form?.perguntas || []
    const ativo = !!botao.form?.ativo

    const embed = baseEmbed(interaction, `Formulário: ${botao.label}`)
        .setDescription(`Olá ${interaction.user} <:nl_wave:1577490782947123200>.\n- Quando ativo, o usuário precisa responder estas perguntas em um formulário (modal) antes do ticket ser criado. Máximo de **5 perguntas** (limite do Discord).`)
        .addFields({ name: "Status:", value: ativo ? "<:nl_green_circle:1577490744317452429> \`Ativo\`" : "<:nl_red_circle:1577490818887852124> \`Inativo\`" })

    if (perguntas.length) {
        embed.addFields({ name: "Perguntas:", value: perguntas.map((p, i) => `\`${i + 1}.\` ${p.label}${p.required ? " *(obrigatória)*" : ""}`).join("\n") })
    }

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ativo ? ButtonStyle.Success : ButtonStyle.Danger).setCustomId(`config_ticket_form_toggle_${panelId}_${botaoId}`).setLabel(ativo ? "Formulário Ativo" : "Formulário Inativo").setEmoji(ativo ? emoji(dbep, "4", "<:nl_green_circle:1577490744317452429>") : emoji(dbep, "2", "<:nl_red_circle:1577490818887852124>")),
        new ButtonBuilder().setStyle(ButtonStyle.Secondary).setCustomId(`config_ticket_form_add_${panelId}_${botaoId}`).setLabel("Adicionar Pergunta").setEmoji(emoji(dbep, "20", "<:nl_plus:1577490764009832518>")).setDisabled(perguntas.length >= 5),
    )
    const rowvoltar = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Secondary).setCustomId(`config_ticket_botao_${panelId}_${botaoId}`).setLabel("Voltar").setEmoji(emoji(dbep, "29", "<:nl_return:1577490771529965578>")),
    )

    const components = [row]
    if (perguntas.length) {
        const select = new StringSelectMenuBuilder()
            .setCustomId(`select_ticket_form_pergunta_${panelId}_${botaoId}`)
            .setPlaceholder("Selecione uma pergunta para editar ou remover.")
            .addOptions(perguntas.map((p, i) => ({
                label: `${i + 1}. ${p.label}`.slice(0, 100),
                description: (p.placeholder || "Sem placeholder").slice(0, 100),
                value: `${i}`,
            })))
        components.push(new ActionRowBuilder().addComponents(select))
    }
    components.push(rowvoltar)

    return { content: "", embeds: [embed], components }
}

function perguntaDetailPayload(interaction, panelId, botaoId, idx) {
    const painel = getPainel(panelId)
    const botao = painel?.botoes?.find(b => b.id === botaoId)
    const pergunta = botao?.form?.perguntas?.[idx]
    if (!painel || !botao || !pergunta) return formPayload(interaction, panelId, botaoId)

    const embed = baseEmbed(interaction, `Pergunta #${Number(idx) + 1}`)
        .setDescription(`- Configure ou remova esta pergunta do formulário.`)
        .addFields(
            { name: "Pergunta:", value: `${pergunta.label}`, inline: false },
            { name: "Placeholder:", value: `${pergunta.placeholder || "Nenhum"}`, inline: true },
            { name: "Estilo:", value: `${pergunta.style === "paragraph" ? "Parágrafo (longo)" : "Curto"}`, inline: true },
            { name: "Obrigatória?", value: `${pergunta.required ? "Sim" : "Não"}`, inline: true },
        )

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Secondary).setCustomId(`config_ticket_form_editar_${panelId}_${botaoId}_${idx}`).setLabel("Editar").setEmoji(emoji(dbep, "1", "<:nl_pencil:1577490762189373512>")),
        new ButtonBuilder().setStyle(ButtonStyle.Danger).setCustomId(`config_ticket_form_remover_${panelId}_${botaoId}_${idx}`).setLabel("Remover").setEmoji(emoji(dbe, "17", "<:nl_trash:1577490779629424760>")),
        new ButtonBuilder().setStyle(ButtonStyle.Secondary).setCustomId(`config_ticket_botao_form_${panelId}_${botaoId}`).setLabel("Voltar").setEmoji(emoji(dbep, "29", "<:nl_return:1577490771529965578>")),
    )

    return { content: "", embeds: [embed], components: [row] }
}

function logsPayload(interaction) {
    const select = new ChannelSelectMenuBuilder()
        .setChannelTypes(ChannelType.GuildText)
        .setCustomId("select_ticket_logs")
        .setMaxValues(1)
        .setPlaceholder("Selecione o canal de logs de tickets.")

    const rowvoltar = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Secondary).setCustomId("config_ticket_voltar").setLabel("Voltar").setEmoji(emoji(dbep, "29", "<:nl_return:1577490771529965578>")),
    )

    const embed = baseEmbed(interaction, "Canal de Logs de Tickets")
        .setDescription(`- Selecione o canal onde será enviado um resumo (com transcript) toda vez que um ticket for fechado.\n\n**Canal Atual:** ${dbt.get("settings.logChannel") ? `<#${dbt.get("settings.logChannel")}>` : "Não Definido"}`)

    return { content: "", embeds: [embed], components: [new ActionRowBuilder().addComponents(select), rowvoltar] }
}

function categoriaPayload(interaction, panelId, botaoId) {
    const select = new ChannelSelectMenuBuilder()
        .setChannelTypes(ChannelType.GuildCategory)
        .setCustomId(`select_ticket_categoria_${panelId}_${botaoId}`)
        .setMaxValues(1)
        .setPlaceholder("Selecione a categoria onde os tickets serão criados.")

    const row = new ActionRowBuilder().addComponents(select)
    const rowvoltar = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Secondary).setCustomId(`config_ticket_botao_${panelId}_${botaoId}`).setLabel("Voltar").setEmoji(emoji(dbep, "29", "<:nl_return:1577490771529965578>")),
    )

    const embed = baseEmbed(interaction, "Categoria do Ticket")
        .setDescription(`- Selecione a categoria do servidor onde os canais deste botão serão criados.`)

    return { content: "", embeds: [embed], components: [row, rowvoltar] }
}

function cargosPayload(interaction, panelId, botaoId) {
    const select = new RoleSelectMenuBuilder()
        .setCustomId(`select_ticket_cargos_${panelId}_${botaoId}`)
        .setMinValues(0)
        .setMaxValues(5)
        .setPlaceholder("Selecione até 5 cargos de staff.")

    const row = new ActionRowBuilder().addComponents(select)
    const rowvoltar = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Secondary).setCustomId(`config_ticket_botao_${panelId}_${botaoId}`).setLabel("Voltar").setEmoji(emoji(dbep, "29", "<:nl_return:1577490771529965578>")),
    )

    const embed = baseEmbed(interaction, "Cargos de Staff")
        .setDescription(`- Selecione os cargos que poderão ver e responder os tickets abertos por este botão.`)

    return { content: "", embeds: [embed], components: [row, rowvoltar] }
}

function publicarPayload(interaction, panelId) {
    const select = new ChannelSelectMenuBuilder()
        .setChannelTypes(ChannelType.GuildText)
        .setCustomId(`select_ticket_publicar_${panelId}`)
        .setMaxValues(1)
        .setPlaceholder("Selecione o canal onde o painel será enviado.")

    const row = new ActionRowBuilder().addComponents(select)
    const rowvoltar = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Secondary).setCustomId(`config_ticket_painel_${panelId}`).setLabel("Voltar").setEmoji(emoji(dbep, "29", "<:nl_return:1577490771529965578>")),
    )

    const embed = baseEmbed(interaction, "Publicar Painel")
        .setDescription(`- Selecione o canal onde o painel de ticket (em Components V2) será enviado. Se o painel já foi publicado antes, a mensagem existente será atualizada.`)

    return { content: "", embeds: [embed], components: [row, rowvoltar] }
}

module.exports = {
    ESTILOS,
    hubPayload,
    statsPayload,
    panelListPayload,
    panelDetailPayload,
    buttonListPayload,
    buttonDetailPayload,
    formPayload,
    perguntaDetailPayload,
    logsPayload,
    categoriaPayload,
    cargosPayload,
    publicarPayload,
}
