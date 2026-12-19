# Matriz de conformidade — mockups aprovados × telas reais

Fonte dos mockups: branch `mockups` (`docs/mockups/<tela>-desktop.webp` e `-mobile.webp`). Padrão codificado que vale por cima do mockup: fundo clean (E166, sem bege), cartões uniformes, grade par, ícone por comodidade, um botão cheio por tela, vocabulário da casa. Decisões posteriores ao mockup (E-números) prevalecem.

Estados: **Conforme** · **Corrigido** (PR mesclado) · **Corrigido — PR aberto** · **Parcial** · **Decisão pendente** · **Congelado** · **A conferir**.

Criada pela Pista A em 31/10 (não havia matriz no repositório); atualizar linha a linha a cada passada. Passada 2 (31/10, noite): cabeçalhos do painel, morador, perfil, conta, toggles e qualificação. Passada 3 (01/11–02/11, 390 e 1280): as 10 telas do cadastro elemento por elemento, as telas recentes (Meus anúncios, rascunho reaberto, página do proprietário, Agenda, Meus imóveis — #2146) e varredura de fundo bege, grade ímpar e cartões desiguais em 45 rotas públicas e do painel (sem achado novo; /buscar com 3 colunas ao lado do mapa fica para decisão de desenho). Onda 5 (02/11): E458 — menu público e /parceiros confrontados com `menu-publico` e `publico-parceiros` (sem desvio no escopo do E458; o que fica está anotado nas linhas). Passada 6 (04/11): os dois conceitos gerados que faltavam na matriz (`pouso-morador`, `setup-imovel`) confrontados com o real; o terceiro (`espelho-perfil`) é a linha `perfil-01-topo-espelho`. Passada 7 (04/11): as 13 linhas do admin conferidas em conteúdo (mockup × código, com o estilo do admin aprovado) — correções em #2501 (abas) e #2504 (capa nos anúncios); Serviços do morador fica para decisão (a tela lê uma tabela obsoleta desde a 0197). Passada 4 (02/11): área de toque de 44 px e largura de tablet (768) — home e /como-funciona (#2189), fim dos guias (#2191), lista de Visitas em grade par (#2193), 404 e perfil do proprietário (#2204), bairros da cidade no tablet (#2207) e cinco controles do cadastro (#2218); menus do painel (dono e morador, 390 e 1280) e as 26 rotas do painel a 768 sem achado.

| Tela (mockup) | Rota real | Estado | Prova / observação |
|---|---|---|---|
| `admin-agentes` | /admin/agentes | Conforme | Pista A (definido pela vigia em 01/11). Bloqueio (02/11): a tela real só abre com sessão de admin — o modo demonstração não tem admin e os prints do CI não são lidos pela Pista A (o link do artefato carrega credencial). O mockup é anterior ao estilo do admin aprovado depois (barra lateral verde; vocabulário fora da casa: "Reservas", "Hóspedes", "Check-in") — conferir por ele só o conteúdo, com o estilo do admin aprovado (pílula branca com texto colorido, sem fundos coloridos). Precisa de uma sessão de admin de teste ou de prints do laboratório entregues à Pista A. Passada 5 (04/11): a tela entra na varredura com sessão do laboratório — T838 (`t838-varredura-matriz-bloqueadas.spec.ts`: as seis classes da varredura, vocabulário da casa e um botão cheio por tela, 390 e 1280; relatório e prints em `tests/laboratorio/saida/varredura-matriz/`). O estado muda conforme o resultado do lab-critico deste PR. Resultado do lab-critico do #2435: passou (sem achado nas seis classes, no vocabulário nem no botão cheio). Passada 7 (04/11, conteúdo × mockup pelo código, estilo do admin aprovado): Rede ao vivo, Aprovações (a fila de tarefas) e Diário de bordo (as entregas) como abas, com os três contadores do Prompt 29 — cobre e amplia o mockup; aba ativa já sem fundo colorido. |
| `admin-anuncios` | /admin/anuncios | Corrigido | Pista A (definido pela vigia em 01/11). Bloqueio (02/11): a tela real só abre com sessão de admin — o modo demonstração não tem admin e os prints do CI não são lidos pela Pista A (o link do artefato carrega credencial). O mockup é anterior ao estilo do admin aprovado depois (barra lateral verde; vocabulário fora da casa: "Reservas", "Hóspedes", "Check-in") — conferir por ele só o conteúdo, com o estilo do admin aprovado (pílula branca com texto colorido, sem fundos coloridos). Precisa de uma sessão de admin de teste ou de prints do laboratório entregues à Pista A. Passada 5 (04/11): a tela entra na varredura com sessão do laboratório — T838 (`t838-varredura-matriz-bloqueadas.spec.ts`: as seis classes da varredura, vocabulário da casa e um botão cheio por tela, 390 e 1280; relatório e prints em `tests/laboratorio/saida/varredura-matriz/`). O estado muda conforme o resultado do lab-critico deste PR. Resultado do lab-critico do #2435: passou (sem achado nas seis classes, no vocabulário nem no botão cheio). Passada 7 (04/11, conteúdo × mockup pelo código, estilo do admin aprovado): a lista não tinha a foto de capa do mockup → #2504 mesclado, com o complemento #2515 (capa real em cada linha, ou o espaço sem foto; só a ordem 0, em lotes). "Novo anúncio", busca livre e paginação não entram: o admin não cria anúncio e os filtros reais cobrem a busca. |
| `admin-atendimento` | /admin/atendimento | Corrigido | Pista A (definido pela vigia em 01/11). Bloqueio (02/11): a tela real só abre com sessão de admin — o modo demonstração não tem admin e os prints do CI não são lidos pela Pista A (o link do artefato carrega credencial). O mockup é anterior ao estilo do admin aprovado depois (barra lateral verde; vocabulário fora da casa: "Reservas", "Hóspedes", "Check-in") — conferir por ele só o conteúdo, com o estilo do admin aprovado (pílula branca com texto colorido, sem fundos coloridos). Precisa de uma sessão de admin de teste ou de prints do laboratório entregues à Pista A. Passada 5 (04/11): a tela entra na varredura com sessão do laboratório — T838 (`t838-varredura-matriz-bloqueadas.spec.ts`: as seis classes da varredura, vocabulário da casa e um botão cheio por tela, 390 e 1280; relatório e prints em `tests/laboratorio/saida/varredura-matriz/`). O estado muda conforme o resultado do lab-critico deste PR. Resultado do lab-critico do #2435: passou (sem achado nas seis classes, no vocabulário nem no botão cheio). Passada 7 (04/11, conteúdo × mockup pelo código, estilo do admin aprovado): chamados por prioridade e prazo, com a ação de cada um — conteúdo conforme; a aba ativa pintada de verde cheio → pílula branca (#2501). Foto de capa e "hóspedes" do mockup ficam fora (estilo do admin; vocabulário da casa). |
| `admin-avaliadores` | /admin/avaliadores | Corrigido | Pista A (definido pela vigia em 01/11). Bloqueio (02/11): a tela real só abre com sessão de admin — o modo demonstração não tem admin e os prints do CI não são lidos pela Pista A (o link do artefato carrega credencial). O mockup é anterior ao estilo do admin aprovado depois (barra lateral verde; vocabulário fora da casa: "Reservas", "Hóspedes", "Check-in") — conferir por ele só o conteúdo, com o estilo do admin aprovado (pílula branca com texto colorido, sem fundos coloridos). Precisa de uma sessão de admin de teste ou de prints do laboratório entregues à Pista A. Passada 5 (04/11): a tela entra na varredura com sessão do laboratório — T838 (`t838-varredura-matriz-bloqueadas.spec.ts`: as seis classes da varredura, vocabulário da casa e um botão cheio por tela, 390 e 1280; relatório e prints em `tests/laboratorio/saida/varredura-matriz/`). O estado muda conforme o resultado do lab-critico deste PR. Resultado do T838 no lab-critico do #2435: dois botões cheios ("Abrir verificação" e "Salvar valor") a 390 e 1280; "Salvar valor" passa ao contorno (guarda admin-avaliadores-um-primario.test.ts). Sem outro achado nas seis classes nem no vocabulário. Passada 7 (04/11, conteúdo × mockup pelo código, estilo do admin aprovado): #2439 mesclado (um botão cheio por tela). |
| `admin-destinos` | /admin/destinos | Conforme | Pista A (definido pela vigia em 01/11). Bloqueio (02/11): a tela real só abre com sessão de admin — o modo demonstração não tem admin e os prints do CI não são lidos pela Pista A (o link do artefato carrega credencial). O mockup é anterior ao estilo do admin aprovado depois (barra lateral verde; vocabulário fora da casa: "Reservas", "Hóspedes", "Check-in") — conferir por ele só o conteúdo, com o estilo do admin aprovado (pílula branca com texto colorido, sem fundos coloridos). Precisa de uma sessão de admin de teste ou de prints do laboratório entregues à Pista A. Passada 5 (04/11): a tela entra na varredura com sessão do laboratório — T838 (`t838-varredura-matriz-bloqueadas.spec.ts`: as seis classes da varredura, vocabulário da casa e um botão cheio por tela, 390 e 1280; relatório e prints em `tests/laboratorio/saida/varredura-matriz/`). O estado muda conforme o resultado do lab-critico deste PR. Resultado do lab-critico do #2435: passou (sem achado nas seis classes, no vocabulário nem no botão cheio). Passada 7 (04/11, conteúdo × mockup pelo código, estilo do admin aprovado): lista com nome, local e estado, cadastro e a fila de locais pedidos (cobre a nota do mockup sobre endereços pessoais). |
| `admin-documentos` | /admin/documentos | Corrigido | Pista A (definido pela vigia em 01/11). Bloqueio (02/11): a tela real só abre com sessão de admin — o modo demonstração não tem admin e os prints do CI não são lidos pela Pista A (o link do artefato carrega credencial). O mockup é anterior ao estilo do admin aprovado depois (barra lateral verde; vocabulário fora da casa: "Reservas", "Hóspedes", "Check-in") — conferir por ele só o conteúdo, com o estilo do admin aprovado (pílula branca com texto colorido, sem fundos coloridos). Precisa de uma sessão de admin de teste ou de prints do laboratório entregues à Pista A. Passada 5 (04/11): a tela entra na varredura com sessão do laboratório — T838 (`t838-varredura-matriz-bloqueadas.spec.ts`: as seis classes da varredura, vocabulário da casa e um botão cheio por tela, 390 e 1280; relatório e prints em `tests/laboratorio/saida/varredura-matriz/`). O estado muda conforme o resultado do lab-critico deste PR. Resultado do lab-critico do #2435: passou (sem achado nas seis classes, no vocabulário nem no botão cheio). Passada 7 (04/11, conteúdo × mockup pelo código, estilo do admin aprovado): fila de conferência com tipo, imóvel, estado e a ação de revisar — conforme; as abas (Fila · Emitidos e as da fila) tinham ativo verde e inativo sage → pílula branca (#2501). "Exportar" não entra (dado sensível: decisão). |
| `admin-manutencao` | /admin/manutencao | Conforme | Pista A (definido pela vigia em 01/11). Bloqueio (02/11): a tela real só abre com sessão de admin — o modo demonstração não tem admin e os prints do CI não são lidos pela Pista A (o link do artefato carrega credencial). O mockup é anterior ao estilo do admin aprovado depois (barra lateral verde; vocabulário fora da casa: "Reservas", "Hóspedes", "Check-in") — conferir por ele só o conteúdo, com o estilo do admin aprovado (pílula branca com texto colorido, sem fundos coloridos). Precisa de uma sessão de admin de teste ou de prints do laboratório entregues à Pista A. Passada 5 (04/11): a tela entra na varredura com sessão do laboratório — T838 (`t838-varredura-matriz-bloqueadas.spec.ts`: as seis classes da varredura, vocabulário da casa e um botão cheio por tela, 390 e 1280; relatório e prints em `tests/laboratorio/saida/varredura-matriz/`). O estado muda conforme o resultado do lab-critico deste PR. Resultado do lab-critico do #2435: passou (sem achado nas seis classes, no vocabulário nem no botão cheio). Passada 7 (04/11, conteúdo × mockup pelo código, estilo do admin aprovado): imóvel, categoria, prioridade, estado e prazo de solução por solicitação. O "Ver detalhes" do mockup pediria uma página de detalhe do chamado no admin, que não existe (funcionalidade, não ajuste visual). |
| `admin-moderar` | /admin/pedidos (e /admin/moderacao/ofensas) | Conforme | Pista A (definido pela vigia em 01/11). Bloqueio (02/11): a tela real só abre com sessão de admin — o modo demonstração não tem admin e os prints do CI não são lidos pela Pista A (o link do artefato carrega credencial). O mockup é anterior ao estilo do admin aprovado depois (barra lateral verde; vocabulário fora da casa: "Reservas", "Hóspedes", "Check-in") — conferir por ele só o conteúdo, com o estilo do admin aprovado (pílula branca com texto colorido, sem fundos coloridos). Precisa de uma sessão de admin de teste ou de prints do laboratório entregues à Pista A. Passada 5 (04/11): a tela entra na varredura com sessão do laboratório — T838 (`t838-varredura-matriz-bloqueadas.spec.ts`: as seis classes da varredura, vocabulário da casa e um botão cheio por tela, 390 e 1280; relatório e prints em `tests/laboratorio/saida/varredura-matriz/`). O estado muda conforme o resultado do lab-critico deste PR. Resultado do lab-critico do #2435: passou (sem achado nas seis classes, no vocabulário nem no botão cheio). Passada 7 (04/11, conteúdo × mockup pelo código, estilo do admin aprovado): a rota real é /admin/pedidos (moderação dos pedidos de moradia; /admin/moderacao/ofensas é a fila de mensagens ofensivas). Morador, entrada, faixa e selos presentes; o modelo é moderação depois (ocultar com motivo), não o "Aprovar antes" do mockup — decisão de produto. Abas e selo "ok" com fundo sage → pílula branca (#2501). |
| `admin-pendencias` | /admin/pendencias | Conforme | Pista A (definido pela vigia em 01/11). Bloqueio (02/11): a tela real só abre com sessão de admin — o modo demonstração não tem admin e os prints do CI não são lidos pela Pista A (o link do artefato carrega credencial). O mockup é anterior ao estilo do admin aprovado depois (barra lateral verde; vocabulário fora da casa: "Reservas", "Hóspedes", "Check-in") — conferir por ele só o conteúdo, com o estilo do admin aprovado (pílula branca com texto colorido, sem fundos coloridos). Precisa de uma sessão de admin de teste ou de prints do laboratório entregues à Pista A. Passada 5 (04/11): a tela entra na varredura com sessão do laboratório — T838 (`t838-varredura-matriz-bloqueadas.spec.ts`: as seis classes da varredura, vocabulário da casa e um botão cheio por tela, 390 e 1280; relatório e prints em `tests/laboratorio/saida/varredura-matriz/`). O estado muda conforme o resultado do lab-critico deste PR. Resultado do lab-critico do #2435: passou (sem achado nas seis classes, no vocabulário nem no botão cheio). Passada 7 (04/11, conteúdo × mockup pelo código, estilo do admin aprovado): a fila única do Adendo 59.1 / E330 (gravidade, prazo, idade e a ação em um toque) substitui os quatro cartões e a foto do mockup — decisão posterior. |
| `admin-publicamos` | /admin/publicamos | Conforme | Pista A (definido pela vigia em 01/11). Bloqueio (02/11): a tela real só abre com sessão de admin — o modo demonstração não tem admin e os prints do CI não são lidos pela Pista A (o link do artefato carrega credencial). O mockup é anterior ao estilo do admin aprovado depois (barra lateral verde; vocabulário fora da casa: "Reservas", "Hóspedes", "Check-in") — conferir por ele só o conteúdo, com o estilo do admin aprovado (pílula branca com texto colorido, sem fundos coloridos). Precisa de uma sessão de admin de teste ou de prints do laboratório entregues à Pista A. Passada 5 (04/11): a tela entra na varredura com sessão do laboratório — T838 (`t838-varredura-matriz-bloqueadas.spec.ts`: as seis classes da varredura, vocabulário da casa e um botão cheio por tela, 390 e 1280; relatório e prints em `tests/laboratorio/saida/varredura-matriz/`). O estado muda conforme o resultado do lab-critico deste PR. Resultado do lab-critico do #2435: passou (sem achado nas seis classes, no vocabulário nem no botão cheio). Passada 7 (04/11, conteúdo × mockup pelo código, estilo do admin aprovado): fila com dono, fotos enviadas, estado (selo branco) e a próxima etapa. |
| `admin-servicos` | /admin/servicos | Decisão pendente | Pista A (definido pela vigia em 01/11). Bloqueio (02/11): a tela real só abre com sessão de admin — o modo demonstração não tem admin e os prints do CI não são lidos pela Pista A (o link do artefato carrega credencial). O mockup é anterior ao estilo do admin aprovado depois (barra lateral verde; vocabulário fora da casa: "Reservas", "Hóspedes", "Check-in") — conferir por ele só o conteúdo, com o estilo do admin aprovado (pílula branca com texto colorido, sem fundos coloridos). Precisa de uma sessão de admin de teste ou de prints do laboratório entregues à Pista A. Passada 5 (04/11): a tela entra na varredura com sessão do laboratório — T838 (`t838-varredura-matriz-bloqueadas.spec.ts`: as seis classes da varredura, vocabulário da casa e um botão cheio por tela, 390 e 1280; relatório e prints em `tests/laboratorio/saida/varredura-matriz/`). O estado muda conforme o resultado do lab-critico deste PR. Resultado do lab-critico do #2435: passou (sem achado nas seis classes, no vocabulário nem no botão cheio). Passada 7 (04/11, conteúdo × mockup pelo código, estilo do admin aprovado): faltava o imóvel de cada pedido, mas a tela lê `servicos_pedidos`, OBSOLETA desde a 0197 (substituída por `parceiro_pedidos`; "nada novo lê ou grava") — o lab-critico do #2507 mostrou que o pedido nem aparece. O #2507 entrou na main antes de ser fechado e foi revertido pelo PR de reversão de 05/11 (a leitura do imóvel em `servicos_pedidos` e o t852 saem): o ajuste certo é apontar Serviços do morador para `parceiro_pedidos` (fonte de dados, não conformidade visual). |
| `admin-usuarios` | /admin/usuarios | Conforme | Pista A (definido pela vigia em 01/11). Bloqueio (02/11): a tela real só abre com sessão de admin — o modo demonstração não tem admin e os prints do CI não são lidos pela Pista A (o link do artefato carrega credencial). O mockup é anterior ao estilo do admin aprovado depois (barra lateral verde; vocabulário fora da casa: "Reservas", "Hóspedes", "Check-in") — conferir por ele só o conteúdo, com o estilo do admin aprovado (pílula branca com texto colorido, sem fundos coloridos). Precisa de uma sessão de admin de teste ou de prints do laboratório entregues à Pista A. Passada 5 (04/11): a tela entra na varredura com sessão do laboratório — T838 (`t838-varredura-matriz-bloqueadas.spec.ts`: as seis classes da varredura, vocabulário da casa e um botão cheio por tela, 390 e 1280; relatório e prints em `tests/laboratorio/saida/varredura-matriz/`). O estado muda conforme o resultado do lab-critico deste PR. Resultado do lab-critico do #2435: passou (sem achado nas seis classes, no vocabulário nem no botão cheio). Passada 7 (04/11, conteúdo × mockup pelo código, estilo do admin aprovado): busca por nome, papel, identidade e contas de teste à parte. "Exportar" e "Novo usuário" não entram (dado pessoal e criação de conta pelo admin: decisão). |
| `admin-visao-geral` | /admin/visao-geral | Conforme | Pista A (definido pela vigia em 01/11). Bloqueio (02/11): a tela real só abre com sessão de admin — o modo demonstração não tem admin e os prints do CI não são lidos pela Pista A (o link do artefato carrega credencial). O mockup é anterior ao estilo do admin aprovado depois (barra lateral verde; vocabulário fora da casa: "Reservas", "Hóspedes", "Check-in") — conferir por ele só o conteúdo, com o estilo do admin aprovado (pílula branca com texto colorido, sem fundos coloridos). Precisa de uma sessão de admin de teste ou de prints do laboratório entregues à Pista A. Passada 5 (04/11): a tela entra na varredura com sessão do laboratório — T838 (`t838-varredura-matriz-bloqueadas.spec.ts`: as seis classes da varredura, vocabulário da casa e um botão cheio por tela, 390 e 1280; relatório e prints em `tests/laboratorio/saida/varredura-matriz/`). O estado muda conforme o resultado do lab-critico deste PR. Resultado do lab-critico do #2435: passou (sem achado nas seis classes, no vocabulário nem no botão cheio). Passada 7 (04/11, conteúdo × mockup pelo código, estilo do admin aprovado): os quatro números (rótulos mais precisos de decisões posteriores), Precisa da sua atenção, Atividade recente e a nota das contas de teste. |
| `ajuda-central` | /ajuda | Conforme | #1699 (vocabulário), E84; #1711 (FAQPage em português). Passada fina 01/11: títulos dos temas e das seções em verde (mockup). Passada 9 (05/11, modo demonstração, 390 e 1280): sem rolagem lateral, um botão cheio ("Falar com a Viva"), um h1, sem fundo bege. |
| `ajuda-privacidade` | /privacidade | Congelado | Texto aprovado — não mexer até o parecer jurídico. Passada 9 (05/11, modo demonstração, 390 e 1280): "inquilino(s)" aparece no texto jurídico; fica como está: tela congelada, texto jurídico. |
| `ajuda-termos` | /termos | Congelado | Texto aprovado — não mexer até o parecer jurídico. Passada 9 (05/11, modo demonstração, 390 e 1280): "inquilinos" aparece no texto jurídico ("Verificação de inquilinos (em breve)"); fica como está: tela congelada, texto jurídico. |
| `busca-card` | /buscar | Conforme | #1698 (bairro não espremido pelo selo). Passada fina 01/11: o lugar da contagem em verde. Fica: chip selecionado em tinta (regra do Prompt 40, com teste) e o cartão sem caixa (PropertyCard único). Passada 9 (05/11, modo demonstração, 390 e 1280): sem rolagem lateral, nenhum botão cheio na página; a 1280 a lista ao lado do mapa tem 3 colunas e a última linha pode ficar incompleta (16 resultados no demo) — a mesma decisão de desenho já anotada na passada 3. Passada 21 (06/11): selos do cartão pelo E626 (#2829) — nível em palavra e cor, pílula de símbolos; conferido nos 10 cartões da busca e da cidade, 390 e 1280. |
| `cabecalho-agenda` | cabeçalho de /dashboard/agenda | Decisão pendente | Passada 2 (31/10, 1280): o mockup tem barra lateral verde, fundo bege e foto grande no topo de cada tela do painel; o real segue o painel aprovado depois (topo com abas, fundo clean, sem foto). Pôr foto no topo de todas as telas do painel é decisão de desenho — com o Muse. Conteúdo de cada tela conferido sem defeito visual. |
| `cabecalho-ajuda` | cabeçalho de /dashboard/conta/ajuda | Decisão pendente | Passada 2 (31/10, 1280): o mockup tem barra lateral verde, fundo bege e foto grande no topo de cada tela do painel; o real segue o painel aprovado depois (topo com abas, fundo clean, sem foto). Pôr foto no topo de todas as telas do painel é decisão de desenho — com o Muse. Conteúdo de cada tela conferido sem defeito visual. |
| `cabecalho-anuncios` | cabeçalho de /dashboard/imoveis | Decisão pendente | Mockup antigo (barra lateral, foto no topo, grade de 3); real é a lista aprovada depois, cartões uniformes em #1724. Mesma decisão dos demais cabeçalhos. |
| `cabecalho-caucao` | cabeçalho de /dashboard/caucao | Decisão pendente | Passada 2 (31/10, 1280): o mockup tem barra lateral verde, fundo bege e foto grande no topo de cada tela do painel; o real segue o painel aprovado depois (topo com abas, fundo clean, sem foto). Pôr foto no topo de todas as telas do painel é decisão de desenho — com o Muse. Conteúdo de cada tela conferido sem defeito visual. |
| `cabecalho-conferencia` | cabeçalho de /dashboard/conferencia | Decisão pendente | Passada 2 (31/10, 1280): o mockup tem barra lateral verde, fundo bege e foto grande no topo de cada tela do painel; o real segue o painel aprovado depois (topo com abas, fundo clean, sem foto). Pôr foto no topo de todas as telas do painel é decisão de desenho — com o Muse. Conteúdo de cada tela conferido sem defeito visual. |
| `cabecalho-contratos` | cabeçalho de /dashboard/contratos | Decisão pendente | Passada 2 (31/10, 1280): o mockup tem barra lateral verde, fundo bege e foto grande no topo de cada tela do painel; o real segue o painel aprovado depois (topo com abas, fundo clean, sem foto). Pôr foto no topo de todas as telas do painel é decisão de desenho — com o Muse. Conteúdo de cada tela conferido sem defeito visual. |
| `cabecalho-fechamento` | cabeçalho de /dashboard/fechamento | Decisão pendente | Passada 2 (31/10, 1280): o mockup tem barra lateral verde, fundo bege e foto grande no topo de cada tela do painel; o real segue o painel aprovado depois (topo com abas, fundo clean, sem foto). Pôr foto no topo de todas as telas do painel é decisão de desenho — com o Muse. Conteúdo de cada tela conferido sem defeito visual. |
| `cabecalho-ferramentas` | cabeçalho de /dashboard/ferramentas | Decisão pendente | Passada 2 (31/10, 1280): o mockup tem barra lateral verde, fundo bege e foto grande no topo de cada tela do painel; o real segue o painel aprovado depois (topo com abas, fundo clean, sem foto). Pôr foto no topo de todas as telas do painel é decisão de desenho — com o Muse. Conteúdo de cada tela conferido sem defeito visual. |
| `cabecalho-interessados` | cabeçalho de /dashboard/leads | Decisão pendente | Passada 2 (31/10, 1280): o mockup tem barra lateral verde, fundo bege e foto grande no topo de cada tela do painel; o real segue o painel aprovado depois (topo com abas, fundo clean, sem foto). Pôr foto no topo de todas as telas do painel é decisão de desenho — com o Muse. Conteúdo de cada tela conferido sem defeito visual. |
| `cabecalho-orcamentos` | cabeçalho de /dashboard/orcamentos | Decisão pendente | Passada 2 (31/10, 1280): o mockup tem barra lateral verde, fundo bege e foto grande no topo de cada tela do painel; o real segue o painel aprovado depois (topo com abas, fundo clean, sem foto). Pôr foto no topo de todas as telas do painel é decisão de desenho — com o Muse. Conteúdo de cada tela conferido sem defeito visual. |
| `cabecalho-pedidos` | cabeçalho de /dashboard/pedidos | Decisão pendente | Passada 2 (31/10, 1280): o mockup tem barra lateral verde, fundo bege e foto grande no topo de cada tela do painel; o real segue o painel aprovado depois (topo com abas, fundo clean, sem foto). Pôr foto no topo de todas as telas do painel é decisão de desenho — com o Muse. Conteúdo de cada tela conferido sem defeito visual. |
| `cabecalho-recibos` | cabeçalho de /dashboard/recibos | Decisão pendente | Passada 2 (31/10, 1280): o mockup tem barra lateral verde, fundo bege e foto grande no topo de cada tela do painel; o real segue o painel aprovado depois (topo com abas, fundo clean, sem foto). Pôr foto no topo de todas as telas do painel é decisão de desenho — com o Muse. Conteúdo de cada tela conferido sem defeito visual. |
| `cabecalho-roi` | cabeçalho de /dashboard/roi-imovel | Decisão pendente | Como os demais cabeçalhos; além disso, /dashboard/roi-imovel leva ao Simulador do imóvel (E294 juntou simulador e ROI num cálculo só, #1715). |
| `cabecalho-simulador` | cabeçalho de /dashboard/simulador | Decisão pendente | Passada 2 (31/10, 1280): o mockup tem barra lateral verde, fundo bege e foto grande no topo de cada tela do painel; o real segue o painel aprovado depois (topo com abas, fundo clean, sem foto). Pôr foto no topo de todas as telas do painel é decisão de desenho — com o Muse. Conteúdo de cada tela conferido sem defeito visual. |
| `cabecalho-tributacao` | cabeçalho de /dashboard/tributacao | Decisão pendente | Passada 2 (31/10, 1280): o mockup tem barra lateral verde, fundo bege e foto grande no topo de cada tela do painel; o real segue o painel aprovado depois (topo com abas, fundo clean, sem foto). Pôr foto no topo de todas as telas do painel é decisão de desenho — com o Muse. Conteúdo de cada tela conferido sem defeito visual. |
| `cadastro-imovel-01-tipo` | /dashboard/imoveis/novo?etapa=tipo | Conforme | Segue E87 (9 tipos em carrossel). Passada 3 (01/11, 390 e 1280): subtítulo nos cartões de tipo (mockup do celular) fica de fora — o mockup traz 2 de 9 e escrever os outros seria texto inventado; decisão de texto com o Muse. |
| `cadastro-imovel-02-fotos` | /dashboard/imoveis/novo?etapa=fotos | Conforme | Exige 8 fotos (MIN_FOTOS); vídeo e IA além do mockup. |
| `cadastro-imovel-03-endereco` | /dashboard/imoveis/novo?etapa=endereco | Corrigido | Mapa do bairro aparece com o endereço preenchido. E429 (#2147, 02/11): bairro com nome de estado ("Minas Gerais", bairro oficial de Uberlândia) não é erro; o bairro do CEP é autoritativo. Fica como está: endereço em campos (CEP, rua, número, bairro) em vez do campo único do mockup — preenchido pelo CEP, decisão anterior. Mesclado no #2147. |
| `cadastro-imovel-04-detalhes` | /dashboard/imoveis/novo?etapa=detalhes | Corrigido; resto em decisão | #2118 (título "Características do imóvel" e o lembrete "Você pode revisar e editar depois"). Segue em decisão: "Comodidades principais" (atalho para o Passo 5) e ícone por contador no celular. |
| `cadastro-imovel-05-comodidades` | /dashboard/imoveis/novo?etapa=comodidades | Corrigido | #1717 (ícone nos cartões do Pronto para trabalhar); #2115 (um ícone por comodidade — 3 pares repetidos). Fica como está: grade par da casa (o ímpar ocupa a linha) e lista de 1 coluna no celular. |
| `cadastro-imovel-06-regras` | /dashboard/imoveis/novo?etapa=regras | Corrigido | #1716 (silêncio, visitas, festas e outras regras no passo); #2116 (ícone em cada regra, como no mockup); #2123/#2126 (contador "N/280" igual aos outros). |
| `cadastro-imovel-07-descricao` | /dashboard/imoveis/novo?etapa=descricao | Decisão pendente | Passada 3 (01/11): o mockup tem a linha de chips "Destaques" abaixo da descrição — funcionalidade nova, decisão com o Muse. Resto conforme. |
| `cadastro-imovel-08-preco` | /dashboard/imoveis/novo?etapa=preco | Conforme | Total do mês aparece com valor (calcularTudoIncluido). Passada 3 (01/11): chips selecionados em verde cheio ficam (padrão E193 do assistente inteiro; não são botão de ação). |
| `cadastro-imovel-09-disponibilidade` | /dashboard/imoveis/novo?etapa=disponibilidade | Corrigido; resto em decisão | Calendário aparece com o rascunho salvo. #2121 ("Resumo: Disponível … · Mínimo N dias" na prévia). Em decisão: estadia mínima em +/− (o real usa chips 30/60/90/180 dias). |
| `cadastro-imovel-10-revisao` | /dashboard/imoveis/novo?etapa=revisao | Corrigido | #1718 (motivo do Publicar inteiro); #2114 ("proprietário", nunca "anfitrião", no convite de foto). Em decisão: no celular, o mockup põe a prévia do anúncio acima do checklist. |
| `conta-seguranca` | /dashboard/conta/seguranca | Não conforme | Varredura 31/10 (1280). Pista 4, ronda 1 (12/12): ver a secção "Pista 4 — ronda 1". |
| `conta-verificacao` | /dashboard/verificacao | Conforme | Passada 2 (390): título, frase e o fluxo de verificação. |
| `imovel-cta` | /imoveis/[id] | Conforme, com observação | #1668/#1688. Observação para decisão: a 1280, logado, o flutuante "Fale com a Viva" fica à esquerda e passa sobre o texto da coluna ao rolar (regra do CSS para não cobrir o cartão de preço). Passada 9 (05/11, modo demonstração, 390 e 1280): um botão cheio ("Pedir para morar"); regras da estadia com 7 cartões em 2 colunas: o último ocupa a linha inteira (sem buraco); comodidades e trabalho são listas com ícone (E313), não cartões. |
| `menu-publico` | topo público (todas) | Conforme | MS-1/PUBLICO-A (#1550, #1637); guarda topo-publico-ms1.test.ts. Onda 5 (02/11, E458 #2377): o mockup é anterior ao E176 e ao E458 ("Para proprietários" no lugar de "Anunciar", sem "Parceiros"); vale a lista aprovada — Imóveis · Anunciar · Empresas · Parceiros · Fale com a Viva. No computador, conforme ao mockup: links à esquerda, "Fale com a Viva" em texto e "Entrar" como único botão cheio à direita, numa linha só em 1024/1280/1536 (logado, deslogado e com o seletor de idioma; folga mínima de 130 px). Guarda: e458-parceiros-menu.test.ts e T831. Fica (fora do E458): no celular o mockup mostra "Entrar" ao lado do ☰; no real ele fica dentro do menu aberto, como fixado pelo E176/MS-1 (T489/T669). E555 (04/11, pacote Planos): "Planos" (→ /planos, que leva a /precos) entra entre Parceiros e Fale com a Viva — 6 destinos, numa linha só em 1024/1280/1536 (T831/T837); guarda e555-planos-portas.test.ts. Passada 8 (05/11, 390 e 1280, chave PRECOS_VISIVEL desligada): topo com os 5 destinos do E458 — Imóveis · Anunciar · Empresas · Parceiros · Fale com a Viva (+ Entrar); "Planos" fora (E563, #2524); rodapé sem "Preços". T669 verde. |
| `morador-estadia` | /dashboard/estadia/[id] | Conforme, com observação | Abas Estadia · Contrato · Solicitações · Serviços como no mockup; foto do imóvel no topo da estadia só com estadia real (demonstração sem estadia). |
| `morador-favoritos` | /dashboard/favoritos | Conforme, com observação | Passada 2 (390): abas Buscar · Favoritos · Buscas salvas no padrão do painel; o mockup tem foto grande no topo (mesma decisão dos cabeçalhos). |
| `morador-home` | /dashboard (morador) | Conforme, com observação | Comparado em 01/11: é a variante com estadia ativa (estadia + checklist de entrada + mensagens). O real cobre com o cartão da estadia (CartaoEstadias) e a tela /dashboard/estadia; fundo bege, barra verde e o vocabulário do mockup ("reserva", "anfitrião") são anteriores ao padrão da casa e não entram. |
| `morador-inicio` | /dashboard (morador) | Corrigido | Comparado em 01/11 (390 e 1280): entra o "Peça na Viva" (Publicar pedido de moradia · Pedir um serviço, textos aprovados do Início do dono); os recomendados viram o cartão com foto da busca em grade par (2/4) com "Ver todos"; "Salve seus favoritos" só sem favoritos. Não entram: "Olá, Lucas" no lugar do título de decisões (decisão do Prompt 43/E167) e "Continue sua busca · últimos bairros vistos" (não há histórico de bairros vistos para mostrar). Lab t761. Mesclado no #1794. |
| `morador-mensagens` | /dashboard/mensagens | Não conforme | Passada 2 (390): lista com filtros e aviso de segurança; a conversa aberta segue o mesmo cabeçalho do mockup. Pista 4, ronda 1 (12/12): ver a secção "Pista 4 — ronda 1". |
| `morador-pedidos` | /dashboard/pedidos | Conforme, com observação | Passada 2 (390): "Meus pedidos de moradia" com abas; foto no topo do mockup = mesma decisão dos cabeçalhos. |
| `morador-pedir` | /pedidos/novo | Conforme | /pedidos/novo (formulário em cartões, um botão cheio). Passada 9 (05/11, modo demonstração, 390 e 1280): um botão cheio ("Publicar pedido"); "Precisa de" com 5 opções em 2 colunas: a última ocupa a linha inteira. |
| `morador-servico` | /dashboard/servicos | Conferido sem achado | Serviços com foto por categoria, grade de 6. |
| `pagina-fale-com-a-viva` | /ajuda/fale-com-a-viva | Conforme | Banner com foto e título (padrão das institucionais). Passada 9 (05/11, modo demonstração, 390 e 1280): sem rolagem lateral, um botão cheio ("Abrir chamado"), um h1. |
| `painel-proprietario` | /dashboard (dono) | Parcial | Comparado em 01/11 (código do Início do dono, PROP-6, e lab t645): faixa de alerta, bloco principal com % e barra, "Continuar de onde parou", Próximos passos com ícone por estado, "Peça na Viva" e os três atalhos (lista no celular, cartões no computador) conferem. Achado: o passo atual dizia "Pendente" — agora "Em andamento" como no mockup. Fica como está: sem foto do anúncio, o bloco principal não mostra foto (regra do PROP-6, nada de foto inventada); os botões do "Peça na Viva" contornados (um botão cheio por tela). Mesclado no #1812. Pista 4, ronda 1 (12/12): ver a secção "Pista 4 — ronda 1". |
| `parceiro-cadastro` | /parceiros ("Quero ser parceiro") e /dashboard/parceiro | Corrigido | Comparado em 01/11 (390 e 1280): as categorias viram cartões com foto e marca no canto, como no mockup (grade par 2/3 com as 6 fotos de categoria; "Outro serviço", sem foto, numa linha inteira); os botões Pessoa física/Empresa e "emite nota" saíram do azul para o verde da marca. Fica como está: o formulário pede mais que o mockup (documento, tipo de pessoa, cidades, termos) por regra já aprovada; "Vistoria" não é categoria do catálogo (credenciamento à parte, Prompt 62). Mesclado no #1813. |
| `parceiro-ordens` | /dashboard/parceiro (ordens) | A conferir com sessão de parceiro | Só aparece com parceiro aprovado (não alcançável no modo demonstração); fica para o laboratório. Passada 5 (04/11): a tela entra na varredura com sessão do laboratório — T838 (`t838-varredura-matriz-bloqueadas.spec.ts`: as seis classes da varredura, vocabulário da casa e um botão cheio por tela, 390 e 1280; relatório e prints em `tests/laboratorio/saida/varredura-matriz/`). O estado muda conforme o resultado do lab-critico deste PR. Resultado do lab-critico do #2435: passou (sem achado nas seis classes, no vocabulário nem no botão cheio). |
| `parceiro-painel` | /dashboard/parceiro (ativo) | Conforme | /dashboard/parceiro: formulário "Quero ser parceiro" sem conta de parceiro ativa; grade par em #1733. |
| `perfil-01-topo-espelho` | /dashboard/conta/perfil | Parcial | No modo demonstração o Perfil não carrega dados; a varredura do CI (t757, sessão real) não achou defeito. Passada 5 (04/11): a tela entra na varredura com sessão do laboratório — T838 (`t838-varredura-matriz-bloqueadas.spec.ts`: as seis classes da varredura, vocabulário da casa e um botão cheio por tela, 390 e 1280; relatório e prints em `tests/laboratorio/saida/varredura-matriz/`). O estado muda conforme o resultado do lab-critico deste PR. Resultado do lab-critico do #2435: passou (sem achado nas seis classes, no vocabulário nem no botão cheio). Pista 4, ronda 1 (12/12): ver a secção "Pista 4 — ronda 1". |
| `perfil-02-avaliacoes` | /dashboard/conta/avaliacoes | A conferir com sessão real | Sem sessão real a tela redireciona ao login (avaliacoesRecebidas() exige usuário); fica para o laboratório. Passada 5 (04/11): a tela entra na varredura com sessão do laboratório — T838 (`t838-varredura-matriz-bloqueadas.spec.ts`: as seis classes da varredura, vocabulário da casa e um botão cheio por tela, 390 e 1280; relatório e prints em `tests/laboratorio/saida/varredura-matriz/`). O estado muda conforme o resultado do lab-critico deste PR. Resultado do lab-critico do #2435: passou (sem achado nas seis classes, no vocabulário nem no botão cheio). |
| `perfil-03-papeis-com-fotos` | /dashboard/conta (papéis) | Parcial | "Como você usa a Viva" no menu da Conta (descrições inteiras em #1732). Pista 4, ronda 1 (12/12): ver a secção "Pista 4 — ronda 1". |
| `perfil-03-papeis-intencao` | /dashboard/conta (papéis) | Parcial | Idem. Pista 4, ronda 1 (12/12): ver a secção "Pista 4 — ronda 1". |
| `perfil-04-dados` | /dashboard/conta/dados | Parcial | Passada 2 (390): "Meus dados" com voltar e campos em cartão. Pista 4, ronda 1 (12/12): ver a secção "Pista 4 — ronda 1". |
| `perfil-05-privacidade` | /dashboard/conta/privacidade | Parcial | Passada 2 (390): toggle no padrão. Pista 4, ronda 1 (12/12): ver a secção "Pista 4 — ronda 1". |
| `perfil-06-notificacoes` | /dashboard/notificacoes | Parcial | #1734 (rótulo do cartão de número inteiro). Pista 4, ronda 1 (12/12): ver a secção "Pista 4 — ronda 1". |
| `perfil-07-pagamentos` | /dashboard/conta/pagamentos | Parcial | Passada 2 (390): cartões por papel (morador/proprietário) com foto. Pista 4, ronda 1 (12/12): ver a secção "Pista 4 — ronda 1". |
| `perfil-08-ajuda-sair` | /dashboard/conta/ajuda | Parcial | Ajuda logada (1280); "Sair" uma vez (#1648). Pista 4, ronda 1 (12/12): ver a secção "Pista 4 — ronda 1". |
| `pouso-morador` | /dashboard (morador, Início) | Decisão pendente | Passada 6 (04/11): conceito gerado (`media-generation-mockup-pouso-morador`, desktop e celular), anterior ao Início aprovado do morador — a linha `morador-inicio` (#1794, lab t761) é a referência. Barra lateral verde e fundo bege não entram (topo com abas; E166). Duas peças do conceito não existem no real e são funcionalidade nova, não defeito: (1) a faixa de busca no topo do Início ("Vamos achar sua casa perto da UFU" com destino, bairro e período) e (2) o anel "Seu perfil · 40%" ao lado dos recomendados. A grade de recomendados com foto já segue a grade par do `morador-inicio`. Decisão de desenho com o Muse. |
| `publico-como-funciona` | /como-funciona | Conforme | Varredura 31/10; #1669 (grades). Passada 9 (05/11, modo demonstração, 390 e 1280): um botão cheio ("Buscar imóveis"), sem rolagem lateral. |
| `publico-empresas` | /empresas | Conforme | Varredura 31/10; #1687 (FAQ em blocos). Passada 9 (05/11, modo demonstração, 390 e 1280): um botão cheio ("Fale com a gente"), sem rolagem lateral. |
| `publico-home` | / | Conforme | Varredura 31/10 (390/1280): achados corrigidos em #1698 (bairro do cartão) e #1701 (canto do vídeo); celular #1725/#1731. Passada 8 (05/11): o cartão "Planos e taxas" (E555) sai com a chave desligada (E563); o bloco Para proprietários fica com um só botão cheio ("Quero anunciar meu imóvel"), sem buraco no layout. Sem rolagem lateral a 390. |
| `publico-parceiros` | /parceiros | Conforme | Banner com foto e tipos de parceria (E276/E277). Onda 5 (02/11, E458 #2377): a porta com dois caminhos é posterior ao mockup; "Quero ser parceiro" usa o rótulo do mockup e, no celular, ocupa a largura toda como o botão do mockup; "Encontrar um parceiro" leva a /parceiros/buscar. Diferença registrada: no mockup "Quero ser parceiro" é o botão cheio; no real os dois da porta são de contorno porque a tela já tem o "Seja parceiro" do banner e o envio do formulário (um botão cheio por tela) — decisão de peso fica com o Daniel (Dúvidas do #2377). /parceiros/buscar não tem mockup próprio; a linha "É profissional? Seja parceiro da Viva" segue o estilo de link da casa. Passada 8 (05/11): cartão "Gestores e administradoras" com o texto do E564 (#2536): "Plano Gestor: 4% para carteiras de 20 ou mais imóveis, com cadastro assistido da carteira e contato direto na Viva". Sem rolagem lateral a 390 (visitante); E430 (commit 32b0199) segue na main. |
| `publico-precos` | /precos | Conforme | Banner com foto, regra única; conteúdo maior que o mockup (tabela, simulador, comparativo) por decisões posteriores. Passada 8 (05/11): página SUSPENSA pelo E563 (#2524) — /precos e /planos levam à home com a chave desligada; a seção do Gestor do E564 (#2536) foi conferida só com a chave ligada (T861). |
| `publico-proprietarios` | /para-proprietarios | Conforme | Banner com foto; conteúdo posterior ao mockup. Passada 8 (05/11): sem o botão para a página de preços (E563); texto da taxa "(de 12% a 6%). Plano Gestor: 4% para carteiras de 20 ou mais imóveis…" (E564, #2536); um botão cheio por tela ("Anunciar meu imóvel"); sem rolagem lateral a 390. |
| `publico-seguranca` | /seguranca | Corrigido | #1736: banner das institucionais. Os 3 cartões do mockup não entram (verificação do morador ainda "em breve"). #1736 mesclado. Passada 9 (05/11, modo demonstração, 390 e 1280): sem rolagem lateral, um h1, nenhum botão cheio. |
| `qualificacao-01-perguntas` | /dashboard/imoveis/[id]/qualificar | Conforme | Segue E132/E196 (qualificação única, cartões grandes com ícone, #1683/E196). |
| `qualificacao-02-resultado` | /dashboard/imoveis/[id]/qualificar | Conforme | Idem. |
| `setup-imovel` | /dashboard/imoveis/novo?etapa=detalhes | Conforme | Passada 6 (04/11, 390 e 1280): conceito gerado (`media-generation-mockup-setup-imovel`), uma pergunta por tela ("Quantas pessoas o imóvel recebe?", "Passo 3 de 8"). O real cobre o mesmo: contador − / + de "Pessoas", "Visualização do anúncio" ao vivo à direita, "Continuar" como único botão cheio e o lembrete de editar depois — dentro do passo "Detalhes do imóvel" aprovado depois (linha `cadastro-imovel-04-detalhes`, 10 passos). Fundo bege do conceito não entra (E166). Sem defeito. |
| `toggle-01-estados` | — | Conforme | Padrão BlocoOpcional (E56): fechado, aberto, com dados salvos e confirmação ao desligar com dados. |
| `toggle-02-perfil` | — | Conforme | Mesmo padrão nos blocos do perfil. |
| `toggle-03-imovel` | — | Conforme | Mesmo padrão; o mockup é o Passo 7 antigo (antes da nova ordem dos passos). |
| `toggle-04-pedido` | — | Conforme | Mesmo padrão no pedido de moradia. |

## Telas sem mockup — passada 9 (05/11, modo demonstração, 390 e 1280)

Sem mockup no branch `mockups`: conferidas pelo padrão codificado (fundo clean, grade par, um botão cheio, vocabulário da casa, sem rolagem lateral, um h1). Varredura por script local nas 25 rotas e recortes de tela.

| Tela | Rota real | Estado | Prova / observação |
|---|---|---|---|
| entrada (e-mail) | /auth | Conforme | Foto à esquerda a 1280 (só o cartão a 390); um botão cheio ("Continuar"); "Entrar com senha" em texto; aviso do modo demonstração. `?modo=cadastro` mostra a mesma tela (entrar e criar conta são o mesmo passo). |
| entrada (senha) | /auth?senha=1 | Conforme | Um botão cheio ("Entrar"); "Esqueci minha senha" em texto. |
| nova senha | /auth/reset | Conforme | Um botão cheio ("Salvar nova senha"); "Voltar ao login" em texto. |
| intenção | /auth/intencao | Conforme, com observação | Três cartões de escolha em uma coluna, um botão cheio ("Continuar") e "Agora não" em texto. Observação para decisão: "Continuar" fica desabilitado até marcar uma opção, sem frase que diga o motivo (o texto acima diz "Pode marcar mais de um"). Não mudei: seria texto novo. |
| e-mail confirmado | /auth/pronto | Conforme | Ícone, título e "Continuar no site" (botão secundário; nenhum cheio). |
| duas etapas (equipe) | /auth/verificar-codigo | A conferir com sessão real | No modo demonstração não há Supabase: o formulário fica no esqueleto de carregamento (listFactors não roda). Só a equipe usa; fica para o laboratório. |
| guias | /guias | Conforme | 7 cartões em 2 colunas: o último ocupa a linha inteira (`sm:odd:last:col-span-2`). |
| cidade | /cidades/uberlandia | Conforme, com observação | Sem rolagem lateral. A 1280 a lista tem 4 colunas e a última linha pode ficar incompleta (15 imóveis no demo) — mesma decisão de desenho da lista da /buscar. |
| favoritos (visitante) | /favoritos | Conforme | Vazio com um botão cheio ("Explorar imóveis"). |
| avaliadores | /avaliadores → /parceiros/avaliadores | Conforme | Redireciona; sem rolagem lateral. |
| conferir, guia de fotos, excluir conta, comparar | /conferir, /guia-fotos, /excluir-conta, /comparar | Conforme | Sem rolagem lateral, um h1, nenhum botão cheio a mais, sem vocabulário fora da casa. |

## Painel sem linha na matriz — passada 10 (05/11, modo demonstração, 390 e 1280)

Rotas do painel que ainda não tinham linha, conferidas pelo padrão codificado (fundo clean, grade par, cartões uniformes, um botão cheio, vocabulário da casa, sem rolagem lateral, um h1), com sessão de demonstração. Varredura por script local e recortes de tela.

| Tela | Rota real | Estado | Prova / observação |
|---|---|---|---|
| análise da carteira | /dashboard/carteira | Corrigido — PR aberto | Os 6 indicadores dividiam a linha com alturas diferentes ("Reservados", com dica, 108 px × "Vagos", sem dica, 74 px a 390; 115 × 94 a 1280): o StatCard dentro do invólucro da grade não ocupava a célula. Agora `h-full` no StatCard (vale para todas as telas que o usam). Medido depois: mesma altura em cada linha, nos dois tamanhos. T869 (laboratório). |
| buscas salvas | /dashboard/buscas | Conforme | Sem rolagem lateral, um h1, nenhum botão cheio a mais. |
| candidaturas | /dashboard/candidaturas | Conforme | Vazio com um botão cheio ("Explorar imóveis"). |
| comparar (painel) | /dashboard/comparar | Conforme | Vazio com um botão cheio ("Buscar imóveis"). |
| excluir conta | /dashboard/conta/excluir | Conforme | Sem botão cheio; sem rolagem lateral. |
| ganhos | /dashboard/ganhos | Conforme | Fileira de subabas com a seta do E248 a 390 (desenho aprovado; ver o comentário do t591 na #2548). |
| garantias, indicações, locações, visitas | /dashboard/garantias, /indicacoes, /locacoes, /visitas | Conforme | Sem rolagem lateral; no máximo um botão cheio por tela. |
| novo orçamento | /dashboard/orcamentos/nova | Conforme | Sem botão cheio a mais; sem rolagem lateral. |
| pedidos da cidade | /dashboard/pedidos-cidade | Conforme | Sem rolagem lateral, um h1. |
| propostas | /dashboard/propostas | Conforme | Vazio com link "Ver minhas candidaturas" (texto), nas abas de Pedidos. |
| reembolso da caução | /dashboard/reembolsos | Conforme | Um botão cheio ("Gerar comprovante (exemplo)" no demo); cartões uniformes. |
| respostas rápidas, solicitações | /dashboard/respostas-rapidas, /dashboard/solicitacoes | Conforme | Sem rolagem lateral, um h1. |
| redirecionamentos | /dashboard/assinatura → /dashboard (E563), /dashboard/viabilidade → /dashboard/simulador, /dashboard/parceiro/avaliacao → /dashboard (sem parceiro no demo) | Conforme | Destinos já conferidos nas suas linhas. |
| avaliações (painel) | /dashboard/avaliacoes | A conferir com sessão real | No demo leva ao login (precisa de sessão real), como `perfil-02-avaliacoes`. |

### E550 (parte visual) — sino: lido × não lido

Conferido em 05/11 (modo demonstração, painel do sino com 2 avisos não lidos e 2 lidos simulados, 390 e 1280): a distinção do E502 está de pé e é clara. Não lido: fundo sage-100 (rgb 238, 246, 239), barra verde de 4 px à esquerda (rgb 28, 107, 58), ponto verde, título em negrito (600) e "Não lido" para leitor de tela. Lido: fundo branco, sem barra (transparente), sem ponto, título em peso normal (400). Mesmos valores nos dois tamanhos. Guarda: `src/components/painel/e502-avisos-lidos.test.ts`. Sem mudança de código.


## Assistente de cadastro e telas que mudaram em 05/11 — passada 11 (05/11, modo demonstração, 390 e 1280)

Reconferência das linhas `cadastro-imovel-*` (a última era a passada 3, de 01/11) e das telas mexidas hoje pelos PRs da Pista A
(#2651 E196, #2658 E450, #2667 E584, #2675 E503). Varredura por script local em 15 rotas × 2 larguras, com as verificações da
casa: rolagem lateral, um h1, no máximo um botão cheio (`data-cta="primary"`), vocabulário da casa, imagem quebrada e grade com
buraco (último item que não ocupa a linha numa grade de cartões). Recortes de tela de cada rota.

Achados (numerados):

1. **Assistente, 10 passos** (`/dashboard/imoveis/novo?etapa=tipo` … `revisao`): sem rolagem lateral, um h1, um botão cheio no
   máximo, nenhuma palavra fora do vocabulário, nos dois tamanhos. A 1280 o formulário e a prévia ficam em duas colunas de
   alturas diferentes — é o desenho (`lg:items-start`), não defeito. **Conforme.**
2. **Comodidades e Regras** (passos 5 e 6): as grades `grade-par` fecham sem buraco (a última opção ímpar ocupa a linha). **Conforme.**
3. **Revisão (Passo 10)**: "Antes de publicar" com a lista de conferência e o acordeão (quem opera, identidade, documento,
   declarações); "Publicar anúncio" é o único botão cheio e fica desabilitado com o motivo escrito embaixo. **Conforme.**
4. **`/qualificar`** (sem imóvel): leva ao cadastro novo, sem página própria no caminho. Com imóvel, o #2651 (E196) leva à Revisão
   do rascunho. **Conforme.**
5. **Página do anúncio** (`/imoveis/ube-001`): as listas "Comodidades" (19 itens) e "Trabalho" (3) têm a última linha com um item
   só — são listas com ícone (E313), não cartões, então não é buraco. Galeria em mosaico (1 grande + 4) é o desenho. Os calendários
   de 7 colunas terminam onde o mês termina. **Conforme.**
6. **Início do painel, Meus imóveis e Para proprietários**: sem rolagem lateral, um h1, um botão cheio no máximo. **Conforme.**

Nenhum defeito novo nesta passada. As linhas que seguem pendentes dependem de sessão real (laboratório, T838) ou de decisão de
desenho com o Muse (`cabecalho-*`, `pouso-morador`, `cadastro-imovel-07-descricao`).

## Páginas públicas e painel depois dos PRs de 05/11 — passada 12 (05/11, modo demonstração, 390 e 1280)

Reconferência depois dos merges da tarde (#2697 E496, #2706 E510, #2710 E511, #2713 E597). Varredura por script local em
8 rotas públicas (home, /buscar, página do anúncio, /empresas, /como-funciona, /ajuda, /para-proprietarios, /parceiros) e 8 do
painel (Início, Meus imóveis, Conta, Notificações, Mensagens, Favoritos, edição do anúncio), nos dois tamanhos, com as verificações
da casa: rolagem lateral, um h1, um botão cheio dentro do `main`, imagem quebrada, elemento fora da tela e fundo (todas em branco).
Recortes de tela de cada rota.

Achados (numerados):

1. **Rolagem lateral**: nenhuma página rola de lado, nos dois tamanhos. **Conforme.**
2. **Elementos além da borda**: todos dentro de faixas roláveis de propósito — tabela comparativa da home, filtros da /buscar,
   galeria do anúncio, abas do /como-funciona, carrossel de fotos do Início e abas de Mensagens. O campo "Não preencha" do
   /parceiros fica fora da tela de propósito (armadilha de robô). **Conforme.**
3. **Botão cheio**: o "Entrar" do cabeçalho (1280) é do mockup `PUBLICO-A` e fica fora do `main`; dentro do `main`, no máximo um
   por tela. **Conforme.**
4. **Imagem quebrada**: nenhuma. **Conforme.**
5. **Meus imóveis** (E510/E511): com 3 imóveis no demo a barra (abas, busca, ordem) não aparece — o limite é 4; foto e título
   levam ao destino do cartão. **Conforme.**
6. **Conta › Perfil a 1280**: no demo a coluna fica vazia (o título mora na coluna da direita, `xl`, e o Perfil não tem dados
   sem Supabase) — é a linha `perfil-01-topo-espelho`, já conferida com sessão real (T838, #2435). **Sem mudança.**
7. **Observação para decisão** (texto, não mudei): o rodapé público diz "Anunciar imóvel (com login)"; no resto do site o verbo é
   "Entrar". Uma linha em `src/components/layout/footer.tsx` se o Daniel quiser trocar por "(é preciso entrar)".

Nenhum defeito novo nesta passada. /socios e /decisao (E597) foram conferidas pelo T908 no lab-critico do #2713 (390 e 1280).

## Varredura geral por blocos — passada 13 (05/11, modo demonstração, 390 e 1280)

16 rotas públicas e 19 do painel (incluindo assistente de cadastro no passo 1 e na Revisão, Conta, Agenda, Simulador, Pedidos,
Locações e Visitas), medidas no topo e no fim da rolagem, nas classes pedidas pela vigia: imagem vazia/quebrada, elemento fixo
sobrepondo conteúdo, estouro horizontal e texto cortado. Recortes de tela de cada rota.

Achados (numerados):

1. **Imagem vazia ou quebrada**: nenhuma. **Conforme.**
2. **Estouro horizontal**: nenhum. **Conforme.**
3. **Texto cortado**: os únicos cortes medidos são textos só para leitor de tela (`sr-only`, 1 px de propósito — "Aceita pets",
   "Imóveis encontrados", "— falta"). Nenhum texto visível cortado. **Conforme.**
4. **Elemento fixo sobre o conteúdo**: a 390, a barra de navegação de baixo e o rodapé do assistente cobrem controles enquanto a
   página rola (é o normal de uma barra fixa); no fim da rolagem, nenhum controle, título ou parágrafo fica por baixo deles nas
   10 rotas apontadas (busca, ajuda, para proprietários, privacidade, Início, Meus imóveis, Revisão, Meus dados, Simulador, Pedidos),
   nos dois tamanhos. **Conforme.**
5. **E526** (diálogos de filtro da busca): reconferido na main de hoje com o T841 local — passa a 390 e 1280 (correção do #2457 de pé).

Nenhum defeito novo nesta passada.

## Rotas que nenhuma passada tinha medido — passada 14 (05/11, modo demonstração, 390 e 1280)

14 rotas públicas (fale com a Viva, cidades, parceiros: ativar, buscar e fotógrafos, pedidos e novo pedido, preços, segurança,
conferir, desligar alerta de busca e avisos, guia de fotos, excluir conta) e 18 do painel (contratos, fechamento, leads, recibos,
ROI, serviços, tributação, verificação, painel do parceiro, orçamentos, Conta › avaliações, segurança, papéis e pagamentos,
agenda, buscas, candidaturas, propostas), com as verificações da casa (um h1, um botão cheio no `main`, rolagem lateral) e as da
passada 13 (imagem vazia/quebrada, fixo sobre conteúdo no fim da rolagem, texto cortado). Recortes de tela de cada rota.

Achados (numerados):

1. **Rolagem lateral, imagem quebrada, h1**: nenhuma rolagem lateral, nenhuma imagem quebrada, um h1 em cada tela. **Conforme.**
2. **Texto cortado**: só textos para leitor de tela (`sr-only`: "Conversa com a assistente", "Sua mensagem para a Viva",
   "Outro local: nome do lugar ou endereço"). **Conforme.**
3. **Fixo sobre conteúdo**: a barra de baixo (390) e o botão "Fale com a Viva" (1280, /parceiros/buscar) cobrem itens só no meio
   da rolagem; no fim, nada fica por baixo deles nas 6 rotas apontadas. **Conforme.**
4. **Dois botões cheios em Conta › Como você usa a Viva** ("Começar um anúncio" e "Cadastrar meu serviço"): é o desenho do
   mockup aprovado `perfil-03-papeis-com-fotos` (os dois cartões com botão verde cheio). Exceção do desenho à regra de um botão
   cheio por tela; **não mudei** — fica para decisão do Muse se a regra deve vencer o mockup.
5. **Redirecionamentos**: /precos → home, /dashboard/roi-imovel → Simulador, /dashboard/tributacao → Ferramentas, /cidades →
   a cidade do demo. /pedidos e Conta › avaliações pedem sessão real (levam ao login no demo; ficam para o laboratório).

Nenhum defeito novo nesta passada.

## Tablet (768) depois das mudanças de 05/11 — passada 15 (05/11, modo demonstração)

A largura de tablet não era medida desde a passada 4 (02/11). 24 rotas públicas e 37 do painel a 768 × 1024, com as
verificações das passadas 13 e 14 (um h1, um botão cheio no `main`, rolagem lateral, imagem vazia/quebrada, fixo sobre conteúdo
no fim da rolagem, texto cortado). Recortes de tela de cada rota.

Achados (numerados):

1. **Reembolso da caução** (`/dashboard/reembolsos`): a linha "Motivo · Valor · Evidência · Adicionar" tinha 4 colunas já a 640 px;
   a 768 os campos se sobrepunham, o "Adicionar" saía da tela e a página rolava 101 px de lado (a 1280, o exemplo do Motivo
   aparecia cortado). **Corrigido — PR #2742**: 1 coluna no celular, 2 a partir do tablet, campos que encolhem e com a altura do
   botão. Guardas: teste de unidade e T909 (laboratório, 390/768/1280).
2. **Assistente, passo 2 (Fotos)**: a varredura apontou "Dicas rápidas" sob o rodapé fixo — é o conteúdo do "Ver dicas de foto"
   fechado (`<details>`), que não aparece na tela. Falso positivo. **Conforme.**
3. **Demais rotas**: nenhuma rolagem lateral, nenhuma imagem quebrada, um h1 por tela; textos cortados só nos de leitor de tela.
   Conta › Como você usa a Viva segue com os dois botões cheios do mockup `perfil-03` (passada 14, item 4). **Conforme.**
4. **Modo morador do painel**: no demo o Início sempre mostra a visão combinada (o demo vence o modo); a medição do modo morador
   fica para o laboratório.

## E99 (PUBLICO-A) — páginas públicas no padrão aprovado, reconferência de 05/11 (modo demonstração, 1280 e 390)

O E99 de 31/10 (#1669) conferiu /parceiros e /empresas (conformes) e corrigiu /como-funciona. Faltavam a home e as demais públicas.
Critério do #1669: menu público novo, fundo clean (branco e `#f7f7f7`, nada de bege; camada escura só sobre foto), um botão cheio
por tela no `main`, grades pares (sem buraco na última linha), fotos carregadas e sem rolagem lateral. Medido rolando cada página
até o fim (para carregar as fotos), com recorte da página inteira.

| Página | Fotos | Resultado |
|---|---|---|
| `/` (home; tabela comparativa intacta) | 26/26 | **Conforme, sem PR** |
| `/para-proprietarios` | 11/11 | **Conforme, sem PR** |
| `/ajuda` | 7/7 | **Conforme, sem PR** |
| `/guias` | 2/2 | **Conforme, sem PR** (7 cartões: o último ocupa a linha, passada 9) |
| `/seguranca` | 3/3 | **Conforme, sem PR** |
| `/parceiros/buscar` | 12/12 | **Conforme, sem PR** — a "grade" apontada a 1280 é o formulário de busca (campos + "Buscar" numa linha, "Emite nota fiscal" na de baixo); categorias 6 numa linha |
| `/parceiros/fotografos` | 2/2 | **Conforme, sem PR** — idem: formulário CEP/cidade + "Buscar" |
| `/cidades/uberlandia` | 32/32 | **Conforme** — a última linha da lista de anúncios incompleta é a decisão de desenho da /buscar (passada 9) |
| `/parceiros`, `/empresas`, `/como-funciona` | 21, 10, 18 | **Conformes** (reconferidas depois do #1669) |

Nenhuma página pública precisou de correção nesta reconferência.

## Telas que mudaram depois da passada 15 — passada 16 (05/11, modo demonstração, 390 toque, 768 e 1280)

Rotas mexidas pelos PRs mesclados depois da passada 15 (E416 selos, E595/E596, E602 índice do assistente, E607 Passo 1,
E610, E613, E621 /comparar, E136 calendário no toque, E521 tabela do /comparar): `/`, `/buscar`, `/comparar`,
`/imoveis/ube-001`, `/socios`, `/decisao`, `/favoritos`, painel (Início, Meus imóveis, os 10 passos do cadastro, Propostas,
Comparar, Pedidos, Favoritos). 390 em iPhone 13 emulado (toque). Medido: rolagem lateral, imagem quebrada, texto cortado,
botões cheios no `main`, controle coberto por barra fixa e — rolando com a roda até a página parar — se o último controle
fica acima da barra fixa de baixo.

1. **`/comparar` a 768 e 1280: colunas de larguras diferentes** — a tabela em layout automático dava a cada coluna a
   largura do título; as fotos 4:3 do E621 saíam com 143/132/119 px de altura e os títulos desalinhados. **Corrigido no
   #2800** (cada coluna com a mesma fração; t914 mede 768 e a altura).
2. **Fim da página atrás da barra fixa** (390 /buscar, /dashboard e Passo 5; 768 /dashboard e Passo 5): a primeira sonda
   (`scrollTo` direto) mediu durante a acomodação da página. Rolando de verdade até parar, o último controle fica acima da
   barra em todas. **Conforme, sem PR.**
3. **Textos "cortados"** (índice do assistente "1. Tipo do imóvel", "— passo atual", "— feito", "Imóveis encontrados"): são
   textos só para leitor de tela (1 px). **Conforme.**
4. **`/socios` e `/decisao`**: redirecionam para `/modelodenegocio`, que pede o código de acesso (`/acesso-socios`), nas três
   larguras. **Conforme** (E595/E596).
5. **Demais rotas**: nenhuma rolagem lateral, nenhuma imagem quebrada, no máximo um botão cheio no `main`. Selos empilhados
   nos cartões (E416), grade do Passo 1 (E607) e índice do assistente (E602) conferidos na tela a 390 e 768. **Conformes.**

## `/buscar` sem resultado e limpeza dos filtros — passada 18 (05/11, modo demonstração, 390 toque, 768 e 1280)

1. **"Nenhum imóvel encontrado"** (filtros que zeram a busca: `pet=1&porte=G&nota=1&gestor=1&negocia=1&precojusto=1&homeoffice=1`,
   e `local=Manaus`): título "Nenhum imóvel com estes filtros", um botão cheio ("Publicar um pedido de moradia"), nenhum
   botão fora do bloco, sem rolagem lateral nas três larguras. **Conforme** (fecha o item 7 da passada 17).
2. **E451 — "Limpar tudo" com a folha aberta**: barra, título e URL já ficam limpos na hora (corrigido no E589, #2698).
   **Guarda do caso do relato no #2806** (t917: pílulas Tipo e Preço vindas da URL).
3. **E453 — título do cartão do mapa**: títulos longos ainda saíam cortados na 2ª linha. **Corrigido no #2807**.

## Rotas ainda não medidas e fechamento da matriz — passada 19 (05/11, modo demonstração, 390 toque e 1280)

Páginas públicas que nenhuma passada tinha medido (`/precos`, `/avaliadores`, `/conferir`, `/excluir-conta`, `/guia-fotos`,
`/alerta-busca/desligar`, `/pedidos/novo`, `/termos`, `/privacidade`, `/seguranca`, `/ajuda`, os 7 guias, `/proprietario/exemplo-1`
e `-2`, `/parceiros/avaliadores`, `/fotografos`, `/buscar`) e 28 telas do painel (Interessados, Avaliações, Ganhos, Carteira,
Agenda, Ferramentas, Simulador, Tributação, Fechamento, Verificação, Respostas rápidas, Serviços, Solicitações, Visitas,
Locações, Notificações, Conta e suas seções, Propostas, Mensagens, Indicações…). Medido: imagem quebrada ou vazia, rolagem
lateral, texto cortado, controle coberto por elemento fixo (no topo e rolando até o fim da página), botões cheios no `main` e
fundo bege.

1. **Imagem quebrada ou vazia, rolagem lateral, fundo bege, botão cheio a mais**: nenhum caso nas 46 rotas, nas duas larguras.
   **Conforme.**
2. **Controle coberto por elemento fixo**: a sonda acusou `/excluir-conta`, `/privacidade`, `/ajuda`, `/guias/o-que-e-a-caucao`,
   `/parceiros/buscar` e `/dashboard/simulador`/`conta/seguranca` a 390 — são controles abaixo da dobra, atrás da barra de
   baixo na primeira tela. Rolando até a página parar, o último controle de cada uma fica acima da barra. **Conforme, sem PR.**
3. **Textos "cortados"** (`/pedidos/novo` "Outro local: nome do lugar ou endereço"): rótulo só para leitor de tela (1 px).
   **Conforme.**
4. **404 esperados** de endereços que não existem (`/avisos`, `/imoveis-perto-de/uberlandia`, `/dashboard/estadia`,
   `/dashboard/qa`…): a página "Página não encontrada" aparece (passada 17). **Conformes.**
5. **Matriz × mockups**: os 87 mockups do ramo `mockups` têm linha na matriz. O que resta sem fechar é só o que depende de
   decisão do Daniel (`cabecalho-*`, `cadastro-imovel-07-descricao`, `admin-servicos`, `pouso-morador`) ou de sessão real
   (`parceiro-ordens`, `perfil-01`, `perfil-02`, `/auth/verificar-codigo`, `/dashboard/avaliacoes`), cada uma com a guarda do
   laboratório que a cobre. **Nada novo a conferir no modo demonstração.**

## Anúncios, painel do dono e grades — passada 20 (06/11, modo demonstração, 390 toque e 1280)

Os 15 anúncios (`/imoveis/ube-001` a `-015`), as telas de edição, desempenho e cartão de 6 anúncios no painel, 35 telas do
painel medidas para grade com buraco e fundo bege, e as públicas ainda não medidas (`/precos`, `/avaliadores`, `/conferir`,
`/guia-fotos`, guias, `/proprietario/exemplo-1`, parceiros). Medido: imagem quebrada ou vazia (rolando devagar até o fim,
porque a rolagem rápida deixa foto "cinza" só no print), rolagem lateral, texto cortado, controle coberto, botões cheios,
fundo bege e grade com última linha incompleta.

1. **`/proprietario/[id]`: grade de imóveis com buraco a 1280** — 5 imóveis em 4 colunas deixavam o quinto sozinho na 2ª
   linha. **Corrigido no #2826** (colunas pela quantidade: 5 → uma linha de 5; t919).
2. **Imagem quebrada ou vazia, rolagem lateral, fundo bege, botão cheio a mais**: nenhum caso. As fotos "cinza" do print de
   página inteira da home eram só a rolagem rápida do script (todas carregam rolando devagar). **Conforme.**
3. **Texto "cortado"** nos anúncios ("Padrão mínimo"): título só para leitor de tela. **Conforme.**
4. **Grades com última linha incompleta** que são desenho aprovado: mosaico da galeria do anúncio (1 grande + 4), listas de
   comodidades e o calendário de disponibilidade (7 colunas), e a lista da cidade (decisão B2, passada 9). **Conformes.**
5. **`/dashboard/recibos`**: o filtro (Imóvel · Mês · Ver) é uma linha só; a sonda acusou por alinhar o botão pela base.
   **Conforme.**

## Telas mexidas pelos PRs de 06/11 — passada 21 (06/11, modo demonstração, 390 toque e 1280)

E626 (selos do cartão, #2829), E452 (pílula Nível, #2815), E453, E403, E603/E624/E625/E513 (Pista B), /comparar e a grade do
proprietário. Medido em 33 rotas (públicas e do painel): imagem quebrada ou vazia, rolagem lateral, texto cortado, controle
coberto (no topo e rolando até o fim), botões cheios, fundo bege — e, nos cartões, o que o E626 prometeu.

1. **E626 nos cartões reais** (`/buscar`, `/`, `/cidades/uberlandia`, `/imoveis/ube-001` — parecidos —, `/proprietario/exemplo-1`),
   390 e 1280: no máximo 2 pílulas em todos os cartões com selo (10 na busca, 10 na cidade, 2 na home, 4 no proprietário),
   nenhuma sobre o coração, nenhuma fora da foto, nenhuma com texto cortado. **Conforme.**
2. **Imagem quebrada ou vazia, rolagem lateral, fundo bege, botão cheio a mais**: nenhum caso. **Conforme.**
3. **Controle "coberto"** (`/para-proprietarios`, `/ajuda`, `/dashboard`, `/dashboard/pedidos` a 390): abaixo da dobra, atrás da barra
   de baixo na primeira tela; rolando até o fim ficam acima dela. **Conforme.**
4. **Textos "cortados"** ("Imóveis encontrados", "Padrão mínimo", índice do assistente): só para leitor de tela. **Conforme.**
5. **Matriz × mockups**: sem tela nova que o modo demonstração alcance; o que resta aberto segue sendo decisão do Daniel ou
   sessão real (passada 19, item 5). Nada a corrigir.

## Cadastro, anúncios e painel depois dos merges de 06/11 — passada 22 (06/11, modo demonstração, 390 toque e 1280)

Merges da noite: os 10 passos do assistente (E604, E606, E608, E609, E611, E612, E614, E616, E618, E619), E603, E624, E625, E627–E629
e o Início do painel. Medido em 30 rotas (11 públicas e 19 do painel, com os 10 passos e a qualificação): imagem quebrada ou vazia,
rolagem lateral, texto cortado, controle coberto (no topo e rolando até o fim), botões cheios, fundo bege, grade com buraco
(35 telas do painel) e, nos cartões reais, o que o E626 prometeu.

1. **Passos 1 a 10 do cadastro e qualificação**: nenhum controle atrás do rodapé fixo ao rolar até o fim, a 390 e 1280; sem rolagem
   lateral, sem imagem quebrada, sem fundo bege. **Conforme.**
2. **E626 nos cartões reais** (busca, home, cidade, anúncio — parecidos —, proprietário), 390 e 1280: no máximo 2 pílulas (10, 2, 10, 2
   e 4 cartões), nenhuma sobre o coração, nenhuma fora da foto, nenhuma com texto cortado. **Conforme.**
3. **Grades e fundo** no painel (35 telas): nenhuma grade com buraco (o filtro do `/dashboard/recibos` é uma linha só; a sonda acusa
   por alinhar o botão pela base) e nenhum fundo bege. **Conforme.**
4. **Textos "cortados"** e **controles "cobertos"** acusados pela sonda: títulos só para leitor de tela e controles abaixo da dobra,
   atrás da barra de baixo na primeira tela — rolando até o fim ficam acima dela. **Conformes.**
5. **Lab-crítico do #2767 (E457) falhava**: o `t912` abria a pílula "Nível" sempre, e depois do E452 ela some quando o resultado não
   tem nível (o caso do laboratório). **Corrigido no próprio #2767** (a spec pula o Nível sem a pílula; commit 16481760b).
6. **Matriz × mockups**: sem tela nova que o demo alcance; o que resta é decisão do Daniel ou sessão real (passada 19, item 5).

### Estado dos PRs da Pista A e do gate (06/11, ~01h10 UTC)
- **main**: CI verde no último push (`020350e95`, #2836) e nos 18 anteriores.
- **#2767 (E457, rascunho)**: conflito com a main resolvido; spec do laboratório corrigida; aguardando o lab-crítico rodar de novo.
- **#2765 (E455, rascunho)**: verify, e2e e lab-crítico verdes; sem conflito com a main. Aguardando QA.

## Rotas ainda não medidas nesta volta, com o carregamento real de cada imagem — passada 23 (06/11, modo demonstração, 390 toque e 1280)

80 rotas (29 públicas e 51 do painel: Orçamentos, Parceiro, Pedidos da cidade, Conta e suas seções, Leads, Respostas rápidas,
Verificação, Ferramentas, Simulador, Tributação, Fechamento, Visitas, Locações, Contratos, Garantias, Recibos, Carteira, Ganhos,
Agenda, Mensagens, edição, desempenho, cartão e nível de anúncios, `/qualificar`, `/roi`, `/simulacao`, `/tributario`, `/auth/*`…).
Sonda nova: rola devagar até o fim, espera `decode()` de cada imagem (com limite de 4 s) e confere também o `background-image`.
Além de rolagem lateral, texto cortado, controle coberto, fundo bege e grade com última linha incompleta.

1. **`/cidades/[cidade]`: 13 bairros em 3 colunas a 1280 deixavam "Martins" sozinho na última linha.** **Corrigido no #2851**
   (grade de 6 colunas de 2: o que sobra preenche a linha; t921).
2. **Carregamento das imagens**: nas 160 medições (80 rotas × 2 larguras), toda imagem visível carrega. As que aparecem "não
   carregadas" logo depois de abrir são `loading="lazy"` fora da vista (passos do carrossel e cartões abaixo da dobra): levadas à vista,
   carregam todas (medido em `/dashboard` a 1280 e `/imoveis/ube-002` a 390). O `src` de reserva dessas imagens aponta para `w=3840`,
   mas o navegador escolhe o tamanho pelo `sizes` (`33vw`/`100vw`), não esse. **Conforme.**
3. **Rolagem lateral, fundo bege, texto cortado, controle coberto**: nenhum caso. **Conforme.**
4. **Grades com última linha incompleta que são desenho aprovado**: mosaico da galeria do anúncio, listas de comodidades e "regras da
   estadia" de 3 itens (2 colunas, como em passadas anteriores). **Conformes.**
5. **Rotas que redirecionam** no demo (`/dashboard/parceiro/avaliacao`, `/dashboard/assinatura` → `/dashboard`; `/qualificar` → login;
   `/precos` → `/`): medidas na tela de destino. **Conformes.**
6. **Matriz × mockups**: o que resta é decisão do Daniel (`cabecalho-*`, `cadastro-imovel-07-descricao`, `admin-servicos`,
   `pouso-morador`), texto jurídico congelado (`/privacidade`, `/termos`) ou sessão real (`parceiro-ordens`, `perfil-01`, `perfil-02`,
   `/auth/verificar-codigo`, `/dashboard/avaliacoes`). Nenhuma é alcançável pelo demo. Nada a corrigir.

## Telas mexidas pelos merges de 06/11 de madrugada — passada 24 (06/11, modo demonstração, 390 toque e 1280)

E640a (fotos públicas leves), E503 (esqueleto da home), E476 (prévia da foto de perfil), E630 (prévia do título), E631 (contagem dos
imóveis do dono), E634 (ficha-resumo do contrato), E637 (prazos da caução), E443 (logo do cabeçalho logado) e a grade dos bairros.
36 rotas (18 públicas e 18 do painel, incluindo os Passos 2, 5 e 10 do cadastro), com a sonda da passada 23 (rola devagar, espera o
`decode()` de cada imagem, confere `background-image`, rolagem lateral, texto cortado, fundo bege e grade).

1. **Imagem quebrada ou vazia, rolagem lateral, texto cortado, fundo bege, botão cheio a mais, elemento fixo sobre conteúdo**:
   nenhum caso nas 72 medições. **Conforme.**
2. **Imagens "não carregadas" logo depois de abrir** — 4 fotos de exemplo do Passo 2 (`/guia-fotos/*.webp`, "Ver dicas de foto") e
   cartões `loading="lazy"` abaixo da dobra de `/dashboard`: as fotos do Passo 2 estão dentro de um `<details>` recolhido (os 4
   arquivos existem e respondem 200; abertos, carregam a 390 e a 1280), e as do `/dashboard` carregam ao chegar à vista. **Conforme.**
3. **Logo do cabeçalho logado** (E443, #2858): a 1280 e a 390, em `/dashboard`, `/mensagens`, `/conta` e `/imoveis`, o logo visível
   aponta para `/`. **Conforme.**
4. **Grade com última linha incompleta** que sobra: a lista de imóveis da cidade a 1280 (decisão B2, passada 9). **Conforme.**
5. **Matriz × mockups**: sem tela nova que o demo alcance (passada 23, item 6). Nada a corrigir.

## Sobreposições, painéis, menus e folhas — passada 25 (06/11, modo demonstração, 390 toque e 1280)

Estados abertos (não só a página parada): menu do site público (390), painéis da barra de busca (Datas, Local, Tipo, Preço,
Ordenar) e a folha "Mais filtros", calendário do cadastro (Passo 9), sino de avisos, menu "Conta" do painel e painel do chat.

1. **Painel ou folha maior que a tela, cortado pela borda, rolagem lateral, texto cortado, fundo bege**: nenhum caso. **Conforme.**
2. **Painel Local a 390**: passa da dobra, mas está no fluxo da página e rola com ela (E526, desenho aprovado). **Conforme.**
3. **Chat flutuante ausente a 390**: some abaixo de 768 px por desenho (E246). **Conforme.**
4. **Calendário do cadastro** (E136): abre o `CalendarioBR` no toque e no computador, dentro da tela. **Conforme.**
5. **Matriz × mockups**: sem tela nova que o demo alcance (passada 23, item 6). Nada a corrigir.

## Estados abertos a 768 (tablet) — passada 26 (06/11, modo demonstração)

Nada foi mesclado na `main` desde a passada 25 (a ponta é o merge da passada 24), então não há tela nova para medir. A passada repete os
estados abertos da 25 no eixo que faltava, **768 px** (toque): painéis da busca (Datas, Local, Tipo, Preço, Ordenar), folha "Mais
filtros", chat "Fale com a Viva" (aparece a partir de 768, E246), sino, menu Conta e calendário do cadastro.

1. **Painel, folha, menu ou chat cortado, maior que a tela, com rolagem lateral, texto cortado ou fundo bege**: nenhum caso nas 10
   medições (as duas "ausente" da primeira rodada eram seletor da sonda; refeitas com o seletor certo, conformes). **Conforme.**
2. **Chat a 768**: painel de 380 px de largura, dentro da tela e sem rolagem lateral; o fechar fora/Esc está no #2765 (rascunho, aguarda QA). **Conforme.**
3. **Painel Local a 768**: 520 px de altura, dentro da tela (E526). **Conforme.**
4. **Matriz × mockups**: sem tela nova. Nada a corrigir.

## Estados de erro, vazio e sem sessão — passada 27 (06/11, modo demonstração, 390 toque, 768 toque e 1280)

Entraram na `main` desde a passada 26: E633 (matrícula opcional), E641 (cobrança mensal, atrás de chave desligada, sem tela), E624 (contagem
das cópias em "Meus imóveis") e o registro da passada 26 (#2868). **Leitura 3S**: E641 não tem tela (chave desligada); E633 só troca regra
de prontidão e o texto do bloco de documento do Passo 10; E624 só nomeia as cópias na frase de contagem. Nenhum acrescenta elemento novo
ao desenho. A passada mede os estados que ainda não tinham sido vistos nesta volta: 404, "sem resultados", "sem sessão" e página
inexistente do painel (28 rotas × 3 larguras, com a sonda da passada 23: imagens com `decode()`, `background-image`, rolagem lateral,
texto cortado, fundo bege, grade).

1. **404 públicos** (`/rota-que-nao-existe`, `/imoveis/…`, `/cidades/…`, `/proprietario/…`, `/guias/…`, `/parceiros/…`): respondem 404 com a
   página de "não encontrada" do site, sem rolagem lateral, sem imagem quebrada, texto cortado ou fundo bege. **Conforme.**
2. **Sem sessão** (`/dashboard`, `/dashboard/imoveis`, `/dashboard/mensagens`, `/dashboard/conta`, `/dashboard/avaliacoes`): vão para `/auth`.
   **Conforme.**
3. **Sem resultados da busca** (`/buscar?local=Atlantida`): "Nenhum imóvel com estes filtros", cartão "Ainda não temos imóvel para essa busca",
   botões "Publicar um pedido de moradia" e "Ampliar a busca", sem rolagem lateral a 390, 768 e 1280; painel Datas aberto nesse estado cabe
   na tela. A fileira de pílulas rola de lado de propósito (carrossel). Filtros que a busca não conhece (`cidade=`, `tipo=castelo`) são
   descartados e mostram a lista inteira, por desenho. **Conforme.**
4. **Painel, imóvel inexistente** (`/dashboard/imoveis/…` e `/mensagens/…` → 404; `/dashboard/contratos/…` → "Página não encontrada" dentro da
   estadia, com o menu da estadia): sem defeito visual. Observação: o contrato inexistente responde HTTP 200 com a mensagem; é página
   privada, fora de índice, sem efeito visível. **Conforme.**
5. **Estados vazios do painel** (notificações, interessados, contratos, garantias, orçamentos) e Passos 10 e Revisão do cadastro: sem
   defeito nas 3 larguras. **Conforme.**
6. **Comparar vazio ou com código inexistente, Favoritos sem sessão, `/conferir/<código inexistente>`**: respondem na própria tela, sem
   defeito. **Conforme.**
7. **Matriz × mockups**: sem tela nova alcançável pelo demo. Nada a corrigir.

## Varredura geral por blocos — passada 29 (06/11, modo demonstração, 390 toque e 1280)

Sequência da vigia: E442, E382 e E383 já estão mesclados (E442: #2613 + #2625, hover do mapa, spec `t1156`; E382: #1978; E383: #2171 junto com o E418),
então não foram refeitos. Conferi o E442 na `main` de hoje: no mapa da busca a 1280, o mouse sobre o preço abre o cartão do **mesmo imóvel**
(foto, título, valor, link do anúncio) e o pino não tem `title` nativo. Depois, varredura de 28 rotas (16 públicas e 12 do painel) com a sonda das
passadas 23/24 mais duas classes novas: **cartão sem foto** e **texto de foto ausente** ("A foto principal aparece aqui", "sem foto").

1. **Cartão sem foto, texto de foto ausente, imagem vazia ou quebrada, elemento fixo sobre conteúdo, rolagem lateral, texto cortado, fundo
   bege**: nenhum caso real. **Conforme.**
2. **"Imagem não carregada" logo depois de abrir** em `/dashboard` (4 cartões recomendados), no carrossel de `/imoveis/ube-001` a 390
   (fotos 6 a 8) e nos exemplos do Passo 2: são `loading="lazy"` fora da vista ou dentro de bloco recolhido, e o otimizador de imagem do servidor
   de desenvolvimento demora na primeira vez (variante de 3840 px). Medido de novo, as fotos do `/dashboard` completam e aparecem. **Conforme.**
3. **Grades com última linha incompleta**: lista da cidade a 1280 (decisão B2), mosaico da galeria, comodidades principais. **Conformes** (como nas passadas 9, 23 e 24).
4. **`/dashboard/buscas-salvas`** responde 404: a lista de buscas salvas mora em `/buscar` (aba), não há rota própria. **Conforme.**
5. **Matriz × mockups**: sem tela nova alcançável pelo demo (E640b e E640c pedem dado que o demo não tem; E513 é massa de teste). Nada a corrigir.

## Varredura geral a 768 (tablet) — passada 30 (06/11, modo demonstração, 768 toque)

Nada novo na `main` desde a passada 29 (nenhuma tela nova para medir). A passada repete as 28 rotas da 29 no tamanho que ainda não tinha
a varredura de página inteira, **768 px**, com a mesma sonda (imagem com `decode()`, `background-image`, cartão sem foto, texto de foto ausente,
rolagem lateral, texto cortado, fundo bege, grade).

1. **Imagem vazia ou quebrada, cartão sem foto, elemento fixo sobre conteúdo, rolagem lateral, texto cortado, fundo bege**: nenhum caso real. **Conforme.**
2. **"Imagem não carregada" logo depois de abrir**: `/dashboard` (cartões recomendados, `loading="lazy"`) e os 4 exemplos do Passo 2 (dentro do bloco
   recolhido "Ver dicas de foto"), como a 390 e a 1280. **Conforme.**
3. **Grades com última linha incompleta**: lista da cidade (decisão B2), mosaico da galeria e comodidades. Desenho aprovado. **Conformes.**
4. **E193** (#2874 + #2876, mesclados): nenhuma ação; a prova ao vivo é do chat principal. O ajuste de specs do #2883 segue aberto.
5. **Matriz × mockups**: sem tela nova alcançável pelo demo. Nada a corrigir.

## /comparar e telas vizinhas de busca e cartões — passada 31 (06/11, modo demonstração, 390 toque e 1280)

**E621** (colunas do /comparar sem foto) já está mesclado (#2789, 4:3 como os cartões; mais a largura igual das colunas do #2800), então não foi refeito.
Conferi o resultado na `main` de hoje e varri /comparar (2, 3 e 4 imóveis na URL, código inexistente, vazio), /buscar (5 variações), /favoritos,
/cidades, a home e os favoritos e o início do painel.

1. **Colunas do /comparar**: cada coluna abre com a foto principal e todas as imagens completam o carregamento (2 e 3 colunas; a 390 e a 1280).
   Com 4 códigos na URL aparecem 3 colunas: o limite é 3 imóveis por desenho (`MAX_COMPARAR`, com aviso). **Conforme.**
2. **Imagem vazia ou quebrada, cartão sem foto, rolagem lateral, texto cortado, fundo bege, elemento fixo sobre conteúdo**: nenhum caso real. **Conforme.**
3. **Grade desalinhada**: só a lista da cidade a 1280 (15 imóveis em 4 colunas, decisão B2). **Conforme.**
4. **`/dashboard` a 1280**: "imagens não carregadas" são os cartões recomendados com `loading="lazy"` (completam ao chegar à vista). **Conforme.**
5. **Matriz × mockups**: nada novo. Nada a corrigir, sem PR de correção.

## Telas de administração mexidas pelo E477 — passada 32 (06/11, modo demonstração, 390 toque e 1280)

Mesclados desde a passada 31: E477 (telas do admin somente leitura para o observador: #2885 e #2888) e E642 (garantia única na caução, sem tela).
**Leitura 3S**: o E477 só acrescenta o estado somente leitura (aviso e controles desligados) às telas de agentes, ajuda de publicação, avaliadores,
moderação de ofensas e solicitações; o E642 é regra de servidor. Nenhum elemento novo no desenho comum. O demo entra como administrador, não como
observador, então o estado somente leitura em si exige a conta de observação (sessão real). Medi as 6 telas tocadas a 390 e 1280.

1. **Imagem quebrada, rolagem lateral, texto cortado, fundo bege, elemento fixo sobre conteúdo, grade desalinhada** em `/admin`, `/admin/agentes`,
   `/admin/ajuda-publicacao`, `/admin/avaliadores`, `/admin/moderacao/ofensas` e `/admin/solicitacoes`: nenhum caso (12 medições). **Conforme.**
2. **Estado somente leitura (observador)**: não alcançável no demo; cobertura é dos testes de unidade e laboratório do E477. Fica para a QA com a conta de observação.
3. **E442** (hover do mapa, #2613) e **E443** (logo do cabeçalho logado, #2858): já mesclados, não refeitos.
4. **Matriz × mockups**: sem tela nova de morador, dono ou parceiro. Nada a corrigir.

## Cartões, comodidades e cabeçalho do anúncio depois dos merges de 06/11 — passada 33 (06/11, modo demonstração, 390 toque e 1280)

Mesclados desde a passada 32 e medidos aqui: E643 (#2894, estado do cartão fora da foto), E454 (#2899, fotos da primeira fileira com prioridade),
E427 resíduo (#2897, nome no cartão do cabeçalho), E356 (#2903, "Total por mês" e linha da estadia em todo cartão) e E357 (#2904, comodidades
agrupadas por categoria). **Leitura 3S**: nenhum elemento novo fora do que cada PR disse; o E394 (#2905) mexe só em texto de e-mail.
Sonda das passadas 23/24/29 com duas classes novas: **cartão sem o rótulo "Total por mês"** e **categoria de comodidades sem ícone**.
15 rotas × 2 larguras.

1. **Imagem quebrada ou vazia, cartão sem foto, rolagem lateral, texto cortado, fundo bege, elemento fixo sobre conteúdo**: nenhum caso real. **Conforme.**
2. **Cartões da busca, home, cidade, favoritos e vitrine do dono**: todos com o rótulo "Total por mês, tudo incluído" e a linha do total da estadia; a foto
   guarda no máximo as 2 pílulas do E626. **Conforme.**
3. **Comodidades do anúncio** (4 anúncios): categorias com ícone e itens com ícone em grade de 2 colunas. As categorias de número ímpar de itens
   (Cozinha com 5, por exemplo) deixam o último item na primeira coluna, à esquerda: é a regra do E313, não um buraco. **Conforme.**
4. **"Imagens não carregadas"**: carrossel do anúncio (fotos 6 a 8, fora da vista) e cartões lazy do `/dashboard`; completam ao chegar à vista. **Conforme.**
5. **Estado "Visto" / "Você já contatou" no texto do cartão** e **nome completo no cabeçalho depois do aceite**: exigem usuário com marca e visita confirmada (sessão real);
   cobertos pelas specs `t166` e `t923`. Ficam para a QA.
6. **Matriz × mockups**: nada novo. Nada a corrigir.

## Qualificação na moldura do assistente (E194) e o que mesclou depois da passada 33 — passada 34 (06/11, modo demonstração, 390 toque e 1280)

Depois da passada 33 mesclou só o #2905 (E394: texto de e-mail e ligação do id nos crons), sem nenhuma tela. **Leitura 3S**: nada visual para medir.
A passada confere o **E194** (🔴 na lista-master) na `main`: já está implementado (#1532, spec `t565`; reconferido no #1660, "nada a corrigir").

1. **Qualificação na moldura do assistente**, em `/dashboard/imoveis/novo` a 390 e a 1280: aparece o selo "Anunciar imóvel", o rodapé fixo do assistente
   ("Antes do Passo 1 · Qualificação 1 de 5", com "Pular") e a barra de progresso contínua; sem rolagem lateral. A Qualificação não abre mais como um
   segundo cadastro. **Conforme.**
2. **E-mails com título + código** (#2905 e #2908): sem tela; coberto por `e394-imovel-nos-emails.test.ts`. Nada a medir.
3. **Matriz × mockups**: nada novo. Nada a corrigir.

## Merges depois da passada 34 — passada 35 (06/11)

Mesclou depois da passada 34 só o #2908 (E394: o `id` do imóvel passado aos e-mails restantes) e o registro da passada 34 (#2910). Os dois são texto de
e-mail, consulta de cron e documentação: **nenhuma tela mudou** (`git diff` de `src/app` e `src/components` desde a passada 34 vazio). **Leitura 3S**:
nada a medir no desenho.

1. **E455**: (i) a barra "Comparar" sobre a 2ª fileira, já mesclada (#2463, E529, guarda `t844`); (ii) o chat "Fale com a Viva" que fecha ao tocar fora e com Esc
   está no rascunho #2765, aguardando QA. Mesclável sem conflito com a `main` atual (simulação de merge limpa). Nada refeito.
2. **E454**: fotos da primeira fileira com prioridade, já mesclado (#2899; os 4 primeiros cartões com `loading="eager"` e `fetchpriority="high"`). Nada refeito.
3. **E457**: rascunho #2767, aguardando QA; também mescla sem conflito com a `main` atual. Nada refeito.
4. **Matriz × mockups**: nada novo. Nenhum defeito novo para registrar.

## Merges depois da passada 35 — passada 36 (06/11; 390, 768 e 1280)

Mesclou depois da passada 35 só o #2913 (E645, Pista B: spec `t1250` que visita `/qualificar` a 390 e 1280 com a régua de console) e o registro da passada 35 (#2912).
`git diff` desde a passada 35: só `docs/matriz-conformidade-mockups.md`, `tests/e2e/cobertura.json` e a spec nova; **`src/` sem diferença**. **Leitura 3S**: nenhuma tela nova
ou alterada para medir a 390, 768 ou 1280.

1. **Telas novas ou alteradas**: nenhuma. Nenhum defeito novo para registrar.
2. **Rascunhos aguardando QA**: #2765 (E455-ii) e #2767 (E457), checks verdes e mescláveis sem conflito com a `main` atual (simulação de merge limpa). Nada refeito.
3. **Matriz × mockups**: nada novo.

## Merges depois da passada 36 — passada 37 (06/11; 390 e 1280)

Mesclou depois da passada 36 só o #2914 (E477, Pista B): auditoria nas ações de servidor (`lib/saida/acoes.ts`, `lib/vistoria/actions.ts`) e **uma página alterada,
`/admin/qualidade`** (+8 linhas, o estado de ausência do E477). Medi `/admin/qualidade` (e `/admin` como controle) a 390, 768 e 1280 no demo: sem imagem quebrada, rolagem lateral, texto
cortado, fundo bege, elemento fixo ou grade desalinhada (6 medições). O estado de ausência em si exige a conta do observador (sessão real): fica para a QA.
Sequência da reativação conferida na `main`: **E194** (#1532 + #1660; evidência na passada 34), **E106** (#1661, `/buscar` com "Publicar pedido" na contagem e o tempo no painel Local, spec `t453`)
e **E52** (#1710, topo da página de avaliadores no padrão das institucionais) já estão mesclados. Nenhum defeito novo.

## Telas mexidas pelos merges de 06/11 de manhã — passada 38 (06/11, modo demonstração, 390, 768 e 1280)

Mesclados depois da passada 37 e medidos aqui: E370 (#2924, validade do pedido desde o início), E371 (#2925, cartão do pedido com internet, destino, transporte e tempo),
E372 (#2926, Meus dados: telefone e CPF), E360 (#2919, local da estadia no Início), E362 (#2920, texto de /parceiros), mais #2922 (E477, telas do admin
somente leitura, Pista B) e #2916 (E283-B, sem tela). **Leitura 3S**: nenhum elemento novo fora do que cada PR descreveu.
Sonda das passadas 23/24/29/33. 14 rotas × 3 larguras (42 medições): `/pedidos/novo` (sem data e com data), `/parceiros`, `/parceiros/buscar`, `/buscar`, home,
`/dashboard`, `/dashboard/pedidos`, `/dashboard/conta/dados`, `/dashboard/conta`, `/admin/contratos/encerramentos`, `/admin/imoveis`, `/admin/servicos`.

1. **Imagem quebrada ou vazia, cartão sem foto, rolagem lateral, texto cortado, fundo bege, elemento fixo sobre conteúdo**: nenhum caso real. **Conforme.**
2. **`/pedidos/novo` (E370)**: a validade aparece sem data de entrada e ganha a data exata com ela, sem rolagem lateral nas três larguras. **Conforme.**
3. **`/dashboard/conta/dados` (E372)**: o formulário carrega, sem rolagem lateral. O "Carregando…" do telefone dura o instante da leitura (não dá para fotografar no demo). **Conforme.**
4. **`/parceiros/buscar` a 768 e 1280**: a sonda marca "grade de 6 itens, última linha com 1": é o formulário de filtros (quatro campos, "Buscar" e a linha inteira do filtro
   de nota fiscal), desenho de formulário e não de cartões. **Conforme (falso positivo).**
5. **`/dashboard` a 768 e 1280**: "imagens não carregadas" nos cartões recomendados `loading="lazy"`; completam ao chegar à vista (como nas passadas 24, 29 e 33). **Conforme.**
6. **Estados que o demo não alcança**: local da estadia no Início (E360, sem estadia ativa), cartão do pedido com destino (E371, sem pedido publicado) e o estado somente leitura do admin
   (E477, conta de observação). Cobertos por testes de unidade; ficam para a QA. Nenhum defeito novo.
7. **Matriz × mockups**: nada novo.

## Varredura geral por blocos — passada 39 (06/11; modo demonstração, 390 e 1280)

Sequência da reserva das 04:00. **E357** (comodidades agrupadas) já está mesclado (#2904): pulado, sem refazer. Sem merges na `main` depois da passada 38 (#2940).
Sonda das passadas 23/24/29/33/38/39 em 55 rotas × 2 larguras (17 públicas, 38 do painel).

1. **Imagem quebrada, rolagem lateral, texto cortado, fundo bege, elemento fixo sobre conteúdo**: nenhum caso real. **Conforme.**
2. **Falsos positivos conhecidos, conferidos um a um**: fotos `loading="lazy"` fora da vista (carrossel de `/imoveis/ube-001..003` a 390, cartões recomendados de `/dashboard` a 1280);
   fundo `data:` SVG lido como imagem; grades de comodidades e mosaico da galeria com última linha ímpar em `/imoveis/*` (desenho); `/cidades/uberlandia` (15 em 4, B2);
   filtros de `/parceiros/buscar` (formulário); "cartão sem foto" em `/privacidade` e `/guias/*` (texto de artigo e JSON-LD, não cartão). **Conforme.**
3. **Matriz × mockups**: nada novo. Nenhum defeito novo a registrar; nenhuma PR de correção aberta por esta passada.

## Cardápio A em ordem — passada 41 (06/11; modo demonstração, 390 e 1280)

1. **Públicas (home, /buscar, imóvel, /empresas, /como-funciona, /ajuda)**: varridas nas passadas 29, 33 e 39 (55 rotas × 2 larguras). Depois da 39 a `main` só trouxe o simulador dos sócios (E646, tela com código de acesso, fora da Pista A) e os títulos de SEO das páginas de polo (#2953, sem tela): nada a repetir. **Conforme.**
2. **Logadas alcançáveis**: passadas 38 a 40 cobrem o painel e o admin estáticos. Esta passada mediu as telas com id que o demo alcança, descobertas pelos links das listas (uma por forma): `/dashboard/imoveis/:id` (+ `/editar`, `/cartao`, `/desempenho`, `/parceiros`, `/conforto`, `/nivel`; `/publicar` redireciona para a lista),
   `/dashboard/avaliacao-imovel/:id`, `/dashboard/visitas/:id`, `/dashboard/locacoes/:id` (vai ao contrato da estadia). 12 medições com a sonda das passadas anteriores (imagem com carregamento real, rolagem lateral, texto cortado, fundo bege, elemento fixo, cartão sem foto, grade): **nenhum defeito.**
3. **Painéis × padrão codificado** (fundo clean, cartões uniformes, grade par, ícone por comodidade): a trava `estilo-padrao` e as de grade passam na suíte (6493 testes); a única grade ímpar real achada na volta (`/admin/financeiro`, passada 40) está na #2954.
4. **Sem medir** (precisam de dados reais, ficam para a QA): `/dashboard/estadia/:id/*` (alteração, confirmada, convidado, encerrar, mensagens, ocupantes), `/dashboard/contratos/:id/ficha`, `/dashboard/servicos/pedidos/:id`, `/admin/parceiros/pedidos/:id`, `/admin/2fa/refazer`.
Nenhum achado novo; nenhuma correção nesta passada.

## Assistente de cadastro × mockups, elemento por elemento — passada 42 (06/11; modo demonstração, 390 e 1280)

Sequência da vigia: **E193** segue no rascunho #2956 (aguarda a QA; não há outro PR dele nem merge); **E194** já está na `main` (#1532 e #1660, spec t565; medido de novo em 390 e 1280: a qualificação traz o selo "Anunciar imóvel" e o rodapé
"Antes do Passo 1 · Qualificação 1 de 5" com a mesma barra do "Passo X de 10"). Mockups da branch `mockups` comparados lado a lado com a tela real nos passos da reprova (6, 8 e 9), a 1280 (e a 390 nos mesmos passos).
Inventário dos 10 passos (blocos abertos): nenhuma caixa quadrada, lista suspensa, pílula nem interruptor fora de cartão (com a #2956).

Diferenças listadas (mockup → real), todas já conhecidas e dentro do padrão codificado:
1. **Fundo**: mockup bege; real fundo clean (E166, o bege foi retirado de propósito). Cartão branco com sombra: igual.
2. **Cabeçalho**: mockup com marca e "60% · Passo 6 de 10" no topo; real tem a marca com "Precisa de ajuda?" e "Sair" no topo e o progresso no rodapé fixo ("Passo 6 de 10 · 7% pronto", barra verde contínua). Botão "Continuar" verde-escuro cheio, igual (rótulo com seta no real).
3. **Passo 6 (Regras)**: o mockup traz **interruptores** (Permite visitas, Visitas podem pernoitar, Aceita fumantes, Permite festas) e os horários do silêncio já abertos; o real traz **cartões grandes** (Mobiliado, Pets, Crianças, Fumar) e os blocos de Convivência (Silêncio, Festas, Visitas) como cartão que abre o grupo. **Conflito a decidir**: o mockup desenha toggle; a reprova do E193 (06/11) e a decisão de "padrão único de cartões" mandam cartão. Segui o E193; se o Daniel preferir o toggle do mockup nesse passo, é decisão de desenho (e voltaria o terceiro estilo).
4. **Passo 8 (Preço)**: título e subtítulo iguais ("Quanto custa por mês?"); mockup tem Aluguel, Condomínio, Contas e Caução em linhas e o "Total por mês" num cartão verde-claro com o botão dentro; real tem Valor mensal, Condomínio, Despesas de consumo (escolha em cartão), "O que vai para o seu bolso" e o botão no rodapé fixo. Mais campos que o mockup (consumo e bolso), mantidos.
5. **Passo 9 (Disponibilidade)**: datas em campo de digitar com calendário do site e escolha em cartão; o mockup também desenha campos de data.
6. **Prévia do anúncio**: igual em posição (coluna à direita); no demo o cartão sai sem foto ("A foto principal aparece aqui") porque o rascunho de demonstração não tem fotos; com foto, mostra a capa.
7. **Índice dos passos** (1 a 10, com estado): existe no real, não no mockup (E602).

Nenhum defeito novo; nenhuma correção nesta passada. Varredura geral (imagem, elemento fixo, estouro lateral) nos 10 passos a 390 e 1280: sem rolagem lateral; o "N" no canto é o indicador do servidor de desenvolvimento, não da tela.

## Assistente × mockups, continuação (passos 1–5, 7 e 10) — passada 43 (06/11; modo demonstração, 1280 × 720 e 390)

Continua a passada 42 nos passos que ela não comparou. Telas reais a 1080 × 720 (a medida dos mockups) e 390, sonda de imagem/estouro/elemento fixo: sem rolagem lateral e sem imagem quebrada nos 10 passos (o "N" no canto é o indicador do servidor de desenvolvimento).
**E193 (#2956)**, retomado: os Passos 6, 8 e 9 hoje só têm cartão grande para escolher (Convivência, negociação, garantias, consumo, faixas, duração) e campo para digitar (valor, condomínio, datas, horários); nenhum interruptor, caixa, lista ou pílula. Os testes de unidade passam; os specs de laboratório (t620, t677, t680) rodam no CI `lab-critico`, não aqui.

Diferenças (mockup → real), todas dentro do padrão codificado:
1. **Passo 5 (Comodidades)**: o mockup é uma grade 2 × 4 de cartões com ícone; o real agrupa em "Pronto para trabalhar de casa" (essenciais e extras, com contador "0 de 4 itens essenciais") e traz o aviso "Campos com * são obrigatórios". Mesmos cartões com ícone e ✓; o agrupamento é o do E357/E416.
2. **Passo 10 (Revisão)**: o mockup tem "Lista de conferência" com ✓ verdes e, ao lado, o cartão do anúncio com preço e o botão "Publicar anúncio" dentro dele; o real tem "Antes de publicar" com a contagem do que falta, cada item com "Resolver", e o botão fica no rodapé fixo (liberado com a lista completa). No demo a lista sai incompleta (rascunho sem fotos/endereço), por isso os círculos vazios.
3. **Rótulos do progresso**: o mockup mostra "Passo X de 10" em pílula no topo; o real tem o índice dos 10 passos (E602) e o "Passo X de 10 · N% pronto" no rodapé.
4. **Tipografia e cor**: título grande em preto-tinta e subtítulo cinza, como o mockup; verde do botão e da seleção (`forest`) igual; cartão de escolha selecionado em verde-claro com borda verde e ✓ redondo, como o mockup.
Pendentes de desenho (já na matriz): `cadastro-imovel-07-descricao` (linha de "Destaques") e a pergunta sobre toggle × cartão no Passo 6 (passada 42, ponto 3). Nenhum defeito novo.

## Passada 44 (06/11; modo demonstração, 1080 × 720 e 390) — só o que mudou desde a 43

A `main` não teve tela nova depois da passada 43 (só a matriz); nada a repetir no E193 (#2956, rascunho) nem no E194 (já na `main`: #1532, #1660, t565).
`cadastro-imovel-07-descricao` reconferido contra o mockup: título "Título e descrição do anúncio", subtítulo, campos Título e Descrição e a prévia à direita **iguais**; o mockup ainda traz uma linha de "Destaques" (Mobiliado, Wifi incluído, Permitido pets) abaixo da descrição, que o real não tem. São pílulas — o oposto do padrão único de cartões do E193 — e uma função nova (destaques escolhidos à mão, além das comodidades e regras que o anúncio já mostra): **continua decisão do Daniel**, sem mudança.
E446 (páginas): o #2971 agora consome a fonte única da Pista B (#2970, `baseDaVitrine`); no demo a cidade diz "15 imóveis em Uberlândia" a 390 e 1280, igual à busca. Nenhum defeito novo.

## E712 (C4) — DECISÃO DO DANIEL: o topo da home NÃO muda (Pista A)

- **Tela / mockup:** `/` × `publico-home`.
- **Decisão (Daniel, 08/11/2026, por voz, registrada no chat do coordenador):** "a busca fica no hero, não na faixa do cabeçalho". O topo da home **não** é alinhado ao mockup `publico-home`: o hero (foto/vídeo de fundo, UMA busca "Para onde você vai?", "Publicar pedido de moradia") e a busca ficam como estão. Isto **revoga** a ordem anterior de alinhar o cabeçalho ao mockup.
- **As duas decisões do dia 08/11/2026 (mockup `publico-home`):** (1) "a busca fica no hero, não na faixa do cabeçalho"; (2) revisão: a home NÃO muda em nada no topo/hero/busca — ficam como estão ao vivo. A (2) prevalece e inclui a (1).
- **Decisão final (Daniel, 08/11/2026, reiterada ao coordenador):** a home NÃO muda em nada no topo; "hero e busca ficam exatamente como estão ao vivo hoje". Confirmado no diff do PR #3460: só `docs/matriz-conformidade-mockups.md` muda (nenhum arquivo de `src/` nem de `tests/`), então hero e busca são idênticos aos da `main`.
- **Vale até nova ordem dele.** Enquanto isso, a divergência do topo contra `publico-home` é DECIDIDA, e não achado aberto; ela se apoia na ordem `bab1b2aa` (spec t66), no vídeo institucional v3 (t177) e na conformidade de 30/10 (t730), que seguem protegendo o hero.
- **Registro das diferenças (passada 88), mantido só como histórico:** fundo (vídeo × bege), título, ação principal (busca única × "Buscar moradia" + "Publicar pedido de moradia"), linha de apoio, imagem (vídeo de fundo × foto na moldura), destaques, faixa "Para proprietários", logo, menu e rodapé do celular.
- **PR #3460:** o alinhamento do topo foi revertido (o hero e a busca ficam idênticos aos da `main`); o PR passou a carregar só este registro.

## Pista 4 — ronda 1 (12/12/2026; 390 e 1280)

Fonte: os mockups do ramo `mockups` — os de 24/10 (`docs/mockups/*.webp`) e as sequências de 12/12 (`docs/mockups/*-sequencia-completa-*.html`, commit `135ee7f`). Sem conta real nem dado de produção: não havia chave da porta de QA. Usei três fontes:
- o modo demonstração local;
- as linhas de base do t245, gravadas com sessão real: o Perfil a 07/12 e o Início do dono a 11/12;
- as peças dos PRs montadas localmente com os dados dos seus testes de renderização (nada disso entra no repositório).

**Decisões do Gerente (12/12) que valem para toda a ronda:**
1. **Verde.** Manda o tom dos mockups aprovados (`#0B5136`). O token do código é `#1C6B3A`: a diferença é marcada tela a tela, e quem muda o token é a pista dona da tela.
2. **Central da equipe.** Segue o cabeçalho do mockup (pílula "Central da equipe"), não a casca antiga do admin.
3. **Dinheiro no texto.** Onde o mockup diz que o pagamento passa "dentro da Viva", manda a regra decidida (o pagamento vai direto ao proprietário). O conflito está na ronda do coordenador: é **pendência conhecida**, não não conformidade.

**Diferenças comuns a todas as sequências de 12/12:**
- o verde (decisão 1);
- botões cheios mais leves que o desenho: 14 px / 600 e 44 px de altura, contra 15–16,5 px / 800 e cerca de 50 px;
- as pílulas de estado de contorno tracejado não existem.

### Telas na `main` contra os mockups de 24/10

| Tela | Estado | Diferenças |
|---|---|---|
| `conta-seguranca` | Não conforme | O mockup é um resumo em 3 cartões: identidade com selo, entrada com o interruptor das duas etapas, e "Senha (opcional)" com seta. O real abre formulários (duas etapas, troca de senha em 3 campos, sair de todos), com a identidade no fim, em esqueleto. A sequência de 12/12 (abaixo) substitui este mockup. |
| Conta, todas as secções, a 390 | Parcial | O título fica centrado a 36 px e quebra em 2 linhas; no mockup fica à esquerda, numa linha, ao lado da seta. |
| Menu lateral da Conta, a 1280 | Parcial | "Segurança e verificações" quebra em 2 linhas. Na tela Ajuda nenhum item fica activo (a Ajuda saiu do menu pelo E493). |
| `perfil-01-topo-espelho` | Parcial | A coluna da prévia ocupa ~22% da largura, contra 34% no mockup, e o selo "É assim que o proprietário te vê" e o subtítulo quebram em 2 linhas. |
| `perfil-03-papeis-*` | Parcial | "Quero morar" desligado e sem o selo "Ativo"; os três cartões têm foto. A 390 fica um esqueleto no fim da página (a confirmar com sessão). |
| `perfil-04-dados` | Parcial | "Salvar" é contornado; no mockup é cheio. Falta o selo "E-mail confirmado" no campo. |
| `perfil-05-privacidade`, `perfil-06-notificacoes` | Parcial | Interruptores menores (~36×20 contra 56×30) e de verde claro. "Novidades" vem ligado (a confirmar com sessão). |
| `perfil-07-pagamentos` | Parcial | Falta o cartão "Como você recebe (proprietário)", com a chave Pix. |
| `perfil-08-ajuda-sair` | Parcial | Falta "Sair da conta". |
| `painel-proprietario` | Parcial | "Peça na Viva" com dois botões contornados iguais, sem hierarquia. "Próximo passo" sem a foto do imóvel. O aviso é um cartão amarelo-claro e não a faixa âmbar colada ao topo. "Resolver agora" estica ~700 px a 1280. |
| Barra de baixo (E1404) | Para decisão | Os rótulos curtos "Chat" e "Interesse" contra "Mensagens" e "Interessados" do mockup. |

### Sequências de 12/12 com PR (o veredito está no PR)

| Sequência | PR | Veredito |
|---|---|---|
| Mensagens, fatia 1 (telas 5, 6, 12 e 13) e a lista (1, 8 e o computador) | #4602 (fundido) | Não conforme |
| Mensagens, fatia 2 (telas 3, 4 e 10) | #4612 | Não conforme: o envio travado está a amarelo e no mockup é vermelho; a tela 10 é um modal e no mockup é uma tela |
| Mensagens, fatia 3 (telas 11 e 15) | #4615 | Não conforme: hierarquia dos botões e pílulas |
| Proposta, fatia 1 (tela 14) | #4603 | Não conforme: a prévia tem 13 linhas densas, contra 6 limpas no mockup |
| Contrato, fatia 2 (telas 6, 7, 9 e 13) | #4604 | Não conforme; o texto do dinheiro na tela 7 é pendência conhecida |
| Central, fatia 0 (tela 7) | #4610 | Não conforme no cabeçalho (decisão 2); a lista bate com o mockup |

Sem revisão visual (precisam de sessão de teste ou de laboratório): Proposta, telas 1 a 4, 11 e 12; fechamento (#4605); o formulário vivo da tela 10 das Mensagens.

### Sequências de 12/12 ainda sem PR de construção (comparadas com a `main`)

**Pedido de moradia** (12 telas) — **sequência por construir.**
- O real (`/pedidos/novo`) é **um formulário único e longo**, com 5060 px a 390. Tem campos que o mockup não tem: bairros, trabalho ou estudo, quartos, "precisa de", internet, valor mínimo e apresentação.
- O mockup tem:
  - a tela de começo (os 3 passos e "Quem vê o seu pedido");
  - 3 passos: "Onde e quando", com as datas flexíveis; "Quanto e quem vai", com o teto único "tudo incluído" e os pets da conta; e "Os motivos da mudança", com até 3 por ordem e o interruptor de partilha;
  - "Rever o pedido", "Pedido no ar", "O meu pedido" (editar, pausar, encerrar), "A cidade sem anúncios" (lista de interessados), "Os meus pedidos" (limite de 2) e os estados sem resposta e expirado.
- O real em `/dashboard/pedidos` tem abas (Pedidos de moradia · Candidaturas · Propostas); o mockup tem "Os meus pedidos" com os cartões e o limite.
- Em `/pedidos/novo` a demonstração local deu um erro de hidratação. Pode vir da sessão injetada: é para a Pista 3 confirmar.

**Minha conta** (17 telas) — **não conforme.**
- **Tela 1:**
  - o mockup tem o cabeçalho com avatar, nome, "Na Viva desde" e o selo da identidade, a troca Morador/Proprietário, e dois grupos (O meu perfil · Identidade e confiança · Os meus dados fiscais · Notificações / Os meus imóveis · Os meus pets · Como os outros me veem · Privacidade e os meus dados · Sair da Viva);
  - o real tem uma lista de 8 a 10 itens com ícone, sem cabeçalho, sem a troca de modo, sem dados fiscais, pets nem "Como os outros me veem";
  - a 1280, `/dashboard/conta` abre o Perfil, vazio em modo demonstração.
- **Tela 3** (Identidade e confiança): o real `/dashboard/verificacao` é o cartão "Crie seu passaporte de locação"; o mockup é a lista de estados (Confirmada, Verificado, Em dia) com "O que a identidade destrava" e os selos opcionais.
- **Tela 4** (dados fiscais): não existe. "Meus dados" não tem tipo PF/PJ nem endereço fiscal, e o botão é "Salvar" contornado; no mockup é "Guardar" cheio.
- **Tela 5** (Notificações): o real põe os temas primeiro e os canais depois; o mockup põe os canais primeiro. Falta "Horário de silêncio". "Novidades" vem ligado e no mockup vem desligado.
- **Tela 6** (Como os outros me veem): "Seu perfil público" não lê sem sessão.
- **Tela 7** (Privacidade e os meus dados): o real tem 3 interruptores e links; o mockup tem "Descarregar os meus dados" ("Pedir a cópia"), "O que a Viva guarda, e porquê" e "Falar com a Viva".
- **Tela 8** (Apagar a conta): o real tem Pausar · Apagar meus dados · Encerrar com pendências; o mockup tem "O que é apagado", "O que fica, e porquê", o aviso âmbar e "Apagar a minha conta" contornado a vermelho.
- **Telas 9 a 17** (conta apagada, identidade por confirmar, passo da CAF, em análise, expirada, mudar e-mail e telefone, formas de entrar, pets e ficha do pet): não há tela equivalente para comparar.

**Segurança** (10 telas) — **não conforme; a maior parte por construir.**
- O real tem uma página só (`/dashboard/conta/seguranca`): duas etapas por app autenticador, troca de senha, sair de todos os aparelhos e a lista de verificações.
- O mockup tem:
  - "Acesso e segurança", um resumo com a pílula "Tudo certo" e 4 entradas (Formas de entrar, Sessões e aparelhos, Confirmação extra no dinheiro, Alertas, Recuperar o acesso);
  - as telas Sessões e aparelhos, Confirme que é você (código de 6 dígitos), Alerta de aparelho novo, Não fui eu, Recuperar o acesso, A Viva nunca pede o seu código, O código que não chega, A sua atividade recente e Perdi o celular.
- O mockup não tem senha nem app autenticador. A tela 3 diz "por Pix, dentro da Viva": é pendência conhecida (decisão 3).

**Varredura 390/1280** (Conta, Pedido, Mensagens, Central e Segurança): nenhum estouro horizontal, nenhuma imagem partida e nenhum texto cortado. Os filtros das Mensagens a 390 ficam num carrossel com o terceiro cortado à vista.

### Pista 4 — ronda 2 (12/12): painéis do celular e página do anúncio

| Sequência | PR | Veredito |
|---|---|---|
| `area-logada-paineis-celular`, telas 3 a 5 (Meus imóveis, Interessados e Ganhos vazio) | #4640 (as fatias do E1467 já estão na `main`) | Não conforme: cartão de imóvel carregado, com o botão cheio onde o mockup tem contornado; 4 acções por interessado; abas que o mockup não tem; "Interesse" em vez de "Interessados" |
| `area-logada-paineis-celular`, telas 1, 2 e 6 (Inícios) | — | Não revistas: a demonstração mostra o painel de exemplo. Ficam para a ida com sessão, com o E1425 (#4578 e #4582) |
| `pagina-anuncio-ube003-completa-*` | #4586 | Não conforme: 13 diferenças de estrutura (avisos repetidos, preço e tempo de resposta repetidos, secções sem cartão, calendário de 3 meses, regras só com a duração, bloco dos níveis) e o verde |
| "Bom saber" fechado com a frase-resumo | #4661 | Por rever: nota deixada no PR |

O texto "O pagamento é feito dentro da Viva" do mockup dos Ganhos é pendência conhecida (decisão 3).

**Mockups pedidos que não estão no repositório.** `chamados-estadia-celular/desktop.html` e `ferramentas-proprietario-celular/desktop.html` não estão em nenhum ramo de `origin`. A sessão da Pista 4 não alcança o computador do Daniel, por isso não entraram em `docs/mockups`.

## Pista 4 — ronda 3 (12/12)

**Menu único (#4618, cabeça `0774e9e8`, assumida como a correcção da Code 7):** conforme na forma contra o mockup de 11/12. Faixa de 44/56 px, barra de 61 px só no celular, painel pela direita (384 px a 1280), cartão "Ver perfil", grupos, Conta/Ajuda, Sair a vermelho, verde `#1C6B3A` igual ao mockup. Ficam por verificar com uma conta de teste: o nome e as iniciais, os contadores e os grupos do proprietário (dependem de `temImovel`). O mockup do menu, de 11/12, está no verde antigo; quando o token mudar para `#0B5136`, o menu acompanha.

**Estadia (E1470: #4663, #4664, #4667) e ferramentas (E1471: #4662, #4665):** não revistas. Os mockups `chamados-estadia-{celular,desktop}.html` e `ferramentas-proprietario-{celular,desktop}.html` não estão em nenhum ramo do `origin`; o `mockups` acaba no `135ee7f8`.

### Ronda 3, perna da Estadia (mockups em `052c8193`)

| Mockup | Telas | PR | Estado |
|---|---|---|---|
| `chamados-estadia-celular` | 1–5, 10, 16, 17 | #4663 (F1) | Não conforme |
| `chamados-estadia-celular` | 6, 15 · desktop d4 | #4664 (F2) | Não conforme |
| `chamados-estadia-celular` | 8, 9, 11–14 · desktop d5 | #4667 (F3) | Não conforme |
| `chamados-estadia-desktop` | d1, d2 (lista + conversa ao lado) | #4663 | Não conforme |
| `ferramentas-proprietario-{celular,desktop}` | — | #4662, #4665 | Por rever (ronda 4) |

O padrão comum: as telas reaproveitam o cartão antigo da manutenção (`CartaoOrdem`) em vez das telas aprovadas. Faltam as pílulas de categoria, o seletor Normal/Urgente, as linhas compactas com título, a conversa em balões, os estados vazio e antes da entrada com acção, e os dois painéis no computador. A varredura a 390 e a 1280 não encontrou estouro nem imagens partidas. A 390, o ícone do relógio dos prazos cai numa linha própria.

## Pista 4 — ronda 4 (12/12): ferramentas do proprietário (mockups em `052c8193`)

| Mockup | Telas | PR | Estado |
|---|---|---|---|
| `ferramentas-proprietario-celular` / `-desktop` | 1 · d1 (Todas as ferramentas) | #4662 (F1) | Não conforme |
| `ferramentas-proprietario-celular` / `-desktop` | 2, 3, 4 · d2, d3 (simulador, mobília, impostos) | #4665 (F2) | Não conforme |
| `ferramentas-proprietario-celular` / `-desktop` | 5–11 · d4, d5 | sem PR revisto | Por rever |

O F1 tem os dois grupos certos, mas usa cartões altos com fotografias de banco; faltam Resumo do mês, Comparar e Preço Justo, e os nomes divergem. No F2, o mockup abre com o resultado calculado das casas e poucos campos; o real abre com o formulário e põe o resultado no fim (o simulador tem 7 956 px a 390). A varredura a 390 e a 1280 está limpa.

## Pista 4 — varredura menu → destino (preparada a 12/12, por correr)

Referências: `menus-laterais-celular.html` e `menu-destinos-celular.html`, aprovados pelo Daniel (ramo `mockups`, commits `d2a6d8d0` e `139ae1d3`). A varredura corre quando caírem a construção do menu (#4618) e a dos destinos.

**Ordem esperada do menu (13 entradas):**

| # | Entrada | Abre | Destino no mockup |
|---|---|---|---|
| — | Cartão "Ver perfil" | página | d1 Ver perfil (o perfil como os outros o veem) |
| 1 | Pedidos de moradia ↗ | página | d2 lista do proprietário, d3 detalhe de um pedido |
| 2 | Ferramentas do morador ▾ | grupo | Visão geral · Meus pedidos (d4) · A minha estadia · Chamados · As minhas verificações (d5) |
| 3 | Ferramentas do proprietário ▾ | grupo | Visão geral · Todas as ferramentas · Ganhos · Simulador do imóvel · Análise da carteira · Contratos e blocos ↗ · Recibos e documentos ↗ · Agenda e calendário |
| 4 | Editar anúncio | página | d6 escolher a casa |
| 5 | Meus imóveis | página | d7 |
| 6 | Imóveis favoritos | página | d8 |
| 7 | Buscas salvas | página | d9 |
| 8 | Conta ▾ | grupo | Assinaturas e pagamentos ↗ (d10) · Notificações ↗ (d11) · Documentos e verificação (d12) · Dados fiscais (d13) |
| 9 | Anuncie o seu imóvel ↗ | página | d14 |
| 10 | Fale com a Viva ↗ | página | d15 |
| 11 | Avalie o aplicativo ↗ | página | d16 |
| 12 | Configurações | página | d17 |
| 13 | Sair | confirmação | d18; a versão aparece no fim do painel |

**Prévia contra a cabeça `2f231828` do #4618:** esta cabeça ainda segue o mockup de 11/12. Tem Início · Minha moradia · Meus imóveis · Contratos e dinheiro · Ferramentas · Mensagens · Anunciar meu imóvel · Área da equipe · Conta · Ajuda · Sair, e os grupos mudam conforme o papel. Não corresponde à lista acima.

**Rotas já existentes na `main`:**
- já existem: `/dashboard/favoritos`, `/dashboard/buscas`, `/dashboard/imoveis`, `/dashboard/pedidos`, `/dashboard/verificacao`, `/dashboard/notificacoes`, `/dashboard/assinatura`;
- a vigiar: `/favoritos` existe também na área pública, o que pode dar destino duplicado;
- sem rota: Configurações, Avalie o aplicativo e Dados fiscais.

## Pista 4 — ronda 5 (13/12): ferramentas F3, F4 e F5 (mockup actual `9ccb6fc4` + `65c75e6b`)

**Correcção:** a ronda 4 usou a versão `052c8193` das ferramentas. A tela 1 mudou depois (4 grupos e 20 ferramentas), por isso o veredito da tela 1 passa para o #4682. As telas 2 e 3 do mockup não mudaram. A tela 4 só mudou na largura das barras, e o veredito do #4665 mantém-se.

| Mockup | Telas | PR | Estado |
|---|---|---|---|
| `ferramentas-proprietario-celular` | 5–8 (Ganhos, Agenda, Recibos, Resumo do mês) | #4674 (F3) | Não conforme |
| `ferramentas-proprietario-celular` / `-desktop` | 9, 10, 11 · d4, d5 (Comparar, Preço Justo, sem casas) | #4676 (F4) | Não conforme |
| `ferramentas-proprietario-celular` / `-desktop` | 1, 11 · d1 (os quatro grupos) | #4682 (F5) | Parcial: grupos, nomes e ordem certos; forma e fotos não |
| `ferramentas-proprietario-celular` | 12–22 · d6–d8 | sem PR revisto | Por rever |

Quatro entradas da fonte das ferramentas apontam para âncoras que não existem (`#preco-justo`, `#resumo`, `#desempenho`, `#mensagens-programadas`). Isto dá destinos duplicados, e a varredura menu → destino tem de o apanhar.

## Pista 4 — ronda 6 (13/12): ferramentas, telas 12–22 e d6–d8

Mockup: o ramo `mockups` foi buscado de novo no início da ronda. A cabeça é `139ae1d3`; a última mudança nas ferramentas continua a ser a `65c75e6b`, a mesma da ronda 5.

| Telas | PR | Cabeça revista | Estado |
|---|---|---|---|
| 12 · d6 Análise da carteira | **sem PR** (o #4685 diz que a carteira mantém a página) | — | Por rever quando houver PR |
| 13 Desempenho do anúncio | #4685 (E1472 F0) | `ec666585` | Não conforme |
| 14 Orçamentos | #4685 | `ec666585` | Não conforme |
| 15 Fechamento | #4685 | `ec666585` | Não conforme |
| 16 · d7 Contratos e blocos | #4685 | `ec666585` | Só o estado vazio foi visto (demo) |
| 17 · d8 Garantia locatícia | #4685 | `ec666585` | Não conforme |
| 18 Verificação de identidade | #4685 | `ec666585` | Estado diferente; não comparável por inteiro |
| 19 Solicitações de manutenção | #4685 | `ec666585` | Não conforme |
| 20 Seguro incêndio | #4685 | `ec666585` | Não conforme (falta "Avisem-me quando abrir") |
| 21 Respostas rápidas | #4685 | `ec666585` | Não conforme |
| 22 Mensagens programadas | #4685 | `ec666585` | Não conforme |

### Cabeças revistas nas ferramentas (todas as rondas)

| PR | Cabeça revista | Ronda | Cabeça em 13/12, ronda 6 |
|---|---|---|---|
| #4662 F1 | `f7f32b5e` (pilha do F2) | 4; corrigida na 5 | `699ce644`: mudou depois da revisão |
| #4665 F2 | `f7f32b5e` | 4 | `8186a457`: mudou depois da revisão |
| #4674 F3 | `e810dcc7` (pilha do F5) | 5 | `f25d37ea`: mudou depois da revisão |
| #4676 F4 | `e810dcc7` (pilha do F5) | 5 | `2e02316c` |
| #4682 F5 | `e810dcc7` | 5 | `e810dcc7` |
| #4685 E1472 F0 | `ec666585` | 6 | `ec666585` |
| #4688 menu = página | não revisto (é do menu e entra na varredura menu → destino) | — | `24a92dc3` |

## Pista 4 — ronda 7 (13/12): cabeças novas do #4662, #4665 e #4674

Mockup: o ramo `mockups` foi buscado de novo. A cabeça é `139ae1d3`; a última mudança nas ferramentas continua a ser a `65c75e6b`.

| PR | Cabeça anterior | Cabeça revista (ronda 7) | O que mudou | Estado |
|---|---|---|---|---|
| #4662 F1 | `239d2bfb` | `699ce644` | Cura "sem casa, só as de decidir" | Com casa: igual pixel a pixel, não conforme. Sem casa: não conforme (o dia a dia some sem explicação nem botão; "Também no seu painel" continua à vista) |
| #4665 F2 | `f7f32b5e` | `8186a457` | Guarda de mutantes (testes) e merge do F1 | Igual pixel a pixel; não conforme (veredito da ronda 4) |
| #4674 F3 | `3eb51a8b` | `f25d37ea` | Guarda de mutantes (testes) e merges | Igual pixel a pixel; não conforme (veredito da ronda 5) |

**Notas:**
- "Sem casa" foi visto forçando `temImovelAnunciado` a `false` só na worktree de rascunho; o modo demonstração devolve sempre `true`.
- A tela 11 do F5 (#4682) continua por ver: a página do F5 usa outra regra de "tem casa" (`casasParaComparar`), que o #4688 cura.
- O #4685, na cabeça `ec666585`, já troca as quatro âncoras mortas da ronda 5 por páginas próprias. O "Resumo do mês" ganhou página, mas ainda sem os números do mês. O "Preço Justo" ganhou página, mas no modo demonstração mostra "ainda não está ligada".
- A nota "calcula, conecta e documenta", na página das ferramentas, parte-se em 3 colunas a 390. Já acontece na `main`.

## Pista 4 — ronda 8 (13/12): pedido de moradia, Minha conta F1, anúncio e painel

**Mockups:** o ramo `mockups` foi buscado de novo e a cabeça continua a ser a `139ae1d3`. O pedido está em `135ee7f8`. A Minha conta está em `65c75e6b`, onde só mudou o texto dos dados fiscais.

**Como foi visto:** na demonstração local (`?demo=1`), sem conta de teste. O que depende de sessão logada fica marcado como **NÃO PROVADO**.

**Cartões de aprovação:** nenhum apareceu nesta ronda.

| PR | Cabeça revista | Telas | Estado |
|---|---|---|---|
| #4647 E1418 F1 | `0ee4557c` (vista na pilha `3fabda16`) | Pedido 1–5 · d1 | Não conforme |
| #4668 E1418 F2 | `68b2c4d1` (vista na pilha `3fabda16`) | Pedido 6, 7, 10–12 · d2 | NÃO PROVADO: precisa de sessão. Na tela 10 só se viu o estado vazio da demonstração |
| #4670 E1418 F3 | `3fabda16` | Pedido 8 · 9 | 8: parcial. 9: NÃO PROVADO (só o estado vazio da demonstração) |
| #4678 Minha conta F1 | `d4fcc4f4` | Conta 1, 2, 6 · d1 | Não conforme na forma. O conteúdo do perfil fica NÃO PROVADO |
| #4586 E1454 fatia 1 | `78345b36` (a mesma cabeça revista a 12/12) | Anúncio | Linhas 8 e 9 mantêm-se |
| #4640 E1467 | `cabd854a` (merge da `main` sobre `4121638d`) | Painel: Meus imóveis, Interessados | Igual pixel a pixel à ronda 2. Linhas 10 e 11 mantêm-se |

### Defeitos novos, para o Gerente numerar

| Cabeça | Pista dona | Defeito |
|---|---|---|
| #4647@`0ee4557c` | E1418 F1 | Pedido, todos os passos: a faixa verde com foto "Deixe os imóveis virem até você" aparece em cada passo. O mockup não tem herói |
| #4647@`0ee4557c` | E1418 F1 | Pedido, todos os passos: o aviso de pré-lançamento e o rodapé público repetem-se. A página tem cerca de 3 000 px a 390, contra cerca de 500 no mockup |
| #4647@`0ee4557c` | E1418 F1 | Pedido, passo 1: os rótulos ficam por fora, quando o mockup usa cartões com o rótulo dentro. Há um seletor "Por quanto tempo" e "Bairros preferidos" a mais, e falta "As datas são flexíveis" (o PR diz que isto precisa de decisão) |
| #4647@`0ee4557c` | E1418 F1 | Pedido, passo 2: falta a linha "quem vai morar · pets" com o pet da conta |
| #4647@`0ee4557c` | E1418 F1 | Pedido, passo 5 "Rever": há "Alterar" em cada linha, falta a linha "Datas flexíveis" e não aparece o aviso âmbar |
| #4647@`0ee4557c` | E1418 F1 | Pedido, computador (d1): o real é passo a passo com foto de herói. O mockup é uma página única, com o formulário e o cartão "É isto que os proprietários veem" |
| `main`@`7a983e5e`, também no #4647 | dona do `CampoDestino` (o comportamento confirma-o a Pista 3) | Causa da linha 7: no passo 2, o `CampoDestino` (`src/components/busca/campo-destino.tsx:303`, "Outro local") abre um `<form>` dentro do `<form>` do pedido, o que dá 2 erros de hidratação na consola |
| #4670@`3fabda16` | E1418 F3 | Pedido, tela 8 (`/cidades/sao-paulo`): os botões são pequenos e à esquerda, em vez de largura total. Há ilustração e caminho de navegação em vez de "← Voltar". Os cartões "Entre na lista" e "Enquanto isso" estão certos |
| #4678@`d4fcc4f4` | Minha conta | Conta, tela 1: o h1 diz "Conta" e não "Minha conta". Faltam o cabeçalho de quem é (foto, nome, "Na Viva desde", selo de identidade) e a troca Morador/Proprietário. A lista é plana, com 12 itens com ícone e nomes diferentes ("Perfil", "Dados", "Pagamentos", "Ajuda", "Painel admin", "Sair"), em vez dos dois grupos do mockup (o PR declara que a lista não foi reorganizada) |
| #4678@`d4fcc4f4` | Minha conta | Conta, telas 2 e 6: o título vem centrado e grande ("Perfil", e "Como os outros me veem" em 3 linhas), com "‹" ou "← Perfil". O mockup alinha à esquerda, usa "← Voltar" e o título "O meu perfil" |
| #4678@`d4fcc4f4` | Minha conta | Conta, computador (d1): à esquerda há só o menu "CONTA", sem o cartão de quem é. A coluna da direita fica vazia na demonstração (NÃO PROVADO) |

**Notas:**
- A 390 não há estouro horizontal em nenhuma rota desta ronda.
- O emblema laranja "N · 1 Insight" é a ferramenta de desenvolvimento do Next e não conta.
- A barra de baixo, na demonstração de administrador, tem 6 entradas ("Chat" em vez de "Mensagens", mais "Conta"). O mockup tem 5. Fica para a varredura menu → destino (#4618 e #4688).
- NÃO PROVADO, por falta de sessão: pedido 6, 7, 9 a 12 e d2; o conteúdo das telas 2 e 6 da conta (a tela 6 diz "Não foi possível ler seu perfil agora" na demonstração).

## Pista 4 — check-in e check-out (13/12): telas 1 a 4 e o aviso de horário

**Mockups:** `checkin-checkout-completo-celular.html` e `-desktop.html`, no ramo `mockups` em `139ae1d3` (última mudança: `65c75e6b`).

**Como foi visto:**
- Sem conta de teste, a rota real (`/dashboard/estadia/[id]/conferencia/…`) dá 404 na demonstração, porque `carregarEstadia` precisa de Supabase.
- Por isso, os **componentes dos PRs** foram montados numa bancada só da worktree de rascunho, debaixo de `/dashboard/estadia/`. A bancada usa a mesma casca, as mesmas abas e as mesmas funções puras (`aberturaDaConferencia`, `roteiroDaConferencia`, `capturaDoComodo` e `aoChegar`), com dados de exemplo iguais aos do mockup.
- Isto prova a forma de cada componente. A página real, com dados de sessão, fica NÃO PROVADA.
- As fotos e os logótipos do mockup vêm de `images.unsplash.com` e `cdn.simpleicons.org`, que a rede desta sessão bloqueia. A cor e o brilho das fotos ficam NÃO PROVADOS; a posição e a proporção vêem-se pelo espaço que ocupam.

| Tela | PR @ cabeça | Veredito |
|---|---|---|
| 1 · A chegada | #4701 @ `47c161b2` (fundido) | Não conforme (componentes na bancada; a página real precisa de sessão) |
| 2 · Abertura da entrada | #4702 @ `dc58de03` (vista na pilha `5514c4e6`; o #4702 só acrescenta um teste) | Não conforme |
| 3 · Roteiro | #4703 @ `6b1c0020` (vista na pilha `5514c4e6`) | Não conforme |
| 4 · Abertura da saída e captura | #4704 @ `5514c4e6` | Não conforme |
| Aviso da hora de entrada | #4707 @ `15a29dfe` | NÃO PROVADO: não há mockup aprovado do aviso e ele só aparece ao dono logado. Na bancada, sem estouro a 390 nem a 1280 |

### Defeitos, para o Gerente registar (CK-n é numeração local da Pista 4)

| # | Cabeça | Tela | Defeito |
|---|---|---|---|
| CK-1 | #4701@`47c161b2` | 1 | Não há a página "A sua chegada". O bloco "Ao chegar" fica depois da linha do tempo, e o Waze e o Google Maps ficam no painel "Local", abaixo do calendário. Faltam o título "A sua chegada" com "Entrada em DD/MM, a partir das HHh" e o cartão do imóvel com foto |
| CK-2 | #4701@`47c161b2` | 1 | Falta o cartão "Endereço completo" com a nota "O endereço exato só aparece depois do aceite…". O endereço é uma linha com pino dentro de "Local" |
| CK-3 | #4701@`47c161b2` | 1 | O Waze e o Google Maps levam uma seta genérica em vez dos logótipos das marcas |
| CK-4 | #4701@`47c161b2` | 1 | "Ir para a conferência de entrada" é um botão contornado e estreito. O mockup fecha com o botão cheio, de largura total, "Ir para a vistoria de entrada". O PR mantém a Mensagem como único primário (Prompt 41); fica para o Gerente decidir |
| CK-5 | #4702@`dc58de03` | 2 e 4 | A pílula de estado tem borda cinza contínua (`#DDD`) e texto preto. O mockup usa borda tracejada `#9DB3A8`, texto `#33523F` e 12,5 px/700. No computador, a pílula vai para a direita do título em vez de ficar debaixo do subtítulo |
| CK-6 | #4702@`dc58de03` | 2 e 4 | O Momento é só a pílula preta "Entrada" ou "Saída". O mockup mostra os três momentos (Selo · Check-in · Check-out), com o actual a cheio, e a linha "Entrada da Marina em 10/12. Contrato VN-…, estadia de 4 meses." |
| CK-7 | #4702@`dc58de03` | 2 e 4 | Em "Quem faz o quê" há um ícone genérico num círculo verde-claro em vez do avatar com as iniciais a verde-escuro. O proprietário aparece sem nome ("Proprietário") e faltam os ícones de acção à direita |
| CK-8 | #4702@`dc58de03` | 2 e 4 | Falta o número "Cômodos" (o roteiro já sabe quantos são). O raio e o inventário saíram por ordem e o tempo estimado não tem fonte, como o PR declara |
| CK-9 | #4702@`dc58de03` | 2 e 4 | "Antes de começar" tem ilustração e borda. O mockup é um cartão branco com sombra, sem ilustração |
| CK-10 | #4702@`dc58de03` (token `BOTAO_CONTINUAR_VISITA`) | 2, 3 e 4 | O botão de avanço tem 24 px, peso 600, verde `#0E4233` e texto alinhado ao início; no roteiro quebra em 2 linhas. O mockup tem 17 px, peso 800, `#0B5136` (o verde que manda), texto centrado e raio 14. Em vez de nomear o cômodo ("Começar pela fachada"), o rótulo diz "Continuar a conferência" |
| CK-11 | #4702@`dc58de03` | 2 e 4 | Falta, sob o botão, a nota "Até o Paulo aceitar, isto é um rascunho e não vale como registro." |
| CK-12 | #4702@`dc58de03` | 2 e 4, computador | O real põe a foto e o Momento à esquerda e "Quem faz o quê" com os números à direita. O mockup tem a foto de ponta a ponta, o Momento em largura total, depois duas colunas ("Quem faz o quê" · "A visita" com "Antes de começar") e o botão de largura automática à esquerda |
| CK-13 | #4703@`6b1c0020` | 3 | Falta a pílula "Rascunho até a aceitação" debaixo do título |
| CK-14 | #4703@`6b1c0020` | 3 | As linhas dos cômodos não têm a miniatura da foto (56 px, raio 10) nem o tempo "N min". Dizem "4 itens seus" em vez de "4 de 4 itens". No computador ganham um chevron que o mockup não tem |
| CK-15 | #4703@`6b1c0020` | 3 | Não existe o estado "Em curso" (pílula escura): um cômodo com 1 item já conta como "Feita". O próximo cômodo tem fundo verde-claro, mas a pílula diz "Por fazer" |
| CK-16 | #4703@`6b1c0020` | 3 | O Progresso mostra só "Itens seus" e "Com foto", sem totais. Faltam "17 de 52", "Faltam cerca de N min", "Vídeo do percurso" e "Itens marcados N de 49" |
| CK-17 | #4703@`6b1c0020` | 3, computador | O real tem uma lista larga e uma coluna de 340 px, com o botão a quebrar em 2 linhas. O mockup tem duas colunas iguais e o botão dentro do cartão do Progresso |
| CK-18 | #4704@`5514c4e6` | 4 | Na saída, "Antes de começar" repete o texto da entrada. O mockup diz "Fotografe tudo o que pode importar para a caução. Depois que a vistoria fechar, nenhuma foto pode ser acrescentada." |
| CK-19 | #4704@`5514c4e6` | 4 | Falta "Chaves · Devolver na saída, em mãos" nos números da abertura; as chaves aparecem só no roteiro |
| CK-20 | #4704@`5514c4e6` | 4 | Na saída, "Quem faz o quê" repete o texto da entrada. Faltam "faz a captura da saída… ao lado das fotos da entrada" e a frase "Na saída, cada foto nova fica ao lado da foto da entrada, e as chaves ficam registadas." |
| CK-21 | #4704@`5514c4e6` | 4, captura | Na captura do cômodo, as fotos "Na entrada" empilham-se numa coluna (9 fotos grandes) ao lado de uma única vaga "Agora, na saída". Não ficam par a par, como o texto da tela 4 diz e a tela 5 desenha |

**Notas:**
- Em todas as telas, o "voltar" diz "← Estadia" ou "← Conferência de entrada" em vez de "← Voltar", e a barra de abas da Estadia fica por cima. É a casca de hoje; não está numerado.
- "Vistoria" ou "conferência": o #4702 deixa a dúvida em aberto. O mockup diz "Vistoria", o PR segue a casa. Fica para o Gerente decidir.
- Varredura a 390 e a 1280: sem estouro horizontal, sem imagem partida e sem texto cortado. O único elemento largo é uma aba dentro da barra que rola.
- Na bancada, o erro de chaves repetidas na captura vem dos dados de exemplo (todas as fotos com o mesmo endereço); não conta.
- O aviso de horário (#4707) fica dentro do cartão do topo, num quadro âmbar. O texto é técnico ("O horário de entrada do anúncio não aparece na estadia…"). Não há mockup para comparar.

### Check-in e check-out: decisões do Daniel (13/12), critérios para as curas

1. **"Vistoria" em todo o lado.** Todo o texto visível que diz "conferência" passa a dizer "vistoria", sem excepções. Isto inclui os botões "Começar/Continuar/Ver a conferência" das telas 2, 3 e 4.
2. **O voltar e a barra, como nos mockups aprovados.** O voltar diz "← Voltar" e as telas levam a barra normal do aplicativo. A barra de abas da Estadia (Minha estadia · Contrato · Solicitações) não fica por cima destas telas, e o "← Estadia" sai.

Com isto, as duas notas da secção anterior passam a defeitos:

| # | Cabeça | Tela | Defeito |
|---|---|---|---|
| CK-22 | #4701@`47c161b2` (na `main`) · #4702@`dc58de03` · #4703@`6b1c0020` · #4704@`5514c4e6` | 1 a 4 | Diz "conferência" onde deve dizer "vistoria". Exemplos: "Ir para a conferência de entrada" e "Faça a conferência de entrada em até 48 horas" (`src/lib/estadia/chegada.ts`); "Conferência de entrada/saída", "Começar/Continuar/Ver a conferência" (`src/lib/estadia/abertura-conferencia.ts`); "Roteiro da conferência" e "Você já respondeu esta conferência" (roteiro); "← Conferência de entrada" (o voltar do roteiro); o título da aba ("Conferência", "Roteiro da conferência") |
| CK-23 | #4702@`dc58de03` · #4703@`6b1c0020` · #4704@`5514c4e6` | 2 a 4 | O voltar diz "← Estadia" ou "← Conferência de entrada" em vez de "← Voltar", e a barra de abas da Estadia aparece por cima. O mockup tem só a barra normal do aplicativo e "← Voltar" |

**Como vou julgar as curas:**
- não pode aparecer "conferência" em nenhum texto visível destas telas, nem no título da aba;
- o voltar tem de dizer "← Voltar";
- sem a barra de abas da Estadia por cima, a 390 e a 1280.

## Pista 4 — consolidação (13/12): lista aberta da ronda 7 e numeração da ronda 8

**Linhas da ronda 7 mudadas pela ronda 8:**
- **Linha 1 (pedido de moradia):** foi substituída pelas linhas 38 a 44.
- **Linha 2 (Minha conta, telas 1 e 4):** a parte da tela 1 é agora a linha 45. A parte da tela 4 continua por rever, porque o #4678 não cobre essa tela.
- **Linha 7:** a causa está nomeada (`campo-destino.tsx:303`, `<form>` dentro do `<form>` do pedido). Fica aberta.
- **Linhas 8 a 11:** confirmadas nas cabeças `78345b36` (#4586) e `cabd854a` (#4640). Ficam abertas.

**Numeração da ronda 8**, a continuar a lista da ronda 7:

| Linha | Cabeça | Defeito (texto completo na secção da ronda 8) |
|---|---|---|
| 38 | #4647@`0ee4557c` | Pedido: faixa verde com foto em todos os passos |
| 39 | #4647@`0ee4557c` | Pedido: aviso de pré-lançamento e rodapé repetidos; cerca de 3 000 px contra cerca de 500 |
| 40 | #4647@`0ee4557c` | Passo 1: rótulos por fora; "Por quanto tempo" e "Bairros preferidos" a mais; falta "As datas são flexíveis" |
| 41 | #4647@`0ee4557c` | Passo 2: falta "quem vai morar · pets" |
| 42 | #4647@`0ee4557c` | Passo 5: "Alterar" em cada linha; faltam "Datas flexíveis" e o aviso âmbar |
| 43 | #4647@`0ee4557c` | Computador (d1): passo a passo com herói em vez da página única com o cartão "É isto que os proprietários veem" |
| 44 | #4670@`3fabda16` | Tela 8: botões pequenos à esquerda; ilustração e caminho de navegação em vez de "← Voltar" |
| 45 | #4678@`d4fcc4f4` | Conta, tela 1: "Conta" em vez de "Minha conta"; sem cabeçalho de quem é nem troca Morador/Proprietário; lista plana com 12 itens |
| 46 | #4678@`d4fcc4f4` | Conta, telas 2 e 6: título centrado e grande, "‹" ou "← Perfil", "Perfil" em vez de "O meu perfil" |
| 47 | #4678@`d4fcc4f4` | Conta, computador: só o menu "CONTA", sem o cartão de quem é |

A causa da linha 7, levantada na ronda 8, não ganha linha nova: fica na linha 7.

## Pista 4 — check-in curado na `main` (13/12): varredura contra os mockups e os critérios do Daniel

**O que foi revisto:** a `main` em `2f9f8771`, que traz as telas 2, 3 e 4 (#4702 em `45345d83`, #4703 em `0107200b`, #4704 em `2f9f8771`), a tela 1 (#4701) e o #4707.

**Mockups:** `checkin-checkout-completo-*.html`, no ramo `mockups` em `139ae1d3`.

**Como foi visto:** na mesma bancada da worktree de rascunho, agora em `/dashboard/estadia/p4-bancada/conferencia/[tela]`, para que a regra que esconde as abas (`subabasNaRota`) se aplique como na rota real. Os voltar foram copiados tal como estão nas páginas fundidas. Comparei a 390 e a 1280.
- A página real, com sessão, fica NÃO PROVADA.
- O título da aba do browser foi lido no código (`metadata`: "Vistoria" e "Roteiro da vistoria"), porque a bancada não tem `metadata` própria.
- A prova ao vivo da sequência fica para a ronda das 15h do Gerente.

### Critérios do Daniel

| Critério | Telas 2, 3 e 4 | Prova |
|---|---|---|
| 1. "Vistoria" em todo o lado, nem no botão "conferência" | **Cumpre** | Nenhum "conferência" no texto visível nem em `aria-label`, `title`, `alt` ou `placeholder`, a 390 e a 1280, nas seis vistas (aberturas, roteiros e captura do cômodo). Os botões dizem "Começar/Continuar/Ver a vistoria". A tela 1 diz "Ir para a vistoria de entrada" e "Faça a vistoria de entrada…". Na fonte, "conferência" só sobra em testes e comentários |
| 2a. O voltar diz "← Voltar" | **Cumpre** | O único voltar em cada vista é "← Voltar" (aberturas, roteiro e cômodo) |
| 2b. Sem a barra de abas da Estadia por cima | **Cumpre** | Nenhuma ligação "Minha estadia" ou "Solicitações" visível, a 390 e a 1280 (`subabasNaRota` em `src/config/abas-painel.ts`) |
| 2c. Barra de baixo igual ao mockup | **Não cumpre** | Ver CK-24 |

**CK-22 e CK-23: curados na `main`@`2f9f8771`.**

### Diferenças que continuam abertas na `main`@`2f9f8771`

Desde a revisão de `5514c4e6`, os componentes visuais não mudaram: só `roteiro-conferencia.tsx` mudou, em 2 linhas de texto. Na bancada, as diferenças repetem-se iguais.

| # | Tela | Diferença (texto completo na secção do check-in) | Estado |
|---|---|---|---|
| CK-1 | 1 | Não há a página "A sua chegada": "Ao chegar" e "Local" estão dentro da página da Estadia | Aberto |
| CK-2 | 1 | Falta o cartão "Endereço completo" com a nota do aceite | Aberto |
| CK-3 | 1 | Waze e Google Maps com seta genérica, sem os logótipos | Aberto |
| CK-4 | 1 | "Ir para a vistoria de entrada" é contornado e estreito (o texto já diz vistoria) | Aberto, à espera de decisão (Prompt 41) |
| CK-5 | 2 e 4 | A pílula de estado tem borda cinza contínua (`#DDD`) e texto `#222`; o mockup usa borda tracejada `#9DB3A8` e texto `#33523F` | Aberto |
| CK-6 | 2 e 4 | O Momento é só uma pílula; falta a linha "Entrada da Marina em 10/12. Contrato…" | Aberto |
| CK-7 | 2 e 4 | Ícone genérico em vez das iniciais; o proprietário aparece sem nome | Aberto |
| CK-8 | 2 e 4 | Falta "Cômodos" nos números | Aberto |
| CK-9 | 2 e 4 | "Antes de começar" com ilustração e borda | Aberto |
| CK-10 | 2, 3 e 4 | Botão medido: 24 px, peso 600, `#0E4233`, texto alinhado ao início, e no roteiro quebra em 2 linhas. O mockup tem 17 px, peso 800, `#0B5136` e texto centrado. O rótulo não nomeia o cômodo | Aberto (o texto já diz vistoria) |
| CK-11 | 2 e 4 | Falta a nota "Até o Paulo aceitar, isto é um rascunho…" | Aberto |
| CK-12 | 2 e 4, computador | A disposição das colunas é diferente da do mockup | Aberto |
| CK-13 | 3 | Falta a pílula "Rascunho até a aceitação" | Aberto |
| CK-14 | 3 | Os cômodos não têm miniatura nem tempo, e dizem "N itens seus" | Aberto |
| CK-15 | 3 | Não existe o estado "Em curso"; um cômodo com 1 item conta como "Feita" | Aberto |
| CK-16 | 3 | O Progresso não tem totais, tempo em falta nem vídeo do percurso | Aberto |
| CK-17 | 3, computador | Lista larga e coluna de 340 px, com o botão a quebrar | Aberto |
| CK-18 | 4 | "Antes de começar" na saída repete o texto da entrada | Aberto |
| CK-19 | 4 | Falta "Chaves · Devolver na saída, em mãos" | Aberto |
| CK-20 | 4 | "Quem faz o quê" na saída repete o texto da entrada | Aberto |
| CK-21 | 4, captura | As fotos da entrada empilham-se numa coluna, sem par a par com a saída | Aberto |

### Diferença nova

| # | Cabeça | Tela | Diferença |
|---|---|---|---|
| CK-24 | `main`@`2f9f8771` (`src/components/layout/mobile-tab-bar.tsx`, `abasDaBarraWeb`, E1404) | 1 a 4 (e todo o painel, no celular) | A barra de baixo à vista tem 6 entradas, "Início · Buscar · Pedidos · Chat · Estadia · Conta", e é a mesma para o administrador e para o morador da demonstração. O mockup tem 5: "Início · Buscar · Pedidos · Mensagens · Estadia". A barra de 5 existe no DOM, mas escondida (é a do app). A causa é a E1404, que no site acrescenta a entrada da conta e usa o rótulo curto "Chat". O critério 2 do Daniel ("barra de baixo igual aos mockups") contradiz a E1404 nestas telas. **Precisa de decisão:** ou se abre uma excepção na E1404 para estas telas, ou se aceita a barra do site |

**Aviso da hora de entrada (#4707):** continua NÃO PROVADO, porque não há mockup aprovado. Na `main` está igual ao que vi na bancada; sem estouro.

**Varredura a 390 e a 1280:** sem estouro horizontal, sem imagem partida e sem texto cortado nas sete vistas.

## Pista 4 — varredura menu → destino (13/12), sobre a `main`@`6131f3c5` (fusão do #4618)

**Mockups:** `menus-laterais-celular.html`, `menus-laterais-desktop.html` e `menu-destinos-celular.html`, no ramo `mockups` em `139ae1d3`.

**Como foi visto:**
- Na demonstração local, a 390 e a 1280, o menu foi aberto e cada entrada foi clicada a partir dele.
- **Contexto simulado:** sem Supabase, a rota de contadores diz que não há imóvel nem estadia, e o menu esconde "Editar anúncio", "Meus imóveis", "Chamados" e "Análise da carteira". Para os ver, a varredura respondeu a `/api/painel/contadores` com "tem imóvel", 3 imóveis activos e estadia activa. Mais nada foi alterado.
- O conteúdo que depende de sessão fica NÃO PROVADO.

### O menu

O menu bate com o mockup na estrutura e na ordem:
- o cartão do perfil, a lista plana e os três grupos que abrem por dentro;
- só um grupo aberto de cada vez;
- as marcas ↗ onde o mockup as tem, "Sair" e a versão no fim;
- no computador, o painel entra pela direita;
- fecha-se depois de navegar.

"Área da equipe" (só para quem é da equipe) não está no mockup; o código declara-o.

| # | Onde | Diferença |
|---|---|---|
| MU-1 | Ícones do menu | Ícones de traço, em vez dos ícones cheios a verde-escuro do mockup. "Pedidos de moradia" tem uma lupa, e o mockup uma casa |
| MU-2 | Grupo Conta | Os rótulos dizem "Pagamentos", "Segurança e verificações" e "Dados". O mockup diz "Assinaturas e pagamentos", "Documentos e verificação" e "Dados fiscais" (vêm de `nomeDaPagina`, os nomes da Conta) |
| MU-3 | Versão | "0.1.0" no menu e em Configurações. O mockup diz "1.0.0". O código liga a versão ao `package.json` |
| MU-4 | Barra do topo, celular | O real tem o sino à esquerda, o título ao centro, uma silhueta e "☰" simples. O mockup tem o logótipo "N Viva Nomads", o sino com contador, o avatar com as iniciais e "☰" num quadrado verde-escuro |
| MU-5 | Barra do topo, computador | A barra perdeu o logótipo, as ligações (Início · Anúncios · Interessados · Contratos · Mensagens) e "Conta ⌄". Passou a ter o nome em texto, um campo "Buscar por cidade ou bairro", o sino, a silhueta e "☰". O mockup do computador diz que "a barra do topo da Viva fica como está", com o logótipo e as ligações |
| MU-6 | Nomes | O nome no menu não é o título da página em 10 destinos: Pedidos de moradia → "Pedidos na cidade"; Meus pedidos → "Pedidos de moradia"; As minhas verificações → "Verificação"; Meus imóveis → "Anúncios"; Imóveis favoritos → "Favoritos"; Chamados → "Solicitações"; Contratos e blocos → "Contratos"; Recibos e documentos → "Recibos e notas"; Agenda e calendário → "Agenda"; Ver perfil → "Seu perfil público". Em especial, "Pedidos de moradia" no menu leva a uma página, e "Meus pedidos" leva a outra que se chama "Pedidos de moradia" |
| MU-7 | Botão principal (todas as telas do fim e o Editar anúncio) | Medido: `#1C6B3A`, 14 px, peso 600, raio 8. O mockup tem `#0B5136`, 15 px, peso 800, raio 12. O verde já foi decidido (manda o `#0B5136`); falta a pista dona do token mudá-lo |

NÃO PROVADO no cartão do perfil: na demonstração mostra a silhueta e só "Ver perfil". O mockup mostra o avatar com as iniciais e o nome. Com o perfil vazio, não dá para saber se o nome aparece.

### Destino a destino (29 entradas)

As 29 entradas existem e abrem pelo menu: nenhuma dá 404, nenhuma tem erro na página e nenhuma tem estouro a 390.

| Tela do mockup | Entrada → rota | Estado | Diferenças |
|---|---|---|---|
| d1 | Ver perfil → `/dashboard/conta/perfil-publico` | Não conforme | O título "Seu perfil público" vem centrado e grande, com "← Perfil". O mockup tem o nome à esquerda e "← Voltar". O conteúdo fica NÃO PROVADO (a demonstração diz "Não foi possível ler seu perfil agora") |
| d2 | Pedidos de moradia → `/dashboard/pedidos-cidade` | Não conforme | Abre debaixo da barra de subabas do proprietário, sem "← Voltar". Os filtros são "Novos para você · Respondidos · Ignorados", em vez de "Combinam comigo (3) · Todos (12)". Não há "Ver todos os pedidos". A lista fica NÃO PROVADA (vazia na demonstração) |
| d3 | (tocar num pedido) | NÃO PROVADO | Sem pedidos na demonstração |
| d4 | Meus pedidos → `/dashboard/pedidos` | Não conforme | O título é "Pedidos de moradia" (MU-6). Tem subabas e não tem "← Voltar". Os cartões "Notificações" e as perguntas estão a mais. Faltam "Como funciona" e o botão cheio "Publicar um pedido". A lista fica NÃO PROVADA |
| d5 | As minhas verificações → `/dashboard/verificacao?como=inquilino` | Não conforme | O título é "Verificação", com "‹". A demonstração mostra o convite "Crie seu passaporte de locação". A página não tem a lista de estados do mockup (Identidade, Telefone, E-mail, Validade) nem "Ver a minha conta". O estado confirmado fica NÃO PROVADO (ver a linha 3) |
| d6 | Editar anúncio → `/dashboard/imoveis/editar` | Quase conforme | Título, "← Voltar", subtítulo, cartões com foto, "Editar ›" e "Anunciar outra casa" estão como no mockup. Diferenças: a foto é mais alta (cerca de 110 px contra cerca de 70), o título do cartão tem 16 px contra 13, e o botão é o do MU-7. O estado "Rascunho · Continuar ›" fica NÃO PROVADO |
| d7 | Meus imóveis → `/dashboard/imoveis` | Não conforme | O título é "Anúncios". Os cartões são grandes (selos, números, preço detalhado, "Ver o anúncio"), em vez dos compactos com a pílula de estado e a linha de ocupação. Sem "← Voltar" (ver a linha 10) |
| d8 | Imóveis favoritos → `/dashboard/favoritos` | Não conforme | O título é "Favoritos". Tem subabas (Buscar · Favoritos · Buscas salvas) e abas internas (Favoritos · Comparações), sem "← Voltar". O estado vazio tem "Buscar imóveis" contornado, em vez de "Voltar à busca" cheio. A lista fica NÃO PROVADA |
| d9 | Buscas salvas → `/dashboard/buscas` | Não conforme | Tem subabas e não tem "← Voltar". O alerta é a pílula "Alertas ativos", em vez do interruptor. "Nova busca" é contornado e está no topo, em vez de "Fazer uma busca" cheio no fim. Falta o cartão "Sem buscas salvas?". A letra dos cartões tem 16 px contra 13 |
| d10 | Conta › Pagamentos → `/dashboard/conta/taxas-e-pagamentos` | Não conforme (lacuna declarada: `LACUNAS_DO_MAPA`, tela 10) | Abre a secção "Pagamentos" da Conta (morador e parceiro, com fotos), com o título centrado e grande e "‹". Não tem nada do mockup: o plano, o cartão das taxas, os recebimentos, a última taxa e "Ver o extrato" |
| d11 | Conta › Notificações → `/dashboard/notificacoes` | Não conforme | O título vem centrado, com "‹" em vez de "← Conta". A linha 4 mantém-se: os temas vêm antes dos canais, não há horário de silêncio e "Novidades" vem ligado |
| d12 | Conta › Segurança e verificações → `/dashboard/conta/documentos-e-verificacao` | Não conforme (lacuna declarada, tela 12) | Redirige para "Segurança e verificações" (senha e duas etapas). Não tem nada do mockup: a identidade, os documentos de cada casa com o estado, e "Enviar o documento que falta" |
| d13 | Conta › Dados → `/dashboard/conta/dados-fiscais` | Não conforme (lacuna declarada, tela 13) | Abre "Meus dados" (nome, CPF, nascimento, telefone, e-mail). Faltam o tipo (pessoa física ou jurídica), o endereço fiscal e "O recibo de aluguel" |
| d14 | Anuncie o seu imóvel → `/dashboard/imoveis/novo` | Não conforme | Abre a qualificação do cadastro ("Qualificação · 1 de 5", "O imóvel tem o essencial?", o aviso do documento). O mockup é a entrada "Anunciar a tua casa" (Como é o cadastro, Quanto custa, Tens um rascunho, "Começar o cadastro") e diz expressamente "sem qualificação prévia" |
| d15 | Fale com a Viva → `/dashboard/fale-com-a-viva` | Quase conforme | Temas, "Falar com a equipe", "Emergência de verdade" e o botão estão como no mockup. Diferenças: o botão é o do MU-7, a letra das linhas tem 16 px contra cerca de 13,5, e o real diz "193 ou 190" onde o mockup diz "190" |
| d16 | Avalie o aplicativo → `/dashboard/avalie-o-aplicativo` | Quase conforme na `main` | Estrelas, "Gostas da Viva?", cartão e botão estão como no mockup. O botão é o do MU-7. Na `main`, "Avaliar agora" abre a loja, que responde 404 (E1482). Ver o #4700 abaixo |
| d17 | Configurações → `/dashboard/configuracoes` | Quase conforme | Diferenças: "Versão 0.1.0" (MU-3); "Acessibilidade: em breve" sem "›"; "Guardar" desactivado e pálido; o botão é o do MU-7 |
| d18 | Sair → `/dashboard/sair` | Quase conforme | Diferenças: o botão é o do MU-7 e o título tem 20 px |

**Entradas sem tela própria no `menu-destinos`:** existem e abrem pelo menu. A conformidade de cada uma está nas linhas já abertas.

| Entrada → rota | Abre | Referência |
|---|---|---|
| Ferramentas do morador › Visão geral → `/dashboard?modo=morador` | O Início | A troca para o modo morador fica NÃO PROVADA: grava-se por uma acção de servidor (`salvarModo`), que na demonstração falha, e a página fica no Início do proprietário |
| Ferramentas do proprietário › Visão geral → `/dashboard?modo=proprietario` | O Início do proprietário | — |
| A minha estadia → `/dashboard/locacoes` | "Minha estadia" (vazia na demonstração) | Rondas da Estadia |
| Chamados → `/dashboard/solicitacoes` | "Solicitações" (MU-6) | Linhas 12 a 16 |
| Todas as ferramentas → `/dashboard/ferramentas` | "Ferramentas" | Linhas 17 e 37 |
| Ganhos → `/dashboard/ganhos` | "Ganhos" | Linha 21 |
| Simulador do imóvel → `/dashboard/simulador` | "Simulador do imóvel" | Linha 18 |
| Análise da carteira → `/dashboard/carteira` | "Análise da carteira" | Tela 12 e d6 das ferramentas: sem PR |
| Contratos e blocos → `/dashboard/contratos` | "Contratos" (MU-6) | — |
| Recibos e documentos → `/dashboard/recibos` | "Recibos e notas" (MU-6) | Linha 23 |
| Agenda e calendário → `/dashboard/agenda` | "Agenda" (MU-6) | Linha 22 |
| Área da equipe → `/admin` | "Visão geral" da equipe | Fora do mockup |

### À parte: o #4700 (o atalho da tela 16)

**Estado encontrado:**
- aberto, com cabeça `4c6c1e5a`;
- a base já é a `main`: está 0 commits atrás da `main`@`6131f3c5` e 2 à frente (o commit `a7228382` mais um merge da `main`);
- o GitHub diz "mergeable", com o estado "blocked".

**Tela 16 nesta cabeça, a 390 e a 1280:**
- "Avaliar agora" está desactivado e pálido;
- o cartão diz "O aplicativo da Viva ainda não está na loja. Quando estiver, é por este botão que você vai avaliá-lo.";
- sem estouro.

Isto difere do mockup **por decisão** (cura interina aceite pelo Gerente até o app estar na loja), por isso não conta como defeito.

| # | Cabeça | Diferença |
|---|---|---|
| MU-8 | #4700@`4c6c1e5a` | O texto novo trata por "você" ("que você vai avaliá-lo"). O resto da tela e o mockup tratam por "tu" ("Gostas da Viva?", "A tua avaliação"), por isso o registo fica misturado na mesma tela |

**Notas:**
- O botão desactivado mantém o do MU-7, mais claro.
- A loja continua a responder 404 na `main` até este PR entrar.

**Confirmação da cabeça (13/12):** a `main` avançou para `b3f6ba69`.
- Nos ficheiros do menu, dos destinos e da casca, de `6131f3c5` a `b3f6ba69` só mudaram comentários: `imoveis/editar/page.tsx` e `lib/menu-unico/escolher-casa.ts`, sobre a junção com o #4687.
- Os vereditos destino a destino acima (MU-1 a MU-7, d1 a d18 e as entradas sem tela própria) valem para a `main`@`b3f6ba69`.
- O #4700 continua aberto em `4c6c1e5a`. O MU-8 mantém-se, e na `main` a tela 16 continua a abrir a loja, que responde 404.

## Pista 4 — F0 das ferramentas (14/12): #4685@`f4c8c9e7c`, tela a tela

**Mockup:** `ferramentas-proprietario-celular.html` (telas 1 a 22) e `-desktop.html` (d1 a d8), ramo `mockups`@`139ae1d3` (última mudança nas ferramentas: `65c75e6b`).

**Como foi visto:**
- demo local (`?demo=1`, proprietário), a 390 e a 1280, nas 21 rotas mais `importar-calendario`;
- comparação com as capturas da ronda 6 (`ec666585`);
- sem sessão: tudo o que precisa de dados reais (listas preenchidas, números) fica **NÃO PROVADO**.

**Varredura:** as 22 rotas abrem com o h1 igual ao nome do cartão. Sem imagens partidas e sem texto cortado. Há um estouro, o F0-1 abaixo. A pílula laranja "1 Insight" das capturas é a ferramenta de desenvolvimento do Next e não entra no veredito.

### As curas da ronda 6 (E1473 a E1480)

| E | Tela | Veredito na `f4c8c9e7c` |
|---|---|---|
| E1473 | 13 Desempenho do anúncio | **Curado na forma.** Um bloco por anúncio com Visitas · Interessados · Nota de qualidade · Pedidos recebidos e "Ver em Meus imóveis" em largura total. Os números e a nota em palavras ficam NÃO PROVADOS: o demo mostra "—". |
| E1474 | 14 Orçamentos | **Curado na forma.** Sem as 8 pílulas, "orçamento" em vez de "proposta", a regra "O orçamento nasce da conversa…" e "Novo orçamento" em largura total. A lista ORC-… fica NÃO PROVADA (o demo está vazio). |
| E1475 | 15 Fechamento | **NÃO PROVADO no caminho real; aberto no demo.** O código abre a lista (o cartão com as 4 verificações) e tira o "← Interessados" dentro de Ferramentas. O demo, porém, salta a lista (`closing-client.tsx:56`, R11) e chama `ClosingFlow` sem `voltar`, por isso continua a mostrar os dois voltar seguidos (ver F0-2). |
| E1476 | 17 Garantia locatícia | **Curado.** Caução com Valor · Teto · Onde fica · Devolução à vista e o cartão Seguro-fiança. "Onde fica: Paga direto a você" segue a regra decidida do dinheiro. Ficam a mais o estado vazio com o escudo e o painel "Como funciona a caução" (F0-5). |
| E1477 | 19 Solicitações de manutenção | **Curado na forma.** Sem os mosaicos nem a pílula, com a regra dos prazos e "Abrir os chamados" em largura total. A lista CH-… com "Urgente · 4h" fica NÃO PROVADA (o demo está vazio). |
| E1478 | 20 Seguro incêndio | **Curado.** "Avisem-me quando abrir" em largura total, contornado e com o sino. O estilo é o do MU-7 (abaixo). |
| E1479 | 21 Respostas rápidas | **Curado em parte.** "Até 25" e "0 de 25" batem, e "Salvar" é verde (`#1C6B3A`), já não preto. Continuam à vista os modelos e o formulário, onde o mockup tem a lista das salvas e o botão "Nova resposta rápida" (F0-4). |
| E1480 | 22 Mensagens programadas | **Curado.** A tabela das 3 mensagens com a nota das 22h–7h e "Ver em Contratos". Fica a mais o estado vazio "Nenhuma estadia ainda" com a ilustração (F0-5). |

**Tela 18, Verificação de identidade:** não mudou desde a ronda 6. O demo mostra a peça antiga "Construa a confiança do seu anúncio" com a etiqueta "exemplo". O estado do mockup (Identidade confirmada · Confirmada em · Válida até · Checagens) e os 3 passos (`passosDaVerificacao`) não aparecem: **não conforme no que se vê; o estado real fica NÃO PROVADO.**

### Telas 1 a 12 e d1 a d8 nesta cabeça

| Tela | Veredito | Diferenças |
|---|---|---|
| 1 · d1 Todas as ferramentas | Quase conforme | Os 4 grupos e a ordem batem, incluindo "Para operar". O real junta uma frase por grupo ("Faça as contas antes de anunciar…"), que o mockup não tem. No computador, o cartão sozinho de um grupo ocupa as duas colunas (visto no Desempenho do anúncio), quando no mockup fica com meia largura (F0-6). |
| 2 · d2 Simulador | Não conforme (linhas abertas do F2) | O título é "Simulador do imóvel" e o mockup diz "Simulador de rentabilidade" (ver Dúvidas). Os campos têm caixas verdes, "do exemplo" e o botão "Usar dados do meu imóvel"; o resultado está num bloco verde-escuro; a escada das taxas e "Mais campos" são a mais. "Anunciar esta casa" é pequeno e encostado à esquerda, quando o mockup o tem em largura total. |
| 3 Retorno da mobília | Não conforme (F2) | Os campos estão vazios, com uma caixa de instrução no lugar do resultado e do gráfico "Quando a mobília se paga". Faltam "Usar no meu anúncio" e "Ver o guia de mobília" em largura total. |
| 4 · d3 Impostos | Não conforme (F3) | A tabela bate. Há um aviso âmbar, "A conta do ano, linha a linha" e 5 campos que o mockup não tem. "Ver recibos e documentos" é pequeno (202 px), quando no mockup tem largura total. |
| 5 Ganhos, 6 Agenda, 8 Resumo do mês, 10 Preço Justo | Só o estado vazio foi visto | O demo não tem contratos. O estado cheio fica NÃO PROVADO. Os botões dos estados vazios são pequenos e centrados (família do MU-7). |
| 7 Recibos e documentos | Não conforme (F1) | Filtros Imóvel/Mês e "Ver", "Documentos de dezembro", "Resumo de dezembro", "O ano até aqui" e o Carnê-Leão: a página tem 2 508 px a 390, contra 884 na captura do mockup. Falta "Gerir os dados fiscais" como botão contornado em largura total: o real tem um link. |
| 9 · d4 Comparar as minhas casas | Não conforme (F4) | O real é uma tabela Casa · Situação · Total por mês · Quartos, onde o mockup tem barras por casa com a ocupação, "Onde ganha mais" e "Ver o retorno da mobília". A 390, a tabela (`min-w-[640px]`) rola de lado e só a coluna "Casa" fica à vista. |
| 11 Sem casas ainda | NÃO PROVADO | A variante existe em `ferramentas/page.tsx`, mas o demo tem sempre casa. |
| 12 · d6 Análise da carteira | Igual à ronda 6 | Não é deste PR. |
| d5, d7, d8 | Só o estado vazio, ou como no celular | A d8 mostra a Caução e o Seguro-fiança lado a lado, como as regras da tela 17. A tabela do contrato do mockup fica NÃO PROVADA. |

### Diferenças novas, para o Gerente numerar (F0-n é numeração local da Pista 4)

| # | Onde | Diferença |
|---|---|---|
| F0-1 | Fechamento, 390 | **A página fica com 685 px num ecrã de 390, e o telemóvel reduz o zoom da tela inteira.** Causa: os `<span class="sr-only">` do porquê dos passos fechados (E1472 ponto 7, `closing-flow.tsx:532`) são absolutos e escapam à faixa com rolagem (`closing-flow.tsx:505`, sem `relative`). Contam para a largura do documento (`scrollWidth` 684 a 390). A `main` não tem esses spans. A ronda 6 deu isto como "rola dentro da faixa", e estava errado. |
| F0-2 | Fechamento, demo | O demo continua com "← Voltar" e "← Interessados" seguidos, porque `closing-client.tsx:56` não passa `voltar` ao `ClosingFlow`. O caminho real foi curado no código (E1475). |
| F0-3 | Todas as telas novas | Título e cartões fora do mockup. O h1 tem 24 px e peso 600, contra 22 px e peso 800 (`.ttl`). Os cartões têm contorno de 1 px e raio de cerca de 12, contra raio 16 sem contorno e com sombra suave. "← Voltar" tem 14 px, peso 600 e `#1C6B3A`, contra 14,5 px, peso 700 e `#177245`. |
| F0-4 | 21 Respostas rápidas | Os modelos e o formulário "Nova resposta" estão sempre abertos. O mockup mostra a lista das salvas (título, texto e "1 toque") e "Nova resposta rápida" contornado em largura total. |
| F0-5 | 17 Garantia, 22 Mensagens | Há um estado vazio com ilustração por baixo das regras e da tabela, e o painel "Como funciona a caução" na 17. O mockup acaba nas regras e na tabela e não tem estes blocos. |
| F0-6 | d1, computador | O cartão sozinho de um grupo estica até às duas colunas. No mockup fica com meia largura. |

**Família do MU-7, sem número novo:** os botões principais das ferramentas medem `#1C6B3A`, 14 px, peso 600, raio 8 e 52 px de altura, contra `#0B5136`, 16,5 px, peso 800 e raio 14 (`.cta`). Os contornados são `#222` com 1 px e texto preto, contra `#0B5136` com 1,6 px e texto verde (`.cta.o`). Medido em Orçamentos, Solicitações, Seguro, Mensagens, Desempenho, Simulador, Impostos e Agenda.

**Dúvidas para o Gerente:**
- **Nome do Simulador.** O índice do mockup no celular diz "Simulador do imóvel". A tela 2 e a d1 dizem "Simulador de rentabilidade". O PR seguiu a regra "h1 = nome do cartão". Fica por decidir qual dos dois é o certo.
- **Barra de baixo.** O mockup das ferramentas usa a barra do morador (Início · Buscar · Pedidos · Mensagens · Estadia). O real usa a do proprietário com 6 entradas, a mesma questão do CK-24.

**Veredito do F0:** conforme na estrutura e no padrão de página (URL, "← Voltar", h1, grupos). Das 8 curas da ronda 6, 6 estão curadas na forma (E1473, E1474, E1476, E1477, E1478 e E1480), a E1479 está curada em parte e a E1475 fica NÃO PROVADA no caminho real. A 18 continua não conforme no que se vê. **Não conforme em conjunto**, pelo F0-1 (estouro novo deste PR) e pelos F0-3 a F0-5. Os F0-3 e o MU-7 são do sistema de botões e títulos, não só deste PR.

## Pista 4 — telas 15 a 18 do menu (14/12): fatia A do #4744@`d0a7b5c92`

**Mockup:** `menu-destinos-celular.html`, telas 15 a 18 e 6 (Editar anúncio, as mesmas peças).
**Como foi visto:** demo local de proprietário, a 390 e a 1280, comparado com as capturas da `main`@`6131f3c5` da varredura do menu. A letra foi medida no navegador (`getComputedStyle`) contra o CSS do mockup.

**Nota sobre a cabeça.** A cabeça do PR já está em `814df061a`, com as fatias B1 a B3 por cima (MU-8, d15, MU-7, d17 e MU-3). Como foi pedido, a revisão é da fatia A em `d0a7b5c92`. A fatia B não é julgada aqui.

**Varredura:** as 5 telas a 390 e a 1280 estão sem estouro, sem texto cortado e sem imagens.

### A letra (a cura desta fatia)

| Peça | Mockup | Real em `d0a7b5c92` | |
|---|---|---|---|
| Título (`h2.t`) | 21 px | 21 px (h1), nas 5 telas | ✓ |
| Nome da linha (`.row b`) | 13,8 px | 13,8 px (d15, d17 e d6) | ✓ |
| Apoio da linha (`.row span`) | 12,3 px | 12,3 px (d17 e d6) | ✓ |
| Valor à direita (`.row .r`) | 12,8 px | 12,8 px ("Português ›", "Apagar ›", "Editar ›", "›") | ✓ |
| Título do cartão (`.card h3`) | 14,5 px | 14,5 px ("Temas de ajuda", "Falar com a equipe", "Emergência de verdade") | ✓ |
| Texto do cartão (`.card p`) | 12,8 px | 12,8 px (d15, d16 e d18) | ✓ |
| Introdução (`p.intro`) | 13 px | 13 px (d16, d18 e d6) | ✓ |

As diferenças de tamanho da matriz (d15 "16 px contra cerca de 13,5", d18 "título de 20 px", d6 "título do cartão de 16 px contra 13") estão **curadas**.

### O que continua diferente nesta cabeça

| # | Diferença | Estado |
|---|---|---|
| — | **Peso.** No mockup, os títulos, os nomes das linhas e os valores têm 700 (o negrito do navegador e o `.row .r`). No real têm 600. | Declarado no PR: as `regras-estilo` só permitem 400 e 600. Não conta como defeito desta fatia. |
| — | **Altura das linhas.** No mockup, as linhas têm 10 px de margem por cima e por baixo. No real, a altura mínima é 48 px (o alvo de toque da casa), e os cartões ficam um pouco mais altos. | Declarado no PR. |
| MU-9 (novo) | **Cor do texto.** O mockup usa `--ink` `#17323F` para os títulos e as linhas e `--mut` `#5D7280` para o apoio. O real usa `#222222` e `#3F3F3F`: um preto e um cinzento neutros, onde o mockup tem um azul-petróleo escuro e um cinzento-azulado. Medido nas 5 telas. | Aberto. É um token da casa, como o MU-7: quem decide é a pista dona do token. |
| MU-7 | O botão principal mede `#1C6B3A`, 14 px, peso 600, raio 8 e 52 px de altura, contra `#0B5136`, 15 px, peso 800 e raio 12. | Aberto nesta cabeça. Vai na fatia B2. |
| MU-3 | "Versão 0.1.0" contra "1.0.0". | Aberto nesta cabeça. Vai na fatia B3. |
| d15 | "liga 193 ou 190 primeiro" contra "liga 190 primeiro". | Aberto nesta cabeça. Vai na fatia B1. |
| d17 | "Acessibilidade" diz "em breve" e não tem "›". "Guardar" está desactivado e pálido. | Aberto nesta cabeça; a B3 trata do Guardar. |
| MU-8 | No d16, "que você vai avaliá-lo", enquanto o resto da tela trata por "tu". | Aberto nesta cabeça. Vai na fatia B1. |
| MU-4 | A barra do topo no celular tem o sino à esquerda, o nome ao centro e o avatar e o menu à direita. O mockup tem o logótipo "N Viva Nomads" à esquerda e o sino, "PM" e o menu verde à direita. | Fora do âmbito do #4744. |

**Veredito da fatia A:** **conforme na letra**. Os 7 tamanhos batem com o mockup nas telas 15 a 18 e na 6, e as diferenças de tamanho da matriz estão curadas. As telas não ficam conformes por inteiro: faltam a fatia B (MU-7, MU-3, d15, d17 e MU-8), a cor do texto (MU-9, novo) e o MU-4.

## Pista 4 — telas 15 a 18 do menu (14/12): fatia B do #4744@`814df061a`

**Como foi visto:** demo local de proprietário, a 390 e a 1280, com as telas 15 a 18 e a 6. As medidas são de `getComputedStyle`, e as fontes carregadas foram lidas em `document.fonts`. A referência é a fatia A (`d0a7b5c92`) e o mockup `menu-destinos-celular.html`.
**Varredura:** sem estouro, sem texto cortado e sem imagens, nas 5 telas e nas duas larguras. A letra da fatia A continua igual: os 7 tamanhos batem.

| # | Diferença | Em `814df061a` | |
|---|---|---|---|
| MU-7 | Botão principal | `#0B5136` (`rgb(11,81,54)`), 15 px, peso 800, raio 12, nas 5 telas. A fonte Inter de 800 está carregada, por isso o 800 é desenhado de verdade (antes caía em 700). A altura fica em 52 px, contra cerca de 45 no mockup; é o alvo de toque declarado. O "Avaliar agora" desactivado é o mesmo botão, mais pálido. | ✓ curado |
| MU-3 | Versão | No navegador mostra "Versão 0.1.0", a do site, conforme a decisão do Gerente ("a versão real da app, vinda da configuração"). Dentro do app mostra a do `app.json`. | ✓ conforme a decisão; o lado do app fica NÃO PROVADO visualmente, porque depende do User-Agent do app |
| d15 | Emergência | "Gás, fogo ou perigo: ligue 190 primeiro.", o número do mockup. | ✓ curado |
| d17 | Guardar | Está activo, no verde do MU-7. Visualmente, a lista Idioma · Privacidade · Acessibilidade · Sobre bate com o mockup. A gravação não foi provada (precisa de sessão). | ✓ na forma; a gravação fica NÃO PROVADA |
| d17 | "Acessibilidade" | Continua com "em breve" e sem "›". O mockup tem "›". A dúvida 4 do PR (que fique) não está entre as "Decididas". | Aberto, à espera de decisão |
| MU-8 | Tratamento | Coerente agora, em "você" nas 5 telas ("Você gosta da Viva?", "Sua avaliação", "Escreva aqui", "ligue 190", "Seus rascunhos"). **O mockup trata por "tu"** ("Gostas da Viva?", "A tua avaliação", "Escreve aqui", "liga 190"), por isso o texto deixa de ser o do mockup. A escolha de "você" não aparece nas "Decididas" do PR. | Mistura curada; o desvio do mockup fica para o Gerente confirmar |
| MU-9 | Cor do texto | Sem mudança. Os títulos e as linhas estão a `#222222` e o apoio a `#3F3F3F`, contra `--ink` `#17323F` e `--mut` `#5D7280` no mockup. Medido nas 5 telas. A fatia B não toca nas cores. | **Aberto** |
| MU-4 | Barra do topo | Sem mudança. | Fora do PR |

**Achado do próprio PR, sem efeito visual no navegador:** as 4 telas do fim não estão em `ROTAS_APP`. Dentro do app, mostram "Esta parte fica no site". A Code 7 está a acrescentá-las. Fica NÃO PROVADO aqui, porque não há app no laboratório.

**Veredito da fatia B:** MU-7, d15 e o Guardar estão curados; MU-3 está conforme a decisão. As telas 15 a 18 **ainda não estão conformes por inteiro**: falta o MU-9 (as cores) e ficam por decidir a seta da Acessibilidade e o "você" em vez do "tu" do mockup.

## Pista 4 — re-conferência das linhas F0 no #4688 (14/12), cabeça `e3e7b6b6c`

**A cabeça:**
- O #4688 está empilhado sobre o F0 e contém o #4685@`4a72ceb32`, que é a cabeça actual do ramo do F0.
- De `4a72ceb32` para `e3e7b6b6c` só mudam 4 ficheiros: `ferramentas/page.tsx`, `ferramentas-dono.ts`, `menu-por-papel.ts` e um teste.
- Por isso, as linhas F0 valem aqui como no #4685.

**Como foi visto:**
- demo local de proprietário, a 390 e a 1280, nas 22 rotas das ferramentas;
- medidas no navegador (`getComputedStyle`, `scrollWidth`) e contagem dos estilos de cartão por página.

**Varredura:** as 22 rotas abrem com o h1 igual ao nome do cartão. Não há estouro: o `innerWidth` é 390 em todas, e o Fechamento já não alarga. Não há texto cortado nem imagens partidas. Os "largos" do Simulador, da Carteira, do Comparar e do Fechamento ficam dentro de faixas com rolagem.

| Linha | Estado em `e3e7b6b6c` | Prova |
|---|---|---|
| F0-1 Fechamento com 685 px a 390 | ✓ curado | `innerWidth` 390 e `scrollWidth` 390 (antes 685/684) |
| F0-2 dois voltar no demo | ✓ curado | Só "← Voltar" no demo |
| F0-3 título, cartões e voltar | **½ curado** | O título está a 22 px/800 e o voltar a `#177245` (`rgb(23,114,69)`), 14,5 px, nas páginas de ferramenta. **Os cartões só mudaram onde a página usa `Panel`.** Continuam com contorno de 1 px e raio 12: os 3 cartões do Desempenho do anúncio, o vazio de Orçamentos, os 6 mosaicos da Carteira, os blocos do Simulador, os filtros de Recibos e os cartões do Fechamento. Estes estão a raio 16 com sombra no mockup. A cor do título continua `#222222` (MU-9). |
| F0-4 Respostas rápidas | ✓ curado | Abre no vazio com "Nova resposta rápida"; sem modelos, sem formulário e sem Salvar |
| F0-5 vazios a mais | ✓ curado | Garantia: sem ilustração, sem "Como funciona a caução" e com uma linha "Nenhuma caução nos seus contratos ainda.". Mensagens: sem o vazio, termina em "Ver em Contratos". |
| F0-6 cartão sozinho a toda a largura (d1) | ✓ curado | No computador, os 20 cartões têm todos 576 px. "Importar calendário" é um link (151 px) depois dos grupos. |

Os botões principais continuam com o estilo da casa, `#1C6B3A`, 14 px, peso 600 e raio 8 (família do MU-7, sem linha F0). O MU-7 só foi curado nas telas do fim do menu (#4744).

### O ponto próprio do #4688 (o menu é a página)

- **A página:** os 20 cartões pela ordem dos 4 grupos, mais "Importar calendário" pelo nome curto. Está conforme o que o PR descreve.
- **O menu: NÃO PROVADO, e com um achado.**
  - Nesta pilha, o proprietário não tem menu lateral: "Abrir menu" só existe na área da equipe (`dashboard-shell.tsx:450`). Por isso, o grupo de `menu-por-papel.ts` que o PR cura não aparece ao proprietário, nem a 390 nem a 1280.
  - Na `main`, o menu do proprietário é o menu único (#4618). O grupo "Ferramentas do proprietário" vem de `menu-unico.ts` (`ferramentasDoProprietario`), com uma lista própria de 8 entradas (Visão geral, Todas as ferramentas, Ganhos, Simulador, Carteira, Contratos e blocos, Recibos, Agenda), e não lê `ferramentasDaPagina`.
  - O `git merge-tree` do #4688 com a `main` dá conflito.
  - **Achado R4688-1 (para numerar):** depois da fusão, "o grupo Ferramentas do menu é a página" não se cumpre no menu que o proprietário vê. A cura tem de passar para `menu-unico.ts`, ou ser decidida.

**Veredito do #4688@`e3e7b6b6c`:** as linhas F0-1, F0-2, F0-4, F0-5 e F0-6 estão curadas. A F0-3 está curada em metade (faltam os cartões fora de `Panel`), e o MU-9 continua aberto. O ponto próprio do PR está NÃO PROVADO no ecrã, com o achado R4688-1. **Não conforme**, por F0-3 e R4688-1.

**Nota para o #4685:** o código do F0 é o mesmo em `4a72ceb32`. O F0-3 a meio vale também lá.

**Nota (#4744, 14/12):** a cabeça avançou para `ef3acde89`, que só acrescenta as 4 telas do fim a `ROTAS_APP` (`rotas-app.ts` e testes). Não há mudança visual no navegador, por isso o veredito da fatia B vale para `ef3acde89`. O efeito dentro do app fica NÃO PROVADO.

## Pista 4 — ronda de 14/12 (tarde): #4753 F6, #4744 depois do MU-9, pilha F0

### #4753 (F6) na cabeça `8f1b2d4bf`

**Como foi visto:**
- demo local de proprietário, a 390 e a 1280, nas telas 9, 10, 12 a 22;
- lado a lado com o mockup e com o F0 (`e3e7b6b6c`);
- medidas no navegador.

**Varredura:** sem estouro (`innerWidth` 390 em todas), sem imagens partidas. Os "largos" da Carteira, do Comparar e do Fechamento ficam em faixas com rolagem. **Há texto esmagado na tela 18** (F6-1).

| Tela | Veredito | Diferenças |
|---|---|---|
| 9 Comparar | Não conforme | Subtítulo e "Ver o retorno da mobília" entraram. Continua uma tabela (Casa · Situação · Total…) que a 390 rola de lado, onde o mockup tem barras por casa com a ocupação e "Onde ganha mais" com a conta da mobília. As duas últimas estão declaradas como dúvida 2. O botão é contornado preto (família do MU-7). |
| 10 Preço Justo | Só o vazio | O subtítulo é o do mockup. O demo não tem comparação ligada, por isso "Selo ativo"/"Sem selo" e "Fazer a comparação…" ficam NÃO PROVADOS. |
| 12 Análise da carteira | Quase conforme na cabeça | Subtítulo "As suas 8 casas juntas…", os 4 números do mockup (Receita do mês "—" no demo, Ocupação, Casas ativas, Próximo vencimento) e "Vencimentos a chegar" com a nota da renovação. "Ocupação" em vez de "Ocupação média" está declarado (dúvida 1). O detalhe antigo (Reservados, Vagos, Como calculamos, a tabela) continua por baixo, a mais face ao mockup. |
| 13 Desempenho | Como no F0 | A dica do fim fica NÃO PROVADA: precisa da nota real. |
| 15 Fechamento | Subtítulo ✓ | "…num fluxo só, por contrato." A lista fica NÃO PROVADA (o demo abre o exemplo). |
| 16 Contratos e blocos | Só o vazio | O subtítulo é o do mockup. O cartão com "VN-CT-…", a regra e "Caução · Guardada na Viva" fica NÃO PROVADO no ecrã: o demo não tem contrato. Foi lido no código (`contratos-tela.ts:7`). |
| 17 Garantia | Subtítulo ✓ | "O que guarda cada contrato: a caução ou o seguro-fiança, sem surpresas." Ver o ponto da caução abaixo. A linha por contrato fica NÃO PROVADA (o demo está vazio). |
| 18 Verificação | **Não conforme** | O painel "A sua verificação" e o "Como funciona" entraram, mas com os 3 passos (F6-1) em vez do estado do mockup (Identidade confirmada · Confirmada em · Válida até · Checagens). A peça antiga "Construa a confiança do seu anúncio" continua por baixo, a mais. |
| 21 Respostas rápidas | Como no F0 | O item "Do seu anúncio" fica NÃO PROVADO: o demo não tem mensagem de anúncio. |
| 14, 19, 20, 22 | Sem mudança desde o F0 | |

**F6-1 (novo, para numerar): tela 18, texto dos passos esmagado a 390.**
- Em cada passo, o nome e o detalhe ficam numa coluna de **31 px**: "Documento / com / foto / Abre / com / o / parceiro…", uma palavra por linha, com 60 px de altura para o nome. A 1280, a mesma coluna tem 825 px.
- Causa: `verificacao/page.tsx:136-144`. A linha é `flex flex-wrap` e o texto tem `flex-1 min-w-0`, sem base. A pílula "A fazer" e o link "Avisar-me quando abrir" não quebram para a linha seguinte, e o texto encolhe até 31 px.
- Já está no F0 (`4a72ceb32`/`e3e7b6b6c`, que tem os mesmos passos). Na ronda do F0 não o vi, porque o demo mostrava então a peça antiga por cima.

### Ponto nomeado: os três textos da caução, contra os mockups aprovados

| Onde | Texto no PR | Mockup aprovado |
|---|---|---|
| Tela 16, cartão do contrato | "Caução · **Guardada na Viva**" (`contratos-tela.ts:7`, `CAUCAO_ONDE_FICA`) | "Caução · Guardada na Viva" → **conforme** |
| Tela 17, regras (d8 no computador) | "Onde fica: **Paga direto a você**" (`garantia-tela.ts:15`) | "Onde fica: Guardada na Viva" (e d8: "Guardada na Viva", "R$ 4.100 guardados") → **não conforme** |
| Estado da caução (linha por contrato da 17, Ganhos) | "Recebida (**em custódia do proprietário**)" (`caucao-estado.ts:48`) | O mockup não tem este estado; fala sempre em "guardada(s) na Viva" (telas 5, 8, 16, 17, d8) → **não conforme** |

**Leitura:**
- Contra a letra do mockup, só a tela 16 está conforme.
- Contra o próprio produto, os três textos contradizem-se sobre o mesmo dinheiro:
  - a mesma caução aparece "Guardada na Viva" na 16, "paga direto a você" na 17 e "em custódia do proprietário" no estado;
  - **a própria tela 16 diz no aviso de cima "O pagamento é feito direto ao proprietário… não movimenta valores"**, logo por cima do cartão que diz "Guardada na Viva".
- Na ronda 6, "guardada na Viva" foi registado como pendência conhecida do mockup, por causa da regra "o pagamento vai direto ao proprietário".
- A decisão de 14/12 (tela 16 letra a letra) resolve a letra de uma tela e abre a contradição entre telas.
- **Fica para o Gerente, e provavelmente para o Daniel, decidir uma frase só para os três lugares.**
- A leitura mais conservadora (CLAUDE.md, regra 1) é a regra do dinheiro: "paga direto a você" / "em custódia do proprietário", com o mockup corrigido nas telas 5, 8, 16, 17 e d8.

**Veredito do #4753@`8f1b2d4bf`:** **não conforme.** As cabeças da 12, dos subtítulos e da 15 estão bem. Bloqueiam: o F6-1 (texto esmagado na 18, que já vinha do F0), a 18 sem o estado do mockup e a peça antiga a mais, a 9 em tabela e a contradição da caução. O que precisa de dados (10, 13, 16, 17, 21) fica NÃO PROVADO no demo.

### #4744 depois do MU-9

- A cabeça é `13b342d2e`. De `ef3acde89` para cá só entrou a fusão da `main`; não há commits próprios.
- Nos ficheiros das telas do fim e no `globals.css`, nada mudou na cor do texto: o `pecas.tsx` só mudou pela barra de baixo vinda da `main`.
- **A cura do MU-9 ainda não chegou.** O MU-9 fica aberto como medido em `814df061a`.

### Pilha F0 depois do F0-3 completo e da saída do menu do #4688

- O #4685 continua em `4a72ceb32` e o #4688 em `e3e7b6b6c`, sem commits novos.
- **As duas mudanças anunciadas ainda não estão nos ramos**, por isso a re-conferência anterior mantém-se: F0-3 a meio e R4688-1.
- Soma-se o F6-1, que também está no F0.

## Pista 4 — #4744 na cabeça `ba9b5b795` (14/12): a cura do MU-9

**A cabeça:** `ba9b5b795` tem um commit próprio sobre `13b342d2e`, "MU-9: as cores de texto do mockup nas telas do fim", que mexe em 17 ficheiros: as 5 telas, `tela-do-fim.tsx`, `globals.css` e testes.

**Como foi visto:**
- demo local de proprietário, a 390 e a 1280, nas telas 15 a 18 e na 6;
- cores medidas com `getComputedStyle`.

**Varredura:** sem estouro, sem texto cortado e sem imagens, nas 10 capturas.

| Peça | Mockup | Real em `ba9b5b795` | |
|---|---|---|---|
| Título, nomes das linhas, títulos dos cartões, "›" e valores | `--ink` `#17323F` | `rgb(23,50,63)` = `#17323F`, nas 5 telas | ✓ |
| Apoio, textos dos cartões, introdução, "em breve", versão | `--mut` `#5D7280` | `rgb(93,114,128)` = `#5D7280`, nas 5 telas | ✓ |
| Fora das telas do fim (`/dashboard/contratos`, `/dashboard/ferramentas`, `/dashboard/configuracoes/notificacoes`) | — | o h1 continua `#222222` | ✓ não se espalha |

**MU-9: curado.**

Nesta cabeça, a letra (fatia A) e o botão, o 190 e o Guardar (fatia B) continuam como medidos antes.

**MU-10 (novo, para numerar, menor): o "← Voltar" das telas do fim.**
- O mockup tem `.voltar` a 13,5 px, peso 700 e `--deep` `#0A5C63` (azul-petróleo).
- O real tem 14 px, peso 600 e `#1C6B3A` (verde), nas 5 telas.
- O peso 600 cabe na regra declarada da casa. A cor e o tamanho, não.
- Não o nomeei nas rondas anteriores: medi os textos das linhas e dos cartões, mas não o voltar.

**Continuam por decisão (sem mudança):**
- "Acessibilidade" sem "›";
- "você" contra o "tu" do mockup.

**Fora do PR:** MU-4, a barra do topo.

**Veredito do #4744@`ba9b5b795`:** **conforme nas cores, na letra e no botão.** Fica por fechar o MU-10 (o voltar), mais os dois pontos que esperam decisão.

## Pista 4 — pilha das ferramentas (14/12, noite): F0 `3a65111a7`, #4688 `ecbfb38bc`, F6 `074031cdc`

**Como foi visto:**
- dois servidores locais, um para o F0 (`3a65111a7`, que é também a árvore do #4688) e outro para o F6 (`074031cdc`);
- demo de proprietário, a 390 e a 1280, nas 22 rotas das ferramentas;
- medidas no navegador: estilo de cada caixa com pelo menos 150×40, título, `innerWidth`/`scrollWidth` e o texto visível, com os `<details>` abertos.

**Varredura:** sem estouro em nenhuma das 22 rotas, nas duas larguras e nas duas pilhas (`scrollWidth` igual à largura). Sem texto cortado.

### #4688 igual à árvore do F0

`git rev-parse 3a65111a7^{tree} ecbfb38bc^{tree}` dá a mesma árvore nos dois: `ac24c72a094ad6579a0770959b3ea0010337a51c`. A igualação do menu saiu (`c18c8af98` desfaz `24a92dc32`), e o **R4688-1 fica fechado nesta pilha**, passando para a frente E1487. O #4688 não tem diferença própria; fechá-lo é decisão do Gerente.

### F0-3 completo (F0 `3a65111a7`; o F6 herda-o)

| | F0 | F6 |
|---|---|---|
| Título 22 px/800 | 22/22 rotas | 22/22 |
| Cartões no padrão do mockup (raio 16, sombra `0 2px 10px rgba(20,50,40,.06)`, sem contorno), a 390 | 76 | 75 |
| Caixas com contorno que sobram, a 390 | 10 | 10 |

As 10 que sobram:
- **Simulador:** as 4 opções da escada ("3–5 imóveis"…) e os 3 cenários (Conservador, Realista, Otimista), raio 8. São controlos de escolha, como o `.field` do mockup, e cabem na excepção declarada.
- **Simulador:** a nota "O CDI do Banco Central não…", raio 8.
- **Carteira:** "Atenção", um aviso de cor, na excepção declarada.
- **Fechamento:** o cartão do anúncio no assistente ("Santa Mônica, Uberlândia…"), raio 12 com contorno.

**F0-3: curado**, salvo dois resíduos menores sem número: a nota do CDI no Simulador e o cartão do anúncio no assistente do Fechamento (a vista de detalhe, que o mockup não desenha).

### F6-1 (F6 `074031cdc`)

Na tela 18, o texto de cada passo tem agora **202 px** a 390 (antes 31) e 825 px a 1280. Uma linha por nome, e o selo desce de linha. **Curado.**

### A frase única da caução: "Guardada na Viva" (decisão do Gerente)

| Lugar | Texto em `074031cdc` | |
|---|---|---|
| Tela 16, cartão do contrato | "Caução · Guardada na Viva" (`CAUCAO_ONDE_FICA`, agora em `caucao-estado.ts:47`) | ✓ (código; o demo não tem contrato) |
| Tela 17, "Onde fica" | "Guardada na Viva", visto no ecrã | ✓ |
| Tela 17, linha por contrato | "…de caução · Guardada na Viva (estado)" | ✓ (código; o demo está vazio) |
| Estado da caução recebida | "Recebida · Guardada na Viva" (`caucao-estado.ts:54`) | ✓ (código) |

Nos três lugares pedidos, a frase está unificada e bate com o mockup das telas 16 e 17.

**Mas continuam à vista frases que dizem o contrário. Todas foram vistas no ecrã, no F6:**

| # | Onde | Texto |
|---|---|---|
| CX-1 | **Todas as ferramentas, cartão "Garantia locatícia"** (`ferramentas/page.tsx:74`) | "Caução Viva: 50% do aluguel…, devolvível — **o dinheiro nunca fica com a plataforma.**" Um toque depois, a tela 17 diz "Onde fica: Guardada na Viva". |
| CX-2 | **`/dashboard/garantias`, a mesma página** (`garantias-client.tsx:154`) | Mostra as regras com "Guardada na Viva" e, no "Como funciona a caução", "**O dinheiro da caução nunca fica com a plataforma: o morador paga direto a você.**" A Code 6 continuação já o tinha apontado como fora do âmbito. |
| CX-3 | **Tela 16, aviso por cima do cartão** (`contratos-client.tsx:73`, também em `/dashboard/contratos`) | "O pagamento é feito direto ao proprietário. A plataforma registra e documenta — **não movimenta valores.**" Fica por cima do cartão "Caução · Guardada na Viva". O aviso fala do valor mensal, mas sem a palavra "aluguel", e lê-se como regra de todo o dinheiro. |

**Leitura:**
- A cura cumpre o pedido nos três lugares nomeados, e por isso o ponto pedido está **curado na letra**.
- A contradição que a decisão quis fechar **continua**, agora noutros lugares: CX-1 e CX-2 na mesma navegação e CX-2 dentro da mesma página.
- CX-1 a CX-3 são para o Gerente numerar e decidir: ou passam à frase única, ou a frase única restringe-se.
- Os mockups das telas 5 e 8 ("Cauções guardadas na Viva") ficam com o Gerente, como ele disse. Ganhos e Resumo com dados ficam NÃO PROVADOS no demo.

### Veredito por cabeça

- **F0 #4685@`3a65111a7`:** F0-1 a F0-6 curados (o F0-3 com dois resíduos menores). **O F6-1 continua no F0:** na tela 18, a 390, o texto dos passos mede 31 px, porque a cura (`basis-48`) só está no F6. O F0 só fica conforme na tela 18 se a cura descer ao F0 ou se o F0 entrar só com o F6 por cima.
- **#4688@`ecbfb38bc`:** a mesma árvore do F0, com o mesmo veredito (incluindo o F6-1 por descer). O R4688-1 está fechado nesta pilha.
- **F6 #4753@`074031cdc`:** F6-1 curado; caução unificada nos três lugares pedidos; **não conforme por CX-1 e CX-2**, que contradizem a frase única no ecrã. Mantêm-se as diferenças de forma da ronda anterior (a 9 em tabela, a 18 com os passos e a peça antiga a mais) e os NÃO PROVADOS por falta de dados.

**Adenda: o #4753 avançou para `c0c324a57`** ("Caução, frase única em todas as superfícies da pilha"). Revisto no ecrã:

| # | Em `c0c324a57` |
|---|---|
| CX-1 cartão do índice | ✓ curado: "Caução Viva: 50% do aluguel…, devolvível · Guardada na Viva." |
| CX-2 `/dashboard/garantias` | ✓ curado: o acordeão diz "Onde fica: Guardada na Viva." |
| CX-3 aviso da tela 16 | Sem mudança: "O pagamento é feito direto ao proprietário… — não movimenta valores." por cima do cartão "Guardada na Viva". |
| **CX-4 (novo)** nota do fim de Todas as ferramentas (`ferramentas/page.tsx:204`) | "…o dinheiro (valor mensal, **caução**, seguros) vai direto ao proprietário, à poupança da caução ou ao parceiro. **A plataforma nunca retém valores.**" Está na mesma página que o cartão da Garantia, que agora diz "Guardada na Viva". |

O F6-1 continua curado nesta cabeça (202 px a 390).

**Veredito do F6 #4753@`c0c324a57`:** caução unificada nas telas 16 e 17, no estado, no cartão do índice e nas Garantias. **Continua a contradição no ecrã**: o CX-4, na mesma página do índice, e o CX-3, na tela 16. Fica por decidir se estas duas frases passam a dizer a caução à parte, ou se a frase única muda.

## Pista 4 — decisão do coordenador sobre a caução (CX-3 e CX-4), 14/12

Registo da decisão:
- A caução diz a verdade de hoje em todo o lado, com a constante pública regulada.
- O cartão e as notas das ferramentas passam a lê-la.
- Os mockups com "Guardada na Viva" ficam como a versão depois da transformação.

**A partir daqui, a conformidade das ferramentas julga o cartão e as notas por essa constante, e não pela letra "Guardada na Viva" dos mockups.**

CX-1 a CX-4 e a frase única do #4753 serão re-julgados por esta regra nas cabeças novas da Code 6 continuação.

## Pista 4 — #4744 na cabeça `257e2ea62` (14/12): a cura do MU-10

**A cabeça:** `257e2ea62` tem um commit próprio sobre `ba9b5b795`: "MU-10: o Voltar das telas do fim na cor e no tamanho do mockup".

**Como foi visto:** demo local de proprietário, a 390 e a 1280, nas telas 15 a 18 e na 6. Sem estouro.

| Peça | Mockup | Real | |
|---|---|---|---|
| "← Voltar" | 13,5 px · 700 · `#0A5C63` | `rgb(10,92,99)` = `#0A5C63` · 13,5 px · 600, nas 5 telas e nas 2 larguras | ✓ (o peso 600 é a regra declarada da casa) |
| Cores do MU-9 | `#17323F` | o h1 continua `rgb(23,50,63)` | ✓ mantém-se |

**MU-10: curado.**

**Veredito do #4744@`257e2ea62`:** conforme na letra, nas cores, no botão e no voltar. Esperam decisão, sem mudança: a "Acessibilidade" sem "›" e o "você" contra o "tu". O MU-4 está fora do PR.

## Pista 4 — #4768 na cabeça `6948386cc` (14/12): tela 12, Documentos e verificação

**Mockup:** `menu-destinos-celular.html`, tela 12.
**Rota:** `/dashboard/conta/documentos-e-verificacao`.

**Como foi visto:**
- No demo, sem sessão, `documentosDaConta()` devolve `null` e a página mostra só a cabeça e o rodapé, como proprietário e como morador. **O conteúdo real fica NÃO PROVADO.**
- Para a forma, montei a página do PR numa bancada **só na worktree de rascunho**. Usei os construtores reais (`linhaDaIdentidade`, `linhaDoDocumentoDaCasa`) com quatro linhas de exemplo: Confirmada, Em dia, Em análise e Falta enviar.
- Vi a 390 e a 1280 e medi com `getComputedStyle`.

**Varredura:** sem estouro, sem texto cortado e sem imagens. Na rota real, a faixa diz "Documentos e verificação" ✓.

**Estrutura: conforme.** Tem a identidade, uma linha por casa com o estado em pílula, "Por que pedimos" e "Enviar o documento que falta" em largura total. O que o PR declara (a matrícula fora, telefone e e-mail na tela 5, o "Por que pedimos" só com o que é verdade) não conta como defeito.

**Diferenças, para numerar (TD-n é numeração local):**

| # | Diferença |
|---|---|
| TD-1 | **A cabeça da casca da Conta.** O título tem 36 px, peso 600, e está centrado, com "‹" à esquerda. Por baixo, um subtítulo centrado de 14 px. O mockup tem "← Conta" à esquerda e o título com 21 px, alinhado à esquerda, sem subtítulo no ecrã. É a mesma família da linha 46 (a casca da Conta). |
| TD-2 | **A letra e as cores das telas do fim não chegaram aqui.** O nome da linha tem 14 px, peso 500, e `#222`; o apoio tem 12 px e `#3F3F3F`. O mockup tem 13,8 px, peso 700, `#17323F` e 12,3 px, `#5D7280`. O #4744 resolveu isto nas telas 15 a 18 (`LETRA_DO_FIM` e as cores do MU-9), mas esta tela é da mesma família e não as usa. |
| TD-3 | **O botão.** "Enviar o documento que falta" tem `#1C6B3A`, 14 px, peso 600 e raio 8, contra `#0B5136`, 15 px, peso 800 e raio 12. É a variante `fim` do #4744 (MU-7), que aqui não é usada. |
| TD-4 | **O nome das linhas das casas.** O real diz "Documento: Casa do Tibery". O mockup diz "Documento da casa do Tibery". |
| TD-5 | **Acção repetida.** Na linha que falta há um link "Enviar" e, por baixo, o botão "Enviar o documento que falta" leva ao mesmo sítio. O mockup só tem o botão. |
| TD-6 | **"Por que pedimos".** É uma caixa cinzenta (`#F7F7F7`) com contorno e raio 12, com o texto a 16 px e `#222`. O mockup tem um cartão branco igual ao de cima, com o texto a 12,8 px e `--mut`. O rodapé "Viva Nomads · Uberlândia, MG" está a mais. |

**Nota para a Pista 3 (comportamento, não provado):** `dataIdentidade` faz `new Date("AAAA-MM-DD")` e formata em `America/Sao_Paulo`. Na bancada, "2027-11-30" apareceu como "29/11/2027". Se `validoAte` vier da base só como data, a validade mostrada fica um dia antes. Não sei em que formato a base o guarda.

**Veredito do #4768@`6948386cc`:** **conforme na estrutura, não conforme no visual** (TD-1 a TD-6). O caminho curto para TD-2 e TD-3 é usar as peças do #4744 (`LETRA_DO_FIM`, as cores e a variante `fim`) quando ele estiver na `main`. O conteúdo real fica NÃO PROVADO até haver uma conta de teste.

## Pista 4 — 14/12 (noite): decisões registadas, caução pela constante regulada, tela 12 remordida

**Decisões do Gerente (de 13/12, registadas agora):**
- A "Acessibilidade" fica "em breve" e sem a seta.
- O produto trata sempre por "você", nunca por "tu".

Os dois pontos que estavam à espera de decisão no #4744 ficam **conformes por decisão**. O #4744 está conforme e foi fundido na `main`.

### CX-1 a CX-4, pela regra nova (`CAUCAO_FRASE`, decisão do coordenador): F0 #4685@`54388b046` e F6 #4753@`68984db2a`

**Regra:** "Caução de até 3 vezes o valor mensal, paga direto ao proprietário — a Viva não recebe nem segura esse dinheiro." (`lib/faixas.ts:71`).

**Como foi visto:** o texto visível no demo, nas duas cabeças, com os `<details>` abertos, nas páginas Ferramentas, Garantias, Garantia locatícia, Contratos e blocos, Contratos, Ganhos, Fechamento e Simulador. O que o demo não mostra foi lido no código.

| # | Onde | F0 `54388b046` | F6 `68984db2a` |
|---|---|---|---|
| CX-1 | Cartão "Garantia locatícia" do índice | `CAUCAO_FRASE` ✓ (ecrã) | ✓ (ecrã) |
| CX-2 | Acordeão "Como funciona a caução" em `/dashboard/garantias` | `CAUCAO_FRASE` ✓ (ecrã) | ✓ (ecrã) |
| CX-3 | Aviso da tela 16 e de `/dashboard/contratos` | "O pagamento é feito direto ao proprietário… — não movimenta valores." seguido de `CAUCAO_FRASE` ✓ (ecrã); deixa de contradizer | ✓ (ecrã) |
| CX-4 | Nota do fim de Todas as ferramentas | "…o valor mensal vai direto ao proprietário." seguido de `CAUCAO_FRASE`; saíram a poupança e o parceiro ✓ (ecrã) | ✓ (ecrã) |
| — | Tela 17, "Onde fica" | `CAUCAO_FRASE` ✓ (ecrã) | ✓ (ecrã) |
| — | Tela 16, cartão do contrato | — | `CAUCAO_FRASE` (código, `contratos-client.tsx:383`); o demo não tem contrato |
| — | Estado "recebida" | "Recebida (em custódia do proprietário)" (código), igual à `main` e coerente com a regra | igual |
| — | "Guardada na Viva" / `CAUCAO_ONDE_FICA` | não aparece em nenhuma superfície (só em comentários) ✓ | ✓ |

**CX-1 a CX-4: curados** pela constante regulada, nas duas cabeças. Não há frases contrárias no ecrã.

**Fora das superfícies pedidas (registo, sem contar como defeito):** "poupança da caução" continua em textos regulados que a PR declara (dúvida 3):
- `fechamento-caucao-texto.ts:15`, no passo da garantia do Fechamento;
- `reembolsos/page.tsx:277`.

O que se vê no demo do Fechamento ("…paga direto ao proprietário, à vista, no início de cada bloco") está coerente com a regra. Fica para o coordenador dizer se "poupança da caução" também passa à `CAUCAO_FRASE`.

**F6-1:** continua curado no F6 (202 px a 390). **No F0 continua por descer** (31 px a 390), como na ronda anterior.

**Veredito:**
- **F0 #4685@`54388b046`:** a caução está conforme pela regra nova. O F0-3 continua curado. O F6-1 continua por descer.
- **F6 #4753@`68984db2a`:** a caução está conforme pela regra nova e o F6-1 continua curado. Mantêm-se só as diferenças de forma já registadas (a 9 em tabela; a 18 com os passos e a peça antiga a mais) e os NÃO PROVADOS por falta de dados.

### #4768 na cabeça `67705312f`: a remordida da tela 12

**Como foi visto:**
- A rota real no demo fica sem conteúdo (precisa de sessão), por isso o conteúdo real continua NÃO PROVADO.
- Montei a página da cabeça numa bancada **só na worktree de rascunho**, com os construtores reais e quatro linhas de exemplo. A bancada já foi apagada.
- Vi a 390 e a 1280 e medi com `getComputedStyle`. Sem estouro.

| TD | Mockup | Em `67705312f` | |
|---|---|---|---|
| TD-1 cabeça | "← Conta" à esquerda; título de 21 px à esquerda; sem subtítulo | "← Conta" a 13,5 px, `#0A5C63`; h1 a 21 px, alinhado à esquerda, `#17323F`; subtítulo `sr-only`. A faixa da rota real diz "Documentos e verificação". | ✓ |
| TD-2 letra e cor | 13,8 `#17323F` / 12,3 `#5D7280` | 13,8 px, 600, `#17323F` / 12,3 px, `#5D7280` | ✓ (o peso 600 é a regra da casa) |
| TD-3 botão | `#0B5136` 15/800 r12 | `rgb(11,81,54)`, 15 px, 800, raio 12 | ✓ |
| TD-4 nomes | "Documento da casa do Tibery" | "Documento da casa do Tibery", "Documento do apto Centro", "Documento da casa de Santa Mônica" | ✓ |
| TD-5 acção repetida | só o botão | 0 links nas linhas das casas | ✓ |
| TD-6 "Por que pedimos" e rodapé | cartão branco, 12,8 `--mut` | cartão branco do fim, texto a 12,8 px e `#5D7280`; sem o rodapé | ✓ |

**A nota da validade (Pista 3):** "2027-11-30" aparece agora como "30/11/2027" ✓.

**Veredito do #4768@`67705312f`:** **conforme** (TD-1 a TD-6 curados). O conteúdo real com sessão fica NÃO PROVADO no demo e fica para o `t2497` no lab.

## Pista 4 — pendentes registados (14/12)

**Passo seguinte nomeado:**
- Refazer a conferência do F6-1 no F0 (#4685) quando chegar a cabeça nova com a descida da cura, ordenada pelo Gerente à Code 6 continuação.
- Às 19:36 de 14/12, o #4685 continuava em `54388b046`, onde o texto dos passos da tela 18 mede 31 px a 390.

**Seguem por ver até haver conta de teste (NÃO PROVADO):**
- a caução nas telas 16 e 17 com contrato: o cartão do contrato e a linha por contrato com `CAUCAO_FRASE`;
- a tela 12 com dados reais: identidade, documentos das casas e o botão para o rascunho certo.

### F0 #4685 na cabeça `7f18f2f2a`: a conferência do F6-1 descido (14/12)

**O que mudou desde `54388b046`:** um só commit, que dá `basis-48` ao texto do passo em `verificacao/page.tsx` e acrescenta o teste `f0-f6-1-verificacao-passos.test.ts`.

**Como foi visto:** em `/dashboard/ferramentas/verificacao-de-identidade?demo=1`, conta demo local `captura-admin`, a 390 e a 1280. Medi com `getBoundingClientRect` e comparei com o F6 em `68984db2a`.

| Medida | F0 `54388b046` | F6 `68984db2a` | F0 `7f18f2f2a` | |
|---|---|---|---|---|
| Texto dos passos a 390 | 31 px | 202 px | 202 px nos três passos | ✓ |
| Texto dos passos a 1280 | — | 825 px | 825 px nos três passos | ✓ |
| Nome do passo a 390 | partido | 1 linha (20 px) | 1 linha (20 px) | ✓ |
| Estouro (`scrollWidth`) | — | 390 / 1280 | 390 / 1280 | ✓ |

**À vista:** a 390, o selo "A fazer" fica à direita do texto, e "Avisar-me quando abrir" desce para a linha de baixo, como no F6.

**A diferença com o laboratório da Code 6:** o laboratório deu 727 px a 1280. Aqui deu 825 px, igual ao F6. A diferença não muda o veredito.

**Veredito do F6-1 no F0@`7f18f2f2a`:** **curado**, igual ao F6.

**Segue NÃO PROVADO até haver conta de teste:**
- a caução nas telas 16 e 17 com contrato;
- a tela 12 com dados reais.

## Ronda de 14/12, 17:13: a fila de vereditos

### A série F: a propagação da F0 (chamada da Code 6 continuação, comentário 7716968422)

**Números.** A ordem do Gerente dizia "F1 #4749, F2 #4750, F3 #4751". Esses números são outros PRs:
- #4749: prova da Central;
- #4750: prova do menu (telas 8, 9 e 14);
- #4751: varredura da vistoria de saída, já fechada.

Os vereditos vão para os PRs da pilha que a chamada nomeia: F1 #4662, F2 #4665, F3 #4674 e F5 #4682.

**Conferido** com `git merge-base --is-ancestor` e `git merge-tree --write-tree 7f18f2f2a <cabeça>`. A árvore da F0 é `ab42df35677841a1e799e1cfff0b6a004aefef31`.

| Fatia | Cabeça | Ancestral da F0? | merge-tree com a F0 | Veredito |
|---|---|---|---|---|
| F1 #4662 | `f7af735c1` | sim | `ab42df356…` | PRONTO (degrau da pilha) |
| F2 #4665 | `9794d6f2e` | sim | `ab42df356…` | PRONTO (degrau da pilha) |
| F3 #4674 | `fb11bbfa7` | não (é o merge do #4676) | `ab42df356…` | PRONTO (degrau da pilha) |
| F4 #4676 | `1e65edad4` | sim | `ab42df356…` | fechado, fundido na F3 |
| F5 #4682 | `3fa8e732e` | sim | `ab42df356…` | PRONTO (degrau da pilha) |
| F0 #4685 | `7f18f2f2a` | — | — | PRONTO |
| F6 #4753 | `68984db2a` | não tem a `7f18f2f2a` | o merge F6 + F0 sai limpo (`adfab8fc…`) | DEFEITO (diferenças de forma já registadas) |

**Leitura visual:**
- **F1 a F5.** O conteúdo está inteiro na F0, por isso as telas destas fatias foram julgadas na F0. Sozinhas, ainda mostram as diferenças das rondas 4 e 5, que estão curadas na F0, por cima delas. Como a pilha funde em cadeia, o que chega à `main` é o estado da F0. Nenhuma fatia de baixo tem o `basis-48` (o F6-1), e isso está certo: a cura vive na F0.
- **F0 #4685@`7f18f2f2a`.** Estão curados F0-1 a F0-6, o F6-1 (202 px a 390, 825 a 1280) e a caução pela `CAUCAO_FRASE`. Ficam dois resíduos menores sem número: a nota do CDI no Simulador e o cartão do anúncio no assistente do Fechamento. A forma da tela 18 é trabalho do F6.
- **F6 #4753@`68984db2a`.** A cabeça não mudou desde a ronda anterior. Mantêm-se as diferenças de forma já registadas: a 9 em tabela, e a 18 com os passos e a peça antiga a mais. A descida da F0 (`7f18f2f2a`) para a F6 ainda não está feita, mas o merge sai sem conflito.

### Code 2 continuação: as telas 5, 10, 11 e 13 do menu

**Como foi visto:**
- Rotas reais no demo, com a conta demo local `captura-admin`; sem sessão, mostram só a casca.
- Bancadas **só nas worktrees de rascunho**, com os construtores reais e dados de exemplo (já apagadas).
- Medidas a 390 e a 1280 com `getComputedStyle`, comparadas com `menu-destinos-celular.html` (`mockups`@`139ae1d3`).
- Varredura: sem estouro (`scrollWidth` 390 e 1280 nas quatro), sem texto cortado e sem imagens partidas.

**Defeitos novos (numeração local da Pista 4, para o Gerente numerar):**

| Nº | Tela / PR | Mockup | Na cabeça |
|---|---|---|---|
| CD-1 | 10 #4771, 13 #4780, 11 #4783 | "← Conta" à esquerda, 13,5 px `#0A5C63`; h1 de 21 px à esquerda, `#17323F`; sem subtítulo | A `CascaConta`: "‹" sem texto e h1 de 36 px centrado, `#222222` (na 10, em duas linhas, com 93 px de altura); subtítulo a mais nas 10 e 13. Na 1280, h1 de 48 px. O #4780 e o #4783 declaram o caminho (o `cabecaDoMenu` do #4768); o #4771 não declara. |
| CD-2 | 10 #4771 | Cartão "O teu plano" com h3 de 14,5 px `#17323F` e texto de 12,8 px `--mut`; "10%" em negrito na linha | `Panel`: h2 "Seu plano" a 20 px, `#222222`, borda `#DCE9E0`; "10%" a 24 px verde; dois parágrafos a mais (a base da taxa e a escada a 12 px) |
| CD-3 | 10 #4771 | Linhas 13,8/600 `#17323F` + 12,3 `#5D7280`; "Ver ›" à direita; "R$ 410" a 12,8 px | Linhas a 14 px/500 `#222222` + 12 px; pílula "Cadastrada" a mais; "Ver" sublinhado numa linha própria; "R$ 410" a 18 px na letra dos títulos |
| CD-4 | 10 #4771 | Nota dos recibos num cartão branco, 12,8 px `#5D7280` | Link verde sublinhado, solto, fora de cartão |
| CD-5 | 10 #4771 | Botão `#0B5136` cheio, 15/800, raio 12, largura total | "Ver o extrato" `secondary`: branco com contorno `#222222`, 14/600, raio 8; na 1280 não ocupa a largura |
| CD-6 | 5 #4777 (e 12 #4768) | Pílula `.pill.ok`: 11,5 px/700, `#0B5136`, fundo `#EEFAF1`, borda 1,5 px `#9FD3AE`, sem ícone | 12 px/600, `#1C6B3A`, fundo `#EEF6EF`, sem borda, **com ícone**; a pílula mede 110 px e a linha "confirmada com documento e selfie" parte em duas (37 px) |
| CD-7 | 13 #4780 | CPF "•••.•••.•••-40" (só os 2 últimos) | "***.456.789-**" (os 6 do meio). Fica para decisão: é a máscara da casa, não do mockup |
| CD-8 | 11 #4783 | Um só cartão com 5 linhas, sem título; nota curta do silêncio; "Guardar" no fim | Dois cartões: "Canais", com 3 linhas, e os temas, com 4. A linha do e-mail ocupa 6 linhas. Há a frase solta "Decisões que dependem de você…", o cartão do silêncio com título e dois parágrafos e, depois do Guardar, o "Som de mensagem nova" e os "Avisos recentes" |

**O que está conforme:**
- **Tela 5 (#4777):** o "← Voltar" na rota real (13,5 px, 600, `#0A5C63`), o h1 de 21 px à esquerda em `#17323F`, as linhas a 13,8/600 e 12,3, o cartão "Para que serve" com h3 de 14,5 px e o botão a `#0B5136` 15/800 com raio 12.
- **Tela 13 (#4780):** os cartões e a letra do fim, e o botão `fim`.
- **Tela 11 (#4783):** os títulos dos cartões a 14,5 px, a letra das linhas e o "Guardar" `fim`, a 15/800, `#0B5136`, raio 12.

**Declarado e fora da contagem** (as Dúvidas de cada PR):
- 10: "Taxas e pagamentos" em vez de "Assinaturas" (não há assinatura), e "Pagamento da taxa" em vez de "Cartão para as taxas".
- 5: o "Para que serve" diz só o que é verdade, e há a ponte E1492 para a tela 12.
- 13: o endereço fiscal não existe (sem "Editar ›"), o texto do recibo é o de hoje, e o botão é "Editar em Meus dados" em vez de "Guardar".
- 11: os textos do mockup que não são verdade hoje.

**Vereditos:**

| PR | Cabeça | Veredito | Defeitos |
|---|---|---|---|
| #4771 (tela 10) | `090437e388` | DEFEITO | CD-1 a CD-5 |
| #4777 (tela 5) | `4669e14cc3` | DEFEITO | CD-6 |
| #4780 (tela 13) | `286ead807e` | DEFEITO | CD-1; CD-7 para decisão |
| #4783 (tela 11) | `9599f5e68f` | DEFEITO | CD-1, CD-8 |

**Autocrítica:** a pílula com ícone (CD-6) já estava no #4768 (`67705312f`), que passei como conforme. A falha foi minha. O #4768 avançou para `815465fee`, e o CD-6 vale lá também.

**Segue NÃO PROVADO até haver conta de teste:**
- o conteúdo real das telas 5, 10, 11 e 13;
- a caução nas telas 16 e 17 com contrato;
- a tela 12 com dados reais.

### #4768 na cabeça `815465fee`: o CD-6 (veredito corrigido)

**O que mudou desde `67705312f`:**
- na página da tela 12, só a ponte E1492 para a tela 5, que é uma decisão;
- o resto são merges da `main`, sem mudança visual nesta tela.

**Como foi visto:** numa bancada **só na worktree de rascunho**, com os construtores reais e dados de exemplo (já apagada), a 390 e a 1280. Sem estouro.

| Pílula | Mockup | Em `815465fee` |
|---|---|---|
| ok ("Confirmada") | 11,5 px/700, `#0B5136`, fundo `#EEFAF1`, borda 1,5 px `#9FD3AE`, sem ícone | 12 px/600, `#1C6B3A`, fundo `#EEF6EF`, sem borda, com ícone; 110 px |
| warn ("Falta enviar") | 11,5 px/700, `--amber`, fundo `#FDF6E3`, borda 1,5 px `#E5C07B`, sem ícone | 12 px/600, `amber-800`, fundo `amber-50`, sem borda, com ícone; 109 px |

A 390, com a pílula alargada pelo ícone, o texto de apoio de cada linha parte em duas (37 px).

**Veredito corrigido do #4768@`815465fee`:** **DEFEITO** (CD-6). Corrige o "conforme" que dei em `67705312f`; a pílula já lá estava e passou-me. Os TD-1 a TD-6 continuam curados. A cura do CD-6 é a mesma do #4777: uma só pílula, a do mockup.

**Segue NÃO PROVADO até haver conta de teste:** a tela 12 com dados reais.

### #4777 na cabeça `e1e922730`: a cura do CD-6 (15/12)

**O que mudou desde `4669e14cc`:**
- o commit `e1e922730`, que troca a pílula da tela 5 pela forma do `.pill` do mockup;
- um merge da `main` (`e2b852cca`), sem mudança visual nesta tela.

**Como foi visto:**
- Numa bancada **só na worktree de rascunho**, com os construtores reais e dados de exemplo, nos estados confirmado, falta confirmar e não lido (já apagada).
- Na rota real no demo, com a conta demo local. A 390 e a 1280. Sem estouro.
- O `.pill` do próprio mockup foi medido no mesmo navegador.

| | Mockup `.pill` | Em `e1e922730` | |
|---|---|---|---|
| Ícone | nenhum | nenhum | ✓ |
| Letra | 11,5 px | 11,5 px | ✓ |
| Borda ok | 1,5 px contínua `#9FD3AE` (o Chromium mostra 1 px) | 1,5 px contínua `#9FD3AE` (o Chromium mostra 1 px) | ✓ |
| Fundo ok | `#EEFAF1` | `#EEFAF1` | ✓ |
| Borda e fundo warn | tracejada `#E5C07B`, `#FDF6E3` | tracejada `#E5C07B`, `#FDF6E3` | ✓ |
| Borda neutra | tracejada `#7BA7AD`, sem fundo | tracejada `#7BA7AD`, sem fundo | ✓ |
| Linha da identidade a 390 | 1 linha | 1 linha (18 px); a pílula passa de 110 a 91 px | ✓ |
| Peso | 700 | 600 | trava da casa (Prompt 45), declarada |
| Espaço | 2 × 10 px | 4 × 12 px | trava da casa (grade de 4 px), declarada |
| Tinta ok / neutra | `#0B5136` / `#0A5C63` | `#1C6B3A` / `#5D7280` | trava da casa (MU-7, MU-10), declarada |
| Tinta warn | `#92400E` | `amber-800` | quase igual |

**O resto da tela continua como na ronda anterior:**
- o "← Voltar" na rota real (13,5 px, 600, `#0A5C63`);
- o h1 de 21 px em `#17323F`;
- as linhas, o "Para que serve" e o botão `fim`.

**Veredito do #4777@`e1e922730`:** **PRONTO.** O CD-6 está curado na forma: sem ícone, com a letra, a borda e o fundo do mockup, e a linha volta a uma só. Os três valores que ficam nas travas da casa (o peso, o espaço e a tinta) estão declarados para decisão do Gerente. Seguem o mesmo critério do peso 600 aceite no TD-2. Se o Gerente decidir que o mockup vence as travas, o ponto reabre.

**O CD-6 continua aberto no #4768** (`815465fee`): a mesma pílula, ainda com ícone.

**Segue NÃO PROVADO até haver conta de teste:** o conteúdo real da tela 5.

### #4768 na cabeça `07ca741d9`: a cura do CD-6 (15/12)

**O que mudou desde `815465fee`:** só o commit `07ca741d9`, com a mesma pílula do #4777. Não houve merge da `main`.

**Como foi visto:** numa bancada **só na worktree de rascunho**, com os construtores reais e as quatro situações de casa: aprovada, em análise, reprovada e sem envio (já apagada). Também na rota real no demo, com a conta demo local. A 390 e a 1280. Sem estouro.

| Pílula | Mockup `.pill` | Em `07ca741d9` | |
|---|---|---|---|
| Ícone | nenhum | nenhum, nos 5 estados | ✓ |
| Letra | 11,5 px | 11,5 px | ✓ |
| "Confirmada" / "Em dia" | contínua `#9FD3AE`, fundo `#EEFAF1` | iguais (91 e 63 px) | ✓ |
| "Envie de novo" / "Falta enviar" | tracejada `#E5C07B`, fundo `#FDF6E3` | iguais (104 e 91 px) | ✓ |
| "Em análise" | tracejada `#7BA7AD`, sem fundo | igual (86 px) | ✓ |
| Peso, espaço e tinta | 700; 2 × 10; `#0B5136` / `#0A5C63` | 600; 4 × 12; `#1C6B3A` / `#5D7280` | travas da casa, declaradas, como no #4777 |

**O resto continua conforme:**
- "← Conta" a 13,5 px em `#0A5C63`;
- o h1 de 21 px à esquerda em `#17323F`;
- o botão a `#0B5136`, 15/800, raio 12.

**As linhas que partem a 390 não são da pílula:**
- a da identidade parte porque o texto leva a validade ("· válida até 30/11/2027", da Pista 3);
- as das casas partem como no próprio mockup.
- "Falta enviar" fica numa linha só; no mockup, parte em duas.

**CD-9 (novo, para decisão; vale para as telas 5 e 12):**
- **No mockup:** a pílula vem logo a seguir ao texto, a 10 px. O `.row` só tem `gap:10px`; a pílula não tem `margin-left:auto`, que só o `.r` tem.
- **Nas telas 5 e 12:** a pílula fica encostada à direita.
- **Pode ser um acaso do CSS do mockup**, por isso fica para o Gerente dizer qual vale.
- **Falha minha:** devia ter vindo no veredito do #4777.

**Veredito do #4768@`07ca741d9`:** **PRONTO.** O CD-6 está curado. As travas da casa ficam para decisão, como no #4777, e o CD-9 fica para decisão. Antes de fundir na `main` atual, a Code 2 tem de rever duas coisas que ela própria declarou:
- a frase E1492, porque o item passou para "Minha moradia";
- o DV-11.

**Segue NÃO PROVADO até haver conta de teste:** a tela 12 com dados reais.

### #4768 na cabeça `01734a227`: a `main` atual, o E1492 e o DV-11 (15/12)

**A chamada:** o comentário da Code 2 é o 7719567048. O número 7719687726 do relay não existe no PR (404).

**O que mudou desde `07ca741d9`:**
- o merge da `main` `ade9feb23` (`dad96b133`);
- o commit `01734a227`, que muda a frase E1492 e o DV-11.

A página da tela 12, a `TelaDoFim`, a `CascaConta` e o `Button` não mudaram.

**Como foi visto:** numa bancada **só na worktree de rascunho**, com as cinco situações (já apagada), e na rota real no demo, com a conta demo local. A 390 e a 1280.

| | Em `07ca741d9` | Em `01734a227` | |
|---|---|---|---|
| Pílula (5 estados) | sem ícone, 11,5 px, bordas e fundos do mockup | igual, valor a valor | ✓ |
| "← Conta" / h1 / botão | 13,5 `#0A5C63` / 21 `#17323F` / `#0B5136` 15/800 r12 | iguais | ✓ |
| Frase E1492 | "…em Ferramentas do morador › As minhas verificações." | "…em Minha moradia › As minhas verificações.", a 12,8 px; o nome do grupo vem de `GRUPOS_DO_MENU.moradia` | ✓ |
| Estouro | 390 / 1280 | 390 / 1280 | ✓ |

**Nota de ordem de fusão (não é defeito visual; o comportamento é da Pista 3):**
- **O que se vê nesta cabeça:** o link da frase vai a `DESTINOS_DO_MAPA.verificacoes`, que aqui ainda é `/dashboard/verificacao?como=inquilino`. Essa página abre com o h1 "Verificação", e não com "As minhas verificações".
- **O que o cura:** o #4777, que aponta esse destino para `/dashboard/verificacoes`.
- **Consequência:** se o #4768 fundir antes do #4777, o morador lê "As minhas verificações" e cai em "Verificação" até o #4777 entrar.

**CI quando vi:** `verify`, `lab-critico` e `E2E da prévia` ainda em curso. A Vercel Preview Comments passou.

**Veredito do #4768@`01734a227`:** **PRONTO.** A cura do CD-6 continua intacta e a frase E1492 ficou certa com o menu v3.1. Seguem para decisão do Gerente as travas da casa na pílula e o CD-9. A suíte (13606 pass, 0 fail) é da Code 2.

**Segue NÃO PROVADO até haver conta de teste:** a tela 12 com dados reais.

### F6 #4753 na cabeça `345aba532`: as telas 9 e 18 na forma (15/12)

**Chamada:** comentário 7718614100 da Code 6 continuação.

**O que mudou desde `68984db2a`:**
- o merge da F0 `7f18f2f2a` (`8cd0e0d1b`);
- `9a9d5479a`: as telas 9 e 18 na forma do mockup;
- `345aba532`: a peça antiga sai também da conta de teste.

**Como foi visto:**
- Rotas reais no demo de proprietário (conta demo local), a 390 e a 1280.
- Duas bancadas só na worktree de rascunho, já apagadas:
  - a tela 9 com médias de exemplo (3.690, 2.880 e 3.270), para ver as barras e o "Onde ganha mais";
  - a tela 18 no estado confirmado, com a resposta do `/api/caf/verify` simulada no navegador.
- Medidas com `getComputedStyle`, contra `ferramentas-proprietario-celular.html` (`.card`, `.sec`, `.rule`, `.pill`, `.cta.o`, `.note`).
- Varredura das rotas das ferramentas: sem estouro. Os "largos" da Carteira e do Simulador são as faixas com rolagem já registadas.

**O que o veredito anterior pedia:**

| Ponto | Em `345aba532` | |
|---|---|---|
| A F0 na F6 | entrou por merge (`8cd0e0d1b`) | ✓ |
| Tela 9 em tabela | é uma lista com a barra por casa; larguras 92/72/82 %, como no mockup; 0 tabelas | ✓ |
| Tela 18 com os passos | é o estado: título e linhas rótulo → valor | ✓ |
| Tela 18 com a peça antiga | saiu do demo e da conta de teste | ✓ |
| Cabeça e cartões | h1 22/800, "← Voltar" 14,5 `#177245`; cartões com raio 16 e a sombra do mockup | ✓ |
| Caução | `CAUCAO_FRASE` intacta | ✓ |

**Diferenças que ficam, peça a peça (numeração local, para o Gerente numerar):**

| Nº | Tela | Mockup | Em `345aba532` |
|---|---|---|---|
| F6-3 | 9 | "Ver o retorno da mobília" **dentro** do cartão "Onde ganha mais", `.cta.o`: contorno 1,6 px `#0B5136`, letra `#0B5136` 15/800, raio 14 | Fora do cartão, `secondary`: contorno 1 px `#222222`, 14/600, raio 8. É o mesmo botão já apontado em `8f1b2d4bf` (família do MU-7) |
| F6-4 | 18 | O estado é uma pílula `.pill` tracejada (1,6 px `#9DB3A8`, 12,5/700 `#33523F`); o título do cartão é `.sec` 16,5/800; "Como funciona" tem **cartão próprio**, com `.sec` e `.txt` 14 `#33523F` | O estado é texto verde a 16/600 (`#1C6B3A`); o título do cartão está a 18/600 `#222222`; "Como funciona" fica **dentro** do mesmo cartão, depois de um traço, a 14/600 |
| F6-5 | 9 | Nome da casa `.no` 12,5 `#6B7D74`; valor 13/800; barras `#0B5136` (a maior) e `#3D8B37`; nota centrada 12,5 `#6B7D74`; "Onde ganha mais" `.sec` 16,5/800 | Nome 14/600 `#222222` (link); valor 14/600; barras `#1C6B3A` e `#2E7D5B`; nota alinhada à esquerda, 12 `#3F3F3F`; "Onde ganha mais" 16/600. Os pesos 800 e o `#0B5136` batem nas travas da casa |
| F6-2 | 18, só no demo, **anterior a este PR** | — | Depois de "Verificar" no demo, a 390, a nota "Verificação de **demonstração** (válida só nesta vitrine)…" parte-se em colunas e o texto sai do cartão, cortado. O `<p>` é `flex` e cada `<strong>` vira coluna. A mesma linha já está em `68984db2a`. Não se vê em contas reais |

**Declarado e fora da contagem:** a tela 9 sem o plano nem a ocupação, e o texto do "Onde ganha mais" que é verdade hoje; a tela 18 sem "Confirmada em" nem "Checagens regulares" (dúvidas 2, 3b e 5).

**Observação para a Pista 3** (comportamento, não conto): no demo sem chaves, o `/api/caf/verify` responde 503, e o clique em "Verificar meu perfil de proprietário" leva a tela ao ecrã de erro ("Cannot read properties of undefined (reading 'label')" em `DemoFlow`). A mesma linha já está em `68984db2a`.

**CI:** segundo o Gerente, a `E2E da prévia` está em FAILURE; `verify` e `lab-critico` passaram. A Code 6 diz que as 39 falhas e2e se repetem na build antiga; não o verifiquei.

**Veredito do #4753@`345aba532`:** **DEFEITO.** Os pontos nomeados no veredito anterior (a 9 em tabela, a 18 com os passos e a peça antiga) estão curados na estrutura. Ficam F6-3 e F6-4, peças visíveis do mockup, e F6-5, letra e cores. O F6-2 é anterior e fica para o Gerente atribuir.

**Autocrítica:** em `8f1b2d4bf` julguei a 9 e a 18 só pela estrutura. As diferenças do cartão da 18 (a pílula e o "Como funciona" à parte) e da letra da 9 só agora ficam nomeadas.

**Segue NÃO PROVADO até haver conta de teste:**
- as telas 9 e 18 com dados reais;
- a caução nas telas 16 e 17 com contrato;
- a tela 12 com dados reais.

### Ronda de 15/12, 19:54

#### F6 #4753 na cabeça `73b541cd9`: a cura do F6-3, do F6-4 e do F6-5

**Chamada:** comentário 7720506219.

**O que mudou desde `345aba532`:**
- as telas 9 e 18 passam a usar as classes `vn-*`;
- em `globals.css`, há regras novas debaixo de `main[data-ferramenta]` e tokens `--color-ferr-*`.

**Como foi visto:**
- **Tela 9:** bancada só na worktree de rascunho, com médias de exemplo (3.690, 2.880 e 3.270). Pus o `data-ferramenta` no `main`, como a casca da rota real faz.
- **Tela 18:** rota real no demo. O estado inicial e o confirmado, com o `/api/caf/verify` simulado no navegador.
- Medi a 390 e a 1280, com a conta demo local. As bancadas já foram apagadas.

| Nº | Mockup | Em `73b541cd9` | |
|---|---|---|---|
| F6-3 | `.cta.o` dentro de "Onde ganha mais": 1,6 px `#0B5136`, 15/800, raio 14 | Dentro do cartão; 15/800, `#0B5136`, contorno `#0B5136`, raio 14, centrado. O Chromium mostra o contorno a 1 px, como faz com o do mockup | ✓ |
| F6-4 | `.pill` tracejada 1,6 px `#9DB3A8`, 12,5/700 `#33523F`; `.sec` 16,5/800; "Como funciona" em cartão próprio | Pílula com estas medidas ("Ainda não verificada" e "Identidade confirmada"); os dois títulos a 16,5/800; "Como funciona" em cartão próprio, com raio 16 e a sombra | ✓ |
| F6-5 | `.no` 12,5 `#6B7D74`; valor 13/800; barras `#0B5136` e `#3D8B37` sobre `#DFE5E1`, 20 px, raio 7; `.note` centrada, 12,5 `#6B7D74`; `.sec` 16,5/800 | Todos iguais; as larguras das barras ficam em 92/72/82 % | ✓ |

**Resíduos menores, sem número:**
- O texto do "Como funciona" (tela 18) está a `#3F3F3F` e o do "Onde ganha mais" (tela 9) a `#222222`; o `.txt` do mockup é `#33523F`.
- As linhas `.rule` da 18 estão a 14 px; no mockup, 14,5.

**Fica igual:** o F6-2 (a nota do demo cortada a 390, anterior a este PR) e a observação do demo para a Pista 3.

**Para o Gerente, fora do meu veredito:**
- A Code 6 pôs o peso 800 e o `#0B5136` em regras de `globals.css`, debaixo de `main[data-ferramenta]`, porque as travas da casa não os deixam nas classes.
- A Code 2, nas telas 5 e 12, manteve as travas e declarou-as para decisão.
- As duas frentes tratam a mesma trava de formas diferentes, e convém uma regra só.

**CI quando vi:** a `E2E da prévia` está em FAILURE; `verify` e `lab-critico` ainda em curso.

**Veredito do #4753@`73b541cd9`:** **PRONTO** na conformidade visual: F6-3, F6-4 e F6-5 estão curados. A fusão depende do CI, que não é meu.

#### #4768 na cabeça `847f53ab8`

**Chamada:** comentário 7720490768.

**O que mudou desde `01734a227`:**
- os testes: a borda conferida pela classe, a regex do link e a spec renumerada para t2502;
- a `main` `984af6986`, que só toca em `menu-unico-da-casca.tsx` e `cabecalho-publico.tsx`.

A página da tela 12 não mudou.

**Como foi visto:** numa bancada com as cinco situações e na rota real, a 390 e a 1280. Os valores medidos são os mesmos de `01734a227`: a pílula (CD-6), "← Conta", o h1, o botão e a frase E1492. Sem estouro.

**CI:** `verify`, `lab-critico`, `E2E da prévia` e Vercel passaram.

**Veredito do #4768@`847f53ab8`:** **PRONTO.**
- **Para decisão do Gerente:** as travas da casa na pílula e o CD-9.
- **Ordem de fusão:** o #4777 vai antes ou junto. Nesta cabeça, o link da frase ainda abre "Verificação".

**Segue NÃO PROVADO até haver conta de teste:**
- as telas 9, 12 e 18 com dados reais;
- a caução nas telas 16 e 17 com contrato.

### #4777 na cabeça `5671d4546` (15/12, ronda 21:03)

**Chamada:** comentário 7721863317.

**O que mudou desde `e1e922730`:**
- a t2499 confere a borda pela classe;
- entrou a `main`, que toca no menu da casca e no cabeçalho público.

A página da tela 5 não mudou.

**Como foi visto:**
- Bancada só na worktree de rascunho, nos estados confirmado, falta confirmar e não lido (já apagada).
- Rota real no demo, com a conta demo local. A 390 e a 1280. Sem estouro.

| | Em `e1e922730` | Em `5671d4546` | |
|---|---|---|---|
| Pílula ok | 11,5/600, `#1C6B3A`, fundo `#EEFAF1`, contínua `#9FD3AE`, sem ícone, 91 px | igual | ✓ |
| Pílula falta / neutra | tracejada `#E5C07B` com `#FDF6E3` / tracejada `#7BA7AD` sem fundo | igual | ✓ |
| "confirmada com documento e selfie" a 390 | 1 linha | 1 linha | ✓ |
| "← Voltar" (rota real) / h1 | 13,5/600 `#0A5C63` / 21 `#17323F` | iguais | ✓ |

**O link entre as telas 5 e 12.** Verificado numa pré-visualização **só local**: a árvore do `git merge-tree` de `5671d4546` com `847f53ab8`, posta numa worktree de rascunho sem commit e já desfeita.
- A frase da tela 12, "…ficam em Minha moradia › As minhas verificações.", leva a `/dashboard/verificacoes`, que abre com o h1 **"As minhas verificações"**, a 390 e a 1280 ✓.
- A frase da tela 5 leva a `/dashboard/conta/documentos-e-verificacao`, que abre "Documentos e verificação" ✓.
- **Só com o #4777**, a mesma rota da tela 12 vai parar a `/dashboard/conta/seguranca` ("Segurança e verificações").
- A dependência é nos dois sentidos: cada PR sozinho deixa a frase do outro a levar ao ecrã errado.

**Conflito entre os dois PRs.** `git merge-tree 5671d4546 847f53ab8` dá conflito em dois ficheiros:
- `src/lib/menu-unico/menu-unico.ts`: cada PR acrescenta o seu `import`;
- `src/lib/menu-unico/e1427-botao-do-fim.test.ts`: cada PR acrescenta a sua página à lista.

Nos dois casos, as duas linhas devem ficar. O PR que entrar em segundo tem de trazer a `main` e resolver isto antes de fundir.

**CI:** `verify`, `lab-critico`, `E2E da prévia` e Vercel passaram (4/4).

**Veredito do #4777@`5671d4546`:** **PRONTO.**
- **Para decisão do Gerente:** as travas da casa na pílula e o CD-9.
- **Ordem:** o #4777 e o #4768 entram juntos ou seguidos, resolvendo o conflito acima.

**Segue NÃO PROVADO até haver conta de teste:** o conteúdo real da tela 5.

### #4771 na cabeça `1c7cd7d8b` (15/12, ronda 21:13): a cura do CD-1 ao CD-5

**Chamada:** comentário 7717887582.

**O que mudou desde `090437e388`:**
- o merge da `main` `e2b852cca`;
- a página passa à `CascaConta cabecaDoMenu`, ao `CartaoDoFim`, à `LETRA_DO_FIM`, à `COR_DO_FIM` e ao botão `fim`.

**Como foi visto:**
- Bancada só na worktree de rascunho, com proprietário, faixa de 3 a 5 casas, chave Pix e última taxa de R$ 410 (já apagada).
- Rota real no demo, com a conta demo local (só a cabeça, sem sessão). A 390 e a 1280. Sem estouro.

| CD | Mockup | Em `1c7cd7d8b` | |
|---|---|---|---|
| CD-1 | "← Conta" 13,5 `#0A5C63` à esquerda; h1 21 px à esquerda `#17323F`; sem subtítulo | "← Conta" 13,5/600 `#0A5C63`; h1 21 px à esquerda `#17323F`, numa linha; subtítulo `sr-only`. O mesmo na rota real | ✓ |
| CD-2 | Cartão "O teu plano" com h3 14,5; texto 12,8 `#5D7280`; "10%" em negrito na linha | `CartaoDoFim` "Seu plano" com h3 14,5/600 `#17323F`; um parágrafo a 12,8 `#5D7280`; "10%" a 12,8/600 `#17323F`, na linha; a escada saiu | ✓ |
| CD-3 | Linhas 13,8 `#17323F` + 12,3 `#5D7280`; "Ver ›" e "R$ 410" à direita, a 12,8 | 13,8/600 `#17323F` + 12,3 `#5D7280`; "Ver ›" e "R$ 410" à direita, a 12,8/600; sem pílula | ✓ |
| CD-4 | Nota dos recibos num cartão branco, 12,8 `#5D7280` | `CartaoDoFim` com 12,8 `#5D7280`; o texto diz "Contratos e dinheiro › Recibos e documentos", o nome de hoje no menu | ✓ |
| CD-5 | Botão `#0B5136` cheio, 15/800, raio 12, largura total | `#0B5136`, 15/800, raio 12, largura total (358 px a 390, 904 px a 1280) | ✓ |

**Declarado e fora da contagem:**
- "Taxas e pagamentos" e "Seu plano";
- "Pagamento da taxa", com "o cartão ainda não está disponível", em vez de "Cartão para as taxas · Trocar ›";
- o peso 600 nas linhas e nos valores (a regra da casa, como no TD-2);
- o raio 12 do `CartaoDoFim`, o mesmo das telas 5, 12 e 13.

**Ordem de fusão:**
- A Code 2 diz que a cabeça (`casca-conta.tsx`) é igual, byte a byte, à do #4768. Confirmei que esse ficheiro não entra em conflito.
- Mesmo assim, `git merge-tree 1c7cd7d8b 847f53ab8` dá **11 ficheiros em conflito** com o #4768: `secoes.ts`, `menu-unico.ts`, `nav-mobile.ts`, testes do menu, `cobertura.json` e fixtures e specs e2e. Com o #4777 há 2.
- O #4771 está 3 commits atrás da `main`.
- Quem fundir em segundo tem de trazer a `main` e resolver.

**CI:** `verify` e `lab-critico` passaram. A `E2E da prévia` foi cancelada, e a Vercel passou.

**Veredito do #4771@`1c7cd7d8b`:** **PRONTO.** O CD-1 ao CD-5 estão curados.

**Segue NÃO PROVADO até haver conta de teste:** o conteúdo real da tela 10.

## #4780 (tela 13, Dados fiscais) na cabeça `1de43b505` — Code 2, chamada 7718662880

**Como foi visto:**
- Bancada só na worktree de rascunho, com pessoa física e CPF de exemplo (já apagada).
- Rota real `/dashboard/conta/dados-fiscais` no demo, só a cabeça (sem sessão). A 390 e a 1280. Sem estouro (`scrollWidth` 390 e 1280).
- Desde `286ead807e`, a página mudou numa linha só: `cabecaDoMenu` na `CascaConta`.

| CD | Mockup | Em `1de43b505` | |
|---|---|---|---|
| CD-1 | "← Conta" 13,5 `#0A5C63` à esquerda; h1 21 px à esquerda `#17323F`; sem subtítulo | "← Conta" 13,5/600 `#0A5C63` em x16; h1 "Dados fiscais" 21 px/600 `#17323F`, à esquerda; subtítulo `sr-only`; sem rodapé. O mesmo na rota real | ✓ curado |
| — | Cartão branco com linhas 13,8 `#17323F` + 12,3 `#5D7280`; valor à direita a 12,8 | `CartaoDoFim` branco, raio 12; linhas 13,8/600 `#17323F` + 12,3 `#5D7280`; "Pessoa física" e "***.456.789-**" à direita, a 12,8/600 | ✓ |
| — | Cartão "O recibo de aluguel", texto 12,8 `#5D7280` | `CartaoDoFim` com o mesmo título e texto 12,8 `#5D7280` | ✓ |
| — | Botão `#0B5136` cheio, 15/800, raio 12, largura total | "Editar em Meus dados" `#0B5136`, 15/800, raio 12, largura total (358 px a 390, 904 px a 1280) | ✓ |
| CD-7 | CPF "•••.•••.•••-40" (mostra o fim) | "***.456.789-**" (mostra o meio). Sem mudança | para decisão |

**Declarado e fora da contagem:**
- "Endereço no recibo / o do imóvel alugado, em cada recibo", sem valor e sem "Editar ›";
- o texto do recibo (a Viva não emite a nota fiscal da locação);
- "Editar em Meus dados" em vez de "Guardar";
- "você" em vez do "tu" do mockup;
- o peso 600 e o raio 12 do `CartaoDoFim` (a regra da casa, como nas telas 5, 10 e 12).

**Ordem de fusão:** está em dia com a `main` (0 commits atrás). `git merge-tree` dá conflitos em:
- 10 ficheiros com o #4768@`847f53ab8`;
- 2 com o #4777@`5671d4546` (`menu-unico.ts` e `e1427-botao-do-fim.test.ts`);
- 8 com o #4771@`1c7cd7d8b`.

Quem fundir depois tem de trazer a `main` e resolver.

**CI:** `verify` e `lab-critico` passaram. A `E2E da prévia` foi cancelada, e a Vercel passou.

**Veredito do #4780@`1de43b505`:** **PRONTO.** O CD-1 está curado. O CD-7 (máscara do CPF) segue para decisão e não bloqueia.

**Segue NÃO PROVADO até haver conta de teste:** o conteúdo real da tela 13 (CNPJ e razão social, perfil sem dados).

## Ronda do Gerente das 21:43 — três vereditos

### #4768 (tela 12) na cabeça `847f53ab8`: PRONTO confirmado (comentário 7722714727)

- A cabeça é a mesma do PRONTO 7720626874.
- O CI está agora 4/4 verde, com a `E2E da prévia` incluída. `mergeable_state` clean.
- A `main` andou 11 commits (fatias E1372 do parceiro e `form-acao.tsx` da vistoria). Nada toca na tela 12, e não há conflitos.
- Com o #4777@`5671d4546` há 2 conflitos triviais. A ordem mantém-se: o #4777 funde antes ou junto.

### #4685 (F0) na cabeça `ca7f10826`: PRONTO (comentário 7722758271)

| Resíduo | Mockup | Em `ca7f10826` (390 e 1280) | |
|---|---|---|---|
| `.txt` do "Onde ganha mais" (tela 9) | 14 px `#33523F` | 14/400 `rgb(51, 82, 63)` | ✓ |
| `.txt` do "Como funciona" (tela 18) | 14 px `#33523F` | 14/400 `rgb(51, 82, 63)`, nos dois estados | ✓ |
| `.rule` das linhas do estado (tela 18) | 14,5 px | `dt` e `dd` a 14,5 px | ✓ |

Sem estouro.

**A `E2E da prévia` em FAILURE é anterior a esta cabeça:**
- falha um só teste, o B3 de `t2-persistencia-modo.spec.ts`: `/home` com `networkidle` passa dos 45 s;
- o mesmo teste falha na base da `main` `cabd854a6`, onde a pilha F assenta, e no F6@`73b541cd9`;
- a pilha F não toca no `/home` e está 477 commits atrás da `main`, onde a mesma E2E passa.

Fica como estava o F6-2.

### #4783 (tela 11) na cabeça `db6f0027ea`: DEFEITO (comentário 7722794715)

| CD | Mockup | Em `db6f0027ea` | |
|---|---|---|---|
| CD-1 | "← Conta" 13,5 `#0A5C63`; h1 21 px à esquerda `#17323F` | Igual, nas duas larguras | ✓ curado |
| CD-8a | Um só cartão de linhas, sem título | Um só cartão com 7 linhas, sem "Canais"; 13,8/600 `#17323F` + 12,3 `#5D7280` | ✓ curado |
| CD-8b | A nota do silêncio num `.card` branco, 12,8 `#5D7280` | 12,8 `#5D7280`, mas solta, sem cartão | **defeito** |
| — | Guardar `#0B5136` 15/800 r12, largura total | Igual | ✓ |

**Para decisão do Gerente:**
- a linha do e-mail (E1161);
- 7 linhas e não 5;
- o Som e os Avisos depois do Guardar;
- a frase "Decisões que dependem de você…";
- o interruptor `#1C6B3A` contra `#0B5136`, a mesma trava da pílula.

**CI e fusão:**
- CI 4/4 verde.
- 20 commits atrás da `main`, sem conflitos com ela.
- 1 conflito (`e1427-botao-do-fim.test.ts`) com o #4768, o #4777, o #4771 e o #4780.

**O que faltou da minha parte:** a cabeça `db6f0027ea` estava publicada desde a chamada 7718173092 (00:02 UTC) e só a reconferi nesta ronda. A ronda das 17:13 listava a cabeça antiga, e não voltei a ver o PR.

**Segue NÃO PROVADO até haver conta de teste:** o conteúdo real das telas 9, 11, 12 e 18.

## #4783 (tela 11) na cabeça `82620a6e1`: PRONTO (ronda 22:23, comentário 7723601821)

| CD | Mockup | Em `82620a6e1` (390 e 1280) | |
|---|---|---|---|
| CD-1 | "← Conta" 13,5 `#0A5C63`; h1 21 px à esquerda `#17323F` | Igual | ✓ |
| CD-8a | Um só cartão de linhas, sem título | Igual (7 linhas, em decisão) | ✓ |
| CD-8b | A nota do silêncio num `.card` branco, 12,8 `#5D7280` | Cartão branco, borda 1, r12, padding 12×16; 12,8 `#5D7280`; 16 px entre as linhas e o Guardar | ✓ curado |

Sem estouro, CI 4/4 verde.

**Fusão:** o PR está `dirty`. A `main` andou 14 commits e já traz o #4777; há 1 conflito em `e1427-botao-do-fim.test.ts`. O mesmo ficheiro dá conflito com o #4768, o #4771 e o #4780.

**Para decisão, sem mudança:** a dica do e-mail, as 7 linhas, o Som e os Avisos depois do Guardar, a frase "Decisões…" e o interruptor `#1C6B3A` (MU-7).

**Segue NÃO PROVADO até haver conta de teste:** a tela 11 com preferências reais.

## #4768 (tela 12) na cabeça `e6561b285`: PRONTO (ronda 22:53, comentário 7724189139)

**O que mudou:**
- entrou a `main` `a1a3c326b`, já com o #4777, e a spec t2502 foi ajustada;
- os ficheiros da tela 12 têm diff zero desde `847f53ab8`: a página, a `lib`, os dados, a `casca-conta.tsx`, `estado.ts` e `globals.css`.

**Visto na rota real no demo, a 390 e a 1280:**
- "← Conta" 13,5 `#0A5C63`; h1 21 px `#17323F` à esquerda;
- sem estouro.

**O link 5↔12 está provado na própria cabeça:** `DESTINOS_DO_MAPA.verificacoes` aponta para `/dashboard/verificacoes`, que abre com "As minhas verificações".

**CI e estado:** CI 4/4 verde; o PR está fora de rascunho e `clean`.

**Segue NÃO PROVADO até haver conta de teste:** a tela 12 com dados reais.

## #4783 (tela 11) na cabeça `0896ec8e1`: PRONTO final (ronda 00:54, comentário 7726623922)

- Só entraram as fusões da `main` `f8300618c`, com o #4777 e o #4768. Os ficheiros da tela 11 têm diff zero desde `82620a6e1`.
- Vista de novo a 390 e a 1280: as medidas do CD-1, do CD-8a e do CD-8b são iguais às de `82620a6e1`. Sem estouro.
- CI 4/4 verde; 0 atrás da `main`, sem conflitos, `clean`.
- **Para decisão, sem mudança:** a dica do e-mail, as 7 linhas, o Som e os Avisos depois do Guardar, a frase "Decisões…" e o interruptor `#1C6B3A`.
- **Segue NÃO PROVADO até haver conta de teste:** a tela 11 com preferências reais.

## #4780 (tela 13) na cabeça `ec80a9658`: PRONTO (comentário 7727689333)

- Entrou a `main` `6e515c8fb`, e a spec t2500 passou a t2503. A página da tela 13, a `casca-conta.tsx`, `components/ui` e `globals.css` têm diff zero desde `1de43b505`.
- Vista de novo a 390 e a 1280, em bancada e na rota real: as medidas são iguais às de `1de43b505`. Sem estouro.
- O menu da Conta tem "Documentos e verificação" e "Dados fiscais", cada um com a sua rota. As telas 5, 11 e 12 continuam de pé nesta cabeça.
- CI 4/4 verde; 0 atrás da `main`, sem conflitos, `clean`.
- **Para decisão:** o CD-7 (máscara do CPF).
- **Segue NÃO PROVADO até haver conta de teste:** o conteúdo real da tela 13.

## #4771 (tela 10): veredito completo na cabeça `1c7cd7d8b` (comentário 7728125638)

- **Forma:** PRONTO, sem mudança (CD-1 ao CD-5 curados; comentário 7722172656). Não há cabeça nova.
- **CI:** `verify`, `lab-critico` e Vercel passaram. A `E2E da prévia` foi cancelada aos 58 s pelo grupo de concorrência (`e2e-previa-contas-de-teste`) e nunca correu.
- **Fusão:** o PR está `dirty`, 93 commits atrás da `main`, que já tem as telas 5, 11 e 12. Há 11 conflitos: `secoes.ts`, `menu-unico.ts`, `nav-mobile.ts`, três testes e1427, `cobertura.json`, duas fixtures e as specs t2471 e t2473.
- **Itens para a cura:**
  - FZ-1: trazer a `main` e manter todas as telas no menu da Conta;
  - FZ-2: tirar a tela 10 de `LACUNAS_DO_MAPA`;
  - FZ-3: a E2E verde na cabeça nova.
- Não fundível nesta cabeça. A forma vai ser vista de novo depois da junção.
- **Segue NÃO PROVADO até haver conta de teste:** o conteúdo real da tela 10.

## #4771 (tela 10) na cabeça `f73188e23`: PRONTO (comentário 7729065941)

- A tela 10 tem diff zero desde `1c7cd7d8b`. As medidas na bancada e na rota real, a 390 e a 1280, são iguais às do PRONTO 7722172656. Sem estouro.
- **FZ-1:** o menu da Conta mostra "Taxas e pagamentos", "Notificações", "Documentos e verificação", "Dados" (→ `dados-fiscais`, que abre "Meus dados" até o #4780) e "Configurações". As telas 5, 11 e 12 e `/dashboard/conta/pagamentos` estão de pé, sem estouro.
- **FZ-2:** `LACUNAS_DO_MAPA` tem só a tela 13.
- **FZ-3:** a E2E correu e passou. CI 4/4 verde.
- **Fusão:** `clean`, 2 atrás da `main` `a40a0055f`, sem conflitos com ela. Com o #4780@`ec80a9658` há 4 conflitos (`menu-unico.ts`, dois testes e1427 e a spec t2473). Quem fundir em segundo esvazia `LACUNAS_DO_MAPA` e põe "Dados fiscais".
- **Segue NÃO PROVADO até haver conta de teste:** o conteúdo real da tela 10.

## #4780 (tela 13) na cabeça `8596b565f`, depois do CD-7: PRONTO (comentário 7733906833)

- **CD-7 fechado por decisão do coordenador (15/12 05:18):** a máscara `***.456.789-**` (`mascararCpf`) fica, sem "revelar a pedido". A diferença com o mockup deixa de contar.
- A tela 13 tem diff zero desde `ec80a9658`. As medidas na bancada e na rota real, a 390 e a 1280, são iguais. Sem estouro.
- A junção com a tela 10 (`main` `8d06c4c12`): o menu da Conta mostra "Taxas e pagamentos", "Notificações", "Documentos e verificação", "Dados fiscais" (→ "Dados fiscais") e "Configurações". `LACUNAS_DO_MAPA` está vazia. As telas 10, 12, 5 e 11 estão de pé.
- CI 4/4 verde; 0 atrás da `main`, sem conflitos.
- O SHA da ordem (`8596b565f8cb…`) não existe; a cabeça real é `8596b565fef42f…`.
- **Classe C, fora desta fusão:** o texto de apoio "Tipo" para o morador.
- **Segue NÃO PROVADO até haver conta de teste:** o conteúdo real da tela 13.

## Varredura fina da sequência do menu (telas 5, 10, 11, 12, 13 e a casca) na `main` `c4971123c`

**Como foi visto:**
- a 390 e a 1280, contra `menu-destinos-celular.html` (telas 5, 10 a 13) e `menus-laterais-celular.html`/`-desktop.html` (casca e painel);
- as telas na rota real no demo, com a conta demo local `captura-admin`, mais bancadas só na worktree de rascunho, com os construtores reais e dados de exemplo (já apagadas);
- sem estouro em nenhuma das 10 vistas (`scrollWidth` 390 e 1280);
- a pílula laranja "N 1 Insight" em baixo, à esquerda, é o indicador de desenvolvimento do Next.js. Não existe no produto e não conta.

**O conteúdo das cinco telas** está como nos vereditos PRONTO de cada PR, sem regressão depois das fusões:
- tela 5: 7726623922 e anteriores;
- tela 10: 7729065941;
- tela 11: 7726623922;
- tela 12: 7724189139;
- tela 13: 7733906833.

Cabeçalho, título, cartões, linhas, pílulas e botão medem o mesmo.

**Diferenças nomeadas (números locais SEQ; o Gerente numera):**

| # | Onde | Mockup | Real na `main` | Natureza |
|---|---|---|---|---|
| SEQ-1 | Barra do topo, 390 (as 5 telas) | Logótipo à esquerda (marca 27 px `#0B5136` + "Viva Nomads" 16,5/800 `#17323F`), sem título | Sem logótipo; sino à esquerda e o título da página ao centro (16/600 `#222`) | MU-4, aberto desde o #4744 |
| SEQ-2 | Sino, 390 e 1280 | Círculo de 34 px, borda 1,5 `#D8E2DE`, fundo branco, contador `#C2410C` | Botão de 44 px sem borda nem fundo, traço `#222` | MU-4/MU-5. O contador fica NÃO PROVADO (o demo não tem avisos por ler) |
| SEQ-3 | Avatar, 390 e 1280 | 34 px, `#0E7C86`, iniciais brancas 12,5/800 | 32 px, fundo `#DCE9E0`, texto `#123B26`. O código diz "verde-claro do mockup", mas o mockup é azul-petróleo com letra branca | Cor e tamanho. A foto e as iniciais ficam NÃO PROVADAS: sem sessão sai a silhueta |
| SEQ-4 | Botão do menu, 390 e 1280 | Quadrado de 38 px, raio 10, `#0B5136`, ícone branco | "☰" simples, traço `#222`, sem fundo | MU-4/MU-5 |
| SEQ-5 | Barra do topo, 1280 | O mockup do computador: logótipo e ligações a 13 px `#5D7280`; "a barra do topo fica como está" | Logótipo oficial (marca em gradiente + "VivaNomads") ✓. Ligações "Início · Buscar · Pedidos · Mensagens · Estadia" a 14 px `#222`; mais o campo "Buscar por cidade ou bairro" (320 px), o sino, o avatar e o "☰" | MU-5. As ligações seguem a barra do celular da v3.1. Cor e tamanho diferem |
| **SEQ-6** | **Barra lateral "CONTA", 1280 (telas 10, 12 e 13)** | Não existe no mockup | Lista os nomes antigos (Perfil, Como você usa a Viva, Avaliações, Dados, Privacidade, Segurança e verificações, Notificações, Pagamentos). Não tem as telas novas. **Marca activo o item errado, que leva a outra página:** em "Taxas e pagamentos" fica activo "Pagamentos" (→ `/dashboard/conta/pagamentos`); em "Documentos e verificação", "Segurança e verificações" (→ `/conta/seguranca`); em "Dados fiscais", "Dados" (→ `/conta/dados`). Na tela 11 o activo está certo | **Defeito de conformidade e de navegação.** O painel do menu já usa os nomes e as rotas novas; a lateral não |
| SEQ-7 | Painel do menu | 308 px (celular) / 330 px (computador), com sombra `-8px 0 24px` | 325 px / 384 px, sem sombra (`box-shadow` vazio) | Medida e sombra |
| SEQ-8 | Itens do painel | Itens 16,5/600 `#17323F`; subitens 15,5/500 `#17323F`; setas `#5D7280`; ícones cheios a tinta | Itens 16/600 `#222`; subitens 16/500 `#222`; setas `#3F3F3F`; ícones de traço `#222` | Cor (família do MU-9) e MU-1 (ícones), aberto |
| SEQ-9 | "×" de fechar | `#0A5C63` | `#1C6B3A` | Cor |
| SEQ-10 | Cartão do perfil no painel | Fundo `#F2F5F4`, borda `#DCE5E2`, raio 14; avatar de 52 px `#0E7C86`; nome 16,5/800 `#0A5C63` + "Ver perfil" | Fundo `#F2F2F2`, borda `#DDD`, raio 12; avatar de 48 px verde-claro; só "Ver perfil" | Cor e raio. O nome fica NÃO PROVADO (sem sessão) |
| SEQ-11 | Barra de baixo, 390 | Rótulos 10,5 px `#5D7280`; o activo a `#0B5136`/800 | Os 5 itens do mockup (Início · Buscar · Pedidos · Mensagens · Estadia) ✓; rótulos 12 px `#3F3F3F`; nas telas da Conta nenhum fica activo (o mockup marca Início) | Cor e tamanho; menor |

**Conforme:**
- o grupo Conta do painel, a 390 e a 1280: "Taxas e pagamentos ↗", "Notificações ↗", "Documentos e verificação", "Dados fiscais" e "Configurações", cada um com a rota própria;
- o "← Conta" e o "← Voltar" (13,5 `#0A5C63`);
- os h1 a 21 px `#17323F`;
- a barra de baixo com os 5 itens do mockup;
- o logótipo oficial a 1280.

**Por decisão, ou declarado e fora da contagem:**
- a estrutura dos grupos do menu (v3.1 do coordenador) e a versão 0.1.0 (MU-3);
- "você" em vez de "tu";
- "Taxas e pagamentos" em vez de "Assinaturas e pagamentos";
- o CD-7 (decidido);
- **à espera de decisão:** a posição da pílula (CD-9, telas 5 e 12), as regras da casa na pílula e no interruptor (MU-7), e a lista de decisões da tela 11.

**Veredito da sequência: NÃO CONFORME.**
- **Conteúdo:** as cinco telas estão PRONTO.
- **Bloqueia:**
  - o **SEQ-6**, a barra lateral da Conta a 1280 com os nomes antigos e o activo errado. É defeito novo e é o único que nasce das telas desta sequência;
  - os **SEQ-1 a SEQ-5 e SEQ-7 a SEQ-11**: a casca (barra do topo, painel e barra de baixo) continua diferente do mockup. São os MU-1, MU-4 e MU-5, abertos desde o #4744 e nunca entregues a uma pista, mais as cores do painel.
- **Se a casca ficar fora do âmbito por decisão do Gerente, só o SEQ-6 impede o PRONTO da sequência.**

**Segue NÃO PROVADO até haver conta de teste:**
- o conteúdo real das telas 5, 10, 11, 12 e 13;
- a foto, as iniciais e o nome no avatar e no cartão do perfil;
- o contador do sino.

## #4806 (Code 7, cura da casca) em `304badc17`, válido para `32f814933`: DEFEITO (comentário 7737743614)

**Travas vistas no ecrã (390, 1024 e 1280):**
- sem barra lateral nas 14 telas da casca ✓;
- título = rótulo de `secoes.ts` = folha do menu ✓;
- o item actual marcado (`aria-current`, 600 `#1C6B3A`, grupo aberto) nas telas 10 a 13, na 5, em Configurações e no Início ✓;
- os apelidos `plano`, `excluir`, `conta/notificacoes`, `perfil-publico` e `/dashboard/conta` abrem a tela certa ✓;
- `/dashboard/avaliacoes` fica NÃO PROVADO (pede sessão).

**Mutantes meus contra `conta-sem-lateral.test.ts`:** MB a MF mortos. **O MA sobrevive**: uma lateral escrita de novo, sem `testid` nem `aria-label`, passa no unitário e na t2520.

**Itens:**
- **CC-1:** os SEQ-1 a SEQ-5 e SEQ-7 a SEQ-11 não foram tocados. Medidos, estão iguais à `main` `c4971123c`. Só o SEQ-6 está curado. A fidelidade de 0,5% falha na casca.
- **CC-2:** a trava da lateral é por nome. Pede-se uma trava geométrica e de código.

**Para decisão do Gerente:**
- CC-3: o cartão do Perfil marcado sem marca à vista;
- a cor da marca, `#1C6B3A` contra `#0B5136` (MU-7);
- as portas no computador que ficam sem acesso: "Como você usa a Viva", Avaliações e Pagamentos.

**CI:** o `lab-critico` de `304badc17` falhou (t280:97 e t402:136, mais um flaky na t2157). `32f814933` muda essas asserções; fica com a Pista 3.

## #4806 remordida do CC-2 em `e4c99b3ef`: DEFEITO (comentário 7738732543)

- A cabeça só acrescenta testes. O unitário dá 10/10. A regra geométrica da t2520, copiada para o navegador a 1280, passa sem mutante.
- **Mutantes:**
  - mortos: o MA, o MA2 e o MA3 pelo unitário, o MA4 (no `layout.tsx`) pelo unitário, e o MA7 (coluna à direita) pelos dois;
  - **o MA6 sobrevive**: uma lista de secções em `dashboard-shell.tsx`, desenhada à esquerda (x=32), passa no unitário e na regra geométrica, que só olha dentro de `[data-conta-casca]`;
  - o MA5 sobrevive, menor: um componente importado pela casca, com as ligações por baixo do título.
- **CC-2b (bloqueia):** a regra sobre a página inteira, sem o `header` nem o painel do menu, mais uma trava de código na `dashboard-shell` e no `layout.tsx`.
- **CC-2c (menor):** a trava de código não segue os imports.
- O CC-1 segue com o coordenador.

## #4805 (Conta de quem não tem casa) em `7b725594a`: PRONTO (comentário 7739108553)

- **Fusão:** a `main` está 6 commits à frente, sem conflito; com o #4806 (`e4c99b3ef`) também não há conflito. Na árvore main + #4806 + #4805, os 7 ficheiros de teste do PR dão 47/47 e o `tsc` sai sem erros.
- **Telas 5 e 11**, com e sem casa, a 390 e a 1280, em bancada com os construtores reais:
  - só o texto muda: o rodapé da tela 5 e as linhas Sugestões e Avisos por e-mail da tela 11;
  - a forma fica como no PRONTO da varredura SEQ;
  - sem estouro e sem texto cortado.
- **Item 4:** o link da tela 12 aparece inteiro, em 3 linhas a 390 e 1 linha a 1280, dentro do cartão.
- **Mutantes:**
  - 4 apanhados: `textoParaAConta`, `notaDocumentos`, `dono={dono}` na página da tela 11 e `notaDocumentos(true)` na da tela 5;
  - `minhasVerificacoes()` com `dono: true` à mão passa no unitário e só é apanhado pelo t2504 item 2. O t2504 correu no `lab-critico` desta cabeça (5/5 ✓), não na E2E da prévia.
- **NÃO PROVADO:** o item 1 pede a leitura do banco de QA, que fica com o Gerente; o conteúdo real com sessão verdadeira.
- **Para decisão:** o item 6 e o E1493.

## #4806 remordida do CC-2b em `6676cb96d`: DEFEITO (comentário 7740019278)

- **CC-2b, curado.**
  - Mortos: o MA6 pelo unitário e pela regra geométrica; o MA8 (componente importado pela `dashboard-shell`) e o MA9 (`href` montado na `dashboard-shell`) pela t2520; o MA5 pelo unitário do CC-2c.
  - A t2520 correu no `lab-critico` desta cabeça: 11 ✓, `139 passed`.
- **CC-2d (menor):** a regra tira todo o `header`; o MA10 (o MA9 dentro de um `<header>` à esquerda) passa nas duas camadas.
- **CC-2c, resto (menor):** `href` montados num componente da casca, por baixo do título (MA12), passam.
- **CC-4 (bloqueia):** a 390, o título da faixa (`nav-mobile.ts`, à mão) não lê o `secoes.ts`:
  - Segurança: "Senha e segurança";
  - Ajuda: "Ajuda e contato";
  - Dados, Privacidade, Pagamentos e Como você usa a Viva: "Conta";
  - Configurações: "Viva Nomads".
- **CC-4b, para decisão:** h1 "Meus dados" (mockup perfil-04) contra "Dados" (`secoes.ts`).
- **Autocrítica:** em `304badc17` não medi a faixa a 390.
- O CC-1 segue com o coordenador.

## #4809 (nomes da faixa do celular) em `501f7aa2d`: PRONTO (comentário 7740524840)

- **Fusão e testes:**
  - sem conflito com a `main` nem com o #4806 `6676cb96d`;
  - na árvore conjunta, 63/63 e o `tsc` sem erros;
  - aí a faixa lê `itemDaSecao(...).rotulo`.
- **Ecrã:** nas telas 5, 10, 12 e 13, a faixa e o h1 dizem o mesmo nome, a 390 e a 1280. O texto e a forma ficam iguais à `main`, sem estouro.
- **Mutantes:** N1 a N4, N6 e N7 mortos pelo ND-1/ND-2; o N5 é controle (uma regra que nunca é lida).
- **Fora do âmbito:** Segurança e Ajuda seguem no CC-4 do #4806.
- **Nota:** o mesmo `TITULOS_APP` vai ser mexido pela cura do CC-4; quem fundir em segundo junta à mão.

## #4806 remordida do CC-4 em `89d21fc37`: DEFEITO de fusão, CC-4 curado (comentário 7742103743)

- O SHA do relato (`89d21fc3f3d8…`) e o comentário 7740955169 não existem; a cabeça real é `89d21fc377b0…` (chamada 7741721846).
- **CC-4 curado.**
  - A 390, a faixa, o h1 e a folha do menu dizem o mesmo nome em Segurança, Ajuda, Privacidade, Pagamentos, Como você usa a Viva, Configurações e nas telas já certas. Meus dados fica com "Conta" (CC-4b pendente).
  - Mutantes K1 a K4, K7 e K8 mortos pelo unitário; K6 (h1 à mão) morto só pela t2520 nova (✓ no `lab-critico`).
- **FZ-1 (bloqueia):** há conflito com a `main` (#4809) em `nav-mobile.ts`.
  - Lado do PR: o ND-2 do #4809 falha (67/68).
  - Ficar com as linhas: 68/68, mas com linhas mortas.
  - Pedido: lado do PR, com o ND-2 alterado.
- **CI:** a E2E da prévia foi cancelada.
- **CC-4c (para decisão):** as subtelas de Privacidade dizem, na faixa, "Privacidade" (`excluir`) e "Conta" (`apagar`), e nenhuma diz o seu h1.
- **Autocrítica:** não medi as subtelas na ronda anterior.

## #4811 (E1496, ícones de estado da Conta) em `38586e538`: DEFEITO, IC-1 (comentário 7742440775)

- **Ecrã:** a 390 e a 1280, em bancada com os construtores reais:
  - feito `lucide-circle-check` e pendente `lucide-circle`, 16×16, na mesma coluna;
  - sem glifo e sem estouro.
  - Os mockups perfil-03 e perfil-04 não desenham estes cartões.
- **Mutantes:** U1, U2 e U4 mortos; U3 (o pendente com a cor do feito) e U5 (o ícone desalinhado na vertical) passam no unitário e na t2505.
- **Itens:**
  - IC-1 (bloqueia): a cor do estado não está travada;
  - IC-2 (menor): a posição vertical do ícone não está travada;
  - IC-3 (para decisão): o círculo vazio dos papéis pesa mais à vista do que o certo e parece uma caixa de seleção.

## #4813 (E1487, seletor de modo, variante A) em `4fa568511`: DEFEITO, SM-3 (comentário 7742579760)

- **O bloco `.modo` igual ao mockup A** (pílula 46, polegar 36 `#0b5136` com sombra, rótulo, dica), com duas diferenças:
  - SM-1: o peso é 600 e não 800, pela trava da casa; para decisão;
  - SM-2: o fundo `#fbfdfc` não entra.
- **SM-3 (bloqueia):** "Anunciar meu imóvel" fica a 2,3 px do polegar a 390 e entra 4 px por baixo dele a 360. O MA-4 (o convite a 13,5 px) passa.
- **SM-4 (para decisão):** "Anunciar meu imóvel" e "Anuncie o seu imóvel" aparecem juntos no painel.
- **Fusão:** conflito com o #4806 em `menu-unico-da-casca.tsx` e `pecas.tsx`.
- **CI:** o `lab-critico` e a E2E da prévia ainda estavam a correr.
- **NÃO PROVADO:** as specs de laboratório pedidas.

## Ronda encadeada: #4806 FZ-1, #4813 e #4811

### #4806 em `11afacba6`: PRONTO para o FZ-1 (comentário 7744555959)
- **Fusão:** sem conflito com a `main` `e5498c4d3`; 68/68 e o `tsc` sem erros na árvore conjunta.
- **Mutantes:** R1 a R5 mortos (a resolução B, os nomes à mão, a faixa sem o `secoes.ts`, a tela 5 à mão, Ajuda pendente).
- **Ecrã:** a faixa, o h1 e a folha do menu coincidem, salvo o CC-4b, o CC-4c e Avaliações.
- **Pendentes para fundir:** o CC-1, o CC-4b e o CC-4c; a E2E da prévia foi cancelada; há conflito com o #4813.

### #4813 em `6e43b442b`: DEFEITO, LC-1 e LC-2 (comentário 7744614019)
- **SM-3 curado:** o convite fica em duas linhas, com folga de 26 px a 360 e de 33 px a 390.
- **SM-5 (menor):** a 360, a dica deixa "morar." sozinha numa linha.
- **`lab-critico` vermelho:**
  - LC-1: a t2512 falha nos 6 casos com o bloco "290×118" esperado e "290×117" recebido;
  - LC-2: na t2356 a 390, o grupo do avaliador aparece fora do modo do avaliador em `/dashboard`.
- Os unitários dão 38/38.

### #4811 em `f0ab13ec7`: PRONTO de conformidade (comentário 7744637509)
- **IC-1 e IC-2 curados:** os U3, U3b, U3c, U5, U5b, U5c e U8 morrem no unitário; a t2505 mede a cor e a posição vertical (✓ no `lab-critico`).
- **E2E da prévia ❌** em t40 e t8 (rascunho e Início do dono), fora do diff; o mesmo código passou em `38586e538`. Precisa de nova corrida antes da fusão.

### #4815 em `ae09f32a4`: DEFEITO (comentário 7745214443)
- E1498 (números de confiança) e E1499 (selos explicados). Medi o espelho em Conta › Perfil, numa bancada local, a 390 e a 1280.
- **Conforme:** os números, a frase de detalhe dos meses, as frases dos selos à letra, os alvos de toque de 44 px com sublinhado pontilhado e `aria-expanded`, e o arranque a frio sem nenhum número. Não há estouro horizontal.
- **EX-1 (bloqueia):** na linha dos selos, o selo sem frase fica 12 px acima dos selos com toque (390: 490 contra 502; 1280: 414 contra 426). Causa: `min-h-11 items-center` no botão. Não há trava.
- **EX-2 (menor):** a frase aberta herda o `text-right` do `dd` e fica desalinhada do botão.
- **EX-3 (menor):** a nota aparece como "4,9 · 5" no espelho e como "4,9 (5 avaliações)" no resumo.
- **EX-4 (decidir):** uma estadia de menos de 30 dias mostra "0 meses morados pela Viva". O #4813 esconde os meses abaixo de 1.
- **D-1 (decisão nomeada; bloqueia a fusão deste PR e do #4813):** "estadia concluída" é só `concluido` no #4815. No #4813 é `concluido`, `encerrado_sem_renovacao` e `encerrado_em_acerto`. Os dois divergem também sobre o "0 estadias" no cartão público. Há conflito em 3 ficheiros.
- **Mutantes:** X1, X2 e X3 morrem. Os unitários dão 22/22.
- **E2E da prévia ❌:** as mesmas 4 falhas t40 e t8 do #4811, fora do diff.
- **NÃO PROVADO:** o mockup (indisponível), a candidatura, o anúncio e a página pública com dados reais.

### #4813 em `e44bc05b7`: PRONTO de conformidade (comentário 7746111951)
- **LC-1 curado:** a t2512 dá 8 passed localmente.
  - Os mutantes de geometria M1 a M4 (tamanho, linha, enchimento e margem do rótulo) morrem nos 6 casos, mesmo com a mesma letra nos dois lados.
  - O M5 (espaçamento entre letras) sobrevive. As letras ficam fora da conta por desenho, e isto já era assim antes da cura.
- **LC-2 curado:** a asserção liga o grupo do avaliador ao seletor nos dois sentidos. A t2356 passa no `lab-critico` (1280 e 390). Localmente NÃO PROVADO, porque precisa da conta de parceiro.
- **Antes de fundir:** as decisões SM-1, SM-2, SM-4 e SM-5, a D-1 com o #4815, a E2E da prévia (cancelada) e a junção com o #4806.

### #4814 em `8ff8cde140`: DEFEITO (comentário 7746184668)
- Os textos fechados do coordenador estão conformes a 390 e a 1280: títulos, estados, botões sem artigo, coluna do estado alinhada, botão secundário de 52 e 56 px. A trava dá 10/10.
- **PP-A (bloqueia):** `estadoIdentidade(...).catch(() => null)` passa a identidade a "fora". Uma leitura falhada encolhe o total em silêncio, contra o achado 61 que a própria descrição declara.
- **PP-B (junção guardada):** o "Feito" usa `Check` em vez do `CheckCircle2` do E1496. A trava do #4811 falha contra esta cabeça, por isso quem fundir em segundo tem de manter o E1496.
- **PP-C (menor):** a descrição ainda tem os textos velhos.
- **PP-D (decisão):** com três papéis, os passos comuns e o mesmo botão repetem-se três vezes.
- **NÃO PROVADO:** o mockup e os dados reais.

### #4815 em `1967ae54a`: DEFEITO EX-1b (comentário 7746555807)
- **EX-1 curado com as frases fechadas:** a 390, 534 e 534; a 1280, 450, 450 e 450.
  - Os unitários dão 23/23.
  - Os mutantes Y1 (sem a caixa) e Y2 (`items-start`) morrem.
  - A t2506 mede o top do texto.
- **EX-1b (bloqueia):** a 1280, com a frase do telefone aberta, o "E-mail confirmado" desce para 468, contra 450 dos outros.
  - Causa: o `dd` flex estica o selo simples, que centra o texto.
  - A cura `self-start` está provada localmente (450, 450, 450).
  - Falta a trava no estado aberto.
- **Seguem:** EX-2 e EX-3 (menores), e D-1 e EX-4 para decisão. A E2E da prévia ficou cancelada (t40 e t8 são da `main`, para a Pista 3).

### #4815 em `d292c642e`: PRONTO de conformidade (comentário 7748073448)
- **EX-1b curado:** a 1280, com a frase do telefone aberta, o espelho fica em 450, 450 e 450; a 390, nenhum vizinho salta.
- **Mutantes:** Z1 a Z4 (o `self-start` no selo simples, no invólucro, no `li` da candidatura e a caixa da reputação e dos sinais) morrem.
- **Testes:** os unitários dão 24/24; no `lab-critico`, 161 passed, com a t2506 a 10 ✓.
- **Seguem abertos:** D-1 e EX-4 para decisão, e EX-2 e EX-3 menores. A E2E da prévia dá ❌ em t40 e t8, que são da `main`.

### #4814 em `f06c3a27a`: PRONTO de conformidade (comentário 7748122199)
- **PP-A curado:** a identidade lança quando a leitura falha. Os mutantes W1 e W3 morrem.
  - PP-E (menor): o W2 (`.then(ok, () => null)`) sobrevive, porque a trava é uma regex.
- **PP-B curado:** os ícones são os do E1496; o W4 morre.
  - A trava E1496 dá 3/3 na junção com o #4811.
  - O conflito textual com o #4811 resolve-se ficando com o #4814.
- **PP-C:** a descrição está corrigida.
- **Segue aberto:** PP-D, para decisão.

### #4816 em `c163c7ef0e`: DEFEITO DU-1 (comentário 7748479465)
- E1500, a decisão mais urgente destacada.
- **Fonte conforme:** a faixa, a lista corrida e o cartão do morador leem a primeira de `ordenarDecisoes`. As travas dão 19/19.
- **Ecrã conforme**, no cartão do morador a 390 e a 1280:
  - no prazo, borda `#1C6B3A`;
  - atrasada, borda `red-700` e no topo;
  - `data-urgente` numa linha só.
- **DU-1 (bloqueia):** os mutantes V1 (todas destacadas), V2 (a atrasada sem vermelho), V3 (sem borda) e V4 (a última) sobrevivem às travas e à t2376.
- **DU-2 (menor):** no hover, `hover:border-sage` apaga a borda de destaque, incluindo a vermelha.
- **DU-3 (decisão):** o destaque é só 1 px de cor numa lista de uma linha.
- **NÃO PROVADO:** não há mockup (classe C); a faixa e a lista corrida não foram vistas no ecrã.

### #4817 em `05cb7b880`: PRONTO (comentário 7749088906)
- Só renomeia: a `t2520-menu-tela-10-pix-cadastra` passa a `t9603`, com 3 linhas mudadas. Não tem tela, por isso não há conformidade visual a medir.
- **Guardas:** vermelhos na `main` `e8ff919e0` (colisão t2520 reproduzida) e 5/5 na cabeça.
- **Mutantes:** K1 (a colisão de volta) e K2 (o `describe` com o número velho) morrem.
- **CI:** o `lab-critico` passa com a t9603 ✓. A E2E da prévia dá ❌ em t40 e t8, que são da `main`.
- **Fora do escopo:** o #4782 acrescenta uma `t2500`, que colide com a `t2500-0421` da `main`.

### #4816 em `c20a0738e`: PRONTO de conformidade (comentário 7750470077)
- **DU-1 curado:** o destaque e a borda vêm de funções puras travadas. Os mutantes V1, V1b, V2, V3, V4, V5 e V6 morrem; as travas dão 22/22.
- **DU-2 curado:** a 1280, com o ponteiro por cima, o destaque mantém `#1C6B3A` (ou red-700 se atrasada). O resto passa de sage-200 a sage no hover.
- **Ainda não funde nesta cabeça:**
  - o `verify` está vermelho pela t2520 herdada (o ramo assenta em `e5498c4d3`, antes do #4817). A junção com a `main` dá 27/27;
  - o `lab-critico` está vermelho por uma t2157 instável (falha e passa na repetição, fora do diff).
  - Falta trazer a `main` e correr de novo.
- **Segue:** DU-3 para decisão. A lista corrida no ecrã fica NÃO PROVADA.

### #4816 em `586b24d9e`: PRONTO (comentário 7751535779)
- Junta a `main` (`8eaec0dd2`) sem conflitos. Os ficheiros do E1500 estão idênticos aos da cura `c20a0738e`.
- **CI:** `verify`, `lab-critico` (t2376 8 ✓; a t2157 passou à primeira) e Vercel estão verdes. A E2E da prévia dá ❌ só em t40 e t8, que são da `main`.
- **Travas e mutantes:** as travas mais os guardas dão 27/27, e os mutantes V1 a V5 morrem.
- **Ecrã:** destaque forest ou red-700 a 390 e a 1280, que se mantém com o ponteiro por cima.
- **Seguem:** DU-3 para decisão; a lista corrida no ecrã fica NÃO PROVADA.

### #4813 em `e44bc05b7`: correcção, de PRONTO para DEFEITO LC-3 (comentário 7751911056)
- **LC-3:** o `t2513` usa a conta partilhada `proprietario`, acaba em modo morador e não repõe o papel (não tem `afterEach`). Daí vêm as falhas t40:13 e t8 em todas as E2E da prévia desde as 16:4x de 15/12 (diagnóstico 7751216726).
- **Autocrítica:** atribuí essas falhas à `main` ou ao ambiente em cinco vereditos (#4811, #4815, #4817, #4816). A partir de agora, cada mordida confere se as specs com sessão repõem o estado das contas partilhadas.
- **Para o Gerente:** repor a conta `proprietario` na base das prévias. Não lhe toco.

### #4813 em `ecc9bb85f`: PRONTO de conformidade (comentário 7753061473)
- **Cabeça:** é a actual. O pedido falava de `89eee909a`; a `ecc9bb85f` só muda a fixture da reposição.
- **LC-3 curado:**
  - o t2513 e o t2514 repõem a conta `proprietario` num `afterEach`, com a prova do Início do dono;
  - a trava `conta-partilhada-proprietario` mata os mutantes R1 e R3;
  - o R2 (a reposição sem a prova) sobrevive (LC-3c, menor).
- **CI:**
  - `verify` ✅;
  - `lab-critico` ✅ 151 passed, 0 repetições;
  - E2E da prévia ✅ 56 passed, 0 repetições, com a t40 e a t8 verdes.
- **Junção com a `main`:** os unitários dão 58/58 e a t2512 dá 8 passed localmente. O seletor cabe no painel a 360, 390 e 1280.
- **PS-1 (menor):** o t2513 oscilou em paralelo na `89eee909a`. Sugestão: marcá-lo como `serial` ou `@processo-proprio`.
- **Bloqueios de fusão:** a D-1 com o #4815, e as decisões SM-1, SM-2, SM-4 e SM-5.

## #4815 (E1498/E1499) — remordida na cabeça `016560a59` — PRONTO de conformidade

- **Veredito:** comentário 7753540471, em resposta ao pedido 7753018119 da Code 2 continuação.
- **Cabeça:** é a `d292c642e` (PRONTO 7748073448) mesclada com a main `95e3d5aaa`. O código é o mesmo; só o `cobertura.json` muda.
- **CI:** verify, lab-critico, E2E da prévia e Vercel estão todos verdes.
- **Testes locais:** os 4 testes do #4815 mais `specs-numeracao` dão 27/27.
- **D-1:** confirmado no código. Só `concluido` conta, os meses são `floor(dias/30)` e o arranque a frio não mostra números.
- **Por fechar:**
  - EX-4 está em aberto: 20 dias aparecem como "0 meses". É isto que segura a fusão.
  - Há um conflito trivial no `cobertura.json` com a main `c22bbdb7e`: entram t2506 e t2505, e a cura é manter os dois.
  - O alinhamento ao D-1 do `reputacao-do-modo.ts` está com o #4813, da Code 4.
- **NÃO PROVADO:** a comparação com o mockup, porque o mockup não está disponível, e o t2506 localmente, porque precisa das contas de teste.

## #4815 (E1498/E1499 + cura EX-4) — remordida na cabeça `a006a3b40` — DEFEITO EX-4a

- **Veredito:** comentário 7754963382.
- **A cabeça mudou durante a espera.** A ordem era morder a `5dc91a93b`, que ficou com verify e lab verdes (82 passed). Seguiram-se as guardas EX-4 (`bbdaf6ca9` e `4e9f882a5`, vermelhas de propósito) e a cura `a006a3b40`, que é a cabeça mordida.
- **CI:**
  - verify ✅.
  - lab-crítico ❌: o t2506:219 (anúncio do Rui) espera "2 estadias" e recebe "3".
  - E2E da prévia: `cancelled`.
- **EX-4a (é de teste):** o contrato concluído do Caio é gravado no imóvel do Rui e passa a contar como estadia do Rui. O produto está certo segundo o D-1. A cura é esperar 3 ou pôr o contrato do Caio noutro imóvel.
- **Conformidade:**
  - testes de unidade 31/31;
  - mutantes da cura X1, X2, X4 e X5 mortos; X3 (filtro de vazio) sobrevive, mas é equivalente;
  - visual a 390 e 1280 limpo: com 20 dias não aparece "0 meses" e o toque nas estadias funciona; os toques têm 44 px; não há transbordo.
- **Main `40d514463`:** fica por juntar, mas sem conflitos.
- **NÃO PROVADO:** a comparação com o mockup (indisponível), o t2506 localmente e a E2E da prévia (cancelada).

## #4815 (E1498/E1499 + cura EX-4) — remordida na cabeça `e32091063` — PRONTO

- **Veredito:** comentário 7755297329. O EX-4a está curado: o t2506 espera agora 3 estadias do Rui (2 da Lia + 1 do Caio), e o produto não mudou.
- **CI:**
  - verify 13890/13888/0;
  - lab-crítico 86 passed com 0 retries (t2506 12/12);
  - E2E da prévia 38 passed com 0 retries;
  - Vercel verde.
- **Mesclagem:** `mergeable_state=clean`. Com a main `40d514463` não há conflitos.
- **Unitários locais:** 31/31. Os mutantes da cura e o visual a 390 e 1280 da `a006a3b40` continuam válidos, porque o código do produto é o mesmo.
- **NÃO PROVADO:** a comparação com o mockup (indisponível) e o t2506 corrido localmente.

## #4813 (E1487 variante A) — remordida na cabeça `484f5e4c3` — DEFEITO FU-1 / FU-2

- **Veredito:** comentário 7755668083, em resposta ao pedido 7755254100 da Code 4.
- **CI:** verify 13885/13883/0, lab-crítico 162 com 0 retries, E2E da prévia 59 com 0 retries. `mergeable_state=clean` com a main `40d514463`.
- **Conforme:**
  - unitários 56/56;
  - mutantes N1–N6 (SM-4, SM-5, EX-4, D-1) mortos, 6 de 6;
  - SM-1 com o peso 600 medido na tela;
  - SM-5 com `text-wrap: pretty`;
  - SM-4 com uma só entrada de anunciar no painel e o redirecionamento 307 em streaming;
  - 390 e 1280 sem transbordo.
- **FU-1 (bloqueia):** há duas fontes para os números da D-1. Os dias vêm de `prazo_total_dias` no #4815 e das datas dos blocos no #4813. Há também constantes e textos duplicados ("1 dias" contra "1 dia"). Um contrato concluído sem blocos dá 0 dias no seletor e N dias no perfil.
- **FU-2 (bloqueia):** há 3 conflitos com o #4815 `e32091063`:
  - `proprietario/[id]/page.tsx`
  - `seu-perfil-publico.tsx`
  - `owner-card.tsx` (risco de as estadias aparecerem duas vezes no cartão do dono)
- **Decisão em aberto:** qual é a fonte canónica dos dias.
- **NÃO PROVADO:**
  - a comparação com o mockup (indisponível);
  - t2512, t2513 e t2514 localmente;
  - o SM-4 no Início, porque o banco demo mistura os modos.

## #4815 (E1498/E1499, ramo recortado) — remordida na cabeça `7c41d90a0` — PRONTO

- **Veredito:** comentário 7756415584, em resposta ao pedido 7756373235 da Code 2 continuação.
- **Âmbito:** 22 ficheiros, todos do Perfil. Comparados com a `e32091063`, só dois mudam:
  - o cadeado da junção, no teste `numeros-de-confianca` (+14 linhas);
  - o `cobertura.json` (+7 linhas, uma entrada que veio da main).

  O resto é idêntico. Os 25 ficheiros fora do âmbito foram para o #4824.
- **CI:**
  - verify 13895/13893/0;
  - lab-crítico 74, com 0 retries (t2506 12/12);
  - E2E da prévia 38, com 0 retries;
  - Vercel verde.
- **Junção:** `mergeable_state=clean`, sem conflitos com a main `70aebe39d`.
- **Unitários:** 30/30.
- **Mutantes:** X3, que antes sobrevivia, está agora morto. X3b, X1, X2, X4 e X5 também morrem.
- **Nota:** o cadeado das formas proibidas fica fora da main até o #4824 entrar.
- **NÃO PROVADO:** a comparação com o mockup, que não está disponível, e o t2506 corrido localmente.

## #4824 (verificador de português: "Confirmámos", "à espera", "O seu perfil") — mordida na cabeça `51f4b8b46` — PRONTO

- **Veredito:** comentário 7756469625. O PR saiu do #4815 e é da Code 2 continuação.
- **CI:**
  - verify 13870/13868/0;
  - lab-crítico 72, 0 retries (t1777 2/2, t2440 8/8);
  - E2E da prévia 38, 0 retries;
  - Vercel verde.
- **Junção:** limpa com a main `70aebe39d` e com o #4815 `7c41d90a0`. Na junção com o #4815 o cadeado dá 32/32.
- **Unitários:** 115/115.
- **Mutantes:** morreram os 6 do cadeado, G1–G6. Cobrem os três termos, a caixa de "O seu perfil", a fonte em `.ts` e `.tsx` e os espaços duplos.
- **Os 18 textos:** a gramática e a regência estão certas. Nenhum dos componentes que os mostram usa truncate, line-clamp ou nowrap. O "à espera" que resta em `src` e nas migrações está só em comentários.
- **Âmbito:** é decisão do coordenador. O PR é coerente com o âmbito de todo o site. Se for só o Perfil, ele já passa sem os outros 24 ficheiros.
- **Nota menor:** "Aguardando a sua resposta" mantém o artigo (Dúvida 2).
- **NÃO PROVADO:** a captura por tela, que precisa das contas de teste, e a comparação com o mockup, que não está disponível.

## #4824 — conferência da cerca do coordenador (contrato e fiscal) na cabeça `51f4b8b46` — os ficheiros ficam

- **Registo:** comentário 7769143884. O PRONTO 7756469625 mantém-se.
- **`contrato/telas-contrato.ts`:** os rótulos de estado das assinaturas mudam, mas só na tela. Não entram em `resumoContrato` nem em `hashResumo`.
- **`fiscal/devolucao.ts`:** muda uma mensagem de erro que volta antes de qualquer insert. Não entra no PDF fiscal, no dossiê nem nas provas.
- **Prova:** segui as importações a partir dos 36 módulos que fazem hash. Nenhum chega aos dois ficheiros.
- **"aceites":** o verificador da tela apanha o particípio e deixa passar o substantivo. No cadeado de fonte, a decisão é do coordenador.
- **Hash:** a trava `e1067-fusao-fonte-unica` (hashes fixos) dá 46/46 no #4824 e na junção com o #4815. O mutante H1 é apanhado. A saída do resumo é igual na main e no PR.
- **NÃO PROVADO:** os hashes de contratos reais. Ficam fora das cercas por serem dados de produção.

## #4813 (E1487 variante A, cura FU-1/FU-2) — remordida na cabeça `7a187f55a` — DEFEITO DP-1

- **Veredito:** comentário 7771219892, em resposta ao pedido 7770680872 da Code 4.
- **CI:** verify 14011/14009/0; lab-crítico 162 com 0 retries; E2E da prévia 59 com 0 retries. Junção limpa sobre a main `6e0058568`, que já tem o #4815.
- **Curado:**
  - FU-1: há uma fonte só, `numerosDeConfianca`/`numerosVisiveis`, sem leituras nem contas próprias.
  - FU-2: os conflitos foram resolvidos pela main.
  - Unitários 55/55.
- **DP-1 (bloqueia):** o cartão "Seu perfil público" mostra os números duas vezes, na lista do espelho (`perfil-numeros`, por papel) e na linha "Na Viva" (`reputacao-numeros`, por modo). Provado a 390 e 1280, com o componente real e as leituras fixadas:
  - morador: repete a mesma informação;
  - dono no modo Morador: mostra números de dois papéis no mesmo cartão.

  A t2514 não o apanha e o t2506 não corre neste PR.
- **Decisão do coordenador:** qual das listas fica (o espelho segue o modo ou o papel). Tem de ficar uma só.
- **Nota menor:** no arranque a frio deixou de aparecer a linha "Avaliações" ("Ainda sem avaliações").
- **NÃO PROVADO:** a comparação com o mockup; t2512, t2513 e t2514 corridos localmente; o t2506 nesta cabeça.

## #4829 — Conta: seguimento da casca (cabeça `9093be647`) — PRONTO

- Veredito no PR: comentário 7773539394, em resposta ao pedido 7772696582 da Code 7.
- CI:
  - verify: 13997 pass / 0 fail;
  - lab-crítico: 105 passed, 0 retries;
  - E2E da prévia: 64 passed, com 1 flaky alheio ao PR (t8 T-RASC-1).
- Testes locais: 101/101.
- Mutantes P1–P6 todos mortos: sino, marca, painel e ≡ (tanto na classe como em `VALORES_DO_MOCKUP`), e a mãe de apagar.
- A casca foi medida a 390 e 1280 contra `menus-laterais-celular.html` e `menus-laterais-desktop.html` e bate com o mockup: faixa, sino, foto, ≡, abas, painel 308/330, cartão, itens, folhas e marca do atual. Também confirmados CC-4b (h1 "Dados") e CC-4c (sub-telas "Sair da Viva" e "Apagar minha conta" com "← Privacidade").
- Notas:
  - CH-1, menor: o Perfil a ≥1280 em estado de erro ou carregamento fica sem nome de tela e sem h1.
  - AT-1, pergunta: Dados, Privacidade e Perfil não têm folha marcada.
  - Conflito com o #4813 em `pecas.tsx` (2 blocos, resolve-se combinando).
- NÃO PROVADO:
  - o Perfil com dados a 1280;
  - o nome no cartão;
  - a contagem do sino;
  - os estados que exigem conta de teste.

## #4813 — seletor de modo, cura DP-1 (cabeça `782e7d905`) — PRONTO

- Veredito no PR: comentário 7774380284, em resposta ao pedido 7773975576 da Code 4.
- DP-1 curado pela opção A: uma lista só no cartão "Seu perfil público", a do modo ativo, e a regra `numerosDoCartao` na fonte. FU-1/FU-2 continuam curados.
- Medido a 390 e 1280 com dados fictícios locais:
  - Rui, modo Proprietário: 3 estadias · 7 meses alugados · 4,8 · 1 imóvel;
  - Rui, modo Morador: 1 estadia · 1 mês morado;
  - Bia: só a frase do arranque a frio.
  - Em todos os casos: "estadia(s) concluída(s)" = 1, nenhum "Ainda sem avaliações", e sem estouro horizontal.
- CI:
  - verify: 14011 pass / 0 fail;
  - lab-crítico: 176 passed;
  - E2E da prévia, tentativa 4: 56 passed, 3 flaky alheios.
- Local: 157/158; a falha é o artefacto da minha bancada.
- Mutantes: Q1, Q3, Q4, Q5, Q7 e Q8 mortos. Q6 (`data-modo` fixo) sobrevive na unidade e só a E2E o apanha.
- NÃO PROVADO:
  - a causa do vermelho da tentativa 1 (t2514 a 390 falhou duas vezes; o relatório está num anfitrião recusado);
  - a troca sem recarregar numa sessão real.

## #4829 — reconferência na cabeça `bef249850` — sem veredito (CI não verde)

- Registo no PR: comentário 7775611118, em resposta ao pedido 7775271907 da Code 7.
- CI ao vivo:
  - verify, lab-crítico (105 passed, 0 flaky, t1683 5/5) e Vercel estão verdes;
  - **E2E da prévia** (corrida 49824499409): a tentativa 1 falhou só no t11 T-TRAV-B ("Expected to fail, but passed", E975); a tentativa 2 foi cancelada, sem registo.
  - O "all checks passed" do painel vem do status combinado, que só tem o Vercel. O PR está `unstable`.
- Falta: uma E2E verde nesta cabeça, ou a decisão do coordenador ou do Gerente sobre o T-TRAV-B.
- Adiantado:
  - t1683 sem nada contra.
  - CH-1 com cura parcial: o ramo `p === null` (`perfil-tela.tsx:142`) continua sem nome de tela a ≥1280. Medido na bancada demo; raro numa sessão real (NÃO PROVADO em produção).

## #4829 — remordida na cabeça `3a2c1fc9c` — PRONTO

- Veredito no PR: comentário 7778109430, em resposta aos pedidos 7777707429 e 7777051239 da Code 7.
- CI ao vivo verde:
  - verify: 13998 pass / 0 fail;
  - lab-crítico: 105 passed;
  - E2E da prévia, tentativa 2: 65 passed, 52 skipped, 0 flaky, 0 failed; T-TRAV-B saltou.
- O PR está `clean` e funde limpo com a main `449081600`.
- CH-1 curado nos quatro ramos. Medido na bancada demo, que cai no ramo `p === null`: um h1 "Perfil" visível a 1280 (o lateral, 48 px) e a 390 (o do topo, 36 px).
- Mutantes R1 e R2 mortos pela trava CH-1. Testes locais: 102/102.
- Nota: no ramo `p === null`, a 1280, o h1 vem depois do h2 "Como os outros veem você".
- Conflito com o #4813 em `pecas.tsx`.
- NÃO PROVADO: os ramos de falha e de esqueleto renderizados, e o Perfil com dados.

## #4813 — remordida na cabeça `a4f449f5a` (fusão da main `3c999f734`, com o #4829) — PRONTO

- Veredito no PR: comentário 7779596834, para a Code 4.
- CI ao vivo verde, sem flaky:
  - verify: 14033 pass / 0 fail;
  - lab-crítico: 176 passed;
  - E2E da prévia: 59 passed, 0 flaky, à primeira.
- O PR está `clean`.
- Resolução de `pecas.tsx` conferida com `--remerge-diff`:
  - faixa: `abasTrocaram` do #4813 mais `logoNoCelular`/`classeLogo` do #4829, iguais à main;
  - barra: `ESTILO_CASCA.abaRotulo` do #4829 com o `<span key>` esmaecido do #4813;
  - nada do #4829 se perdeu.
- Medido na junção, na bancada demo (proprietário e morador): faixa 44/56, links 13 px, rótulos 11 px, barra 61. É igual ao #4829.
- Mutantes: J3 morto; J1 sobrevive (só o protótipo); J2 e J4 sobrevivem.
- AN-1: o esmaecer dos nomes das abas não tem trava, e já não tinha antes da fusão.
- Testes locais: 263/264; a falha é o artefacto da minha bancada.
- Os ficheiros do DP-1 estão iguais aos de `782e7d905`.
- NÃO PROVADO: o esmaecer no ecrã, porque a bancada demo não tem o seletor.

## #4837 — parte 1 (um modo só), cabeça `92bc3b6f2` — DEFEITO MU-1

- Veredito no PR: comentário 7780938551, para a Code 4 (pedido 7780610679).
- Âmbito real: `useMundoDaCasca` em `use-barra-do-papel.ts`, `dashboard-shell.tsx`, `useModoDoPerfil`, a trava `e1487-modo-unico` e a t2514. Não há `EspelhoPorPapel.tsx` nem `cabecalho-grupos.tsx`, ao contrário do que dizia a ordem da ronda.
- CI ao vivo verde:
  - verify: 14035 pass / 0 fail;
  - lab-crítico: 69 passed;
  - E2E da prévia: 61 passed, 0 flaky.
- Testes locais: 157/157. Mutantes K1 a K5 todos mortos.
- MU-1: o seletor mostra `modoDoMenu(c)`, que é normalizado (sem imóvel, "morador"), e o Perfil lê `barra.papel` cru.
  - Medido na bancada demo, no modo proprietário sem imóvel, a 390 e a 1280: a etiqueta diz "Perfil · Proprietário" e o seletor está em "Morador".
  - Já era assim na main `8f5cc5bbf`, mas é a garantia que esta parte declara.
  - A trava MODO-1 afirma a premissa errada ("o seletor mostra o papel da barra").
- NÃO PROVADO: que uma conta real chegue a esse estado; e o Avaliador sem aprovação.

## #4837 — remordida da parte 1 na cabeça `a10b40e63` — PRONTO (MU-1 curado)

- Veredito no PR: comentário 7781823477, para a Code 4.
- CI ao vivo verde:
  - verify: 14037 pass / 0 fail;
  - lab-crítico: 69 passed;
  - E2E da prévia: 60 passed, 1 flaky (T3).
- O PR está `clean`.
- Cura: a casca dá a mesma `contaDoMenu` ao menu e ao Perfil, e `useModoDoPerfil` aplica `modoDoMenu({ ...conta, modo })`.
- Medido na bancada demo, no modo proprietário sem imóvel, a 390 e a 1280: a etiqueta diz "Perfil · Morador", igual ao seletor.
- A MODO-4 percorre a tabela de conta × papel contra o seletor. Testes locais: 159/159. Mutantes L1 a L5 mortos.
- FL-1: a T3 na conta partilhada `proprietario` cruzou-se com a t2514 nova "um modo só", porque a CI corre em paralelo (`fullyParallel`, 2 workers). O mecanismo já existia; o PR acrescenta dois testes que trocam o modo dessa conta. A decisão é do coordenador.
- NÃO PROVADO: o dono com imóvel no ecrã; o Avaliador sem aprovação.

## #4839 — números do avaliador na fonte única (cabeça `eb1335c1f`) — DEFEITO DA-1

- Veredito no PR: comentário 7782505430, para a Code 2 (pedido 7781832534).
- Âmbito: os commits próprios `f2a933345` e `eb1335c1f`. O #4828 (`a0c807c21`) entra como antepassado e não foi mordido aqui.
- CI ao vivo verde:
  - verify: 14045 pass / 0 fail;
  - lab-crítico: 76 passed (t2531 4/4);
  - E2E da prévia: 38 passed, 0 flaky.
- Funde limpo com a main e com o #4837.
- Testes locais: 179/179. Mutantes N1 a N7 todos mortos.
- O arranque a frio do avaliador foi medido a 390 e a 1280: só a frase.
- DA-1: no modo Avaliador, o cartão "Seu perfil público" mostra "Na Viva desde" duas vezes ("2025" no cabeçalho e "março de 2025" na lista). Medido a 390 e a 1280; a TRAVA 2 exige a peça `desde` na lista. A cura (a ou b) é decisão do coordenador.
- DA-2 (nota): a contagem não é a da página pública (imóveis distintos contra `count(*)`; sem o filtro do estado do credenciamento).
- NÃO PROVADO: o modo Avaliador real com conta aprovada (só com o modo forçado no stub); as leituras contra a base.

## #4839 — remordida na cabeça `9d6a91956` — PRONTO (DA-1 curado)

- Veredito no PR: comentário 7783400782, para a Code 2.
- Âmbito: os commits próprios `6f66770cc` e `9d6a91956`. O #4828 continua fora.
- CI ao vivo verde:
  - verify: 14046 pass / 0 fail;
  - lab-crítico: 78 passed (t2531 4/4);
  - E2E da prévia: 38 passed, 0 flaky.
- Funde limpo com a main e com o #4837.
- Cura (a): o cartão leva as peças do avaliador sem o `desde`, e a linha pública mantém-no.
- Medido a 390 e a 1280, com dados fictícios locais e o modo forçado no stub: "Na Viva desde" = 1 no cartão nos três modos. Avaliador: "12 imóveis avaliados · 4,8 (5 notas de proprietários)".
- Testes locais: 180/180. Mutantes P1 a P5 e N1 mortos.
- DA-2 continua aberto (decisão do coordenador).
- NÃO PROVADO: o Avaliador real com conta aprovada; as leituras contra a base.

## #4828 — dias efetivamente morados e o singular (cabeça `a0c807c21`) — PRONTO

- Veredito no PR: comentário 7793873014, para a Code 2 (pedido 7771579935).
- CI da cabeça verde (16/12, base `6e0058568`):
  - verify: 13988 pass / 0 fail;
  - lab-crítico: 72 passed (t2508 10/10, a 390 e a 1280);
  - E2E da prévia: 38 passed, 0 flaky.
- Junção local com a main `aa1810e5c`: sem conflitos.
  - `npm test`: 14055 pass, 10 fail. As 10 falhas são todas da pasta local `p4-harness`; sem ela, 212/212 e 37/37.
- `diasMorados`: o período cortado na entrega das chaves, com o dia da saída a contar; sem blocos, o prazo. `chaves_entregues_em` é `date`, por isso não há erro de fuso.
- Escopados: 61/61. Mutantes Q1 a Q5, Q7 e Q8 mortos; Q6 é equivalente.
- Nota: com mais do que uma conferência de saída por contrato, fica a última lida.
- NÃO PROVADO: o ecrã na bancada demo (a prova visual é a t2508 do lab); as leituras contra a base de produção.

## #4839 — confirmação da junção na cabeça `b06ce4abe` — PRONTO

- Veredito no PR: comentário 7795795113, para a Code 4 (pedido 7795562186).
- Junção conferida: o merge de `9d6a91956` com a main `fa0c62920` (já com o #4828). O diff nos 12 ficheiros do PR é vazio, e o `--remerge-diff` também.
- Escopados: 180/180. Mutantes de controlo P1 e Q2 mortos.
- CI ao vivo verde:
  - verify: 14085 pass / 0 fail;
  - lab-crítico: 68 passed (t2531 6/6, com o DA-1 a 390 e a 1280);
  - E2E da prévia: 38 passed, 0 flaky.
- A DA-2 continua com o coordenador.
- NÃO PROVADO: a t2508 neste lab (verde no #4828; o diff dos dias é vazio).

## #4826 — remordida na cabeça dcef2e277 (selos explicados e espelho): PRONTO

- Cabeça `dcef2e277219b138628f8c79b14804ff5ad1d19d`, conferida na fonte. A base é `08e419970`, a mesma da `main`, então não houve junção.
- CI:
  - verify: 14204/14202/0.
  - lab-crítico: 82 passed, com T2506 14/14 e T2507 6/6, sem retry.
  - E2E da prévia: 38 passed / 31 skipped.
- Testes escopados: 41/41. Travas de fonte do espelho: 27/27.
- Mutantes:
  - 7 mortos: M1–M5 e os dois da Code 2 (`fatosDoDono` no espelho e a coluna `email` no vínculo).
  - 2 equivalentes: M7 e M8.
  - 3 sobreviventes, todos na prévia do editor: M6, M10 e M11.
- Notas para o coordenador:
  - LT-1: a prévia do editor (`espelho-papel`) não tem trava, e o T355 está fora do portão.
  - PF-1: N chamadas a `getUserById` em `leads.ts`.
  - A Dúvida "o e-mail não é guardado" é decisão do coordenador.
- NÃO PROVADO: a prévia do editor ao vivo a 390 e a 1280, e o T355.
- Comentário 7821156358, chamando a Code 4.

## #4855 — mordida na cabeça a84467c13 (§28 desempenho do morador, parte 1): DEFEITO LO-1

- Cabeça `a84467c1347b139459e109d25bc83e7740478d93`, conferida na fonte. O relay descrevia «a cura do e-mail», mas na cabeça está o §28. Mordi o que está lá, pelo escopo do comentário 7821242403.
- CI:
  - verify: 14212/14210/0.
  - lab-crítico: 62 passed.
  - E2E da prévia: 38 passed / 33 skipped.
- Testes escopados: 66/66. Junção com a `main` `b0b6c7600`: sem conflitos, 66/66.
- Mutantes:
  - 14 mortos, entre eles todos os de segurança da memória do `getUser` e da CK6.
  - Q13 sobrevive: o `parteDoLote` aceita o lote de outra conversa.
  - Q14 sobrevive, mas já sobrevivia na `main`.
- LO-1: a trava «nunca mostra o lote de outra conversa» não segura o `parteDoLote`. O `lote` não é limpo ao trocar de conversa, e só o t276 e o t2440 (fora do portão) pegariam o erro. A cura é um teste unitário do `parteDoLote`.
- NÃO PROVADO: o t276, t2440, t226 e t315 ao vivo; a medida antes e depois; o `cookies()` ser um objeto por pedido nas ações.
- Comentário 7821699550, chamando a Code 2 continuação.

## #4855 — remordida na cabeça 6ae0a2399 (só a guarda do parteDoLote): PRONTO, LO-1 curado

- Cabeça `6ae0a23994abad9fbec15a5d5c4017c8dc225ef0`, conferida na fonte. Desde `a84467c13` entrou um commit só de teste (+21/−1).
- CI:
  - verify: 14221/14219/0.
  - lab-crítico: 82 passed.
  - E2E da prévia: 38 passed / 33 skipped.
- `lote-da-conversa.test.ts`: 6/6 na cabeça e na junção com a `main` `b0b6c7600`, sem conflitos.
- Mutantes do `parteDoLote`: Q13, P2, P3, P4 e P6 mortos no teste 3; P5 é equivalente.
- NÃO PROVADO: o t276 e o t2440 ao vivo.
- Comentário 7822447707, chamando a Code 2 continuação.

## #4855 — mordida na cabeça 5292fcf03 (só o ficheiro e4855-lote-sem-residuo-pista3.test.ts): PRONTO

- Cabeça `5292fcf03aacc8189ab25ff982fd78b92de6fbb6`, conferida na fonte. Entrou um commit só de teste: 1 ficheiro novo, +65.
- CI:
  - verify: 14225/14223/0.
  - lab-crítico: 82 passed.
  - E2E da prévia: 38 passed / 33 skipped.
- Ficheiro novo: 4/4 na cabeça e na junção com a `main` `b0b6c7600`. As 9 suítes juntas: 83/0.
- Mutantes:
  - os 9 da tabela da Code 2 morrem só com o ficheiro novo;
  - X1 e X3 morrem;
  - Q14 (a relação aceita na foto) segue vivo. Já estava vivo na `main`; nota com a cura numa linha.
- NÃO PROVADO: o t270, t276 e t2440 ao vivo.
- Comentário 7823461100, chamando a Code 2 continuação.

## #4856 — mordida na cabeça 26b300196 (Desempenho parte 3: `sizes` das fotos no celular): PRONTO

- Cabeça `26b30019692908a00fd8768f4c233c437ed35d82`, conferida na fonte. O pedido do Gerente dizia «fatia 3: Meu perfil + Perfil público»; na cabeça está a parte 3 do desempenho.
- CI:
  - verify: 14199/14197/0.
  - lab-crítico: 68 passed, com T9621 6/6 a 360, 390 e 414.
  - E2E da prévia: 38 passed.
- Testes escopados: 39/39 na cabeça e na junção com a `main` `88ec2b32f`, sem conflitos.
- Medida própria a 390 px, densidade 2, estouros antes → depois:
  - `/`: 19 → 0;
  - `/empresas`: 6 → 0;
  - `/como-funciona`: 15 → 0;
  - foto do avaliador: 1 → 0.
  
  Nenhuma abaixo do piso de 1,9×. O layout não muda: o diff não toca em classes.
- Mutantes: 8 mortos. Z7 e Z8 vivem nos unitários, mas o teto do T9621 apanha-os (por raciocínio). Z11, a cláusula do tablet, vive.
- Notas:
  - TB-1: as cláusulas do tablet não têm trava.
  - O início do morador e o `/proprietario/[id]` estão fora da régua do T9621.
- NÃO PROVADO: o T9621 local e mutado; as páginas que precisam de Supabase.
- Comentário 7824238303, para a Code 7.

## Fatia 3 (Meu perfil + Perfil público) — ainda sem PR (resposta do Gerente, ronda 18:33 CST de 17/12)

- Ainda não existe PR. A Code 6 da conta principal preparou a fatia só localmente: ramo `prep-fatia3-local`, commit `0f9b372fd`, sobre a cabeça `b117ab919` do #4857. Os testes estão vermelhos por desenho (1/9).
- O PR nasce assim: a Pista 3 dá o veredito do #4857, o #4857 é fundido, e a Code 6 aplica o `0f9b372fd` num ramo novo saído da `main` e abre o PR da fatia 3.
- Pista 4: aguarda esse número. Não abre PR nem começa a fatia 3 por conta própria.
- A mordida pedida como «fatia 3» foi feita ao #4856, que é a parte 3 do desempenho (comentário 7824238303).

## #4883 — mordida na cabeça 5a71ddcf9 (§45/§46 frente b: logo no cabeçalho, nome do cartão sem corte): PRONTO

- Cabeça `5a71ddcf9b444bae2512692640ef0822903dc723`, conferida na fonte.
- CI:
  - verify: 14509/14507/0.
  - lab-crítico: 147 passed.
  - E2E da prévia: a 1.ª corrida saiu cancelled; a nova corrida deu 38 passed.
- Testes escopados: 28/28. Mutantes: os 7 morrem.
- Mockup `menus-laterais-celular-01`, a 390 e a 1280: logo à esquerda com 44 px, sem `mu-titulo`, `aria-label` e h1 «Ferramentas», sem estouro.
- Nota: a Dúvida 1 (as telas sem h1) foi verificada por amostra de 5 rotas; uma trava global fecharia a questão.
- NÃO PROVADO: o nome longo no cartão ao vivo, porque o demo não tem nome.
- Comentário 7845297803, para a Code 7.

## #4888 — mordida na cabeça 496c07961 (fecho do menu b, PR 2: spec t2563 dos achados 9, 14, 7 e 12): PRONTO

- Cabeça `496c079615bdd08ea4b22bdd2d4625be4545b3c8`, conferida na fonte. O PR é só o spec novo, sem código de produção.
- CI:
  - verify: 14525/14523/0.
  - lab-crítico: 142 passed, com o t2563 8/8 e sem retry.
  - E2E da prévia: 38 passed.
- Réplica das asserções do achado 12 e do cabeçalho do achado 9 na bancada demo, a 390 e a 1280: a ordem do Tab é exatamente a do `toEqual`, e o anel do foco é discriminante.
- Mutantes de produção: K1b (logo fora do Tab), K2 (sem anel) e K3 (logo fora da tela) morrem.
- Notas: não há metade vermelha (verde por desenho); os achados 14 e 7 e o nome do cartão estão provados por leitura e pela CI.
- NÃO PROVADO: o t2563 local; mutantes dos achados 14 e 7; as capturas da CI.
- Comentário 7849468703, para a Code 7.

## #4824 — conferência pós-fusão na `main` 71168ef59 (verificador de português: «Confirmámos», «à espera», «O seu perfil»)

- O #4824 já estava fundido quando chegou a ordem de mordida: 18/12, 03:22 UTC, cabeça `0c4d94509`, merge `217fa0613`, depois do PRONTO da Pista 3 (7828840111). Não houve veredito de porta.
- Na `main` `71168ef59`: `formas-proibidas` e `contrato-assinado-intacto` dão 6/6.
- Mutantes M1 («à espera» num texto do site), M2 (o termo sai do verificador) e M3 (sem a flag `i`): todos morrem.
- Comentário de registo: ver o #4824.

## #4890 — mordida na cabeça 862a6abc4 (fecho do menu b, PR 3: LG-1, o logótipo é só «Viva Nomads»): PRONTO

- Cabeça `862a6abc4896dd2d8956c644de86dc66b010b63a`, conferida na fonte. O pedido falava em «fatia 3 Meu perfil + Perfil público»; na cabeça está o LG-1.
- CI:
  - verify: 14538/14536/0.
  - lab-crítico: 161 passed, com t2492, t815, t2369 e t847.
  - E2E da prévia: 38 passed.
- Testes escopados: 11/11. Mutantes: N1–N6 morrem; N7 (a cor de «Nomads») sobrevive.
- Medida a 390 e a 1280, no painel e no público: «Viva Nomads» com espaço, 0 imagens, alvo de 44 px, sem estouro.
- Notas:
  - N7: a cor sem trava.
  - O `vn-mark` segue nas imagens OG e nos cartões (LG-3, fora do PR).
- NÃO PROVADO: a faixa com sessão real; a versão `light`; `/auth` ao vivo.

## #4897 — mordida na cabeça ef464eca5 (item 54: o espelho concorda consigo e com o público; ligações; `#celular`): DEFEITO VO-1

- Cabeça `ef464eca527d368fd577ebf86260acddc9b8f115`, conferida na fonte. O PR está em rascunho.
- CI:
  - verify: 14587/14585/0.
  - lab-crítico: 159 passed; o t2564 corre as 4 provas e a concordância público = topo = inferior aparece no log.
  - E2E da prévia: 39 passed.
- Testes escopados: 45/45.
- Mutantes:
  - I1, I2, I3, I5, I7, I8, I9 e I10 morrem.
  - I4 (o cartão inferior sem imóveis) e I6 (o `#celular` com `return null` na falha) vivem na unidade; o t2564 apanha os dois.
- VO-1: «A ler o estado do celular…» é a construção de Portugal. O site tem 339 gerúndios e nenhum «A ler». Cura: «Lendo o estado do celular…».
- Dúvidas:
  - D1: a prova em produção fica para depois do deploy.
  - D2: o conflito com a DP-1 é do coordenador; o t2507 é invertido com nota.
  - D3: a trava que une a chave e o selo fica para quando a chave ligar.
- NÃO PROVADO: o espelho ao vivo; a prova em produção.
- Comentário 7857881224, chamando a Code 7.

## #4901 — remordida da cura do VO-1 na cabeça 8759fa814: PRONTO

- O #4897 foi fundido com o DEFEITO VO-1 aberto; a cura chega como PR próprio. Cabeça `8759fa8145d424b1591770d70de60b504fc9ddee`.
- CI:
  - verify: 14587/14585/0.
  - lab-crítico: 134 passed.
  - E2E da prévia: a 1.ª corrida saiu cancelled; a nova corrida deu 38 passed.
- «Lendo o estado do celular…». A trava proíbe «A ler» e exige a moldura nos dois ramos sem estado.
- Teste escopado: 7/7. Os mutantes V1, V2, I6 e I6b morrem.
- Comentário 7858580090, para a Code 7.

## #4899 — mordida na cabeça c56905053 (DA-2: a média do avaliador só a partir de 5, `MINIMO_AVALIACOES_PARA_MEDIA`): PRONTO

- Cabeça `c56905053e221f065deaaf8ca240c17a5d04df07`, conferida na fonte.
- CI:
  - verify: 14594/14592/0.
  - lab-crítico: 140 passed, com o t2531.
  - E2E da prévia: 38 passed.
- Diff lido a três pontos: o ramo é anterior ao #4897, e a dois pontos o item 54 parece desfeito, o que é ilusão.
- Junção com a `main` `18c8f404a`: sem conflitos, o item 54 intacto, 37/37.
- Testes escopados: 39/39. Os mutantes D1–D9 morrem.
- Nota (Dúvida 1): as telas públicas decidem pelos laudos (`avaliacoes_feitas`), mas a média é das notas de conduta. Com 5 laudos e 1 nota, a média dessa única nota aparece em público; a cura pede uma migração e é do coordenador.
- NÃO PROVADO: as telas ao vivo; o caso 5 laudos/1 nota em laboratório.

## Decisão do coordenador sobre a Dúvida 1 do #4899 (§83, 19/12/2026): próxima mordida nomeada

- O #4899 funde com o PRONTO (comentário 7867094102); a ordem de fusão é da Code 4.
- A leitura da Pista 4 confirma-se: é falha B (um número de reputação público que engana).
- A cura vem da Code 2 continuação, pequena e independente:
  - a RPC/vista expõe o número de notas;
  - a média só aparece com 5 notas ou mais, igual no público e no cartão do perfil;
  - os rótulos são «{n} imóveis avaliados» e «4,8 ({m} notas de proprietários)».
- A Pista 4 morde essa cura quando chegar. A prova exigida:
  - um avaliador com **5 laudos e 1 nota** não mostra média em lado nenhum;
  - com **5 notas**, mostra a **mesma média** no público e no cartão.
- O que a mordida vai conferir: `aplicar-NNNN.sql` idempotente e registado; mutantes no limiar (notas, não laudos); as superfícies (vitrine, perfil do credenciado, perfil do piloto, descrição de partilha, cartão da escolha do dono e cartão «Seu perfil público»); e os dois casos da prova.

## #4911 (cura do §83, Code 2 continuação) — cabeça `dfcca64ec`, sem veredito (CI vermelha)

- Comentário no PR: 7870496666 (ID confirmado por GET).
- **CI:**
  - verify verde (14654 / 14652 / 0, 2 skipped);
  - **lab-critico vermelho**: 140 passed, 7 skipped, 1 flaky, com `--fail-on-flaky-tests`. A instável é a t2532 nova, a 1280 px, com FK `vistoria_pedidos_property_id_fkey` no `beforeAll`; passou no retry;
  - E2E da prévia verde.
- Pela regra da casa, sem CI verde não há veredito.
- **LC-1:** a t2532 não é serial, e o `fullyParallel: true` reparte os testes dela pelos 2 workers. Cura: `test.describe.configure({ mode: "serial", … })`, como na t1732 e na t2157. A causa exata da FK é NÃO PROVADA.
- **NT-1:** o mutante M8 sobrevive. Com `const notas = Number(pub?.avaliacoes_feitas) || 0` em `bloco-avaliacao-dono.tsx`, o cartão da escolha do dono contaria os laudos como notas, e nenhum teste falha: a t1732 tem 1 laudo e 1 nota. Cura: travar a origem `pub?.notas_conduta` no N5, ou pôr na t2532 um caso do cartão da escolha com 5 laudos + 1 nota.
- **O que já fica conferido:**
  - `aplicar-0424.sql` entre `begin;`/`commit;`, com `drop if exists` + `create`, as permissões repostas e o registo `0424_notas_conduta_publicas_avaliador` com `where not exists`;
  - `notas_conduta` vem das mesmas linhas da média;
  - as 6 superfícies leem as notas;
  - escopados 59/59, na cabeça e na junção com a `main` `be60a36f6`;
  - 18 dos 19 mutantes morrem.
- O nome da migração não bate com o relay: `0424_notas_conduta_publicas_avaliador.sql`, não `0424_avaliador_notas_e_media.sql`.

## #4912 (Mensagens fatia 1, §82, Code 7) — cabeça `46970136a`, sem veredito (E2E da prévia cancelada)

- Comentário no PR: 7870778354 (ID confirmado por GET).
- **CI:** verify verde (14745 / 14743 / 0, 2 skipped); lab-critico verde (151 passed, 7 skipped). A E2E da prévia foi **cancelada nas duas tentativas** e não houve terceira.
- **Relay ≠ cabeça.** O pedido citava o cabeçalho, `mensagens-cabecalho.tsx`, o commit `1ee5d83f4` e a t2533. A branch e o commit não existem no remoto. O #4912 é «a lista e o vazio» (`claude/mensagens-f2-lista`), com as 8 respostas.
- **Testes e mutantes:** escopados 68/68, na cabeça e na junção com a `main` `09e880f82`; 17 dos 24 mutantes morrem.
- **MS-1:** a leitura do `cliente_id` e o papel do cliente em `data/messages.ts` não têm trava (P3 e P4 sobrevivem).
- **MS-2:** a nota da equipe no vazio (P21) e o bloco de cor sem foto (P17) só têm travas de texto que sobrevivem à remoção.
- **MS-3:** o contador das não lidas fica por baixo da hora; no mockup (telas 1 e 8 e desktop) fica ao lado da hora, na mesma linha. Não é resposta do §82, e pelo §27 o mockup manda. A cor (vermelho no mockup, verde na cabeça) fica registada, sem defeito: é da Pista A.
- **Dúvidas 1–4:** nenhuma bloqueia. Dado novo para a 1: a tela 8 tem outra nota de rodapé, a do proprietário.
- **Telas a 390 e a 1280 (demonstração):** a coluna de 360 px, os chips e o rodapé conferem. A hora, o contador, o bloco de cor e o vazio ficam NÃO PROVADOS.
- **Veredito (mesma cabeça `46970136a`), depois da E2E da prévia verde** na terceira execução (50 passed, 31 skipped, sem retry): **DEFEITO MS-1, MS-2, MS-3**. Comentário 7870879842, ID confirmado por GET.

## #4911 — remordida LC-1 e NT-1, cabeça `ad434fef1`, sem veredito

- Pedido 7871070592; comentário 7871432860 (ID confirmado por GET).
- **CI:** verify verde (14795 / 14793 / 0, 2 skipped); lab-critico verde (141 passed, 7 skipped, sem flaky). A **E2E da prévia está cancelada** e não houve nova execução em ~25 min; o pedido dizia «CI toda verde».
- **LC-1 curada:** a t2532 corre em série e a lista de imóveis é limpa no `beforeAll` (`954662a5f`).
- **NT-1 não curada:** M8 (o bloco lê `avaliacoes_feitas` para `notas`) continua vivo, com os escopados a 59/59. Nenhum ficheiro de trava da escolha do dono mudou.
