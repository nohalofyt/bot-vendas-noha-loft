const { JsonDatabase } = require("wio.db")
const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" })

/**
 * Fonte única de verdade sobre qual gateway está ativo.
 */
const METODOS = {
    mercadopago: { nome: "Mercado Pago", emoji: "16" },
    kavropay: { nome: "KavroPay", emoji: "9" },
    nubank: { nome: "Pix semi-manual", emoji: "17" },
    imap: { nome: "Pix automático (IMAP)", emoji: "32" },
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
    if (normalizar(dbc.get("pagamentos.sistema_imap")) === "on") return "imap"
    if (normalizar(dbc.get("pagamentos.sistema_nubank")) === "on") return "nubank"
    if (normalizar(dbc.get("pagamentos.sistema_semiauto")) === "on") return "nubank"

    // Nada configurado ainda: usa Mercado Pago se j? existir token, sen?o Pix semi-manual.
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
    dbc.set("pagamentos.sistema_imap", m === "imap" ? "ON" : "OFF")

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
    // Só bloqueia quando o admin desliga explicitamente.
    return normalizar(dbc.get("pagamentos.sistema")) !== "off"
}

function isAutomatico(metodo = getMetodo()) {
    const m = normalizar(metodo)
    return m === "mercadopago" || m === "kavropay" || m === "imap"
}

module.exports = {
    METODOS,
    getMetodo,
    setMetodo,
    getNome,
    sistemaLigado,
    isAutomatico,
}
