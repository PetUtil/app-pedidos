# App de pedidos da Pet Util

Sistema com duas áreas no mesmo projeto:

- `/portal`: área do cliente B2B (acesso somente por convite)
- `/painel`: área interna da equipe

Esta entrega é a **Parte 1**: base do projeto, banco de dados e regras de segurança (RLS). As telas completas entram nas próximas partes.

Todo pedido nasce no portal. Não há WhatsApp, canal secundário nem integração com o ERP Ferrari. O lançamento no ERP continua manual, fora do app.

## Requisitos

- Node.js 22 ou superior
- npm
- Conta/projeto Supabase da empresa (quando for ligar autenticação e banco)

## Como rodar localmente

```bash
npm install
cp .env.example .env.local
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000). A página inicial leva ao portal e ao painel.

Enquanto as chaves do Supabase não estiverem preenchidas, as páginas mínimas sobem mesmo assim. A conexão real entra nas próximas partes.

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Sobe o ambiente de desenvolvimento |
| `npm run build` | Gera a versão de produção |
| `npm run typecheck` | Confere os tipos TypeScript |
| `npm run lint` | Roda o lint |
| `npm test` | Roda os testes unitários (Vitest) |
| `npm run test:e2e` | Roda o Playwright (fluxos completos nas próximas partes) |

## Como aplicar as migrações no Supabase

1. Abra o projeto da empresa no painel do Supabase.
2. Vá em **SQL Editor**.
3. Execute, nesta ordem, os arquivos de `supabase/migrations/`:
   - `20261221180000_esquema_inicial.sql`
   - `20261221180100_funcoes_rls.sql`
   - `20261221180200_politicas_rls.sql`
4. Se quiser dados de teste, execute `supabase/seed.sql`. São só nomes fictícios.

Com a CLI do Supabase, no diretório do projeto:

```bash
npx supabase db reset
```

Isso aplica as migrações e o seed no banco local da CLI.

## Variáveis de ambiente

Use `.env.example` como modelo. Nunca commite chave real.

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (somente no servidor)

## Documentação da Parte 1

O resumo para aprovação do dono está em [`docs/parte-1-arquitetura-banco-rls.md`](docs/parte-1-arquitetura-banco-rls.md).
