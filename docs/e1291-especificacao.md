# ESPEC-E1291 v5 — a página pública de recrutamento de avaliadores (pronta para construir)

**Base:** main `15c83982b` (a v3 tinha base `9592a0f30`; nenhum commit entre as duas toca na página, nos auxiliares ou nas travas nomeadas).

**Fontes:**
- o levantamento da ORDEM-DUET-1651 e os três conflitos que ele encontrou;
- o desenho fechado pelo Daniel ("Seguir recomendado", ORDEM-DUET-1653);
- os dois mockups finais da raiz do Canal: `publico-avaliador-credenciamento-desktop.webp` e `publico-avaliador-credenciamento-mobile.webp`;
- **v4:** o aviso da Pista 3 sobre a pertença ao mapa (ORDEM-DUET-1704);
- **v5:** a reconciliação da Pista 3 sobre a v4, com as travas Y1 e Y2 e as duas exigências de mordida (ORDEM-DUET-1705).
- **v4:** a resposta do coordenador de 03/12 (`resposta-coordenador-03-12-e1291-desvios.md`, ORDEM-DUET-1703), que aceita os desvios D-A e D-B, as cinco notas de construção e junta o ponto do nome da cidade.

**Regra desta especificação:** o desenho manda na estrutura. O texto que o mockup mostra e que não existe no código não entra sem aprovação: o que já está no código fica, e o que é novo vai marcado como PROPOSTA DE TEXTO (secção 7).

Não há migração nem escrita no banco de produção. Só há uma leitura nova da tabela de preços.

## O que a v5 muda em relação à v4

Só as travas da reconciliação da Pista 3; o resto da v4 fica.

| Ponto | v5 |
|---|---|
| **Y1** (Z4 com mistura de cidades) | A cidade fora do mapa semeia-se **no mesmo render** que "Uberlandia": Uberlândia aparece e a outra não. Semeada sozinha, o resultado é "sem secção", e o mutante "uma cidade fora do mapa esconde a secção inteira" sobreviveria. Secção 6, Z4. |
| **Y2** (página dinâmica) | Uma trava estática sobre a linha `export const dynamic = "force-dynamic"` da página. Sem ela, quem a tirar deixa a página gerada no build, com os preços desse momento, e o mutante sobrevive à R1–R11 e à Z1–Z4. Secção 6. |
| **t1838 corre e passa** | Saltar não conta como verde. A falta de linhas de Uberlândia em vigor no laboratório deixa de ser um salto e passa a ser uma falha (secção 6, R5). |
| **Mutante da vigência** | Entra na função partilhada `precoVigente` (`src/lib/vistoria/regras.ts:94`, o filtro na linha 98) **e** na função nova, se ela filtrar por conta própria (secção 6, mutantes). |

## O que a v4 mudou em relação à v3

| Ponto | v3 | v4 |
|---|---|---|
| **D-A** (Z2) | Semente com um porte "com a vigência terminada" | A tabela não tem data de fim (`vistoria_precos`, 0215/0219: só `vigente_desde`, `valor > 0`; vale a linha mais recente já em vigor). A Z2 prova o que a tabela consegue representar: linha no futuro, porte com linha antiga e mais nova, cidade com todas as linhas no futuro, ordem alfabética. Secção 6. |
| **D-B** (R6) | Ecrã "sem tabela" e "leitura a falhar" | O estado sem tabela não existe no laboratório. Prova-se só na trava de renderização com banco falso (R6). O spec de ecrã **t1838** fica só no estado com tabela e procura o quadro de Uberlândia. Secção 6. |
| **Nome da cidade** (ponto novo do coordenador) | Título "pelo nome com que está gravada" | O título usa a grafia do mapa de nomes que **já existe** no código (`GRAFIA_DAS_CIDADES`, `src/lib/cidades.ts`). Cidade fora do mapa: sem quadro e uma linha de diagnóstico no registo do servidor. Secção 3. |
| **Notas 1–5** | — | Aceites e incorporadas: testid próprio no botão da faixa (secção 5), rótulos dos portes da main (secção 3), agrupamento por `chaveCidade` (secção 3), R10 limitado a `recrutamento-avaliador` (secção 6), a nota 5 retirada: a linha `actions.ts:289` da v3 estava certa (secção 3). |

## 0. Travas que o redesenho muda (declaradas à cabeça)
| Trava | Hoje exige | Com o E1291 |
|---|---|---|
| **E52** `src/lib/vistoria/e52-hero-avaliadores.test.ts` | `<BannerTopo>` (a faixa escura de largura total) com a foto do acervo, `alt` ≥ 10, `eyebrow="Parceiros"`, o título, o botão `variant="inverse" size="lg" data-testid="pedir-credenciamento"` e um h1 só | **Muda.** O topo passa a claro, com o texto à esquerda e a foto à direita (no celular, a foto vem por baixo do título). Já não usa o `BannerTopo`, porque o componente só tem o degradê escuro, e o botão do topo passa a cheio. A trava reescrita exige: a foto do acervo existente com `alt` ≥ 10, o h1 único "Seja avaliador credenciado" e o botão `pedir-credenciamento` cheio, no topo. O `eyebrow` sai, porque o mockup não o mostra. **Asserção alterada, declarada no PR.** |
| **E686** `src/lib/parceiros/e686-avaliadores-como-e-pago.test.ts` | No bloco entre `data-testid="recrutamento-pagamento"` e "Um só pedido": "você define o seu valor e o seu prazo", "tabela da Viva … referência", `{FRASE_DONO_PAGA_AVALIACAO}` | **Não muda.** O "Como é pago" fica com o texto de hoje, letra a letra, e "Um só pedido" fica no bloco final (secção 5), por isso o recorte da trava continua igual. **Atenção de construção:** a secção dos preços (que também tem "Você define o seu valor e o seu prazo") não pode ficar entre `recrutamento-pagamento` e "Um só pedido" na fonte, ou o recorte passa a apanhá-la; a ordem na fonte é preços → requisitos → pagamento → faixa. |
| **E902** `e902-link-credenciamento.test.ts` e o spec t2055 | `ROTA_RECRUTAMENTO = "/parceiros/avaliadores"` e o convite do Seja Parceiro a ligar para ela, com 200 público | **Não muda.** A rota e o convite ficam. |
| **E906** `e906-remissoes-links.test.ts` | `/parceiros/avaliadores` não é destino de remissão | **Não muda.** |
| **t314** `t314-entrada-avaliador-62b3` | `recrutamento-avaliador`, `topo-avaliadores` com h1 e `pedir-credenciamento`, `recrutamento-requisitos` com "Identidade verificada", **`recrutamento-pagamento` sem `R$`**, sem noindex, sem rolagem lateral, sem "inspeção/perícia/engenharia"; a 390 px **clica em `getByTestId("pedir-credenciamento")` na página inteira** | **Não muda.** Os valores ficam numa secção **própria**, `recrutamento-precos`, fora do `recrutamento-pagamento`. O testid `pedir-credenciamento` fica **só no botão do topo** (nota 1: com dois elementos o clique em modo estrito do Playwright falha); o da faixa tem testid próprio. |
| **cobertura.json** e as varreduras t319, t591, t1403, t1424 e t1449 | a rota pública | **Não muda.** |
| O comentário da 62-B3 na página ("Sem valor da tabela (vazia e não pública)") | — | É reescrito: os valores da cidade entram como referência, pela decisão de 02/12. Declarado no PR. |

## 1. O topo (claro)
- **Desktop (1440 px):** duas colunas. À esquerda, o h1 "Seja avaliador credenciado", a frase do topo e o botão cheio "Pedir credenciamento" (`data-testid="pedir-credenciamento"`, que leva a `/dashboard/parceiro/avaliacao`). À direita, a foto com cantos arredondados.
- **Celular (390 px):** h1, frase, foto e botão em largura total, por esta ordem, como no mockup.
- **A frase do topo** fica a de hoje: "A Viva Nomads está montando a rede de avaliadores credenciados que fazem a avaliação do imóvel antes do anúncio ganhar o selo "vistoriado". Se você avalia imóveis, peça o credenciamento." (P1 recusada.)
- **A foto** é real e vem do acervo: `qualificar-hero.webp` (a de hoje; a alternativa é `parceiros-passo-confere.webp`). O alt descreve o que se vê. Nenhuma foto nova e nenhuma pessoa inventada. As cinco imagens citadas nesta especificação existem em `public/images/unicas/` (conferido na main `15c83982b`).
- `data-testid="topo-avaliadores"` fica.

## 2. "Como funciona" — os 4 cartões
- **Grelha:** 4 colunas a 1440 px e 2 colunas a 390 px. As colunas nunca são 3 (a de hoje usa `sm:grid-cols-3`, que sai).
- **Cada cartão:** foto, título e a descrição que existe hoje (`COMO[].d`), letra a letra.
- **As fotos**, uma por cartão e sem repetir:
  - Independente → `parceiros-passo-confere`;
  - Escolhido pelo proprietário → `parceiros-passo-pedidos`;
  - Laudo assinado por você → `parceiros-passo-avaliado`;
  - Critérios públicos → `parceiros-passo-cadastro`.
  A Pista 3 confere na mordida se cada foto serve ao cartão. A que não servir sai e o cartão fica sem foto.
- O título da secção fica "Como funciona", centrado, no padrão de `/parceiros`.

## 3. "Valores de referência" — os preços da tabela
- **A leitura:** uma função nova em `src/lib/vistoria/servidor.ts`, `tabelaPublicaDePrecos(admin)`.
  - Usa o mesmo `select` (`COLUNAS_PRECO`) de `tabelaDaCidade` (`servidor.ts:319`), sem filtro de cidade, e o resultado passa por `linhaDaTabela`.
  - Se a leitura falhar, devolve `[]` e a secção não aparece. É a mesma regra da `tabelaDaCidade`.
  - Os valores nunca são escritos no código; o comentário "Sem valor no código" (`actions.ts:289`, como na v3; a nota 5 da preparação, que dizia 286, estava errada e foi retirada) continua a valer.
- **Agrupar as cidades (nota 3):** as linhas agrupam-se por `chaveCidade` (sem acento, minúsculas, espaços únicos), a mesma chave com que o `precoVigente` compara as cidades. Assim, linhas gravadas como "Uberlândia" e "Uberlandia" dão **um** quadro, e não dois.
- **O quadro:** sai de `quadroDePreco(tabela, cidade, agora)` (`vitrine-avaliadores.ts:144`), por cada grupo com pelo menos um porte vigente, com o formato de `reaisCurtos`. "Vigente" é o que a tabela consegue representar: vale, por porte, a linha mais recente com `vigente_desde` já chegado; uma linha com `vigente_desde` no futuro não conta. Não existe data de fim.
- **O nome da cidade (ponto novo do coordenador).** A produção tem só três linhas, todas gravadas como "Uberlandia", sem acento. O título nunca mostra o nome gravado.
  - **O mapa já existe** (conferido na main `15c83982b`): `GRAFIA_DAS_CIDADES = { uberlandia: "Uberlândia" }` em `src/lib/cidades.ts` (E782 adendo), chaveado por `chaveCidade`. Não se cria um segundo mapa.
  - O auxiliar que existe, `grafiaDaCidade(c)`, **devolve o texto como veio** quando a cidade não está no mapa. Por isso não serve sozinho para a regra "fora do mapa, sem quadro". A construção junta em `src/lib/cidades.ts` um auxiliar irmão, sobre o **mesmo** mapa, que devolve a grafia ou `null` (nome proposto: `grafiaConhecida(c): string | null`). `grafiaDaCidade` não muda.
  - **A página decide pela pertença ao mapa, e não só pela função da grafia** (aviso da Pista 3, ORDEM-DUET-1704): a cidade está no mapa → mostra o quadro com o nome do mapa; não está → sem quadro e com a linha de diagnóstico. Usar só `grafiaDaCidade` falharia o ponto do coordenador, porque para a cidade fora do mapa ela devolve o nome gravado e o quadro apareceria com o nome mal escrito.
  - **Cidade com grafia no mapa:** o título é "Valores de referência em {grafia do mapa}" ("Uberlândia").
  - **Cidade sem grafia no mapa:** o quadro não aparece, e fica **uma linha de diagnóstico no registo do servidor** (`console.warn`, prefixo fixo `[E1291]`, com o nome gravado), nunca no ecrã. Nenhum nome mal escrito chega à página.
  - Se nenhum grupo tem grafia no mapa e porte vigente, a secção inteira não aparece.
  - **Consequência declarada:** para uma cidade nova aparecer na página, além dos preços na tabela, a sua grafia tem de entrar no mapa (uma linha de código). Hoje o mapa tem só Uberlândia, por isso a página mostra no máximo um quadro.
  - **Consequência no laboratório:** as cidades com sufixo que os specs semeiam ("Cidade T1718 …", "Uberlandia T2218 …") não estão no mapa; não aparecem na página e só deixam linhas de diagnóstico no registo.
- **A ordem:** se houver mais de um quadro, um por cidade, por ordem alfabética da grafia do mapa (`localeCompare` em pt-BR).
- **Sem nenhum quadro, a secção não aparece.** O título também não, e não há texto de "em breve".
- **Testid:** `data-testid="recrutamento-precos"`, um quadro por cidade com `data-cidade` (a chave), uma linha por porte com `data-porte`. A secção fica fora do `recrutamento-pagamento`, por causa da t314.
- **O título** é "Valores de referência em {cidade}" (P2, aprovado). **Os rótulos dos portes (nota 2)** são os de `ROTULO_PORTE_QUADRO` na main (`vitrine-avaliadores.ts:132`): **"Estúdio", "1–2 quartos" e "3+ quartos"**.
- **Por baixo dos valores,** a frase do E686 que já existe no código, "Você define o seu valor e o seu prazo", para que fique claro que a tabela é só referência.
- **A chave E563 (`PRECOS_VISIVEL`) não manda aqui.** Governa só `/precos` e `/planos` (conferido na main `15c83982b`).
- **A página passa a ler o banco no servidor,** com o cliente admin, como `src/app/(public)/avaliadores/[numero]/page.tsx`, no mesmo modo de renderização (`export const dynamic = "force-dynamic"`), conferido contra o guia do Next em `node_modules/next/dist/docs/` antes de escrever. Continua pública e indexável, e o sitemap não muda.

## 4. "O que a Viva pede" (5 requisitos, em lista) e "Como é pago"
- **Desktop:** requisitos à esquerda, preços ao centro, "Como é pago" à direita. Sem preços, os dois cartões ficam lado a lado.
- **Celular:** preços, requisitos e "Como é pago", empilhados.
- **Os requisitos:** os **5 de hoje** (`REQUISITOS`), letra a letra e pela ordem do código, com o ícone de visto (P3 recusada). `data-testid="recrutamento-requisitos"` fica.
- **"Como é pago":** o texto de hoje, letra a letra, com o E686, e a linha `textoTaxaServicoParceiros(PAGAMENTO_PARCEIROS_ATIVO)` (P4 recusada). `data-testid="recrutamento-pagamento"` fica.

## 5. A faixa final verde
- A faixa tem o título, o botão "Pedir credenciamento" sobre o verde (`variant="inverse"`) e, por baixo, o texto de hoje: "Um só pedido: se você ainda não é parceiro da Viva, o mesmo formulário cria a sua conta de parceiro. Se já é, você só manda os dados do credenciamento." Esse texto fica porque é o marcador de fim do recorte da E686.
- **O botão da faixa tem testid próprio (nota 1):** `data-testid="pedir-credenciamento-faixa"`, com o mesmo `href` do topo (`/dashboard/parceiro/avaliacao`). Hoje o botão final não tem testid.
- O título da faixa é "Faça parte da rede de avaliadores da Viva" (P5, aprovado).
- **Um só botão cheio por ecrã, dentro da página.** O cheio é o do topo; o da faixa é `inverse`. A contagem limita-se a `recrutamento-avaliador` (nota 4): a barra de navegação tem o seu próprio botão "Entrar" cheio (`navbar.tsx:108`) para quem não tem sessão, que não é desta página.

## 6. As travas, vermelhas primeiro
Três peças:
- um teste estático, `src/lib/parceiros/e1291-recrutamento-avaliadores.test.ts`;
- uma trava de **renderização** com banco falso, `src/lib/parceiros/e1291-recrutamento-avaliadores.render.test.ts` (harness próprio, no padrão do E1294), que renderiza a página real com o cliente admin trocado por um dublê que devolve linhas escolhidas, uma tabela vazia ou um erro;
- o spec de ecrã **`tests/e2e/specs/t1838-e1291-recrutamento.spec.ts`**, a 1440 e a 390 px, **só no estado com tabela**.

- **R1** O topo é claro e não usa o `BannerTopo`. Tem um h1 só, "Seja avaliador credenciado", a frase de hoje letra a letra (P1), a foto do acervo (o ficheiro existe e o `alt` tem 10 ou mais caracteres) e o botão `pedir-credenciamento` cheio no topo. É a E52 reescrita, declarada.
- **R2** "Como funciona": 4 cartões, cada um com o título e a descrição de hoje, letra a letra. As colunas são 4 no desktop e 2 no celular, nunca 3.
- **R3** Cada foto dos cartões existe em `public/`, nenhuma se repete e cada uma tem `alt`.
- **R4** Os preços vêm só da tabela. Na fonte da página não há nenhum `R$` literal nem número de preço; a secção chama `tabelaPublicaDePrecos` e `quadroDePreco`.
- **R5** Com tabela:
  - **renderização:** banco falso com os 3 portes de uma cidade do mapa, com valores diferentes de 150, 250 e 350 (para provar a origem): `recrutamento-precos` mostra os 3 valores, os 3 rótulos da main e a frase "Você define o seu valor e o seu prazo";
  - **ecrã (t1838):** o spec lê pelo cliente admin os valores vigentes de Uberlândia no laboratório e exige-os no quadro `data-cidade="uberlandia"`, com o título "Valores de referência em Uberlândia". Não semeia linhas em Uberlândia: a cidade é partilhada (a massa 0271 lê o seu preço) e uma linha nova mudaria o valor vigente para os outros specs. **O t1838 tem de correr no laboratório e passar; um salto não conta como verde** (exigência de mordida da Pista 3, ORDEM-DUET-1705). Por isso o spec **não tem `test.skip`**: a pré-condição (pelo menos um porte de Uberlândia em vigor no laboratório, lido pelo cliente admin) é uma asserção, e a falta dela deixa o spec vermelho com a mensagem escrita, em vez de o saltar.
- **R6** Sem tabela, **só na renderização** (D-B): com a tabela vazia e com a leitura a falhar no banco falso, `recrutamento-precos` não existe e a página renderiza o resto (topo, cartões, requisitos, pagamento, faixa). O estado não existe no laboratório, porque a tabela de lá tem sempre linhas.
- **R7** Os 5 requisitos, letra a letra, pela ordem do código.
- **R8** A E686 inteira, verde e sem tocar.
- **R9** A t314 e a t2055 verdes, com `recrutamento-pagamento` sem `R$`.
- **R10** Um só botão cheio **dentro de `recrutamento-avaliador`** (nota 4). O botão da faixa é `inverse`. Sem rolagem lateral a 390 px.
- **R11** A chave E563 não entra: a página não importa `PRECOS_VISIVEL`.
- **Y2 (página dinâmica, v5)** Trava estática sobre a fonte sem comentários (`fonteSemComentarios`) de `src/app/(public)/parceiros/avaliadores/page.tsx`: exige exatamente uma linha `export const dynamic = "force-dynamic";` e nenhum `export const revalidate` nem `generateStaticParams`. Sem esta linha, a página seria gerada no build, com os preços desse momento, e nenhuma outra trava cairia.
- **Emenda da ORDEM-DUET-1667** (reconciliação da Pista 3), com a forma da v4:
  - **Z1** A linha do escudo ("Identidade verificada pela Viva", `TEXTO_IDENTIDADE_VERIFICADA`, `vitrine-avaliadores.ts:179`, com o ícone `ShieldCheck`) não aparece **fora** de `recrutamento-requisitos`: zero ocorrências da frase e zero `ShieldCheck` fora; dentro, o requisito fica letra a letra (R7). Na fonte estática, a página não importa `TEXTO_IDENTIDADE_VERIFICADA` nem `ShieldCheck`.
  - **Z2 (forma do D-A), na renderização com banco falso e na função pura que monta os quadros:**
    - uma linha com `vigente_desde` no futuro não aparece;
    - um porte com uma linha antiga e outra mais nova, ambas já vigentes: aparece só o valor da mais nova;
    - uma cidade com todas as linhas no futuro não tem quadro;
    - linhas da mesma cidade gravadas com e sem acento dão um quadro só;
    - dois quadros por ordem alfabética, com a cidade que vem depois semeada primeiro (para não passar pela ordem de inserção). Como o mapa de produção tem só Uberlândia, a ordem prova-se na **função pura que monta os quadros**, que recebe o leitor da grafia por parâmetro; a página passa-lhe `grafiaConhecida`, e o teste passa um leitor com duas cidades. Uma trava estática exige que a página passe exatamente `grafiaConhecida`.
    - A especificação **deixa de falar em "vigência terminada"**: a tabela não tem data de fim.
  - **Z3** O botão da faixa (`pedir-credenciamento-faixa`) leva ao mesmo destino que o do topo (`pedir-credenciamento`), `/dashboard/parceiro/avaliacao`. O t1838 confere o `href` dos dois e segue o clique do da faixa a 390 px.
  - **Z4 (nome da cidade, ponto novo do coordenador), na renderização com banco falso:**
    - semeia "Uberlandia" (sem acento, como na produção) e exige "Valores de referência em Uberlândia" no ecrã, e nenhum "Uberlandia" no HTML;
    - semeia uma cidade fora do mapa com porte vigente: o quadro dela não aparece, o nome gravado não está no HTML, e o `console.warn` com o prefixo `[E1291]` é chamado uma vez com esse nome;
    - **Y1 (caso misto, v5):** a cidade fora do mapa e "Uberlandia" semeiam-se **no mesmo render**: `recrutamento-precos` existe, com o quadro de Uberlândia ("Valores de referência em Uberlândia" e os seus valores) e sem o quadro da outra cidade (nem o nome gravado, nem os valores dela no HTML), e o `console.warn` `[E1291]` é chamado uma vez, só para a outra cidade. A cidade fora do mapa semeia-se **primeiro**, para que um mutante que pare no primeiro grupo também caia;
    - estático: a página usa `grafiaConhecida` de `src/lib/cidades.ts` e não declara um mapa de nomes próprio.
- **V1** Comparação visual com os dois mockups a 1440 e a 390 px: a estrutura e a ordem das secções. A foto, os textos que não foram aprovados e os valores não contam como diferença. **Limite declarado (D-B):** se o laboratório tiver quadros a mais de cidades de teste, não contam como diferença; com o mapa de nomes, as cidades com sufixo dos specs já não aparecem, por isso o esperado é um só quadro (Uberlândia). É a mordida da Pista 3.

**Mutantes, um a um, sobre a cabeça commitada:**
- um valor escrito na página;
- a secção dos preços aparece sem tabela (R6);
- um cartão com 3 colunas;
- um requisito encurtado;
- a frase da E686 tirada de baixo dos valores;
- a secção dos preços dentro de `recrutamento-pagamento`;
- dois botões cheios dentro de `recrutamento-avaliador`;
- (Z1) a linha do escudo volta fora dos requisitos;
- (Z1, a outra face) a frase sai também de dentro dos requisitos — a t314 e o R7 têm de o matar;
- (Z2) as cidades pela ordem de inserção;
- (Z2) o filtro da vigência é tirado — tem de cair na linha futura. **Entra em dois sítios (v5):** na função partilhada `precoVigente` (`src/lib/vistoria/regras.ts:98`, o `Date.parse(l.vigenteDesde) <= t`), onde a Pista 3 morde a fronteira do hoje, **e** na função nova que monta os quadros, se ela filtrar a vigência por conta própria (por exemplo, para decidir se a cidade tem quadro). Se a função nova delega tudo em `quadroDePreco`/`precoVigente`, o PR diz isso e o mutante corre só no ponto partilhado;
- (Z2) aparece a linha antiga em vez da mais nova — tem de cair no porte com as duas linhas;
- (Z2) agrupar pelo nome gravado em vez de `chaveCidade` — tem de cair nas linhas com e sem acento;
- (Z3) o botão da faixa leva a outro destino, por exemplo `/parceiros/cadastro`;
- (Z4) o título mostra o nome gravado — tem de cair em "Uberlandia" → "Uberlândia";
- (Z4, o mutante dirigido da Pista 3, ORDEM-DUET-1704) a construção usa só a função da grafia (`grafiaDaCidade`, que devolve o nome gravado quando a cidade não está no mapa) em vez da pertença ao mapa — tem de cair na cidade fora do mapa (o quadro e o nome gravado aparecem, a linha de diagnóstico falta);
- (Z4) sem a linha de diagnóstico;
- (Y1) uma cidade fora do mapa esconde a secção inteira — tem de cair no caso misto;
- (Y2) a linha `export const dynamic = "force-dynamic"` é tirada (ou trocada por `revalidate`) — tem de cair na trava estática.

**Asserções a declarar no PR:** a E52, reescrita, e o comentário da 62-B3.

**Limites a declarar no PR:** o estado sem tabela prova-se só na renderização (D-B); o t1838 lê os valores de Uberlândia do laboratório em vez de os semear (e falha, sem saltar, se não houver nenhum em vigor); a V1 não conta quadros a mais de cidades de teste.

## 7. Pontos — DECIDIDOS
- **P1: NÃO.** Fica a frase de hoje, com "vistoriado".
- **P2: aprovado.** "Valores de referência em {cidade}", com a cidade pela grafia do mapa (v4).
- **P3: NÃO.** Os 5 requisitos ficam com as frases do código.
- **P4: NÃO.** Fica o texto de hoje, e o E686 fica protegido.
- **P5: aprovado.** "Faça parte da rede de avaliadores da Viva".
- **F1: como decidido.** A página de recrutamento não tem a linha do escudo (Z1), e o perfil do avaliador mantém a sua.
- **D-A: aceite** (coordenador, 03/12). Z2 na forma nova.
- **D-B: aceite** (coordenador, 03/12). R6 só na renderização; t1838 só com tabela; limite da V1.
- **Nome da cidade: decidido** (coordenador, 03/12). Mapa existente, sem quadro e com diagnóstico para a cidade fora do mapa, Z4.
- **Notas de construção 1–4: aceites** (coordenador, 03/12). A nota 5 (linha 286) estava errada: a main `15c83982b` tem o comentário em `actions.ts:289`, como a v3 dizia; fica retirada.

Travas dos textos decididos: o R5 confere o título P2 com "Uberlândia", o Z2 confere os dois títulos (um por cidade) na função pura, o Z4 confere a grafia. O R10 e o Z3 conferem o título P5 na faixa. A frase de hoje do topo (P1) fica conferida letra a letra no R1.

## 8. Ordem de construção
1. Ramo a partir da main.
2. Commit vermelho com R1–R11, Z1–Z4, Y1 e Y2 (a E52 reescrita entra declarada).
3. `grafiaConhecida` em `src/lib/cidades.ts`, sobre o mapa existente.
4. A leitura `tabelaPublicaDePrecos` e a função pura que monta os quadros.
5. A página: topo, cartões, preços, requisitos e pagamento, faixa.
6. O spec t1838.
7. Os mutantes.
8. O PR em draft, com as asserções e os limites declarados.
9. Os três portões.
10. A mordida da Pista 3: V1 a 1440 e a 390 px.
11. PRONTO, com a saída colada.
