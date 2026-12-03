const { JsonDatabase } = require("wio.db")
const { PREFIXO_BOTAO, dbSorteios, montarPayload } = require("../../Functions/Sorteios")

const dbe = new JsonDatabase({ databasePath: "./json/emojis.json" })

module.exports = {
    name: "interactionCreate",
    run: async (interaction, client) => {
        if (!interaction.isButton()) return
        if (!interaction.customId.startsWith(PREFIXO_BOTAO)) return

        const id = interaction.customId.slice(PREFIXO_BOTAO.length)
        const sorteio = dbSorteios.get(id)

        if (!sorteio || sorteio.finalizado) {
            return interaction.reply({ content: "Este sorteio já foi finalizado!", ephemeral: true })
        }

        if (sorteio.cargo && !interaction.member?.roles?.cache?.has(sorteio.cargo)) {
            return interaction.reply({ content: `Você precisa do cargo <@&${sorteio.cargo}> para participar deste sorteio!`, ephemeral: true })
        }

        sorteio.participantes = Array.isArray(sorteio.participantes) ? sorteio.participantes : []

        if (sorteio.participantes.includes(interaction.user.id)) {
            return interaction.reply({ content: "Você já está participando deste sorteio!", ephemeral: true })
        }

        sorteio.participantes.push(interaction.user.id)
        dbSorteios.set(id, sorteio)

        await interaction.update(montarPayload(sorteio, interaction.guild))
        await interaction.followUp({ content: `${dbe.get("6") || ""} | Você entrou no sorteio! Boa sorte.`.trim(), ephemeral: true }).catch(() => {})
    }
}
