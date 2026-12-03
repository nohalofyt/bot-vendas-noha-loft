const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, Attachment, AttachmentBuilder} = require("discord.js")
const { JsonDatabase } = require("wio.db")
const dbe = new JsonDatabase({ databasePath: "./json/emojis.json"})
const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json"})
const dbp = new JsonDatabase({ databasePath: "./json/perms.json"})
const db = new JsonDatabase({ databasePath: "./json/produtos.json"})
const fs = require("fs")
const Discord = require("discord.js")
const { updateEspecifico } = require("../../Functions/UpdateMessageBuy")
const { estoqueInfinito, estoqueLabel } = require("../../Functions/Estoque")

module.exports = {
    name: "delivery", 
    description: "📦🤖| Envie alguns produtos para alguém.",
    type: Discord.ApplicationCommandType.ChatInput,
    options: [
        {
            name: "produto",
            description: "Escolha um produto.",
            type: Discord.ApplicationCommandOptionType.String,
            required: true,
            autocomplete: true,
        },
        {
            name: "quantidade",
            description: "Escreva a quantidade de produtos que será enviada.",
            type: Discord.ApplicationCommandOptionType.Number,
            required: true,
            autocomplete: false,
        },
        {
            name: "usuario",
            description: "Selecione o usuário que receberá o(s) produto(s).",
            type: Discord.ApplicationCommandOptionType.User,
            required: true,
            autocomplete: false,
        },
    ],
    async autocomplete(interaction) {
        try {
            const value = interaction.options.getFocused().toLowerCase();
            let pds = [];
    
            // Obtém todos os produtos do banco de dados
            const entries = await db.all();  // Async operação, use await
    
            entries.forEach(entry => {
                const painelId = entry.data?.id; // Verificação se entry.data existe
                const produtos = entry.data?.produtos; // Verificação se produtos existem
                if (produtos && Array.isArray(produtos)) {  // Verifica se é um array
                    produtos.forEach(produto => {
                        pds.push({ ...produto, painelId });
                    });
                }
            });
    
            // Produtos que são "grupos" de variações não entram na lista
            const paisComVariacoes = new Set(
                pds.filter(produto => produto.variacaoDe).map(produto => produto.variacaoDe)
            )

            // Filtra os produtos com base no nome e no valor da interação
            const filtered = pds
                .filter(produto => !paisComVariacoes.has(produto.nome))
                .filter(produto => produto.nome.toLowerCase().includes(value))
                .slice(0, 25); // Limite de 25 produtos para evitar sobrecarga
    
            if (!interaction) return;
    
            if (pds.length === 0) {
                await interaction.respond([
                    { name: "Nenhum produto foi criado!", value: "sem_produtos" }
                ]);
            } else if (filtered.length === 0) {
                await interaction.respond([
                    { name: "Não Achei Nenhum produto", value: "nenhum_produto" }
                ]);
            } else {
                await interaction.respond(
                    filtered.map(choice => ({
                        name: `⚡- Painel: ${choice.painelId} | 🪪 - Nome: ${choice.nome} | 📦 - Estoque: ${choice.infinito ? "∞" : choice.estoque.length}`,
                        value: `${choice.painelId}_${choice.nome}`
                    }))
                );
            }
        } catch (error) {
            console.error('Erro ao carregar produtos: ', error);
            await interaction.respond([{ name: "Erro ao carregar produtos!", value: "erro_produtos" }]);
        }
    },
    
    
    run: async (client, interaction) => {
        await interaction.deferReply({ ephemeral:true })
        const produto = interaction.options.getString("produto");
        const sepIdx = produto.indexOf("_");
        const painelId = sepIdx === -1 ? produto : produto.slice(0, sepIdx);
        const nome = sepIdx === -1 ? "" : produto.slice(sepIdx + 1);
        const qtd = interaction.options.getNumber("quantidade");
        const user = interaction.options.getUser("usuario");
        
        if (interaction.user.id !== dbp.get(`${interaction.user.id}`)) {
            return interaction.editReply({ ephemeral: true, content: `${dbe.get(`13`)} | Você não tem permissão para usar este comando!` });
        }
        if (!Number.isInteger(qtd) || qtd <= 0) {
            return interaction.editReply({ ephemeral: true, content: `${dbe.get(`13`)} | Quantidade inválida! Use um número inteiro maior que 0.` });
        }
        
        const member = await interaction.guild.members.fetch(user.id).catch(() => null);
        if (!member) {
            return interaction.editReply({ ephemeral: true, content: `${dbe.get(`13`)} | Usuário não encontrado!` });
        }
        
        const produtoss = await db.get(`${painelId}.produtos`) || []
        const pd = produtoss.find(a => a.nome === nome)
        
        if (!pd) {
            return interaction.editReply({ ephemeral: true, content: `${dbe.get(`13`)} | Nenhum produto encontrado!` });
        }

        if (produtoss.some(item => item && item.variacaoDe === pd.nome)) {
            return interaction.editReply({ ephemeral: true, content: `${dbe.get(`13`)} | **${pd.nome}** é um produto com variações. Escolha a variação desejada (ex: **${pd.nome} • 1 mês**).` });
        }
        
        let estoque = pd.estoque || [];
        
        if (!estoqueInfinito(pd) && estoque.length < 1) {
            return interaction.editReply({ ephemeral: true, content: `${dbe.get(`13`)} | Este produto não tem estoque!` });
        }
        
        const nmrentregas = qtd;
        const produtos = estoqueInfinito(pd)
            ? Array.from({ length: nmrentregas }, () => String(pd.entregaInfinito || "Entrega não configurada. Fale com o suporte."))
            : pd.estoque.splice(0, nmrentregas);
        const total = produtos.reduce((acc, item) => acc + item.length, 0);
        db.set(`${painelId}.produtos`, produtoss);
        
        let filed = `./entrega-${user.id}.txt`;
        let txt = false
        let faltou = false;
        let quantos = 0;
        
        if (produtos.length < nmrentregas) {
            faltou = true;
            quantos = nmrentregas - produtos.length;
            while (produtos.length < nmrentregas) {
                produtos.push("Faltou Produto! Peça reembolso para o adm!");
            }
        }
        if (produtos.length <= 5 && total < 1500) {
            filed = `${produtos.map((produto, index) => `${produto}`).join('\n')}`;
        } else {
            txt = true
            fs.writeFileSync(filed, `${produtos.join('\n')}`);
        }
        
        const embedVenda = new EmbedBuilder()
            .setAuthor({ name: `✅ Entrega Feita!`, iconURL: user.displayAvatarURL({}) })
            .setColor(dbc.get(`color`) || "Default")
            .addFields(
                { name: `Produto's enviado's por:`, value: `${interaction.user} (\`${interaction.user.username} - ${interaction.user.id}\`)`, inline: true },
                { name: `Produto's:`, value: `${pd.nome} \`x${nmrentregas}\``, inline: true },
                { name: `Data / Horário:`, value: `<t:${Math.floor(new Date() / 1000)}:f>`, inline: true }
            )
            .setThumbnail(interaction.guild.iconURL({}));

        const embedVendaStaff = new EmbedBuilder()
            .setAuthor({ name: `✅ Solicitação de Entrega Concluida!`, iconURL: user.displayAvatarURL({}) })
            .setColor("Green")
            .addFields(
                { name: `Autor da solicitação:`, value: `${interaction.user} (\`${interaction.user.username} - ${interaction.user.id}\`)`, inline: true },
                { name: `Usuário que recebeu:`, value: `${user} (\`${user.username} - ${user.id}\`)`, inline: true },
                { name: `Produto Enviado:`, value: `${pd.nome} \`x${nmrentregas}\``, inline: true },
                { name: `Data / Horário:`, value: `<t:${Math.floor(new Date() / 1000)}:f>`, inline: true }
            )
            .setThumbnail(interaction.guild.iconURL({}));
        
        const embedProdutos = new EmbedBuilder()
            .setColor("Green")
            .setAuthor({ name: `📦 Produto's recebido's:`, iconURL: user.displayAvatarURL({}) })
            .setTimestamp()
            .setDescription(txt === false ? `\`\`\`${filed}\`\`\`` : `**Todos os produtos estão em um arquivo abaixo.**`)
            .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({}) })
        
        const logspriv = interaction.guild.channels.cache.get(dbc.get(`canais.vendas_privado`));
        let dmEnviada = true;
        if (user) {
            try {
                await user.send({ embeds: [embedVenda, embedProdutos] });
                if (produtos.length > 5 || total > 1500) {
                    await user.send({ files: [filed] });
                }
            } catch {
                dmEnviada = false;
            }
        }
        if (logspriv) {
            await logspriv.send({ embeds: [embedVendaStaff, embedProdutos] }).catch(() => {});
            if (produtos.length > 5 || total > 1500) {
                await logspriv.send({ files: [filed] }).catch(() => {});
            }
        }
        if (produtos.length > 5 || total > 1500) {
            fs.unlink(filed, (err) => {
                if (err) {
                    console.error('Erro ao apagar o arquivo:', err);
                } else {
                }
            });
        }
        interaction.editReply({
            content: dmEnviada
                ? `${dbe.get(`6`)} | Delivery entregue!`
                : `${dbe.get(`2`)} | Estoque debitado e registrado nos logs, mas não foi possível enviar DM para ${user} (DM fechada).`,
            ephemeral: true
        })
        

        updateEspecifico(interaction, painelId)
    }
};
