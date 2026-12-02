const fs = require("fs")
const path = require("path")

const COMMANDS_ROOT = path.resolve(__dirname, "..", "Comandos")

module.exports = {
    run: client => {
        const slashCommands = []
        const folders = fs.readdirSync(COMMANDS_ROOT, { withFileTypes: true })
            .filter(entry => entry.isDirectory())
            .sort((a, b) => a.name.localeCompare(b.name))

        for (const folder of folders) {
            const folderPath = path.join(COMMANDS_ROOT, folder.name)
            const files = fs.readdirSync(folderPath)
                .filter(file => file.endsWith(".js"))
                .sort()

            for (const file of files) {
                const command = require(path.join(folderPath, file))
                if (!command?.name) continue
                client.slashCommands.set(command.name, command)
                slashCommands.push(command)
            }
        }

        client.on("clientReady", async () => {
            if (!client.application) return

            // Comandos ficam registrados por servidor, evitando propagação
            // global para servidores que não pertencem a esta instância.
            await client.application.commands.set([]).catch(error => {
                console.warn(`[Slash] Não foi possível limpar comandos globais: ${error.message}`)
            })

            for (const guild of client.guilds.cache.values()) {
                await guild.commands.set(slashCommands).catch(error => {
                    console.warn(`[Slash] Falha ao sincronizar ${guild.name}: ${error.message}`)
                })
            }

            console.log(`✅ ${slashCommands.length} comandos sincronizados em ${client.guilds.cache.size} servidor(es).`)
        })
    },
}