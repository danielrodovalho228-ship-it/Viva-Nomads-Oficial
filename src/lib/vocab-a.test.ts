/*
  VOCAB-A — guarda automática do vocabulário: "comissão" e "inquilino" não aparecem em TEXTO VISÍVEL de página pública
  ou tela logada (strings de JSX e textos de config). Fora da guarda: nomes de variáveis e chaves (sem espaço), /termos e
  /privacidade (congelados até o parecer jurídico) e as telas de admin e dos sócios (internas, atrás do código).
  Roda: node --test src/lib/vocab-a.test.ts
  Asserções alteradas pelo prompt 078 (Daniel, 16/11/2026): caso (c) — /para-proprietarios lê a maior taxa pronta da regra
  (TAXA_MAIOR_TEXTO) e não separa mais as faixas "públicas" da do Gestor: a escada inteira (12% a 6%) é pública.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { FAQ } from "./atendimento/faq.ts";
import { FAIXAS_COMISSAO_PADRAO, TAXA_MAIOR_TEXTO, TAXA_MENOR_TEXTO, pctTexto } from "./cobranca/regra.ts";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";

const SRC = fileURLToPath(new URL("..", import.meta.url));
const ler = (p: string) => readFileSync(join(SRC, p), "utf8");

/** Telas internas: admin, sócios (código de acesso) e as rotas das planilhas deles; jurídico congelado. */
const FORA = /(^|\/)(admin|socios|acesso-socios|termos|privacidade|api|decisao|modelodenegocio|roi|simulacao|tributario|dev)(\/|$)|\.test\.|components\/(decisao|modelo-negocio|financeiro)\/|config\/(premissas-financeiras|retencao)\.ts/;
const PALAVRA = /\binquilin[oa]s?\b|\bcomiss(?:ão|ões)\b/i;

/** Os textos que aparecem na tela: literais com espaço (frases, não chaves) e o texto entre tags de JSX. */
export function textosVisiveis(fonte: string): string[] {
  const s = fonteSemComentarios(fonte);
  const out: string[] = [];
  for (const m of s.matchAll(/"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)) {
    const t = (m[1] ?? m[2] ?? m[3] ?? "").replace(/\$\{[^}]*\}/g, " ");
    if (/\s/.test(t.trim())) out.push(t);
  }
  for (const m of s.matchAll(/>([^<>{}]*[A-Za-zÀ-ú][^<>{}]*)</g)) out.push(m[1]);
  return out;
}

function arquivos(dir: string): string[] {
  return readdirSync(join(SRC, dir)).flatMap((f) => {
    const rel = join(dir, f);
    if (statSync(join(SRC, rel)).isDirectory()) return arquivos(rel);
    return /\.tsx?$/.test(f) ? [rel] : [];
  });
}

test("guarda: nenhum 'comissão' nem 'inquilino' em texto visível (públicas e telas logadas)", () => {
  const achados: string[] = [];
  // Os guias públicos (/guias) moram em lib, mas são texto de página: entram na guarda.
  for (const rel of [...["app", "components", "config"].flatMap(arquivos), "lib/guias/guias.ts"]) {
    if (FORA.test(rel)) continue;
    for (const t of textosVisiveis(ler(rel))) if (PALAVRA.test(t)) achados.push(`${relative(".", rel)}: ${t.trim().slice(0, 80)}`);
  }
  assert.deepEqual(achados, []);
});

/** E108–E110: o assistente de cadastro lê textos que moram em lib (faixas, prontidão…) — a guarda acima não os via. */
const ASSISTENTE = [
  ...["app/(dashboard)/dashboard/imoveis/novo", "components/anuncio", "components/precos", "lib/anuncio"].flatMap(arquivos),
  "lib/faixas.ts",
  "config/niveis.ts",
].filter((rel) => !/\.test\./.test(rel));
const NO_ASSISTENTE: Array<[string, RegExp]> = [
  ["inquilino/comissão", PALAVRA],
  ["número de prompt interno", /\bPrompt \d+/],
  ["promessa sem data", /\bem breve\b/i],
];

test("E108–E110: textos do assistente de cadastro sem 'inquilino', 'Prompt NN' nem 'Em breve'", () => {
  const achados: string[] = [];
  for (const rel of ASSISTENTE) {
    for (const t of textosVisiveis(ler(rel))) {
      for (const [nome, re] of NO_ASSISTENTE) if (re.test(t)) achados.push(`${rel} (${nome}): ${t.trim().slice(0, 80)}`);
    }
  }
  assert.deepEqual(achados, []);
  assert.ok(ASSISTENTE.includes("lib/faixas.ts") && ASSISTENTE.some((r) => r.endsWith("etapa-preco.tsx")));
});

test("a guarda pega frase e texto de JSX, mas não chave nem nome de variável", () => {
  assert.ok(textosVisiveis('const a = "O inquilino confirma";').some((t) => PALAVRA.test(t)));
  assert.ok(textosVisiveis("<p>Avaliar o inquilino</p>").some((t) => PALAVRA.test(t)));
  assert.ok(textosVisiveis("<p>Sem comissão</p>").some((t) => PALAVRA.test(t)));
  assert.ok(!textosVisiveis('if (modo === "inquilino") return comissaoSobreContrato(x);').some((t) => PALAVRA.test(t)));
  assert.ok(!textosVisiveis('<p data-testid="contrato-inquilino">Contrato</p>').some((t) => PALAVRA.test(t)));
});

test("(a) FAQ 'Esqueci minha senha' com o texto do coordenador; a Viva usa a mesma resposta", () => {
  const senha = FAQ.find((p) => p.id === "senha")!;
  assert.equal(senha.pergunta, "Esqueci minha senha");
  assert.equal(
    senha.resposta,
    'Você não precisa de senha: em Entrar, digite o seu e-mail e use o código de 6 dígitos que enviamos. Se você criou uma senha e a esqueceu, em Entrar escolha "Entrar com senha" e toque em "Esqueci minha senha": enviamos um link para criar uma nova. Nunca pedimos a sua senha — nem por chamado, nem por e-mail.',
  );
  assert.match(ler("lib/atendimento/viva-prompt.ts"), /import \{ FAQ \} from "\.\/faq\.ts";/);
});

test("(b) /seguranca: 'Morar com segurança na Viva Nomads', 'morador' e nada de aluguel em título e chamada", () => {
  const p = ler("app/(public)/seguranca/page.tsx");
  assert.match(p, /Morar com segurança na Viva Nomads/);
  assert.doesNotMatch(p, /Alugar com segurança|inquilin|\balugu/i);
  assert.equal((p.match(/\bmorador\b/g) ?? []).length >= 3, true);
});

test("(c) /para-proprietarios: 'taxa de serviço' com os números da fonte única (nada digitado à mão)", () => {
  const p = ler("app/(public)/para-proprietarios/page.tsx");
  // 078 (Daniel, 16/11/2026): antes /import { FAIXAS_COMISSAO_PADRAO, pctTexto } from "@/lib/cobranca/regra";/ — a página calculava a
  // maior taxa das faixas sem a do Gestor; agora lê a constante pronta da mesma fonte única.
  // Asserção alterada (ordem do Gerente de 12/12/2026, Auditoria Pública 2 do Astra: a base é o valor mensal × os meses do período e a renovação não se omite): antes
  // /import \{ TAXA_MAIOR_TEXTO \} from …/ e /A taxa de serviço da Viva é de \{TAXA_MAIOR\}/ (12% como taxa geral).
  assert.match(p, /import \{ TAXA_MAIOR_TEXTO, TAXA_MENOR_TEXTO \} from "@\/lib\/cobranca\/regra";/);
  assert.match(p, /const TAXA_MAIOR = TAXA_MAIOR_TEXTO;/);
  assert.match(p, /A taxa de serviço da Viva vai de \{TAXA_MAIOR\} a \{TAXA_MENOR_TEXTO\}/);
  assert.doesNotMatch(p, /\d+ ?%/, "nenhum percentual escrito à mão");
  // Os números que a página mostra são os da regra.
  // 078 (Daniel, 16/11/2026): antes as faixas públicas eram FAIXAS_COMISSAO_PADRAO sem a do Gestor (o Plano Gestor, 4%, era dito à
  // parte). Não há mais faixa do Gestor: TODA a escada é pública e vai de 12% a 6% — e as constantes da regra dizem o mesmo.
  const publicas = FAIXAS_COMISSAO_PADRAO;
  assert.equal(publicas.some((f) => "gestor" in f), false);
  assert.equal(pctTexto(Math.max(...publicas.map((f) => f.taxa))), "12%");
  assert.equal(pctTexto(Math.min(...publicas.map((f) => f.taxa))), "6%");
  assert.deepEqual([TAXA_MAIOR_TEXTO, TAXA_MENOR_TEXTO], ["12%", "6%"]);
});

// E595/E596 (05/11): a /decisao foi eliminada — o acesso direto redireciona para /modelodenegocio (que segue na porta).
test("(e) /decisao não existe mais: redireciona para a área interna válida, atrás da porta dos sócios", () => {
  assert.match(ler("../next.config.ts"), /source: "\/decisao", destination: "\/modelodenegocio", permanent: false/);
  assert.match(ler("proxy.ts"), /"\/modelodenegocio",\s*"\/modelodenegocio\/:path\*"/);
});

test("E110: Passo 8 com um horizonte só — o exemplo da taxa acompanha os meses do simulador; sem seguro-fiança 'Em breve'", () => {
  const preco = ler("app/(dashboard)/dashboard/imoveis/novo/etapa-preco.tsx");
  assert.match(preco, /useState\(MESES_EXEMPLO\)/);
  // E139/E140: o simulador usa os meses do exemplo (mesesExemplo). E292-bis: o comparador do Airbnb saiu da tela.
  assert.match(preco, /<SimuladorBolso compacto valorMensal=\{aluguel\} mesesIniciais=\{mesesExemplo\} onMeses=\{setMesesExemplo\} campos=\{campos\} taxa=\{taxa\} \/>/);
  assert.doesNotMatch(preco, /PrecoSugerido/);
  assert.match(ler("components/precos/simulador-bolso.tsx"), /p\.onMeses\?\.\(/);
  assert.doesNotMatch(fonteSemComentarios(ler("lib/faixas.ts")), /key: "seguro_fianca", label: "Seguro-fiança", disabled/);
});

test("E110: Passo 6 não repete 'Regras da casa' (já é o título do passo)", () => {
  const regras = textosVisiveis(ler("app/(dashboard)/dashboard/imoveis/novo/etapa-encontramos.tsx")).filter((t) => t.trim() === "Regras da casa");
  assert.equal(regras.length, 0);
});

/* Varredura visual 31/10: a FAQ mora em lib (fonte única da Central de Ajuda e da Viva) e a guarda de telas não a lia —
   "O inquilino paga alguma taxa…" aparecia em /ajuda/morador. Pergunta e resposta são texto visível; os termos de
   busca (`termos`) podem guardar "inquilino" para quem digita a palavra antiga. */
test("varredura 31/10: perguntas e respostas da FAQ sem 'inquilino', 'comissão', temporada, hóspede, reserva nem check-in", () => {
  const PROIBIDAS = /\binquilin[oa]s?\b|\bcomiss(?:ão|ões)\b|\btemporada\b|\bh[óo]spedes?\b|\breservas?\b|\bcheck-?(?:in|out)\b/i;
  const achados = FAQ.filter((p) => PROIBIDAS.test(`${p.pergunta} ${p.resposta}`)).map((p) => p.id);
  assert.deepEqual(achados, []);
  assert.ok(FAQ.find((p) => p.id === "inquilino-paga")!.termos.includes("inquilino"), "a busca ainda acha pela palavra antiga");
});
