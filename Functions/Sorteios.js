const { EmbedBuilder, ActionRowBuilder, ButtonBuilder } = require("discord.js")
const { JsonDatabase } = require("wio.db")

const dbSorteios = new JsonDatabase({ databasePath: "./json/sorteios.json" })
const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" })
const dbep = new JsonDatabase({ databasePath: "./json/emojisGlob.json" })

const PREFIXO_BOTAO = "sorteio_entrar_"

function gerarId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}

/** Aceita "10", "10m", "2h", "1d", "30s". Padrão: minutos. */
function parseDuracao(texto) {
    const limpo = String(texto || "").trim().toLowerCase()
    const match = limpo.match(/^(\d+)\s*([smhd])?$/)
    if (!match) return null

    const quantidade = Number(match[1])
    if (!Number.isFinite(quantidade) || quantidade <= 0) return null

    const unidade = match[2] || "m"
    const multiplicador = { s: 1000, m: 60 * 1000, h: 60 * 60 * 1000, d: 24 * 60 * 60 * 1000 }[unidade]
    const ms = quantidade * multiplicador
    if (ms < 10 * 1000) return null
    return ms
}

function montarEmbed(sorteio, guild) {
    const finalizado = !!sorteio.finalizado
    const embed = new EmbedBuilder()
        .setAuthor({ name: finalizado ? "Sorteio finalizado!" : "Sorteio!", iconURL: guild?.iconURL?.({ dynamic: true }) || undefined })
        .setColor(finalizado ? "Green" : (dbc.get("color") || "Default"))
        .setTitle(String(sorteio.premio || "Sorteio").slice(0, 256))
        .setTimestamp()

    if (finalizado) {
        const ganhadores = Array.isArray(sorteio.ganhadores) ? sorteio.ganhadores : []
        embed.setDescription(ganhadores.length
            ? `## ${dbep.get("16") || ""} ${ganhadores.map(id => `<@${id}>`).join(", ")}\n- Parabéns! Vocês ganharam: **${sorteio.premio}**`
            : "- O sorteio terminou sem participantes.")
    } else {
        embed.setDescription(`Olá! Clique no botão abaixo para participar do sorteio.\n- Prêmio: **${sorteio.premio}**`)
    }

    embed.addFields(
        { name: "Vencedores:", value: `\`${sorteio.vencedores || 1}\``, inline: true },
        { name: "Participantes:", value: `\`${(sorteio.participantes || []).length}\``, inline: true },
        { name: finalizado ? "Finalizado:" : "Termina:", value: `<t:${Math.floor(Number(sorteio.fim) / 1000)}:R>`, inline: true },
    )

    if (sorteio.cargo) {
        embed.addFields({ name: "Cargo exigido:", value: `<@&${sorteio.cargo}>`, inline: true })
    }

    return embed
}

function montarRow(sorteio) {
    const finalizado = !!sorteio.finalizado
    return new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setStyle(finalizado ? 2 : 3)
                .setCustomId(`${PREFIXO_BOTAO}${sorteio.id}`)
                .setLabel(finalizado ? "Sorteio Finalizado" : "Participar")
                .setEmoji(dbep.get("16"))
                .setDisabled(finalizado)
        )
}

function montarPayload(sorteio, guild) {
    return { embeds: [montarEmbed(sorteio, guild)], components: [montarRow(sorteio)] }
}

async function criarSorteio({ premio, duracaoMs, vencedores, cargo, canal, criadoPor, guild }) {
    const id = gerarId()
    const sorteio = {
        id,
        premio,
        fim: Date.now() + duracaoMs,
        vencedores,
        cargo: cargo || null,
        canalId: canal.id,
        mensagemId: null,
        participantes: [],
        ganhadores: [],
        finalizado: false,
        criadoPor,
        criadoEm: Date.now(),
    }

    const mensagem = await canal.send(montarPayload(sorteio, guild))
    sorteio.mensagemId = mensagem.id
    dbSorteios.set(id, sorteio)
    return sorteio
}

function calcularGanhadores(participantes, quantidade) {
    const lista = [...new Set(participantes)]
    const ganhadores = []
    while (ganhadores.length < quantidade && lista.length > 0) {
        const index = Math.floor(Math.random() * lista.length)
        ganhadores.push(lista[index])
        lista.splice(index, 1)
    }
    return ganhadores
}

async function finalizarSorteio(client, sorteio) {
    if (!sorteio || sorteio.finalizado) return null

    sorteio.ganhadores = calcularGanhadores(sorteio.participantes || [], Math.max(1, Number(sorteio.vencedores) || 1))
    sorteio.finalizado = true
    dbSorteios.set(sorteio.id, sorteio)

    const canal = client.channels.cache.get(sorteio.canalId)
    const guild = canal?.guild || null

    if (canal) {
        if (sorteio.mensagemId && typeof canal.messages?.fetch === "function") {
            const mensagem = await canal.messages.fetch(sorteio.mensagemId).catch(() => null)
            if (mensagem) await mensagem.edit(montarPayload(sorteio, guild)).catch(() => {})
        }

        const mencao = sorteio.ganhadores.length
            ? `${sorteio.ganhadores.map(id => `<@${id}>`).join(", ")}`
            : "Ninguém participou do sorteio."
        await canal.send({ content: `${dbep.get("16") || ""} **Sorteio encerrado!** Prêmio: **${sorteio.premio}**\n${mencao}`.trim() }).catch(() => {})
    }

    return sorteio
}

/** Verifica os sorteios ativos e finaliza os que chegaram ao fim. */
async function verificarSorteios(client) {
    let finalizados = 0
    for (const entry of dbSorteios.all()) {
        const sorteio = entry?.data
        if (!sorteio || sorteio.finalizado) continue
        if (Date.now() < Number(sorteio.fim)) continue
        await finalizarSorteio(client, sorteio).catch(error => {
            console.error("[sorteio] Falha ao finalizar:", error?.message || error)
            return null
        })
        finalizados++
    }
    return { finalizados }
}

module.exports = {
    PREFIXO_BOTAO,
    dbSorteios,
    parseDuracao,
    montarEmbed,
    montarRow,
    montarPayload,
    criarSorteio,
    finalizarSorteio,
    verificarSorteios,
}
