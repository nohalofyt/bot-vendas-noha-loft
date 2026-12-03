const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, Attachment, AttachmentBuilder, MessageFlags} = require("discord.js")
const { JsonDatabase } = require("wio.db")
const dbe = new JsonDatabase({ databasePath: "./json/emojis.json"})
const dc = new JsonDatabase({ databasePath: "./json/carrinho.json"})
const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json"})
const dbp = new JsonDatabase({ databasePath: "./json/personalizados.json"})
const db = new JsonDatabase({ databasePath: "./json/produtos.json"})
const Discord = require("discord.js")
const dbep = new JsonDatabase({ databasePath: "./json/emojisGlob.json"})
const { updateEspecifico, sendMessage } = require("../../Functions/UpdateMessageBuy")
const Pagamentos = require("../../Functions/Pagamentos")
const { estoqueInfinito, estoqueLabel } = require("../../Functions/Estoque")

async function mostrarVariacoes(interaction, painelId, pd, produto) {
    const variacoes = (pd.produtos || []).filter(item => item && item.variacaoDe === produto.nome)

    const select = new StringSelectMenuBuilder()
        .setCustomId(painelId)
        .setPlaceholder(`Escolha a variação de ${produto.nome}`.slice(0, 150))

    for (const variacao of variacoes.slice(0, 25)) {
        select.addOptions({
            label: String(variacao.variacaoNome || variacao.nome).slice(0, 100),
            description: `R$${Number(variacao.preco || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} | Estoque: ${estoqueLabel(variacao)}`.slice(0, 100),
            value: variacao.nome,
        })
    }

    return interaction.reply({
        content: `Selecione a variação do produto **${produto.nome}**:`,
        components: [new ActionRowBuilder().addComponents(select)],
        flags: MessageFlags.Ephemeral,
    })
}

module.exports = {
    name: "interactionCreate",
    run: async (interaction, client) => {
      try {
        async function formatValor(valor) {
            return Number(valor).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        }
        if (interaction.isStringSelectMenu()) {
            const customId = interaction.customId;
            if (db.has(customId)) {
                const value = interaction.values[0]
                const pd = db.get(`${customId}`)
                const produto = pd?.produtos?.find(a => a.nome === value)
                if (!produto) {
                    return interaction.reply({ content: `${dbe.get(`13`)} | Produto não encontrado! Fale com o suporte do servidor.`, flags: MessageFlags.Ephemeral})
                }
                if ((pd.produtos || []).some(item => item && item.variacaoDe === produto.nome)) {
                    return mostrarVariacoes(interaction, customId, pd, produto)
                }
                const x = pd
                const paumito = interaction.guild.channels.cache.get(dbc.get(`canais.vendas_privado`))
                const de = interaction.guild.roles.cache.get(dbc.get(`canais.cargo_staff`))
                const frango = interaction.guild.roles.cache.get(dbc.get(`canais.cargo_cliente`))
                const userId =  interaction.user.id
                const user = interaction.member || await interaction.guild.members.fetch(userId).catch(() => null)
                const rolevery = produto.condições?.cargo ? user?.roles?.cache?.has(produto.condições.cargo) : true
                const cargos = produto.cargosLiberados || []

                if (cargos.length > 0) {
                    let hasRole = cargos.some(a => user?.roles?.cache?.has(a));
                
                    if (hasRole) {
                        return interaction.reply({ content: `${dbe.get(`13`)} | Você não pode comprar este produto porque tem um cargo proibido!`, flags: MessageFlags.Ephemeral });
                    }
                }

                if (produto.condições?.cargo && !rolevery) {
                    return interaction.reply({ content: `${dbe.get(`13`)} | Você não tem o cargo necessário para comprar este produto!`, flags: MessageFlags.Ephemeral})
                }
                if (!paumito) {
                    interaction.reply({ content: `${dbe.get(`13`)} | Canal logs privadas inválido!`, flags: MessageFlags.Ephemeral})
                    return;
                }
                if (!de) {
                    interaction.reply({ content: `${dbe.get(`13`)} | Cargo staff inválido!`, flags: MessageFlags.Ephemeral})
                    return;
                }
                if (!frango) {
                    interaction.reply({ content: `${dbe.get(`13`)} | Cargo cliente inválido!`, flags: MessageFlags.Ephemeral})
                    return;
                }
                
                if (!Pagamentos.sistemaLigado()) {
                    interaction.reply({ content: `${dbe.get(`13`)} | Sistema de vendas desligado!`, flags: MessageFlags.Ephemeral})
                    return;
                }
                updateEspecifico(interaction, x)
                if (produto) {
                    if (!estoqueInfinito(produto) && produto.estoque.length <= 0) {
                        const embed = new Discord.EmbedBuilder()
                        .setAuthor({ name: "Produto sem Estoque!", iconURL: interaction.user.displayAvatarURL({})})
                        .setDescription(`- Este produto está sem estoque no momento, aguarde um reabastecimento!`)
                        .setColor(dbc.get(`color`) || "Default")
                        .setTimestamp()
                        .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({})})
        
                        const row = new ActionRowBuilder()
                        .addComponents(
                            new Discord.ButtonBuilder()
                            .setCustomId(`${customId}_${produto.nome}_ativarnotify`)
                            .setEmoji(dbe.get(`31`))
                            .setLabel('Ativar Notificação de Estoque')
                            .setStyle(2)
                            .setDisabled(false)
                        )
                        interaction.reply({ embeds: [embed], components: [row], flags: MessageFlags.Ephemeral})
                        return;
                    }
                    const msg = await interaction.reply({ content: `${dbe.get(`16`)} | Aguarde, estamos criando o carrinho.`, flags: MessageFlags.Ephemeral})
                    const th = interaction.channel.threads.cache.find(x => x.name === `🛒・${interaction.user.username}`);
                    if (th) {
                        const row4 = new ActionRowBuilder()
                            .addComponents(
                                new ButtonBuilder()
                                    .setURL(`https://discord.com/channels/${interaction.guild.id}/${th.id}`)
                                    .setLabel('Ir para o carrinho')
                                    .setStyle(5)
                            )
            
                        interaction.editReply({ content: `${dbe.get(`13`)} | Você já possui um carrinho aberto.`, components: [row4] })
                        return
                    }
                    await interaction.channel.threads.create({
                        name: `🛒・${interaction.user.username}`,
                        autoArchiveDuration: 60,
                        type: Discord.ChannelType.PrivateThread,
                        reason: 'Carrinho',
                        members: [interaction.user.id],
                    }).then(async(thread) => {
                        const embed = new EmbedBuilder()
                        .setAuthor({ name: `🛒 Carrinho de ${interaction.user.displayName}.`, iconURL: interaction.user.displayAvatarURL({})})
                        .setColor(dbc.get(`color`))
                        .setTimestamp()
                        .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({})})
                        .setDescription(`Olá ${interaction.user} <:nl_wave:1577490782947123200>.\n- Gerencie a sua compra do produto **${produto.nome}** como desejar.`)
                        .addFields(
                            { name: `Detalhes do Carrinho:`, value: `\`1x\` __${produto.nome}__ | R$${Number(produto.preco).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
                            { name: `Valor Unidade:`, value: `R$${Number(produto.preco).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, inline:true },
                            { name: `Estoque:`, value: `${estoqueLabel(produto)}`, inline:true },
                        )
                        .setThumbnail(interaction.guild.iconURL({}))
                        
                        let emjdin = dbep.get(`9`)
                        let emjlap = dbep.get(`1`)
                        let emjeti = dbep.get(`14`)
                        let emjcan = dbep.get(`37`)

                        const row = new ActionRowBuilder()
                        .addComponents(
                            new ButtonBuilder()
                            .setStyle(3)
                            .setCustomId(`${thread.id}_continuar`)
                            .setLabel(`Continuar`)
                            .setEmoji(emjdin),
                            new ButtonBuilder()
                            .setStyle(2)
                            .setCustomId(`${thread.id}_editarqtd`)
                            .setLabel(`Editar Quantidade`)
                            .setEmoji(emjlap),
                            new ButtonBuilder()
                            .setStyle(1)
                            .setCustomId(`${thread.id}_addcumpom`)
                            .setLabel(`Usar Cupom`)
                            .setEmoji(emjeti),
                            new ButtonBuilder()
                            .setStyle(4)
                            .setCustomId(`${thread.id}_cancelarcarrinho`)
                            .setLabel(`Fechar`)
                            .setEmoji(emjcan)
                        )
                        thread.send({ embeds: [embed], components: [row], content: `${interaction.user} | ${de}`}).then(async(msgg) => {

                            const row4 = new ActionRowBuilder()
                            .addComponents(
                                new ButtonBuilder()
                                    .setURL(msgg.url)
                                    .setLabel('Ir para o carrinho.')
                                    .setStyle(5)
                            )

                            dc.set(`${thread.id}`, {
                                id: thread.id,
                                valor: produto.preco,
                                quantidade: 1,
                                cupom: "nenhum",
                                desconto: 0,
                                painel: x.id,
                                user: interaction.user.id,
                                produto: produto.nome,
                                status: "esperando"
                            })
                            msg.edit({ content: `${dbe.get(`6`)} | Carrinho criado com sucesso!`, components: [row4] })
                            if (Pagamentos.sistemaLigado()) {
                                setTimeout(() => {
                                    if (dc.get(`${thread.id}.status`) === "esperando") {
                                        thread.delete().catch(() => {})
                                        
                                        if (dbc.get(`canais.sistema_carrinho`) === "ON") {
                                            const embeda = new EmbedBuilder()
                                            .setAuthor({ name: `🛒 Carrinho fechado!`, iconURL: interaction.user.displayAvatarURL({})})
                                            .setColor("Red")
                                            .setDescription(`Olá ${interaction.user} <:nl_wave:1577490782947123200>.\n- Seu carrinho foi fechado por inatividade!`)
                                            .setThumbnail(interaction.user.displayAvatarURL({}))
                                            .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({})})
                                            .setTimestamp()
                
                                            interaction.user.send({ embeds: [embeda]}).catch(() => {
                                                
                                            })
                                            const embed = new EmbedBuilder()
                                            .setAuthor({ name: `🛒 Carrinho fechado!`, iconURL: interaction.guild.iconURL({})})
                                            .setColor("Red")
                                            .setDescription(`- O usuário ${interaction.user} (${interaction.user.username}) teve o seu carrinho fechado por inatividade.`)
                                            .setThumbnail(interaction.user.displayAvatarURL({}))
                                            .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({})})
                                            .setTimestamp()
            
                                            if (paumito) paumito.send({embeds: [embed]}).catch(() => {})
                                        }
                                    }
                                }, 1000 * 60 * 20)
                            }
                        }).catch(async(err) => {
                            console.error("[abrir-carrinho] Erro ao montar o carrinho:", err)
                            msg.edit({ content: `${dbe.get(`13`)} | Ocorreu um erro ao criar o carrinho! Tente novamente.`}).catch(() => {})
                        })
                    }).catch(async(err) => {
                        console.log(err)
                        msg.edit({ content: `${dbe.get(`13`)} | Ocorreu um erro ao criar o carrinho! Tente novamente.`})
                        
                    })
                } else {
                    interaction.reply({ content: `${dbe.get(`13`)} | Produto não encontrado! Fale com o suporte do servidor.`, flags: MessageFlags.Ephemeral})
                }
            }
        }
        if (interaction.isButton()) {
            const customId = interaction.customId;

            if (customId.endsWith(`_produtopainel`)) {
                const semSufixo = customId.slice(0, -`_produtopainel`.length)
                const sepIdx = semSufixo.indexOf("_")
                const painelId = sepIdx === -1 ? semSufixo : semSufixo.slice(0, sepIdx)
                const nome = sepIdx === -1 ? "" : semSufixo.slice(sepIdx + 1)
                if (db.has(`${painelId}`) && db.get(`${painelId}`)?.produtos?.[0]?.nome === nome) {
                    const pd = db.get(`${painelId}`)
                    const produto = pd?.produtos?.find(a => a.nome === nome)
                    if (!produto) {
                        return interaction.reply({ content: `${dbe.get(`13`)} | Produto não encontrado! Fale com o suporte do servidor.`, flags: MessageFlags.Ephemeral})
                    }
                    if ((pd.produtos || []).some(item => item && item.variacaoDe === produto.nome)) {
                        return mostrarVariacoes(interaction, painelId, pd, produto)
                    }
                    const x = pd
                    const paumito = interaction.guild.channels.cache.get(dbc.get(`canais.vendas_privado`))
                    const de = interaction.guild.roles.cache.get(dbc.get(`canais.cargo_staff`))
                    const frango = interaction.guild.roles.cache.get(dbc.get(`canais.cargo_cliente`))
                    const userId =  interaction.user.id
                    const user = interaction.member || await interaction.guild.members.fetch(userId).catch(() => null)
                    const rolevery = produto.condições?.cargo ? user?.roles?.cache?.has(produto.condições.cargo) : true
                    const cargos = produto.cargosLiberados || []


                    if (cargos.length > 0) {
                        let hasRole = cargos.some(a => user?.roles?.cache?.has(a));
                    
                        if (hasRole) {
                            return interaction.reply({ content: `${dbe.get(`13`)} | Você não pode comprar este produto porque tem um cargo proibido!`, flags: MessageFlags.Ephemeral });
                        }
                    }
    
                    if (produto.condições?.cargo && !rolevery) {
                        return interaction.reply({ content: `${dbe.get(`13`)} | Você não tem o cargo necessário para comprar este produto!`, flags: MessageFlags.Ephemeral})
                    }
                    if (!paumito) {
                        interaction.reply({ content: `${dbe.get(`13`)} | Canal logs privadas inválido!`, flags: MessageFlags.Ephemeral})
                        return;
                    }
                    if (!de) {
                        interaction.reply({ content: `${dbe.get(`13`)} | Cargo staff inválido!`, flags: MessageFlags.Ephemeral})
                        return;
                    }
                    if (!frango) {
                        interaction.reply({ content: `${dbe.get(`13`)} | Cargo cliente inválido!`, flags: MessageFlags.Ephemeral})
                        return;
                    }
                    if (!Pagamentos.sistemaLigado()) {
                        interaction.reply({ content: `${dbe.get(`13`)} | Sistema de vendas desligado!`, flags: MessageFlags.Ephemeral})
                        return;
                    }
                    updateEspecifico(interaction, x)
                    if (produto) {
                        if (!estoqueInfinito(produto) && produto.estoque.length <= 0) {
                            const embed = new Discord.EmbedBuilder()
                            .setAuthor({ name: "Produto sem Estoque!", iconURL: interaction.user.displayAvatarURL({})})
                            .setDescription(`- Este produto está sem estoque no momento, aguarde um reabastecimento!`)
                            .setColor(dbc.get(`color`) || "Default")
                            .setTimestamp()
                            .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({})})
            
                            const row = new ActionRowBuilder()
                            .addComponents(
                                new Discord.ButtonBuilder()
                                .setCustomId(`${x.id}_${x.produtos[0].nome}_ativarnotify`)
                                .setEmoji(dbe.get(`31`))
                                .setLabel('Ativar Notificação de Estoque')
                                .setStyle(2)
                                .setDisabled(false)
                            )
                            interaction.reply({ embeds: [embed], components: [row], flags: MessageFlags.Ephemeral})
                            return;
                        }
                        const msg = await interaction.reply({ content: `${dbe.get(`16`)} | Aguarde, estamos criando o carrinho.`, flags: MessageFlags.Ephemeral})
                        const th = interaction.channel.threads.cache.find(x => x.name === `🛒・${interaction.user.username}`);
                        if (th) {
                            const row4 = new ActionRowBuilder()
                                .addComponents(
                                    new ButtonBuilder()
                                        .setURL(`https://discord.com/channels/${interaction.guild.id}/${th.id}`)
                                        .setLabel('Ir para o carrinho')
                                        .setStyle(5)
                                )
                
                            interaction.editReply({ content: `${dbe.get(`13`)} | Você já possui um carrinho aberto.`, components: [row4] })
                            return
                        }
                        await interaction.channel.threads.create({
                            name: `🛒・${interaction.user.username}`,
                            autoArchiveDuration: 60 * 24 * 7,
                            type: Discord.ChannelType.PrivateThread,
                            reason: 'Carrinho',
                            members: [interaction.user.id],
                        }).then(async(thread) => {
                            const embed = new EmbedBuilder()
                            .setAuthor({ name: `🛒 Carrinho de ${interaction.user.displayName}.`, iconURL: interaction.user.displayAvatarURL({})})
                            .setColor(dbc.get(`color`))
                            .setTimestamp()
                            .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({})})
                            .setDescription(`Olá ${interaction.user} <:nl_wave:1577490782947123200>.\n- Gerencie a sua compra do produto **${produto.nome}** como desejar.`)
                            .addFields(
                                { name: `Detalhes do Carrinho:`, value: `\`1x\` __${produto.nome}__ | R$${Number(produto.preco).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
                                { name: `Valor Unidade:`, value: `R$${Number(produto.preco).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, inline:true },
                                { name: `Estoque:`, value: `${estoqueLabel(produto)}`, inline:true },
                            )
                            .setThumbnail(interaction.guild.iconURL({}))
                            let emjdin = dbep.get(`9`)
                            let emjlap = dbep.get(`1`)
                            let emjeti = dbep.get(`14`)
                            let emjcan = dbep.get(`37`)
    
                            const row = new ActionRowBuilder()
                            .addComponents(
                                new ButtonBuilder()
                                .setStyle(3)
                                .setCustomId(`${thread.id}_continuar`)
                                .setLabel(`Continuar`)
                                .setEmoji(emjdin),
                                new ButtonBuilder()
                                .setStyle(2)
                                .setCustomId(`${thread.id}_editarqtd`)
                                .setLabel(`Editar Quantidade`)
                                .setEmoji(emjlap),
                                new ButtonBuilder()
                                .setStyle(1)
                                .setCustomId(`${thread.id}_addcumpom`)
                                .setLabel(`Usar Cupom`)
                                .setEmoji(emjeti),
                                new ButtonBuilder()
                                .setStyle(4)
                                .setCustomId(`${thread.id}_cancelarcarrinho`)
                                .setLabel(`Fechar`)
                                .setEmoji(emjcan)
                            )
                            thread.send({ embeds: [embed], components: [row], content: `${interaction.user} | ${de}`}).then(async(msgg) => {
                                const row4 = new ActionRowBuilder()
                                .addComponents(
                                    new ButtonBuilder()
                                        .setURL(msgg.url)
                                        .setLabel('Ir para o carrinho.')
                                        .setStyle(5)
                                )
                                dc.set(`${thread.id}`, {
                                    id: thread.id,
                                    valor: produto.preco,
                                    quantidade: 1,
                                    cupom: "nenhum",
                                    desconto: 0,
                                    painel: x.id,
                                    produto: produto.nome,
                                    user: interaction.user.id,
                                    status: "esperando"
                                })
                                msg.edit({ content: `${dbe.get(`6`)} | Carrinho criado com sucesso!`, components: [row4] })
                                if (Pagamentos.sistemaLigado()) {
                                    setTimeout(() => {
                                        if (dc.get(`${thread.id}.status`) === "esperando") {
                                            thread.delete().catch(() => {})
                                            const embed = new EmbedBuilder()
                                            .setAuthor({ name: `🛒 Carrinho fechado!`, iconURL: interaction.guild.iconURL({})})
                                            .setColor("Red")
                                            .setDescription(`- O usuário ${interaction.user} (${interaction.user.username}) teve o seu carrinho fechado por inatividade.`)
                                            .setThumbnail(interaction.user.displayAvatarURL({}))
                                            .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({})})
                                            .setTimestamp()
            
                                            if (paumito) paumito.send({embeds: [embed]}).catch(() => {})
                                            if (dbc.get(`canais.sistema_carrinho`) === "ON") {
                                                const embeda = new EmbedBuilder()
                                                .setAuthor({ name: `🛒 Carrinho fechado!`, iconURL: interaction.user.displayAvatarURL({})})
                                                .setColor("Red")
                                                .setDescription(`Olá ${interaction.user} <:nl_wave:1577490782947123200>.\n- Seu carrinho foi fechado por inatividade!`)
                                                .setThumbnail(interaction.user.displayAvatarURL({}))
                                                .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({})})
                                                .setTimestamp()
                    
                                                interaction.user.send({ embeds: [embeda]}).catch(() => {})
                                            }
                                        }
                                    }, 1000 * 60 * 20)
                                }
                            }).catch(async(err) => {
                                console.log(err)
                                msg.edit({ content: `${dbe.get(`13`)} | Ocorreu um erro ao criar o carrinho! Tente novamente.`})
                            })
                        }).catch(async(err) => {
                            console.log(err)
                                msg.edit({ content: `${dbe.get(`13`)} | Ocorreu um erro ao criar o carrinho! Tente novamente.`})
                            })
                    } else {
                        interaction.reply({ content: `${dbe.get(`13`)} | Produto não encontrado! Fale com o suporte do servidor.`, flags: MessageFlags.Ephemeral})
                    }
                }
            }
        }
        // Notificar Estoque

        if (interaction.isButton()) {
            const customId = interaction.customId;

            if (customId.endsWith("_ativarnotify")) {
                const semSufixo = customId.slice(0, -"_ativarnotify".length)
                const sepIdx = semSufixo.indexOf("_")
                const pd = sepIdx === -1 ? semSufixo : semSufixo.slice(0, sepIdx)
                const nome = sepIdx === -1 ? "" : semSufixo.slice(sepIdx + 1)
                const userId = interaction.user.id;
                const user = interaction.user;
                const pdd = db.get(`${pd}`)
                const pddd = pdd?.produtos?.findIndex(id => id.nome === nome) ?? -1
                if (!pdd || pddd === -1) {
                    return interaction.reply({ content: `${dbe.get(`13`)} | Produto não encontrado!`, flags: MessageFlags.Ephemeral })
                }
                
                const notusers = pdd.produtos[pddd].notificados || []

                const findUser = notusers.find(a => a === userId)
                if (findUser) {
                    interaction.reply({ content: `${dbe.get(`2`)} | Você ja está na lista de notificação deste produto!`, flags: MessageFlags.Ephemeral})
                    return
                } else {
                    const ami = pdd.produtos[pddd].notificados || []
                    await ami.push(userId)
                    pdd.produtos[pddd].notificados = ami

                    await db.set(`${pd}`, pdd)

                    const embed = new EmbedBuilder()
                    .setAuthor({ name: `Pedido de estoque!`, iconURL: interaction.guild.iconURL({})})
                    .setColor("Gold")
                    .setDescription(`- O usuário ${user} (${user.username}) fez um pedido de estoque!`)
                    .setFields(
                        { name: `Painel:`, value: `${pd}`, inline:true },
                        { name: `Produto:`, value: `${nome}`, inline:false },
                        { name: `Data / Horário:`, value: `<t:${Math.floor(new Date() / 1000)}:f> (<t:${~~(new Date() / 1000)}:R>)`}
                    )
                    .setThumbnail(interaction.user.displayAvatarURL({}))
                    .setTimestamp()
                    .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({})})
    
                    const channel = interaction.guild.channels.cache.get(dbc.get(`canais.vendas_privado`))
    
                    if (channel) {
                        channel.send({ embeds: [embed]})
                    }
                    interaction.reply({ content: `${dbe.get(`6`)} | Você foi adicionado à lista de notificação deste produto com sucesso!`, flags: MessageFlags.Ephemeral})
                }
            }
        }
      } catch (error) {
        console.error("[abrir-carrinho] Erro ao processar interação:", error)
        if (interaction.deferred && !interaction.replied) {
            interaction.editReply({ content: "<:nl_close:1577490735438233793> Ocorreu um erro ao processar essa ação." }).catch(() => {})
        } else if (!interaction.replied) {
            interaction.reply({ content: "<:nl_close:1577490735438233793> Ocorreu um erro ao processar essa ação.", flags: MessageFlags.Ephemeral }).catch(() => {})
        }
      }
    }
}
