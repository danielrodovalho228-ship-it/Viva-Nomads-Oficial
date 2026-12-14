/*
  Cadastro v2 — ronda de conformidade, Lote 4 (o cadastro do morador; decisão #13 do Gerente, 11/12): o morador segue a
  MESMA moldura v2 do proprietário, comparado pelos elementos partilhados. Na tela de intenção (logo depois do 1º código,
  "Quero morar / Tenho imóvel / Presto serviços"), as linhas de escolha usavam outra pele (canto xl, borda dupla verde
  clara, fundo verde ao marcar, círculo vazio à direita). Passam a ser a linha de escolha do v2 (Passo 1, Tipo:
  components/cadastro-v2/etapa-tipo.tsx): canto lg, borda simples da linha, fundo branco, marcada com a borda e o
  contorno verdes e o visto. O título segue o cabeçalho do v2 (components/cadastro-v2/cabecalho-passo.tsx).
  As classes esperadas são lidas do próprio v2: se o v2 mudar, a trava acompanha.
  Roda: node --test src/components/auth/cadv2-lote4-intencao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const INTENCAO = ler("components/auth/escolha-intencao.tsx");
const TIPO = ler("components/cadastro-v2/etapa-tipo.tsx");
const CABECALHO = ler("components/cadastro-v2/cabecalho-passo.tsx");

const linhaV2 = TIPO.match(/"flex min-h-20 cursor-pointer items-center gap-4 (rounded-lg border bg-white) p-2 pr-4",\s*\n\s*escolhido \? "([^"]+)" : p\.erro \? "[^"]+" : "([^"]+)"/);
assert.ok(linhaV2, "a linha de escolha do v2 (Passo 1) mudou de forma: rever a trava");
const [, PELE, MARCADA, LIVRE] = linhaV2;
const rotuloV2 = TIPO.match(/<span className="flex-1 (text-base font-semibold text-ink)">\{t\.rotulo\}<\/span>/)![1];
const vistoV2 = TIPO.match(/\{escolhido && <Check className="([^"]+)" aria-hidden \/>\}/)![1];
const tituloV2 = CABECALHO.match(/<h1 className="mt-1 (text-2xl font-semibold text-ink)"/)![1];

const opcoes = INTENCAO.slice(INTENCAO.indexOf("function Opcoes"), INTENCAO.indexOf("export function EscolhaIntencaoEntrada"));

test("Lote 4: a linha de escolha da intenção tem a pele da linha do v2 (canto, borda, fundo)", () => {
  assert.match(opcoes, new RegExp(`className=\\{\`flex min-h-14 items-center justify-between gap-3 ${PELE} px-4 py-3 text-left transition-colors \\$\\{`));
  assert.match(opcoes, new RegExp(`ativa \\? "${MARCADA}" : "${LIVRE.replace(/:/g, "\\:")}"`));
  assert.doesNotMatch(opcoes, /rounded-xl|border-2|bg-sage-100|border-sage-200/);
});

test("Lote 4: o nome da opção e o visto como no v2; sem o círculo vazio", () => {
  assert.match(opcoes, new RegExp(`<span className="block ${rotuloV2}">\\{ROTULO_INTENCAO\\[i\\]\\}</span>`));
  assert.match(opcoes, new RegExp(`\\{ativa && <Check className="${vistoV2}" aria-hidden />\\}`));
  assert.doesNotMatch(opcoes, /rounded-full border/);
  assert.doesNotMatch(opcoes, /font-title/);
});

test("Lote 4: o título da tela de intenção é o do cabeçalho do v2", () => {
  // Asserção alterada (E1486 peça 1, 14/12): no mockup aprovado do primeiro acesso, o título é a saudação ("Olá, Daniel.")
  // e "O que você quer fazer na Viva?" passa a linha de apoio por baixo da promessa. Antes:
  // <h1 className="${tituloV2}">O que você quer fazer na Viva?</h1>. O título segue sem caixa própria, na tinta do v2.
  assert.match(INTENCAO, /<h1 className="mt-3 font-title text-2xl font-semibold text-ink" data-testid="intencao-saudacao">\{saudacao\}<\/h1>/);
  assert.match(INTENCAO, /<p className="mt-1 text-sm text-muted">\{T\.pergunta\}<\/p>/);
  assert.ok(tituloV2.endsWith("text-ink"));
});

test("Lote 4: o esqueleto de carregamento da mesma escolha (Perfil, 'Como você usa a Viva') acompanha a linha nova", () => {
  assert.match(INTENCAO, /<span key=\{n\} className="block h-14 rounded-lg border border-line bg-surface-2" aria-hidden \/>/);
  assert.doesNotMatch(INTENCAO, /border-2 border-sage-200/);
});

test("Lote 4: o que é comportamento não muda — botões com aria-pressed, multi-escolha, 'Agora não'", () => {
  assert.match(opcoes, /aria-pressed=\{ativa\}/);
  assert.match(opcoes, /onClick=\{\(\) => alternar\(i\)\}/);
  assert.match(INTENCAO, /data-testid="intencao-agora-nao"/);
  assert.match(INTENCAO, /role="group" aria-label="O que você quer fazer na Viva"/);
});
