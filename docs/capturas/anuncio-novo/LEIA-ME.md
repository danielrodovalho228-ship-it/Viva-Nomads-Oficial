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
   - As peças de largura fixa ficam como estão e são registadas em `referencia-390.json` (`larguraFixa`). São três: os
     dois botões redondos da galeria (34 px) e o botão «Pedir para morar» da barra de baixo (176 px na imagem do
     Playwright; a largura vem do texto, com `white-space:nowrap`).
4. **A referência de 1280 não passa pelo script.** É o `.page` do mockup do computador, sem lhe tocar.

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

- O recorte começa num píxel inteiro, como na t2488.
- As referências geram-se só no laboratório: no workflow «Linhas de base visuais», com a opção «Refazer só as capturas
  da página nova do anúncio». A t9613 corre na imagem oficial do Playwright, a mesma da prévia. Nunca se geram na
  máquina de quem constrói.
- As imagens saem no artefacto `linhas-de-base-<run>` e no ramo `linhas-de-base-evidencia`, e copiam-se para esta pasta
  num commit.

## Zonas tapadas na t9612

São dados e não forma. A t9612 tapa os elementos com `data-fidelidade="tapar"`, nas duas larguras:
- **As fotos da galeria:** vêm das peças da Code 7.
- **O que diverge por regra decidida:** a A21, o selo do documento, a média só a partir de 5 avaliações, a A20, a
  REGRA_CAUCAO e a ausência de «Agendar visita». Cada zona fica registada aqui quando entrar.

## As imagens desta pasta

Saíram da corrida 50258049073 do laboratório (commit 463cf2c41, ramo `claude/anuncio-novo-fatia4`), com a t9613 a
passar:
- `referencia-390.png`: 390 × 5641;
- `referencia-1280.png`: 1120 × 4429.

A letra é a do sistema da imagem do Playwright, a do próprio mockup. A troca pela Inter da casa, feita na tela 6, não
está nas quatro operações e espera a decisão do coordenador (ver a PR, Dúvidas).
