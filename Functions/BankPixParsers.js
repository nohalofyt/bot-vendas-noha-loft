/**
 * Parsers de e-mail de "Pix recebido" para bancos/carteiras.
 */
function normalizarTexto(v) {
    return String(v || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
}

function extrairValorBR(texto) {
    if (!texto) return null
    const t = String(texto)
    const patterns = [
        /r\$\s*([0-9]{1,3}(?:\.[0-9]{3})*,[0-9]{2})/i,
        /r\$\s*([0-9]+,[0-9]{2})/i,
        /(?:valor|recebeu|recebido|credito|creditado|pix)[^\d\r\n]{0,40}r?\$?\s*([0-9]{1,3}(?:\.[0-9]{3})*,[0-9]{2})/i,
        /brl\s*([0-9]+[.,][0-9]{2})/i,
    ]
    for (const re of patterns) {
        const m = t.match(re)
        if (m) {
            const bruto = m[1].replace(/\./g, "").replace(",", ".")
            const n = Number(bruto)
            if (Number.isFinite(n) && n > 0 && n < 1000000) return n
        }
    }
    return null
}

function contemAlgum(texto, termos) {
    const t = normalizarTexto(texto)
    return termos.some(term => t.includes(normalizarTexto(term)))
}

function ehPixRecebido(texto) {
    const t = normalizarTexto(texto)
    const entrada = [
        "pix recebido", "voce recebeu um pix", "voce recebeu", "recebeu um pix", "recebimento de pix",
        "pix creditado", "transferencia recebida", "transferencia via pix recebida", "comprovante de recebimento",
        "recebemos um pix", "foi creditado", "dinheiro chegou", "valor recebido", "pagamento recebido",
        "um pix caiu", "pix de ", "recebido via pix", "transferencia por pix recebida"
    ]
    const saiu = [
        "voce pagou", "pagamento realizado", "pix enviado", "voce enviou", "comprovante de pagamento",
        "transferencia enviada", "foi enviado", "pagou um pix", "enviou um pix", "pagamento efetuado",
        "sua transferencia foi enviada"
    ]
    const temEntrada = entrada.some(k => t.includes(k))
    const temSaida = saiu.some(k => t.includes(k))
    if (temSaida && !temEntrada) return false
    if (temEntrada) return true
    if (t.includes("pix") && (t.includes("receb") || t.includes("credit"))) return true
    return false
}

function extrairNomePagador(texto) {
    if (!texto) return null
    const t = String(texto)
    const patterns = [
        /(?:nome\s*(?:do\s*)?(?:pagador|de quem pagou|remetente)|pagador|recebeu\s+de|enviado\s+por|de)\s*[:\-]\s*([A-Za-zÀ-ÿ'`.\- ]{3,60})/i,
        /(?:quem\s+enviou|origem)\s*[:\-]\s*([A-Za-zÀ-ÿ'`.\- ]{3,60})/i,
    ]
    for (const re of patterns) {
        const m = t.match(re)
        if (m) {
            const nome = m[1].replace(/\s+/g, " ").trim()
            if (nome.length >= 3 && !/^(pix|cpf|cnpj|valor|data|hora|banco)$/i.test(nome)) return nome
        }
    }
    return null
}

function extrairDataHora(texto) {
    if (!texto) return null
    const t = String(texto)
    const m = t.match(/(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})(?:[,\s]+(?:às|as)?\s*(\d{1,2}:\d{2}(?::\d{2})?))?/i)
    if (m) return { data: m[1], hora: m[2] || null }
    const h = t.match(/(\d{1,2}:\d{2}(?::\d{2})?)/)
    return h ? { data: null, hora: h[1] } : null
}

const BANCOS = [
    { id: "itau", nome: "Itaú Unibanco", dominios: ["itau.com.br", "itau-unibanco.com.br", "itaupersonnalite.com.br"], assuntos: ["pix recebido", "transferencia recebida", "voce recebeu um pix", "comprovante de recebimento"], palavras: ["itau", "itaú"] },
    { id: "bb", nome: "Banco do Brasil", dominios: ["bb.com.br", "bancodobrasil.com.br"], assuntos: ["pix recebido", "voce recebeu um pix", "transferencia recebida"], palavras: ["banco do brasil"] },
    { id: "caixa", nome: "Caixa Econômica Federal", dominios: ["caixa.gov.br", "caixa.com.br"], assuntos: ["pix recebido", "voce recebeu um pix", "transferencia recebida"], palavras: ["caixa economica", "caixa"] },
    { id: "bradesco", nome: "Bradesco", dominios: ["bradesco.com.br", "infobradesco.com.br"], assuntos: ["aviso de recebimento de pix", "pix recebido", "voce recebeu um pix", "transferencia recebida"], palavras: ["bradesco"] },
    { id: "santander", nome: "Santander", dominios: ["santander.com.br", "santander.com"], assuntos: ["comprovante de recebimento pix", "voce recebeu um pix", "pix recebido", "transferencia recebida"], palavras: ["santander"] },
    { id: "nubank", nome: "Nubank", dominios: ["nubank.com.br", "nu.com.br"], assuntos: ["voce recebeu uma transferencia", "voce recebeu um pix", "transferencia recebida"], palavras: ["nubank", "nu pagamentos", "nuconta"] },
    { id: "inter", nome: "Inter", dominios: ["bancointer.com.br", "inter.co"], assuntos: ["pix recebido", "voce recebeu um pix", "recebeu um pix"], palavras: ["banco inter", "inter"] },
    { id: "c6", nome: "C6 Bank", dominios: ["c6bank.com.br", "c6bank.app"], assuntos: ["voce recebeu um pix", "pix recebido", "transferencia recebida"], palavras: ["c6 bank", "c6"] },
    { id: "neon", nome: "Neon", dominios: ["neon.com.br"], assuntos: ["voce recebeu um pix", "pix recebido", "transferencia recebida"], palavras: ["neon"] },
    { id: "mercadopago", nome: "Mercado Pago", dominios: ["mercadopago.com", "mercadopago.com.br", "mercadolivre.com", "mercadolibre.com"], assuntos: ["voce recebeu um pix", "recebeu um pagamento", "dinheiro recebido", "pix recebido"], palavras: ["mercado pago", "mercadopago"] },
    { id: "picpay", nome: "PicPay", dominios: ["picpay.com"], assuntos: ["voce recebeu um pix", "pix recebido", "recebeu um pix"], palavras: ["picpay", "pic pay"] },
    { id: "pagbank", nome: "PagBank", dominios: ["pagbank.com.br", "pagseguro.com.br", "pagseguro.uol.com.br", "uol.com.br"], assuntos: ["voce recebeu um pix", "pix recebido", "transferencia recebida"], palavras: ["pagbank", "pagseguro", "pag bank"] },
    { id: "btg", nome: "BTG Pactual", dominios: ["btgpactual.com", "btgpactualdigital.com", "empiricus.com.br"], assuntos: ["pix recebido", "voce recebeu um pix", "transferencia recebida"], palavras: ["btg pactual", "btg"] },
    { id: "sicredi", nome: "Sicredi", dominios: ["sicredi.com.br"], assuntos: ["pix recebido", "voce recebeu um pix", "transferencia recebida"], palavras: ["sicredi"] },
    { id: "sicoob", nome: "Sicoob", dominios: ["sicoob.com.br", "sicoobnet.com.br"], assuntos: ["voce recebeu um pix", "pix recebido", "transferencia recebida"], palavras: ["sicoob"] },
    { id: "original", nome: "Banco Original", dominios: ["original.com.br"], assuntos: ["pix recebido", "voce recebeu um pix", "transferencia recebida"], palavras: ["banco original", "original"] },
    { id: "safra", nome: "Banco Safra", dominios: ["safra.com.br"], assuntos: ["pix recebido", "voce recebeu um pix", "transferencia recebida"], palavras: ["safra"] },
    { id: "banrisul", nome: "Banrisul", dominios: ["banrisul.com.br"], assuntos: ["pix recebido", "voce recebeu um pix", "transferencia recebida"], palavras: ["banrisul"] },
    { id: "brb", nome: "BRB", dominios: ["brb.com.br"], assuntos: ["pix recebido", "voce recebeu um pix", "transferencia recebida"], palavras: ["brb banco"] },
    { id: "bv", nome: "Banco BV", dominios: ["bv.com.br"], assuntos: ["pix recebido", "voce recebeu um pix", "transferencia recebida"], palavras: ["banco bv"] },
    { id: "pan", nome: "Banco Pan", dominios: ["bancopan.com.br", "pan.com.br"], assuntos: ["pix recebido", "voce recebeu um pix", "transferencia recebida"], palavras: ["banco pan"] },
    { id: "next", nome: "Next", dominios: ["next.me"], assuntos: ["pix recebido", "voce recebeu um pix", "transferencia recebida"], palavras: ["next"] },
    { id: "will", nome: "Will Bank", dominios: ["willbank.com.br"], assuntos: ["pix recebido", "voce recebeu um pix", "transferencia recebida"], palavras: ["will bank", "willbank"] },
    { id: "iti", nome: "Iti Ita?", dominios: ["iti.itau.com.br", "iti.com.br"], assuntos: ["pix recebido", "voce recebeu um pix", "transferencia recebida"], palavras: ["iti"] },
    { id: "stone", nome: "Stone/Ton", dominios: ["stone.com.br", "ton.com.br"], assuntos: ["pix recebido", "voce recebeu um pix", "venda aprovada pix", "pagamento recebido"], palavras: ["stone", "ton"] },
    { id: "infinitepay", nome: "InfinitePay", dominios: ["infinitepay.io"], assuntos: ["pix recebido", "voce recebeu um pix", "pagamento recebido"], palavras: ["infinitepay", "cloudwalk"] },
    { id: "asaas", nome: "Asaas", dominios: ["asaas.com"], assuntos: ["pix recebido", "pagamento confirmado", "voce recebeu"], palavras: ["asaas"] },
    { id: "efi", nome: "Ef? (Gerencianet)", dominios: ["sejaefi.com.br", "gerencianet.com.br", "efi.com.br"], assuntos: ["pix recebido", "voce recebeu um pix"], palavras: ["efi", "gerencianet"] },
    { id: "bmg", nome: "Banco BMG", dominios: ["bancobmg.com.br", "bmg.com.br"], assuntos: ["pix recebido", "voce recebeu um pix", "transferencia recebida"], palavras: ["bmg"] },
    { id: "caixatem", nome: "Caixa Tem", dominios: ["caixatem.com.br"], assuntos: ["pix recebido", "voce recebeu um pix", "transferencia recebida"], palavras: ["caixa tem"] },
    { id: "agibank", nome: "Agibank", dominios: ["agibank.com.br"], assuntos: ["pix recebido", "voce recebeu um pix", "transferencia recebida"], palavras: ["agibank", "agi"] },
    { id: "bs2", nome: "Banco BS2", dominios: ["bs2.com"], assuntos: ["pix recebido", "voce recebeu um pix", "transferencia recebida"], palavras: ["bs2"] },
    { id: "recargapay", nome: "RecargaPay", dominios: ["recargapay.com.br"], assuntos: ["pix recebido", "voce recebeu um pix", "transferencia recebida"], palavras: ["recargapay"] },
    { id: "paypal", nome: "PayPal (BR)", dominios: ["paypal.com.br", "paypal.com"], assuntos: ["voce recebeu um pagamento", "pagamento recebido"], palavras: ["paypal"] },
]

function detectarBanco({ from, subject, text }) {
    const fromNorm = normalizarTexto(from)
    const subjectNorm = normalizarTexto(subject)
    const textNorm = normalizarTexto(text)

    for (const banco of BANCOS) {
        const dominioMatch = banco.dominios.some(d => fromNorm.includes(d.toLowerCase()))
        const assuntoMatch = banco.assuntos.some(a => subjectNorm.includes(normalizarTexto(a)))
        const palavraMatch = banco.palavras.some(p => fromNorm.includes(normalizarTexto(p)) || subjectNorm.includes(normalizarTexto(p)) || textNorm.includes(normalizarTexto(p)))
        if (dominioMatch || (assuntoMatch && palavraMatch)) {
            return banco
        }
    }

    if (ehPixRecebido(`${subject}\n${text}`)) {
        return { id: "generico", nome: "Banco (não identificado)" }
    }

    return null
}

function analisarEmailPix(email) {
    const from = String(email.from || "")
    const subject = String(email.subject || "")
    const text = String(email.text || email.htmlText || email.body || "")
    const combinado = `${subject}\n${text}`

    if (!ehPixRecebido(combinado)) return null

    const banco = detectarBanco({ from, subject, text })
    if (!banco) return null

    const valor = extrairValorBR(combinado)
    if (valor === null) return null

    const nomePagador = extrairNomePagador(text)
    const dataHora = extrairDataHora(text)

    return {
        bancoId: banco.id,
        bancoNome: banco.nome,
        valor,
        nomePagador,
        dataHora,
        from,
        subject,
        messageId: email.messageId || null,
        uid: email.uid || null,
        date: email.date || null,
    }
}

function listarBancos() {
    return BANCOS.map(b => ({ id: b.id, nome: b.nome }))
}

module.exports = {
    BANCOS,
    listarBancos,
    analisarEmailPix,
    detectarBanco,
    extrairValorBR,
    ehPixRecebido,
}
