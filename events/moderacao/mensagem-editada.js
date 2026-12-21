const { EmbedBuilder, AttachmentBuilder } = require("discord.js");
const { JsonDatabase } = require("wio.db");

const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" });
const dbep = new JsonDatabase({ databasePath: "./json/emojisGlob.json" });
const dbe = new JsonDatabase({ databasePath: "./json/emojis.json" });

module.exports = {
    name: "messageUpdate",
    run: async (oldMessage, newMessage) => {
        if (!newMessage.guild || !newMessage.author) return; // Ignora DMs e parciais sem autor

        const logChannel = newMessage.guild.channels.cache.get(dbc.get("logsStaff.channel"));
        if (!logChannel) return; // Verifica se o canal de logs existe

        if (dbc.get("logsStaff.messages") !== "ON") return;

        if (newMessage.author.bot) return;
        if (oldMessage.content === newMessage.content) return;

        const original = (oldMessage.content || "*Sem conteúdo*").slice(0, 1800);
        const atual = (newMessage.content || "*Sem conteúdo*").slice(0, 1800);
        // Cria o Embed básico
        const embed = new EmbedBuilder()
            .setAuthor({ name: `✏️ Mensagem Editada!`, iconURL: newMessage.author.displayAvatarURL() })
            .setColor("FFA500")
            .setDescription(`\n**Mensagem Original:**\n\`\`\`${original}\`\`\`\n**Mensagem Atual:**\n\`\`\`${atual}\`\`\``)
            .addFields(
                { name: "<:nl_user:1583988115230687383> Autor:", value: `- <:nl_wave:1583987121532698745> Menção: ${newMessage.author}\n- <:nl_contact_card:1583987679517745244> Nome: ${newMessage.author.username}\n- <:nl_id:1583987784564346942> ID do usuário: ${newMessage.author.id}`, inline:true },
                { name: `<:nl_document:1583987728830308536> Informações da mensagem:`, value: `- <:nl_monitor:1583987881267957790> Canal enviado: <#${newMessage.channel.id}>\n- <:nl_alarm:1583987615298756790> Foi enviada: <t:${Math.floor(newMessage.createdTimestamp / 1000)}:R>\n- <:nl_image:1583987792533389512> Imagens anexadas: ${newMessage.attachments.size > 0 ? "<:nl_green_circle:1583987760744894577> `Tinha imagens, tudo anexado acima.`" : "<:nl_red_circle:1583988000902348840> `Sem imagens`"}`, inline:true },
            )
            .setFooter({ text: `Canal: #${newMessage.channel.name}` })
            .setTimestamp();

        // Adiciona os anexos, caso haja
        if (newMessage.attachments.size > 0) {
            const attachments = newMessage.attachments.map(attachment => new AttachmentBuilder(attachment.url));
            logChannel.send({ embeds: [embed], files: attachments }).catch(() => {});
        } else {
            logChannel.send({ embeds: [embed] }).catch(() => {});
        }
    },
};
