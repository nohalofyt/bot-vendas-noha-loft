const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, MessageFlags } = require("discord.js")
const { JsonDatabase } = require("wio.db")
const dbe = new JsonDatabase({ databasePath: "./json/emojis.json" })
const TicketManager = require("../../Functions/TicketManager")
const UI = require("../../Functions/TicketAdminUI")

function estiloParaNumero(txt) {
    const t = (txt || "").toLowerCase().trim()
    if (!t) return 2
    if (t.includes("azul")) return 1
    if (t.includes("verde")) return 3
    if (t.includes("vermelho")) return 4
    if (t.includes("cinza")) return 2
    return null
}

function estiloTextoParaChave(txt) {
    const t = (txt || "").toLowerCase().trim()
    if (!t) return "short"
    if (t.startsWith("long") || t.startsWith("par")) return "paragraph"
    return "short"
}

function simNao(txt) {
    return (txt || "").toLowerCase().trim().startsWith("s")
}

module.exports = {
    name: "interactionCreate",
    run: async (interaction, client) => {
      try {
        const id = interaction.customId
        if (!id) return

        // ==================== HUB ====================
        if (interaction.isButton() && id === "config_ticket_criar") {
            const modal = new ModalBuilder().setCustomId("modal_config_ticket_criar").setTitle("Criando Painel de Ticket")
            const text1 = new TextInputBuilder()
                .setCustomId("text1")
                .setLabel("Nome do painel (uso interno)")
                .setPlaceholder("Ex: Suporte Geral")
                .setStyle(TextInputStyle.Short)
                .setMaxLength(45)
            modal.addComponents(new ActionRowBuilder().addComponents(text1))
            return interaction.showModal(modal)
        }
        if (interaction.isModalSubmit() && id === "modal_config_ticket_criar") {
            const nome = interaction.fields.getTextInputValue("text1")
            const panelId = TicketManager.gerarId()
            TicketManager.salvarPainel(panelId, {
                id: panelId,
                nome,
                criadoPor: interaction.user.id,
                titulo: nome,
                descricao: "Clique no botão abaixo para abrir um atendimento com a nossa equipe.",
                corBarra: null,
                banner: null,
                rodape: "",
                canalEnvio: null,
                mensagemId: null,
                botoes: [],
            })
            await interaction.update(UI.panelDetailPayload(interaction, panelId))
            return interaction.followUp({ content: `${dbe.get("6")} | Painel criado! Agora adicione ao menos 1 botão antes de publicar.`, ephemeral: true })
        }

        if (interaction.isButton() && id === "config_ticket_listar") {
            return interaction.update(UI.panelListPayload(interaction))
        }
        if (interaction.isButton() && id === "config_ticket_voltarlista") {
            return interaction.update(UI.panelListPayload(interaction))
        }
        if (interaction.isButton() && id === "config_ticket_voltar") {
            return interaction.update(UI.hubPayload(interaction))
        }
        if (interaction.isButton() && id === "config_ticket_logs") {
            return interaction.update(UI.logsPayload(interaction))
        }
        if (interaction.isButton() && id === "config_ticket_stats") {
            return interaction.update(UI.statsPayload(interaction))
        }
        if (interaction.isChannelSelectMenu() && id === "select_ticket_logs") {
            const canal = interaction.values[0]
            TicketManager.dbt.set("settings.logChannel", canal)
            await interaction.update(UI.hubPayload(interaction))
            return interaction.followUp({ content: `${dbe.get("6")} | Canal de logs definido para <#${canal}>!`, ephemeral: true })
        }

        if (interaction.isStringSelectMenu() && id === "select_config_ticket_selecionar") {
            const panelId = interaction.values[0]
            return interaction.update(UI.panelDetailPayload(interaction, panelId))
        }

        // ==================== PAINEL (detalhe) ====================
        if (interaction.isButton() && id.startsWith("config_ticket_painel_")) {
            const panelId = id.slice("config_ticket_painel_".length)
            return interaction.update(UI.panelDetailPayload(interaction, panelId))
        }

        if (interaction.isButton() && id.startsWith("config_ticket_editar_")) {
            const panelId = id.slice("config_ticket_editar_".length)
            const painel = TicketManager.getPainel(panelId)
            if (!painel) return interaction.reply({ content: `${dbe.get("13")} | Painel não encontrado!`, ephemeral: true })

            const modal = new ModalBuilder().setCustomId(`modal_config_ticket_editar_${panelId}`).setTitle("Editando Painel")
            const text1 = new TextInputBuilder().setCustomId("text1").setLabel("Título").setStyle(TextInputStyle.Short).setValue(painel.titulo || "").setMaxLength(200)
            const text2 = new TextInputBuilder().setCustomId("text2").setLabel("Descrição").setStyle(TextInputStyle.Paragraph).setValue(painel.descricao || "").setRequired(false).setMaxLength(1500)
            const text3 = new TextInputBuilder().setCustomId("text3").setLabel("Cor da barra (hexadecimal)").setStyle(TextInputStyle.Short).setValue(painel.corBarra || "").setRequired(false).setPlaceholder("#5865F2")
            const text4 = new TextInputBuilder().setCustomId("text4").setLabel("Banner (link da imagem)").setStyle(TextInputStyle.Short).setValue(painel.banner || "").setRequired(false)
            const text5 = new TextInputBuilder().setCustomId("text5").setLabel("Rodapé").setStyle(TextInputStyle.Short).setValue(painel.rodape || "").setRequired(false).setMaxLength(100)
            modal.addComponents(
                new ActionRowBuilder().addComponents(text1),
                new ActionRowBuilder().addComponents(text2),
                new ActionRowBuilder().addComponents(text3),
                new ActionRowBuilder().addComponents(text4),
                new ActionRowBuilder().addComponents(text5),
            )
            return interaction.showModal(modal)
        }
        if (interaction.isModalSubmit() && id.startsWith("modal_config_ticket_editar_")) {
            const panelId = id.slice("modal_config_ticket_editar_".length)
            const painel = TicketManager.getPainel(panelId)
            if (!painel) return interaction.reply({ content: `${dbe.get("13")} | Painel não encontrado!`, ephemeral: true })

            const titulo = interaction.fields.getTextInputValue("text1")
            const descricao = interaction.fields.getTextInputValue("text2")
            const cor = interaction.fields.getTextInputValue("text3")
            const banner = interaction.fields.getTextInputValue("text4")
            const rodape = interaction.fields.getTextInputValue("text5")

            if (cor && !/^#?[0-9A-Fa-f]{6}$/.test(cor)) {
                return interaction.reply({ content: `${dbe.get("13")} | Cor inválida! Use um hexadecimal, ex: \`#5865F2\`.`, ephemeral: true })
            }
            if (banner && !/^https?:\/\//i.test(banner)) {
                return interaction.reply({ content: `${dbe.get("13")} | O banner precisa ser um link válido (http/https)!`, ephemeral: true })
            }

            painel.titulo = titulo
            painel.descricao = descricao
            painel.corBarra = cor ? (cor.startsWith("#") ? cor : `#${cor}`) : null
            painel.banner = banner || null
            painel.rodape = rodape
            TicketManager.salvarPainel(panelId, painel)

            await interaction.update(UI.panelDetailPayload(interaction, panelId))
            return interaction.followUp({ content: `${dbe.get("6")} | Painel atualizado com sucesso!`, ephemeral: true })
        }

        if (interaction.isButton() && id.startsWith("config_ticket_publicar_")) {
            const panelId = id.slice("config_ticket_publicar_".length)
            return interaction.update(UI.publicarPayload(interaction, panelId))
        }
        if (interaction.isChannelSelectMenu() && id.startsWith("select_ticket_publicar_")) {
            const panelId = id.slice("select_ticket_publicar_".length)
            const painel = TicketManager.getPainel(panelId)
            if (!painel) return interaction.reply({ content: `${dbe.get("13")} | Painel não encontrado!`, ephemeral: true })
            if (!painel.botoes || !painel.botoes.length) {
                return interaction.reply({ content: `${dbe.get("13")} | Adicione pelo menos 1 botão antes de publicar o painel!`, ephemeral: true })
            }

            const channel = interaction.guild.channels.cache.get(interaction.values[0])
            if (!channel) return interaction.reply({ content: `${dbe.get("13")} | Canal inválido!`, ephemeral: true })

            const container = TicketManager.buildPainelContainer(painel)

            await interaction.deferUpdate().catch(() => {})
            try {
                let mensagemAntiga = null
                if (painel.canalEnvio && painel.mensagemId) {
                    const canalAntigo = interaction.guild.channels.cache.get(painel.canalEnvio)
                    if (canalAntigo) mensagemAntiga = await canalAntigo.messages.fetch(painel.mensagemId).catch(() => null)
                }

                if (mensagemAntiga && painel.canalEnvio === channel.id) {
                    await mensagemAntiga.edit({ components: [container], flags: MessageFlags.IsComponentsV2 })
                    await interaction.editReply(UI.panelDetailPayload(interaction, panelId))
                    return interaction.followUp({ content: `${dbe.get("6")} | Painel atualizado em <#${painel.canalEnvio}>!`, ephemeral: true })
                }

                const msg = await channel.send({ components: [container], flags: MessageFlags.IsComponentsV2 })
                painel.canalEnvio = channel.id
                painel.mensagemId = msg.id
                TicketManager.salvarPainel(panelId, painel)

                await interaction.editReply(UI.panelDetailPayload(interaction, panelId))
                return interaction.followUp({ content: `${dbe.get("6")} | Painel publicado em ${channel}!`, ephemeral: true })
            } catch (err) {
                console.log(err)
                return interaction.followUp({ content: `${dbe.get("13")} | Ocorreu um erro ao publicar. Verifique as permissões do bot no canal selecionado.`, ephemeral: true })
            }
        }

        if (interaction.isButton() && id.startsWith("config_ticket_deletar_")) {
            const panelId = id.slice("config_ticket_deletar_".length)
            const painel = TicketManager.getPainel(panelId)
            if (!painel) return interaction.reply({ content: `${dbe.get("13")} | Painel não encontrado!`, ephemeral: true })

            const modal = new ModalBuilder().setCustomId(`modal_config_ticket_deletar_${panelId}`).setTitle("Deletando Painel")
            const text1 = new TextInputBuilder().setCustomId("text1").setLabel("Escreva SIM para confirmar").setStyle(TextInputStyle.Short)
            modal.addComponents(new ActionRowBuilder().addComponents(text1))
            return interaction.showModal(modal)
        }
        if (interaction.isModalSubmit() && id.startsWith("modal_config_ticket_deletar_")) {
            const panelId = id.slice("modal_config_ticket_deletar_".length)
            const texto = interaction.fields.getTextInputValue("text1")
            if (texto.toLowerCase() !== "sim") {
                return interaction.reply({ content: `${dbe.get("13")} | Você não escreveu **SIM** corretamente, painel não foi deletado.`, ephemeral: true })
            }
            TicketManager.dbt.delete(`painels.${panelId}`)
            await interaction.update(UI.panelListPayload(interaction))
            return interaction.followUp({ content: `${dbe.get("6")} | Painel deletado com sucesso!`, ephemeral: true })
        }

        // ==================== BOTÕES DO PAINEL ====================
        if (interaction.isButton() && id.startsWith("config_ticket_botoes_")) {
            const panelId = id.slice("config_ticket_botoes_".length)
            return interaction.update(UI.buttonListPayload(interaction, panelId))
        }
        if (interaction.isStringSelectMenu() && id.startsWith("select_config_ticket_botao_")) {
            const panelId = id.slice("select_config_ticket_botao_".length)
            const botaoId = interaction.values[0]
            return interaction.update(UI.buttonDetailPayload(interaction, panelId, botaoId))
        }

        if (interaction.isButton() && id.startsWith("config_ticket_botao_add_")) {
            const panelId = id.slice("config_ticket_botao_add_".length)
            const painel = TicketManager.getPainel(panelId)
            if (!painel) return interaction.reply({ content: `${dbe.get("13")} | Painel não encontrado!`, ephemeral: true })
            if ((painel.botoes || []).length >= 5) return interaction.reply({ content: `${dbe.get("13")} | Este painel já atingiu o limite de 5 botões!`, ephemeral: true })

            const modal = new ModalBuilder().setCustomId(`modal_config_ticket_botao_add_${panelId}`).setTitle("Adicionando Botão")
            modal.addComponents(
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("text1").setLabel("Texto do Botão").setStyle(TextInputStyle.Short).setPlaceholder("Ex: Suporte").setMaxLength(80)),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("text2").setLabel("Emoji (opcional)").setStyle(TextInputStyle.Short).setRequired(false).setPlaceholder("🎫 ou <:nome:id> (não pode ser animado)")),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("text3").setLabel("Cor").setStyle(TextInputStyle.Short).setPlaceholder("Azul, Verde, Cinza ou Vermelho").setRequired(false)),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("text4").setLabel("Nome do canal criado").setStyle(TextInputStyle.Short).setRequired(false).setPlaceholder("ticket-{user}")),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("text5").setLabel("Mensagem de abertura").setStyle(TextInputStyle.Paragraph).setRequired(false).setPlaceholder("Use {user} para mencionar quem abriu o ticket.")),
            )
            return interaction.showModal(modal)
        }
        if (interaction.isModalSubmit() && id.startsWith("modal_config_ticket_botao_add_")) {
            const panelId = id.slice("modal_config_ticket_botao_add_".length)
            const painel = TicketManager.getPainel(panelId)
            if (!painel) return interaction.reply({ content: `${dbe.get("13")} | Painel não encontrado!`, ephemeral: true })
            if ((painel.botoes || []).length >= 5) return interaction.reply({ content: `${dbe.get("13")} | Este painel já atingiu o limite de 5 botões!`, ephemeral: true })

            const label = interaction.fields.getTextInputValue("text1")
            const emojiTxt = interaction.fields.getTextInputValue("text2")
            const estiloTxt = interaction.fields.getTextInputValue("text3")
            const nomeCanal = interaction.fields.getTextInputValue("text4")
            const mensagemAbertura = interaction.fields.getTextInputValue("text5")

            const emoji = TicketManager.validarEmoji(emojiTxt)
            if (!emoji.ok) {
                return interaction.reply({ content: `${dbe.get("13")} | ${emoji.reason === "animado" ? "O emoji não pode ser animado, use um emoji estático." : "Emoji inválido."}`, ephemeral: true })
            }
            const style = estiloParaNumero(estiloTxt)
            if (style === null) return interaction.reply({ content: `${dbe.get("13")} | Cor inválida! Use: Azul, Verde, Cinza ou Vermelho.`, ephemeral: true })

            const botaoId = TicketManager.gerarId()
            const botoes = painel.botoes || []
            botoes.push({
                id: botaoId,
                label,
                emoji: emoji.value,
                style,
                categoria: null,
                cargosStaff: [],
                nomeCanal: nomeCanal || "ticket-{user}",
                mensagemAbertura: mensagemAbertura || "",
                limitePorUsuario: 1,
                form: { ativo: false, perguntas: [] },
            })
            painel.botoes = botoes
            TicketManager.salvarPainel(panelId, painel)

            await interaction.update(UI.buttonDetailPayload(interaction, panelId, botaoId))
            return interaction.followUp({ content: `${dbe.get("6")} | Botão adicionado! Configure a categoria e os cargos de staff para liberar a publicação.`, ephemeral: true })
        }

        if (interaction.isButton() && id.startsWith("config_ticket_botao_editar_")) {
            const [panelId, botaoId] = id.slice("config_ticket_botao_editar_".length).split("_")
            const painel = TicketManager.getPainel(panelId)
            const botao = painel?.botoes?.find(b => b.id === botaoId)
            if (!painel || !botao) return interaction.reply({ content: `${dbe.get("13")} | Botão não encontrado!`, ephemeral: true })

            const modal = new ModalBuilder().setCustomId(`modal_config_ticket_botao_editar_${panelId}_${botaoId}`).setTitle("Editando Botão")
            modal.addComponents(
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("text1").setLabel("Texto do Botão").setStyle(TextInputStyle.Short).setValue(botao.label || "").setMaxLength(80)),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("text2").setLabel("Emoji (opcional)").setStyle(TextInputStyle.Short).setRequired(false).setValue(botao.emoji || "")),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("text3").setLabel("Cor").setStyle(TextInputStyle.Short).setRequired(false).setValue(UI.ESTILOS[botao.style] || "")),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("text4").setLabel("Nome do canal criado").setStyle(TextInputStyle.Short).setRequired(false).setValue(botao.nomeCanal || "")),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("text5").setLabel("Mensagem de abertura").setStyle(TextInputStyle.Paragraph).setRequired(false).setValue(botao.mensagemAbertura || "")),
            )
            return interaction.showModal(modal)
        }
        if (interaction.isModalSubmit() && id.startsWith("modal_config_ticket_botao_editar_")) {
            const [panelId, botaoId] = id.slice("modal_config_ticket_botao_editar_".length).split("_")
            const painel = TicketManager.getPainel(panelId)
            const botao = painel?.botoes?.find(b => b.id === botaoId)
            if (!painel || !botao) return interaction.reply({ content: `${dbe.get("13")} | Botão não encontrado!`, ephemeral: true })

            const label = interaction.fields.getTextInputValue("text1")
            const emojiTxt = interaction.fields.getTextInputValue("text2")
            const estiloTxt = interaction.fields.getTextInputValue("text3")
            const nomeCanal = interaction.fields.getTextInputValue("text4")
            const mensagemAbertura = interaction.fields.getTextInputValue("text5")

            const emoji = TicketManager.validarEmoji(emojiTxt)
            if (!emoji.ok) {
                return interaction.reply({ content: `${dbe.get("13")} | ${emoji.reason === "animado" ? "O emoji não pode ser animado, use um emoji estático." : "Emoji inválido."}`, ephemeral: true })
            }
            const style = estiloParaNumero(estiloTxt)
            if (style === null) return interaction.reply({ content: `${dbe.get("13")} | Cor inválida! Use: Azul, Verde, Cinza ou Vermelho.`, ephemeral: true })

            botao.label = label
            botao.emoji = emoji.value
            botao.style = style
            botao.nomeCanal = nomeCanal || "ticket-{user}"
            botao.mensagemAbertura = mensagemAbertura || ""
            TicketManager.salvarPainel(panelId, painel)

            await interaction.update(UI.buttonDetailPayload(interaction, panelId, botaoId))
            return interaction.followUp({ content: `${dbe.get("6")} | Botão atualizado com sucesso!`, ephemeral: true })
        }

        if (interaction.isButton() && id.startsWith("config_ticket_botao_categoria_")) {
            const [panelId, botaoId] = id.slice("config_ticket_botao_categoria_".length).split("_")
            return interaction.update(UI.categoriaPayload(interaction, panelId, botaoId))
        }
        if (interaction.isChannelSelectMenu() && id.startsWith("select_ticket_categoria_")) {
            const [panelId, botaoId] = id.slice("select_ticket_categoria_".length).split("_")
            const painel = TicketManager.getPainel(panelId)
            const botao = painel?.botoes?.find(b => b.id === botaoId)
            if (!painel || !botao) return interaction.reply({ content: `${dbe.get("13")} | Botão não encontrado!`, ephemeral: true })

            botao.categoria = interaction.values[0]
            TicketManager.salvarPainel(panelId, painel)

            await interaction.update(UI.buttonDetailPayload(interaction, panelId, botaoId))
            return interaction.followUp({ content: `${dbe.get("6")} | Categoria definida com sucesso!`, ephemeral: true })
        }

        if (interaction.isButton() && id.startsWith("config_ticket_botao_cargos_")) {
            const [panelId, botaoId] = id.slice("config_ticket_botao_cargos_".length).split("_")
            return interaction.update(UI.cargosPayload(interaction, panelId, botaoId))
        }
        if (interaction.isRoleSelectMenu() && id.startsWith("select_ticket_cargos_")) {
            const [panelId, botaoId] = id.slice("select_ticket_cargos_".length).split("_")
            const painel = TicketManager.getPainel(panelId)
            const botao = painel?.botoes?.find(b => b.id === botaoId)
            if (!painel || !botao) return interaction.reply({ content: `${dbe.get("13")} | Botão não encontrado!`, ephemeral: true })

            botao.cargosStaff = interaction.values
            TicketManager.salvarPainel(panelId, painel)

            await interaction.update(UI.buttonDetailPayload(interaction, panelId, botaoId))
            return interaction.followUp({ content: `${dbe.get("6")} | Cargos de staff atualizados!`, ephemeral: true })
        }

        if (interaction.isButton() && id.startsWith("config_ticket_botao_remover_")) {
            const [panelId, botaoId] = id.slice("config_ticket_botao_remover_".length).split("_")
            const painel = TicketManager.getPainel(panelId)
            if (!painel) return interaction.reply({ content: `${dbe.get("13")} | Painel não encontrado!`, ephemeral: true })

            painel.botoes = (painel.botoes || []).filter(b => b.id !== botaoId)
            TicketManager.salvarPainel(panelId, painel)

            await interaction.update(UI.buttonListPayload(interaction, panelId))
            return interaction.followUp({ content: `${dbe.get("6")} | Botão removido!`, ephemeral: true })
        }

        if (interaction.isButton() && id.startsWith("config_ticket_botao_form_")) {
            const [panelId, botaoId] = id.slice("config_ticket_botao_form_".length).split("_")
            return interaction.update(UI.formPayload(interaction, panelId, botaoId))
        }
        // Voltar da tela de detalhe de botão (sem sufixo de ação)
        if (interaction.isButton() && /^config_ticket_botao_[^_]+_[^_]+$/.test(id) && !id.includes("_add_")) {
            const [panelId, botaoId] = id.slice("config_ticket_botao_".length).split("_")
            return interaction.update(UI.buttonDetailPayload(interaction, panelId, botaoId))
        }

        // ==================== FORMULÁRIO ====================
        if (interaction.isButton() && id.startsWith("config_ticket_form_toggle_")) {
            const [panelId, botaoId] = id.slice("config_ticket_form_toggle_".length).split("_")
            const painel = TicketManager.getPainel(panelId)
            const botao = painel?.botoes?.find(b => b.id === botaoId)
            if (!painel || !botao) return interaction.reply({ content: `${dbe.get("13")} | Botão não encontrado!`, ephemeral: true })

            botao.form = botao.form || { ativo: false, perguntas: [] }
            if (!botao.form.ativo && (!botao.form.perguntas || !botao.form.perguntas.length)) {
                return interaction.reply({ content: `${dbe.get("13")} | Adicione pelo menos 1 pergunta antes de ativar o formulário!`, ephemeral: true })
            }
            botao.form.ativo = !botao.form.ativo
            TicketManager.salvarPainel(panelId, painel)

            return interaction.update(UI.formPayload(interaction, panelId, botaoId))
        }

        if (interaction.isButton() && id.startsWith("config_ticket_form_add_")) {
            const [panelId, botaoId] = id.slice("config_ticket_form_add_".length).split("_")
            const painel = TicketManager.getPainel(panelId)
            const botao = painel?.botoes?.find(b => b.id === botaoId)
            if (!painel || !botao) return interaction.reply({ content: `${dbe.get("13")} | Botão não encontrado!`, ephemeral: true })
            if ((botao.form?.perguntas || []).length >= 5) return interaction.reply({ content: `${dbe.get("13")} | Limite de 5 perguntas atingido!`, ephemeral: true })

            const modal = new ModalBuilder().setCustomId(`modal_config_ticket_form_add_${panelId}_${botaoId}`).setTitle("Adicionando Pergunta")
            modal.addComponents(
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("text1").setLabel("Pergunta").setStyle(TextInputStyle.Short).setPlaceholder("Ex: Qual seu Gmail no site?").setMaxLength(45)),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("text2").setLabel("Placeholder (texto de exemplo)").setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(100)),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("text3").setLabel("Tipo de resposta").setStyle(TextInputStyle.Short).setPlaceholder("Curto ou Longo").setRequired(false)),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("text4").setLabel("Obrigatória?").setStyle(TextInputStyle.Short).setPlaceholder("Sim ou Não").setRequired(false)),
            )
            return interaction.showModal(modal)
        }
        if (interaction.isModalSubmit() && id.startsWith("modal_config_ticket_form_add_")) {
            const [panelId, botaoId] = id.slice("modal_config_ticket_form_add_".length).split("_")
            const painel = TicketManager.getPainel(panelId)
            const botao = painel?.botoes?.find(b => b.id === botaoId)
            if (!painel || !botao) return interaction.reply({ content: `${dbe.get("13")} | Botão não encontrado!`, ephemeral: true })
            if ((botao.form?.perguntas || []).length >= 5) return interaction.reply({ content: `${dbe.get("13")} | Limite de 5 perguntas atingido!`, ephemeral: true })

            const label = interaction.fields.getTextInputValue("text1")
            const placeholder = interaction.fields.getTextInputValue("text2")
            const estilo = interaction.fields.getTextInputValue("text3")
            const obrigatoria = interaction.fields.getTextInputValue("text4")

            botao.form = botao.form || { ativo: false, perguntas: [] }
            botao.form.perguntas = botao.form.perguntas || []
            botao.form.perguntas.push({
                label,
                placeholder: placeholder || "",
                style: estiloTextoParaChave(estilo),
                required: obrigatoria ? simNao(obrigatoria) : true,
            })
            TicketManager.salvarPainel(panelId, painel)

            await interaction.update(UI.formPayload(interaction, panelId, botaoId))
            return interaction.followUp({ content: `${dbe.get("6")} | Pergunta adicionada!`, ephemeral: true })
        }

        if (interaction.isStringSelectMenu() && id.startsWith("select_ticket_form_pergunta_")) {
            const [panelId, botaoId] = id.slice("select_ticket_form_pergunta_".length).split("_")
            const idx = Number(interaction.values[0])
            return interaction.update(UI.perguntaDetailPayload(interaction, panelId, botaoId, idx))
        }

        if (interaction.isButton() && id.startsWith("config_ticket_form_editar_")) {
            const [panelId, botaoId, idxTxt] = id.slice("config_ticket_form_editar_".length).split("_")
            const idx = Number(idxTxt)
            const painel = TicketManager.getPainel(panelId)
            const botao = painel?.botoes?.find(b => b.id === botaoId)
            const pergunta = botao?.form?.perguntas?.[idx]
            if (!painel || !botao || !pergunta) return interaction.reply({ content: `${dbe.get("13")} | Pergunta não encontrada!`, ephemeral: true })

            const modal = new ModalBuilder().setCustomId(`modal_config_ticket_form_editar_${panelId}_${botaoId}_${idx}`).setTitle("Editando Pergunta")
            modal.addComponents(
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("text1").setLabel("Pergunta").setStyle(TextInputStyle.Short).setValue(pergunta.label || "").setMaxLength(45)),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("text2").setLabel("Placeholder (texto de exemplo)").setStyle(TextInputStyle.Short).setRequired(false).setValue(pergunta.placeholder || "").setMaxLength(100)),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("text3").setLabel("Tipo de resposta").setStyle(TextInputStyle.Short).setRequired(false).setValue(pergunta.style === "paragraph" ? "Longo" : "Curto")),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("text4").setLabel("Obrigatória?").setStyle(TextInputStyle.Short).setRequired(false).setValue(pergunta.required ? "Sim" : "Não")),
            )
            return interaction.showModal(modal)
        }
        if (interaction.isModalSubmit() && id.startsWith("modal_config_ticket_form_editar_")) {
            const [panelId, botaoId, idxTxt] = id.slice("modal_config_ticket_form_editar_".length).split("_")
            const idx = Number(idxTxt)
            const painel = TicketManager.getPainel(panelId)
            const botao = painel?.botoes?.find(b => b.id === botaoId)
            const pergunta = botao?.form?.perguntas?.[idx]
            if (!painel || !botao || !pergunta) return interaction.reply({ content: `${dbe.get("13")} | Pergunta não encontrada!`, ephemeral: true })

            const label = interaction.fields.getTextInputValue("text1")
            const placeholder = interaction.fields.getTextInputValue("text2")
            const estilo = interaction.fields.getTextInputValue("text3")
            const obrigatoria = interaction.fields.getTextInputValue("text4")

            botao.form.perguntas[idx] = {
                label,
                placeholder: placeholder || "",
                style: estiloTextoParaChave(estilo),
                required: obrigatoria ? simNao(obrigatoria) : true,
            }
            TicketManager.salvarPainel(panelId, painel)

            await interaction.update(UI.perguntaDetailPayload(interaction, panelId, botaoId, idx))
            return interaction.followUp({ content: `${dbe.get("6")} | Pergunta atualizada!`, ephemeral: true })
        }

        if (interaction.isButton() && id.startsWith("config_ticket_form_remover_")) {
            const [panelId, botaoId, idxTxt] = id.slice("config_ticket_form_remover_".length).split("_")
            const idx = Number(idxTxt)
            const painel = TicketManager.getPainel(panelId)
            const botao = painel?.botoes?.find(b => b.id === botaoId)
            if (!painel || !botao || !botao.form?.perguntas?.[idx]) return interaction.reply({ content: `${dbe.get("13")} | Pergunta não encontrada!`, ephemeral: true })

            botao.form.perguntas.splice(idx, 1)
            if (!botao.form.perguntas.length) botao.form.ativo = false
            TicketManager.salvarPainel(panelId, painel)

            await interaction.update(UI.formPayload(interaction, panelId, botaoId))
            return interaction.followUp({ content: `${dbe.get("6")} | Pergunta removida!`, ephemeral: true })
        }
      } catch (error) {
        console.error("[painel ticket] Erro ao processar interação:", error)
        if (interaction.deferred && !interaction.replied) {
            interaction.editReply({ content: "<:nl_close:1577490735438233793> Ocorreu um erro ao processar essa ação." }).catch(() => {})
        } else if (!interaction.replied) {
            interaction.reply({ content: "<:nl_close:1577490735438233793> Ocorreu um erro ao processar essa ação.", ephemeral: true }).catch(() => {})
        }
      }
    },
}
