/*
  F1 (vistoria guiada) — as travas do protótipo das 8 telas, no repositório (ordem do Gerente, 10/12, com as 5 correcções
  do coordenador; o protótipo daqui é a referência que o Code 4 usa para construir a F1):
  1. a rota dá 404 em produção (emProducaoVercel → notFound) e não é indexada;
  2. nenhum estilo inline nem cor fora dos tokens (mais a paleta de estado âmbar/vermelho); as réguas da casa valem;
  3. nenhum ícone dentro de quadrado usado como cartão de tema;
  4. as capturas de referência (8 telas × 390 e 1280, imagem e texto visível) existem;
  e as correcções do coordenador:
  C1 (tela 7) quem analisa é dito com verdade: a comparação preparada pelo assistente de IA diz isso, a decisão é de uma
     pessoa da equipe, e nenhum nome de pessoa inventado (só as partes do ensaio, Marina e Paulo);
  C2 (tela 6) o prazo de conferência fica pendente da Dra. Beatriz (P2: aceitação por silêncio e número de dias);
  C3 (tela 1) o momento (Selo, Check-in, Check-out) é só indicador, vem do contrato, sem botões;
  C4 (telas 5 e 6) a leitura automática descreve a aparência, nunca a causa; as notas das partes ficam com as palavras delas;
  C5 o protótipo vive no laboratório do repositório (rota fora da produção, ChatViva escondido, mapa de cobertura).
  C7 (Pista 3) o total de itens é um só: a lista da tela 2 soma o mesmo que as telas 1, 3, 7 e 8 dizem.
  C8 (Pista 3) as capturas refazem-se no laboratório (linhas-de-base.yml, so_capturas_f1), não na máquina de quem constrói.
  Roda: node --test src/lib/prototipos/vistoria-guiada/f1-prototipo-travas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../../fonte-sem-comentarios.ts";
import { violacoesAdendo, violacoesEstilo } from "../../estilo/regras-estilo.ts";
import { emProducaoVercel } from "../../test-guard.ts";
import {
  CONFERENCIA,
  CONTRATO,
  PASTA_CAPTURAS,
  PESSOAS_DO_ENSAIO,
  SUGESTOES,
  TELAS,
  capturasDoPrototipo,
  rotaDoPrototipo,
  telaValida,
} from "./fixtures.ts";
import { ANALISE_DA_VIVA, LEITURA_AUTOMATICA, MOMENTO, PRAZO_CONFERENCIA } from "./textos.ts";

const RAIZ = new URL("../../../../", import.meta.url).pathname;
const PAGINA = "src/app/laboratorio/prototipos/vistoria-guiada/[tela]/page.tsx";
const COMPONENTES = "src/components/vistoria-guiada-prototipo";
const DADOS = "src/lib/prototipos/vistoria-guiada";

function ficheirosDoPrototipo(): string[] {
  const lista = (d: string): string[] =>
    readdirSync(join(RAIZ, d)).flatMap((n) => {
      const p = `${d}/${n}`;
      if (statSync(join(RAIZ, p)).isDirectory()) return lista(p);
      return /\.tsx?$/.test(n) && !/\.test\.ts$/.test(n) ? [p] : [];
    });
  return [PAGINA, ...lista(COMPONENTES), ...lista(DADOS)];
}
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");
const telas = () => fonteSemComentarios(ler(`${COMPONENTES}/telas.tsx`));
/** O corpo de uma tela (de `export function TelaN(` até a declaração seguinte do ficheiro). */
function corpoDaTela(n: number): string {
  const s = telas();
  const i = s.indexOf(`export function Tela${n}(`);
  assert.ok(i >= 0, `Tela${n} existe`);
  const j = s.slice(i + 1).search(/\n(?:export |const |function )/);
  return s.slice(i, j < 0 ? undefined : i + 1 + j);
}

test("1. a rota do protótipo dá 404 em produção (a flag de ambiente, logo no início da página) e não é indexada", () => {
  const s = ler(PAGINA);
  const corpo = s.slice(s.indexOf("export default async function"));
  assert.match(corpo.slice(0, 400), /if \(emProducaoVercel\(\)\) notFound\(\);/);
  assert.match(s, /robots: \{ index: false, follow: false \}/);
  assert.match(s, /export const dynamic = "force-dynamic";/);
  const antes = process.env.VERCEL_ENV;
  try {
    process.env.VERCEL_ENV = "production";
    assert.equal(emProducaoVercel(), true);
    process.env.VERCEL_ENV = "preview";
    assert.equal(emProducaoVercel(), false);
  } finally {
    if (antes === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = antes;
  }
});

test("1. as 8 telas, cada uma com o seu endereço; fora de 1..8 não há tela", () => {
  assert.deepEqual(TELAS.map((t) => t.n), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(rotaDoPrototipo(3), "/laboratorio/prototipos/vistoria-guiada/3");
  for (const v of ["0", "9", "1.5", "a", undefined]) assert.equal(telaValida(v), null, String(v));
  assert.equal(telaValida("8"), 8);
});

/** Cores permitidas: os tokens do tema (globals.css) e a paleta de estado da casa (aviso âmbar, erro vermelho; R13). */
const css = readFileSync(join(RAIZ, "src/app/globals.css"), "utf8");
const TOKENS = new Set([...css.matchAll(/--color-([a-z0-9-]+)\s*:/g)].map((m) => m[1]));
const ESTADO_DA_CASA = new Set(["white", "transparent", "current", "inherit"]);
const PALETA_DE_ESTADO = /^(?:amber|red)-\d{2,3}$/;
const PREFIXO_COR = "(?:bg|text|border(?:-[trblxy])?|ring(?:-offset)?|outline|divide|fill|stroke|decoration|placeholder|accent|caret)";
const CLASSE_COR = new RegExp(`(?<![\\w-])(?:[a-z-]+:)*${PREFIXO_COR}-([a-z]+(?:-\\d{2,3})?)(?:\\/\\d+)?(?![\\w-])`, "g");
const NAO_COR = /^(xs|sm|base|lg|xl|\d?xl|left|right|center|justify|start|end|wrap|nowrap|balance|pretty|ellipsis|clip|none|solid|dashed|dotted|double|hidden|collapse|separate|inset|cover|contain|auto|fixed|local|scroll|repeat|x|y|t|r|b|l|s|e|opacity|offset|spacing|origin|no|top|bottom)$/;

test("2. nenhum estilo inline nem cor fora dos tokens nos ficheiros do protótipo; as réguas da casa valem", () => {
  const achados: string[] = [];
  for (const f of ficheirosDoPrototipo()) {
    const s = fonteSemComentarios(ler(f));
    if (/\bstyle=\{/.test(s)) achados.push(`${f}: style inline`);
    for (const m of s.matchAll(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(/g)) achados.push(`${f}: cor à mão ${m[0]}`);
    for (const m of s.matchAll(/\b[a-z-]+-\[(?:#|rgb|hsl|color)/g)) achados.push(`${f}: cor arbitrária ${m[0]}`);
    if (/\btransition-all\b/.test(s)) achados.push(`${f}: transition-all`);
    if (/\b(?:bg|text|from|via|to)-gradient|\bbg-linear-|\bbg-radial-/.test(s)) achados.push(`${f}: gradiente`);
    for (const m of s.matchAll(CLASSE_COR)) {
      const cor = m[1];
      if (NAO_COR.test(cor) || /^\d/.test(cor)) continue;
      if (!TOKENS.has(cor) && !ESTADO_DA_CASA.has(cor) && !PALETA_DE_ESTADO.test(cor)) achados.push(`${f}: cor fora dos tokens ${m[0]}`);
    }
    for (const v of [...violacoesEstilo(s), ...violacoesAdendo(s)]) achados.push(`${f}:${v.linha} régua ${v.tipo} ${v.classe}`);
  }
  assert.deepEqual(achados, []);
});

/** Um quadrado/círculo com fundo e tamanho fixo que só embrulha um ícone (o "cartão de tema" proibido). */
const ICONE_EM_QUADRADO =
  /<(?:span|div)\b[^>]*className=["{`][^"`}]*(?=[^"`}]*(?<![\w-])(?:size-\d+|h-\d+\b[^"`}]*(?<![\w-])w-\d+|w-\d+\b[^"`}]*(?<![\w-])h-\d+))(?=[^"`}]*\brounded)(?=[^"`}]*\bbg-)[^"`}]*["}`][^>]*>\s*<[A-Z]\w*\b/g;

test("3. nenhum ícone dentro de quadrado usado como cartão de tema", () => {
  const achados: string[] = [];
  for (const f of ficheirosDoPrototipo()) for (const m of fonteSemComentarios(ler(f)).matchAll(ICONE_EM_QUADRADO)) achados.push(`${f}: ${m[0].slice(0, 80)}`);
  assert.deepEqual(achados, []);
  assert.equal([...`<span className="flex h-10 w-10 items-center justify-center rounded-lg bg-sage-100"><Wifi className="h-5 w-5" /></span>`.matchAll(ICONE_EM_QUADRADO)].length, 1);
});

test("4. as capturas de referência existem: 8 telas × 390 e 1280, cada uma com o texto visível (.txt)", () => {
  const cs = capturasDoPrototipo();
  assert.equal(cs.length, 16);
  assert.deepEqual(cs.slice(0, 2).map((c) => [c.arquivo, c.rota, c.largura, c.altura]), [
    ["tela-1-390.png", "/laboratorio/prototipos/vistoria-guiada/1", 390, 844],
    ["tela-1-1280.png", "/laboratorio/prototipos/vistoria-guiada/1", 1280, 900],
  ]);
  assert.equal(new Set(cs.map((c) => c.arquivo)).size, 16);
  const faltam = cs.flatMap((c) => [c.arquivo, c.arquivo.replace(/\.png$/, ".txt")]).filter((n) => !existsSync(join(RAIZ, PASTA_CAPTURAS, n)));
  assert.deepEqual(faltam, []);
});

test("C1 (tela 7): a comparação preparada pela IA diz isso; a decisão é de uma pessoa da equipe; nenhum nome inventado", () => {
  assert.match(ANALISE_DA_VIVA.preparo, /assistente de IA da Viva/);
  assert.match(ANALISE_DA_VIVA.decisao, /pessoa da equipe da Viva/);
  const t7 = corpoDaTela(7);
  // Os passos da divergência (fora da função, logo acima dela) levam o preparo e a decisão; a tela desenha esses passos.
  const passos = telas().match(/const PASSOS_DIVERGENCIA = \[[\s\S]*?\] as const;/)?.[0] ?? "";
  assert.match(passos, /ANALISE_DA_VIVA\.preparo/);
  assert.match(passos, /ANALISE_DA_VIVA\.decisao/);
  assert.match(t7, /PASSOS_DIVERGENCIA\.map/);
  assert.match(t7, /ANALISE_DA_VIVA\.falar/);
  // Só as partes do ensaio (e a advogada da pendência P2) têm nome; nenhum revisor com nome de gente inventado.
  assert.deepEqual([...PESSOAS_DO_ENSAIO], ["Marina Costa", "Paulo Mendes"]);
  for (const f of ficheirosDoPrototipo()) {
    const s = fonteSemComentarios(ler(f));
    assert.doesNotMatch(s, /\bCamila\b/, `${f}: nome de revisor inventado`);
    for (const m of s.matchAll(/\b(?:com|fale com|falar com|a|o)\s+([A-Z][a-zà-ú]+)\b(?=[,. ])/g)) {
      const nome = m[1];
      if (["Marina", "Paulo", "Viva", "Beatriz", "Check", "Selo", "Tibery", "Uberlândia", "Consul", "Electrolux", "PDF"].includes(nome)) continue;
      if (/^[A-Z][a-zà-ú]+$/.test(nome) && /^(?:Ana|Bruno|Camila|Carla|Carlos|Fernanda|João|Joana|Julia|Júlia|Lucas|Luiza|Mariana|Pedro|Rafael|Sofia)$/.test(nome)) {
        assert.fail(`${f}: nome de pessoa fora do ensaio: ${nome}`);
      }
    }
  }
  assert.doesNotMatch(t7, /Falar com a [A-Z](?!.*equipe)/);
});

test("C2 (tela 6): o prazo de conferência fica pendente da Dra. Beatriz (P2), marcado como pendente", () => {
  assert.match(PRAZO_CONFERENCIA.titulo, /em definição/);
  assert.match(PRAZO_CONFERENCIA.texto, /Pendente P2/);
  assert.match(PRAZO_CONFERENCIA.texto, /Dra\. Beatriz/);
  assert.match(PRAZO_CONFERENCIA.texto, /número de dias/);
  assert.match(PRAZO_CONFERENCIA.texto, /silêncio/);
  assert.doesNotMatch(`${PRAZO_CONFERENCIA.titulo} ${PRAZO_CONFERENCIA.texto}`, /Daniel/);
  // O prazo pendente não é dado como regra: nada de "conta como aceito" afirmado.
  assert.doesNotMatch(PRAZO_CONFERENCIA.texto, /(?<!se )conta como aceito\./);
  assert.match(corpoDaTela(6), /PRAZO_CONFERENCIA\.texto/);
});

test("C3 (tela 1): o momento é só indicador, vem do contrato; nenhum botão nem chip na escolha do momento", () => {
  assert.equal(CONTRATO.momento, "Check-in");
  assert.match(MOMENTO.origem(CONTRATO), /^Vem do contrato VN-2611-0087/);
  const t1 = corpoDaTela(1);
  const i = t1.indexOf('data-testid="vg-momento"');
  assert.ok(i >= 0, "o indicador do momento existe");
  const bloco = t1.slice(t1.lastIndexOf("<div", i), t1.indexOf("</div>", i));
  assert.doesNotMatch(bloco, /<Chip\b|<button\b|<Button\b|<a\b|onClick|aria-pressed/);
  assert.match(bloco, /CONTRATO\.momento/);
  assert.doesNotMatch(t1, /<Chip\b/);
});

/** Palavras de causa: a leitura automática nunca as usa (ela descreve o que se vê). */
const CAUSA = /\bcausas?\b|umidade|humidade|infiltra|vazament|mofo|bolor|ferrugem|goteira|causad|por causa|devido|provoc|mau uso|batida|queda/i;

test("C4 (telas 5 e 6): a leitura automática descreve a aparência, nunca a causa; as notas das partes ficam como elas escreveram", () => {
  assert.ok(SUGESTOES.length >= 5);
  for (const s of SUGESTOES) assert.doesNotMatch(s.leitura, CAUSA, `tela 5, ${s.item}: "${s.leitura}"`);
  for (const c of CONFERENCIA) assert.doesNotMatch(c.leitura, CAUSA, `tela 6, ${c.item}: "${c.leitura}"`);
  // O aviso diz que a leitura NÃO dá a causa ("sem dizer a causa"); fora essa negação, nenhuma palavra de causa.
  assert.match(LEITURA_AUTOMATICA.aviso, /descreve o que (?:se vê|aparece)[^.]*, sem dizer a causa\./);
  assert.doesNotMatch(`${LEITURA_AUTOMATICA.aviso.replace(", sem dizer a causa.", ".")} ${LEITURA_AUTOMATICA.rotulo}`, CAUSA);
  const armario = CONFERENCIA.find((c) => c.item === "Armário sob a pia");
  assert.ok(armario, "o item contestado está na conferência");
  assert.equal(armario.leitura, "Dano · mancha escura no fundo, cerca de 20 cm");
  // A nota da parte não é reescrita: a do Paulo segue com as palavras dele.
  assert.match(armario.notaDaParte ?? "", /vazamento/);
  assert.match(corpoDaTela(5), /s\.leitura/);
  assert.match(corpoDaTela(6), /c\.leitura/);
  assert.match(corpoDaTela(5), /LEITURA_AUTOMATICA\.aviso/);
  // O detector apanha a causa.
  assert.match("Dano · mancha de umidade no fundo", CAUSA);
  assert.doesNotMatch("Dano · mancha escura no fundo, cerca de 20 cm", CAUSA);
});

test("C5: o protótipo vive no laboratório do repositório (ChatViva escondido, mapa de cobertura com as specs)", () => {
  assert.match(ler("src/components/ajuda/viva-chat.tsx"), /"\/laboratorio\/prototipos\/vistoria-guiada"/);
  const mapa = JSON.parse(ler("tests/e2e/cobertura.json"));
  const e = mapa.paginas["/laboratorio/prototipos/vistoria-guiada/[tela]"];
  assert.ok(e, "a página está no mapa de cobertura");
  assert.deepEqual(e.specs, ["t2370-f1-vistoria-guiada-capturas", "t2371-f1-vistoria-guiada-fidelidade"]);
  for (const s of e.specs) assert.ok(existsSync(join(RAIZ, "tests/e2e/specs", `${s}.spec.ts`)), s);
});

test("C6 (Pista 3): a t2370 só regera as capturas a pedido — numa corrida normal não escreve, e a t2371 compara com as do repositório", () => {
  // Sem esta guarda, o laboratório corre a t2370 antes da t2371 no mesmo runner: as capturas são regravadas a partir da
  // rota e a t2371 compara a rota consigo mesma (passa com qualquer mudança). A guarda vem antes de qualquer escrita.
  const s = fonteSemComentarios(ler("tests/e2e/specs/t2370-f1-vistoria-guiada-capturas.spec.ts"));
  const guarda = s.indexOf('test.skip(process.env.GERAR_CAPTURAS_F1 !== "1"');
  assert.ok(guarda >= 0, "a t2370 salta sem GERAR_CAPTURAS_F1=1");
  for (const escrita of ["mkdirSync(", "writeFileSync(", "screenshot({ path"]) {
    const i = s.indexOf(escrita, s.indexOf("import { PASTA_CAPTURAS"));
    assert.ok(i < 0 || i > guarda, `${escrita} só depois da guarda`);
  }
  // A t2371 nunca escreve na pasta das capturas.
  assert.doesNotMatch(fonteSemComentarios(ler("tests/e2e/specs/t2371-f1-vistoria-guiada-fidelidade.spec.ts")), /writeFileSync|mkdirSync|screenshot\(\{ path/);
});

test("C7 (Pista 3): o total de itens é coerente — a lista da tela 2 soma o que as telas 1, 3, 7 e 8 dizem", async () => {
  const f = await import("./fixtures.ts");
  const soma = f.COMODOS.reduce((t, c) => t + Number(/(\d+) itens$/.exec(c.itens)![1]), 0);
  assert.equal(f.TOTAL_ITENS, soma, "TOTAL_ITENS é a soma do roteiro");
  assert.equal(f.RESUMO_FINAL.find((r) => r.k === "Itens")!.v, String(soma), "resumo da tela 8");
  assert.equal(f.ACHADOS_FINAIS.reduce((t, a) => t + a.v, 0), soma, "os achados finais somam o total");
  // As telas não escrevem o total à mão: leem TOTAL_ITENS.
  const telas = fonteSemComentarios(ler("src/components/vistoria-guiada-prototipo/telas.tsx")).replace(/origin-\[[^\]]*\]/g, "");
  assert.doesNotMatch(telas, /(?<![-\w[.])(49|50)(?![\w%\]])/, "nenhum total escrito à mão nas telas");
  assert.ok((telas.match(/TOTAL_ITENS/g) ?? []).length >= 4, "telas 1, 3 e 7 leem TOTAL_ITENS");
});

test("C8 (Pista 3): as 16 capturas refazem-se no laboratório, pela rotina das linhas de base, e saem para revisão", () => {
  const wf = ler(".github/workflows/linhas-de-base.yml");
  assert.match(wf, /so_capturas_f1:/, "o disparo manual tem a opção das capturas da F1");
  const passo = wf.slice(wf.indexOf("- name: Refazer as capturas do protótipo F1"), wf.indexOf("- name: Listar o que mudou"));
  assert.match(passo, /npx playwright test t2370-f1-vistoria-guiada-capturas/);
  assert.match(passo, /GERAR_CAPTURAS_F1: "1"/);
  assert.match(passo, /mcr\.microsoft\.com\/playwright:/, "na imagem oficial do Playwright, como as imagens-base");
  assert.match(wf, /git ls-files -m -o --exclude-standard tests\/e2e\/visual docs\/capturas\/f1-vistoria-guiada/, "as capturas entram na evidência");
});
