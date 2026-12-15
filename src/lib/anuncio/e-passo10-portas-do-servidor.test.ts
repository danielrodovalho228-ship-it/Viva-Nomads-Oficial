/*
  Achado da Pista 3 (ronda de 15/12, cura ordenada pelo Gerente): o Passo 10 do assistente (novo/page.tsx) montava a
  prontidão só com o que a tela vê. As portas que só o servidor conhece — a matrícula obrigatória (E633, chave
  MATRICULA_OBRIGATORIA) e a devolução de caução em atraso do dono (E637/E1248) — não entravam: com a chave ligada, a
  revisão podia dizer "pronto" e deixar o Publicar ativo, e só depois do clique o servidor recusava. É a classe do Z-080
  que o #4793 curou no editor; aqui a cura segue o mesmo molde (portasDoServidor) e o da porta do perfil
  (revisao-porta-perfil.test.ts): uma acção do servidor lê as portas do rascunho aberto e a página junta-as à base.
  Roda: node --test --experimental-strip-types src/lib/anuncio/e-passo10-portas-do-servidor.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import type { FatosAnuncio } from "./prontidao.ts";
import { prontidaoAnuncio } from "./prontidao.ts";
import { fatosDoRascunho } from "./fatos-do-rascunho.ts";
import { pendenciasParaPublicar } from "./pendencias-para-publicar.ts";
import { portasDoServidor } from "./portas-do-servidor.ts";

const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(`../../../${rel}`, import.meta.url), "utf8"));
const PAGINA = "src/app/(dashboard)/dashboard/imoveis/novo/page.tsx";
const ACAO = "src/lib/data/portas-rascunho-actions.ts";

// Um rascunho com tudo o que a tela vê completo (a mesma base do editor, e-matricula-editor-porta.test.ts).
const base: FatosAnuncio = {
  enderecoOk: true,
  detalhesOk: true,
  periodoOk: true,
  fotos: 12,
  titulo: "Apartamento claro perto do metrô",
  preco: 4100,
  garantiaOk: true,
  sublocacaoOk: true,
  privacidadeOk: true,
  documento: "approved",
  descricao: "Apartamento mobiliado, claro, com varanda e internet rápida, a dois minutos do metrô e do mercado do bairro.",
  selo: false,
  video: false,
};
// O que o assistente faz: o draft_data pelo leitor único, sobre a base com as portas do servidor.
const doAssistente = (servidor: FatosAnuncio | null, draft: Record<string, unknown> = { title: base.titulo }) =>
  pendenciasParaPublicar(prontidaoAnuncio(fatosDoRascunho(draft, { ...base, ...portasDoServidor(servidor) })));

test("P10-1: as portas do servidor atravessam o leitor do rascunho e tiram o 'pronto' do Passo 10", () => {
  assert.equal(doAssistente(null).podePublicar, true, "sem portas, o rascunho completo está pronto");
  const comMatricula = doAssistente({ ...base, matriculaObrigatoria: true, matriculaEnviada: false });
  assert.equal(comMatricula.podePublicar, false, "matrícula obrigatória por enviar trava o Publicar");
  assert.ok(comMatricula.prontidao.obrigatorios.some((i) => i.key === "matricula_atualizada" && !i.ok));
  const comCaucao = doAssistente({ ...base, caucaoDevolucaoPendente: true });
  assert.equal(comCaucao.podePublicar, false, "caução em atraso trava o Publicar");
  assert.ok(comCaucao.prontidao.obrigatorios.some((i) => i.key === "caucao_pendente" && !i.ok));
  // A matrícula enviada resolve; a chave desligada não muda nada (portasDoServidor deixa-a de fora).
  assert.equal(doAssistente({ ...base, matriculaObrigatoria: true, matriculaEnviada: true }).podePublicar, true);
  assert.equal(doAssistente({ ...base, matriculaObrigatoria: false, matriculaEnviada: false }).podePublicar, true);
});

test("P10-2: a acção do servidor lê as portas do rascunho pelos fatos da barreira do Publicar; falha = nenhuma porta", () => {
  const a = ler(ACAO);
  assert.match(a, /^"use server";/);
  assert.match(a, /export async function portasDoMeuRascunho\(id: string\): Promise<PortasDoServidor>/);
  assert.match(a, /await fatosDosImoveis\(supabase, user\.id, \[id\]\)/);
  assert.match(a, /return portasDoServidor\(/);
  assert.match(a, /catch \{\s*return \{\};\s*\}/);
});

test("P10-3: o assistente lê as portas do imóvel aberto a cada passo e junta-as à base da prontidão", () => {
  const p = ler(PAGINA);
  assert.match(p, /import \{ portasDoMeuRascunho \} from "@\/lib\/data\/portas-rascunho-actions";/);
  assert.match(p, /portasDoMeuRascunho\(imovelId\)\s*\.then\(\(portas\) => \{\s*if \(vivo\) setPortasServidor\(portas\);/);
  assert.match(p, /\}, \[imovelId, step\]\);/);
  // Dentro da base do fatosDoRascunho da prontidão (o segundo argumento), antes do { publicado }.
  assert.match(p, /semInternet: semInternet \|\| undefined,\s*\.\.\.portasServidor,\s*\},\s*\{ publicado: !!editingId \},/);
});
