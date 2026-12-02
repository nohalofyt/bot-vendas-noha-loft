const {
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    UserSelectMenuBuilder,
    MessageFlags,
    PermissionFlagsBits,
} = require("discord.js")
const { JsonDatabase } = require("wio.db")
const dbe = new JsonDatabase({ databasePath: "./json/emojis.json" })
const TicketManager = require("../../Functions/TicketManager")

async function refreshTicketMessage(interaction, ticket) {
    const painel = TicketManager.getPainel(ticket.panelId)
    const botao = painel?.botoes?.find(b => b.id === ticket.botaoId)
    if (!painel || !botao) return false

    await interaction.deferUpdate().catch(() => {})
    const opener = await interaction.guild.members.fetch(ticket.userId).catch(() => null)
    const container = TicketManager.buildTicketContainer(
        painel,
        botao,
        ticket.respostas,
        opener ? opener.user : `<@${ticket.userId}>`,
        interaction.channel.id,
        ticket.staffClaim,
    )
    await interaction.editReply({ components: [container], flags: MessageFlags.IsComponentsV2 })
    return true
}

module.exports = {
    name: "interactionCreate",
    run: async (interaction, client) => {
      try {
        const id = interaction.customId
        if (!id) return

        // ==================== ABRIR TICKET ====================
        if (interaction.isButton() && id.startsWith("tkopen_")) {
            const [panelId, botaoId] = id.slice("tkopen_".length).split("_")
            const painel = TicketManager.getPainel(panelId)
            const botao = painel?.botoes?.find(b => b.id === botaoId)
            if (!painel || !botao) {
                return interaction.reply({ content: `${dbe.get("13")} | Este painel de ticket não está mais disponível. Fale com um administrador.`, ephemeral: true })
            }

            if (botao.form?.ativo && botao.form.perguntas?.length) {
                const modal = new ModalBuilder().setCustomId(`tkform_${panelId}_${botaoId}`).setTitle(botao.label.slice(0, 45) || "Abrindo Ticket")
                botao.form.perguntas.slice(0, 5).forEach((p, i) => {
                    const input = new TextInputBuilder()
                        .setCustomId(`q${i}`)
                        .setLabel(p.label.slice(0, 45))
                        .setStyle(p.style === "paragraph" ? TextInputStyle.Paragraph : TextInputStyle.Short)
                        .setRequired(!!p.required)
                    if (p.placeholder) input.setPlaceholder(p.placeholder.slice(0, 100))
                    modal.addComponents(new ActionRowBuilder().addComponents(input))
                })
                return interaction.showModal(modal)
            }

            await interaction.deferReply({ ephemeral: true })
            const resultado = await TicketManager.createTicketChannel(interaction, painel, botao, {})
            if (resultado.erro === "ja_aberto") {
                const row = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel("Ir para o ticket").setURL(`https://discord.com/channels/${interaction.guild.id}/${resultado.channel.id}`),
                )
                return interaction.editReply({ content: `${dbe.get("13")} | Você já tem um ticket aberto. Feche o atual antes de abrir outro.`, components: [row] })
            }
            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel("Ir para o ticket").setURL(`https://discord.com/channels/${interaction.guild.id}/${resultado.channel.id}`),
            )
            return interaction.editReply({ content: `${dbe.get("6")} | Ticket criado com sucesso!`, components: [row] })
        }

        if (interaction.isModalSubmit() && id.startsWith("tkform_")) {
            const [panelId, botaoId] = id.slice("tkform_".length).split("_")
            const painel = TicketManager.getPainel(panelId)
            const botao = painel?.botoes?.find(b => b.id === botaoId)
            if (!painel || !botao) {
                return interaction.reply({ content: `${dbe.get("13")} | Este painel de ticket não está mais disponível. Fale com um administrador.`, ephemeral: true })
            }

            const respostas = {}
            botao.form?.perguntas?.slice(0, 5).forEach((p, i) => {
                respostas[p.label] = interaction.fields.getTextInputValue(`q${i}`) || "-"
            })

            await interaction.deferReply({ ephemeral: true })
            const resultado = await TicketManager.createTicketChannel(interaction, painel, botao, respostas)
            if (resultado.erro === "ja_aberto") {
                const row = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel("Ir para o ticket").setURL(`https://discord.com/channels/${interaction.guild.id}/${resultado.channel.id}`),
                )
                return interaction.editReply({ content: `${dbe.get("13")} | Você já tem um ticket aberto. Feche o atual antes de abrir outro.`, components: [row] })
            }
            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel("Ir para o ticket").setURL(`https://discord.com/channels/${interaction.guild.id}/${resultado.channel.id}`),
            )
            return interaction.editReply({ content: `${dbe.get("6")} | Ticket criado com sucesso!`, components: [row] })
        }

        // ==================== CLAIM ====================
        if (interaction.isButton() && id.startsWith("tkclaim_")) {
            const channelId = id.slice("tkclaim_".length)
            const ticket = TicketManager.getTicketAberto(channelId)
            if (!ticket || ticket.status !== "aberto") {
                return interaction.reply({ content: `${dbe.get("13")} | Este ticket não está mais ativo.`, ephemeral: true })
            }
            if (ticket.staffClaim) {
                return interaction.reply({ content: `${dbe.get("13")} | Este ticket já foi reivindicado por <@${ticket.staffClaim}>.`, ephemeral: true })
            }

            ticket.staffClaim = interaction.user.id
            TicketManager.dbt.set(`abertos.${channelId}`, ticket)
            const ok = await refreshTicketMessage(interaction, ticket)
            if (ok) {
                await interaction.followUp({ content: `${dbe.get("6")} | Ticket reivindicado por você!`, ephemeral: true })
            } else {
                await interaction.reply({ content: `${dbe.get("6")} | Ticket reivindicado por você!`, ephemeral: true })
            }
            return
        }

        // ==================== FECHAR ====================
        if (interaction.isButton() && id.startsWith("tkclose_")) {
            const channelId = id.slice("tkclose_".length)
            const ticket = TicketManager.getTicketAberto(channelId)
            if (!ticket || ticket.status !== "aberto") {
                return interaction.reply({ content: `${dbe.get("13")} | Este ticket já foi fechado.`, ephemeral: true })
            }

            await interaction.reply({ content: `${dbe.get("16")} | Fechando o ticket...`, ephemeral: true })
            await TicketManager.closeTicket(interaction.channel, interaction.user, interaction.guild)
            return
        }

        // ==================== ADICIONAR / REMOVER MEMBRO ====================
        if (interaction.isButton() && (id.startsWith("tkadd_") || id.startsWith("tkremove_"))) {
            const adicionar = id.startsWith("tkadd_")
            const channelId = id.slice(adicionar ? "tkadd_".length : "tkremove_".length)
            const ticket = TicketManager.getTicketAberto(channelId)
            if (!ticket || ticket.status !== "aberto") {
                return interaction.reply({ content: `${dbe.get("13")} | Este ticket já foi fechado.`, ephemeral: true })
            }

            const select = new UserSelectMenuBuilder()
                .setCustomId(`${adicionar ? "tkaddselect" : "tkremoveselect"}_${channelId}`)
                .setMaxValues(1)
                .setPlaceholder(adicionar ? "Selecione o usuário para adicionar." : "Selecione o usuário para remover.")

            return interaction.reply({ components: [new ActionRowBuilder().addComponents(select)], ephemeral: true })
        }

        if (interaction.isUserSelectMenu() && (id.startsWith("tkaddselect_") || id.startsWith("tkremoveselect_"))) {
            const adicionar = id.startsWith("tkaddselect_")
            const channelId = id.slice(adicionar ? "tkaddselect_".length : "tkremoveselect_".length)
            const ticket = TicketManager.getTicketAberto(channelId)
            const channel = interaction.guild.channels.cache.get(channelId)
            if (!ticket || !channel) {
                return interaction.update({ content: `${dbe.get("13")} | Este ticket já foi fechado.`, components: [] })
            }

            const userId = interaction.values[0]
            await interaction.deferUpdate().catch(() => {})
            try {
                if (adicionar) {
                    await channel.permissionOverwrites.edit(userId, {
                        ViewChannel: true,
                        SendMessages: true,
                        ReadMessageHistory: true,
                        AttachFiles: true,
                    })
                } else {
                    await channel.permissionOverwrites.delete(userId).catch(() => channel.permissionOverwrites.edit(userId, { ViewChannel: false }))
                }
                await interaction.editReply({ content: `${dbe.get("6")} | Usuário <@${userId}> ${adicionar ? "adicionado ao" : "removido do"} ticket!`, components: [] })
            } catch (err) {
                console.log(err)
                await interaction.editReply({ content: `${dbe.get("13")} | Ocorreu um erro ao alterar as permissões deste usuário.`, components: [] })
            }
        }
      } catch (error) {
        console.error("[tickets] Erro ao processar interação:", error)
        if (interaction.deferred && !interaction.replied) {
            interaction.editReply({ content: "<:nl_close:1577490735438233793> Ocorreu um erro ao processar essa ação." }).catch(() => {})
        } else if (!interaction.replied) {
            interaction.reply({ content: "<:nl_close:1577490735438233793> Ocorreu um erro ao processar essa ação.", ephemeral: true }).catch(() => {})
        }
      }
    },
}
