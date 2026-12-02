const { JsonDatabase } = require("wio.db")
const db = new JsonDatabase({ databasePath: "./json/produtos.json" })
const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" })
const { buildPainelOptions } = require("./UpdateMessageBuy")

const FUSO_PADRAO = "America/Sao_Paulo"

function pad(n) {
    return String(n).padStart(2, "0")
}

function normalizarHorario(valor) {
    const m = String(valor || "").trim().match(/^(\d{1,2}):(\d{2})$/)
    if (!m) return null
    const h = Number(m[1])
    const min = Number(m[2])
    if (h < 0 || h > 23 || min < 0 || min > 59) return null
    return `${pad(h)}:${pad(min)}`
}

function horariosAutoRepost() {
    const lista = dbc.get("autorepost.horarios")
    const horarios = Array.isArray(lista) ? lista : []
    const validos = horarios.map(normalizarHorario).filter(Boolean)
    if (validos.length) return [...new Set(validos)].sort()

    // Compatibilidade com a config antiga (autorepost.hr)
    const antigo = normalizarHorario(dbc.get("autorepost.hr"))
    return antigo ? [antigo] : []
}

function fusoAutoRepost() {
    const fuso = dbc.get("autorepost.fuso")
    return typeof fuso === "string" && fuso.trim() ? fuso.trim() : FUSO_PADRAO
}

function agoraNoFuso(fuso) {
    try {
        const fmt = new Intl.DateTimeFormat("pt-BR", {
            timeZone: fuso,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
        })
        const partes = {}
        for (const p of fmt.formatToParts(new Date())) partes[p.type] = p.value
        const hora = partes.hour === "24" ? "00" : partes.hour
        return {
            horaMinuto: `${hora}:${partes.minute}`,
            dia: `${partes.year}-${partes.month}-${partes.day}`,
        }
    } catch {
        const agora = new Date()
        return {
            horaMinuto: `${pad(agora.getHours())}:${pad(agora.getMinutes())}`,
            dia: `${agora.getFullYear()}-${pad(agora.getMonth() + 1)}-${pad(agora.getDate())}`,
        }
    }
}

async function repostarPainel(client, painelId) {
    const x = db.get(`${painelId}`)
    if (!x || !Array.isArray(x.produtos) || x.produtos.length === 0) {
        return { ok: false, motivo: "painel sem produtos" }
    }
    if (!x.idchannel) {
        return { ok: false, motivo: "painel sem canal" }
    }

    let channel = client.channels.cache.get(`${x.idchannel}`)
    if (!channel) channel = await client.channels.fetch(`${x.idchannel}`).catch(() => null)
    if (!channel || typeof channel.send !== "function") {
        return { ok: false, motivo: "canal não encontrado" }
    }

    if (x.idmsg) {
        const antiga = await channel.messages.fetch(`${x.idmsg}`).catch(() => null)
        if (antiga) await antiga.delete().catch(() => null)
    }

    const msg = await channel.send(buildPainelOptions({ guild: channel.guild }, x))
    db.set(`${painelId}.idmsg`, msg.id)
    db.set(`${painelId}.idchannel`, channel.id)
    return { ok: true, msg }
}

async function repostarTodos(client) {
    const paineis = db.all()
    let enviados = 0
    let falhas = 0
    for (const entry of paineis) {
        try {
            const r = await repostarPainel(client, entry.ID)
            if (r.ok) enviados++
            else falhas++
        } catch (erro) {
            falhas++
            console.error(`[autorepost] falha no painel ${entry.ID}:`, erro?.message)
        }
    }
    return { enviados, falhas }
}

async function verificarAutoRepost(client) {
    if (dbc.get("autorepost.sistema") !== "ON") return { rodou: false }
    const horarios = horariosAutoRepost()
    if (!horarios.length) return { rodou: false }

    const { horaMinuto, dia } = agoraNoFuso(fusoAutoRepost())
    if (!horarios.includes(horaMinuto)) return { rodou: false }

    const chave = `${dia} ${horaMinuto}`
    if (dbc.get("autorepost.ultimo") === chave) return { rodou: false }

    // Marca antes de enviar para não repostar duas vezes no mesmo minuto.
    dbc.set("autorepost.ultimo", chave)

    const resultado = await repostarTodos(client)
    console.log(`[autorepost] ${horaMinuto} (${fusoAutoRepost()}) → ${resultado.enviados} painel(is) repostado(s), ${resultado.falhas} falha(s)`)
    return { rodou: true, ...resultado }
}

async function testarAutoRepost(client) {
    const resultado = await repostarTodos(client)
    console.log(`[autorepost] teste manual → ${resultado.enviados} painel(is) repostado(s), ${resultado.falhas} falha(s)`)
    return resultado
}

module.exports = {
    verificarAutoRepost,
    testarAutoRepost,
    repostarPainel,
    repostarTodos,
    horariosAutoRepost,
    normalizarHorario,
    fusoAutoRepost,
}
