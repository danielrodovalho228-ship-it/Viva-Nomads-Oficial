/*
  H1 (auditoria Hallmark das páginas públicas, 05/12; era o R4): na página do anúncio, as letras dos dias da semana do
  calendário estavam a 10 px (texto funcional abaixo de 11) e o aviso de anúncio de exemplo da barra fixa do telemóvel a
  11 px (texto corrido abaixo de 12). Passam a 12 px (text-xs), o piso da regra 75.
  Roda: node --test src/components/property/h1-letras-legiveis.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

const ler = (f: string) => fonteSemComentarios(readFileSync(new URL(f, import.meta.url), "utf8"));
const calendario = ler("./availability-calendar.tsx");
const barra = ler("./barra-fixa-celular.tsx");

/*
  Mordida da Pista 3 (05/12): fugia o título do mês a 0.7rem (11,2 px), porque o detector antigo só apanhava até 0.6rem.
  O detector passa a converter o tamanho para px (rem e em a 16 px) e apanha TUDO abaixo de 12 px, em qualquer forma de
  escrever: text-[Npx|Nrem|Nem], text-[length:…], [font-size:…], com ou sem variante (sm:, @[16rem]:, max-[374px]:…),
  e fontSize no estilo em linha (número = px, ou texto com unidade).
*/
const PX_POR = { px: 1, rem: 16, em: 16 } as const;
const emPx = (n: string, u: string) => Number(n) * PX_POR[u.toLowerCase() as keyof typeof PX_POR];
/** Devolve cada tamanho de letra abaixo de 12 px escrito no ficheiro. */
function pequenos(src: string): string[] {
  const achados: string[] = [];
  const NUM = String.raw`(\d*\.?\d+)\s*(px|rem|em)`;
  for (const re of [
    new RegExp(String.raw`text-\[(?:length:)?${NUM}\]`, "gi"),
    new RegExp(String.raw`\[font-size:\s*${NUM}\]`, "gi"),
    new RegExp(String.raw`fontSize\s*:\s*["'\x60]${NUM}["'\x60]`, "gi"),
  ]) for (const m of src.matchAll(re)) if (emPx(m[1], m[2]) < 12) achados.push(m[0]);
  for (const m of src.matchAll(/fontSize\s*:\s*(\d*\.?\d+)\s*[,}\s]/g)) if (Number(m[1]) < 12) achados.push(m[0]);
  return achados;
}

/*
  Os componentes de exibição do anúncio: a página do anúncio (page.tsx e property-detail.tsx), todos os componentes de
  src/components/property que ela importa, direta ou indiretamente, e (decisão do Gerente, 05/12) os componentes de
  etiquetas e selos que ela mostra, onde quer que vivam em src/components (nome com badge, selo, etiqueta ou tag: por
  exemplo ui/badge.tsx, com a etiqueta de especialização das etiquetas do imóvel). Calculado a partir dos imports, para
  que um componente novo na página entre sozinho na regra.
*/
const RAIZ = new URL("../../../", import.meta.url);
const ROTA = ["src/app/(public)/imoveis/[id]/page.tsx", "src/app/(public)/imoveis/[id]/property-detail.tsx"];
const ETIQUETAS_E_SELOS = /(?:^|[/-])(?:badge|selos?|etiquetas?|tags?)(?:[-.]|$)/i;
const noAmbito = (base: string) => base.startsWith("src/components/property/") || (base.startsWith("src/components/") && ETIQUETAS_E_SELOS.test(base.split("/").pop() ?? ""));
function resolver(de: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith("@/components/")) base = "src/" + spec.slice(2);
  else if (spec.startsWith(".") && de.startsWith("src/components/")) base = new URL(spec, new URL(de, RAIZ)).pathname.slice(RAIZ.pathname.length);
  else return null;
  if (!noAmbito(base)) return null;
  for (const ext of [".tsx", ".ts", "/index.tsx"]) if (existsSync(new URL(base + ext, RAIZ))) return base + ext;
  return null;
}
function ambito(): string[] {
  const vistos = new Set<string>(ROTA);
  const fila = [...ROTA];
  while (fila.length) {
    const f = fila.shift()!;
    const src = readFileSync(new URL(f, RAIZ), "utf8");
    for (const m of src.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)) {
      const r = resolver(f, m[1]);
      if (r && !r.endsWith(".test.ts") && !vistos.has(r)) { vistos.add(r); fila.push(r); }
    }
  }
  return [...vistos].sort();
}

test("as letras dos dias da semana do calendário ficam a 12 px (text-xs), em todas as larguras", () => {
  const i = calendario.indexOf("{DIAS.map(");
  const linha = calendario.slice(calendario.lastIndexOf("<div", i), i);
  assert.match(linha, /className="grid grid-cols-7 gap-1 text-center text-xs text-muted"/);
  assert.deepEqual(pequenos(calendario), []);
});

test("o aviso de anúncio de exemplo e a frase sob o botão, na barra fixa, ficam a 12 px (text-xs)", () => {
  assert.match(barra, /<p data-testid="barra-demo" className="text-xs leading-snug text-muted">/);
  // A mesma regra no mesmo ficheiro: a frase de tranquilidade sob o botão (só nos anúncios reais) também estava a 11 px.
  assert.match(barra, /<p data-testid="barra-cta-frase" className="mt-1 text-xs leading-snug text-muted">/);
  assert.deepEqual(pequenos(barra), []);
});

test("nenhuma letra abaixo de 12 px em nenhum componente de exibição do anúncio", () => {
  const ficheiros = ambito();
  // O âmbito tem de apanhar a página e os componentes que ela mostra (calendário, barra fixa, selos da foto…).
  for (const f of [...ROTA, "src/components/property/availability-calendar.tsx", "src/components/property/barra-fixa-celular.tsx", "src/components/property/selos-foto.tsx", "src/components/property/price-card.tsx", "src/components/ui/badge.tsx", "src/components/confianca/selo-vinculo.tsx", "src/components/confianca/selo-linkedin.tsx"])
    assert.ok(ficheiros.includes(f), `fora do âmbito: ${f}`);
  const achados = ficheiros.flatMap((f) => pequenos(fonteSemComentarios(readFileSync(new URL(f, RAIZ), "utf8"))).map((a) => `${f}: ${a}`));
  assert.deepEqual(achados, []);
});

test("o detector apanha tudo abaixo de 12 px (px, rem, em, variantes, estilo em linha) e deixa passar 12 px ou mais", () => {
  for (const c of ["text-[10px]", "text-[11px]", "text-[11.5px]", "text-[0.6875rem]", "text-[0.7rem]", "text-[.74rem]", "text-[0.7em]",
    "sm:text-[11px]", "@[16rem]:text-[0.7rem]", "max-[374px]:text-[10px]", "text-[length:11px]", "[font-size:0.7rem]", "[font-size:11px]",
    "style={{ fontSize: 11 }}", "style={{ fontSize: \"0.7rem\" }}", "style={{ fontSize: '11px' }}"])
    assert.equal(pequenos(c).length, 1, c);
  for (const c of ["text-xs", "text-sm", "text-[12px]", "text-[13px]", "text-[0.75rem]", "text-[0.8rem]", "text-[1rem]", "[font-size:12px]",
    "style={{ fontSize: 12 }}", "style={{ fontSize: \"0.75rem\" }}", "max-[374px]:px-0", "w-[10px]"])
    assert.equal(pequenos(c).length, 0, c);
});
