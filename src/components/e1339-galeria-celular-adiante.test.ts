/* Roda: node --test src/components/e1339-galeria-celular-adiante.test.ts
  E1339: no celular, a galeria do anúncio é um carrossel de deslize (snap). As fotos 2 em diante eram `loading="lazy"`
  (o padrão do next/image) e só começavam a baixar quando o deslize já as punha no ecrã: a pessoa via o quadro em branco
  (a "respiração" do E698) a cada foto nova. Agora, no celular, a foto visível, a anterior e as DUAS seguintes pedem-se
  já (`loading="eager"`, sem prioridade alta — a alta continua só na capa). A janela anda com o deslize.
  No computador o carrossel está escondido (md:hidden): lá nada muda, para não repetir o E768 (fotos escondidas a
  disputar a rede com as visíveis). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../lib/fonte-sem-comentarios.ts";
import { FOTOS_ADIANTE, fotosParaCarregarJa } from "../lib/galeria-quadros.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(p, "utf8"));
const g = ler("src/components/property-gallery.tsx");
const fatia = (src: string, inicio: string) => {
  const i = src.indexOf(inicio);
  assert.ok(i >= 0, inicio);
  return src.slice(i, src.indexOf("\n}\n", i));
};

test("G1 a janela do que se pede já: a anterior, a visível e as duas seguintes, sem sair da lista", () => {
  assert.equal(FOTOS_ADIANTE, 2);
  assert.deepEqual(fotosParaCarregarJa(0, 10), [0, 1, 2]);
  assert.deepEqual(fotosParaCarregarJa(4, 10), [3, 4, 5, 6]);
  assert.deepEqual(fotosParaCarregarJa(8, 10), [7, 8, 9]);
  assert.deepEqual(fotosParaCarregarJa(9, 10), [8, 9]);
  assert.deepEqual(fotosParaCarregarJa(0, 1), [0]);
  assert.deepEqual(fotosParaCarregarJa(0, 0), []);
  assert.deepEqual(fotosParaCarregarJa(-3, 5), [0, 1, 2], "um índice fora (scroll elástico) não abre a janela fora da lista");
  assert.deepEqual(fotosParaCarregarJa(12, 5), [3, 4], "nem do outro lado (a ativa fica na última)");
});

test("G2 a BrandImage aceita carregarJa: loading eager SEM prioridade alta (a alta fica só para a capa)", () => {
  const b = ler("src/components/brand-image.tsx");
  assert.match(b, /carregarJa = false,/);
  assert.match(b, /\{\.\.\.\(priority \? \{ loading: "eager" as const, fetchPriority: "high" as const \} : carregarJa \? \{ loading: "eager" as const \} : \{\}\)\}/);
});

test("G3 o carrossel do celular pede já a janela da foto ativa, e a janela anda com o deslize", () => {
  const c = fatia(g, "function MobileCarousel(");
  assert.match(c, /const adiante = celular \? fotosParaCarregarJa\(active, photos\.length\) : \[\];/);
  assert.match(c, /carregarJa=\{adiante\.includes\(i\)\}/);
  assert.match(c, /setActive\(Math\.round\(el\.scrollLeft \/ el\.clientWidth\)\)/, "a ativa vem do deslize (scroll)");
  const t = fatia(g, "function Tile(");
  // As duas formas do quadro (foto e capa do vídeo) passam o carregarJa à imagem.
  assert.equal((t.match(/carregarJa=\{carregarJa\}/g) ?? []).length, 2);
});

test("G4 'celular' sai do matchMedia depois de montar (sem diferença entre servidor e navegador) e segue a mudança de largura", () => {
  const c = fatia(g, "function MobileCarousel(");
  assert.match(c, /const \[celular, setCelular\] = useState\(false\);/);
  assert.match(c, /useEffect\(\(\) => \{\s*const mq = window\.matchMedia\("\(max-width: 768px\)"\);/);
  assert.match(c, /mq\.addEventListener\("change", ver\);\s*return \(\) => mq\.removeEventListener\("change", ver\);/);
});

test("G5 no computador nada muda: o mosaico e o lightbox não pedem fotos adiante (E768)", () => {
  assert.doesNotMatch(fatia(g, "function DesktopMosaic("), /carregarJa/);
  assert.doesNotMatch(fatia(g, "export function Lightbox("), /carregarJa/);
  assert.match(g, /md:hidden" data-testid="galeria-celular"/, "o carrossel continua só no celular");
});
