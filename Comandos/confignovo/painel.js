const { ApplicationCommandType } = require("discord.js")
const { JsonDatabase } = require("wio.db")
const dbp = new JsonDatabase({ databasePath: "./json/perms.json"})
const dbe = new JsonDatabase({ databasePath: "./json/emojis.json"})
const config = new JsonDatabase({ databasePath: "./config.json"})
const { painelPrincipalPayload } = require("../../Functions/PainelPrincipalUI")

module.exports = {
    name: "painel",
    description: "Abra o painel de controle do seu bot.",
    type: ApplicationCommandType.ChatInput,

    run: async (client, interaction) => {
        const dono = config.get('dono')
        const isDono = interaction.user.id === dono
        const isPerm = !!dbp.get(`${interaction.user.id}`)
        if (!isDono && !isPerm) {
            return interaction.reply({ ephemeral: true, content: `${dbe.get(`13`)} | Voce nao tem permissao para usar este comando!` })
        }

        return interaction.reply({ ...painelPrincipalPayload(interaction), ephemeral: true })
    }
}
