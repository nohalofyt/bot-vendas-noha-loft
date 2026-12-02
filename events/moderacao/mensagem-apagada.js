const { EmbedBuilder, AuditLogEvent, AttachmentBuilder } = require("discord.js");
const { JsonDatabase } = require("wio.db");
const fs = require("fs");  // Para manipulação de arquivos

const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" });

module.exports = {
    name: "messageDelete",
    run: async (messages) => {
        if (!messages.guild || !messages.author) return; // Ignora DMs e mensagens parciais sem autor

        const logChannel = messages.guild.channels.cache.get(dbc.get("logsStaff.channel"));
        if (!logChannel) return; // Verifica se o canal de logs existe

        if (dbc.get("logsStaff.messages") !== "ON") return;

        // Pega o log da auditoria de quem apagou
        const fetchedLogs = await messages.guild.fetchAuditLogs({
            limit: 1,
            type: AuditLogEvent.MessageDelete,
        }).catch(() => null);
        const deletionLog = fetchedLogs?.entries?.first();
        const executor = deletionLog?.executor || messages.author;
        if (executor?.bot) return;
        const conteudo = (messages.content || "*Sem conteúdo*").slice(0, 3500);
        // Cria o Embed básico
        const embed = new EmbedBuilder()
            .setAuthor({ name: `🗑️ Mensagem Apagada!`, iconURL: messages.author.displayAvatarURL() })
            .setColor("FF0000")
            .setDescription(`**Apagada por:** ${executor}\n\n**Mensagem:**\n\`\`\`${conteudo}\`\`\``)
            .addFields(
                { name: "<:nl_user:1577490784746475700> Autor:", value: `- <:nl_wave:1577490782947123200> Menção: ${messages.author}\n- <:nl_contact_card:1577490737577201774> Nome: ${messages.author.username}\n- <:nl_id:1577490755902247046> ID do usuário: ${messages.author.id}`, inline:true },
                { name: `<:nl_document:1577490738827104317> Informações da mensagem:`, value: `- <:nl_monitor:1577490759492444160> Canal enviado: <#${messages.channel.id}>\n- <:nl_alarm:1577490730497089767> Foi enviada: <t:${Math.floor(messages.createdTimestamp / 1000)}:R>\n- <:nl_image:1577490746032791575> Imagens anexadas: ${messages.attachments.size > 0 ? "<:nl_green_circle:1577490744317452429> `Tinha imagens, tudo anexado acima.`" : "<:nl_red_circle:1577490818887852124> `Sem imagens`"}`, inline:true },
            )
            .setFooter({ text: `Canal: #${messages.channel.name}` })
            .setTimestamp();

        // Adiciona os anexos, caso haja
        if (messages.attachments.size > 0) {
            const attachments = messages.attachments.map(attachment => attachment.url);
            logChannel.send({ embeds: [embed], files: attachments }).catch(() => {});
        } else {
            logChannel.send({ embeds: [embed] }).catch(() => {});
        }
    },
};
