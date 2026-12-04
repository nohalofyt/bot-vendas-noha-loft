const { JsonDatabase } = require("wio.db")

const dc = new JsonDatabase({ databasePath: "./json/carrinho.json" })
const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" })

const KavroPay = require("./KavroPay")
const Pagamentos = require("./Pagamentos")
const { bloquearBanco } = require("./CarrinhoAprovado")

/**
 * Reconciliação persistente: varre carrinhos "esperando2" e confirma quem já pagou.
 *
 * O polling principal (events/chekout/pagamento.js) é em memória e morre se o bot
 * reiniciar. Este loop garante que pagamento aprovado seja SEMPRE detectado e
 * entregue automaticamente, sem fechar carrinho pago por inatividade.
 *
 * @param {import("discord.js").Client} client
 */
async function reconciliarPagamentos(client) {
    if (!client) return

    let dados = {}
    try { dados = dc.toJSON() || {} } catch { dados = {} }

    const pagamentoEvent = require("../events/chekout/pagamento")

    for (const [canalId, cart] of Object.entries(dados)) {
        if (!cart || cart.status !== "esperando2") continue

        const metodo = cart.gateway || Pagamentos.getMetodo()
        const gatewayId = cart.gateway_id
        if (!gatewayId || metodo === "nubank") continue // Nubank = manual (aprovado por staff)

        // Já está aprovado em outro caminho
        if (String(cart.status).toLowerCase() === "aprovado") continue

        let interaction = null
        try {
            const canal = client.channels.cache.get(canalId) || await client.channels.fetch(canalId).catch(() => null)
            if (!canal || !canal.guild) continue
            const guild = canal.guild
            const userId = cart.user
            const member = guild.members.cache.get(userId) || await guild.members.fetch(userId).catch(() => null)
            interaction = {
                channel: canal,
                guild,
                member,
                user: member?.user || { id: userId, username: "?", displayAvatarURL: () => null },
                id: canalId,
            }
        } catch { continue }

        try {
            if (metodo === "kavropay") {
                const status = await KavroPay.consultarStatus(gatewayId).catch(() => null)
                if (!KavroPay.estaPago(status)) continue

                const cobranca = await KavroPay.consultarCobranca(gatewayId).catch(() => null)
                const banco = pagamentoEvent.bancoPorEndToEnd(cobranca?.end_to_end_id || cobranca?.endToEndId) || "Pix (KavroPay)"
                await pagamentoEvent.liberarEntrega(interaction, { ...cobranca, id: gatewayId }, banco, metodo)
            } else if (metodo === "mercadopago") {
                const { MercadoPagoConfig, Payment } = require("mercadopago")
                const mp = new MercadoPagoConfig({ accessToken: `${dbc.get("pagamentos.acess_token")}` })
                const doc = await new Payment(mp).get({ id: gatewayId }).catch(() => null)
                if (doc?.status !== "approved") continue

                const banco = doc?.point_of_interaction?.transaction_data?.bank_info?.payer?.long_name || "Banco não informado"
                if (pagamentoEvent.bancoBloqueado(banco)) {
                    await bloquearBanco(interaction, { data: doc }, banco)
                    continue
                }
                await pagamentoEvent.liberarEntrega(interaction, { data: doc }, banco, metodo)
            }
        } catch (error) {
            console.error(`[reconciliar] Erro no carrinho ${canalId}:`, error?.message || error)
        }
    }
}

module.exports = { reconciliarPagamentos }
