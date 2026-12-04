const axios = require("axios")
const { JsonDatabase } = require("wio.db")

const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" })

const BASE_URL = "https://api.kavropay.com.br/v1"

function getApiKey() {
    return String(dbc.get("pagamentos.kavropay.api_key") || "").trim()
}

function headers(extra = {}) {
    const key = getApiKey()
    if (!key) throw new Error("API Key da KavroPay não configurada.")

    return {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        ...extra,
    }
}

function mensagemErro(error) {
    const data = error?.response?.data
    if (data) {
        if (typeof data === "string") return data
        return data.message || data.error || data.detail || JSON.stringify(data)
    }
    return error?.message || "Erro desconhecido na KavroPay."
}

/**
 * Cria uma cobrança PIX.
 * @param {object} dados
 * @param {number|string} dados.valor
 * @param {string} dados.descricao
 * @param {string} [dados.externalId]
 * @param {object} [dados.cliente] { nome, documento, email, telefone }
 */
async function criarCobranca({ valor, descricao, externalId, cliente } = {}) {
    const amount = Number(valor)
    if (!Number.isFinite(amount) || amount < 0.05) {
        throw new Error("Valor inválido para cobrança (mínimo R$ 0,05).")
    }

    const corpo = {
        amount: amount.toFixed(2),
        description: String(descricao || "Cobrança").slice(0, 140),
    }

    if (externalId) corpo.externalId = String(externalId).slice(0, 64)

    if (cliente && (cliente.nome || cliente.documento || cliente.email || cliente.telefone)) {
        corpo.customer = {}
        if (cliente.nome) corpo.customer.name = String(cliente.nome).slice(0, 120)
        if (cliente.documento) corpo.customer.document = String(cliente.documento).replace(/\D/g, "")
        if (cliente.email) corpo.customer.email = String(cliente.email)
        if (cliente.telefone) corpo.customer.phone = String(cliente.telefone).replace(/\D/g, "")
    }

    try {
        const resposta = await axios.post(`${BASE_URL}/charges`, corpo, {
            headers: headers({ "Idempotency-Key": `cart_${externalId || Date.now()}_${Date.now()}` }),
            timeout: 20000,
        })
        return resposta.data
    } catch (error) {
        throw new Error(`KavroPay: ${mensagemErro(error)}`)
    }
}

async function consultarStatus(id) {
    if (!id) throw new Error("ID da cobrança KavroPay não informado.")

    // Endpoint de "Status Unificado" da KavroPay: GET /v1/status?idtransaction={id}
    // (NÃO existe GET /v1/charges/{id}/status). Aceita id da cobrança, externalId
    // ou id bancário. Retorna { id, status } leve para polling. status "paid" = pago.
    try {
        const resposta = await axios.get(`${BASE_URL}/status`, {
            params: { idtransaction: String(id) },
            headers: headers(),
            timeout: 15000,
        })
        return resposta.data
    } catch (error) {
        throw new Error(`KavroPay: ${mensagemErro(error)}`)
    }
}

async function consultarCobranca(id) {
    if (!id) throw new Error("ID da cobrança KavroPay não informado.")

    try {
        const resposta = await axios.get(`${BASE_URL}/charges/${encodeURIComponent(id)}`, {
            headers: headers(),
            timeout: 15000,
        })
        return resposta.data
    } catch (error) {
        throw new Error(`KavroPay: ${mensagemErro(error)}`)
    }
}

function statusNormalizado(dados) {
    return String(dados?.status || "").toLowerCase().trim()
}

function estaPago(dados) {
    if (!dados) return false

    // Aceita payload aninhado (data / charge / payment) além do formato leve { id, status }.
    const fontes = [dados]
    for (const chave of ["data", "charge", "payment", "transaction"]) {
        if (dados && typeof dados[chave] === "object" && dados[chave] !== null) fontes.push(dados[chave])
    }

    for (const f of fontes) {
        if (f.paid === true || f.paid_out === true) return true
        if (["paid", "confirmed", "approved", "completed", "paid_out"].includes(statusNormalizado(f))) return true
    }

    return false
}

function estaExpirado(dados) {
    return ["expired", "cancelled", "canceled", "failed", "refunded"].includes(statusNormalizado(dados))
}

function extrairPix(dados) {
    return {
        copiaECola: dados?.pix_copy_paste || dados?.pixCopyPaste || dados?.qr_code_text || "",
        txid: dados?.id || "",
        expiraEm: dados?.expires_at || null,
        bruto: dados || null,
    }
}

/**
 * A KavroPay não expõe endpoint público de estorno na documentação.
 * O reembolso precisa ser solicitado pelo painel da KavroPay.
 */
const suportaEstorno = false

module.exports = {
    BASE_URL,
    getApiKey,
    criarCobranca,
    consultarStatus,
    consultarCobranca,
    estaPago,
    estaExpirado,
    extrairPix,
    suportaEstorno,
    mensagemErro,
}
