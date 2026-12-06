/*
  E1312 — a trava que teria apanhado o E1310 antes de acontecer. O E1161 pôs a dica do interruptor do e-mail (DICA_EMAIL)
  no NotificationsPanel de conta-secoes.tsx, que nenhuma rota montava: o texto existia, a trava verde, e o ecrã real
  (/dashboard/notificacoes → TelaNotificacoes) continuava com o texto velho. O painel órfão saiu (decisão do coordenador).
  Esta trava lê o grafo de imports de src/: a dica chega a EXATAMENTE UM componente (.tsx), e esse componente está
  montado numa rota (um page.tsx de src/app que o importa e o desenha). Uma segunda cópia, ou um componente que ninguém
  monta, fica vermelha.
  Roda: node --test src/lib/conta/e1312-dica-email-montada.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DICA_EMAIL } from "../../config/dica-email-notificacoes.ts";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const SRC = join(RAIZ, "src");
const DONO = "src/config/dica-email-notificacoes.ts";
const rel = (abs: string) => relative(RAIZ, abs).split("\\").join("/");

function ficheiros(dir: string): string[] {
  const out: string[] = [];
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome);
    if (statSync(p).isDirectory()) out.push(...ficheiros(p));
    else if (/\.(ts|tsx)$/.test(nome) && !/\.test\.tsx?$/.test(nome)) out.push(p);
  }
  return out;
}

const FONTES = new Map(ficheiros(SRC).map((f) => [rel(f), readFileSync(f, "utf8")]));

/** O caminho de src/ que um import aponta ("@/x" ou relativo), com a extensão resolvida; null se for pacote. */
function resolver(de: string, especificador: string): string | null {
  let base: string;
  if (especificador.startsWith("@/")) base = join(SRC, especificador.slice(2));
  else if (especificador.startsWith(".")) base = resolve(dirname(join(RAIZ, de)), especificador);
  else return null;
  for (const c of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) {
    if (existsSync(c) && statSync(c).isFile()) return rel(c);
  }
  return null;
}

/** Quem importa `alvo` (diretamente). */
function importadores(alvo: string): string[] {
  const out: string[] = [];
  for (const [f, s] of FONTES) {
    for (const m of s.matchAll(/(?:import|export)[^"';]*?from\s+"([^"]+)"/g)) {
      if (resolver(f, m[1]) === alvo) {
        out.push(f);
        break;
      }
    }
  }
  return out;
}

/** Os componentes (.tsx fora de src/app/**\/page.tsx e layouts) a que a dica chega, subindo pelos módulos .ts — e, de cada
 *  um, o módulo por onde a dica entra. */
function componentesDaDica(): Map<string, string> {
  const componentes = new Map<string, string>();
  const vistos = new Set<string>([DONO]);
  const fila = [DONO];
  while (fila.length) {
    const atual = fila.shift()!;
    for (const f of importadores(atual)) {
      if (vistos.has(f)) continue;
      vistos.add(f);
      if (/^src\/app\/.*\/(page|layout)\.tsx$/.test(f)) continue; // a rota não é o componente; o 3.º teste lê-a
      if (f.endsWith(".tsx")) componentes.set(f, atual);
      else fila.push(f); // um módulo de dados (.ts) leva a dica adiante
    }
  }
  return componentes;
}

/** As funções exportadas do componente que USAM o que ele importa do módulo da dica (as que desenham a dica). */
function quemDesenhaADica(comp: string, via: string): string[] {
  const s = FONTES.get(comp)!;
  const nomes: string[] = [];
  for (const m of s.matchAll(/import\s*\{([^}]*)\}\s*from\s+"([^"]+)"/g)) {
    if (resolver(comp, m[2]) !== via) continue;
    for (const n of m[1].split(",")) {
      const limpo = n.replace(/\btype\b/, "").trim().split(/\s+as\s+/).pop()!.trim();
      if (limpo) nomes.push(limpo);
    }
  }
  const partes = s.split(/(?=^export (?:default )?(?:async )?function \w+)/m);
  return partes
    .map((parte) => ({ nome: parte.match(/^export (?:default )?(?:async )?function (\w+)/)?.[1], parte }))
    .filter((x): x is { nome: string; parte: string } => !!x.nome && nomes.some((n) => new RegExp(`\\b${n}\\b`).test(x.parte)))
    .map((x) => x.nome);
}

const COMPONENTES = componentesDaDica();

test("E1312: a dica do interruptor do e-mail chega a exatamente um componente", () => {
  assert.deepEqual([...COMPONENTES.keys()].sort(), ["src/components/account/tela-notificacoes.tsx"]);
});

test("E1312: ninguém copia o texto da dica à mão (só a constante o tem)", () => {
  const copias = [...FONTES].filter(([f, s]) => f !== DONO && s.includes(DICA_EMAIL)).map(([f]) => f);
  assert.deepEqual(copias, []);
});

test("E1312: esse componente está montado numa rota (um page.tsx que o importa e desenha a função que mostra a dica)", () => {
  for (const [comp, via] of COMPONENTES) {
    const desenham = quemDesenhaADica(comp, via);
    assert.ok(desenham.length > 0, `${comp}: nenhuma função exportada desenha a dica`);
    for (const nome of desenham) {
      const rotas = importadores(comp).filter((f) => /^src\/app\/.*\/page\.tsx$/.test(f) && new RegExp(`<${nome}\\b`).test(FONTES.get(f)!));
      assert.ok(rotas.length > 0, `${comp} › ${nome} mostra a dica e não está montado em nenhuma rota`);
    }
  }
  assert.ok(FONTES.get("src/app/(dashboard)/dashboard/notificacoes/page.tsx")!.includes("<TelaNotificacoes"));
});

test("E1312: o painel órfão saiu de conta-secoes.tsx", () => {
  const s = FONTES.get("src/components/account/conta-secoes.tsx")!;
  assert.doesNotMatch(s, /NotificationsPanel|DICA_EMAIL|data-testid="notificacoes-painel"/);
});
