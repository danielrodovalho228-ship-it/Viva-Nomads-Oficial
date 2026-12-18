/*
  E1387, vistoria guiada, F2: o contrato do servidor (§49). Estas travas prendem o que a Code 5 constrói do lado do app
  (F2.1 e F2.2, com servidor falso): as rotas, os erros, a matriz fase × papel × ação e as cercas da resposta.
  Mudar uma destas travas é mudar o contrato, e isso passa pelo coordenador.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ACOES,
  BASE,
  CODIGOS,
  CONTRATO_F2,
  EXEMPLO_DA_VISTORIA,
  FASES,
  FASES_QUE_ABREM,
  LIMITES,
  ORIGEM_DA_MIDIA,
  PERMISSOES,
  ROTAS,
  caminhoDaRota,
  permite,
  type Acao,
  type Fase,
  type Papel,
} from "./contrato-f2.ts";

const COORDENADAS = /^(lat|latitude|lon|lng|longitude|coord|coords|coordenadas?|geo|geolocalizacao|posicao_gps)$/i;

test("as rotas vivem todas sob /api/vistoria-guiada, cada uma com método e caminho únicos", () => {
  assert.equal(BASE, "/api/vistoria-guiada");
  const vistos = new Set<string>();
  for (const [nome, r] of Object.entries(ROTAS)) {
    assert.ok(r.caminho.startsWith(`${BASE}/`), nome);
    assert.ok(["GET", "POST", "PUT"].includes(r.metodo), nome);
    const chave = `${r.metodo} ${r.caminho}`;
    assert.ok(!vistos.has(chave), `rota repetida: ${chave}`);
    vistos.add(chave);
    // Toda a escrita leva a chave de idempotência; nenhuma leitura a pede.
    assert.equal(r.idempotencia, r.metodo !== "GET", nome);
  }
  assert.equal(caminhoDaRota("marca", { vistoriaId: "v1", itemId: "i1" }), "/api/vistoria-guiada/vistorias/v1/itens/i1/marca");
  assert.throws(() => caminhoDaRota("marca", { vistoriaId: "v1" }), /itemId/);
  assert.throws(() => caminhoDaRota("vistoria", { vistoriaId: "../x" }), /vistoriaId/);
});

test("os erros: corpo { error, codigo }, um estado HTTP por código, e os da casa (401, 404, 409, 429, 503)", () => {
  const codigos = Object.keys(CODIGOS);
  assert.equal(new Set(codigos).size, codigos.length);
  for (const [c, e] of Object.entries(CODIGOS)) {
    assert.ok(e.estado >= 400 && e.estado < 600, c);
    assert.ok(e.texto.trim().length > 0, c);
  }
  assert.equal(CODIGOS.sem_sessao.estado, 401);
  assert.equal(CODIGOS.piloto_fechado.estado, 403);
  // Quem não é parte do contrato recebe o MESMO 404 que uma vistoria inexistente: não descobre que ela existe.
  assert.equal(CODIGOS.nao_encontrada.estado, 404);
  assert.equal(CODIGOS.fase_nao_permite.estado, 409);
  assert.equal(CODIGOS.vistoria_fechada.estado, 409);
  assert.equal(CODIGOS.cerca.estado, 422);
  assert.equal(CODIGOS.limite.estado, 429);
  assert.equal(CODIGOS.indisponivel.estado, 503);
});

test("V2: na captura só a conta da captura escreve; na conferência só a conta da conferência", () => {
  const escritasDaCaptura: Acao[] = ["localizacao", "midiaDaCaptura", "confirmarMidia", "marca", "respostaDaSugestao", "enviarCaptura"];
  for (const a of escritasDaCaptura) {
    assert.ok(permite(a, "captura", "captura"), a);
    assert.ok(!permite(a, "captura", "conferencia"), `${a}: a conta da conferência escreveu a captura`);
  }
  for (const a of ["midiaDaContestacao", "conferenciaDoItem", "enviarConferencia"] as Acao[]) {
    assert.ok(permite(a, "conferencia", "conferencia"), a);
    assert.ok(!permite(a, "conferencia", "captura"), `${a}: a conta da captura escreveu a conferência`);
  }
  // Nenhuma ação da captura passa para lá da fase dela.
  for (const a of ["marca", "respostaDaSugestao", "enviarCaptura", "midiaDaCaptura"] as Acao[]) {
    for (const f of ["conferencia", "divergencia", "registro", "cancelada"] as Fase[]) {
      for (const p of ["captura", "conferencia"] as Papel[]) assert.ok(!permite(a, f, p), `${a} em ${f} por ${p}`);
    }
  }
});

test("V2: a leitura da vistoria abre à parte que age na fase; divergência e registro abrem às duas", () => {
  assert.deepEqual(PERMISSOES.vistoria.captura, ["captura"]);
  assert.deepEqual(PERMISSOES.vistoria.conferencia, ["conferencia"]);
  assert.deepEqual([...PERMISSOES.vistoria.divergencia].sort(), ["captura", "conferencia"]);
  assert.deepEqual([...PERMISSOES.vistoria.registro].sort(), ["captura", "conferencia"]);
  assert.deepEqual([...PERMISSOES.aceiteDoRegistro.registro].sort(), ["captura", "conferencia"]);
  // A lista (selo e estado) é para as duas partes em todas as fases que existem: a outra parte vê, sem ação.
  for (const f of FASES) assert.deepEqual([...PERMISSOES.lista[f]].sort(), ["captura", "conferencia"], f);
});

test("V4: a fase cancelada não deixa ler nem gravar nada, a não ser vê-la na lista", () => {
  assert.ok(FASES.includes("cancelada"));
  assert.ok(!(FASES_QUE_ABREM as readonly string[]).includes("cancelada"));
  for (const a of ACOES) {
    if (a === "lista") continue;
    assert.deepEqual(PERMISSOES[a].cancelada, [], a);
  }
});

test("as fases que abrem são as mesmas quatro do validador do app (contrato-f2.ts do app, FASES_QUE_ABREM)", () => {
  assert.deepEqual([...FASES_QUE_ABREM], ["captura", "conferencia", "divergencia", "registro"]);
});

test("a matriz cobre toda ação × fase, e só com os dois papéis das partes", () => {
  assert.deepEqual(Object.keys(PERMISSOES).sort(), [...ACOES].sort());
  for (const a of ACOES) {
    assert.deepEqual(Object.keys(PERMISSOES[a]).sort(), [...FASES].sort(), a);
    for (const f of FASES) for (const p of PERMISSOES[a][f]) assert.ok(p === "captura" || p === "conferencia", `${a}/${f}: ${p}`);
  }
  // Toda ação tem rota, menos as três mídias, que partilham a rota do envio (a finalidade vai no corpo).
  for (const a of ACOES) if (!a.startsWith("midia")) assert.ok(a in ROTAS, a);
});

test("cercas: a resposta de exemplo não tem coordenadas, toda mídia é da câmera do app e todo vídeo é mudo", () => {
  const visitar = (v: unknown, onde: string) => {
    if (Array.isArray(v)) return v.forEach((x, i) => visitar(x, `${onde}[${i}]`));
    if (!v || typeof v !== "object") return;
    const o = v as Record<string, unknown>;
    if ("origem" in o) assert.equal(o.origem, ORIGEM_DA_MIDIA, onde);
    if (o.tipo === "video") assert.equal(o.som, false, onde);
    for (const [k, x] of Object.entries(o)) {
      assert.ok(!COORDENADAS.test(k), `${onde}.${k}: coordenadas`);
      visitar(x, `${onde}.${k}`);
    }
  };
  visitar(EXEMPLO_DA_VISTORIA, "exemplo");
  assert.equal(ORIGEM_DA_MIDIA, "camera-do-app");
});

test("o exemplo tem os campos das telas 1 e 2 com os nomes do validador do app, e os números saem do roteiro (U1)", () => {
  const r = EXEMPLO_DA_VISTORIA;
  for (const k of ["fase", "momento", "imovel", "capa", "contrato", "moradora", "proprietario", "minutosPrevistos", "dentroDoRaio", "primeiroComodo", "comodos", "resumo"]) {
    assert.ok(k in r, k);
  }
  assert.ok(!("itens" in r) && !("totalDeItens" in r), "o total de itens nunca vem num campo à parte");
  for (const c of r.comodos) {
    assert.ok(c.vagas.length > 0, `${c.id}: cômodo sem vagas não cria vistoria (C1b)`);
    for (const id of Object.keys(c.marcas)) assert.ok(c.itens.some((i) => i.id === id), `${c.id}: marca fora do cômodo`);
  }
  assert.equal(r.prazoConferencia, null, "P2: sem prazo até a Dra. Beatriz responder");
});

test("dinheiro e caução ficam fora do contrato; o documento final chama-se Registro de estado do imóvel", () => {
  const fonte = readFileSync(new URL("./contrato-f2.ts", import.meta.url), "utf8");
  assert.doesNotMatch(fonte, /cau[cç][aã]o|valor|pre[cç]o|R\$|laudo/i);
  assert.match(fonte, /Registro de estado do imóvel/);
  const doc = readFileSync(new URL("../../../docs/vistoria-guiada/f2-contrato-servidor.md", import.meta.url), "utf8");
  assert.match(doc, new RegExp(CONTRATO_F2.versao.replace(/\./g, "\\.")));
  for (const r of Object.values(ROTAS)) assert.ok(doc.includes(r.caminho.replace(BASE, "")), `doc sem ${r.caminho}`);
  for (const c of Object.keys(CODIGOS)) assert.ok(doc.includes(`\`${c}\``), `doc sem o código ${c}`);
});

test("os envios: link de envio assinado, confirmação curta, leitura por URL assinada curta", () => {
  assert.ok(LIMITES.confirmacaoDoEnvioS <= 900);
  assert.ok(LIMITES.urlDeLeituraS <= 300);
  assert.deepEqual([...LIMITES.foto.tipos], ["image/jpeg"]);
  assert.deepEqual([...LIMITES.video.tipos].sort(), ["video/mp4", "video/quicktime"]);
  assert.ok(LIMITES.video.duracaoMaximaS <= 60);
});
