const Discord = require("discord.js")
const { JsonDatabase } = require("wio.db")

const dbe = new JsonDatabase({ databasePath: "./json/emojis.json" })
const dbp = new JsonDatabase({ databasePath: "./json/perms.json" })
const dono = new JsonDatabase({ databasePath: "./config.json" })

const { parseDuracao, criarSorteio } = require("../../Functions/Sorteios")

module.exports = {
    name: "sorteio",
    description: "🎉 | Crie um sorteio no canal atual.",
    type: Discord.ApplicationCommandType.ChatInput,
    options: [
        {
            name: "premio",
            description: "O que será sorteado.",
            type: Discord.ApplicationCommandOptionType.String,
            required: true,
            max_length: 200,
        },
        {
            name: "duracao",
            description: "Duração do sorteio (ex: 10m, 2h, 1d).",
            type: Discord.ApplicationCommandOptionType.String,
            required: true,
        },
        {
            name: "vencedores",
            description: "Quantidade de vencedores (padrão 1).",
            type: Discord.ApplicationCommandOptionType.Integer,
            required: false,
            min_value: 1,
            max_value: 10,
        },
        {
            name: "cargo",
            description: "Cargo exigido para participar (opcional).",
            type: Discord.ApplicationCommandOptionType.Role,
            required: false,
        },
    ],
    run: async (client, interaction) => {
        const ehDono = interaction.user.id === dono.get(`dono`)
        const ehPerm = dbp.has(`${interaction.user.id}`)
        const ehAdmin = interaction.memberPermissions?.has(Discord.PermissionFlagsBits.ManageGuild)

        if (!ehDono && !ehPerm && !ehAdmin) {
            return interaction.reply({ ephemeral: true, content: `${dbe.get(`13`)} | Você não tem permissão para usar este comando!` })
        }

        const premio = String(interaction.options.getString("premio") || "").trim()
        if (!premio) {
            return interaction.reply({ ephemeral: true, content: `${dbe.get(`13`)} | Informe o prêmio do sorteio!` })
        }

        const duracaoMs = parseDuracao(interaction.options.getString("duracao"))
        if (!duracaoMs) {
            return interaction.reply({ ephemeral: true, content: `${dbe.get(`13`)} | Duração inválida! Use exemplos como \`10m\`, \`2h\` ou \`1d\` (mínimo 10 segundos).` })
        }

        const vencedores = interaction.options.getInteger("vencedores") || 1
        const cargo = interaction.options.getRole("cargo")

        await interaction.deferReply({ ephemeral: true })

        try {
            const sorteio = await criarSorteio({
                premio,
                duracaoMs,
                vencedores,
                cargo: cargo ? cargo.id : null,
                canal: interaction.channel,
                criadoPor: interaction.user.id,
                guild: interaction.guild,
            })

            return interaction.editReply({
                content: `${dbe.get(`6`)} | Sorteio criado! Ele termina <t:${Math.floor(sorteio.fim / 1000)}:R> (<t:${Math.floor(sorteio.fim / 1000)}:f>).`
            })
        } catch (error) {
            console.error("[sorteio] Erro ao criar:", error)
            return interaction.editReply({ content: `${dbe.get(`13`)} | Não consegui criar o sorteio aqui. Verifique se eu posso enviar mensagens neste canal.` })
        }
    }
}
