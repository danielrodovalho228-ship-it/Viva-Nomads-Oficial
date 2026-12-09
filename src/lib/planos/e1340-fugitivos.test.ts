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

/*
  E1340 delta 4 (ORDEM-DUET-2002) — os fugitivos da re-mordida, com a proposta da Pista 3 aprovada:
    C8/C9  o componente por modo só tem os retornos de verdadeiro e de falso antes das duas saídas (nenhum ramo para o
           nulo, que devolveria um modo só — e o errado — na renderização do servidor);
    C10    a Central desenha os links da ajuda uma vez só, pelo linksDaAjuda com o modo como o leu (nunca também os do site);
    C10b   (ORDEM-DUET-2009) o contador vê também a leitura dos links por colchete e por desestruturação;
    C15    o detetor do modo começa em nulo (nem verdadeiro nem falso antes de ler a marca <html data-app>).
*/

/** O corpo de uma função exportada (das chavetas da assinatura até à chaveta que a fecha). */
function corpoDe(fonte: string, nome: string): string {
  const i = fonte.indexOf(`export function ${nome}(`);
  assert.ok(i >= 0, `export function ${nome}`);
  const a = fonte.indexOf("{", fonte.indexOf(")", fonte.indexOf("}:", i) >= 0 ? fonte.indexOf("}:", i) : i));
  let n = 0;
  for (let k = a; k < fonte.length; k++) {
    if (fonte[k] === "{") n++;
    else if (fonte[k] === "}" && --n === 0) return fonte.slice(a + 1, k);
  }
  throw new Error(`sem fim: ${nome}`);
}

/** Os defeitos do PorModo: qualquer ramo além de `app === true` e `app === false` antes das duas saídas. */
function defeitosDoPorModo(corpo: string): string[] {
  const erros: string[] = [];
  const ifs = [...corpo.matchAll(/\bif\s*\(([^)]*)\)/g)].map((m) => m[1].replace(/\s+/g, " ").trim());
  if (JSON.stringify(ifs) !== JSON.stringify(["app === true", "app === false"])) erros.push(`ramos: ${JSON.stringify(ifs)}`);
  if (/\?(?!\?)[^:]*:/.test(corpo.replace(/\?\./g, ""))) erros.push("ramo por ternário");
  if (/\bswitch\b|\?\?|&&|\|\|/.test(corpo)) erros.push("ramo por switch / ?? / && / ||");
  const retornos = [...corpo.matchAll(/\breturn\b/g)].length;
  if (retornos !== 3) erros.push(`retornos: ${retornos}`);
  if (!/if \(app === true\) return <>\{app_\}<\/>;/.test(corpo)) erros.push("verdadeiro → o app");
  if (!/if \(app === false\) return <>\{site\}<\/>;/.test(corpo)) erros.push("falso → o site");
  const ultimo = corpo.slice(corpo.lastIndexOf("return"));
  if (!/<span className="web-only">\{site\}<\/span>\s*<span className="app-only">\{app_\}<\/span>/.test(ultimo)) erros.push("a saída dupla (web-only + app-only)");
  return erros;
}

test("C8/C9 o componente por modo: só os retornos de verdadeiro e de falso antes das duas saídas (nenhum ramo para o nulo)", () => {
  const corpo = corpoDe(fonteSemComentarios(readFileSync("src/components/app/por-modo.tsx", "utf8")), "PorModo");
  assert.deepEqual(defeitosDoPorModo(corpo), []);
  const certo = `
  const app = useModoApp();
  if (app === true) return <>{app_}</>;
  if (app === false) return <>{site}</>;
  return (
    <>
      <span className="web-only">{site}</span>
      <span className="app-only">{app_}</span>
    </>
  );`;
  assert.deepEqual(defeitosDoPorModo(certo), []);
  const ramo = (linha: string) => certo.replace("  if (app === false)", `  ${linha}\n  if (app === false)`);
  for (const fugitivo of [
    ramo("if (app === null) return <>{site}</>;"),
    ramo("if (app === null) return <>{app_}</>;"),
    ramo("if (app == null) return <>{site}</>;"),
    ramo("if (app === undefined) return <>{site}</>;"),
    ramo("if (typeof app !== \"boolean\") return <>{site}</>;"),
    certo.replace("if (app === false) return <>{site}</>;", "if (app !== true) return <>{site}</>;"),
    certo.replace("if (app === true) return <>{app_}</>;", "if (app) return <>{app_}</>;"),
    certo.replace("if (app === false) return <>{site}</>;", "if (app === false) return <>{app_}</>;"),
    certo.replace("if (app === true) return <>{app_}</>;", "if (app === true) return <>{site}</>;"),
    certo.replace("  if (app === false)", "  return app === null ? <>{site}</> : null;\n  if (app === false)"),
    certo.replace('<span className="app-only">{app_}</span>', ""),
    certo.replace('<span className="web-only">{site}</span>', '<span className="web-only">{app_}</span>'),
  ]) assert.notDeepEqual(defeitosDoPorModo(fugitivo), [], fugitivo);
});

/** Os defeitos dos links da Central: outro desenho dos links além do linksDaAjuda com o modo lido. */
function defeitosDosLinks(fonteCrua: string): string[] {
  const erros: string[] = [];
  // C10c (ORDEM-DUET-2020): os escapes (\u006c, \u{6c}, \x6c) viram a letra antes de contar — "links" escrito por escape
  // conta como "links". Complemento: quem manda é a trava de render (e1340-c10-central.render.test.ts).
  const fonte = fonteCrua
    .replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\x([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
  const conta = (re: RegExp) => [...fonte.matchAll(re)].length;
  // C10b (ORDEM-DUET-2009): conta TODA leitura dos links — por ponto (p.links), por colchete (p["links"], p['links'],
  // p[`links`]) e por desestruturação ({ links } / { links: x }): qualquer palavra "links" no código conta como uma.
  if (conta(/\blinks\b/g) !== 1) erros.push(`leituras dos links (ponto, colchete ou desestruturação): ${conta(/\blinks\b/g)}`);
  if (conta(/\.links\b/g) !== 1) erros.push(`leituras de .links: ${conta(/\.links\b/g)}`);
  if (conta(/linksDaAjuda\(/g) !== 1) erros.push(`chamadas do linksDaAjuda: ${conta(/linksDaAjuda\(/g)}`);
  if (!/\{linksDaAjuda\(p\.links, app\)\.map\(\(l\) =>/.test(fonte)) erros.push("linksDaAjuda(p.links, app) desenhado");
  if (conta(/faq-link-/g) !== 1) erros.push(`desenhos do faq-link: ${conta(/faq-link-/g)}`);
  return erros;
}

test("C10 a Central desenha os links da ajuda uma vez só (pelo linksDaAjuda com o modo lido; nunca também os do site)", () => {
  const ajuda = fonteSemComentarios(readFileSync("src/components/ajuda/central-ajuda.tsx", "utf8"));
  assert.deepEqual(defeitosDosLinks(ajuda), []);
  const certo = "{linksDaAjuda(p.links, app).map((l) => (<Link key={l.href} data-testid={`faq-link-${p.id}`} />))}";
  assert.deepEqual(defeitosDosLinks(certo), []);
  const site = "{p.links?.map((l) => (<Link key={l.href} data-testid={`faq-link-${p.id}`} />))}";
  for (const fugitivo of [
    `${certo}\n{app === null && ${site.slice(1, -1)}}`,
    `<PorModo site={${site.slice(1, -1)}} app={${certo.slice(1, -1)}} />`,
    `${certo}\n<span className="web-only">${site}</span>`,
    `${certo}\n{linksDaAjuda(p.links, false).map((l) => (<Link key={l.href} />))}`,
    certo.replace("linksDaAjuda(p.links, app)", "linksDaAjuda(p.links, false)"),
    // C10b: os links do site desenhados outra vez, lidos por colchete ou por desestruturação, sem o faq-link.
    `${certo}\n{p["links"]?.map((l) => (<Link key={l.href} href={l.href} />))}`,
    `${certo}\n{p['links']?.map((l) => (<Link key={l.href} href={l.href} />))}`,
    `${certo}\n{p[\`links\`]?.map((l) => (<Link key={l.href} href={l.href} />))}`,
    `${certo}\n{(({ links }) => links?.map((l) => (<Link key={l.href} href={l.href} />)))(p)}`,
    `const { links: doSite } = p;\n${certo}\n{doSite?.map((l) => (<Link key={l.href} href={l.href} />))}`,
    // C10c (ORDEM-DUET-2020): a palavra "links" escrita com escapes (unicode \u006c / \u{6c} e hexadecimal \x6c).
    `${certo}\n{p["\\u006cinks"]?.map((l) => (<Link key={l.href} href={l.href} />))}`,
    `${certo}\n{p['\\u{6c}inks']?.map((l) => (<Link key={l.href} href={l.href} />))}`,
    `${certo}\n{p["\\x6cinks"]?.map((l) => (<Link key={l.href} href={l.href} />))}`,
    `${certo}\n{p["li\\u006Eks"]?.map((l) => (<Link key={l.href} href={l.href} />))}`,
  ]) assert.notDeepEqual(defeitosDosLinks(fugitivo), [], fugitivo);
});

test("C15 o detetor do modo começa em nulo e só depois de montar lê a marca <html data-app>", () => {
  const corpo = corpoDe(fonteSemComentarios(readFileSync("src/lib/use-native.ts", "utf8")), "useModoApp");
  assert.match(corpo, /^\s*const \[modo, setModo\] = useState<boolean \| null>\(null\);/);
  assert.equal([...corpo.matchAll(/useState/g)].length, 1, "um só estado");
  assert.match(corpo, /useEffect\(\(\) => \{\s*setModo\(document\.documentElement\.getAttribute\("data-app"\) === "1"\);\s*\}, \[\]\);/);
  assert.match(corpo, /return modo;\s*$/);
});
