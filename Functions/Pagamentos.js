const { JsonDatabase } = require("wio.db")
const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" })

/**
 * Fonte única de verdade sobre qual gateway está ativo.
 * Antes o bot checava flags diferentes em arquivos diferentes
 * (saldo.json, botconfig.json), o que deixava o checkout inconsistente.
 */
const METODOS = {
    mercadopago: { nome: "Mercado Pago", emoji: "16" },
    kavropay: { nome: "KavroPay", emoji: "9" },
    nubank: { nome: "Nubank (Pix manual)", emoji: "17" },
}

function normalizar(valor) {
    return String(valor || "").toLowerCase().trim()
}

function getMetodo() {
    const salvo = normalizar(dbc.get("pagamentos.metodo"))
    if (METODOS[salvo]) return salvo

    // Migração automática das flags antigas
    if (normalizar(dbc.get("pagamentos.sistema_auto")) === "on") return "mercadopago"
    if (normalizar(dbc.get("pagamentos.sistema_kavropay")) === "on") return "kavropay"
    if (normalizar(dbc.get("pagamentos.sistema_nubank")) === "on") return "nubank"
    if (normalizar(dbc.get("pagamentos.sistema_semiauto")) === "on") return "nubank"

    // Nada configurado ainda: usa Mercado Pago se já existir token, senão Pix manual.
    if (dbc.get("pagamentos.acess_token")) return "mercadopago"

    return "nubank"
}

function setMetodo(metodo) {
    const m = normalizar(metodo)
    if (!METODOS[m]) return false

    dbc.set("pagamentos.metodo", m)
    dbc.set("pagamentos.sistema_auto", m === "mercadopago" ? "ON" : "OFF")
    dbc.set("pagamentos.sistema_kavropay", m === "kavropay" ? "ON" : "OFF")
    dbc.set("pagamentos.sistema_nubank", m === "nubank" ? "ON" : "OFF")
    dbc.set("pagamentos.sistema_semiauto", m === "nubank" ? "ON" : "OFF")

    // Gateways removidos: limpa as flags para não ficarem sujando o botconfig.
    for (const chave of ["sistema_efi", "sistema_bearpay", "sistema_promissepay"]) {
        dbc.delete(`pagamentos.${chave}`)
    }

    return true
}

function getNome(metodo = getMetodo()) {
    return METODOS[normalizar(metodo)]?.nome || "Desconhecido"
}

function sistemaLigado() {
    // Só bloqueia quando o admin desliga explicitamente. Antes o valor padrão
    // (undefined) já permitia vendas e o checkout não pode quebrar em produção.
    return normalizar(dbc.get("pagamentos.sistema")) !== "off"
}

module.exports = {
    METODOS,
    getMetodo,
    setMetodo,
    getNome,
    sistemaLigado,
}
