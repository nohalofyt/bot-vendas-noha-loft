const { ApplicationCommandType } = require("discord.js")
const { JsonDatabase } = require("wio.db")
const dbp = new JsonDatabase({ databasePath: "./json/perms.json"})
const dbe = new JsonDatabase({ databasePath: "./json/emojis.json"})
const { painelPrincipalPayload } = require("../../Functions/PainelPrincipalUI")

module.exports = {
    name: "painel", // Coloque o nome do comando
    description: "🤖 | Abra o painel de controle do seu bot.", // Coloque a descrição do comando
    type: ApplicationCommandType.ChatInput,

    run: async (client, interaction) => {
        if (interaction.user.id !== dbp.get(`${interaction.user.id}`)) {
            interaction.reply({ ephemeral:true, content: `${dbe.get(`13`)} | Você não tem permissão para usar este comando!`})
            return;
        }

        interaction.reply({ ...painelPrincipalPayload(interaction), ephemeral: true })
    }
}
