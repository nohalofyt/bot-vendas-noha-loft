const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder} = require("discord.js")
const { JsonDatabase } = require("wio.db")
const dbp = new JsonDatabase({ databasePath: "./json/personalizados.json"})
const dbu = new JsonDatabase({ databasePath: "./json/rankUsers.json"})
const dbe = new JsonDatabase({ databasePath: "./json/emojis.json"})
const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json"})
const Discord = require("discord.js")
const db = new JsonDatabase({ databasePath: "./json/produtos.json"})
const dbep = new JsonDatabase({ databasePath: "./json/emojisGlob.json"})
const { verificarAutoRepost } = require("../../Functions/AutoRepost")
const { verificarEstoqueBaixo } = require("../../Functions/RestockAlert")
const { verificarSorteios } = require("../../Functions/Sorteios")
const { reconciliarPagamentos } = require("../../Functions/ReconciliarPagamentos")
module.exports = {
    name: "clientReady",
    once: true,
    run: async (client) => {
        let rodando = false
        setInterval(async() => {
            if (rodando) return
            rodando = true
            try {
            // Hierarquia
            try {
            if (dbc.get(`hierarquia.sistema`) === "ON") {
                const cargosConfig = dbc.get(`hierarquia.cargos`) || [];
                if (!Array.isArray(cargosConfig) || cargosConfig.length === 0) return;
                client.guilds.cache.forEach(async (guild) => {
                    await Promise.all(dbu.all().map(async (entry) => {
                        const user = guild.members.cache.get(entry.ID); // Acesso ao usuário no servidor
            
                        if (user) {
                            let bestMatchCargo = null; // Armazena o cargo com o valor de compras mais próximo abaixo do valor gasto
                            let closestValue = -Infinity; // Armazena o valor de compras mais próximo
            
                            // Primeiro, lê todos os cargos e determina o mais próximo
                            await Promise.all(cargosConfig.map(async (cargos) => {
                                const cargo = guild.roles.cache.get(cargos.cargo);
                                if (cargo) {
                                    const valorgasto = Number(entry.data?.gastosaprovados || 0);
                                    const valorcomprasNecessario = parseFloat(cargos.valorcompras);
            
                                    // Verifica se o valor gasto aprovado é suficiente e é o mais próximo abaixo
                                    if (valorgasto >= valorcomprasNecessario && valorcomprasNecessario > closestValue) {
                                        closestValue = valorcomprasNecessario;
                                        bestMatchCargo = cargo;
                                    }
                                }
                            }));
            
                            if (bestMatchCargo) {
                                // Remove todos os cargos do usuário se o sistema de remoção estiver ativado
                                if (dbc.get('hierarquia.tirarcargo') === "ON") {
                                    await Promise.all(user.roles.cache.map(async (role) => {
                                        const isRoleDefined = cargosConfig.some(cargos => cargos.cargo === role.id);
                                        if (isRoleDefined && role.id !== bestMatchCargo.id) {
                                            await user.roles.remove(role).catch(() => {}); // Remove o cargo
                                        }
                                    }));
                                }
            
                                // Adiciona o novo cargo, se não tiver
                                if (!user.roles.cache.has(bestMatchCargo.id)) {
                                    await user.roles.add(bestMatchCargo).catch(() => {}) // Adiciona o cargo
                                }
                            }
                        }
                    }));
                });
            }
            } catch (error) {
                console.error("[hierarquia] Erro no loop de cargos:", error)
            }

            // Reconciliar pagamentos aprovados (nunca deixar carrinho pago fechado por inatividade)
            try {
                await reconciliarPagamentos(client)
            } catch (error) {
                console.error("[reconciliar] Erro no loop de reconciliação de pagamentos:", error)
            }

            // Auto Repost
            try {
                await verificarAutoRepost(client)
            } catch (error) {
                console.error("[autorepost] Erro no loop de repostagem:", error)
            }

            // Alerta de estoque baixo
            try {
                await verificarEstoqueBaixo(client)
            } catch (error) {
                console.error("[restock] Erro no loop de alerta de estoque:", error)
            }

            // Sorteios
            try {
                await verificarSorteios(client)
            } catch (error) {
                console.error("[sorteio] Erro no loop de sorteios:", error)
            }
            } catch (error) {
                console.error("[intervals] Erro no loop principal:", error)
            } finally {
                rodando = false
            }
        }, 60000);
    }
}
