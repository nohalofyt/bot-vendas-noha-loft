const { JsonDatabase } = require("wio.db")

const dbcp = new JsonDatabase({ databasePath: "./json/cupons.json" })

function normalizarNome(valor) {
    return String(valor || "").trim().toLowerCase()
}

/** Busca um cupom global pelo nome (ignora maiúsculas/minúsculas). */
function acharCupomGlobal(nome) {
    const alvo = normalizarNome(nome)
    if (!alvo) return null

    const direto = dbcp.get(String(nome).trim())
    if (direto && direto.nome) return direto

    for (const entry of dbcp.all()) {
        const cupom = entry?.data
        if (cupom && cupom.nome && normalizarNome(cupom.nome) === alvo) return cupom
    }
    return null
}

/** Retorna a chave usada no banco para um cupom global. */
function chaveCupomGlobal(nome) {
    const alvo = normalizarNome(nome)
    if (!alvo) return null

    for (const entry of dbcp.all()) {
        const cupom = entry?.data
        if (cupom && cupom.nome && normalizarNome(cupom.nome) === alvo) return String(entry.ID)
    }

    const direto = dbcp.get(String(nome).trim())
    if (direto && direto.nome) return String(nome).trim()
    return null
}

/** Busca um cupom dentro de um produto do painel. */
function acharCupomProduto(produto, nome) {
    const alvo = normalizarNome(nome)
    const lista = Array.isArray(produto?.cupons) ? produto.cupons : []
    return lista.find(cupom => normalizarNome(cupom?.nome) === alvo) || null
}

function cupomExpirado(cupom) {
    const validade = Number(cupom?.validade || 0)
    return validade > 0 && Date.now() > validade
}

function usosDoUsuario(cupom, userId) {
    return Number(cupom?.usos?.[userId] || 0)
}

function limiteAtingido(cupom, userId) {
    const max = Number(cupom?.maxUsos || 0)
    return max > 0 && usosDoUsuario(cupom, userId) >= max
}

/** Retorna uma mensagem de erro ou null quando o cupom pode ser usado. */
function validarCupom(cupom, userId) {
    if (!cupom) return "Cupom não encontrado!"
    if (cupomExpirado(cupom)) return "Este cupom está expirado!"
    if (limiteAtingido(cupom, userId)) {
        return `Você já usou este cupom o número máximo de vezes (**${Number(cupom.maxUsos)}**).`
    }
    return null
}

function incrementarUsoNoObjeto(cupom, userId) {
    if (!cupom) return false
    const usos = { ...(cupom.usos || {}) }
    usos[userId] = Number(usos[userId] || 0) + 1
    cupom.usos = usos
    return true
}

/** Registra o uso de um cupom global (persiste em cupons.json). */
function registrarUsoGlobal(cupom, userId) {
    if (!cupom?.nome) return false
    const alvo = normalizarNome(cupom.nome)

    for (const entry of dbcp.all()) {
        const atual = entry?.data
        if (!atual || normalizarNome(atual.nome) !== alvo) continue
        incrementarUsoNoObjeto(atual, userId)
        dbcp.set(String(entry.ID), atual)
        return true
    }

    const direto = dbcp.get(String(cupom.nome))
    if (!direto) return false
    incrementarUsoNoObjeto(direto, userId)
    dbcp.set(String(cupom.nome), direto)
    return true
}

/** Converte "dias" (texto do modal) em timestamp de expiração. 0 = sem validade. */
function validadeEmDias(dias) {
    const numero = Number(String(dias || "").replace(",", ".").trim())
    if (!Number.isFinite(numero) || numero <= 0) return 0
    return Date.now() + Math.round(numero * 24 * 60 * 60 * 1000)
}

function textoValidade(cupom) {
    const validade = Number(cupom?.validade || 0)
    if (validade <= 0) return "Sem validade"
    if (Date.now() > validade) return `Expirado em <t:${Math.floor(validade / 1000)}:d>`
    return `Expira <t:${Math.floor(validade / 1000)}:d> (<t:${Math.floor(validade / 1000)}:R>)`
}

function textoLimite(cupom) {
    const max = Number(cupom?.maxUsos || 0)
    return max > 0 ? `${max}x por pessoa` : "Ilimitado"
}

module.exports = {
    normalizarNome,
    acharCupomGlobal,
    chaveCupomGlobal,
    acharCupomProduto,
    cupomExpirado,
    usosDoUsuario,
    limiteAtingido,
    validarCupom,
    incrementarUsoNoObjeto,
    registrarUsoGlobal,
    validadeEmDias,
    textoValidade,
    textoLimite,
}
