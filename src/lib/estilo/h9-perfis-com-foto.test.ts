/*
  H9 (auditoria Hallmark das páginas públicas, 05/12; classificado pelo Gerente): os cartões de perfil de "Para quem é", na
  página inicial, tinham um ícone sozinho num quadrado ao lado do título. Regra do Daniel (16/10): cartão de categoria
  ganha a foto profissional do tema, nunca um ícone sozinho. A foto de cada perfil já existe; o quadrado do ícone sai.
  Fora do âmbito, por decisão do Gerente (05/12, Ec2): a ofuscação deliberada (por exemplo, o endereço da imagem partido
  em dois textos concatenados numa constante). A trava guarda contra o defeito voltar por descuido (ícone no quadrado,
  imagem por endereço, emoji), não contra quem esconde de propósito; isso é matéria de revisão de código.
  Pela mesma razão fica fora (Ed1) o emoji calculado a partir do número do carácter (String.fromCodePoint e afins).
  Roda: node --test src/lib/estilo/h9-perfis-com-foto.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const pagina = fonteSemComentarios(readFileSync(new URL("../../app/(public)/page.tsx", import.meta.url), "utf8"));
const i = pagina.indexOf("{PERSONAS.map(");
const bloco = pagina.slice(i, pagina.indexOf("</section>", i));

/** O texto com os escapes de carácter avaliados (JS: \u{…}, \uXXXX, \xXX; HTML: &#x…; e &#…;), para o emoji em escape aparecer. */
/*
  Os caracteres que fazem de ícone: o emoji (Extended_Pictographic) e, por decisão do Gerente (05/12, Ed5), os
  decorativos da mesma família — estrelas e enfeites (★ ☆ ✦ ✧ ✩–✰ ⋆ ⁂ ※ ❖ ❦ ❧ ☙ ⁕ ⸙…): os blocos Símbolos diversos
  (U+2600–26FF), Dingbats (U+2700–27BF), Formas geométricas (U+25A0–25FF), Símbolos e setas diversos (U+2B00–2BFF), e os
  avulsos ⋆ (22C6), ⁂ (2042), ⁑ (2051), ⁕ (2055), ※ (203B), ⸙ (2E19).
*/
const CARACTER_DE_ICONE = /[\p{Extended_Pictographic}\u2600-\u27BF\u25A0-\u25FF\u2B00-\u2BFF\u22C6\u2042\u2051\u2055\u203B\u2E19]/u;

function comEscapesAvaliados(t: string): string {
  return t
    .replace(/\\u\{([0-9a-f]+)\}/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\x([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)));
}


test("cada cartão de perfil leva a foto profissional do perfil (BrandImage com PERSONA_PHOTOS)", () => {
  assert.ok(i > 0, "falta a lista de perfis");
  assert.match(bloco, /<BrandImage\s+src=\{PERSONA_PHOTOS\[p\.id\]\}/);
  for (const id of ["executivos", "saude", "familias", "nomades"]) assert.match(pagina, new RegExp(`${id}: PHOTOS\\.personas\\.${id},`), id);
});

test("nenhum ícone nos cartões de perfil: nem o quadrado do ícone, nem o mapa de ícones", () => {
  assert.doesNotMatch(bloco, /<Icon\b|PERSONA_ICONS|place-items-center rounded-lg bg-surface-2/);
  assert.doesNotMatch(pagina, /PERSONA_ICONS/);
  // Nenhum ícone do lucide dentro do bloco dos perfis.
  assert.doesNotMatch(bloco, /<(Briefcase|Stethoscope|Users|Laptop)\b/);
});

// Mordida da Pista 3 (05/12): fugiam um ícone fora dos quatro antigos num quadrado de canto diferente e um ícone solto,
// sem quadrado. A regra passa a ser a do Daniel, inteira: a foto é a ÚNICA imagem do cartão de perfil. Dentro do bloco
// dos perfis, o único componente (nome com maiúscula) é o BrandImage, uma vez só; nenhum ícone de nenhuma biblioteca,
// nenhum svg/img/picture, nenhuma referência a ícone (p.icon, Icon), nenhum emoji.
test("qualquer ícone fica proibido nos cartões de perfil: a foto é a única imagem do cartão", () => {
  assert.ok(i > 0, "falta a lista de perfis");
  const componentes = [...bloco.matchAll(/<([A-Z][\w.]*|[a-z]\w*\.[\w.]+)\b/g)].map((m) => m[1]);
  assert.deepEqual(componentes, ["BrandImage"], `componentes no cartão de perfil: ${componentes.join(", ")}`);
  assert.doesNotMatch(bloco, /<(svg|img|picture|use|path|i|object|embed|image|iframe|style)\b/);
  assert.doesNotMatch(bloco, /icon/i);
  // Re-mordida (05/12, Ec8): o emoji também em escape (\u{1F3E0}, \uD83C\uDFE0, \x…, &#x1F3E0;, &#127968;) cai.
  assert.doesNotMatch(comEscapesAvaliados(bloco), CARACTER_DE_ICONE);
  // Re-mordida (05/12, Ec6/Ec7): nenhum atributo de origem, de capa ou de dados no bloco além do src da foto (BrandImage):
  // apanha o campo de formulário do tipo imagem (<input type="image" src>), o vídeo com capa (poster), o object (data).
  const semAFoto = bloco.replace(/<BrandImage\b[^>]*?\/>/g, "");
  assert.equal((bloco.match(/<BrandImage\b/g) ?? []).length, 1, "a foto (BrandImage) é uma e só uma");
  assert.doesNotMatch(semAFoto, /(?:^|[\s{(,])(?:src|srcSet|srcset|poster|data|xlinkHref|xlink:href|href)\s*[=:]/, "atributo de origem/capa/dados fora da foto");
  assert.doesNotMatch(semAFoto, /<(video|audio|source|track|input)\b/);
});

/*
  Re-mordida da Pista 3 (05/12): fugiam (a) um ícone desenhado a partir de um mapa que vive FORA do bloco dos perfis (o
  antigo mapa de ícones com outro nome, por exemplo com elementos JSX como valores ou via createElement) e (b) um ícone
  por imagem de fundo em CSS, num quadrado. Por isso:
  (a) cada identificador que o bloco usa é seguido até à definição (na página ou no módulo de onde é importado, e daí
      para dentro, recursivamente). Falha se vier de uma biblioteca de ícones, ou se a definição tiver um componente de
      biblioteca de ícones, um tipo de ícone, JSX com componente, createElement/cloneElement ou svg;
  (b) nenhuma imagem de fundo nem máscara no bloco: bg-[url(…)], bg-[image:…], bg-(image:…), mask-*, backgroundImage,
      background/mask com url() no estilo, nem classes ou variáveis CSS do projeto que levem url().
*/
const RAIZ_SRC = new URL("../../", import.meta.url);
/** Imagem por endereço, em qualquer forma: url(…), image-set(…), -webkit-image-set(…), image(…). */
const IMAGEM_POR_ENDERECO = /\b(?:url|image-set|image)\s*\(/i;
const BIBLIOTECA_DE_ICONES = /^(lucide-react|react-icons(\/.*)?|@heroicons\/.*|@phosphor-icons\/.*|@tabler\/icons.*|@radix-ui\/react-icons|.*icon.*|.*icone.*)$/i;
const PALAVRAS = new Set("const let var function return if else for of in new typeof true false null undefined key className src alt sizes i p map return div span h3 p section".split(" "));

function lerModulo(spec: string, de: URL): { url: URL; src: string } | null {
  let base: URL;
  if (spec.startsWith("@/")) base = new URL(spec.slice(2), RAIZ_SRC);
  else if (spec.startsWith(".")) base = new URL(spec, de);
  else return null;
  for (const ext of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) {
    const u = new URL(base.href + ext);
    if (existsSync(u) && statSync(u).isFile()) return { url: u, src: readFileSync(u, "utf8") };
  }
  return null;
}
function imports(src: string): Map<string, string> {
  const m = new Map<string, string>();
  for (const i of src.matchAll(/import\s+(?:type\s+)?([\s\S]*?)\s+from\s+["']([^"']+)["']/g)) {
    const [, nomes, origem] = i;
    for (const n of nomes.replace(/[{}]/g, ",").split(",")) {
      const nome = n.trim().split(/\s+as\s+/).pop()?.replace(/^type\s+/, "").replace(/^\*\s*/, "").trim();
      if (nome) m.set(nome, origem);
    }
  }
  return m;
}
/** O texto da declaração de `nome` no ficheiro (const/let/var/function/class), até fechar. */
function declaracao(src: string, nome: string): string | null {
  const re = new RegExp(String.raw`(?:^|[\s;])(?:export\s+)?(?:const|let|var|function|class)\s+${nome.replace(/\$/g, "\\$")}\b`, "m");
  const m = re.exec(src);
  if (!m) return null;
  let prof = 0, k = m.index + m[0].length, comecou = false;
  const ehFuncao = /\bfunction\b/.test(m[0]);
  for (; k < src.length; k++) {
    const c = src[k];
    if ("{[(".includes(c)) { prof++; comecou = true; }
    else if ("}])".includes(c)) { prof--; if (ehFuncao && c === "}" && prof === 0) { k++; break; } }
    else if (!ehFuncao && prof === 0 && (c === ";" || (c === "\n" && comecou))) break;
  }
  return src.slice(m.index, k);
}
// Tira as strings, mas guarda as expressões dos templates (`${BASE}x` → BASE), que também levam valores ao bloco.
const semStrings = (t: string) => t.replace(/`(?:\\.|[^`\\])*`/g, (m) => " " + [...m.matchAll(/\$\{([^}]*)\}/g)].map((x) => x[1]).join(" ") + " ").replace(/(["'])(?:\\.|(?!\1).)*\1/g, " ");
const identificadores = (t: string) => new Set([...semStrings(t).replace(/\.\.\./g, " ").matchAll(/(?<![.\w$])[A-Za-z_$][\w$]*/g)].map((x) => x[0]).filter((x) => !PALAVRAS.has(x)));

function origemDeIcone(nome: string, src: string, url: URL, vistos: Set<string>, prof = 0): string | null {
  const chave = `${url.href}#${nome}`;
  if (vistos.has(chave) || prof > 8) return null;
  vistos.add(chave);
  const imp = imports(src);
  const origem = imp.get(nome);
  if (origem) {
    if (BIBLIOTECA_DE_ICONES.test(origem)) return `${nome} vem de ${origem}`;
    if (/\.(css|scss|sass|less)$/.test(origem)) {
      const u = origem.startsWith("@/") ? new URL(origem.slice(2), RAIZ_SRC) : new URL(origem, url);
      return existsSync(u) && IMAGEM_POR_ENDERECO.test(readFileSync(u, "utf8")) ? `${nome} vem de ${origem}, com imagem por endereço` : null;
    }
    const mod = lerModulo(origem, url);
    return mod ? origemDeIcone(nome, mod.src, mod.url, vistos, prof + 1) : null;
  }
  const dec = declaracao(src, nome);
  if (!dec) return null;
  const doIcone = [...imp].filter(([, o]) => BIBLIOTECA_DE_ICONES.test(o)).map(([n]) => n);
  const usaIcone = doIcone.find((n) => new RegExp(String.raw`(?<![\w$])${n}(?![\w$])`).test(dec.slice(dec.indexOf(nome) + nome.length)));
  if (usaIcone) return `${nome} usa o ícone ${usaIcone}`;
  if (/\b(LucideIcon|IconType|SVGProps|createElement|cloneElement)\b|<[A-Z][\w.]*|<svg\b/.test(dec.slice(dec.indexOf(nome) + nome.length))) return `${nome} desenha um componente/ícone`;
  if (IMAGEM_POR_ENDERECO.test(dec.slice(dec.indexOf(nome) + nome.length))) return `${nome} guarda uma imagem por endereço (url(…))`;
  // Re-mordida (05/12, Ed3): o emoji (e os decorativos) guardado numa constante ou num mapa, com os escapes avaliados.
  const car = CARACTER_DE_ICONE.exec(comEscapesAvaliados(dec.slice(dec.indexOf(nome) + nome.length)));
  if (car) return `${nome} guarda um carácter de ícone (${car[0]})`;
  for (const id of identificadores(dec.slice(dec.indexOf(nome) + nome.length))) {
    if (id === nome) continue;
    const r = origemDeIcone(id, src, url, vistos, prof + 1);
    if (r) return `${nome} → ${r}`;
  }
  return null;
}

function cssComUrl(): { classes: string[]; variaveis: string[] } {
  const regras: { nomes: string[]; corpo: string }[] = [];
  const andar = (u: URL) => {
    for (const n of readdirSync(u)) {
      const f = new URL(n, u.href.endsWith("/") ? u : new URL(u.href + "/"));
      if (statSync(f).isDirectory()) { if (n !== "node_modules") andar(new URL(f.href + "/")); continue; }
      if (!/\.(css|scss|sass|less)$/.test(n)) continue;
      // Só os comentários /* */ do CSS (o ajudante da casa também corta "//", o que estragaria url(https://…)).
      const css = readFileSync(f, "utf8").split("/*").map((parte, k) => (k === 0 ? parte : parte.slice(parte.indexOf("*/") + 2))).join("");
      for (const r of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const [, sel, corpo] = r;
        const nomes = [...sel.matchAll(/\.([\w-]+)/g)].map((c) => c[1]);
        const util = /@utility\s+([\w-]+)/.exec(sel);
        if (util) nomes.push(util[1]);
        regras.push({ nomes, corpo });
      }
    }
  };
  andar(RAIZ_SRC);
  // Variáveis com imagem por endereço, em cadeia (--a: url(…); --b: var(--a)).
  const variaveis = new Set<string>();
  for (let mudou = true; mudou; ) {
    mudou = false;
    for (const { corpo } of regras) for (const d of corpo.matchAll(/(--[\w-]+)\s*:([^;]*)/g)) {
      const leva = IMAGEM_POR_ENDERECO.test(d[2]) || [...d[2].matchAll(/var\(\s*(--[\w-]+)/g)].some((v) => variaveis.has(v[1]));
      if (leva && !variaveis.has(d[1])) { variaveis.add(d[1]); mudou = true; }
    }
  }
  const classes = new Set<string>();
  for (const { nomes, corpo } of regras) {
    const leva = IMAGEM_POR_ENDERECO.test(corpo) || /mask/i.test(corpo) || [...corpo.matchAll(/var\(\s*(--[\w-]+)/g)].some((v) => variaveis.has(v[1]));
    if (leva) for (const n of nomes) classes.add(n);
  }
  // Variáveis de tema (Tailwind) com imagem viram utilitários: --background-image-x / --image-x → bg-x.
  for (const v of variaveis) { const m = /^--(?:background-image|image|bg)-([\w-]+)$/.exec(v); if (m) classes.add(`bg-${m[1]}`); }
  return { classes: [...classes], variaveis: [...variaveis] };
}

test("nem mapa de ícones a alimentar os cartões de perfil (onde quer que viva), nem ícone por imagem de fundo", () => {
  assert.ok(i > 0, "falta a lista de perfis");
  const urlPagina = new URL("../../app/(public)/page.tsx", import.meta.url);
  const fonte = readFileSync(urlPagina, "utf8");
  const achados: string[] = [];
  // O BrandImage é a foto (o único componente permitido no cartão); o ImageOff dele é só a reserva de foto quebrada.
  for (const id of identificadores(bloco)) {
    if (id === "BrandImage") continue;
    const r = origemDeIcone(id, fonte, urlPagina, new Set());
    if (r) achados.push(r);
  }
  if (/\b(createElement|cloneElement)\b/.test(bloco)) achados.push("createElement no bloco");
  assert.deepEqual(achados, [], "mapas/ícones a alimentar os cartões de perfil");

  // Re-mordida (05/12): qualquer imagem por endereço que chegue ao bloco — ::before (content-[url(…)]), marcador de lista
  // (list-image-[url(…)]), borda (border-image), variável no próprio estilo, etiqueta <style>, constante — falha.
  assert.doesNotMatch(bloco, IMAGEM_POR_ENDERECO, "imagem por endereço (url(…)) no bloco dos cartões de perfil");
  assert.doesNotMatch(bloco, /dangerouslySetInnerHTML|(?:^|[\s"'`:])list-image-|border-image|borderImage|listStyleImage|(?:^|[\s"'`:])content-\[/);
  assert.doesNotMatch(bloco, /bg-\[(?:url|image:)|bg-\((?:image:|--)|(?:^|[\s"'`:])mask-|backgroundImage|maskImage|WebkitMask|\b(?:background|mask)\s*:\s*["'`][^"'`]*url\(/);
  const { classes, variaveis } = cssComUrl();
  const tokens = new Set([...bloco.matchAll(/[\w-]+/g)].map((t) => t[0]));
  assert.deepEqual(classes.filter((c) => tokens.has(c)), [], "classe CSS com imagem de fundo/máscara nos cartões de perfil");
  assert.deepEqual(variaveis.filter((v) => bloco.includes(v)), [], "variável CSS com url() nos cartões de perfil");
});
