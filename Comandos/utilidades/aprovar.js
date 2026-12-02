const Discord = require("discord.js")
const { JsonDatabase } = require("wio.db")

const dbe = new JsonDatabase({ databasePath: "./json/emojis.json" })
const dc = new JsonDatabase({ databasePath: "./json/carrinho.json" })
const dbinfopag = new JsonDatabase({ databasePath: "./json/infoPagamento.json" })
const dbp = new JsonDatabase({ databasePath: "./json/perms.json" })
const { MessageFlags } = Discord
const { enviarProduto } = require("../../Functions/CarrinhoAprovado")

module.exports = {
    name: `aprovar`,
    description: `🤖 | Aprove uma compra.`,
    type: Discord.ApplicationCommandType.ChatInput,

    run: async (client, interaction) => {
        if (interaction.user.id !== dbp.get(`${interaction.user.id}`)) {
            return interaction.reply({ flags: MessageFlags.Ephemeral, content: `${dbe.get(`13`)} | Você não tem permissão para usar este comando!` })
        }

        if (!dc.has(`${interaction.channel.id}`)) {
            return interaction.reply({ flags: MessageFlags.Ephemeral, content: `${dbe.get(`13`)} | Não existe nenhum carrinho neste canal!` })
        }

        const status = dc.get(`${interaction.channel.id}.status`)
        if (status === "aprovado") {
            return interaction.reply({ flags: MessageFlags.Ephemeral, content: `${dbe.get(`13`)} | Este carrinho já foi aprovado.` })
        }

        if (status === "cancelado" || status === "inatividade") {
            return interaction.reply({ flags: MessageFlags.Ephemeral, content: `${dbe.get(`13`)} | Este carrinho já foi fechado.` })
        }

        if (dbinfopag.get(`${interaction.channel.id}.status`) === "Aprovado") {
            return interaction.reply({ flags: MessageFlags.Ephemeral, content: `${dbe.get(`13`)} | Este pedido já consta como aprovado e entregue.` })
        }

        dc.set(`${interaction.channel.id}.status`, "aprovado")
        dc.set(`${interaction.channel.id}.forma`, "manualmente")
        dc.set(`${interaction.channel.id}.banco`, "Aprovado manualmente (staff)")

        await interaction.reply({ flags: MessageFlags.Ephemeral, content: `${dbe.get(`6`)} | Carrinho aprovado com sucesso! Entregando o produto...` })

        try {
            await enviarProduto(interaction, "manual", "Aprovado manualmente (staff)", "nubank")
        } catch (error) {
            console.error("[aprovar] Erro ao entregar o produto:", error)
            await interaction.followUp({ flags: MessageFlags.Ephemeral, content: `${dbe.get(`13`)} | O carrinho foi aprovado, mas houve um erro ao entregar. Verifique o estoque e os logs.` }).catch(() => {})
        }
    }
}
