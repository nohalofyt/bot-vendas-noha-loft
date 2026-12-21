const { JsonDatabase } = require("wio.db")
const { analisarEmailPix, listarBancos } = require("./BankPixParsers")

let ImapFlow = null
let simpleParser = null
function carregarDeps() {
    if (!ImapFlow) {
        try { ({ ImapFlow } = require("imapflow")) } catch (e) { throw new Error("Dependência 'imapflow' não instalada. Rode npm install.") }
    }
    if (!simpleParser) {
        try { ({ simpleParser } = require("mailparser")) } catch (e) { throw new Error("Dependência 'mailparser' não instalada. Rode npm install.") }
    }
}

const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" })

let client = null
let conectando = false
let ultimoErro = null
let ultimoCheck = null
let ultimaConfirmacao = null
let cacheEmails = { at: 0, items: [] }

let _lock = Promise.resolve()
function comLock(fn) {
    const run = _lock.then(fn, fn)
    _lock = run.catch(() => {})
    return run
}

function getConfig() {
    return {
        host: String(dbc.get("pagamentos.imap.host") || "").trim(),
        port: Number(dbc.get("pagamentos.imap.port") || 993),
        secure: String(dbc.get("pagamentos.imap.secure") || "true") !== "false",
        user: String(dbc.get("pagamentos.imap.user") || "").trim(),
        pass: String(dbc.get("pagamentos.imap.pass") || "").trim(),
        mailbox: String(dbc.get("pagamentos.imap.mailbox") || "INBOX").trim() || "INBOX",
        bancoFiltro: String(dbc.get("pagamentos.imap.banco") || "todos").trim().toLowerCase(),
        // Janela de tolerância: considera e-mails recebidos nos últimos X minutos
        janelaMinutos: Math.max(5, Number(dbc.get("pagamentos.imap.janela_minutos") || 30)),
    }
}

function configValida(cfg = getConfig()) {
    return !!(cfg.host && cfg.user && cfg.pass && cfg.port)
}

function status() {
    const cfg = getConfig()
    return {
        configurado: configValida(cfg),
        conectado: !!(client && client.usable),
        conectando,
        ultimoErro,
        ultimoCheck,
        ultimaConfirmacao,
        host: cfg.host,
        user: cfg.user,
        mailbox: cfg.mailbox,
        bancoFiltro: cfg.bancoFiltro,
    }
}

async function desconectar() {
    try { if (client) await client.logout().catch(() => {}) } catch {}
    try { if (client) client.close() } catch {}
    client = null
}

async function conectar() {
    carregarDeps()
    const cfg = getConfig()
    if (!configValida(cfg)) throw new Error("IMAP não configurado (host/usuário/senha).")
    if (client && client.usable) return client
    if (conectando) return null
    conectando = true
    try {
        await desconectar()
        client = new ImapFlow({
            host: cfg.host,
            port: cfg.port,
            secure: cfg.secure,
            auth: { user: cfg.user, pass: cfg.pass },
            logger: false,
            disableAutoIdle: true,
            tls: { rejectUnauthorized: false },
        })
        client.on("error", (err) => { ultimoErro = err?.message || String(err) })
        await client.connect()
        ultimoErro = null
        return client
    } finally {
        conectando = false
    }
}

function jaProcessado(chave) {
    if (!chave) return false
    const lista = dbc.get("pagamentos.imap.processados") || []
    return Array.isArray(lista) && lista.includes(chave)
}

function marcarProcessado(chave, meta) {
    if (!chave) return
    let lista = dbc.get("pagamentos.imap.processados") || []
    if (!Array.isArray(lista)) lista = []
    if (!lista.includes(chave)) {
        lista.push(chave)
        if (lista.length > 500) lista = lista.slice(-500)
        dbc.set("pagamentos.imap.processados", lista)
    }
    if (meta) {
        const map = dbc.get("pagamentos.imap.processados_meta") || {}
        map[chave] = { ...meta, at: new Date().toISOString() }
        // keep small
        const keys = Object.keys(map)
        if (keys.length > 300) {
            for (const k of keys.slice(0, keys.length - 300)) delete map[k]
        }
        dbc.set("pagamentos.imap.processados_meta", map)
    }
}

function dentroDaJanela(date, janelaMinutos) {
    if (!date) return true
    const t = new Date(date).getTime()
    if (!Number.isFinite(t)) return true
    const agora = Date.now()
    const diffMin = (agora - t) / 60000
    return diffMin >= -5 && diffMin <= janelaMinutos
}

function extrairEndereco(fromObj) {
    if (!fromObj) return ""
    if (typeof fromObj === "string") return fromObj
    if (fromObj.value && Array.isArray(fromObj.value) && fromObj.value[0]) {
        const v = fromObj.value[0]
        return `${v.name || ""} <${v.address || ""}>`.trim()
    }
    if (fromObj.text) return fromObj.text
    return String(fromObj)
}

async function buscarPixRecentes(opts = {}) {
    const cfg = getConfig()
    if (!configValida(cfg)) return []

    const force = !!opts.force
    const now = Date.now()
    if (!force && cacheEmails.at && (now - cacheEmails.at) < 15000) {
        return cacheEmails.items
    }

    const c = await conectar()
    if (!c) return []

    const lock = await c.getMailboxLock(cfg.mailbox)
    const encontrados = []
    try {
        const since = new Date(Date.now() - (Math.max(cfg.janelaMinutos, 60) * 60 * 1000))
        let uids = []
        try {
            uids = await c.search({ since }, { uid: true })
        } catch {
            const statusBox = await c.status(cfg.mailbox, { uidNext: true }).catch(() => null)
            const next = Number(statusBox?.uidNext || 1)
            const start = Math.max(1, next - 50)
            for (let uid = start; uid < next; uid++) uids.push(uid)
        }

        const ultimos = (uids || []).slice(-60)
        for await (const msg of c.fetch(ultimos, { uid: true, envelope: true, source: true, internalDate: true })) {
            try {
                const chave = msg.envelope?.messageId || `uid:${msg.uid}`
                if (jaProcessado(chave)) continue

                let parsed = null
                try { parsed = await simpleParser(msg.source) } catch {}

                const from = extrairEndereco(parsed?.from || msg.envelope?.from)
                const subject = String(parsed?.subject || msg.envelope?.subject || "")
                const text = String(parsed?.text || "")
                const body = text || (parsed?.html ? String(parsed.html).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ") : "")

                const pix = analisarEmailPix({
                    from,
                    subject,
                    text: body,
                    messageId: msg.envelope?.messageId || null,
                    uid: msg.uid,
                    date: parsed?.date || msg.internalDate || msg.envelope?.date || null,
                })

                if (!pix) {
                    // Marca como ignorado só quando claramente NÃO é Pix recebido.
                    // Se parece Pix recebido mas faltou valor/banco, não consome (pode ser formato novo).
                    const combinado = (subject + " " + body).toLowerCase()
                    const parecePixRecebido = (combinado.includes("pix") && (combinado.includes("receb") || combinado.includes("credit")))
                    if (!parecePixRecebido) {
                        marcarProcessado(chave, { tipo: "ignorado" })
                    }
                    continue
                }

                // filtro de banco: "todos" ou lista separada por vírgula (multi-seleção)
                const filtrosBanco = String(cfg.bancoFiltro || "todos").toLowerCase().split(",").map(x => x.trim()).filter(Boolean);
                const aceitaTodos = filtrosBanco.length === 0 || filtrosBanco.includes("todos");
                if (!aceitaTodos && !filtrosBanco.includes(String(pix.bancoId || "").toLowerCase())) {
                    marcarProcessado(chave, { tipo: "outro_banco", banco: pix.bancoId })
                    continue
                }

                if (!dentroDaJanela(pix.date, cfg.janelaMinutos)) {
                    marcarProcessado(chave, { tipo: "fora_janela", valor: pix.valor })
                    continue
                }

                encontrados.push({ ...pix, chave })
            } catch (e) {
                ultimoErro = e?.message || String(e)
            }
        }
    } finally {
        lock.release()
    }

    ultimoCheck = new Date().toISOString()
    cacheEmails = { at: Date.now(), items: encontrados }
    return encontrados
}

function valorBate(a, b) {
    return Math.abs(Number(a) - Number(b)) <= 0.009
}

/**
 * Confirma pagamento por IMAP.
 * Regras de segurança:
 * - só e-mails recentes (janela)
 * - valor exato
 * - e-mail não consumido antes
 * - se houver MAIS DE 1 carrinho pendente com o mesmo valor, não auto-confirma (ambiguidade)
 */
async function confirmarPagamento(cart, contexto = {}) {
    return comLock(async () => {
    const cfg = getConfig()
    if (!configValida(cfg)) return { ok: false, motivo: "IMAP não configurado" }

    const valorEsperado = Number(cart?.valor)
    if (!Number.isFinite(valorEsperado) || valorEsperado <= 0) return { ok: false, motivo: "Valor do carrinho inválido" }

    // colisão de valor entre carrinhos pendentes -> não confirmar automaticamente
    const pendentesMesmoValor = Number(contexto.pendentesMesmoValor || 0)
    if (pendentesMesmoValor > 1) {
        return { ok: false, motivo: "Ambiguidade: há mais de um carrinho pendente com o mesmo valor" }
    }

    let emails
    try {
        emails = await buscarPixRecentes()
    } catch (e) {
        ultimoErro = e?.message || String(e)
        try { await desconectar() } catch {}
        return { ok: false, motivo: `Erro IMAP: ${ultimoErro}` }
    }

    const candidatos = emails
        .filter(p => valorBate(p.valor, valorEsperado))
        .sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime())

    if (!candidatos.length) return { ok: false, motivo: "Nenhum Pix correspondente" }

    // Se houver mais de um e-mail candidato com mesmo valor e sem ID forte, usa o mais recente
    // mas só quando não há ambiguidade de carrinho (já garantido acima).
    const escolhido = candidatos[0]

    marcarProcessado(escolhido.chave, {
        tipo: "confirmado",
        valor: escolhido.valor,
        banco: escolhido.bancoNome,
        canalId: contexto.canalId || null,
    })
    // remove do cache
    cacheEmails.items = (cacheEmails.items || []).filter(x => x.chave !== escolhido.chave)
    ultimaConfirmacao = { at: new Date().toISOString(), valor: escolhido.valor, banco: escolhido.bancoNome, chave: escolhido.chave, canalId: contexto.canalId || null }

    return { ok: true, pix: escolhido }
    })
}

async function testarConexao() {
    const cfg = getConfig()
    if (!configValida(cfg)) return { ok: false, erro: "Preencha host, porta, e-mail e senha (ou senha de app)." }
    try {
        await conectar()
        const c = client
        const lock = await c.getMailboxLock(cfg.mailbox)
        try {
            await c.status(cfg.mailbox, { messages: true, uidNext: true })
        } finally {
            lock.release()
        }
        return { ok: true, info: `Conectado em ${cfg.host} / ${cfg.mailbox}` }
    } catch (e) {
        ultimoErro = e?.message || String(e)
        try { await desconectar() } catch {}
        return { ok: false, erro: ultimoErro }
    }
}

module.exports = {
    getConfig,
    configValida,
    status,
    buscarPixRecentes,
    confirmarPagamento,
    testarConexao,
    marcarProcessado,
    desconectar,
    listarBancos,
}
