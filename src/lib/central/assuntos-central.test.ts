import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { ASSUNTOS, FILAS_DOS_ASSUNTOS, TODAS_AS_FILAS, resumoPorAssunto, textoDeForaDoAssunto, textoDoPrazo, type ChamadoAberto } from "./assuntos-central.ts";

/* Central, fatia 4f — Suporte por assunto: cada assunto é uma fila; os números sem teste e equipe; o prazo mais perto. */

const AGORA = new Date("2026-12-12T15:00:00Z");
const ch = (o: Partial<ChamadoAberto>): ChamadoAberto => ({ categoria: "duvida", usuario_id: "real", prazo_primeira_resposta: null, primeira_resposta_em: null, ...o });

test("todo assunto é uma fila e toda fila é um assunto, na ordem da tela", () => {
  assert.deepEqual([...FILAS_DOS_ASSUNTOS].sort(), [...TODAS_AS_FILAS].sort());
  assert.deepEqual(FILAS_DOS_ASSUNTOS, ["antifraude", "manutencao_caucao", "financeiro", "anuncios", "suporte"]);
  assert.deepEqual(ASSUNTOS.map((a) => a.rotulo), ["Segurança e golpe", "Estadia a decorrer", "Pagamentos", "Ajuda a cadastrar o imóvel", "Conta, dúvidas e o resto"]);
});

test("o resumo: por fila, sem as contas de fora; o visitante conta; o prazo é o mais perto dos que esperam resposta", () => {
  const r = resumoPorAssunto(
    [
      ch({ categoria: "anuncio", prazo_primeira_resposta: "2026-12-12T18:00:00Z" }),
      ch({ categoria: "documentos", prazo_primeira_resposta: "2026-12-12T15:50:00Z" }),
      ch({ categoria: "anuncio", prazo_primeira_resposta: "2026-12-12T15:10:00Z", primeira_resposta_em: "2026-12-12T14:00:00Z" }),
      ch({ categoria: "anuncio", usuario_id: "teste", prazo_primeira_resposta: "2026-12-12T15:01:00Z" }),
      ch({ categoria: "seguranca", usuario_id: null, prazo_primeira_resposta: "2026-12-12T13:00:00Z" }),
      ch({ categoria: "camera", prazo_primeira_resposta: "2026-12-12T14:00:00Z" }),
      ch({ categoria: "categoria_nova" }),
    ],
    new Set(["teste"]),
    AGORA,
  );
  const por = Object.fromEntries(r.map((a) => [a.fila, a]));
  assert.deepEqual([por.anuncios.abertos, por.anuncios.fora, por.anuncios.prazo, por.anuncios.vencidos], [3, 1, "2026-12-12T15:50:00Z", 0]);
  assert.deepEqual([por.antifraude.abertos, por.antifraude.prazo, por.antifraude.vencidos], [2, "2026-12-12T13:00:00Z", 2]);
  // A categoria que nenhuma fila conhece cai no suporte (filaDaCategoria), como na fila do atendimento.
  assert.deepEqual([por.suporte.abertos, por.suporte.prazo], [1, null]);
  assert.equal(por.financeiro.abertos, 0);
  assert.equal(por.anuncios.href, "/admin/atendimento?fila=anuncios");
});

test("os textos do prazo e do que fica fora", () => {
  assert.equal(textoDoPrazo({ prazo: null, vencidos: 0 }, AGORA), "sem prazo a correr");
  assert.equal(textoDoPrazo({ prazo: "2026-12-12T15:50:00Z", vencidos: 0 }, AGORA), "a próxima resposta vence em 50 min");
  assert.equal(textoDoPrazo({ prazo: "2026-12-12T20:00:00Z", vencidos: 0 }, AGORA), "a próxima resposta vence em 5 h");
  assert.equal(textoDoPrazo({ prazo: "2026-12-12T13:00:00Z", vencidos: 1 }, AGORA), "uma com o prazo vencido, há 2 h");
  assert.equal(textoDoPrazo({ prazo: "2026-12-09T15:00:00Z", vencidos: 3 }, AGORA), "3 com o prazo vencido, a mais antiga há 3 dias");
  assert.equal(textoDeForaDoAssunto(0), null);
  assert.equal(textoDeForaDoAssunto(2), "mais 2 de teste ou da equipe");
});

test("a página: só admin; lê só os campos da fila, sem simulações nem fechados; as contas de fora saem; leitura que falha avisa", () => {
  const p = fonteSemComentarios(readFileSync(new URL("../../app/(dashboard)/admin/atendimento/assuntos/page.tsx", import.meta.url), "utf8"));
  assert.match(p, /if \(!user \|\| !\(await ehAdmin\(supabase, user\.id\)\)\) notFound\(\);/);
  assert.match(p, /\.select\("categoria, usuario_id, prazo_primeira_resposta, primeira_resposta_em"\)\s*\.eq\("simulacao", false\)\s*\.not\("status", "in", "\(resolvido,encerrado\)"\)/);
  assert.match(p, /const fora = await contasForaDoNumero\(admin, await idsContasTeste\(admin\)\);/);
  assert.match(p, /if \(error\) throw/);
  assert.match(p, /data-testid="assuntos-sem-leitura"/);
  assert.doesNotMatch(p, /chamado_mensagens|mensagens|<form|<button/);
});
