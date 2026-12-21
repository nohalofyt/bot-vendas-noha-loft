const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ModalBuilder, TextInputBuilder, MessageFlags } = require("discord.js")
const { JsonDatabase } = require("wio.db")

const dbe = new JsonDatabase({ databasePath: "./json/emojis.json" })
const dc = new JsonDatabase({ databasePath: "./json/carrinho.json" })
const dbc = new JsonDatabase({ databasePath: "./json/botconfig.json" })
const db = new JsonDatabase({ databasePath: "./json/produtos.json" })
const dbinfopag = new JsonDatabase({ databasePath: "./json/infoPagamento.json" })
const dbep = new JsonDatabase({ databasePath: "./json/emojisGlob.json" })
const DbCupons = new JsonDatabase({ databasePath: "./json/cupons.json" })

const { enviarProduto } = require("../../Functions/CarrinhoAprovado")
const Pagamentos = require("../../Functions/Pagamentos")
const { estoqueInfinito, estoqueLabel } = require("../../Functions/Estoque")
const { acharCupomGlobal, acharCupomProduto, validarCupom } = require("../../Functions/Cupons")

const ERRO = () => `${dbe.get("13")} | Ocorreu um erro ao processar essa ação.`

function formatarValor(valor) {
    return Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function calcularValor(produto, canalId) {
    const qtd = Number(dc.get(`${canalId}.quantidade`) || 1)
    let valor = Number(produto.preco) * qtd
    if (dc.get(`${canalId}.cupom`) !== "nenhum") {
        valor = valor * (1 - Number(dc.get(`${canalId}.desconto`) || 0) / 100)
    }
    return valor
}

function textoValor(produto, canalId) {
    const qtd = Number(dc.get(`${canalId}.quantidade`) || 1)
    const bruto = Number(produto.preco) * qtd
    if (dc.get(`${canalId}.cupom`) !== "nenhum") {
        const final = bruto * (1 - Number(dc.get(`${canalId}.desconto`) || 0) / 100)
        return `~~R$${formatarValor(bruto)}~~ **R$${formatarValor(final)}**\n- Cupom usado: **${dc.get(`${canalId}.cupom`)}** (**${dc.get(`${canalId}.desconto`)}%** de desconto).`
    }
    return `R$${formatarValor(bruto)}`
}

function embedCarrinho(interaction, produto) {
    return new EmbedBuilder()
        .setAuthor({ name: `🛒 Carrinho de ${interaction.user.displayName}.`, iconURL: interaction.user.displayAvatarURL({}) })
        .setColor(dbc.get("color") || "Default")
        .setTimestamp()
        .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({}) })
        .setDescription(`Olá ${interaction.user} <:nl_wave:1583987121532698745>.\n- Gerencie a sua compra do produto **${produto.nome}** como desejar.`)
        .addFields(
            { name: "Detalhes do Carrinho:", value: `\`${dc.get(`${interaction.channel.id}.quantidade`)}x\` __${produto.nome}__ | ${textoValor(produto, interaction.channel.id)}` },
            { name: "Valor Unidade:", value: `R$${formatarValor(produto.preco)}`, inline: true },
            { name: "Estoque:", value: `${estoqueLabel(produto)}`, inline: true }
        )
        .setThumbnail(interaction.guild.iconURL({}))
}

function rowCarrinho(interaction) {
    const canalId = interaction.channel.id
    return new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setStyle(3)
                .setCustomId(`${canalId}_continuar`)
                .setLabel("Continuar")
                .setEmoji(dbep.get("9")),
            new ButtonBuilder()
                .setStyle(2)
                .setCustomId(`${canalId}_editarqtd`)
                .setLabel("Editar Quantidade")
                .setEmoji(dbep.get("1")),
            new ButtonBuilder()
                .setStyle(1)
                .setCustomId(`${canalId}_addcumpom`)
                .setLabel("Usar Cupom")
                .setDisabled(dc.get(`${canalId}.cupom`) !== "nenhum")
                .setEmoji(dbep.get("14")),
            new ButtonBuilder()
                .setStyle(4)
                .setCustomId(`${canalId}_cancelarcarrinho`)
                .setLabel("Fechar")
                .setEmoji(dbep.get("37"))
        )
}

async function buscarProduto(interaction) {
    const canalId = interaction.channel.id
    const painel = dc.get(`${canalId}.painel`)
    const pd = db.get(`${painel}`)
    const produto = pd?.produtos?.find(a => a.nome === dc.get(`${canalId}.produto`))
    return { painel, pd, produto }
}

async function replyErro(interaction, texto) {
    const payload = { content: texto, flags: MessageFlags.Ephemeral }
    if (interaction.deferred || interaction.replied) return interaction.followUp(payload).catch(() => {})
    return interaction.reply(payload).catch(() => {})
}

async function reembolsarMercadoPago(interaction, paymentId) {
    const { MercadoPagoConfig, PaymentRefund } = require("mercadopago")
    const client = new MercadoPagoConfig({ accessToken: `${dbc.get("pagamentos.acess_token")}` })
    const refund = new PaymentRefund(client)
    await refund.create({ payment_id: paymentId, body: {} })
}

async function aprovarManualmente(interaction) {
    const { produto } = await buscarProduto(interaction)
    if (!produto) return replyErro(interaction, `${dbe.get("13")} | Produto não encontrado neste carrinho.`)

    const staffRole = interaction.guild.roles.cache.get(dbc.get("canais.cargo_staff"))
    const ehStaff = staffRole && interaction.member?.roles?.cache?.has(staffRole.id)
    if (!ehStaff && !interaction.memberPermissions?.has("ManageGuild")) {
        return replyErro(interaction, `${dbe.get("13")} | Você não tem permissão para mexer aqui!`)
    }

    const canalId = interaction.channel.id
    if (dc.get(`${canalId}.status`) === "aprovado") {
        return replyErro(interaction, `${dbe.get("13")} | Este carrinho já foi aprovado.`)
    }

    dc.set(`${canalId}.status`, "aprovado")
    dc.set(`${canalId}.forma`, "manualmente")
    dc.set(`${canalId}.banco`, "Aprovado manualmente (Pix semi-manual)")

    await interaction.deferUpdate().catch(() => {})
    await enviarProduto(interaction, "manual", "Aprovado manualmente (Pix semi-manual)", "nubank")
}

module.exports = {
    name: "interactionCreate",
    run: async (interaction) => {
        const customId = interaction.customId || ""

        try {
            // ─────────────────────────── BOTÕES ────────────────────────────
            if (interaction.isButton()) {
                const canalId = interaction.channel.id

                if (customId.endsWith("_continuar")) {
                    const { produto } = await buscarProduto(interaction)
                    if (!produto) return replyErro(interaction, `${dbe.get("13")} | Produto não encontrado.`)

                    const valor = calcularValor(produto, canalId)

                    if (produto.condições?.valormaximo && valor > Number(produto.condições.valormaximo)) {
                        return replyErro(interaction, `${dbe.get("13")} | Valor máximo de **R$${formatarValor(produto.condições.valormaximo)}** atingido! Escolha menos produtos.`)
                    }
                    if (produto.condições?.valorminimo && valor < Number(produto.condições.valorminimo)) {
                        return replyErro(interaction, `${dbe.get("13")} | Valor mínimo de **R$${formatarValor(produto.condições.valorminimo)}** atingido! Escolha mais produtos.`)
                    }

                    const row = new ActionRowBuilder()
                        .addComponents(
                            new ButtonBuilder()
                                .setStyle(2)
                                .setCustomId(`${canalId}_pagarpix`)
                                .setLabel("Pix")
                                .setEmoji(dbep.get("39")),
                            new ButtonBuilder()
                                .setStyle(1)
                                .setCustomId(`${canalId}_carrinhovoltar`)
                                .setLabel("Voltar")
                                .setEmoji(dbep.get("29"))
                        )

                    return interaction.update({
                        embeds: [],
                        content: `Escolha qual a forma de pagamento.\n> Método ativo: **${Pagamentos.getNome()}**`,
                        components: [row],
                    })
                }

                if (customId.endsWith("_aprovarpedido")) {
                    return aprovarManualmente(interaction)
                }

                if (customId.endsWith("_mostrarchave")) {
                    const payload = dc.get(`${canalId}.pix_payload`)
                    const chave = dbc.get("pagamentos.nubank.chave") || dbc.get("pagamentos.semiauto.chave")

                    if (!chave) {
                        return replyErro(interaction, `${dbe.get("13")} | Chave Pix não configurada. Avise um administrador.`)
                    }

                    const texto = payload
                        ? `**Pix Copia e Cola:**\n\`\`\`\n${payload}\n\`\`\`\n**Chave:** \`${chave}\``
                        : `**Tipo da chave:** ${dbc.get("pagamentos.nubank.tipo") || "Não informado"}\n**Chave:** \`${chave}\``

                    return interaction.reply({ content: texto, flags: MessageFlags.Ephemeral })
                }

                if (customId.endsWith("_mostrarqrcode")) {
                    const payload = dc.get(`${canalId}.pix_payload`)
                    if (!payload) {
                        return replyErro(interaction, `${dbe.get("13")} | QR Code indisponível. Use a chave Pix.`)
                    }

                    const { qrGenerator } = require("../../Lib/QRCodeLib")
                    const qr = new qrGenerator({ imagePath: null })
                    const resultado = await qr.generate(payload)
                    if (resultado.status !== "success") {
                        return replyErro(interaction, `${dbe.get("13")} | Não foi possível gerar o QR Code.`)
                    }

                    const attachment = new (require("discord.js").AttachmentBuilder)(Buffer.from(resultado.response, "base64"), { name: "pix.png" })
                    return interaction.reply({ files: [attachment], flags: MessageFlags.Ephemeral })
                }

                if (customId.endsWith("_carrinhovoltar")) {
                    const { produto } = await buscarProduto(interaction)
                    if (!produto) return replyErro(interaction, `${dbe.get("13")} | Produto não encontrado.`)

                    return interaction.update({ content: "", embeds: [embedCarrinho(interaction, produto)], components: [rowCarrinho(interaction)] })
                }

                if (customId.endsWith("_editarqtd")) {
                    const modal = new ModalBuilder()
                        .setCustomId(`carrinho_mudarqtd`)
                        .setTitle("Mudar Quantidade")
                        .addComponents(
                            new ActionRowBuilder().addComponents(
                                new TextInputBuilder()
                                    .setCustomId("text")
                                    .setLabel("Quantidade")
                                    .setPlaceholder("Escreva a quantidade de produtos que deseja comprar.")
                                    .setValue(String(dc.get(`${canalId}.quantidade`) || 1))
                                    .setStyle(1)
                            )
                        )
                    return interaction.showModal(modal)
                }

                if (customId.endsWith("_addcumpom")) {
                    const modal = new ModalBuilder()
                        .setCustomId("carrinho_addcupom")
                        .setTitle("Usar Cupom")
                        .addComponents(
                            new ActionRowBuilder().addComponents(
                                new TextInputBuilder()
                                    .setCustomId("text")
                                    .setLabel("Cupom")
                                    .setPlaceholder("Escreva o nome do cupom.")
                                    .setStyle(1)
                            )
                        )
                    return interaction.showModal(modal)
                }

                if (customId.endsWith("_cancelarcarrinho")) {
                    await interaction.deferUpdate().catch(() => {})

                    const cliente = interaction.guild.members.cache.get(dc.get(`${canalId}.user`))
                    const estavaPagando = dc.get(`${canalId}.status`) === "esperando2"

                    dc.set(`${canalId}.status`, "cancelado")

                    if (estavaPagando && cliente) {
                        if (dbc.get("canais.sistema_carrinho") === "ON") {
                            const embedLog = new EmbedBuilder()
                                .setAuthor({ name: "❌ Carrinho fechado!", iconURL: interaction.guild.iconURL({}) })
                                .setColor("Red")
                                .setDescription(`- O usuário ${cliente} (${cliente.user.username}) fechou o carrinho.`)
                                .setThumbnail(cliente.user.displayAvatarURL({}))
                                .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({}) })
                                .setTimestamp()

                            const canalLogs = interaction.guild.channels.cache.get(dbc.get("canais.vendas_privado"))
                            if (canalLogs) canalLogs.send({ embeds: [embedLog] }).catch(() => {})
                        }

                        const embedCliente = new EmbedBuilder()
                            .setAuthor({ name: "❌ Carrinho fechado", iconURL: cliente.user.displayAvatarURL({}) })
                            .setColor("Red")
                            .setDescription(`Olá ${cliente} <:nl_wave:1583987121532698745>.\n- Seu carrinho foi fechado.`)
                            .setThumbnail(cliente.user.displayAvatarURL({}))
                            .setFooter({ text: `${interaction.guild.name}`, iconURL: interaction.guild.iconURL({}) })
                            .setTimestamp()

                        cliente.send({ embeds: [embedCliente] }).catch(() => {})
                    }

                    return interaction.channel.delete().catch(() => {})
                }

                if (customId.endsWith("_reembolsarproduto")) {
                    const partes = customId.split("_")
                    const paymentId = partes[0]

                    const modal = new ModalBuilder()
                        .setCustomId(`${paymentId}_modal_reembolsarproduto`)
                        .setTitle("Reembolsar Dinheiro")
                        .addComponents(
                            new ActionRowBuilder().addComponents(
                                new TextInputBuilder()
                                    .setCustomId("text")
                                    .setLabel("Confirmação")
                                    .setPlaceholder("Escreva SIM.")
                                    .setStyle(1)
                            )
                        )
                    return interaction.showModal(modal)
                }

                if (customId.endsWith("_pedidos_mostrar")) {
                    const id = customId.split("_")[0]
                    const info = dbinfopag.get(id)

                    if (!info?.produtoEntregue) {
                        return replyErro(interaction, `${dbe.get("13")} | Pedido não encontrado!`)
                    }

                    const total = info.produtoEntregue.reduce((acc, item) => acc + String(item).length, 0)
                    const pequeno = info.produtoEntregue.length <= 5 && total < 1500
                    const conteudo = pequeno
                        ? info.produtoEntregue.map(item => `${item}`).join("\n")
                        : "**Todos os produtos estão no arquivo enviado na DM.**"

                    return interaction.reply({ content: conteudo, flags: MessageFlags.Ephemeral })
                }
            }

            // ─────────────────────────── MODAIS ────────────────────────────
            if (interaction.isModalSubmit()) {
                const canalId = interaction.channel.id

                if (customId.endsWith("_modal_reembolsarproduto")) {
                    const paymentId = customId.split("_")[0]
                    const confirmacao = interaction.fields.getTextInputValue("text").toLowerCase().trim()

                    if (confirmacao !== "sim") {
                        return replyErro(interaction, `${dbe.get("13")} | Você precisa escrever **sim** para confirmar.`)
                    }

                    const metodo = dc.get(`${canalId}.gateway`) || Pagamentos.getMetodo()
                    if (metodo !== "mercadopago") {
                        return replyErro(interaction, `${dbe.get("13")} | Este pedido foi pago via **${Pagamentos.getNome(metodo)}**, que não tem estorno automático. Reembolse manualmente pelo painel do gateway.`)
                    }

                    await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => {})

                    try {
                        await reembolsarMercadoPago(interaction, paymentId)
                        await interaction.editReply({ content: `${dbe.get("6")} | O valor total foi reembolsado!` })
                        await interaction.message.edit({ components: [] }).catch(() => {})
                    } catch (error) {
                        console.error("[Reembolso] Falha ao reembolsar:", error?.response?.data || error)
                        await interaction.editReply({ content: `${dbe.get("13")} | Ocorreu um erro ao tentar reembolsar o valor total!` })
                    }
                    return
                }

                if (customId === "carrinho_addcupom") {
                    const nomeCupom = interaction.fields.getTextInputValue("text").trim()
                    const { pd, produto } = await buscarProduto(interaction)

                    if (!produto) return replyErro(interaction, `${dbe.get("13")} | Produto não encontrado.`)

                    const cupomGlobal = acharCupomGlobal(nomeCupom)
                    const cupomProduto = acharCupomProduto(produto, nomeCupom) || acharCupomProduto(pd, nomeCupom)

                    if (!cupomGlobal && !cupomProduto) {
                        return replyErro(interaction, `${dbe.get("13")} | Cupom não encontrado!`)
                    }

                    const erroCupom = validarCupom(cupomGlobal || cupomProduto, interaction.user.id)
                    if (erroCupom) {
                        return replyErro(interaction, `${dbe.get("13")} | ${erroCupom}`)
                    }

                    let desconto = null
                    let valormax = null
                    let valormin = null
                    let cargo = null
                    let nomeFinal = nomeCupom

                    if (cupomGlobal) {
                        desconto = Number(cupomGlobal.desconto)
                        valormax = cupomGlobal.valormax
                        valormin = cupomGlobal.valormin
                        cargo = cupomGlobal.cargo
                        nomeFinal = cupomGlobal.nome
                    } else if (cupomProduto) {
                        desconto = Number(cupomProduto.porcentagem)
                        valormax = cupomProduto.valormax
                        valormin = cupomProduto.valormin
                        cargo = cupomProduto.cargo
                        nomeFinal = cupomProduto.nome
                    }

                    const valor = Number(produto.preco * Number(dc.get(`${canalId}.quantidade`) || 1))

                    if (valormax && valor > Number(valormax)) {
                        return replyErro(interaction, `${dbe.get("13")} | Valor máximo atingido de **R$${formatarValor(valormax)}**! Escolha menos produtos ou não use o cupom.`)
                    }
                    if (valormin && valor < Number(valormin)) {
                        return replyErro(interaction, `${dbe.get("13")} | Valor mínimo atingido de **R$${formatarValor(valormin)}**! Escolha mais produtos ou não use o cupom.`)
                    }
                    if (cargo && !interaction.member?.roles?.cache?.has(cargo)) {
                        return replyErro(interaction, `${dbe.get("13")} | Você não tem o cargo necessário para usar este cupom!`)
                    }

                    dc.set(`${canalId}.cupom`, nomeFinal)
                    dc.set(`${canalId}.desconto`, Number(desconto) || 0)
                    dc.set(`${canalId}.valormax`, valormax ? Number(valormax) : null)
                    dc.set(`${canalId}.valormin`, valormin ? Number(valormin) : null)

                    await interaction.update({ embeds: [embedCarrinho(interaction, produto)], components: [rowCarrinho(interaction)] })
                    return interaction.followUp({ content: `${dbe.get("6")} | Cupom adicionado!`, flags: MessageFlags.Ephemeral })
                }

                if (customId === "carrinho_mudarqtd") {
                    const qtd = Number(interaction.fields.getTextInputValue("text").replace(",", "."))
                    const { produto } = await buscarProduto(interaction)

                    if (!produto) return replyErro(interaction, `${dbe.get("13")} | Produto não encontrado.`)
                    if (!Number.isInteger(qtd) || qtd <= 0) {
                        return replyErro(interaction, `${dbe.get("13")} | Quantidade inválida! Informe um número inteiro maior que zero.`)
                    }
                    if (!estoqueInfinito(produto) && produto.estoque.length < qtd) {
                        return replyErro(interaction, `${dbe.get("13")} | Quantidade inválida! Temos apenas **${produto.estoque.length}** em estoque.`)
                    }

                    let valor = Number(produto.preco) * qtd
                    if (dc.get(`${canalId}.cupom`) !== "nenhum") {
                        valor = valor * (1 - Number(dc.get(`${canalId}.desconto`) || 0) / 100)
                    }

                    if (dc.get(`${canalId}.valormax`) && valor > Number(dc.get(`${canalId}.valormax`))) {
                        return replyErro(interaction, `${dbe.get("13")} | Valor máximo atingido de **R$${formatarValor(dc.get(`${canalId}.valormax`))}**! Escolha menos produtos.`)
                    }
                    if (dc.get(`${canalId}.valormin`) && valor < Number(dc.get(`${canalId}.valormin`))) {
                        return replyErro(interaction, `${dbe.get("13")} | Valor mínimo atingido de **R$${formatarValor(dc.get(`${canalId}.valormin`))}**! Escolha mais produtos.`)
                    }

                    if (produto.condições?.valormaximo && valor > Number(produto.condições.valormaximo)) {
                        return replyErro(interaction, `${dbe.get("13")} | Valor máximo de **R$${formatarValor(produto.condições.valormaximo)}** atingido!`)
                    }
                    if (produto.condições?.valorminimo && valor < Number(produto.condições.valorminimo)) {
                        return replyErro(interaction, `${dbe.get("13")} | Valor mínimo de **R$${formatarValor(produto.condições.valorminimo)}** atingido!`)
                    }

                    dc.set(`${canalId}.quantidade`, qtd)

                    await interaction.update({ embeds: [embedCarrinho(interaction, produto)], components: [rowCarrinho(interaction)] })
                    return interaction.followUp({ content: `${dbe.get("6")} | Quantidade alterada!`, flags: MessageFlags.Ephemeral })
                }
            }
        } catch (error) {
            console.error("[carrinho] Erro ao processar interação:", error)
            await replyErro(interaction, ERRO())
        }
    },
}
