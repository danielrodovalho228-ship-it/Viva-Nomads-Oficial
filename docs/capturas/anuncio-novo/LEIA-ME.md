# Página nova do anúncio: as referências da fidelidade

`referencia-390.png` e `referencia-1280.png` são as referências da t9612. Ela compara a página nova real (a rota do
laboratório `/laboratorio/prototipos/anuncio/<largura>`, com o `AnuncioNovo` e os dados do exemplo UBE-003) com estas
imagens, a 390 e a 1280, com tolerância de 0,5%. O método é o da tela 6 do check-in (t2487).

Origem: o mockup `pagina-anuncio-ube003-completa-{celular,desktop}-17-12.html` do ramo `mockups`, commit 61b432542.

## 390: o script `referencia-celular.mjs`

Decisão do coordenador de 18/12, opção (A). O ecrã do telefone do mockup tem 356 px. A referência alarga-o para 390,
por um script e não à mão, com quatro cercas:

1. **O script faz só quatro operações** (`OPERACOES`):
   - alargar o ecrã para 390 px;
   - juntar os ecrãs da página numa só coluna;
   - deixar o cabeçalho e a barra de baixo uma vez cada;
   - tirar as etiquetas e os contornos «melhoria».

   Quem o voltar a correr obtém a mesma referência.
2. **O script prova que só mexeu na moldura.**
   - Tira a impressão do conteúdo antes e depois: cada elemento, pela ordem, com o texto, o estilo em linha, a imagem (o
     SVG inteiro) e as medidas internas computadas.
   - Falha se um texto, uma imagem, uma medida interna ou a ordem mudar, e também se a folha de estilo do mockup mudar ou
     se aparecer CSS fora de `CSS_PERMITIDO`.
   - O que alterou fica em `referencia-390.json` (`alterados`): 340 elementos do conteúdo, iguais antes e depois.
   - A parte pura (`verificarSoMoldura`) tem testes em `tests/laboratorio/referencia-anuncio-novo.test.ts`, com os
     mutantes de texto, imagem, medida, ordem, quantidade e CSS.
3. **O alargamento reflui o texto, e isso é esperado.**
   - As medidas comparam-se pelo valor computado e não pelo usado: `margin-left:auto` continua `auto` e não conta como
     mudança.
   - As peças de largura fixa ficam como estão e são registadas em `referencia-390.json` (`larguraFixa`). São os dois
     botões redondos da galeria (34 px). O botão «Pedir para morar» da barra de baixo (`white-space:nowrap`) tem a
     largura do texto e, com a Inter, deixou de ser a de antes, por isso já não conta como peça fixa.
4. **A referência de 1280** (cerca corrigida pelo coordenador nas respostas às dúvidas, 18/12) passa pelo mesmo script,
   mas só para tirar as anotações «melhoria» e com a letra como condição da captura (`gerarReferenciaComputador`,
   `OPERACOES_COMPUTADOR`). Não se alarga nem se junta nada: a página de 1120 px fica como está, e o script falha se a
   largura dela mudar.

### Os ecrãs juntados

São os dois que o mockup chama «A página, parte 1» e «A página, parte 2». Os outros telefones do mockup são estados e
variantes, não a página, por isso não entram:
- o que abre;
- os cenários do perto;
- o pedido;
- o mapa;
- a pergunta;
- a isca deslogada, que está fora por decisão;
- o logado.

## Condições da captura (fora do mockup)

- **A letra é a Inter da casa** (`src/app/fonts`), como na tela 6. Resposta do coordenador à dúvida 2.
  - Troca-se só a família (`CSS_DA_LETRA`). O tamanho, a altura da linha, o peso e o espaçamento das letras do mockup
    ficam como estão.
  - O script confere isto de duas formas:
    - a lista das propriedades do texto comparadas antes e depois tem tudo menos a família;
    - uma linha do CSS da letra que declare outra coisa é recusada (`linhaDaLetraValida`).
  - Os mutantes que mudam o tamanho de letra, o peso, a altura da linha ou o espaçamento fazem o script falhar nas duas
    larguras.
  - Quando os mockups passarem a usar a Inter, a troca deixa de ser precisa.
- O recorte começa num píxel inteiro, como na t2488.
- As referências geram-se só no laboratório: no workflow «Linhas de base visuais», com a opção «Refazer só as capturas
  da página nova do anúncio». A t9613 corre na imagem oficial do Playwright, a mesma da prévia. Nunca se geram na
  máquina de quem constrói.
- As imagens saem no artefacto `linhas-de-base-<run>` e no ramo `linhas-de-base-evidencia`, e copiam-se para esta pasta
  num commit.

## Zonas tapadas na t9612

**A moldura do telefone** (resposta do coordenador à dúvida 4: tapa-se, não se tira). A t9613 regista estas zonas em
`referencia-390.json` (`zonasDaMoldura`), e a t9612 lê-as de lá:
- a barra de estado (9:41), com a ilha;
- os quatro cantos redondos do ecrã.

**Os dados e as regras decididas.** A t9612 tapa os elementos com `data-fidelidade="tapar"`, nas duas larguras:
- **As fotos da galeria:** vêm das peças da Code 7.
- **O que diverge por regra decidida:** a A21, o selo do documento, a média só a partir de 5 avaliações, a A20, a
  REGRA_CAUCAO e a ausência de «Agendar visita». Cada zona fica registada aqui quando entrar.

## Medida por bloco (decisão do coordenador de 18/12, opção A)

O mapa dos blocos está em `src/lib/anuncio/blocos-do-anuncio.ts`. Cada bloco tem o mesmo id na página (`data-bloco`)
e no mockup (um seletor, ou o cartão pelo título). A medida está em `src/lib/anuncio/fidelidade-por-bloco.ts`. As
cercas:
1. Os blocos cobrem a página inteira: a soma é pelo menos 95% da área.
2. Em cada bloco, a zona tapada é no máximo 25% da área. Acima disso, o bloco mede-se pela estrutura (ordem dos
   elementos, espaços, tamanhos de letra), e esta secção diz porquê.
3. Cada zona tapada tem uma razão de um destes três tipos: dados do exemplo, regra decidida ou nota de desenho.
4. A ordem dos blocos de cima para baixo é a do mockup. O espaço entre blocos vizinhos fica a ±4 px do mockup.
5. Cada bloco aprovado fica preso por teste (`BLOCOS_APROVADOS`). A aproximação vai em PRs por grupos de blocos, cada um
   com mordida da Pista 3.

**A cobertura conta o fundo limpo.** As caixas dos blocos deixam de fora as margens e os intervalos entre blocos. No
mockup, só as caixas cobrem 89% da área a 390 e 70% a 1280. Esse resto é fundo, e conta como coberto píxel a píxel, só
onde tem a cor do fundo (`FUNDO`: #f4f7f8 a 390, branco a 1280), com um limiar estrito (`LIMIAR_DO_FUNDO` = 6, a soma
das diferenças dos três canais). Conteúdo sem `data-bloco` fora dos blocos não é fundo: baixa a cobertura e a t9612
falha. Com 30, o branco de um cartão (26 de #f4f7f8) passava por fundo, e a medida de base da corrida 50266478343
mostrou-o. Com 6, as referências ficam a 97,5% (390) e 99,6% (1280). Esta leitura está nas Dúvidas do PR.

**Os blocos ainda não aprovados medem-se e relatam-se.** A t9612 anota o resultado de cada bloco e do arranjo. Com
`GUARDAR_QUADRO_ANUNCIO_NOVO=1`, guarda também `medida-<largura>.json`. Só os blocos de `BLOCOS_APROVADOS`, e o arranjo
entre eles, fazem a t9612 falhar.

Os dados do exemplo UBE-003 não mudam: os dados do produto estão certos, e os números do mockup eram ilustração.

**O cabeçalho é moldura, nas duas larguras.** É comum a todas as páginas e não é do anúncio. A resposta do
coordenador falou da 390. A 1280 segue a leitura mais conservadora, o mesmo cabeçalho do site, e está nas Dúvidas do PR.

### Notas de desenho (tipo 3)

São texto do designer escrito como se fosse página. Na referência tapa-se o elemento de texto que contém o trecho. A
lista vai para quem desenha os mockups:

| Bloco | Larguras | Trecho | Porquê |
|---|---|---|---|
| regras | 390, 1280 | Acaba a contradição | explica a melhoria do mockup |
| bom-saber | 390 | Fechado, cada tema resume-se | descreve o comportamento e as outras telas |
| nivel | 390 | Fechado, o bloco fica curto | descreve o comportamento e as outras telas |
| incluso | 390, 1280 | A lista completa abre aqui | comenta o tamanho da lista num imóvel completo |
| perto | 1280 | Neste imóvel é só isto | remete para a página e explica a regra |
| trabalho | 390, 1280 | Mesa, cadeira e silêncio são exemplo | diz que o conteúdo do cartão é exemplo |
| cabeca (390), preco (1280) | 390, 1280 | A divisão é exemplo neste anúncio | diz que a divisão dos custos é exemplo |
| outros | 390, 1280 | Cartões de exemplo | diz que os cartões são de exemplo |

A nota «A divisão é exemplo…» partilha o parágrafo com texto da página («Todos os custos à vista…»). Esse texto fica
tapado com ela.

### Zonas de dados (tipo 1) e de regra (tipo 2) — grupo 1, topo da 390

Na referência tapa-se o elemento de texto que contém o trecho, procurado só dentro do seu bloco. Com «linha», tapa-se a
linha inteira: o rótulo e o valor (custos e regras) ou o item com a sua explicação (trabalho, «Ver tudo o que tem»). Lista em `ZONAS_DA_REFERENCIA` (`src/lib/anuncio/blocos-do-anuncio.ts`):

| Bloco | Tipo | Trecho | Linha | Porquê |
|---|---|---|---|---|
| cabeca | regra | 4,5 | não | a média só aparece a partir de 5 avaliações; o exemplo tem 2 |
| cabeca | dados | Aluguel | sim | a divisão do mês do mockup é ilustração; a da página vem do cadastro (composicaoDeCustos) |
| cabeca | dados | Condomínio | sim | idem |
| cabeca | dados | Contas (valor fixo por mês) | sim | idem |
| cabeca | dados | Limpeza de preparo | sim | as limpezas únicas do mockup são ilustração; as da página vêm do cadastro |
| cabeca | regra | Caução (devolvida na saída) | sim | a caução segue a REGRA_CAUCAO, não um valor |
| cabeca | regra | Guardada na Viva durante a estadia | não | a caução segue a REGRA_CAUCAO; a página não afirma onde fica guardada |
| destaques | dados | Quintal amplo | não | os destaques do mockup são ilustração; os da página vêm do cadastro (destaquesDoImovel) — grupo 2 |
| destaques | dados | Vaga de garagem | não | idem |
| destaques | dados | Ar-condicionado | não | idem |
| localizacao | dados | Tibery, Uberlândia (MG) | não | o lugar vem do cadastro (bairro e cidade), sem a UF — grupo 2 |
| caminho | regra | Envie o pedido | não | os passos do mockup são outros; os da página vêm de PASSOS_MORADOR (E530) — grupo 3 |
| caminho | regra | combinam os detalhes | não | idem |
| caminho | regra | Assinem o contrato | não | idem |
| caminho | regra | Receba as chaves | não | idem |
| incluso | dados | Mobiliada e equipada | não | as comodidades do mockup são ilustração; as da página vêm do cadastro (comodidades) — grupo 4 |
| incluso | dados | Máquina de lavar e secar | não | idem |
| incluso | dados | Cozinha equipada | não | idem |
| incluso | dados | Ar-condicionado | não | idem |
| incluso | dados | Churrasqueira e quintal | não | idem |
| incluso | dados | Ver tudo o que tem | sim | o botão só aparece quando a lista passa das principais (LIMITE_PRINCIPAIS); a do exemplo não passa |
| incluso | dados | Lava-louças · TV | não | o que não tem vem do cadastro (comodidadesQueNaoTem), não da ilustração do mockup |
| trabalho | dados | Internet de 100 Mbps | sim | os itens de trabalho do mockup são exemplo (a nota do cartão o diz); os da página vêm do cadastro |
| trabalho | dados | Mesa de trabalho dedicada | sim | idem |
| trabalho | dados | Cadeira confortável | sim | idem |
| trabalho | dados | Silêncio para trabalhar | sim | idem |
| regras | dados | Duração | sim | as regras do mockup são ilustração; as da página vêm do cadastro (regrasDaEstadia) |
| regras | dados | Pets | sim | idem |
| regras | dados | Crianças | sim | idem |
| regras | dados | Silêncio | sim | idem |
| bom-saber | regra | O pagamento é feito dentro da Viva | não | a Viva não toca no dinheiro do aluguel: o valor do mês vai direto ao proprietário — grupo 5 |
| bom-saber | regra | Urgente: resposta em até 4 h | não | o resumo da manutenção vem dos prazos da casa, com as três etapas; o mockup encurta-o |
| privacidade | dados | Sem câmeras no interior | não | as linhas de privacidade do mockup são exemplo; as da página vêm do que o anunciante declarou (linhasPrivacidadePublica) |
| privacidade | dados | Câmeras externas: portaria do condomínio | não | idem |
| privacidade | dados | Acesso: chave | não | idem |
| avaliacoes | dados | mar. 2026 | não | as avaliações do mockup são ilustração; as da página vêm do exemplo (exemplo-proprietarios), com o nome, a data e a estadia num cabeçalho à parte — grupo 6 |
| avaliacoes | dados | Que bom que a mudança | não | idem |
| avaliacoes | dados | out. 2025 | não | idem |
| avaliacoes | regra | Ver todas as avaliações | sim | com duas avaliações não há outras para abrir: «Ver todas as avaliações» só aparece com mais de duas (maisRecentesPrimeiro) |
| avaliacoes | regra | Avaliações de estadias verificadas | não | a página diz como se avalia: «Escrever avaliação» fica desativado até uma estadia verificada |
| proprietario | dados | Uberlândia (MG) | não | o perfil do mockup é ilustração; o da página vem de proprietarioDoExemplo, no mesmo cartão da página de hoje |
| proprietario | dados | 5 imóveis na Viva | não | idem |
| proprietario | dados | E-mail confirmado | não | idem |
| proprietario | dados | Tempo na Viva | não | idem |
| proprietario | regra | Fazer uma pergunta | sim | o exemplo não tem botão de mensagem; «Fazer uma pergunta» com a CAF é uma promessa nova do mockup, que fica nas Dúvidas |
| proprietario | regra | Só com sessão iniciada | não | idem |
| outros | dados | Santa Mônica | sim | os cartões do mockup são exemplo; os da página vêm da busca (dados.similar), no mesmo cartão da busca |
| outros | dados | Tibery | sim | idem |
| barra | dados | R$ 4.100/mês | não | o preço do mockup partilha a caixa com a frase do pedido; o da página vem do cadastro (barraFixaImovel) |
| barra | regra | Enviar o pedido | não | no anúncio de exemplo não se pede: a barra leva a faixa do exemplo e a saída para os imóveis reais (E694, E1294) |
| barra | regra | Pedir para morar | não | idem |

### Zonas tapadas da página

Na página, as zonas são os `data-fidelidade="tapar"`, com `data-fidelidade-tipo` e `data-fidelidade-razao`. As razões
vêm todas de `RAZOES_DA_PAGINA` (a trava não deixa escrever outra no componente):

| Chave | Tipo | Razão |
|---|---|---|
| fotos | dados | as fotos do exemplo; as reais vêm das peças da Code 7 (#4856) |
| divisaoDoMes | dados | a divisão do mês vem do cadastro (composicaoDeCustos), não da ilustração do mockup |
| limpezas | dados | as limpezas únicas vêm do cadastro, não da ilustração do mockup |
| contas | dados | as contas medidas à parte são dado do cadastro, que o mockup não tem |
| caucao | regra | a caução segue a REGRA_CAUCAO, não um valor |
| nota | nota | par da nota de desenho do mockup, que partilha o parágrafo |
| destaques | dados | os destaques vêm do cadastro (destaquesDoImovel), não da ilustração do mockup |
| local | dados | o lugar vem do cadastro (bairro e cidade), sem a UF do mockup |
| caminho | regra | os passos vêm de PASSOS_MORADOR, a mesma fonte do Como funciona, com o link do passo a passo (E530) |
| incluso | dados | o que tem e o que não tem vêm do cadastro (comodidades), não da ilustração do mockup |
| trabalho | dados | a internet, os itens de trabalho e os espaços na região vêm do cadastro; os do mockup são exemplo |
| regras | dados | as regras vêm do cadastro (regrasDaEstadia), uma vez só |
| bomSaber | regra | os resumos da caução e da manutenção seguem as regras da casa: a Viva não toca no dinheiro do aluguel, e a manutenção tem as três etapas (4 h, 24 h e 72 h) |
| privacidade | dados | as linhas vêm do que o anunciante declarou (linhasPrivacidadePublica), não do exemplo do mockup |
| avaliacoes | dados | as avaliações e a média vêm das avaliações do exemplo (exemplo-proprietarios), não da ilustração do mockup |
| avaliacoesExemplo | regra | o anúncio de exemplo leva sempre o selo e o aviso (prompt 9), o «Como funcionam as avaliações» (61-A) e o «Escrever avaliação» desativado até uma estadia verificada |
| proprietario | dados | o perfil (nome, cidade, nota, selos, tempo na Viva, números e quem opera) vem de proprietarioDoExemplo ou do perfil, não da ilustração do mockup |
| proprietarioExemplo | regra | o exemplo leva o selo e o aviso e não tem botão de mensagem: nos reais a conversa é pelo chat da Viva; telefone, e-mail e redes sociais nunca são trocados |
| outros | dados | os imóveis parecidos vêm da busca (dados.similar), no mesmo cartão da busca |
| barra | dados | o preço do mês, o total da estadia mínima e o link da caução vêm do cadastro (barraFixaImovel) |
| barraExemplo | regra | no anúncio de exemplo não se pede: a barra leva a faixa do exemplo e a saída para os imóveis reais (E694, E1294) |

A galeria tapa-se inteira (as fotos são dados), mas o contador de fotos continua a medir-se pela estrutura: uma zona que é
o próprio bloco tapa os píxeis e não tira textos.

Na barra de baixo do mockup, o preço («R$ 4.100/mês») é o texto da caixa que tem por baixo a frase do pedido; o centro da
caixa cai na frase. Por isso o preço tapa-se como dados, e a barra do exemplo fica toda tapada: no exemplo não se pede,
e a barra mede-se pelo lugar (o arranjo: 28 px depois do último cartão). No quadro do lab, a 390, a página reserva por
baixo a altura da barra fixa e 18 px (`EA.prototipo390`), como o .scr do mockup, onde a .bb vem depois do conteúdo.

Na medida pela estrutura (cerca 2), os textos cujo centro cai numa zona tapada saem da comparação, dos dois lados: os da
referência pelas zonas da referência, os da página pelos `tapar` de dentro do bloco. O espaço antes do texto que vem
depois de um texto tirado não se compara. Os ícones de letra (♡, ★: texto sem letra nem algarismo) não contam como texto.

## As imagens desta pasta

Saíram da corrida 50260946213 do laboratório (commit 9b92d4ec6, ramo `claude/anuncio-novo-fatia4`), com a t9613 a
passar, com a Inter e com a 1280 sem as anotações:
- `referencia-390.png`: 390 × 5911;
- `referencia-1280.png`: 1120 × 4542.

Os `referencia-*.json` com as caixas dos blocos, os textos (com a caixa de cada um) e as zonas (`blocos`,
`zonasDaReferencia`: as notas de desenho e as zonas de dados e de regra) saíram da corrida 50279295807 (commit
d3a72d2b8, grupo 1). As imagens dessa corrida saíram iguais byte a byte às desta pasta: a leitura dos blocos não mexe
no mockup. O `referencia-390.json` com as zonas do grupo 2 (os destaques e o lugar) vem da corrida 50306639454
(commit 0b0ccdd1f); a imagem saiu igual. Com as do grupo 4 (as comodidades, os itens de trabalho e as regras do mockup), vem da corrida
50338979401 (commit 2d42e98ba); a imagem da 390 saiu igual. Com as do grupo 5 (o Bom saber e a Privacidade), vem da corrida 50366873324 (commit
88dfab5d5); a imagem da 390 saiu igual. Com as do grupo 6 (as avaliações, o perfil, os parecidos e a barra do mockup), vem da corrida 50400463106 (commit ada7f97bd). A geração anterior dos JSON, sem as zonas de dados e de regra, era da corrida 50266478343 (commit b9da77ecb).

A primeira geração, da corrida 50258049073, tinha a letra do mockup e a 1280 com as anotações. Foi substituída.
