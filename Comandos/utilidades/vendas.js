const { EmbedBuilder, AttachmentBuilder, ApplicationCommandType, ApplicationCommandOptionType } = require("discord.js")
const { JsonDatabase } = require("wio.db")
const dbe = new JsonDatabase({ databasePath: "./json/emojis.json" })
const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" })
const dbp = new JsonDatabase({ databasePath: "./json/perms.json" })
const dbr = new JsonDatabase({ databasePath: "./json/rendimentos.json" })
const { gerarGraficoVendas, resumirSerie } = require("../../Functions/GraficoVendas")

module.exports = {
    name: "vendas",
    description: "🤖 | Veja um resumo ou gráfico das vendas do bot",
    type: ApplicationCommandType.ChatInput,
    options: [
        {
            name: "resumo",
            description: "Veja o resumo de vendas de um período",
            type: ApplicationCommandOptionType.Subcommand,
            options: [
                {
                    name: "dias",
                    description: "Quantos dias pra trás considerar (padrão: 7)",
                    type: ApplicationCommandOptionType.Integer,
                    required: false,
                    minValue: 1,
                    maxValue: 90,
                }
            ]
        },
        {
            name: "grafico",
            description: "Veja um gráfico em imagem das vendas de um período",
            type: ApplicationCommandOptionType.Subcommand,
            options: [
                {
                    name: "dias",
                    description: "Quantos dias pra trás considerar (padrão: 30)",
                    type: ApplicationCommandOptionType.Integer,
                    required: false,
                    minValue: 1,
                    maxValue: 90,
                }
            ]
        },
    ],

    run: async (client, interaction) => {
        if (interaction.user.id !== dbp.get(`${interaction.user.id}`)) {
            return interaction.reply({ content: `${dbe.get("13")} | Você não tem permissão para usar este comando!`, ephemeral: true })
        }

        const sub = interaction.options.getSubcommand()

        if (sub === "resumo") {
            const dias = interaction.options.getInteger("dias") || 7
            const resumo = resumirSerie(dbr, dias)

            const embed = new EmbedBuilder()
                .setAuthor({ name: "💸 Resumo de Vendas", iconURL: interaction.user.displayAvatarURL({ dynamic: true }) })
                .setColor(dbc.get("color") || "Default")
                .setDescription(`Resumo dos últimos **${dias}** dia(s).`)
                .addFields(
                    { name: "Total Arrecadado:", value: `R$${resumo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, inline: true },
                    { name: "Pedidos:", value: `${resumo.pedidos}`, inline: true },
                    { name: "Média por dia:", value: `R$${resumo.media.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, inline: true },
                    { name: "Melhor dia:", value: `${resumo.melhorDia} (R$${resumo.melhorValor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`, inline: true },
                    { name: "Total histórico do bot:", value: `R$${Number(dbr.get("gastostotal") || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} em ${dbr.get("pedidostotal") || 0} pedido(s)`, inline: false },
                )
                .setTimestamp()

            return interaction.reply({ embeds: [embed], ephemeral: true })
        }

        if (sub === "grafico") {
            const dias = interaction.options.getInteger("dias") || 30
            await interaction.deferReply({ ephemeral: true }).catch(() => {})
            try {
                const buffer = await gerarGraficoVendas(dbr, dias, `Vendas dos últimos ${dias} dias`)
                const resumo = resumirSerie(dbr, dias)
                const anexo = new AttachmentBuilder(buffer, { name: "grafico-vendas.png" })

                const embed = new EmbedBuilder()
                    .setAuthor({ name: "📊 Gráfico de Vendas", iconURL: interaction.user.displayAvatarURL({ dynamic: true }) })
                    .setColor(dbc.get("color") || "Default")
                    .setImage("attachment://grafico-vendas.png")
                    .addFields(
                        { name: "Total no período:", value: `R$${resumo.total.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, inline: true },
                        { name: "Pedidos no período:", value: `${resumo.pedidos}`, inline: true },
                        { name: "Média por dia:", value: `R$${resumo.media.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, inline: true },
                    )
                    .setTimestamp()

                await interaction.editReply({ embeds: [embed], files: [anexo] })
            } catch (error) {
                console.error("[vendas] Erro ao gerar gráfico:", error)
                await interaction.editReply({ content: `${dbe.get("13")} | Não consegui gerar o gráfico agora. Tente novamente em instantes.` })
            }
        }
    }
}
