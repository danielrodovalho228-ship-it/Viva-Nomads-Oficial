/*
  E1391 (lote 1, a porta) — guarda de fonte da porta "Publicar pedido de moradia" no topo dos dois inícios (a medida da
  posição no ecrã é a t2376, no laboratório). Topo → porta → dados → fixos, na página e na casca do loading.tsx.
  Roda: node --test src/lib/painel/e1391-porta-topo.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const D = "src/app/(dashboard)/dashboard";
const ler = (f: string) => fonteSemComentarios(readFileSync(f, "utf8"));

test("a porta vem logo depois da saudação, antes do bloco de dados, na página e no 1º quadro", () => {
  const p = ler(`${D}/page.tsx`);
  const [t, porta, dados, fixo] = ["<InicioTopo />", "<InicioPorta />", "<InicioDados />", "<InicioFixo />"].map((x) => p.indexOf(x));
  assert.ok(t > -1 && porta > t && dados > porta && fixo > dados, "topo → porta → dados → fixos");
  const l = ler(`${D}/loading.tsx`);
  const [lt, lp, lm] = ["<InicioTopo />", "<InicioPorta />", "<MarcadorSecaoInicio />"].map((x) => l.indexOf(x));
  assert.ok(lt > -1 && lp > lt && lm > lp, "casca: topo → porta → marcador");
});

test("a porta mostra a Peça na Viva do papel em uso; nenhuma Peça fica no fim do Início", () => {
  const v = ler(`${D}/visao-geral-client.tsx`);
  const porta = v.slice(v.indexOf("export function InicioPorta"), v.indexOf("export function PecaNaVivaMorador"));
  assert.match(porta, /mode === "owner" \? <InicioDonoPeca \/> : <PecaNaVivaMorador \/>/);
  const tenant = v.slice(v.indexOf("function TenantDashboard"), v.indexOf("function DraftPendingCard"));
  assert.doesNotMatch(tenant, /inicio-morador-peca/);
  const c = ler("src/components/painel/inicio-dono.tsx");
  const fixo = c.slice(c.indexOf("export function InicioDonoFixo"), c.indexOf("export function InicioDonoPeca"));
  assert.doesNotMatch(fixo, /inicio-dono-peca/);
});
