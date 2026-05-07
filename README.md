# ProspectaLP — Prospecção Inteligente

Aplicação web para prospecção automática de leads locais via web scraping inteligente com IA.

## Stack

- **Frontend:** React + Vite
- **Backend:** Vercel Serverless Functions
- **Database:** Supabase (PostgreSQL)
- **AI:** Anthropic Claude API com Web Search

## Funcionalidades

- **Campanhas** — Crie campanhas por nicho + cidade/estado
- **Prospecção com IA** — Busca automática no Google via Claude + Web Search
- **Leads** — Tabela com filtros, score automático, temperatura (quente/morno/frio)
- **Lead Detail** — Informações completas, análise do site, alteração de status
- **Gerador de LP** — Prompt personalizado para criação de landing pages no Lovable
- **Export CSV** — Exporte seus leads filtrados
- **Contato Rápido** — WhatsApp e telefone direto na ficha do lead

## Deploy na Vercel

### 1. Clone e instale

```bash
git clone <seu-repo>
cd prospecta-lp
npm install
```

### 2. Configure variáveis de ambiente na Vercel

Vá em **Settings → Environment Variables** e adicione:

| Variável | Valor |
|---|---|
| `ANTHROPIC_API_KEY` | Sua chave da API Anthropic (sk-ant-...) |

### 3. Deploy

```bash
npx vercel --prod
```

Ou conecte o repositório GitHub diretamente na Vercel.

## Dev Local

```bash
npm install
npm run dev
```

Para testar a API local, crie um `.env.local`:

```
ANTHROPIC_API_KEY=sk-ant-...
```

## Estrutura

```
prospecta-lp/
├── api/
│   └── prospect.js      # Serverless function (Anthropic + Web Search)
├── public/
│   └── rocket.svg        # Favicon
├── src/
│   ├── App.jsx           # Aplicação principal
│   └── main.jsx          # Entry point
├── index.html
├── package.json
├── vite.config.js
├── vercel.json
└── README.md
```

## Licença

Privado — uso interno.
