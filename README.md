# App de pedidos da Pet Util

Sistema com duas áreas no mesmo projeto:

- `/portal`: área do cliente B2B (acesso somente por convite)
- `/painel`: área interna da equipe

Esta entrega é a **Parte 6**: módulo financeiro v1, com indicadores, liberação de pedidos, contas a receber e condição financeira interna do cliente.

Todo pedido nasce no portal. Não há WhatsApp, canal secundário nem integração com o ERP Ferrari. O lançamento no ERP continua manual, fora do app.

## Regras de preço (decidido em 21/12/2026)

- Cada produto tem um **preço de balcão**.
- Cada cliente pode ter um **preço negociado** por produto, definido pelo Karlen. O negociado prevalece.
- No portal, o cliente vê o próprio preço, o subtotal por item e o total do pedido.
- Um cliente nunca vê preço negociado nem pedido de outro cliente.
- Estoque continua oculto.
- Enquanto a tabela real não chega, o seed e o modo de teste usam **valores fictícios**.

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

Abra [http://localhost:3000/portal/entrar](http://localhost:3000/portal/entrar) para o cliente e [http://localhost:3000/painel](http://localhost:3000/painel) para a equipe.

Sem chaves reais do Supabase, o sistema entra em **modo de demonstração** com o banner “Ambiente de teste — dados fictícios”. O pedido enviado no portal aparece na hora na fila do painel. No painel, o banner troca o papel entre **dono (Karlen)**, **financeiro (Remerson)** e **produção (Carlos e Dú)**.

A fila de produção fica em `/painel/producao`. Ela mostra os pedidos aprovados na ordem urgente → alta → normal. Ao expedir e iniciar a separação, o status do cliente em `/portal/pedidos` muda na hora para **Em produção e separação**. O cliente não vê prioridade interna, observação interna, checklist nem dados do ERP.

Os romaneios ficam em `/painel/romaneios`. A produção e o dono agrupam pedidos já separados em uma carga (`ROM-0001`), conferem o resumo por produto e expedem para transporte. O financeiro consulta e imprime. Ao expedir a carga, cada pedido passa a **Expedido para transporte** no portal, sem mostrar transportadora, motorista, placa nem dados de outro cliente.

O financeiro fica em `/painel/financeiro`, só para **dono** e **financeiro**. Lá entram os indicadores, a fila `aguardando_liberacao_financeira`, a geração de parcelas, a baixa manual e o CSV para conferência com o ERP. Na aprovação, o Karlen escolhe aprovar direto ou enviar para liberação financeira. Limite, condição e situação do cliente são internos: o portal e a produção não leem esses campos.

Contas de teste do portal:

- `contato.alfa@exemplo.teste` / `Teste@1234`
- `contato.beta@exemplo.teste` / `Teste@1234`
- Convite válido de demonstração: `/portal/convite/demo-convite-valido`

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Sobe o ambiente de desenvolvimento |
| `npm run build` | Gera a versão de produção |
| `npm run typecheck` | Confere os tipos TypeScript |
| `npm run lint` | Roda o lint |
| `npm test` | Roda os testes unitários (Vitest) |
| `npm run test:e2e` | Roda o Playwright |

## Como aplicar as migrações no Supabase

1. Abra o projeto da empresa no painel do Supabase.
2. Vá em **SQL Editor**.
3. Execute, nesta ordem, os arquivos de `supabase/migrations/`:
   - `20261221180000_esquema_inicial.sql`
   - `20261221180100_funcoes_rls.sql`
   - `20261221180200_politicas_rls.sql`
   - `20261221190000_precos_rls.sql`
   - `20261221200000_painel_parte3.sql`
   - `20261221210000_producao_parte4.sql`
   - `20261222120000_romaneios_parte5.sql`
   - `20261222140000_financeiro_parte6.sql`
4. Se quiser dados de teste, execute `supabase/seed.sql`. São só nomes e preços fictícios.

Com a CLI do Supabase, no diretório do projeto:

```bash
npx supabase db reset
```

## Importação de planilhas

O módulo `src/lib/importacao/` lê CSV, `.xlsx` e `.xls` no formato da pasta Financeiro. No painel, a tela `/painel/catalogo` usa esse importador.

- Produtos: `Produto` ou `Referencia`, `Descrição`/`Descricao`, `Unidade`, e opcionalmente `Preço de venda (R$)`. Estoque e custo não vão para o portal.
- Clientes: aceita linha de título acima do cabeçalho, como no “Relatório de Cliente”. CPF/CNPJ, endereço, telefone e e-mail são ignorados no MVP.

A lista de produtos de referência está em `dados/produtos-erp-drive-limpo.csv`.

## Variáveis de ambiente

Use `.env.example` como modelo. Nunca commite chave real.

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (somente no servidor)
- `PORTAL_MODO_DEMO=true` para forçar o ambiente de teste

## Documentação

- Parte 1: [`docs/parte-1-arquitetura-banco-rls.md`](docs/parte-1-arquitetura-banco-rls.md)
