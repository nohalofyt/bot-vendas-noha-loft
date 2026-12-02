const fs = require("fs")
const path = require("path")
const { instalarWatchdog, tratarErro } = require("../Functions/InteractionSafety")

const EVENTS_ROOT = path.resolve(__dirname, "..", "events")

function listarArquivos(dir) {
    return fs.readdirSync(dir, { withFileTypes: true })
        .sort((a, b) => a.name.localeCompare(b.name))
        .flatMap(entry => {
            const fullPath = path.join(dir, entry.name)
            if (entry.isDirectory()) return listarArquivos(fullPath)
            return entry.isFile() && entry.name.endsWith(".js") ? [fullPath] : []
        })
}

module.exports = {
    run: client => {
        let carregados = 0

        for (const filePath of listarArquivos(EVENTS_ROOT)) {
            const event = require(filePath)
            if (!event?.name || typeof event.run !== "function") continue

            const listener = (...args) => {
                try {
                    return Promise.resolve(event.run(...args, client))
                        .catch(error => tratarErro(args[0], event.name, error))
                } catch (error) {
                    return tratarErro(args[0], event.name, error)
                }
            }

            if (event.once) client.once(event.name, listener)
            else client.on(event.name, listener)
            carregados++
        }

        // Evita que botões de mensagens antigas fiquem sem resposta até
        // o Discord encerrar a interação por timeout.
        instalarWatchdog(client)
        console.log(`🧩 ${carregados} eventos carregados.`)
    },
}