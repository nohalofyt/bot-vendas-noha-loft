/**
 * Estoque dos produtos.
 *
 * Produto normal: `estoque` é uma lista de itens reais, um por venda.
 * Produto infinito: `infinito: true` + `entregaInfinito` (texto/link).
 *   Todos os compradores recebem o MESMO conteúdo e o estoque nunca acaba.
 */

const ENTREGA_PADRAO = "Entrega não configurada. Fale com o suporte."

function estoqueInfinito(produto) {
    return !!(produto && produto.infinito)
}

function estoqueQuantidade(produto) {
    if (!produto) return 0
    if (estoqueInfinito(produto)) return Infinity
    return Array.isArray(produto.estoque) ? produto.estoque.length : 0
}

function estoqueLabel(produto) {
    return estoqueInfinito(produto) ? "∞" : String(estoqueQuantidade(produto))
}

/**
 * Monta a lista de itens entregues numa compra.
 * No modo infinito devolve o mesmo conteúdo repetido pela quantidade comprada,
 * sem mexer no estoque.
 */
function itensEntrega(produto, quantidade) {
    const qtd = Math.max(1, Number(quantidade) || 1)
    if (estoqueInfinito(produto)) {
        const conteudo = String(produto.entregaInfinito || ENTREGA_PADRAO)
        return Array.from({ length: qtd }, () => conteudo)
    }
    if (!produto || !Array.isArray(produto.estoque)) return []
    return produto.estoque.splice(0, qtd)
}

/** Variações (produtos filhos) de um produto. */
function variacoesDe(produtos, produto) {
    if (!produto || !Array.isArray(produtos)) return []
    return produtos.filter(item => item && item.variacaoDe === produto.nome)
}

/**
 * Resumo de preço/estoque de um produto com variações.
 * Retorna null quando o produto não tem variações.
 */
function resumoVariacoes(produtos, produto) {
    const variacoes = variacoesDe(produtos, produto)
    if (variacoes.length === 0) return null

    const precos = variacoes.map(item => Number(item.preco) || 0)
    const temInfinito = variacoes.some(item => estoqueInfinito(item))
    const estoqueTotal = variacoes.reduce((acc, item) => {
        if (estoqueInfinito(item)) return acc
        return acc + (Array.isArray(item.estoque) ? item.estoque.length : 0)
    }, 0)

    return {
        quantidade: variacoes.length,
        precoMinimo: Math.min(...precos),
        precoMaximo: Math.max(...precos),
        temInfinito,
        estoqueTotal,
        estoqueLabel: temInfinito ? "∞" : String(estoqueTotal),
    }
}

module.exports = {
    ENTREGA_PADRAO,
    estoqueInfinito,
    estoqueQuantidade,
    estoqueLabel,
    itensEntrega,
    variacoesDe,
    resumoVariacoes,
}
