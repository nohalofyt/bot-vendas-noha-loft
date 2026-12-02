// Gera gráficos de vendas em imagem usando a API pública do QuickChart.io.
// Não depende de canvas/sharp nativos - só faz uma requisição HTTP e recebe um PNG pronto.

function formatarDataBR(date) {
    const formatador = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' })
    return formatador.format(date)
}

function hojeNoBrasil() {
    return new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }))
}

/**
 * Monta um array com { label, valor, pedidos } para cada um dos últimos `dias` dias,
 * puxando os dados já salvos em rendimentos.json (dbr) por data (dd/mm/yyyy).
 */
function coletarSerieDiaria(dbr, dias) {
    const hoje = hojeNoBrasil()
    const serie = []
    for (let i = dias - 1; i >= 0; i--) {
        const data = new Date(hoje)
        data.setDate(data.getDate() - i)
        const chave = formatarDataBR(data)
        serie.push({
            label: chave.slice(0, 5),
            valor: Number(dbr.get(`${chave}.recebimentos`) || 0),
            pedidos: Number(dbr.get(`${chave}.pedidos`) || 0),
        })
    }
    return serie
}

/**
 * Gera um buffer PNG com o gráfico de vendas (barras) dos últimos `dias` dias.
 * Lança erro se o QuickChart não responder OK - quem chamar deve tratar com try/catch.
 */
async function gerarGraficoVendas(dbr, dias, titulo) {
    const serie = coletarSerieDiaria(dbr, dias)

    const config = {
        type: 'bar',
        data: {
            labels: serie.map(s => s.label),
            datasets: [{
                label: 'Vendas (R$)',
                data: serie.map(s => Number(s.valor.toFixed(2))),
                backgroundColor: 'rgba(88, 101, 242, 0.85)',
                borderRadius: 4,
            }],
        },
        options: {
            plugins: {
                title: { display: true, text: titulo, color: '#ffffff', font: { size: 18 } },
                legend: { display: false },
            },
            scales: {
                x: { ticks: { color: '#dcddde' }, grid: { color: 'rgba(255,255,255,0.08)' } },
                y: { ticks: { color: '#dcddde' }, grid: { color: 'rgba(255,255,255,0.08)' }, beginAtZero: true },
            },
        },
    }

    const url = `https://quickchart.io/chart?c=${encodeURIComponent(JSON.stringify(config))}&width=800&height=400&backgroundColor=%2323272a&devicePixelRatio=2`
    const res = await fetch(url)
    if (!res.ok) throw new Error(`QuickChart retornou HTTP ${res.status}`)
    const arrayBuffer = await res.arrayBuffer()
    return Buffer.from(arrayBuffer)
}

/**
 * Resumo textual da série (melhor dia, média, total) para complementar o gráfico.
 */
function resumirSerie(dbr, dias) {
    const serie = coletarSerieDiaria(dbr, dias)
    const total = serie.reduce((acc, s) => acc + s.valor, 0)
    const pedidos = serie.reduce((acc, s) => acc + s.pedidos, 0)
    const melhor = serie.reduce((a, b) => (b.valor > a.valor ? b : a), serie[0] || { label: "-", valor: 0 })
    const media = serie.length ? total / serie.length : 0
    return { total, pedidos, media, melhorDia: melhor.label, melhorValor: melhor.valor }
}

module.exports = { gerarGraficoVendas, resumirSerie, coletarSerieDiaria, formatarDataBR, hojeNoBrasil }
