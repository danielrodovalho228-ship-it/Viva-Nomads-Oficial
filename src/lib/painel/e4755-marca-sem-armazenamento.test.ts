/*
  E1425, Dúvida 3 do #4755 (decidida pelo Gerente, 14/12/2026): quando a marca da releitura não se grava (o
  sessionStorage lança erro — armazenamento desligado), a montagem cai direto no estado "aviso" e NÃO agenda a
  releitura. Sem isto, cada carga voltava a decidir "relendo" e o Início recarregava de 1,5 em 1,5 s sem nunca mostrar
  a faixa de erro (o laço que a U13 da Pista 3 descreve, por outra porta).
  Roda: node --test src/lib/painel/e4755-marca-sem-armazenamento.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { CHAVE_RELEITURA_INICIO, CHAVE_SONDA_RELEITURA_INICIO, INTERVALO_RELEITURA_INICIO_MS, decisaoDaReleitura, type ArmazenamentoDaAba } from "./sem-leitura.ts";

const T0 = 1_800_000_000_000;

function armazenamento(o: { lerFalha?: boolean; gravarFalha?: boolean; inicial?: Record<string, string> } = {}) {
  const dados = new Map(Object.entries(o.inicial ?? {}));
  const gravados: string[] = [];
  const s: ArmazenamentoDaAba = {
    getItem: (k) => {
      if (o.lerFalha) throw new Error("SecurityError");
      return dados.get(k) ?? null;
    },
    setItem: (k, v) => {
      if (o.gravarFalha) throw new Error("QuotaExceededError");
      gravados.push(k);
      dados.set(k, v);
    },
    removeItem: (k) => {
      dados.delete(k);
    },
  };
  return { s, dados, gravados };
}

test("D3a armazenamento que não grava: aviso direto (não relê)", () => {
  const { s } = armazenamento({ gravarFalha: true });
  assert.equal(decisaoDaReleitura(() => s, T0), "aviso");
});

test("D3b armazenamento que nem lê: aviso direto", () => {
  const { s } = armazenamento({ lerFalha: true });
  assert.equal(decisaoDaReleitura(() => s, T0), "aviso");
});

test("D3c sem armazenamento nenhum (o acesso ao sessionStorage lança): aviso direto", () => {
  assert.equal(
    decisaoDaReleitura(() => {
      throw new Error("SecurityError");
    }, T0),
    "aviso",
  );
});

test("D3d armazenamento bom: a regra de sempre (nunca releu → relendo; acabou de reler → aviso; passou o intervalo → relendo)", () => {
  assert.equal(decisaoDaReleitura(() => armazenamento().s, T0), "relendo");
  assert.equal(decisaoDaReleitura(() => armazenamento({ inicial: { [CHAVE_RELEITURA_INICIO]: String(T0 - 2_000) } }).s, T0), "aviso");
  assert.equal(decisaoDaReleitura(() => armazenamento({ inicial: { [CHAVE_RELEITURA_INICIO]: String(T0 - INTERVALO_RELEITURA_INICIO_MS) } }).s, T0), "relendo");
});

test("D3e a sonda não deixa rasto nem mexe na marca da releitura (a decisão pode correr duas vezes)", () => {
  const a = armazenamento();
  assert.equal(decisaoDaReleitura(() => a.s, T0), "relendo");
  assert.equal(decisaoDaReleitura(() => a.s, T0), "relendo", "a 2.ª decisão da mesma carga diz o mesmo");
  assert.deepEqual(a.gravados, [CHAVE_SONDA_RELEITURA_INICIO, CHAVE_SONDA_RELEITURA_INICIO]);
  assert.equal(a.dados.has(CHAVE_SONDA_RELEITURA_INICIO), false);
  assert.equal(a.dados.has(CHAVE_RELEITURA_INICIO), false);
  assert.notEqual(CHAVE_SONDA_RELEITURA_INICIO, CHAVE_RELEITURA_INICIO);
});

test("D3f o componente decide pela função com o sessionStorage da aba, e a marca que falha no efeito não agenda", () => {
  const c = fonteSemComentarios(readFileSync(new URL("../../components/painel/reler-inicio.tsx", import.meta.url), "utf8"));
  assert.match(c, /return decisaoDaReleitura\(\(\) => window\.sessionStorage, Date\.now\(\)\);/);
  const efeito = c.slice(c.indexOf("useEffect(() => {"), c.indexOf("}, [decisao, router]);"));
  assert.match(
    efeito,
    /try \{\s*window\.sessionStorage\.setItem\(CHAVE_RELEITURA_INICIO, String\(Date\.now\(\)\)\);\s*\} catch \{\s*return;\s*\}\s*const t = window\.setTimeout\(\(\) => router\.refresh\(\), ESPERA_RELEITURA_INICIO_MS\);/,
    "marca que não se grava: sai antes de agendar",
  );
});
