/*
  Pista 3, mordida do #4825: o teste do PR prende a leitura (select do regime, rodada2) e o bloco puro, mas não a
  passagem das linhas da base para o bloco (itemAItemDaEquipe) nem o que a tela da equipe desenha no contador e no
  item contestado. Doze mutantes nesses pontos passavam a suíte inteira. Estas travas prendem cada um deles.
  Roda: node --test src/lib/central/e4825-item-a-item-equipe-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const plano = (p: string) => fonteSemComentarios(readFileSync(p, "utf8")).replace(/\s+/g, " ");
const DADOS = plano("src/lib/data/contrato-admin.ts");
const TELA = plano("src/app/(dashboard)/admin/contratos/[id]/page.tsx");
const tem = (fonte: string, trecho: string) => assert.ok(fonte.includes(trecho.replace(/\s+/g, " ")), `falta: ${trecho}`);

test("P3-1: as linhas da base passam ao bloco com a parte, a decisão, o motivo e a hora como foram gravados", () => {
  tem(DADOS, 'const parteDe = (p: unknown): ParteConferencia => (p === "proprietario" ? "proprietario" : "inquilino");');
  tem(DADOS, 'itens: itens.filter((i) => i.conferencia_id === conferenciaId).map((i) => ({ id: String(i.id), parte: parteDe(i.parte), comodo: String(i.comodo ?? ""), descricao: String(i.descricao ?? "") })),');
  tem(DADOS, "respostas: respostas .filter((r) => r.conferencia_id === conferenciaId) .map(");
  tem(DADOS, 'itemId: String(r.item_id), parte: parteDe(r.parte), decisao: r.decisao === "contesta" ? "contesta" : "confere", motivo: (r.motivo as string | null) ?? null, fotoPath: (r.foto_path as string | null) ?? null, decididoEm: String(r.decidido_em),');
  tem(DADOS, "fotoUrl: await assinar(x.fotoDaContestacao)");
});

test("P3-2: o bloco só nasce no regime item a item, com o tipo real da conferência", () => {
  tem(DADOS, 'const itemAItem = regime === "item_a_item" ? await itemAItemDaEquipe(c.id as string, contratoId, tipo, itens ?? [], respostasItem ?? [], assinar) : null;');
});

test("P3-3: a tela da equipe põe cada número do contador no seu rótulo e o cômodo antes da nota", () => {
  tem(TELA, "[TEXTOS_ITEM_A_ITEM_EQUIPE.aceites, bloco.contador.aceites],");
  tem(TELA, "[TEXTOS_ITEM_A_ITEM_EQUIPE.contestadosContador, bloco.contador.contestados],");
  tem(TELA, "[TEXTOS_ITEM_A_ITEM_EQUIPE.porConferir, bloco.contador.porConferir],");
  tem(TELA, '<p className="font-semibold text-ink">{x.comodo}</p> <p className="break-words text-muted">{x.descricao}</p>');
});
