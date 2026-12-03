const { EmbedBuilder } = require("discord.js")
const { JsonDatabase } = require("wio.db")

const db = new JsonDatabase({ databasePath: "./json/produtos.json" })
const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" })
const dbcr = new JsonDatabase({ databasePath: "./json/restock.json" })
const dbep = new JsonDatabase({ databasePath: "./json/emojisGlob.json" })

function limiteConfigurado() {
    const bruto = dbc.get("restock.limite")
    if (bruto === undefined || bruto === null || bruto === "") return 3
    const valor = Number(bruto)
    return Number.isFinite(valor) && valor >= 0 ? Math.floor(valor) : 3
}

function sistemaLigado() {
    return dbc.get("restock.sistema") === "ON" && !!dbc.get("restock.canal")
}

/**
 * Avisa no canal configurado quando o estoque de um produto fica baixo.
 * Reavisa somente quando a quantidade muda (ex: caiu de 3 para 1), evitando spam.
 */
async function verificarEstoqueBaixo(client) {
    if (!sistemaLigado()) return { enviados: 0 }

    const limite = limiteConfigurado()
    const canalId = dbc.get("restock.canal")
    const avisados = dbcr.get("avisados") || {}
    let enviados = 0
    let mudou = false

    for (const guild of client.guilds.cache.values()) {
        const canal = guild.channels.cache.get(canalId)
        if (!canal) continue

        for (const entry of db.all()) {
            const painel = entry?.data
            if (!painel || !Array.isArray(painel.produtos)) continue

            const avisosPainel = avisados[painel.id || entry.ID] || {}

            for (const produto of painel.produtos) {
                if (!produto || produto.infinito) continue
                if (painel.produtos.some(p => p && p.variacaoDe === produto.nome)) continue

                const nome = String(produto.nome || "")
                if (!nome) continue

                const qtd = Array.isArray(produto.estoque) ? produto.estoque.length : 0

                if (qtd <= limite) {
                    if (avisosPainel[nome] === qtd) continue

                    const esgotado = qtd <= 0
                    const embed = new EmbedBuilder()
                        .setAuthor({
                            name: esgotado ? "Produto esgotado!" : "Estoque baixo!",
                            iconURL: guild.iconURL({ dynamic: true }) || undefined
                        })
                        .setColor(esgotado ? "Red" : "Orange")
                        .setDescription(
                            esgotado
                                ? `${dbep.get("13") || ""} O produto **${nome}** está **sem estoque**!`
                                : `${dbep.get("13") || ""} O produto **${nome}** está com apenas **${qtd}** item(ns) no estoque.`
                        )
                        .addFields(
                            { name: "Produto:", value: `\`${nome}\``, inline: true },
                            { name: "Estoque:", value: esgotado ? "`0`" : `\`${qtd}\``, inline: true },
                            { name: "Limite de aviso:", value: `\`${limite}\``, inline: true }
                        )
                        .setTimestamp()

                    if (painel.idchannel && painel.idmsg) {
                        embed.addFields({
                            name: "Painel:",
                            value: `[Ir para o painel](https://discord.com/channels/${guild.id}/${painel.idchannel}/${painel.idmsg})`,
                            inline: false
                        })
                    }

                    const ok = await canal.send({ embeds: [embed] }).then(() => true).catch(error => {
                        console.error("[restock] Falha ao enviar aviso:", error?.message || error)
                        return false
                    })

                    if (ok) {
                        enviados++
                        avisosPainel[nome] = qtd
                        mudou = true
                    }
                } else if (avisosPainel[nome] !== undefined) {
                    delete avisosPainel[nome]
                    mudou = true
                }
            }

            avisados[painel.id || entry.ID] = avisosPainel
        }
    }

    if (mudou) dbcr.set("avisados", avisados)
    return { enviados }
}

module.exports = { verificarEstoqueBaixo, sistemaLigado, limiteConfigurado }
