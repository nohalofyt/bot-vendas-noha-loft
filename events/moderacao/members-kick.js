const { EmbedBuilder, AuditLogEvent } = require("discord.js");
const { JsonDatabase } = require("wio.db");

const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" });

module.exports = {
    name: "guildMemberRemove",
    run: async (member) => {
        if (!member.guild) return;

        const logChannel = member.guild.channels.cache.get(dbc.get("logsStaff.channel"));
        if (!logChannel) return; // Verifica se o canal de logs existe

        if (dbc.get("logsStaff.members") !== "ON") return;

        // Obtém o log de auditoria para verificar quem expulsou o usuário
        const fetchedLogs = await member.guild.fetchAuditLogs({
            limit: 1,
            type: AuditLogEvent.MemberKick,
        }).catch(() => null);

        const kickLog = fetchedLogs?.entries?.first();
        if (!kickLog) return;

        const { executor, target, reason } = kickLog; // Executor e alvo do kick

        // Verifica se o usuário expulso é o mesmo do evento
        if (!target || target.id !== member.id) return;

        // Criando o embed de log
        const embed = new EmbedBuilder()
            .setAuthor({ name: `⚠️ Usuário Expulso!`, iconURL: member.user.displayAvatarURL() })
            .setColor("FFA500")
            .setDescription(`**Expulso por:** ${executor}\n**Motivo:** \`\`\`${reason || "Nenhum motivo especificado"}\`\`\``)
            .addFields(
                { name: "<:nl_user:1577490784746475700> Usuário Expulso:", value: `- <:nl_wave:1577490782947123200> Menção: ${member.user}\n- <:nl_contact_card:1577490737577201774> Nome: ${member.user.username}\n- <:nl_id:1577490755902247046> ID do usuário: ${member.user.id}`, inline: true },
                { name: "<:nl_calendar:1577490728508981248> Data da Expulsão:", value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true }
            )
            .setFooter({ text: `Servidor: ${member.guild.name}` })
            .setTimestamp();

        logChannel.send({ embeds: [embed] }).catch(() => {});
    },
};
