const { painelPrincipalPayload } = require("../../Functions/PainelPrincipalUI")

module.exports = {
    name: "interactionCreate",
    run: async (interaction, client) => {
        const id = interaction.customId
        if (!id) return

        if (interaction.isButton() && id === "config_painel_home") {
            return interaction.update(painelPrincipalPayload(interaction))
        }
    },
}
