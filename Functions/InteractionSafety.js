const DEFAULT_ERROR = "<:nl_warning:1577490783886639104> | Não consegui concluir essa ação. Tente novamente em instantes."

function podeResponder(interaction) {
    return !!interaction
        && typeof interaction.isRepliable === "function"
        && interaction.isRepliable()
}

async function responder(interaction, payload = {}) {
    if (!podeResponder(interaction)) return

    try {
        if (interaction.deferred && !interaction.replied) {
            return await interaction.editReply(payload)
        }

        if (!interaction.replied) {
            return await interaction.reply({
                ...payload,
                ephemeral: payload.ephemeral ?? true,
            })
        }

        if (payload.content) {
            return await interaction.followUp({
                ...payload,
                ephemeral: payload.ephemeral ?? true,
            })
        }
    } catch {
        // A interação pode ter expirado enquanto o erro era tratado.
    }
}

function tratarErro(interaction, scope, error) {
    console.error(`[${scope}] Erro ao processar interação:`, error)
    return responder(interaction, { content: DEFAULT_ERROR })
}

function instalarWatchdog(client, timeoutMs = 10000) {
    client.on("interactionCreate", interaction => {
        if (!interaction.isMessageComponent?.() && !interaction.isModalSubmit?.()) return

        setTimeout(() => {
            if (interaction.replied || interaction.deferred) return
            // Nenhum handler respondeu a tempo — provavelmente um customId sem
            // handler correspondente (órfão) ou um handler lento demais. Loga
            // pra dar pra rastrear qual botão/modal é, já que o usuário só vê
            // a mensagem genérica abaixo.
            console.warn(
                `[Watchdog] Interação sem resposta em ${timeoutMs}ms: `
                + `customId="${interaction.customId}" tipo=${interaction.componentType ?? "modal"} `
                + `usuário=${interaction.user?.tag}`
            )
            responder(interaction, {
                content: "<:nl_hourglass:1577490744833478707> | Essa ação expirou. Abra o painel novamente e tente de novo.",
            })
        }, timeoutMs)
    })
}

module.exports = {
    DEFAULT_ERROR,
    podeResponder,
    responder,
    tratarErro,
    instalarWatchdog,
}