const Discord = require("discord.js")

module.exports = {
    name: "clientReady",
    once: true,
    run: async client => {
        // Dependências devem ser instaladas pelo deploy, nunca no evento
        // ready: reconexões não podem bloquear o bot com npm install.
        try {
            client.user.setPresence({
                status: "online",
                activities: [{
                    name: "vendas • /painel",
                    type: Discord.ActivityType.Watching,
                }],
            })
        } catch (error) {
            console.warn("[Ready] Não foi possível atualizar a presença:", error.message)
        }

        console.log(
            `Bot Vendas Noha Loft online como ${client.user.tag} | `
            + `${client.guilds.cache.size} servidor(es) | `
            + `${client.users.cache.size} usuário(s) em cache.`
        )
    },
}