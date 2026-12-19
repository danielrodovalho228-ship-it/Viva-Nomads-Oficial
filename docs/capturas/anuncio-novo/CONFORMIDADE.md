# Página nova do anúncio: levantamento de conformidade com o mockup

Este levantamento é a base da sequência da página do imóvel. As curas entram depois, fatia a fatia, cada uma com o seu PR
e a mordida da Pista 3. Quando uma cura entra, o defeito sai desta lista e o bloco entra em `BLOCOS_APROVADOS`.

## As fontes

- **O mockup:** `pagina-anuncio-ube003-completa-{celular,desktop}-17-12.html`, ramo `mockups`, commit 61b432542 (as
  referências `referencia-{390,1280}.png` desta pasta).
- **A página:** a rota do laboratório `/laboratorio/prototipos/anuncio/<largura>`, com o `AnuncioNovo` e os dados do
  exemplo UBE-003, na `main` 277fe211b (grupos 1 a 6 fundidos).
- **A medida:** a t9612 com `GUARDAR_QUADRO_ANUNCIO_NOVO=1`, na corrida 50401773764 das «Linhas de base visuais»
  (artefacto `linhas-de-base-50401773764`: `quadro-<largura>.png` e `medida-<largura>.json`). Desde essa corrida, só o
  DA-2 mexeu em `src/lib/anuncio`, num comentário de `pagina-nova.ts`, sem mudar a página.
- **O olho:** cada bloco foi visto lado a lado, o recorte do mockup e o da página, nas duas larguras.

## O estado da medida

- **390:** 16 dos 19 blocos do anúncio estão aprovados. Falham três:
  - o perto: 362×739 na página, 362×364 no mockup;
  - a disponibilidade: 362×1078 na página, 362×429 no mockup;
  - o nível: 362×334 na página, 362×278 no mockup.

  O arranjo tem um espaço fora: do bom saber ao nível, 12 px na página e 32 px no mockup.
- **1280:** nenhum bloco está aprovado. Só a faixa passa por píxeis. O arranjo tem três problemas:
  - o proprietário está na coluna principal;
  - do fim das avaliações aos outros imóveis vão 722 px, contra 22 no mockup;
  - do preço ao proprietário vão 4003 px, contra 16 no mockup.

## Os defeitos

Cada defeito tem a largura, o bloco (o `data-bloco` de `blocos-do-anuncio.ts`, ou `arranjo`), o que o mockup mostra e o
que a página faz hoje. Os números do exemplo (preços, datas, quantidades) são dados e não contam como defeito: o
defeito é a forma.

| Id | Largura | Bloco | O mockup mostra | A página faz hoje |
|---|---|---|---|---|
| CA-1 | 390 | `perto` | O cartão «O que tem por perto» começa logo pelos motivos, sem mapa nem título «Localização» (a Localização fica no cartão de cima). | O cartão repete a Localização inteira: o título «Localização», o mapa da zona, a legenda do círculo e o texto do endereço aproximado. A página mostra o título e o mapa duas vezes seguidas. |
| CA-2 | 390 | `perto` | Os motivos vêm do perfil: a linha «Os seus motivos, até 3: Relocação corporativa · Trabalho remoto · Mudança familiar», a lista «Para o seu motivo: relocação corporativa» numa linha corrida de distâncias, e dois abridores, «Ver perto dos outros motivos» e «Ver tudo o que tem por perto». | Mostra a caixa verde «O que há perto», o seletor «Qual é o motivo da estadia?» (guardado neste aparelho), o grupo «Trabalho e serviços» com o cartão «Coworking Tibery a 1,8 km» e a nota das distâncias. Não há abridores dos outros motivos nem do resto. |
| CA-3 | 390 | `disponibilidade` | Dois meses pequenos lado a lado (dezembro e fevereiro), com células de texto de 13 px, no cartão de 429 px. | Dois meses grandes, um por baixo do outro, com células de 40 px em caixas, no cartão de 1078 px. |
| CA-4 | 390 | `disponibilidade` | Um período já marcado no calendário e a linha «11 de dezembro a 10 de fevereiro: 62 dias.», seguida da trava (30 a 180 dias) e do mínimo do imóvel (60 dias) no mesmo parágrafo. | Nenhum período marcado e nenhuma linha com os dias do período. A trava aparece à parte, como «Estadia de 60 a 180 dias.», por baixo do título. |
| CA-5 | 390 | `disponibilidade` | Título `.sec` (16,5 px, 800) sem ícone; por baixo dos meses só «Ver mais meses». | Ícone de calendário e título maior. Por baixo de «Ver mais meses» há ainda uma legenda de cinco estados (disponível, selecionado, ocupado, bloqueado, hoje) e um parágrafo sobre as datas, que o mockup não tem. |
| CA-6 | 390 | `nivel` | Título «Nível Essencial» sem ícone. A frase termina em «Você confere cada um na entrada.» e há dois abridores seguidos: «Como funcionam os níveis» e «Os 12 itens do padrão mínimo» («Os nomes de cada item, sem o texto corrido»). | Ícone de medalha ao lado do título e sem a frase «Você confere cada um na entrada.». Entre os abridores há uma linha a mais com escudo, «Padrão mínimo da Viva: confirmado pelo proprietário». O segundo abridor diz «O que todo imóvel da Viva tem, item a item». |
| CA-7 | 390 | `arranjo` | 32 px entre o cartão do Bom saber e o do Nível. | 12 px, como entre os outros cartões. Ver as Dúvidas do PR: os 32 px podem ser o lugar de uma etiqueta «melhoria» tirada. |
| CA-8 | 390 | `outros` | Dois cartões por linha com o título inteiro, em duas linhas se for preciso («Apartamento 2 quartos»), o bairro e o preço. | Os cartões da busca cortam o lugar e o título com reticências («Studio em Cen…», «Imóvel mobiliad…»), e o preço parte-se em duas linhas («por 1 / mês»). |
| CA-9 | 390 | `outros` | As fotos dos cartões não levam nada por cima. | No primeiro cartão, o selo «Essencial» fica por baixo do botão «Comparar», e lê-se só metade dele. |
| CA-10 | 390 | `destaques` | Cada destaque numa só linha, com ícone e nome (173 px). | Cada destaque tem uma segunda linha («Internet», «100 Mbps informados»), e o cartão cresce para 206 px. A estrutura passa porque a lista está tapada como dados, mas a forma de duas linhas é do componente, não dos dados. |
| CA-11 | 390 | `regras` | Onde mora o pets: a informação dos pets é uma linha do cartão «Regras da estadia» («Pets», com o valor à direita), junto das outras regras. | A informação dos pets não está no cartão das regras: aparece como «Aceita pets» nas comodidades de «O imóvel e o que está incluso». O defeito é só a posição (decisão do coordenador). As diferenças de texto e de valor das regras do exemplo são dados: estão tapadas e registadas em `ZONAS_DA_REFERENCIA` (Duração, Pets, Crianças e Silêncio) e não contam. |
| CA-12 | 1280 | `cabeca` | Título, nota, meta e selos com respiro entre as linhas (118 px). | As duas linhas da meta ficam coladas, sem respiro (110 px). |
| CA-13 | 1280 | `galeria` | A grelha de fotos com 388 px de altura, só com os botões de partilhar e guardar. | A grelha tem 480 px de altura e leva por cima os textos «+3 mais» e «Ver todas as fotos». |
| CA-14 | 1280 | `sobre` | O cartão tem 111 px de altura. | O cartão tem 112 px de altura (1 px a mais, da linha do texto). |
| CA-15 | 1280 | `destaques` | Lista vertical, um destaque por linha, com ícone e nome (179 px). | Três colunas lado a lado, cada destaque com uma segunda linha (103 px). |
| CA-16 | 1280 | `localizacao` | O mapa da zona com a legenda dentro do cartão da Localização, por cima do texto do endereço (337 px). | O cartão não tem mapa a 1280 (`EA.mapa` é `md:hidden`), só o lugar e o texto (152 px). O mapa grande aparece no cartão de baixo. |
| CA-17 | 1280 | `perto` | «O que tem por perto» curto (153 px): o rótulo «TRABALHO» e a linha «Coworking Tibery a 1,8 km». | Repete a Localização com título 24 px, o mapa grande e o texto do endereço. Depois vêm a caixa verde, o seletor do motivo e o grupo «Trabalho e serviços» (708 px). |
| CA-18 | 1280 | `caminho` | Título `.sec` «Ver o caminho para morar» (16,5 px, 800) e os quatro passos abertos, sem caixa à volta. | O título é um abridor «▾ Ver o caminho para morar» sublinhado (14 px, 500), dentro de uma caixa com borda. Os passos de `PASSOS_MORADOR` e o link «Como funciona, passo a passo» são regra decidida (E530) e não contam. |
| CA-19 | 1280 | `disponibilidade` | Só texto: o início, o período com os 62 dias, a trava e «Ver mais meses», sem grelha de meses (242 px). | Ícone e título 24 px, dois meses grandes lado a lado e a legenda dos cinco estados (649 px). |
| CA-20 | 1280 | `incluso` | Lista vertical «Tem», com um ícone por linha, «Ver tudo o que tem» e «Não tem: Lava-louças · TV» em texto, com título `.sec` (410 px). | Título 24 px e grelha de três colunas. O «Não tem» fica numa caixa cinzenta à direita, com ícones (265 px). |
| CA-21 | 1280 | `trabalho` | Título `.sec` e quatro linhas, cada uma com ícone, nome e uma explicação por baixo. | Título 24 px (600). A internet vem numa caixa verde, seguida de «Espaços de trabalho na região» com o cartão do coworking. |
| CA-22 | 1280 | `regras` | Título `.sec` e quatro linhas com o rótulo à esquerda e o valor à direita, com a frase das vistorias por baixo (303 px). | Título 24 px. Só a Duração, com ícone e o valor por baixo do rótulo (175 px). |
| CA-23 | 1280 | `bom-saber` | Título `.sec` e quatro abridores compactos, cada um com uma linha (293 px). | Título 24 px e abridores mais altos (375 px). O resumo da manutenção em três etapas é regra decidida e não conta. |
| CA-24 | 1280 | `nivel` | O mesmo do CA-6 a 1280 (224 px). | O mesmo do CA-6: ícone, a linha do escudo a mais, a frase da entrada em falta e o segundo abridor com outro texto (264 px). |
| CA-25 | 1280 | `privacidade` | Título `.sec` (16,5 px, 800), sem ícone. | Título de 18 px (600), com o ícone do escudo. |
| CA-26 | 1280 | `avaliacoes` | Lista corrida, como a 390: nome · data · estadia, o texto e a resposta, uma avaliação por baixo da outra, com título `.sec`. | Título 24 px. Dois cartões lado a lado, com iniciais e estrelas, e a estadia em título dentro do cartão. |
| CA-27 | 1280 | `preco` | A caixa do preço com a divisão do mês (valor por 1 mês, aluguel, condomínio, contas) e «R$ 4.100/mês, o total». Seguem a limpeza, o total da estadia, a caução, a Taxa da Viva «Paga pelo proprietário», a frase «Todos os custos à vista…», o botão e «Lúcia costuma responder em até 12 horas.» (523 px). | Mostra «R$ 4.100/mês · Valor por 2 meses: R$ 8.200», o total e linhas miúdas (por mês, 2 × R$ 4.100, limpezas, caução) em 234 px. Faltam a divisão do mês, a Taxa da Viva, a frase dos custos e o tempo de resposta, que a cabeça da 390 já mostra. |
| CA-28 | 1280 | `preco` | Um botão por baixo dos custos. | No anúncio de exemplo a caixa não tem botão nem saída (`CandidaturaDoAnuncio` devolve nada). A 390, a barra leva a faixa do exemplo e «Ver imóveis reais». A 1280, quem lê o exemplo fica sem caminho na coluna do preço. |
| CA-29 | 1280 | `proprietario` | Cartão compacto na coluna da direita, por baixo do preço (360 px de largura): nome, cidade, nota, selos em linha, tempo, citação e «Ver perfil completo ›». | Fica na coluna principal, depois das avaliações (674 px de largura), em cartão grande de duas colunas, com título 24 px (626 px de altura). |
| CA-30 | 1280 | `arranjo` | A coluna da direita leva o preço e o proprietário, colados (16 px). Os outros imóveis vêm 22 px depois das avaliações. | A coluna da direita leva só o preço. O proprietário fica entre as avaliações e os outros imóveis, o que abre 722 px entre os dois e 4003 px entre o preço e o proprietário. |
| CA-31 | 1280 | `outros` | Um cartão branco com título `.sec`, dois cartões de imóvel e a nota por baixo (281 px). | Sem cartão à volta, título 24 px e os cartões da busca a toda a largura (394 px). O número de imóveis vem da busca e não conta. |

## Os defeitos pelo olho em blocos aprovados na medida

A medida aprova estes blocos porque o conteúdo deles está tapado como dados, mas o olho achou defeitos de forma. A
medida não os vê: só esta lista os segura. A trava (`conformidade-anuncio-novo.test.ts`) tem duas regras:
- um defeito num bloco aprovado falha, salvo se estiver nesta lista;
- a lista está fixada na própria trava.

Quando uma cura resolve um destes defeitos, ele sai da lista dos defeitos, desta tabela e da trava, no mesmo PR.

| Lista | Largura | Defeito | Bloco |
|---|---|---|---|
| pelo olho | 390 | CA-8 | `outros` |
| pelo olho | 390 | CA-9 | `outros` |
| pelo olho | 390 | CA-10 | `destaques` |
| pelo olho | 390 | CA-11 | `regras` |

## Os blocos conformes que ainda não estão aprovados

Estes blocos passam na medida, mas ainda não estão em `BLOCOS_APROVADOS`. Entram na lista dos aprovados no PR do seu
grupo.

| Estado | Largura | Bloco | Porquê |
|---|---|---|---|
| conforme | 1280 | `faixa` | Passa por píxeis (0% tapado, dentro dos 0,5%). |

## As diferenças decididas, que não são defeitos

Estas diferenças estão tapadas na t9612 com razão registada:
- na referência, em `ZONAS_DA_REFERENCIA` e `NOTAS_DE_DESENHO`;
- na página, em `RAZOES_DA_PAGINA` (`data-fidelidade="tapar"`).

Não entram na lista, e são estas:
- **Dados do exemplo:**
  - as fotos;
  - a divisão do mês e as limpezas da cabeça a 390;
  - os destaques;
  - as comodidades;
  - os itens de trabalho;
  - as regras (o texto e o valor; a posição dos pets é o CA-11);
  - as linhas de privacidade;
  - as avaliações;
  - o perfil do proprietário;
  - os imóveis parecidos;
  - o preço da barra.
- **Regras decididas:**
  - a média só a partir de 5 avaliações;
  - a REGRA_CAUCAO;
  - os passos de PASSOS_MORADOR (E530);
  - o pagamento direto ao proprietário;
  - a manutenção em três etapas;
  - «Ver todas as avaliações» só com mais de duas;
  - «Escrever avaliação» desativado até uma estadia verificada;
  - sem «Fazer uma pergunta» no exemplo;
  - a barra do exemplo sem pedido (E694, E1294).
- **Notas de desenho do mockup:** a lista está no LEIA-ME.
