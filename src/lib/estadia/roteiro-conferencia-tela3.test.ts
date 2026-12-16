/*
  Check-in, tela 3 (ordem do Gerente de 12/12/2026): o roteiro da conferência de entrada, cômodo a cômodo, com os itens e
  o estado de cada um, e o progresso guardado (cada item vai para a conta assim que é registrado). SEM o vídeo do
  percurso (fica estacionado). SEM tempo por cômodo: os minutos do protótipo são de ensaio e não há fonte.
  Cômodos: a base comum (entrada e fachada, sala, cozinha), os quartos da ficha congelada no contrato, os banheiros do
  anúncio e qualquer cômodo que alguém já registrou com outro nome. O estado do item é guardado na coluna nova
  conferencia_itens.estado (migração 0414), nula nos itens antigos.
  Roda: node --test src/lib/estadia/roteiro-conferencia-tela3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { register } from "node:module";
import { COMODOS_BASE, ESTADOS_ITEM, TEXTO_PROGRESSO_SALVO, comodosDoRoteiro, estadoItemValido, rotuloEstadoItem, roteiroDaConferencia, capturaDoComodo } from "./roteiro-conferencia.ts";
import { aberturaDaConferencia } from "./abertura-conferencia.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");
const ID = "8b1f0c2e-1d2a-4c3b-9e8f-0a1b2c3d4e5f";
const quarto = (nome: string) => ({ nome, camas: [], solteirosJuntam: null, arCondicionado: null });
const FICHA = { versao: 1, quartos: [quarto("Suíte"), quarto("Quarto 2")], enxoval: null, cozinhaEquipada: null, utensilios: null };
const ROTEIRO = `/dashboard/estadia/${ID}/conferencia/entrada/roteiro`;

test("cômodos: a base, os quartos da ficha, os banheiros do anúncio e os já registrados com outro nome, sem repetir", () => {
  assert.deepEqual(COMODOS_BASE, ["Entrada e fachada", "Sala", "Cozinha"]);
  assert.deepEqual(comodosDoRoteiro(FICHA, 1, []), ["Entrada e fachada", "Sala", "Cozinha", "Suíte", "Quarto 2", "Banheiro"]);
  assert.deepEqual(comodosDoRoteiro(FICHA, 2, []).slice(-2), ["Banheiro 1", "Banheiro 2"]);
  assert.deepEqual(comodosDoRoteiro(null, null, []), ["Entrada e fachada", "Sala", "Cozinha"], "sem ficha e sem banheiros: só a base");
  assert.deepEqual(
    comodosDoRoteiro(FICHA, 1, [{ comodo: " cozinha " }, { comodo: "Varanda" }, { comodo: "varanda" }, { comodo: "Área de serviço" }]),
    ["Entrada e fachada", "Sala", "Cozinha", "Suíte", "Quarto 2", "Banheiro", "Varanda", "Área de serviço"],
    "o registrado entra uma vez; o que já existe (sem diferença de caixa e espaços) não duplica",
  );
  assert.deepEqual(comodosDoRoteiro({ ...FICHA, quartos: [quarto("Sala")] }, 0, []), ["Entrada e fachada", "Sala", "Cozinha"], "quarto com nome repetido não duplica");
});

test("estados do item: os seis do protótipo aprovado, guardados por valor; nada fora da lista", () => {
  assert.deepEqual(ESTADOS_ITEM.map((e) => e.rotulo), ["OK", "Desgaste normal", "Sujeira", "Dano", "Falta", "Não verificado"]);
  assert.deepEqual(ESTADOS_ITEM.map((e) => e.valor), ["ok", "desgaste_normal", "sujeira", "dano", "falta", "nao_verificado"]);
  assert.equal(estadoItemValido("dano"), true);
  assert.equal(estadoItemValido("Dano"), false);
  assert.equal(estadoItemValido(""), false);
  assert.equal(estadoItemValido(null), false);
  assert.equal(rotuloEstadoItem("desgaste_normal"), "Desgaste normal");
  assert.equal(rotuloEstadoItem(null), null, "item antigo, sem estado");
  assert.equal(rotuloEstadoItem("lixo"), null);
});

const ITENS = [
  { parte: "inquilino" as const, comodo: "Sala", fotoUrl: "x", estado: "ok" },
  { parte: "inquilino" as const, comodo: "sala", fotoUrl: null, estado: "dano" },
  { parte: "proprietario" as const, comodo: "Cozinha", fotoUrl: "y", estado: null },
  { parte: "inquilino" as const, comodo: "Entrada e fachada", fotoUrl: "z", estado: "ok" },
];
const BASE = { contratoId: ID, tipo: "entrada" as const, papel: "inquilino" as const, ficha: FICHA, banheiros: 1, itens: ITENS };

test("roteiro: cada cômodo com os itens de cada lado; feito = quem lê já registrou ali; progresso e próximo cômodo", () => {
  const r = roteiroDaConferencia(BASE);
  const sala = r.comodos.find((c) => c.nome === "Sala")!;
  assert.deepEqual({ meus: sala.meus, outros: sala.outros, feito: sala.feito }, { meus: 2, outros: 0, feito: true });
  const coz = r.comodos.find((c) => c.nome === "Cozinha")!;
  assert.deepEqual({ meus: coz.meus, outros: coz.outros, feito: coz.feito }, { meus: 0, outros: 1, feito: false }, "o registro do outro lado não conta como meu");
  assert.equal(coz.href, `${ROTEIRO}?comodo=Cozinha`);
  assert.equal(r.comodos.find((c) => c.nome === "Suíte")!.href, `${ROTEIRO}?comodo=Su%C3%ADte`);
  assert.deepEqual(r.progresso, { feitos: 2, total: 6, texto: "2 de 6 cômodos", fotos: 2, itens: 3, percentual: 33 });
  assert.equal(r.proximo, "Cozinha");
  assert.deepEqual(r.botao, { rotulo: "Continuar na Cozinha", href: `${ROTEIRO}?comodo=Cozinha` });
  assert.equal(r.salvo, TEXTO_PROGRESSO_SALVO);
  assert.doesNotMatch(JSON.stringify(r), /min\b|minutos|v[ií]deo|percurso/i, "sem tempo e sem vídeo");
});

test("roteiro: começo, fim e o lado do dono", () => {
  const vazio = roteiroDaConferencia({ ...BASE, itens: [] });
  assert.equal(vazio.botao!.rotulo, "Começar na Entrada e fachada");
  assert.equal(vazio.progresso.texto, "0 de 6 cômodos");
  assert.equal(vazio.progresso.percentual, 0);
  const todos = roteiroDaConferencia({ ...BASE, banheiros: 0, ficha: null, itens: COMODOS_BASE.map((c) => ({ parte: "inquilino" as const, comodo: c, fotoUrl: null, estado: "ok" })) });
  assert.equal(todos.proximo, null);
  assert.equal(todos.progresso.percentual, 100);
  assert.deepEqual(todos.botao, { rotulo: "Conferir e responder", href: `/dashboard/estadia/${ID}/contrato#conferencia` }, "no fim, a resposta (confirmar ou contestar) é a de sempre");
  const doisDeTres = roteiroDaConferencia({ ...BASE, ficha: null, banheiros: 0, itens: [ITENS[0], ITENS[3]] });
  assert.equal(doisDeTres.progresso.percentual, 67, "arredonda (2 de 3 = 67%)");
  const dono = roteiroDaConferencia({ ...BASE, papel: "proprietario" });
  assert.equal(dono.comodos.find((c) => c.nome === "Cozinha")!.feito, true);
  assert.equal(dono.proximo, "Entrada e fachada");
});

test("captura de um cômodo: o nome vem do roteiro (nunca texto solto da URL), com os itens dos dois lados e a posição", () => {
  const itens = [
    { id: "1", parte: "inquilino" as const, comodo: "sala", descricao: "Sofá de 3 lugares", fotoUrl: "f", estado: "desgaste_normal", criadoEm: "2026-12-10T12:00:00Z" },
    { id: "2", parte: "proprietario" as const, comodo: "Sala", descricao: "Rack", fotoUrl: null, estado: null, criadoEm: "2026-12-10T12:05:00Z" },
    { id: "3", parte: "inquilino" as const, comodo: "Cozinha", descricao: "Fogão", fotoUrl: null, estado: "ok", criadoEm: "2026-12-10T12:06:00Z" },
  ];
  const c = capturaDoComodo({ ...BASE, itens: [itens[1], itens[0], itens[2]] }, "SALA ")!;
  assert.equal(c.nome, "Sala");
  assert.equal(c.posicao, "Cômodo 2 de 6");
  assert.deepEqual(c.itens.map((i) => [i.descricao, i.quem, i.estado]), [["Sofá de 3 lugares", "Você", "Desgaste normal"], ["Rack", "Proprietário", null]]);
  assert.deepEqual(c.voltar, ROTEIRO);
  assert.deepEqual(c.seguinte, { nome: "Cozinha", href: `${ROTEIRO}?comodo=Cozinha` });
  assert.equal(capturaDoComodo({ ...BASE, itens }, "<script>")?.nome, undefined, "cômodo fora do roteiro: nada");
  assert.equal(capturaDoComodo({ ...BASE, itens }, null), null);
  const ultimo = capturaDoComodo({ ...BASE, itens }, "Banheiro")!;
  assert.equal(ultimo.seguinte, null);
  assert.equal(capturaDoComodo({ ...BASE, papel: "proprietario", itens }, "Sala")!.itens[1].quem, "Você");
});

test("a tela 2 leva ao roteiro, que agora existe", () => {
  const a = aberturaDaConferencia({
    tipo: "entrada", papel: "inquilino", status: "ativo", assinadoPorAmbos: true, contratoId: ID, imovel: { titulo: "Casa", cidade: null },
    morador: "Marina", ficha: null, banheiros: null, conferencia: null, prazoEm: null, janelaEncerrada: false,
  })!;
  assert.equal(a.botao.href, ROTEIRO);
});

test("migração 0414: a coluna nova, nula, com a lista fechada; aplicar idempotente e registrado; rollback", () => {
  const mig = fonteSemComentarios(ler("supabase/migrations/0414_conferencia_itens_estado.sql").replace(/--.*$/gm, ""));
  assert.match(mig, /alter table public\.conferencia_itens add column if not exists estado text/);
  assert.match(mig, /check \(estado is null or estado in \('ok', 'desgaste_normal', 'sujeira', 'dano', 'falta', 'nao_verificado'\)\)/);
  assert.doesNotMatch(mig, /not null/, "os itens antigos ficam sem estado");
  const ap = ler("supabase/producao/aplicar-0414.sql");
  assert.match(ap, /^begin;$/m);
  assert.match(ap, /^commit;$/m);
  assert.match(ap, /add column if not exists estado text/);
  assert.match(ap, /drop constraint if exists conferencia_itens_estado_check/, "idempotente: a trava recria-se sem erro");
  assert.match(ap, /select '20261213000414', '0414_conferencia_itens_estado'\s+where not exists \(select 1 from supabase_migrations\.schema_migrations where version = '20261213000414'\)/);
  assert.ok(existsSync(join(RAIZ, "supabase/producao/rollback/0414_rollback.sql")));
  assert.match(ler("supabase/producao/rollback/0414_rollback.sql"), /drop column if exists estado/);
});

test("o servidor: valida o estado, grava-o e devolve-o na leitura (nunca um estado fora da lista)", () => {
  const f = fonteSemComentarios(ler("src/lib/data/conferencia-actions.ts"));
  const reg = f.slice(f.indexOf("export async function registrarItemConferencia"), f.indexOf("export async function responderConfortoEntrada"));
  assert.match(reg, /estado\?: string \| null/);
  assert.match(reg, /input\.estado != null && !estadoItemValido\(input\.estado\)\) return erro\("Escolha o estado do item\."\)/);
  assert.match(reg, /estado: input\.estado \?\? null,/);
  const leitura = f.slice(f.indexOf("export async function conferenciasDoContrato"));
  assert.match(leitura, /select\("id, conferencia_id, parte, comodo, descricao, foto_path, criado_em, precisa_reparo, estado"\)/);
  assert.match(leitura, /estado: \(i\.estado as string \| null\) \?\? null/);
});

const ROTA = "src/app/(dashboard)/dashboard/estadia/[contratoId]/conferencia/[tipo]/roteiro/page.tsx";

test("a página do roteiro: a mesma porta da estadia, só a entrada, sem nada do protótipo de ensaio", () => {
  const f = fonteSemComentarios(ler(ROTA));
  assert.match(f, /carregarEstadia\(contratoId\)/);
  assert.match(f, /\(tipo !== "entrada" && tipo !== "saida"\)\) notFound\(\)/, "Asserção alterada (tela 4): entrada ou saída");
  assert.match(f, /conferenciasDoContrato\(contratoId\)/);
  assert.match(f, /fichaDaConferencia\(contratoId\)/);
  assert.match(f, /aberturaDaConferencia\(/, "abre nas mesmas condições da abertura (contrato ativo, duas assinaturas)");
  assert.match(f, /capturaDoComodo\(/);
  assert.doesNotMatch(f, /prototipos\/vistoria-guiada|TOTAL_ITENS|v[ií]deo/i);
});

const HARNESS = new URL("../../components/cadastro-v2/render-harness/loader.mjs", import.meta.url);

test("render do roteiro: lista, progresso, um só primário, sem tempo nem vídeo", async () => {
  register(HARNESS.href);
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { createElement } = await import("react");
  const { RoteiroConferencia } = await import("../../components/estadia/roteiro-conferencia.tsx");
  const r = roteiroDaConferencia(BASE);
  const html = renderToStaticMarkup(createElement(RoteiroConferencia, { roteiro: r, subtitulo: "Casa · Uberlândia" }));
  // Asserção alterada (CK-22, decisão do Daniel de 13/12/2026): "conferência" passa a "vistoria" no texto visível.
  for (const t of ["Roteiro da vistoria", "Entrada e fachada", "Suíte", "Banheiro", "2 de 6 cômodos", "Continuar na Cozinha", TEXTO_PROGRESSO_SALVO, "Feita", "Por fazer"]) {
    assert.ok(html.includes(t), `falta: ${t}`);
  }
  assert.equal((html.match(/data-testid="roteiro-continuar"/g) ?? []).length, 1);
  assert.equal((html.match(/data-testid="roteiro-comodo"/g) ?? []).length, 6);
  assert.ok(html.includes('style="width:33%"'), "a barra segue o percentual");
  const texto = html.replace(/<[^>]+>/g, " ");
  assert.doesNotMatch(texto, /\bmin\b|minutos|v[ií]deo|percurso/i, "no texto visível");
});

test("o formulário do cômodo: o estado é obrigatório, vai para a ação de sempre com o cômodo fixo; a conferência de sempre mostra o estado", () => {
  const f = fonteSemComentarios(ler("src/components/estadia/form-item-comodo.tsx"));
  assert.match(f, /if \(!estado\) return setErro\("Escolha o estado do item\."\)/);
  assert.match(f, /registrarItemConferencia\(\{ contratoId, tipo, comodo, descricao, fotoPath, estado, precisaReparo: podeReparo && reparo \}\)/, "Asserção alterada (tela 4): o reparo do dono na saída");
  assert.match(f, /ESTADOS_ITEM\.map/);
  assert.doesNotMatch(f, /setComodo|aria-label="Cômodo"/, "o cômodo não se digita: vem do roteiro");
  const pagina = fonteSemComentarios(ler(ROTA));
  assert.match(pagina, /podeEditarItens\(conf\?\.respostas \?\? \[\], e\.papel\) && !encerrada/, "Asserção alterada (tela 4): as mesmas travas, com o prazo do tipo");
  // Asserção alterada (defeito da prova de 15/12, t2489): o formulário ganhou a key por cômodo antes das props de sempre.
  assert.match(pagina, /<FormItemComodo\s+key=\{`\$\{tipo\}:\$\{captura\.nome\}`\}\s+contratoId=\{e\.id\}\s+tipo=\{tipo\}\s+comodo=\{captura\.nome\}/);
  const sempre = fonteSemComentarios(ler("src/components/contrato/conferencia-contrato.tsx"));
  assert.match(sempre, /rotuloEstadoItem\(i\.estado\) && <span data-testid="item-estado"> · \{rotuloEstadoItem\(i\.estado\)\}<\/span>/);
});
