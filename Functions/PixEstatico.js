/**
 * Gera um BR Code (Pix Copia e Cola) estático no padrão EMV do Banco Central.
 * Usado pelo método "Nubank", em que a chave Pix pertence ao vendedor e a
 * confirmação do pagamento é feita manualmente pela staff.
 */

function limparTexto(texto, tamanho) {
    return String(texto || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9 ]/g, "")
        .trim()
        .toUpperCase()
        .slice(0, tamanho)
}

function campo(id, valor) {
    const tamanho = String(valor.length).padStart(2, "0")
    return `${id}${tamanho}${valor}`
}

function crc16(payload) {
    let crc = 0xffff
    for (let i = 0; i < payload.length; i++) {
        crc ^= payload.charCodeAt(i) << 8
        for (let bit = 0; bit < 8; bit++) {
            crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
        }
    }
    return crc.toString(16).toUpperCase().padStart(4, "0")
}

/**
 * @param {object} opcoes
 * @param {string} opcoes.chave   Chave Pix (CPF, CNPJ, e-mail, telefone ou aleatória)
 * @param {string} [opcoes.nome]  Nome do recebedor (máx. 25)
 * @param {string} [opcoes.cidade] Cidade do recebedor (máx. 15)
 * @param {number|string} [opcoes.valor] Valor opcional
 * @param {string} [opcoes.txid] Identificador (máx. 25, alfanumérico)
 */
function gerarPayloadPix({ chave, nome, cidade, valor, txid } = {}) {
    const chaveLimpa = String(chave || "").trim()
    if (!chaveLimpa) throw new Error("Chave Pix não configurada.")

    const nomeRecebedor = limparTexto(nome, 25) || "RECEBEDOR"
    const cidadeRecebedor = limparTexto(cidade, 15) || "SAO PAULO"
    const identificador = String(txid || "***")
        .replace(/[^a-zA-Z0-9]/g, "")
        .slice(0, 25) || "***"

    const contaPix = campo("00", "br.gov.bcb.pix") + campo("01", chaveLimpa)

    let payload = ""
    payload += campo("00", "01")
    payload += campo("26", contaPix)
    payload += campo("52", "0000")
    payload += campo("53", "986")

    const valorNumero = Number(valor)
    if (Number.isFinite(valorNumero) && valorNumero > 0) {
        payload += campo("54", valorNumero.toFixed(2))
    }

    payload += campo("58", "BR")
    payload += campo("59", nomeRecebedor)
    payload += campo("60", cidadeRecebedor)
    payload += campo("62", campo("05", identificador))
    payload += "6304"

    return payload + crc16(payload)
}

function formatarChave(chave) {
    const texto = String(chave || "").trim()
    if (!texto) return "Não configurada"

    const digitos = texto.replace(/\D/g, "")
    if (digitos.length === 11 && !texto.includes("@")) {
        return digitos.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4")
    }
    if (digitos.length === 14) {
        return digitos.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5")
    }
    if (digitos.length === 13 && digitos.startsWith("55")) {
        return `+${digitos.slice(0, 2)} (${digitos.slice(2, 4)}) ${digitos.slice(4, 9)}-${digitos.slice(9)}`
    }
    return texto
}

module.exports = { gerarPayloadPix, formatarChave, crc16 }
