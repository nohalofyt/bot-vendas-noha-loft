# Bot Vendas Noha Loft

Bot de vendas para Discord com painel completo de administração, carrinho, pagamentos automáticos via Pix, entrega de produtos e sistemas de gestão.

> Feito com ❤️ por **Noha Lofyt**

## Funcionalidades

- **Painel completo** pelo comando `/painel`
  - Gerenciamento de produtos (nome, preço, descrição, estoque, estoque infinito, imagens)
  - Gerenciamento de estoque (adicionar, remover, listar e reposição automática)
  - Configuração de cupons de desconto
  - Configuração de pagamentos
  - Configuração de tickets
  - Permissões e configurações gerais
- **Carrinho e checkout**
  - Carrinho por usuário com adição/remoção de produtos
  - Aplicação de cupons
  - Cálculo automático de total
- **Pagamentos**
  - Mercado Pago (Pix automático)
  - KavroPay
  - Pix manual (Nubank) com chave e dados do recebedor
  - Geração de QR Code e código copia e cola
  - Reconciliação automática de pagamentos pendentes
- **Entrega automática**
  - Envio do produto no privado e/ou no canal após aprovação do pagamento
  - Suporte a estoque em linhas e em arquivo `.txt`
  - Botão **Copiar Produto(s)** para reenviar a entrega
- **Vendas e estatísticas**
  - Ranking de compradores e de produtos
  - Gráfico de vendas
  - Registro de rendimentos
  - Comando `/vendas` para consultar vendas
- **Utilidades**
  - `/entregar` para entrega manual
  - `/aprovar` para aprovar pedidos pendentes
  - `/gerarpix` para gerar Pix manual
  - `/perfil`, `/rank`, `/sorteio`
  - `/clear`, `/lock`, `/unlock`
- **Tickets**
  - Abertura, atendimento e fechamento de tickets
  - Painel administrativo de tickets
- **Sorteios**
  - Criação, sorteio e finalização automática
- **Moderação e logs**
  - Registro de mensagens apagadas/editadas
  - Logs de ban, kick, unban e entrada/saída em calls
  - Bloqueio de frases configuráveis
- **Extras**
  - Alertas de restock
  - Auto-repost de mensagens
  - Atualização automática de mensagens de compra

## Estrutura

```
.
├── Comandos/          # Comandos de barra (slash commands)
├── Functions/         # Regras de negócio, pagamentos, entregas, UI
├── Lib/               # Biblioteca de QR Code
├── events/            # Eventos do Discord (painéis, checkout, moderação...)
├── handler/           # Carregamento de comandos e eventos
├── json/              # Configurações e dados padrão
├── schema/            # Estruturas auxiliares
├── config.example.json
├── index.js
└── package.json
```

## Requisitos

- Node.js 18 ou superior
- Um bot criado no [Discord Developer Portal](https://discord.com/developers/applications)
- Intents habilitadas no portal: **Server Members** e **Message Content**

## Instalação

1. Clone o repositório:

```bash
git clone https://github.com/nohalofyt/bot-vendas-noha-loft.git
cd bot-vendas-noha-loft
```

2. Instale as dependências:

```bash
npm install
```

3. Crie o arquivo de configuração:

```bash
cp config.example.json config.json
```

4. Edite o `config.json`:

```json
{
  "token": "SEU_TOKEN_DO_BOT",
  "dono": "SEU_ID_DO_DISCORD",
  "senha": "",
  "setdono": ""
}
```

5. Inicie o bot:

```bash
npm start
```

## Primeiros passos

1. Convide o bot para o seu servidor com as permissões necessárias.
2. Use `/painel` para abrir o painel de administração.
3. Cadastre seus produtos e estoques.
4. Configure o método de pagamento em **Painel → Pagamentos**.
5. Configure os canais e permissões em **Painel → Configurações**.

## Segurança

- O arquivo `config.json` contém o token do bot e **não deve ser publicado**.
- A pasta `data/` guarda dados locais de execução e também não é versionada.
- Nunca compartilhe seu token. Caso ele vaze, regenere no Discord Developer Portal.

## Aviso

Este projeto é disponibilizado para estudo e uso pessoal. Respeite os [Termos de Serviço do Discord](https://discord.com/terms) e as políticas dos provedores de pagamento utilizados.

## Licença

ISC — veja o arquivo [LICENSE](LICENSE).

---

Feito com ❤️ por **Noha Lofyt**
