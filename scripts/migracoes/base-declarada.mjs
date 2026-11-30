#!/usr/bin/env node
/*
  E1270 — a guarda da base declarada das migrações (ESPEC-E1270 v2 validada, lotes 46–51).

  O `create or replace` não tem memória: quem refaz uma função tem de partir, à mão, do texto da ÚLTIMA versão, e nada
  conferia que partiu (o E1265: a 0374 refez a documentos_fiscais_imutavel a partir de uma cópia antiga e perdeu o envio
  e a anulação). Para as migrações NOVAS (acima do limite congelado, 0376), esta guarda confere, só a ler os ficheiros:
    R1/R2  a função ou o gatilho refeito declara a base: `-- base: public.f(tipos) ← NNNN sha256:<12 hex>` (a última
           definição anterior e o hash do corpo normalizado dela); a função nova não declara base;
    R3     o aplicar-NNNN.sql refaz cada função com o mesmo corpo da migração, e só as que a migração cria;
    R4     o rollback repõe cada função refeita com o corpo da base, e apaga cada função nova;
    R5     as migrações até ao limite ficam congeladas no retrato (tests/migracoes/base-declarada.congeladas.json);
    R6     o gatilho recriado tem o `drop trigger if exists` antes e a sua própria linha de base (emenda 3);
    R7     cada linha do corpo normalizado da base que não está no novo vem declarada, com o motivo:
           `-- remove: public.f(tipos) "<linha normalizada>" — motivo`;
    R8     a função refeita lista todos os chamadores (funções, políticas, views e rpc( em src/), recalculados:
           `-- chamadores: public.f(tipos) ← a, b, politica:<tabela>.<nome>, view:<nome>, rpc:<src/...>`;
    R9     a função CRIADA com security definer tem, depois do create, `revoke all on function … from public, anon…`
           na migração e no aplicar (ou `-- sem-revoke: public.f(tipos) — motivo`);
    sobrecarga (emenda 1) — a função nova com o nome de outra viva declara o destino da antiga:
           `-- sobrecarga: public.f(tipos antigos) removida` (com o drop function) ou `… mantida — motivo`;
    B37    um rpc( em src/ (fora dos testes) com o nome que não é uma string entre aspas na própria chamada.

  A normalização (R1/R7): comentários fora, só fora das aspas simples (com '' como escape) e dos $x$ aninhados no corpo;
  minúsculas e espaços colapsados só no código; linhas vazias fora; a assinatura canónica (public.nome).

  Uso:
    node scripts/migracoes/base-declarada.mjs                     confere o repositório (sai com 1 se houver recusa)
    node scripts/migracoes/base-declarada.mjs --base <função>     imprime a(s) linha(s) -- base: pronta(s)
    node scripts/migracoes/base-declarada.mjs --gatilho <nome>    a linha -- base: de um gatilho
    node scripts/migracoes/base-declarada.mjs --chamadores <função>   a linha -- chamadores: recalculada
    node scripts/migracoes/base-declarada.mjs --remocoes <rascunho.sql>  as linhas -- remove: do rascunho, por justificar
    node scripts/migracoes/base-declarada.mjs --retrato            o JSON do retrato congelado
*/
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

export const LIMITE = "0376";
const ARQ_CONGELADAS = "tests/migracoes/base-declarada.congeladas.json";

// ── O tokenizador: código, texto e comentário ──────────────────────────────────────────────────────────────────────
const RE_DOLAR = /\$([A-Za-z_][A-Za-z0-9_]*)?\$/y;

/**
 * Parte o SQL em pedaços { tipo: "codigo" | "texto" | "comentario" | "fim", s }. Um $tag$ no nível de cima abre um corpo,
 * que é código (as mesmas regras); dentro do corpo, um $outra$ é texto até fechar. "fim" é um ; no nível de cima.
 */
export function tokenizar(sql) {
  const out = [];
  let i = 0;
  let corpo = null; // a tag do corpo aberto, ou null
  let buf = "";
  const empurra = (tipo, s) => {
    if (buf) out.push({ tipo: "codigo", s: buf });
    buf = "";
    out.push({ tipo, s });
  };
  while (i < sql.length) {
    const c = sql[i];
    if (c === "-" && sql[i + 1] === "-") {
      const fimLinha = sql.indexOf("\n", i);
      const j = fimLinha < 0 ? sql.length : fimLinha;
      empurra("comentario", sql.slice(i, j));
      i = j;
      continue;
    }
    if (c === "/" && sql[i + 1] === "*") {
      const j = sql.indexOf("*/", i + 2);
      const fim = j < 0 ? sql.length : j + 2;
      empurra("comentario", sql.slice(i, fim));
      i = fim;
      continue;
    }
    if (c === "'") {
      let j = i + 1;
      while (j < sql.length) {
        if (sql[j] === "'" && sql[j + 1] === "'") j += 2;
        else if (sql[j] === "'") break;
        else j++;
      }
      empurra("texto", sql.slice(i, j + 1));
      i = j + 1;
      continue;
    }
    if (c === "$") {
      RE_DOLAR.lastIndex = i;
      const m = RE_DOLAR.exec(sql);
      if (m) {
        const tag = m[0];
        if (corpo === null) {
          buf += tag;
          corpo = tag;
          i += tag.length;
          continue;
        }
        if (tag === corpo) {
          buf += tag;
          corpo = null;
          i += tag.length;
          continue;
        }
        // Um $x$ aninhado no corpo: texto até fechar.
        const j = sql.indexOf(tag, i + tag.length);
        const fim = j < 0 ? sql.length : j + tag.length;
        empurra("texto", sql.slice(i, fim));
        i = fim;
        continue;
      }
    }
    // Um identificador entre aspas ("…: a pessoa lê as suas; admin lê todas") é código e não termina a instrução.
    if (c === '"' && corpo === null) {
      let j = i + 1;
      while (j < sql.length) {
        if (sql[j] === '"' && sql[j + 1] === '"') j += 2;
        else if (sql[j] === '"') break;
        else j++;
      }
      buf += sql.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    if (c === ";" && corpo === null) {
      empurra("fim", ";");
      i++;
      continue;
    }
    buf += c;
    i++;
  }
  if (buf) out.push({ tipo: "codigo", s: buf });
  return out;
}

/** As instruções do ficheiro, cada uma com o texto cru (sem o ;). */
export function instrucoes(sql) {
  const lista = [];
  let atual = [];
  for (const t of tokenizar(sql)) {
    if (t.tipo === "fim") {
      lista.push(atual);
      atual = [];
    } else atual.push(t);
  }
  if (atual.some((t) => t.tipo !== "comentario" && t.s.trim())) lista.push(atual);
  return lista.filter((ts) => ts.some((t) => t.tipo !== "comentario" && t.s.trim()));
}

/** Normaliza uma lista de pedaços (uma instrução). */
function normalizarPedacos(pedacos, { mascararTexto = false } = {}) {
  let s = "";
  for (const t of pedacos) {
    if (t.tipo === "comentario" || t.tipo === "fim") continue;
    if (t.tipo === "texto") s += mascararTexto ? "''" : t.s;
    else s += t.s.toLowerCase().replace(/[ \t\r\f\v]+/g, " ");
  }
  let linhas = s
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n");
  linhas = linhas
    .replace(/^create\s+(?:or\s+replace\s+)?function\s+(?:"?public"?\s*\.\s*)?"?([a-z0-9_]+)"?\s*\(/, "create or replace function public.$1(")
    .replace(/^create\s+or\s+replace\s+trigger\s+/, "create trigger ");
  return linhas;
}

/** Normaliza o texto de UMA instrução (o ; final, se houver, sai). */
export function normalizar(sql) {
  const [primeira] = instrucoes(sql);
  return primeira ? normalizarPedacos(primeira) : "";
}

export const hashDe = (normalizado) => createHash("sha256").update(normalizado).digest("hex").slice(0, 12);

// ── Os tipos e a identidade ────────────────────────────────────────────────────────────────────────────────────────
const MULTI = ["double precision", "timestamp with time zone", "timestamp without time zone", "time with time zone", "time without time zone", "character varying", "bit varying"];
const ALIAS = {
  int: "integer", int4: "integer", integer: "integer", int8: "bigint", bigint: "bigint", int2: "smallint", smallint: "smallint",
  bool: "boolean", boolean: "boolean", float8: "double precision", "double precision": "double precision", float4: "real", real: "real",
  varchar: "varchar", "character varying": "varchar", timestamptz: "timestamptz", "timestamp with time zone": "timestamptz",
  timestamp: "timestamp", "timestamp without time zone": "timestamp", decimal: "numeric", numeric: "numeric",
  timetz: "timetz", "time with time zone": "timetz", time: "time", "time without time zone": "time",
};
const canonTipo = (t) => {
  let x = t.toLowerCase().replace(/"/g, "").replace(/\bpublic\./g, "").replace(/\s+/g, " ").trim();
  x = x.replace(/\(\s*\d+(\s*,\s*\d+)?\s*\)/g, ""); // varchar(20), numeric(10,2)
  const arr = /(\[\])+$/.exec(x)?.[0] ?? "";
  const base = x.slice(0, x.length - arr.length).trim();
  return (ALIAS[base] ?? base) + arr;
};
function partirVirgulas(s) {
  const out = [];
  let d = 0;
  let cur = "";
  for (const c of s) {
    if (c === "(") d++;
    if (c === ")") d--;
    if (c === "," && d === 0) {
      out.push(cur);
      cur = "";
    } else cur += c;
  }
  if (cur.trim()) out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}
/** Os tipos de entrada de uma lista de parâmetros de um create function (nome, modo e default fora; OUT não conta). */
export function tiposDosParametros(args) {
  const tipos = [];
  for (let p of partirVirgulas(args)) {
    p = p.replace(/\s+default\s+[\s\S]*$/i, "").replace(/\s*=\s*[\s\S]*$/, "").trim();
    let toks = p.split(/\s+/);
    let modo = "in";
    if (["in", "out", "inout", "variadic"].includes(toks[0].toLowerCase())) {
      modo = toks[0].toLowerCase();
      toks = toks.slice(1);
    }
    if (modo === "out") continue;
    const junto = toks.join(" ").toLowerCase();
    const soTipo = toks.length === 1 || MULTI.some((m) => junto === m || junto.startsWith(m + "[") || junto === m + "[]");
    tipos.push(canonTipo(soTipo ? toks.join(" ") : toks.slice(1).join(" ")));
  }
  return tipos;
}
/** Os tipos de uma declaração (só tipos, sem nomes). */
const tiposDeclarados = (args) => partirVirgulas(args).map(canonTipo);
const ident = (nome, tipos) => `public.${nome.toLowerCase()}(${tipos.join(", ")})`;
const identGatilho = (nome, tab) => `trigger ${nome} on ${tab}`;

function argsEntreParenteses(s, inicio) {
  let d = 1;
  let j = inicio;
  while (j < s.length && d > 0) {
    if (s[j] === "(") d++;
    else if (s[j] === ")") d--;
    j++;
  }
  return s.slice(inicio, j - 1);
}

// O nome de uma política vem muitas vezes entre aspas, com espaços, dois pontos e até vírgulas ("vistorias: partes
// leem"): no token, um nome que não é simples vai entre aspas — politica:<tabela>."<nome>".
const RE_POLITICA = `(?:"([^"]+)"|([a-z0-9_]+))`;
const idPolitica = (tabela, nome) => `politica:${tabela}.${/^[a-z0-9_]+$/.test(nome) ? nome : `"${nome}"`}`;

// ── A leitura de uma instrução ─────────────────────────────────────────────────────────────────────────────────────
const RE_ID = `(?:"?public"?\\s*\\.\\s*)?"?([a-z0-9_]+)"?`;
// A tabela de um gatilho ou de uma política pode estar noutro esquema (auth.users, storage.objects).
const RE_TABELA = `(?:"?([a-z0-9_]+)"?\\s*\\.\\s*)?"?([a-z0-9_]+)"?`;
const tabela = (esquema, t) => `${esquema ?? "public"}.${t}`;

/** O que uma instrução faz, a partir do texto normalizado com os textos mascarados. */
function lerInstrucao(pedacos) {
  const norm = normalizarPedacos(pedacos);
  const cod = normalizarPedacos(pedacos, { mascararTexto: true });
  const lin = cod.replace(/\n/g, " ");
  let m;
  if ((m = new RegExp(`^create (?:or replace )?function ${RE_ID}\\s*\\(`).exec(lin))) {
    const tipos = tiposDosParametros(argsEntreParenteses(lin, m.index + m[0].length));
    return { tipo: "funcao", nome: m[1], id: ident(m[1], tipos), norm, cod, sd: /\bsecurity definer\b/.test(lin), cru: pedacos.map((t) => t.s).join("") };
  }
  if ((m = /^drop function (?:if exists )?([\s\S]*?)(?: cascade| restrict)?$/.exec(lin))) {
    const alvos = [];
    for (const item of partirVirgulas(m[1])) {
      const mm = new RegExp(`^${RE_ID}\\s*(\\()?`).exec(item.trim());
      if (!mm) continue;
      alvos.push({ nome: mm[1], tipos: mm[2] ? tiposDosParametros(argsEntreParenteses(item.trim(), mm[0].length)) : null });
    }
    return { tipo: "drop-funcao", alvos };
  }
  if ((m = new RegExp(`^create (?:or replace )?(?:constraint )?trigger "?([a-z0-9_]+)"? [\\s\\S]*? on ${RE_TABELA}`).exec(lin))) {
    return { tipo: "gatilho", id: identGatilho(m[1], tabela(m[2], m[3])), norm, cod };
  }
  if ((m = new RegExp(`^drop trigger (?:if exists )?"?([a-z0-9_]+)"? on ${RE_TABELA}`).exec(lin))) {
    return { tipo: "drop-gatilho", id: identGatilho(m[1], tabela(m[2], m[3])), seExiste: /^drop trigger if exists /.test(lin) };
  }
  if ((m = new RegExp(`^create policy ${RE_POLITICA} on ${RE_TABELA}`).exec(lin))) {
    return { tipo: "politica", id: idPolitica(m[3] && m[3] !== "public" ? `${m[3]}.${m[4]}` : m[4], m[1] ?? m[2]), cod };
  }
  if ((m = new RegExp(`^drop policy (?:if exists )?${RE_POLITICA} on ${RE_TABELA}`).exec(lin))) {
    return { tipo: "drop-politica", id: idPolitica(m[3] && m[3] !== "public" ? `${m[3]}.${m[4]}` : m[4], m[1] ?? m[2]) };
  }
  if ((m = /^drop table (?:if exists )?([\s\S]*?)(?: cascade| restrict)?$/.exec(lin))) {
    const alvos = partirVirgulas(m[1])
      .map((x) => new RegExp(`^${RE_TABELA}$`).exec(x.trim()))
      .filter(Boolean)
      .map((mm) => tabela(mm[1], mm[2]));
    return { tipo: "drop-tabela", alvos };
  }
  if ((m = new RegExp(`^create (?:or replace )?(?:materialized )?view ${RE_ID}`).exec(lin))) {
    return { tipo: "view", id: `view:${m[1]}`, cod };
  }
  if ((m = new RegExp(`^drop (?:materialized )?view (?:if exists )?${RE_ID}`).exec(lin))) {
    return { tipo: "drop-view", id: `view:${m[1]}` };
  }
  if ((m = /^revoke all on function ([\s\S]*?) from ([\s\S]*)$/.exec(lin))) {
    const mm = new RegExp(`^${RE_ID}\\s*\\(`).exec(m[1].trim());
    if (mm) {
      const tipos = tiposDosParametros(argsEntreParenteses(m[1].trim(), mm[0].length));
      const de = m[2].split(",").map((x) => x.trim());
      return { tipo: "revoke", id: ident(mm[1], tipos), de };
    }
  }
  return { tipo: "outro" };
}

const RE_CRIA_DENTRO = /\b(create\s+(?:or\s+replace\s+)?(?:function|(?:constraint\s+)?trigger|policy|(?:materialized\s+)?view)\b|drop\s+(?:function|trigger|policy|(?:materialized\s+)?view)\b|revoke\s+all\s+on\s+function\b)/i;

/**
 * As instruções que contam, incluindo as que estão DENTRO de um bloco `do $$ … $$` (um `if not exists … then create
 * trigger …` também cria): o corpo do bloco é lido de novo como SQL, e cada pedaço começa no create/drop/revoke.
 */
function itensDe(sql) {
  const itens = [];
  for (const ped of instrucoes(sql)) {
    const cru = ped.map((t) => t.s).join("");
    const cod = normalizarPedacos(ped, { mascararTexto: true });
    if (/^do\b/.test(cod)) {
      const m = /\$([A-Za-z_][A-Za-z0-9_]*)?\$/.exec(cru);
      if (m) {
        const fim = cru.lastIndexOf(m[0]);
        const dentro = cru.slice(m.index + m[0].length, fim > m.index ? fim : cru.length);
        for (const sub of instrucoes(dentro)) {
          const t = sub.map((x) => x.s).join("");
          const mm = RE_CRIA_DENTRO.exec(t);
          if (mm) itens.push(...itensDe(t.slice(mm.index) + ";"));
        }
      }
      continue;
    }
    itens.push(lerInstrucao(ped));
  }
  return itens;
}

function lerFicheiro(caminho) {
  if (!existsSync(caminho)) return null;
  const sql = readFileSync(caminho, "utf8");
  return { sql, itens: itensDe(sql) };
}

/** A lista de chamadores, partida nas vírgulas que não estão entre aspas. */
function partirLista(s) {
  const out = [];
  let cur = "";
  let aspas = false;
  for (const c of s) {
    if (c === '"') aspas = !aspas;
    if (c === "," && !aspas) {
      out.push(cur.trim());
      cur = "";
    } else cur += c;
  }
  out.push(cur.trim());
  return out.filter(Boolean);
}

// ── As declarações do cabeçalho ────────────────────────────────────────────────────────────────────────────────────
function lerDeclaracoes(sql) {
  const d = { bases: [], remocoes: [], chamadores: [], sobrecargas: [], semRevoke: [] };
  for (const linha of sql.split("\n")) {
    let m;
    if ((m = /^--\s*base:\s*public\.([a-z0-9_]+)\((.*?)\)\s*←\s*(\d{4})\s+sha256:([0-9a-f]+)\s*$/i.exec(linha))) {
      d.bases.push({ id: ident(m[1], tiposDeclarados(m[2])), mig: m[3], hash: m[4] });
    } else if ((m = /^--\s*base:\s*trigger\s+([a-z0-9_]+)\s+on\s+([a-z0-9_]+\.[a-z0-9_]+)\s*←\s*(\d{4})\s+sha256:([0-9a-f]+)\s*$/i.exec(linha))) {
      d.bases.push({ id: identGatilho(m[1].toLowerCase(), m[2].toLowerCase()), mig: m[3], hash: m[4] });
    } else if ((m = /^--\s*remove:\s*(trigger\s+[a-z0-9_]+\s+on\s+[a-z0-9_]+\.[a-z0-9_]+|public\.[a-z0-9_]+\(.*?\))\s+"(.*)"(?:\s+—\s+(.*?))?\s*$/i.exec(linha))) {
      const alvo = m[1].startsWith("trigger")
        ? m[1].toLowerCase().replace(/\s+/g, " ")
        : (() => {
            const mm = /^public\.([a-z0-9_]+)\((.*)\)$/i.exec(m[1]);
            return ident(mm[1], tiposDeclarados(mm[2]));
          })();
      d.remocoes.push({ id: alvo, linha: m[2], motivo: (m[3] ?? "").trim() });
    } else if ((m = /^--\s*chamadores:\s*public\.([a-z0-9_]+)\((.*?)\)\s*←\s*(.*)$/i.exec(linha))) {
      d.chamadores.push({ id: ident(m[1], tiposDeclarados(m[2])), lista: partirLista(m[3]) });
    } else if ((m = /^--\s*sobrecarga:\s*public\.([a-z0-9_]+)\((.*?)\)\s+(removida|mantida)(?:\s+—\s+(.*?))?\s*$/i.exec(linha))) {
      d.sobrecargas.push({ id: ident(m[1], tiposDeclarados(m[2])), destino: m[3].toLowerCase(), motivo: (m[4] ?? "").trim() });
    } else if ((m = /^--\s*sem-revoke:\s*public\.([a-z0-9_]+)\((.*?)\)\s+—\s+(.+)$/i.exec(linha))) {
      d.semRevoke.push(ident(m[1], tiposDeclarados(m[2])));
    }
  }
  return d;
}

// ── O histórico ────────────────────────────────────────────────────────────────────────────────────────────────────
function migracoesDe(raiz) {
  const dir = join(raiz, "supabase/migrations");
  return readdirSync(dir)
    .filter((f) => /^\d{4}_.*\.sql$/.test(f))
    .sort()
    .map((f) => ({ num: f.slice(0, 4), arquivo: f, ...lerFicheiro(join(dir, f)) }));
}

/** O estado vivo (funções, gatilhos, políticas, views), a aplicar migração a migração. */
function estadoNovo() {
  return { funcoes: new Map(), gatilhos: new Map(), politicas: new Map(), views: new Map() };
}
const copiar = (e) => ({ funcoes: new Map(e.funcoes), gatilhos: new Map(e.gatilhos), politicas: new Map(e.politicas), views: new Map(e.views) });
function aplicar(estado, mig, { dropTabela = false } = {}) {
  for (const it of mig.itens) {
    // E1271: um drop table leva os gatilhos e as políticas da tabela. Só a deriva pede isto; a guarda e o retrato do
    // E1270 ficam como estavam.
    if (dropTabela && it.tipo === "drop-tabela")
      for (const t of it.alvos) {
        const [esq, tab] = t.split(".");
        for (const id of [...estado.gatilhos.keys()]) if (id.endsWith(` on ${t}`)) estado.gatilhos.delete(id);
        const prefixo = esq === "public" ? `politica:${tab}.` : `politica:${t}.`;
        for (const id of [...estado.politicas.keys()]) if (id.startsWith(prefixo)) estado.politicas.delete(id);
      }
    if (it.tipo === "funcao") estado.funcoes.set(it.id, { mig: mig.num, ...it });
    else if (it.tipo === "drop-funcao")
      for (const a of it.alvos)
        for (const [id, f] of [...estado.funcoes]) if (f.nome === a.nome && (a.tipos === null || id === ident(a.nome, a.tipos))) estado.funcoes.delete(id);
    if (it.tipo === "gatilho") estado.gatilhos.set(it.id, { mig: mig.num, ...it });
    else if (it.tipo === "drop-gatilho") estado.gatilhos.delete(it.id);
    if (it.tipo === "politica") estado.politicas.set(it.id, { mig: mig.num, ...it });
    else if (it.tipo === "drop-politica") estado.politicas.delete(it.id);
    if (it.tipo === "view") estado.views.set(it.id, { mig: mig.num, ...it });
    else if (it.tipo === "drop-view") estado.views.delete(it.id);
  }
}

/** A última criação de cada identidade dentro de uma migração (o estado final dela). */
function criacoes(mig, tipo) {
  const m = new Map();
  for (const it of mig.itens) if (it.tipo === tipo) m.set(it.id, it);
  return m;
}

// ── O retrato congelado (R5) ───────────────────────────────────────────────────────────────────────────────────────
export function retrato({ raiz = ".", limite = LIMITE } = {}) {
  const funcoes = [];
  const gatilhos = [];
  const estado = estadoNovo();
  for (const mig of migracoesDe(raiz)) {
    if (mig.num > limite) break;
    for (const id of criacoes(mig, "funcao").keys()) {
      const antes = estado.funcoes.get(id);
      if (antes) funcoes.push({ funcao: id, migracao: mig.num, base: antes.mig });
    }
    for (const id of criacoes(mig, "gatilho").keys()) {
      const antes = estado.gatilhos.get(id);
      if (antes) gatilhos.push({ gatilho: id, migracao: mig.num, base: antes.mig });
    }
    aplicar(estado, mig);
  }
  return { ate: limite, funcoes, gatilhos, rpc_nao_literais: rpcNaoLiterais(raiz) };
}

// ── B37: o rpc( em src/ ────────────────────────────────────────────────────────────────────────────────────────────
function arquivosSrc(raiz) {
  const out = [];
  const anda = (d) => {
    if (!existsSync(d)) return;
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) anda(p);
      else if (/\.(ts|tsx|js|jsx|mjs)$/.test(n) && !/\.test\.(ts|tsx|js|jsx|mjs)$/.test(n)) out.push(p);
    }
  };
  anda(join(raiz, "src"));
  return out.sort();
}
const linhaDe = (texto, pos) => texto.slice(0, pos).split("\n").length;
/** As chamadas rpc( em src/: { arquivo, linha, nome|null }. */
function chamadasRpc(raiz) {
  const out = [];
  for (const p of arquivosSrc(raiz)) {
    const t = readFileSync(p, "utf8");
    const re = /\.rpc\s*(?:<[^>()]*>)?\s*\(\s*/g;
    let m;
    while ((m = re.exec(t))) {
      const resto = t.slice(m.index + m[0].length);
      const lit = /^(["'])([a-z0-9_]+)\1/i.exec(resto);
      out.push({ arquivo: relative(raiz, p).split("\\").join("/"), linha: linhaDe(t, m.index), nome: lit ? lit[2].toLowerCase() : null });
    }
  }
  return out;
}
function rpcNaoLiterais(raiz) {
  return chamadasRpc(raiz)
    .filter((c) => c.nome === null)
    .map((c) => `${c.arquivo}:${c.linha}`);
}

// ── A linha a linha (R7) ───────────────────────────────────────────────────────────────────────────────────────────
const conjunto = (norm) => new Set(norm.split("\n"));
function removidas(base, novo) {
  const n = conjunto(novo);
  return [...conjunto(base)].filter((l) => !n.has(l));
}

// ── Os chamadores (R8) ─────────────────────────────────────────────────────────────────────────────────────────────
function chama(cod, nome) {
  return new RegExp(`(^|[^a-z0-9_.])(?:public\\.)?"?${nome}"?\\s*\\(`).test(cod.replace(/^create or replace function public\.[a-z0-9_]+\(/, "create or replace function _("));
}
function chamadoresDe(estado, raiz, alvo) {
  const out = new Set();
  for (const f of estado.funcoes.values()) if (f.nome !== alvo.nome && chama(f.cod, alvo.nome)) out.add(f.nome);
  for (const [id, p] of estado.politicas) if (chama(p.cod, alvo.nome)) out.add(id);
  for (const [id, v] of estado.views) if (chama(v.cod, alvo.nome)) out.add(id);
  for (const c of chamadasRpc(raiz)) if (c.nome === alvo.nome) out.add(`rpc:${c.arquivo}`);
  return [...out].sort();
}

// ── A verificação ──────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * @param {{ raiz?: string, limite?: string, congeladas?: { funcoes?: unknown[], gatilhos?: unknown[], rpc_nao_literais?: string[] } | null }} [opcoes]
 * @returns {string[]} as recusas (vazio = passa)
 */
export function verificar({ raiz = ".", limite = LIMITE, congeladas = null } = {}) {
  const erros = [];
  const migs = migracoesDe(raiz);

  // R5: a lista congelada é o retrato de hoje, nem mais nem menos.
  if (congeladas) {
    const foto = retrato({ raiz, limite });
    const chave = (x) => JSON.stringify(x);
    for (const k of ["funcoes", "gatilhos"]) {
      const real = new Set(foto[k].map(chave));
      const lista = new Set((congeladas[k] ?? []).map(chave));
      for (const x of lista) if (!real.has(x)) erros.push(`a lista congelada ganhou uma entrada que o repositório não tem: ${x}`);
      for (const x of real) if (!lista.has(x)) erros.push(`a lista congelada não tem uma redefinição até à ${limite}: ${x}`);
    }
  }

  // B37: o rpc( com o nome fora de aspas (os que a lista congelada tiver, ficam).
  const permitidos = new Set(congeladas?.rpc_nao_literais ?? []);
  for (const c of chamadasRpc(raiz))
    if (c.nome === null && !permitidos.has(`${c.arquivo}:${c.linha}`))
      erros.push(`${c.arquivo}:${c.linha}: rpc( com o nome fora de aspas — o nome tem de ser a string escrita na própria chamada (E1270, R8)`);

  const estado = estadoNovo();
  for (const mig of migs) {
    if (mig.num <= limite) {
      aplicar(estado, mig);
      continue;
    }
    const antes = copiar(estado);
    aplicar(estado, mig);
    erros.push(...verificarMigracao(raiz, mig, antes, estado));
  }

  // B38 (lote 52): em produção corre o APLICAR, não a migração. Acima do limite, cada aplicar-NNNN.sql tem a sua
  // migrations/NNNN_*.sql — um aplicar sozinho passaria sem base, sem remoções e sem R9. (O inverso fica na
  // verificação de cada migração: falta o aplicar.)
  const numeros = new Set(migs.map((m) => m.num));
  const dirProd = join(raiz, "supabase/producao");
  if (existsSync(dirProd))
    for (const f of readdirSync(dirProd).sort()) {
      const m = /^aplicar-(\d{4})\.sql$/.exec(f);
      if (m && m[1] > limite && !numeros.has(m[1]))
        erros.push(`supabase/producao/${f}: aplicar sem a migração supabase/migrations/${m[1]}_*.sql — o aplicar nunca se escreve sozinho; toda a mudança nasce na migração`);
    }
  return erros;
}

function verificarMigracao(raiz, mig, antes, depois) {
  const erros = [];
  const p = (m) => erros.push(`${mig.arquivo}: ${m}`);
  const dec = lerDeclaracoes(mig.sql);
  const funcoes = criacoes(mig, "funcao");
  const gatilhos = criacoes(mig, "gatilho");
  const basesDeclaradas = new Map(dec.bases.map((b) => [b.id, b]));
  const comBase = new Map(); // id → a definição base
  const novas = new Map();

  // R1/R2 e R6: as bases.
  for (const [id, it] of [...funcoes, ...gatilhos]) {
    const base = (it.tipo === "funcao" ? antes.funcoes : antes.gatilhos).get(id);
    const d = basesDeclaradas.get(id);
    if (!base) {
      if (d) p(`não há base para ${id} (é ${it.tipo === "funcao" ? "uma função nova" : "um gatilho novo"}); tire a linha -- base:`);
      novas.set(id, it);
      continue;
    }
    comBase.set(id, base);
    if (!d) {
      p(it.tipo === "funcao" ? `redefine ${id} sem declarar a base (a última é ${base.mig})` : `recria o gatilho ${id.slice(8)} sem declarar a base (a última é ${base.mig})`);
    } else if (d.mig !== base.mig) {
      p(`${id}: base ${d.mig} não é a última (${base.mig})`);
    } else if (d.hash !== hashDe(base.norm)) {
      p(`o hash da base de ${id} não bate (a base ${base.mig} tem sha256:${hashDe(base.norm)}): o texto de que partiu não é o da última versão`);
    }
  }
  for (const b of dec.bases) if (!funcoes.has(b.id) && !gatilhos.has(b.id)) p(`declara a base de ${b.id}, que esta migração não cria`);

  // R6: o drop trigger if exists antes do create.
  mig.itens.forEach((it, i) => {
    if (it.tipo !== "gatilho" || !antes.gatilhos.has(it.id)) return;
    const temDrop = mig.itens.slice(0, i).some((x) => x.tipo === "drop-gatilho" && x.id === it.id && x.seExiste);
    if (!temDrop) p(`recria o gatilho ${it.id.slice(8)} sem o drop trigger if exists antes`);
  });

  // R7: as remoções.
  const reais = new Map(); // id → Set(linha)
  for (const [id, base] of comBase) {
    const novo = (funcoes.get(id) ?? gatilhos.get(id)).norm;
    reais.set(id, new Set(removidas(base.norm, novo)));
  }
  const declaradas = new Map();
  for (const r of dec.remocoes) {
    if (!declaradas.has(r.id)) declaradas.set(r.id, new Set());
    declaradas.get(r.id).add(r.linha);
    if (!r.motivo) p(`remoção declarada sem motivo: ${r.id} "${r.linha}" (o motivo vai depois de " — ")`);
    if (!reais.get(r.id)?.has(r.linha)) p(`remoção declarada que não é remoção: ${r.id} "${r.linha}" (a linha não está na base, ou continua no corpo novo)`);
  }
  for (const [id, linhas] of reais) for (const l of linhas) if (!declaradas.get(id)?.has(l)) p(`removida sem declaração: ${id} "${l}"`);

  // R8: os chamadores das funções refeitas.
  for (const [id] of comBase) {
    if (!funcoes.has(id)) continue;
    const alvo = funcoes.get(id);
    const reaisC = chamadoresDe(depois, raiz, alvo);
    const d = dec.chamadores.find((c) => c.id === id);
    if (!d) {
      if (reaisC.length) p(`refaz ${id} sem a linha -- chamadores: (${reaisC.join(", ")})`);
      continue;
    }
    for (const c of reaisC) if (!d.lista.includes(c)) p(`${id}: falta o chamador ${c}`);
    for (const c of d.lista) if (!reaisC.includes(c)) p(`${id}: ${c} não chama ${id}`);
  }

  // Emenda 1: a sobrecarga nova.
  for (const [id, it] of funcoes) {
    if (comBase.has(id)) continue;
    const irmas = [...antes.funcoes.values()].filter((f) => f.nome === it.nome && f.id !== id);
    for (const irma of irmas) {
      const d = dec.sobrecargas.find((s) => s.id === irma.id);
      if (!d) {
        p(`sobrecarga nova de public.${it.nome}: falta declarar o destino de ${irma.id} (-- sobrecarga: ${irma.id} removida | mantida — motivo)`);
      } else if (d.destino === "removida") {
        if (depois.funcoes.has(irma.id)) p(`${irma.id} declarada removida sem o drop function`);
      } else if (!d.motivo) {
        p(`${irma.id} declarada mantida sem motivo`);
      }
    }
  }

  // R9: a função criada com security definer fecha a porta pública, na migração e no aplicar.
  const fechaPorta = (itens, id) => {
    const i = itens.findIndex((x) => x.tipo === "funcao" && x.id === id);
    return i >= 0 && itens.slice(i + 1).some((x) => x.tipo === "revoke" && x.id === id && x.de.includes("public") && x.de.includes("anon"));
  };
  const aplicarArq = `supabase/producao/aplicar-${mig.num}.sql`;
  const ap = lerFicheiro(join(raiz, aplicarArq));
  for (const [id, it] of novas) {
    if (it.tipo !== "funcao" || !it.sd || dec.semRevoke.includes(id)) continue;
    if (!fechaPorta(mig.itens, id)) p(`${id} é security definer sem revoke depois do create (revoke all on function … from public, anon[, authenticated]; e os grant), ou -- sem-revoke: ${id} — motivo`);
    else if (ap && !fechaPorta(ap.itens, id)) p(`${id} é security definer sem revoke no ${aplicarArq.split("/").at(-1)}`);
  }

  // R3: o aplicar. Toda a migração acima do limite tem o seu aplicar (B38, o inverso do aplicar sozinho), e o aplicar
  // só refaz as funções da migração, com o mesmo corpo.
  if (!ap) p(`falta o ${aplicarArq}`);
  else {
    const nome = aplicarArq.split("/").at(-1);
    const fa = criacoes(ap, "funcao");
    for (const [id, it] of fa) {
      if (!funcoes.has(id)) erros.push(`${nome}: ${id} não está na migração ${mig.num}`);
      else if (funcoes.get(id).norm !== it.norm) erros.push(`${nome}: ${id} não é igual à da migração ${mig.num}`);
    }
  }

  // R4: o rollback.
  const rbArq = `supabase/producao/rollback/${mig.num}_rollback.sql`;
  const rb = lerFicheiro(join(raiz, rbArq));
  const nomeRb = `${mig.num}_rollback.sql`;
  const fnComBase = [...comBase].filter(([id]) => funcoes.has(id));
  const fnNovas = [...novas].filter(([, it]) => it.tipo === "funcao");
  if (fnComBase.length || fnNovas.length) {
    if (!rb) p(`falta o ${rbArq}`);
    else {
      const fr = criacoes(rb, "funcao");
      for (const [id, base] of fnComBase) {
        if (!fr.has(id)) erros.push(`${nomeRb}: não repõe ${id} (a base ${base.mig})`);
        else if (fr.get(id).norm !== base.norm) erros.push(`${nomeRb}: ${id} não é igual à base ${base.mig}`);
      }
      const drops = rb.itens.filter((x) => x.tipo === "drop-funcao").flatMap((x) => x.alvos);
      for (const [id, it] of fnNovas)
        if (!drops.some((a) => a.nome === it.nome && (a.tipos === null || ident(a.nome, a.tipos) === id))) erros.push(`${nomeRb}: não apaga a função nova ${id}`);
    }
  }
  return erros;
}

/**
 * O estado final do repositório (E1271, a guarda de deriva): as migrações em ordem e, a seguir, os ficheiros extra (o
 * alinhamento com produção). Devolve os mapas vivos de funções (com o texto cru de cada uma), gatilhos e políticas.
 * @param {{ raiz?: string, extras?: string[] }} [opcoes]
 */
export function estadoDoRepositorio({ raiz = ".", extras = [] } = {}) {
  const e = estadoNovo();
  for (const mig of migracoesDe(raiz)) aplicar(e, mig, { dropTabela: true });
  for (const f of extras) {
    const lido = lerFicheiro(join(raiz, f));
    if (lido) aplicar(e, { num: "9999", arquivo: f, ...lido }, { dropTabela: true });
  }
  return { ...e, migracoes: migracoesDe(raiz).map((m) => m.arquivo.replace(/\.sql$/, "")) };
}

// ── O comando ──────────────────────────────────────────────────────────────────────────────────────────────────────
function estadoFinal(raiz) {
  const e = estadoNovo();
  for (const mig of migracoesDe(raiz)) aplicar(e, mig);
  return e;
}
/** As linhas -- base: prontas para cada função viva com este nome. */
export function linhasDeBase({ raiz = ".", nome }) {
  return [...estadoFinal(raiz).funcoes.values()].filter((f) => f.nome === nome.toLowerCase()).map((f) => `-- base: ${f.id} ← ${f.mig} sha256:${hashDe(f.norm)}`);
}
export function linhaDeBaseGatilho({ raiz = ".", nome }) {
  return [...estadoFinal(raiz).gatilhos.entries()].filter(([id]) => id.startsWith(`trigger ${nome.toLowerCase()} on `)).map(([id, g]) => `-- base: ${id} ← ${g.mig} sha256:${hashDe(g.norm)}`);
}
export function linhaDeChamadores({ raiz = ".", nome }) {
  const e = estadoFinal(raiz);
  return [...e.funcoes.values()].filter((f) => f.nome === nome.toLowerCase()).map((f) => `-- chamadores: ${f.id} ← ${chamadoresDe(e, raiz, f).join(", ")}`);
}
export function linhasDeRemocao({ raiz = ".", rascunho }) {
  const e = estadoFinal(raiz);
  const r = lerFicheiro(rascunho);
  const out = [];
  for (const it of r.itens) {
    const base = it.tipo === "funcao" ? e.funcoes.get(it.id) : it.tipo === "gatilho" ? e.gatilhos.get(it.id) : null;
    if (base) for (const l of removidas(base.norm, it.norm)) out.push(`-- remove: ${it.id} "${l}" — <motivo>`);
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [op, arg] = process.argv.slice(2);
  const raiz = ".";
  if (op === "--base") console.log(linhasDeBase({ raiz, nome: arg }).join("\n"));
  else if (op === "--gatilho") console.log(linhaDeBaseGatilho({ raiz, nome: arg }).join("\n"));
  else if (op === "--chamadores") console.log(linhaDeChamadores({ raiz, nome: arg }).join("\n"));
  else if (op === "--remocoes") console.log(linhasDeRemocao({ raiz, rascunho: arg }).join("\n"));
  else if (op === "--retrato") console.log(JSON.stringify(retrato({ raiz }), null, 1));
  else {
    const congeladas = JSON.parse(readFileSync(join(raiz, ARQ_CONGELADAS), "utf8"));
    const e = verificar({ raiz, congeladas });
    for (const m of e) console.error(`✗ ${m}`);
    if (e.length) process.exit(1);
    console.log("✓ a base declarada confere");
  }
}
