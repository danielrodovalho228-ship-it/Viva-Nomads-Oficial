/*
  Mapa da /buscar, montagem preguiçosa (superfície 3, 06/12, construção contra o comportamento declarado F1 e F6):
  - F1: com a vista do mapa fechada, o mapa não monta (nem o módulo dele baixa);
  - F6: com a aba do navegador escondida, o mapa não monta; monta quando a aba aparece pela 1ª vez.
  O módulo do mapa só é pedido quando os dois deixam. As travas leem o código-fonte (o executor de testes não resolve o @/).
  Roda: node --test src/components/busca/mapa-preguicoso.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { jaVista } from "./pagina-vista.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const busca = ler("src/app/(public)/buscar/search-client.tsx");
const vista = ler("src/components/busca/pagina-vista.ts");
const sem = (s: string) => s.replace(/\s+/g, " ");

test("M1: a página conta como vista quando já foi vista ou quando não está escondida — e não deixa de contar", () => {
  assert.equal(jaVista(false, true), false, "aba escondida desde o início: ainda não");
  assert.equal(jaVista(false, false), true, "aba à vista: sim");
  assert.equal(jaVista(true, true), true, "já vista e depois escondida: continua (o mapa não desmonta)");
  assert.equal(jaVista(true, false), true);
});

test("M2: o gancho começa em 'não vista', lê document.hidden e escuta visibilitychange até a 1ª vez", () => {
  const f = sem(vista.slice(vista.indexOf("export function usePaginaJaVista")));
  assert.match(f, /const \[vista, setVista\] = useState\(false\);/, "nasce não vista (igual no servidor e no navegador)");
  assert.match(f, /if \(vista\) return;/, "depois de vista, para de escutar");
  assert.match(f, /const atualizar = \(\) => setVista\(\(v\) => jaVista\(v, document\.hidden\)\);/);
  assert.match(f, /atualizar\(\);/, "confere logo ao montar");
  assert.match(f, /document\.addEventListener\("visibilitychange", atualizar\);/);
  assert.match(f, /return \(\) => document\.removeEventListener\("visibilitychange", atualizar\);/);
  assert.match(f, /\}, \[vista\]\);/);
  assert.match(f, /return vista;/);
});

test("M3: o módulo do mapa só é pedido por um import dinâmico, sem servidor, e nunca por import estático", () => {
  assert.doesNotMatch(busca, /^import[^;]*["']@\/components\/search-map["']/m, "nada de import estático do mapa");
  const usos = busca.match(/import\("@\/components\/search-map"\)/g) ?? [];
  assert.equal(usos.length, 1, "um só ponto que pede o módulo");
  const din = sem(busca.slice(busca.indexOf("const SearchMapDinamico = dynamic("), busca.indexOf("function MapaCarregandoModulo")));
  assert.match(din, /^const SearchMapDinamico = dynamic\( \(\) => import\("@\/components\/search-map"\)\.then\(\(m\) => m\.SearchMap\),/);
  assert.match(din, /\{ ssr: false, loading: \(\) => <MapaCarregandoModulo \/> \}/);
});

test("M4: o SearchMap da busca só desenha o mapa dinâmico com a página já vista; antes, o quadro diz que está carregando", () => {
  const i = busca.indexOf("function SearchMap(");
  assert.ok(i >= 0, "falta o SearchMap que espera a página ser vista");
  const f = sem(busca.slice(i, busca.indexOf("\n}\n", i)));
  assert.match(f, /const vista = usePaginaJaVista\(\);/);
  assert.match(f, /return vista \? <SearchMapDinamico \{\.\.\.props\} \/> : <MapaCarregandoModulo \/>;/);
  assert.equal((busca.match(/<SearchMapDinamico\b/g) ?? []).length, 1, "o mapa dinâmico só aparece por este caminho");
  assert.match(busca, /import \{ usePaginaJaVista \} from "@\/components\/busca\/pagina-vista";/);
});

test("M5: no celular com a vista do mapa fechada, o SearchMap nem entra na árvore (no computador o mapa está sempre à vista, F4)", () => {
  assert.match(busca, /\{\(comMapa \|\| mapaNoCelular\) && \(\n\s*<SearchMap\n/);
  assert.equal((busca.match(/<SearchMap\n/g) ?? []).length, 1, "um só lugar desenha o mapa");
});
