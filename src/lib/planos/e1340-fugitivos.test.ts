/* Roda: node --test src/lib/planos/e1340-fugitivos.test.ts
  E1340 delta 2 (ORDEM-DUET-1973) — os quatro fugitivos da mordida da Pista 3 no 4398, um caso para cada:
    X2b  a resposta do modelo no app que só remete à página de preços (/precos), sem "planos" nem "carteira", vira a frase fixa;
    X6b  a frase fixa vale também na rota "contato" (pedido de contato de terceiro que pergunta de planos), não só na "ia";
    X7b  a frase fixa sai exacta, sem a abertura ("Olá…") que a primeira resposta da Viva leva;
    X19  a Ajuda, enquanto o modo ainda não se sabe (null, na renderização do servidor), usa os links do app, não os do site.
  E1340 delta 3 (ORDEM-DUET-1981) — o fugitivo X19c: na Central de Ajuda, a leitura do modo com um falso por omissão
  (`useModoApp() ?? false`) fazia o nulo virar "site" antes de chegar ao linksDaAjuda, e a Ajuda desenhada no servidor
  mostrava a porta dos planos. A trava passa a exigir a leitura do modo SEM valor por omissão, nos três leitores do E1340.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { RESPOSTA_PLANOS_APP, linksDaAjuda, respostaParaOApp } from "./app-sem-planos.ts";

const FRASE = "Não consigo ajudar com planos pelo aplicativo.";

const entrada = (texto: string, app: boolean, respostasIA = 1) => ({
  texto,
  categoria: "duvida",
  nome: "Ana",
  contexto: "",
  historico: [],
  respostasIA,
  prioridade: "p3" as const,
  temContratoAtivo: false,
  iaDisponivel: true,
  agora: new Date("2026-12-05T12:00:00Z"),
  app,
});
const modelo = (texto: string, chamadas: string[] = []) => async (req: { system: string }) => {
  chamadas.push(req.system);
  return { content: [{ type: "text", text: texto }], stop_reason: "end_turn" };
};

test("X2b a remissão à página de preços, sozinha, também vira a frase fixa no app (filtro, chamado e chat); no site fica", async () => {
  const soPrecos = "Os valores estão na página /precos do site.";
  assert.doesNotMatch(soPrecos, /planos?\b|carteira/i, "o caso não tem outra palavra que o filtro apanhe");
  assert.equal(respostaParaOApp(soPrecos), FRASE);
  const { atenderViva } = await import("../atendimento/viva-motor.ts");
  const r = await atenderViva(entrada("Quanto custa anunciar?", true), modelo(soPrecos) as never, {});
  assert.equal(r.resposta, FRASE);
  const { responderChatViva } = await import("../atendimento/viva-chat.ts");
  const deps = (app: boolean) => ({ ativa: true, app, limite: async () => "ok" as const, modelo: async () => soPrecos });
  const chat = await responderChatViva(deps(true), { mensagens: [{ role: "user", content: "Quanto custa anunciar?" }] });
  assert.equal((chat.body as { resposta: string }).resposta, FRASE);
  const site = await responderChatViva(deps(false), { mensagens: [{ role: "user", content: "Quanto custa anunciar?" }] });
  assert.equal((site.body as { resposta: string }).resposta, soPrecos);
});

test("X6b no app, pergunta de planos que cai na rota 'contato' recebe a frase fixa, sem modelo; no site, a recusa do contato", async () => {
  const { rotear } = await import("../atendimento/viva-regras.ts");
  const texto = "Me passa o telefone do proprietário? E quais são os planos?";
  assert.equal(rotear(texto, { categoria: "duvida", temContratoAtivo: false, respostasIA: 1 }).rota, "contato");
  const { atenderViva } = await import("../atendimento/viva-motor.ts");
  const chamadas: string[] = [];
  const r = await atenderViva(entrada(texto, true), modelo("x", chamadas) as never, {});
  assert.equal(r.resposta, FRASE);
  assert.equal(r.destino, "ia");
  assert.equal(chamadas.length, 0);
  const site = await atenderViva(entrada(texto, false), modelo("x") as never, {});
  assert.notEqual(site.resposta, FRASE);
});

test("X7b a frase fixa sai exacta mesmo na primeira resposta da Viva (sem a abertura); outra resposta leva a abertura", async () => {
  const { atenderViva } = await import("../atendimento/viva-motor.ts");
  const fuga = await atenderViva(entrada("Como funciona a taxa?", true, 0), modelo("A taxa cai com carteira grande.") as never, {});
  assert.equal(fuga.resposta, FRASE);
  const normal = await atenderViva(entrada("Como funciona a caução?", true, 0), modelo("A caução volta no fim.") as never, {});
  assert.notEqual(normal.resposta, "A caução volta no fim.", "a primeira resposta comum leva a abertura (o caso morde)");
  assert.ok(normal.resposta?.endsWith("A caução volta no fim."));
});

test("X19 a Ajuda: links do site só com o site confirmado (false); null (servidor) e true → os links do app", () => {
  const links = [{ href: "/precos", rotulo: "Preços" }, { href: "/como-funciona", rotulo: "Como funciona" }];
  assert.deepEqual(linksDaAjuda(links, false), links);
  assert.deepEqual(linksDaAjuda(links, null), [links[1]]);
  assert.deepEqual(linksDaAjuda(links, true), [links[1]]);
  assert.deepEqual(linksDaAjuda(undefined, null), []);
  const ajuda = fonteSemComentarios(readFileSync("src/components/ajuda/central-ajuda.tsx", "utf8"));
  assert.match(ajuda, /\{linksDaAjuda\(p\.links, app\)\.map\(\(l\) =>/);
  assert.equal(RESPOSTA_PLANOS_APP, FRASE);
});

/** Os leitores do modo app do E1340: cada um lê `const app = useModoApp();` e passa o nulo adiante, sem o trocar por nada. */
const LEITORES = ["src/components/ajuda/central-ajuda.tsx", "src/components/app/por-modo.tsx", "src/components/account/plano-gestor-conta.tsx"];

/** Os defeitos da leitura do modo: o que faz o nulo (ainda não se sabe) virar site ou app antes de chegar à função. */
function omissoesDoModo(fonte: string): string[] {
  const erros: string[] = [];
  const leituras = [...fonte.matchAll(/useModoApp\(\)/g)].length;
  const certas = [...fonte.matchAll(/\bconst app = useModoApp\(\);/g)].length;
  if (leituras !== 1 || certas !== 1) erros.push(`leituras do modo: ${leituras}, na forma \`const app = useModoApp();\`: ${certas}`);
  // O nulo trocado por um valor por omissão ou forçado a booleano, onde quer que o `app` se use.
  for (const m of fonte.matchAll(/\bapp\s*(?:\?\?|\|\||&&)|(?:!!|!)\s*app\b|Boolean\(\s*app\s*\)|\bapp\s*(?:=(?!=)|\?\?=|\|\|=)/g)) {
    const antes = fonte.slice(Math.max(0, m.index! - 6), m.index!);
    if (/const\s$/.test(antes)) continue; // a própria declaração
    if (fonte.startsWith("app={", m.index!)) continue; // a propriedade JSX `app={…}` do <PorModo>, não o modo lido
    erros.push(`o nulo do modo trocado: «${m[0].trim()}»`);
  }
  if (/\(\s*\{[^)]*\bapp\s*=/.test(fonte)) erros.push("o modo com valor por omissão num parâmetro");
  return erros;
}

test("X19c a leitura do modo app não tem valor por omissão: o nulo (servidor, hidratação) chega à função como nulo", () => {
  for (const f of LEITORES) {
    const fonte = fonteSemComentarios(readFileSync(f, "utf8"));
    assert.deepEqual(omissoesDoModo(fonte), [], f);
  }
  const ajuda = fonteSemComentarios(readFileSync(LEITORES[0], "utf8"));
  assert.match(ajuda, /\{linksDaAjuda\(p\.links, app\)\.map\(\(l\) =>/, "a Ajuda passa o modo como o leu");
  // O analisador apanha as formas do fugitivo e as suas primas; a leitura certa passa.
  const certa = "const app = useModoApp();\nlinksDaAjuda(p.links, app)";
  assert.deepEqual(omissoesDoModo(certa), []);
  for (const fugitivo of [
    "const app = useModoApp() ?? false;\nlinksDaAjuda(p.links, app)",
    "const app = useModoApp() || false;\nlinksDaAjuda(p.links, app)",
    "const app = useModoApp() === true;\nlinksDaAjuda(p.links, app)",
    "const app = !!useModoApp();\nlinksDaAjuda(p.links, app)",
    "const app = Boolean(useModoApp());\nlinksDaAjuda(p.links, app)",
    "const app = useModoApp();\nlinksDaAjuda(p.links, app ?? false)",
    "const app = useModoApp();\nlinksDaAjuda(p.links, !!app)",
    "const app = useModoApp();\nlinksDaAjuda(p.links, Boolean(app))",
    "const app = useModoApp();\nconst m = app || false;",
    "const modo = useModoApp();\nconst app = modo ?? false;\nlinksDaAjuda(p.links, app)",
    "function P({ app = false }) { const x = useModoApp(); return linksDaAjuda(l, app); }",
    "let app = useModoApp();\napp = app ?? false;",
  ]) assert.notDeepEqual(omissoesDoModo(fugitivo), [], fugitivo);
});
