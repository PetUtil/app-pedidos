# Parte 1 — Estrutura, banco e segurança

Este texto é para aprovação do dono. Não é preciso ser programador para ler.

## O que esta etapa entrega

A base do sistema: o projeto sobe, o banco está modelado e as regras de segurança estão escritas. As telas de pedido, aprovação e romaneio entram nas próximas partes.

## Como o sistema fica organizado

Há um único aplicativo, com duas portas:

- **Portal do cliente** (`/portal`): a revenda entra, vê o catálogo e faz o pedido.
- **Painel interno** (`/painel`): a equipe confere, aprova e acompanha a produção.

Pastas principais:

- `src/app/portal` e `src/app/painel`: as duas áreas
- `src/lib/supabase`: conexão com o banco e o login
- `src/lib/validacoes`: conferência dos dados digitados
- `supabase/migrations`: criação das tabelas e das regras de segurança
- `supabase/seed.sql`: dados fictícios para teste

## Tabelas criadas

| Tabela | Para que serve |
|---|---|
| `perfis` | Diz se a pessoa é dono, financeiro, produção, equipe ou cliente |
| `clientes` | Empresas que compram da Pet Util |
| `convites` | Link de acesso do cliente, com prazo e uso único |
| `produtos` | Catálogo. Sem preço e sem estoque |
| `pedidos` e `pedido_itens` | O pedido e as linhas escolhidas pelo cliente |
| `pedido_eventos` | Histórico do que aconteceu com cada pedido |
| `cargas`, `romaneios` e `romaneio_itens` | Agrupamento da carga e lista de expedição |

Também existem carrinho, categorias, configurações e uma trilha de auditoria interna.

## Fluxo do pedido

1. O cliente monta e envia o pedido no portal.
2. O Karlen confere no painel: **aprova**, **pede ajuste** ou **recusa com motivo**.
3. Se pedir ajuste, o cliente corrige e reenvia.
4. Fica um espaço reservado para liberação financeira. Por enquanto isso **não trava** o pedido.
5. O pedido aprovado gera a base para o Remerson lançar **na mão** no ERP Ferrari e emitir a nota lá. O app **não** fala com o ERP e **não** emite nota.
6. Depois o pedido vai para produção e separação, sai o **romaneio** (carga, cliente, itens, quantidades e volumes) e segue para o transporte.
7. O cliente acompanha o andamento no portal.

Status usados: rascunho, enviado, em validação, ajuste solicitado, aprovado, recusado, aguardando liberação financeira (opcional), expedido para produção, em produção/separação, expedido para transporte, cancelado.

## Como a segurança funciona

Cada pessoa entra com login. O banco guarda o papel dela.

A regra principal: **um cliente nunca vê pedido, carrinho ou dado de outro cliente**.

- O cliente só lê o que é da própria empresa.
- Produto só aparece no portal depois de revisado e publicado.
- O cliente não vê preço, estoque, prioridade de entrega nem comentário interno.
- Aprovar pedido é ação do dono.
- Marcar lançamento no ERP é ação do financeiro.
- Produção e romaneio ficam com o papel de produção (e o dono).
- Convite e catálogo ficam com o dono e a equipe.

Essas regras valem no banco, não só no botão da tela. Mesmo que alguém tente ler direto, o banco recusa.

## O que foi assumido da especificação

- Acesso do cliente **somente por convite** (sem cadastro aberto).
- Portal **sem preço e sem estoque**. O pedido fica sujeito à confirmação da Pet Util.
- Quem aprova o pedido do portal é o **Karlen**.
- Sem WhatsApp, sem canal secundário e sem a Lara.
- Sem envio automático de mensagem, e-mail ou WhatsApp.
- Só dados fictícios nos testes.

## O que pedimos agora

Aprovar esta base (pastas, tabelas, fluxo e regras de segurança) para seguir às telas do portal e do painel.
