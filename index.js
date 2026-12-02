const Discord = require("discord.js")
const config = require("./config.json")
const { responder, tratarErro } = require("./Functions/InteractionSafety")

const client = new Discord.Client({
    intents: [
        Discord.GatewayIntentBits.Guilds,
        Discord.GatewayIntentBits.GuildMessages,
        Discord.GatewayIntentBits.MessageContent,
        Discord.GatewayIntentBits.GuildMembers,
        Discord.GatewayIntentBits.GuildModeration,
        Discord.GatewayIntentBits.GuildVoiceStates,
    ],
    makeCache: Discord.Options.cacheWithLimits({
        ...Discord.Options.DefaultMakeCacheSettings,
        MessageManager: 25,
        ReactionManager: 0,
        ReactionUserManager: 0,
        PresenceManager: 0,
        GuildStickerManager: 0,
        GuildScheduledEventManager: 0,
        StageInstanceManager: 0,
        GuildInviteManager: 0,
        GuildBanManager: 0,
        AutoModerationRuleManager: 0,
    }),
    sweepers: {
        ...Discord.Options.DefaultSweeperSettings,
        messages: {
            interval: 300,
            lifetime: 600,
        },
    },
})

client.setMaxListeners(30)
client.slashCommands = new Discord.Collection()

client.on("interactionCreate", async interaction => {
    if (interaction.type !== Discord.InteractionType.ApplicationCommand) return

    const command = client.slashCommands.get(interaction.commandName)
    if (!command) {
        return responder(interaction, {
            content: "<:nl_warning:1577490783886639104> | Esse comando não está disponível nesta versão do bot.",
        })
    }

    if (interaction.guild) {
        const cachedMember = interaction.guild.members.cache.get(interaction.user.id)
        if (cachedMember) interaction.member = cachedMember
    }

    try {
        await command.run(client, interaction)
    } catch (error) {
        await tratarErro(interaction, `comando:${interaction.commandName}`, error)
    }
})

client.on("interactionCreate", async interaction => {
    if (!interaction.isAutocomplete()) return

    const command = client.slashCommands.get(interaction.commandName)
    if (typeof command?.autocomplete !== "function") {
        return interaction.respond([]).catch(() => {})
    }

    try {
        await command.autocomplete(interaction)
    } catch (error) {
        console.warn(`[Autocomplete:${interaction.commandName}] ${error.message}`)
        await interaction.respond([]).catch(() => {})
    }
})

client.on("guildCreate", async guild => {
    console.log(`🤝 Bot adicionado ao servidor: ${guild.name} (${guild.id}).`)
    await guild.commands.set([...client.slashCommands.values()]).catch(error => {
        console.warn(`[GuildCreate] Falha ao registrar comandos em ${guild.name}: ${error.message}`)
    })
})

client.on("error", error => {
    console.error("[Discord] Cliente reportou um erro:", error)
})

require("./handler/slash").run(client)
require("./handler/events").run(client)

client.login(config.token).catch(error => {
    console.error("[Boot] Não foi possível conectar o bot ao Discord:", error)
    process.exitCode = 1
})

process.on("multipleResolutions", (type, reason) => {
    console.warn("[Process] Promise resolveu mais de uma vez:", type, reason)
})

process.on("unhandledRejection", reason => {
    console.error("[Process] Promise rejeitada sem tratamento:", reason)
})

process.on("uncaughtException", error => {
    console.error("[Process] Exceção não capturada:", error)
})

module.exports = client
