-- Dados 100% fictícios para teste local.
-- Somente nomes e contatos inventados para teste.
-- Os logins de verdade são criados no Supabase Auth; aqui entram só empresas e catálogo.

insert into public.clientes (
  id, nome, codigo_erp, cidade, uf, nome_contato, email_contato, telefone_contato,
  status_acesso, ativo, observacao_interna, teste
) values
  (
    '11111111-1111-4111-8111-111111111111',
    'Cliente Fictício Alfa Ltda',
    'TESTE-A',
    'Cidade Exemplo',
    'SP',
    'Contato Alfa',
    'contato.alfa@exemplo.teste',
    '00000000001',
    'ativo',
    true,
    'Cliente de teste A',
    true
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    'Cliente Fictício Beta ME',
    'TESTE-B',
    'Cidade Modelo',
    'SP',
    'Contato Beta',
    'contato.beta@exemplo.teste',
    '00000000002',
    'ativo',
    true,
    'Cliente de teste B',
    true
  );

update public.clientes
   set limite_credito = 2500.00,
       condicao_pagamento_padrao = '30/60 dias',
       situacao_financeira = 'atencao'
 where id = '11111111-1111-4111-8111-111111111111';

update public.clientes
   set limite_credito = 8000.00,
       condicao_pagamento_padrao = '30 dias',
       situacao_financeira = 'regular'
 where id = '22222222-2222-4222-8222-222222222222';

insert into public.categorias (id, nome, ordem, ativa) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Portões', 1, true),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', 'Varais', 2, true),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3', 'Cercados', 3, true);

-- Produtos de exemplo no formato do ERP (Referencia, Descricao, Unidade).
-- Nomes comerciais fictícios. Alguns publicados, outros ainda em saneamento.
-- preco_balcao é fictício e deve ser substituído quando a tabela real chegar.
insert into public.produtos (
  id, referencia, descricao_erp, descricao_normalizada, nome_comercial,
  descricao_cliente, categoria_id, cor, unidade, multiplo_minimo,
  ativo, vendavel, publicado, status_saneamento, preco_balcao
) values
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbb001',
    'TESTE-324',
    'PORTAO EXPANSIVO MEDIO TESTE',
    'portao expansivo medio teste',
    'Portão expansivo médio branco',
    'Portão expansivo tamanho médio, cor branca.',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    'branco',
    'UNIDADE',
    1,
    true, true, true, 'saneado',
    189.90
  ),
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbb002',
    'TESTE-342',
    'VARAL MINI TESTE',
    'varal mini teste',
    'Varal mini branco',
    'Varal mini para uso interno.',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
    'branco',
    'UNIDADE',
    1,
    true, true, true, 'saneado',
    49.90
  ),
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbb003',
    'TESTE-343',
    'VARAL MINI PRETO TESTE',
    'varal mini preto teste',
    'Varal mini preto',
    'Varal mini na cor preta.',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
    'preto',
    'UNIDADE',
    5,
    true, true, true, 'saneado',
    54.90
  ),
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbb004',
    'TESTE-258',
    'CERCADO TESTE DUPLICADO',
    'cercado teste duplicado',
    null,
    null,
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3',
    'preto',
    'UNIDADE',
    1,
    true, true, false, 'pendente',
    320.00
  ),
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbb005',
    'TESTE-017',
    'ITEM INTERNO NAO VENDAVEL',
    'item interno nao vendavel',
    null,
    null,
    null,
    null,
    'UNIDADE',
    1,
    true, false, false, 'nao_vendavel',
    null
  );

-- Preços negociados fictícios e distintos para as duas empresas de teste.
-- Alfa: desconto no expansivo médio e no varal mini branco.
-- Beta: desconto no expansivo médio (valor diferente) e no varal mini preto.
insert into public.precos_cliente (
  id, cliente_id, produto_id, preco_negociado, ativo
) values
  (
    'cccccccc-cccc-4ccc-8ccc-ccccccccc001',
    '11111111-1111-4111-8111-111111111111',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbb001',
    169.90,
    true
  ),
  (
    'cccccccc-cccc-4ccc-8ccc-ccccccccc002',
    '11111111-1111-4111-8111-111111111111',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbb002',
    42.50,
    true
  ),
  (
    'cccccccc-cccc-4ccc-8ccc-ccccccccc003',
    '22222222-2222-4222-8222-222222222222',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbb001',
    179.90,
    true
  ),
  (
    'cccccccc-cccc-4ccc-8ccc-ccccccccc004',
    '22222222-2222-4222-8222-222222222222',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbb003',
    47.00,
    true
  );
