/*
  Pista 3 (mordida do #4666, E1454 fatia 3): o teto de 4 lugares públicos antes do aceite (d6ee39566d, "para não
  re-identificar o endereço") vale para TODOS — o motivo de quem vê só reordena DENTRO desses 4. Antes da cura, o motivo
  ordenava antes do teto: trocando o motivo (sem sessão, no aparelho), qualquer visitante via lugares que o anúncio
  esconde até o aceite.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MOTIVOS } from "../pedidos/pedidos.ts";
import { ordenarPertoPorMotivos } from "./perto-motivo.ts";

const fonte = readFileSync(new URL("../../components/property/location-nearby.tsx", import.meta.url), "utf8");

test("P3-D1 os 4 lugares públicos saem da lista visível ANTES de qualquer motivo", () => {
  assert.match(fonte, /const proximities = todosProximities\.slice\(0, MAX_POIS_PUBLICOS\);/);
  assert.doesNotMatch(fonte, /ordenarPertoPorMotivos\(todosProximities/);
});

test("P3-D2 trocar o motivo nunca mostra um lugar fora dos 4 públicos (o motivo só reordena dentro deles)", () => {
  const l = (categoria: string, nome: string, tipo: string, distanciaM: number) => ({ categoria, nome, tipo, distanciaM });
  // Os seis lugares do t2402, na ordem da lista visível.
  const todos = [
    l("transporte", "Parada de ônibus", "onibus", 90),
    l("saude", "Farmácia do Centro", "farmacia", 220),
    l("mercado", "Supermercado Bom Preço", "mercado", 300),
    l("saude", "Academia Movimento", "academia", 450),
    l("educacao", "Escola Estadual", "escola", 600),
    l("saude", "Hospital Santa Clara", "hospital", 900),
  ];
  const publicos = new Set(todos.slice(0, 4).map((i) => i.nome));
  for (const m of MOTIVOS) {
    // A mesma conta do bloco: os 4 públicos, e o motivo ordena só esses.
    const quatro = todos.slice(0, 4);
    const r = ordenarPertoPorMotivos(quatro, [m.key]);
    const vistos = r ? [...r.doMotivo, ...r.tambem] : quatro;
    assert.equal(vistos.length, 4, m.key);
    for (const v of vistos) assert.ok(publicos.has(v.nome), `${m.key} mostrou ${v.nome}`);
  }
});
