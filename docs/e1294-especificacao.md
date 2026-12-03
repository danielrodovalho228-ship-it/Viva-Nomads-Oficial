# ESPEC-E1294 — enquanto não houver imóvel real, a home não apresenta exemplos como reais

**Base:** main `327bd4d7a` (03/12/2026). **Ordem:** ORDEM-DUET-1685.
**Origem:** achado I2 do Zeus, reproduzido pela Pista 3 (ORDEM-1682) e classificado **B** pelo coordenador (mensagem 99): informação enganosa ao consumidor.
**Fila:** constrói-se logo depois do E1287, à frente do ranking. **Estado:** só o documento. Sem código, sem ramo de construção, sem PR.

## 0. O achado
- Na página inicial, o bloco "Encontre o imóvel do seu jeito" (`src/components/home/atalhos-categoria.tsx`) mostra contagens como "1 imóvel" e "7 imóveis". Sem imóvel real publicado, essas contagens são de anúncios de exemplo, e nada no bloco o diz.
- No anúncio de exemplo (por exemplo, o Tibery, ube-003), o atalho "Ver imóveis reais" leva à `/buscar`. Sem imóvel real, a busca mostra os mesmos exemplos, com o aviso `TEXTO_VITRINE_SO_EXEMPLOS` (E723). O atalho promete o que não existe.

## 1. O desenho do coordenador
Enquanto **não houver nenhum imóvel real publicado**:
1. O bloco "Encontre o imóvel do seu jeito" diz, dentro de si, que as contagens são de exemplo. O texto é do coordenador: **"Contagens dos anúncios de exemplo"**.
2. O atalho "Ver imóveis reais" **não aparece**.
3. As duas coisas **mudam sozinhas** no dia em que existir o primeiro imóvel real, sem mexer em código.
4. A trava prova **os dois estados**: sem imóveis reais, e com um imóvel real semeado.

## 2. A regra única: "há imóvel real publicado"
- **A função pura nova** é `haImovelReal(lista, ehExemplo)`, em `src/lib/busca/exemplos-e-pedido.ts`, ao lado de `soHaExemplos`. Devolve `lista.some((x) => !ehExemplo(x))`.
- **A fonte da lista** é a mesma `listProperties()` que o visitante já recebe: anúncios ativos, sem os anúncios de teste do QA (E131), com os exemplos enquanto a chave dos exemplos estiver ligada. **Real** é tudo o que não é exemplo (`isExemplo`), a mesma regra que a `/buscar` e os atalhos já usam (t162).
- **Mudar sozinho (ponto 3):** a decisão é tomada a cada pedido sobre a lista viva. Nenhuma chave, nenhuma data e nenhuma flag decidem: o primeiro anúncio real ativo vira o estado.
- **Sem leitura nova.**
  - A home já carrega `todos = await listProperties()` (`src/app/(public)/page.tsx`).
  - A página do anúncio já carrega `listProperties()` para os parecidos (`src/app/(public)/imoveis/[id]/page.tsx`).
  - As duas passam a calcular `haImovelReal` sobre o que já têm.

## 3. O que muda

### 3.1 A home: o bloco dos atalhos
- `AtalhosCategoria` recebe `haReal: boolean` da página, que o calcula como `haImovelReal(todos, (p) => isExemplo(p.id))`.
- Com `haReal === false` e o bloco visível, aparece **dentro da secção**, logo abaixo do título "Encontre o imóvel do seu jeito", a linha **"Contagens dos anúncios de exemplo"**, com `data-testid="atalhos-aviso-exemplo"`. A linha fica visível sem interação, no mesmo tom de apoio das contagens, e é lida por leitor de ecrã: está associada à secção por `aria-describedby`.
- Com `haReal === true`, a linha não existe. Nada mais no bloco muda: as contagens, a regra "com imóvel real, os exemplos saem" (t162) e o esconder o atalho com 0 ficam como estão.
- O texto fica como constante, `TEXTO_ATALHOS_SO_EXEMPLOS = "Contagens dos anúncios de exemplo"`, ao lado de `TEXTO_VITRINE_SO_EXEMPLOS`. Uma fonte só, para a tela e a trava.

### 3.2 O anúncio de exemplo: o atalho "Ver imóveis reais"
- A página do anúncio passa `haReal` ao `PropertyDetail`, calculado sobre a lista que já carrega (antes de tirar o próprio anúncio).
- Com `haReal === false`, **nenhuma** das quatro saídas "Ver imóveis reais" aparece:

  | Componente | `data-testid` |
  |---|---|
  | `property-detail.tsx`, no cartão do computador | `exemplo-ver-reais` |
  | `barra-fixa-celular.tsx`, na barra do celular | `barra-ver-reais` |
  | `availability-calendar.tsx`, no calendário do exemplo | `calendario-exemplo-ver-reais` |
  | `visita-video.tsx` (`ExemploVisita`) | `{prefixo}-ver-reais` |

  O `haReal` desce por prop desde o `PropertyDetail`.
- **A explicação fica.** "Este anúncio é de exemplo…", "Anúncio de exemplo: as datas servem só para simular…" e o texto da visita continuam lá. Só sai o botão.
- **A barra fixa do celular.** No exemplo, a única coisa que a barra mostra hoje é a saída. Sem a saída, a construção decide entre esconder a barra ou deixá-la só com o preço, conforme o que a barra tiver além do botão. A decisão é declarada no PR, sem texto novo.
- Com `haReal === true`, as quatro saídas voltam a aparecer como hoje, com `href="/buscar"`.

### 3.3 O que não muda
- A `/buscar` e o seu aviso `TEXTO_VITRINE_SO_EXEMPLOS` (E723).
- O selo "Anúncio de exemplo" e os cartões dos exemplos.
- A regra t162 das contagens.
- Os anúncios reais: o ramo `exemplo === false` não é tocado.

## 4. Travas (o commit vermelho primeiro)
**A unitária pura,** em `src/lib/busca/e1294-ha-imovel-real.test.ts`:
- **H1** `haImovelReal` é falsa com uma lista vazia e com uma lista só de exemplos. É verdadeira com um real entre exemplos e com uma lista só de reais.
- **H2** Um anúncio de teste do QA não conta como real. A regra lê a lista que o visitante recebe, sem os anúncios de teste: a trava fixa que a home e a página do anúncio passam a lista de `listProperties()` sem `incluirTeste`.

**A trava de render** (o padrão de `bloco-avaliacao-dono.render.test.ts`, com `renderToStaticMarkup` e o harness de render) prova os **dois estados** sobre o `.tsx` real:
- **R1, home, sem reais:** `AtalhosCategoria` com só exemplos mostra "Contagens dos anúncios de exemplo" (a constante, à letra) dentro da secção `atalhos-titulo`, e as contagens continuam.
- **R2, home, com um real:** a mesma massa com um imóvel real semeado não tem a linha. As contagens seguem a regra t162, com os exemplos fora.
- **R3, anúncio de exemplo, sem reais:** nenhum dos quatro `*-ver-reais` está no HTML. A explicação do exemplo está.
- **R4, anúncio de exemplo, com um real:** as quatro saídas estão lá, com `href="/buscar"`.
- **R5, anúncio real:** nada muda; não há `*-ver-reais` nem aviso de exemplo, como hoje.

**A trava de tela** (Playwright, no laboratório): um spec novo, `t18xx-e1294-exemplos-honestos`, a 390 e a 1280 px.
- **Estado "com real":** o laboratório tem imóvel real semeado (`semear.mjs`). Na home não há `atalhos-aviso-exemplo`, e em `/imoveis/ube-003` a saída `exemplo-ver-reais` (ou `barra-ver-reais` a 390) existe e leva à `/buscar`.
- **Estado "sem reais":** não se força no laboratório partilhado; apagar os imóveis reais lá afetaria os outros specs. Fica provado pela trava de render R1 e R3. Ver a Dúvida D1.

**Asserções existentes que mudam (a declarar no PR):** as travas que hoje exigem a saída no exemplo sem olhar para o estado passam a exigi-la só no estado "com real", que é o do laboratório:
- `src/components/property/e694-exemplo-sem-acoes.test.ts`, que procura `exemplo-ver-reais` no ramo do exemplo;
- `e713-calendario-exemplo.test.ts`;
- `e713-coluna-reserva-exemplo.test.ts`;
- `e320-visita-exemplo.test.ts`;
- os E2E `t762`, `t152` e os outros que clicam em `*-ver-reais`.

A construção lista-as todas à letra.

**Mutantes, um de cada vez:**
- `haImovelReal` sempre verdadeira;
- `haImovelReal` sempre falsa;
- a linha do aviso sempre visível;
- a linha com outra redação;
- uma das quatro saídas a ignorar o `haReal`, uma de cada vez;
- a home a calcular o `haReal` com os anúncios de teste incluídos.

## 5. Dúvidas (ao coordenador)
- **D1.** O estado "sem reais" fica provado na trava de render e não no laboratório partilhado, porque apagar os reais lá derruba os outros specs. Se o coordenador quiser o estado também em tela, a forma conservadora é um laboratório próprio de banco vazio, que hoje não existe e seria um item à parte.
- **D2.** Sem a saída, a barra fixa do celular no exemplo fica sem botão (ponto 3.2). A construção esconde-a ou deixa só o preço, conforme o que a barra tiver. Não há texto novo.
- **D3.** O texto "Contagens dos anúncios de exemplo" vem do coordenador e entra à letra. O lugar dele (por baixo do título, no tom de apoio) é desenho da construção e fica para a leitura do diff.
