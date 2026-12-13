/*
  Check-in, tela 4 (ordem do Gerente de 12/12/2026): a conferência de saída, na abertura e no roteiro das telas 2 e 3.
  - Durante a captura, a foto de entrada do cômodo fica ao lado da foto de saída (a prévia da foto escolhida).
  - O roteiro da saída traz os cômodos da entrada; cada cômodo mostra o que se registrou lá na entrada.
  - As chaves seguem a E1419: a data é opcional e nunca condição para fechar (o formulário de sempre, DataDasChaves).
  - O dono marca "precisa de reparo" na saída (Prompt 38), como no formulário de sempre.
  Nada da contestação por item (tela 5) nem do acerto (tela 6).
  Roda: node --test src/lib/estadia/saida-conferencia-tela4.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { register } from "node:module";
import { aberturaDaConferencia, STATUS_ABERTURA_ENTRADA, STATUS_ABERTURA_SAIDA } from "./abertura-conferencia.ts";
import { capturaDoComodo, roteiroDaConferencia } from "./roteiro-conferencia.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");
const ID = "8b1f0c2e-1d2a-4c3b-9e8f-0a1b2c3d4e5f";
const ABERTURA = {
  tipo: "saida" as const,
  papel: "inquilino" as const,
  status: "ativo",
  assinadoPorAmbos: true,
  contratoId: ID,
  imovel: { titulo: "Casa", cidade: "Uberlândia" },
  morador: "Marina Costa",
  ficha: null,
  banheiros: 1,
  conferencia: null,
  prazoEm: "2027-04-12T17:00:00.000Z",
  janelaEncerrada: false,
};

test("abertura da saída: título, momento, prazo de 48 horas depois da saída e o roteiro da saída", () => {
  const a = aberturaDaConferencia(ABERTURA)!;
  // Asserção alterada (CK-22, decisão do Daniel de 13/12/2026): "conferência" passa a "vistoria" no texto visível.
  assert.equal(a.titulo, "Vistoria de saída");
  assert.equal(a.momento.rotulo, "Saída");
  assert.equal(a.momento.texto, "Você tem 48 horas depois da saída para registrar: até 12/04 às 14:00, horário de Brasília.");
  assert.equal(aberturaDaConferencia({ ...ABERTURA, janelaEncerrada: true })!.momento.texto, "O prazo de 48 horas para registrar já terminou.");
  assert.equal(a.botao.href, `/dashboard/estadia/${ID}/conferencia/saida/roteiro`);
  assert.equal(aberturaDaConferencia({ ...ABERTURA, tipo: "entrada" })!.momento.texto, "Você tem 48 horas depois da entrada para registrar: até 12/04 às 14:00, horário de Brasília.");
});

test("a saída abre nos mesmos estados em que o servidor aceita itens; a entrada só no contrato ativo", () => {
  const acoes = fonteSemComentarios(ler("src/lib/data/conferencia-actions.ts"));
  assert.match(acoes, /const STATUS_ENTRADA = \["ativo"\];/);
  assert.match(acoes, /const STATUS_SAIDA = \["ativo", "concluido", "encerrado_sem_renovacao"\];/);
  assert.deepEqual(STATUS_ABERTURA_ENTRADA, ["ativo"]);
  assert.deepEqual(STATUS_ABERTURA_SAIDA, ["ativo", "concluido", "encerrado_sem_renovacao"]);
  for (const status of ["concluido", "encerrado_sem_renovacao"]) {
    // Asserção alterada (CK-22, decisão do Daniel de 13/12/2026): "conferência" passa a "vistoria" no texto visível.
    assert.equal(aberturaDaConferencia({ ...ABERTURA, status })!.titulo, "Vistoria de saída", status);
    assert.equal(aberturaDaConferencia({ ...ABERTURA, tipo: "entrada", status }), null, `entrada com ${status}`);
  }
  assert.equal(aberturaDaConferencia({ ...ABERTURA, status: "encerrado_em_acerto" }), null);
  assert.equal(aberturaDaConferencia({ ...ABERTURA, assinadoPorAmbos: false }), null);
});

const ENTRADA = [
  { id: "e1", parte: "inquilino" as const, comodo: "Sala", descricao: "Sofá sem manchas", fotoUrl: "/f/sala-1", estado: "ok", criadoEm: "2026-12-10T12:00:00Z" },
  { id: "e2", parte: "proprietario" as const, comodo: "Sala", descricao: "Rack com risco", fotoUrl: null, estado: "desgaste_normal", criadoEm: "2026-12-10T12:01:00Z" },
  { id: "e3", parte: "inquilino" as const, comodo: "Varanda", descricao: "Rede", fotoUrl: "/f/varanda", estado: "ok", criadoEm: "2026-12-10T12:02:00Z" },
];
const SAIDA = [{ id: "s1", parte: "inquilino" as const, comodo: "sala", descricao: "Sofá com mancha", fotoUrl: "/f/sala-2", estado: "sujeira", criadoEm: "2027-04-10T12:00:00Z" }];
const BASE = { contratoId: ID, tipo: "saida" as const, papel: "inquilino" as const, ficha: null, banheiros: 1, entrada: ENTRADA, itens: SAIDA };

test("roteiro da saída: os cômodos da entrada entram; o feito é o da saída, não o da entrada", () => {
  const r = roteiroDaConferencia(BASE);
  assert.deepEqual(r.comodos.map((c) => c.nome), ["Entrada e fachada", "Sala", "Cozinha", "Banheiro", "Varanda"]);
  assert.equal(r.comodos.find((c) => c.nome === "Sala")!.feito, true);
  assert.equal(r.comodos.find((c) => c.nome === "Varanda")!.feito, false, "registrado só na entrada: por fazer na saída");
  assert.equal(r.comodos.find((c) => c.nome === "Varanda")!.href, `/dashboard/estadia/${ID}/conferencia/saida/roteiro?comodo=Varanda`);
  assert.equal(r.progresso.itens, 1, "só os itens da saída contam");
});

test("captura na saída: o que se registrou na entrada, neste cômodo, dos dois lados, ao lado", () => {
  const c = capturaDoComodo(BASE, "Sala")!;
  assert.deepEqual(c.itens.map((i) => i.descricao), ["Sofá com mancha"]);
  assert.deepEqual(c.naEntrada.map((i) => [i.descricao, i.quem, i.estado, i.fotoUrl]), [["Sofá sem manchas", "Você", "OK", "/f/sala-1"], ["Rack com risco", "Proprietário", "Desgaste normal", null]]);
  assert.deepEqual(capturaDoComodo(BASE, "Cozinha")!.naEntrada, []);
  const varanda = capturaDoComodo(BASE, "Varanda")!;
  assert.equal(varanda.posicao, "Cômodo 5 de 5", "o cômodo registrado só na entrada abre na saída");
  assert.deepEqual(varanda.naEntrada.map((i) => i.descricao), ["Rede"]);
  assert.deepEqual(capturaDoComodo({ ...BASE, tipo: "entrada", entrada: undefined }, "Sala")!.naEntrada, [], "na entrada não há comparação");
});

const ROTEIRO = "src/app/(dashboard)/dashboard/estadia/[contratoId]/conferencia/[tipo]/roteiro/page.tsx";

test("a página: na saída, os itens da entrada, as fotos ao lado no formulário, o reparo do dono e a data das chaves (E1419)", () => {
  const f = fonteSemComentarios(ler(ROTEIRO));
  assert.match(f, /const entrada = saida \? \(dados\.conferencias\.find\(\(c\) => c\.tipo === "entrada"\)\?\.itens \?\? \[\]\) : undefined;/);
  assert.match(f, /const encerrada = saida \? dados\.janelaSaidaEncerrada : dados\.janelaEntradaEncerrada;/);
  assert.match(f, /prazoEm: saida \? dados\.prazoSaidaEm : dados\.prazoEntradaEm,/);
  assert.match(f, /fotosEntrada=\{captura\.naEntrada\.flatMap\(\(i\) => \(i\.fotoUrl \? \[\{ url: i\.fotoUrl, descricao: i\.descricao \}\] : \[\]\)\)\}/);
  assert.match(f, /podeReparo=\{saida && e\.papel === "proprietario"\}/);
  assert.match(f, /\{saida && \(\s*<>\s*<h2[^>]*>Na entrada<\/h2>/);
  assert.match(f, /\{saida && conf && \(\s*<section[^>]*data-testid="roteiro-chaves">\s*<DataDasChaves contratoId=\{e\.id\} valor=\{conf\.chavesEntreguesEm \?\? null\} travada=\{!podeEditarItens\(conf\.respostas, e\.papel\)\} \/>/);
  const abertura = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/estadia/[contratoId]/conferencia/[tipo]/page.tsx"));
  assert.match(abertura, /prazoEm: tipo === "saida" \? dados\.prazoSaidaEm : dados\.prazoEntradaEm,/);
  assert.match(abertura, /dados\.conferencias\.find\(\(c\) => c\.tipo === tipo\)/);
});

test("as chaves continuam a E1419: opcional, nunca condição para fechar; o formulário é o de sempre, exportado", () => {
  const chaves = ler("src/lib/estadia/chaves.ts");
  assert.match(chaves, /export const AJUDA_CHAVES = "Opcional\. Aparece no termo de devolução da caução\.";/);
  const sempre = fonteSemComentarios(ler("src/components/contrato/conferencia-contrato.tsx"));
  assert.match(sempre, /export function DataDasChaves\(/);
  const acoes = fonteSemComentarios(ler("src/lib/data/conferencia-actions.ts"));
  const responder = acoes.slice(acoes.indexOf("export async function responderConferencia"), acoes.indexOf("export interface ConferenciaView"));
  assert.doesNotMatch(responder, /chaves/i, "a resposta (e o fechamento) não olha as chaves");
});

const HARNESS = new URL("../../components/cadastro-v2/render-harness/loader.mjs", import.meta.url);

test("render do formulário na saída: a foto de entrada e a vaga da foto de saída lado a lado; o reparo só para o dono", async () => {
  register(HARNESS.href);
  register(new URL("./checkin-harness/loader.mjs", import.meta.url).href);
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { createElement } = await import("react");
  const { FormItemComodo } = await import("../../components/estadia/form-item-comodo.tsx");
  const fotos = [{ url: "/f/sala-1", descricao: "Sofá sem manchas" }];
  const saida = renderToStaticMarkup(createElement(FormItemComodo, { contratoId: ID, tipo: "saida", comodo: "Sala", fotosEntrada: fotos, podeReparo: true }));
  assert.match(saida, /data-testid="comodo-lado-a-lado"/);
  assert.match(saida, /Na entrada/);
  assert.match(saida, /<img[^>]*src="\/f\/sala-1"[^>]*alt="Na entrada: Sofá sem manchas"/);
  assert.match(saida, /Agora, na saída/);
  assert.match(saida, /Escolha a foto de saída do mesmo ângulo\./);
  assert.match(saida, /data-testid="comodo-reparo"/);
  const semFoto = renderToStaticMarkup(createElement(FormItemComodo, { contratoId: ID, tipo: "saida", comodo: "Sala" }));
  assert.match(semFoto, /Sem foto deste cômodo na entrada\./);
  assert.doesNotMatch(semFoto, /comodo-reparo/, "o morador não marca reparo");
  const entrada = renderToStaticMarkup(createElement(FormItemComodo, { contratoId: ID, tipo: "entrada", comodo: "Sala" }));
  assert.doesNotMatch(entrada, /comodo-lado-a-lado|Na entrada/, "na entrada não há comparação");
});

test("a conferência de sempre leva ao roteiro, de entrada e de saída, só para quem ainda pode registrar", () => {
  const f = fonteSemComentarios(ler("src/components/contrato/conferencia-contrato.tsx"));
  assert.match(f, /\{parte && !travada && !encerrada && \(\s*<Link href=\{HREF_ABERTURA_CONFERENCIA\(contratoId, tipo\)\}[^>]*data-testid=\{`conferencia-\$\{tipo\}-roteiro`\}>\s*Fazer pelo roteiro, cômodo a cômodo/);
});
