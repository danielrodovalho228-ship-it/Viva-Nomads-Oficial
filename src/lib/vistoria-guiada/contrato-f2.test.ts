/*
  E1387, vistoria guiada, F2: o contrato do servidor (§49). Estas travas prendem o que a Code 5 constrói do lado do app
  (F2.1 e F2.2, com servidor falso): as rotas, os erros, a matriz fase × papel × ação e as cercas da resposta.
  Mudar uma destas travas é mudar o contrato, e isso passa pelo coordenador.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  papelDaParte,
  REGRA_DO_PAPEL_DAS_PESSOAS,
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
  caminhoDoArquivo,
  faseDaFinalidade,
  normalizarOrigem,
  permite,
  REGRAS_DA_SESSAO,
  REGRAS_DO_ENVIO,
  REGRAS_DO_PONTO,
  type Acao,
  type Fase,
  type Papel,
  REGRA_DA_FOTO_DA_SUGESTAO,
  fotoDaSugestao,
  type SugestaoNaResposta,
  REGRA_DAS_PESSOAS,
  REGRA_DO_CONTESTADO_EM,
  pessoaNaResposta,
  contestadoEmDoItem,
  type ConferenciaNaResposta,
  type RespostaDaVistoria,
  REGRA_DO_NAO_VISTORIADO,
  type ComodoNaResposta,
  type PedidoDeNaoVistoriado,
  REGRA_DA_RESPOSTA_DO_COMODO,
  type ConferenciaDoComodoNaResposta,
  type DivergenciaNaResposta,
  type FaltaParaEnviar,
  type PedidoDeRespostaDoComodo,
} from "./contrato-f2.ts";
import { nomeCompleto } from "../perfil/perfil-publico.ts";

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

// ── f2-servidor.2: as cinco regras do coordenador (18/12/2026, 11:21 CST) ──

test("regra 1: um link, um arquivo; caminho escolhido pelo servidor; sem substituição; nada listável; o link nunca em erro", () => {
  // ASSERÇÃO ALTERADA (f2-servidor.3, 18/12): a versão sobe com o campo midiaId das sugestões; as cinco regras ficam.
  // ASSERÇÃO ALTERADA (f2-servidor.4, §52 do coordenador): sobe com os campos pessoas e contestadoEm.
  // ASSERÇÃO ALTERADA (f2-servidor.5, §61 do coordenador): sobe com a marca do cômodo não vistoriado.
  // ASSERÇÃO ALTERADA (f2-servidor.6, §63 do coordenador): sobe com a resposta da conferência por cômodo marcado.
  // ASSERÇÃO ALTERADA (f2-servidor.7, §70 do coordenador): sobe com o papel de cada parte (pessoas.*.papel).
  assert.equal(CONTRATO_F2.versao, "f2-servidor.7");
  assert.equal(caminhoDoArquivo({ contratoId: "c1", momento: "entrada", fase: "captura", midiaId: "m1", mime: "image/jpeg" }), "c1/entrada/captura/m1.jpg");
  assert.equal(caminhoDoArquivo({ contratoId: "c1", momento: "saida", fase: "conferencia", midiaId: "m2", mime: "video/mp4" }), "c1/saida/conferencia/m2.mp4");
  assert.throws(() => caminhoDoArquivo({ contratoId: "../c", momento: "entrada", fase: "captura", midiaId: "m1", mime: "image/jpeg" }), /contratoId/);
  assert.throws(() => caminhoDoArquivo({ contratoId: "c1", momento: "entrada", fase: "captura", midiaId: "m1", mime: "image/png" }), /tipo/);
  assert.deepEqual(REGRAS_DO_ENVIO, {
    umLinkUmArquivo: true,
    caminhoDoServidor: true,
    substituicao: false,
    listagem: false,
    confirmacaoConfere: ["tamanho", "primeiros-bytes", "fase-aberta", "sha256", "video-mudo"],
    falhaApagaERecusa: true,
    rotinaApagaNaoConfirmadosS: 900,
    naoConfirmadoLegivel: false,
    linkEmRegistosOuErros: false,
  });
  // Nenhum texto de erro leva endereço nenhum (o link nunca vai para mensagens de erro).
  for (const [c, e] of Object.entries(CODIGOS)) assert.doesNotMatch(e.texto, /https?:|\/\/|storage|token/i, c);
});

test("regra 1: a mídia só se confirma na fase em que foi pedida e que ainda está aberta", () => {
  assert.equal(faseDaFinalidade("captura"), "captura");
  assert.equal(faseDaFinalidade("contestacao"), "conferencia");
  assert.equal(faseDaFinalidade("pedido-da-equipe"), "divergencia");
});

test("regra 2: o ponto do imóvel só para quem vê o endereço exato (A21) e para o avaliador designado, sem cache e sem registo", () => {
  assert.deepEqual(REGRAS_DO_PONTO, {
    porta: "A21",
    contratoAssinadoPelasDuas: true,
    avaliadorDesignado: true,
    fases: ["captura", "conferencia", "divergencia"],
    cache: "no-store",
    coordenadaEmRegistos: false,
    localizacaoDaPessoaSaiDoAparelho: false,
  });
  // As fases da regra são as mesmas em que a matriz abre a rota às partes.
  assert.deepEqual(REGRAS_DO_PONTO.fases, FASES.filter((f) => PERMISSOES.pontoDoImovel[f].length > 0));
});

test("regra 3: a integridade do aparelho fica fora da F2; regra 4: só a sessão do site, nunca chave própria", () => {
  assert.deepEqual(REGRAS_DA_SESSAO, { so: "sessao-do-site", chaveDoApp: false, alternativaSoComCoordenador: true, integridadeDoAparelhoNaF2: false });
});

test("regra 5: camera-do-app; a leitura normaliza camera-da-app e não recusa registos antigos", () => {
  assert.equal(normalizarOrigem("camera-do-app"), "camera-do-app");
  assert.equal(normalizarOrigem("camera-da-app"), "camera-do-app");
  assert.equal(normalizarOrigem("galeria"), null);
  assert.equal(normalizarOrigem(undefined), null);
});

test("o documento regista as cinco regras do coordenador", () => {
  const doc = readFileSync(new URL("../../../docs/vistoria-guiada/f2-contrato-servidor.md", import.meta.url), "utf8");
  assert.match(doc, /f2-servidor\.2/);
  assert.match(doc, /11:21 CST/);
  for (const t of ["Um link, um arquivo", "A21", "avaliador designado", "fora da F2", "nunca uma chave própria do app", "camera-da-app"]) assert.ok(doc.includes(t), t);
});

// ── f2-servidor.3: a foto de cada sugestão (decisão do coordenador, 18/12/2026) ──

test("f2-servidor.3: a sugestão leva midiaId opcional; sem ele, sem foto; nunca a primeira foto do cômodo", () => {
  assert.deepEqual(REGRA_DA_FOTO_DA_SUGESTAO, { campo: "midiaId", opcional: true, semFotoSemCampo: true, primeiraFotoDoComodoNoLugar: false });
  const midias = EXEMPLO_DA_VISTORIA.comodos.flatMap((c) => c.midias);
  const base = { id: "s1", comodoId: "cozinha", itemId: null, item: "Fogão", leitura: "Fogão com 4 bocas", status: "novo", correcao: null } satisfies SugestaoNaResposta;
  const antiga: SugestaoNaResposta = base;
  assert.equal(fotoDaSugestao(antiga, midias), null, "resposta antiga, sem o campo: válida e sem foto");
  assert.equal(fotoDaSugestao({ ...base, midiaId: null }, midias), null);
  const lida = midias[1].id;
  assert.equal(fotoDaSugestao({ ...base, midiaId: lida }, midias), lida);
  assert.equal(fotoDaSugestao({ ...base, midiaId: "outra" }, midias), null, "uma mídia que não está na vistoria não vira foto");
  assert.notEqual(fotoDaSugestao({ ...base, midiaId: "outra" }, midias), midias[0].id, "nunca a primeira foto do cômodo");
});

// ── f2-servidor.4: pessoas (F) e contestadoEm (K) (§52 do coordenador, 18/12/2026) ──

test("f2-servidor.4 (F): pessoas.captura e pessoas.conferencia levam o nome da fonte única do aceite (nomeCompleto)", () => {
  assert.deepEqual(REGRA_DAS_PESSOAS, {
    campo: "pessoas",
    opcional: true,
    fonte: "nomeCompleto",
    soDepoisDoAceite: true,
    formaCurtaNoApp: "primeiro nome",
  });
  for (const bruto of ["Marina Costa", "  Marina   Costa ", "marina@exemplo.com", "", null, undefined, "Ana Maria de Souza"]) {
    assert.deepEqual(pessoaNaResposta(bruto), { nome: nomeCompleto(bruto) }, String(bruto));
  }
  assert.deepEqual(pessoaNaResposta("  Marina   Costa "), { nome: "Marina Costa" });
  assert.deepEqual(pessoaNaResposta("marina@exemplo.com"), { nome: null }, "e-mail no lugar do nome nunca sai");
  // ASSERÇÃO ALTERADA (f2-servidor.7, §70): o exemplo leva o papel de cada parte (entrada: captura do morador).
  assert.deepEqual(EXEMPLO_DA_VISTORIA.pessoas, { captura: { nome: "Marina Costa", papel: "morador" }, conferencia: { nome: "Paulo Mendes", papel: "proprietario" } });
  const antiga: RespostaDaVistoria = { ...EXEMPLO_DA_VISTORIA, pessoas: undefined };
  assert.equal(antiga.pessoas, undefined, "resposta antiga, sem o campo: válida");
});

test("f2-servidor.4 (K): contestadoEm é a hora da contestação do item; só existe em contestado", () => {
  assert.deepEqual(REGRA_DO_CONTESTADO_EM, { campo: "contestadoEm", opcional: true, soEmContestado: true });
  const em = "2026-12-12T14:03:00.000Z";
  const contestado: ConferenciaNaResposta = { estado: "contestado", nota: "Mancha no sofá", fotoMidiaId: null, contestadoEm: em };
  assert.equal(contestadoEmDoItem(contestado), em);
  assert.equal(contestadoEmDoItem({ estado: "aceito", nota: null, fotoMidiaId: null, contestadoEm: em }), null, "fora de contestado não há hora");
  const antiga: ConferenciaNaResposta = { estado: "contestado", nota: "Mancha", fotoMidiaId: null };
  assert.equal(contestadoEmDoItem(antiga), null, "resposta antiga, sem o campo: válida e sem hora");
  assert.equal(contestadoEmDoItem({ ...contestado, contestadoEm: "ontem" }), null, "hora que não é ISO não sai");
});

test("f2-servidor.4: o documento regista os dois campos (só eles) e a divergência de nome", () => {
  const doc = readFileSync(new URL("../../../docs/vistoria-guiada/f2-contrato-servidor.md", import.meta.url), "utf8");
  for (const t of ["`f2-servidor.4`", "## 10.", "`pessoas`", "`contestadoEm`", "nomeCompleto", "primeiro nome", "Nota de versão (.4)", "só estes dois campos"]) assert.ok(doc.includes(t), t);
});

// ── f2-servidor.5: o cômodo não vistoriado (§56 e §61 do coordenador, 18/12/2026) ──

test("f2-servidor.5: a marca é do cômodo, só da captura e só na fase captura (uma célula nova na matriz)", () => {
  assert.ok((ACOES as readonly string[]).includes("naoVistoriado"));
  for (const f of FASES) {
    for (const p of ["captura", "conferencia"] as Papel[]) {
      assert.equal(permite("naoVistoriado", f, p), f === "captura" && p === "captura", `${f}/${p}`);
    }
  }
  assert.deepEqual(ROTAS.naoVistoriado, { metodo: "PUT", caminho: `${BASE}/vistorias/{vistoriaId}/comodos/{comodoId}/nao-vistoriado`, idempotencia: true });
  assert.equal(caminhoDaRota("naoVistoriado", { vistoriaId: "v1", comodoId: "cozinha" }), "/api/vistoria-guiada/vistorias/v1/comodos/cozinha/nao-vistoriado");
});

test("f2-servidor.5: o campo naoVistoriado é opcional; motivo de 1 a 280, pelos filtros das mensagens; a regra do envio", () => {
  assert.deepEqual(REGRA_DO_NAO_VISTORIADO, {
    campo: "naoVistoriado",
    opcional: true,
    marcaNoComodo: true,
    itensNoRegistro: "Não verificado",
    so: { papel: "captura", fase: "captura" },
    soSemFotoDaCapturaConfirmada: true,
    fotoConfirmadaTiraAMarca: true,
    motivo: { min: 1, max: 280, filtros: "mensagens", contatoMascarado: true, cpfERgRecusados: true },
    enviarCapturaAceitaComodo: "todas as vagas com foto confirmada, ou marcado",
  });
  const c = EXEMPLO_DA_VISTORIA.comodos[0];
  const antigo: ComodoNaResposta = { ...c };
  delete antigo.naoVistoriado;
  assert.equal(antigo.naoVistoriado, undefined, "resposta antiga, sem o campo: válida");
  const marcado: ComodoNaResposta = { ...c, naoVistoriado: { motivo: "Quarto trancado pelo dono" } };
  assert.equal(marcado.naoVistoriado?.motivo, "Quarto trancado pelo dono");
  const desfazer: PedidoDeNaoVistoriado = { motivo: null };
  assert.equal(desfazer.motivo, null, "motivo null desfaz a marca");
  for (const k of EXEMPLO_DA_VISTORIA.comodos) assert.equal(k.naoVistoriado, null, k.id);
});

test("f2-servidor.5: o documento regista o campo, a célula, a rota e a regra do envio", () => {
  const doc = readFileSync(new URL("../../../docs/vistoria-guiada/f2-contrato-servidor.md", import.meta.url), "utf8");
  for (const t of ["`f2-servidor.5`", "## 11.", "`naoVistoriado`", "nao-vistoriado", "Não verificado", "Nota de versão (.5)"]) assert.ok(doc.includes(t), t);
});

test("os textos dos papéis não presumem o género: «Morador ·», como «Foto de Paulo» (§61, C)", () => {
  assert.match(EXEMPLO_DA_VISTORIA.moradora.papel, /^Morador · /);
});

// ── f2-servidor.6: a resposta da conferência por cômodo marcado (§63 do coordenador, 18/12/2026) ──

test("f2-servidor.6: a resposta do cômodo marcado é só da conferência, só na fase conferência (uma célula nova)", () => {
  assert.ok((ACOES as readonly string[]).includes("respostaDoComodo"));
  for (const f of FASES) {
    for (const p of ["captura", "conferencia"] as Papel[]) {
      assert.equal(permite("respostaDoComodo", f, p), f === "conferencia" && p === "conferencia", `${f}/${p}`);
    }
  }
  assert.deepEqual(ROTAS.respostaDoComodo, { metodo: "PUT", caminho: `${BASE}/vistorias/{vistoriaId}/comodos/{comodoId}/resposta`, idempotencia: true });
  assert.equal(caminhoDaRota("respostaDoComodo", { vistoriaId: "v1", comodoId: "quarto" }), "/api/vistoria-guiada/vistorias/v1/comodos/quarto/resposta");
});

test("f2-servidor.6: a regra — uma resposta por cômodo marcado; contestar exige motivo filtrado e abre divergência pendente do cômodo", () => {
  assert.deepEqual(REGRA_DA_RESPOSTA_DO_COMODO, {
    campo: "conferenciaDosComodos",
    opcional: true,
    umaPorComodoMarcado: true,
    so: { papel: "conferencia", fase: "conferencia" },
    respostas: ["aceito", "contestado"],
    aceitoDeixaItens: "Não verificado",
    motivo: { soEmContestado: true, min: 1, max: 280, filtros: "mensagens", contatoMascarado: true, cpfERgRecusados: true },
    contestadoAbre: { divergencia: "do cômodo", tipo: "pendente", fotosPeloPedidoDaEquipe: true },
    itensSoSaemPelaDecisaoDaDivergencia: true,
    itensDoComodoMarcadoNaConferenciaItemAItem: false,
    enviarConferenciaExigeRespostaDeCadaComodoMarcado: true,
    guardadaNoComodo: true,
  });
  const pedido: PedidoDeRespostaDoComodo = { resposta: "contestado", motivo: "O quarto não estava trancado", tocadoEm: "2026-12-12T14:03:00.000Z" };
  assert.equal(pedido.resposta, "contestado");
  const lida: ConferenciaDoComodoNaResposta = { estado: "contestado", motivo: "O quarto não estava trancado", contestadoEm: "2026-12-12T14:03:00.000Z" };
  const antiga: RespostaDaVistoria = { ...EXEMPLO_DA_VISTORIA };
  delete antiga.conferenciaDosComodos;
  assert.equal(antiga.conferenciaDosComodos, undefined, "resposta antiga, sem o campo: válida");
  const nova: RespostaDaVistoria = { ...EXEMPLO_DA_VISTORIA, conferenciaDosComodos: { quarto: lida } };
  assert.equal(nova.conferenciaDosComodos?.quarto.estado, "contestado");
  assert.deepEqual(EXEMPLO_DA_VISTORIA.conferenciaDosComodos, {});
  // A divergência do cômodo é do cômodo: itemId null e comodoId; nunca disfarçada de item.
  const d: DivergenciaNaResposta = { id: "d1", itemId: null, comodoId: "quarto", etapa: "contestacao", tipo: "pendente", pedido: null, paraMim: false, estadoFinal: null };
  assert.equal(d.itemId, null);
  const falta: FaltaParaEnviar = { tipo: "comodo", comodoId: "quarto" };
  assert.equal(falta.tipo, "comodo");
});

test("f2-servidor.6: o documento regista a resposta por cômodo, a rota, a divergência do cômodo e o envio da conferência", () => {
  const doc = readFileSync(new URL("../../../docs/vistoria-guiada/f2-contrato-servidor.md", import.meta.url), "utf8");
  for (const t of ["`f2-servidor.6`", "## 12.", "`conferenciaDosComodos`", "comodos/{comodoId}/resposta", "pendente", "Nota de versão (.6)", "`tipo: \"comodo\"`"]) assert.ok(doc.includes(t), t);
});

// ── f2-servidor.7: o papel de cada parte (§70 do coordenador) ──

test("f2-servidor.7: pessoas.*.papel é opcional, «morador» ou «proprietario», lido das contas; sem o campo, o app deduz pelo momento (modelo A), e só então", () => {
  assert.deepEqual(REGRA_DO_PAPEL_DAS_PESSOAS, {
    campos: ["pessoas.captura.papel", "pessoas.conferencia.papel"],
    opcional: true,
    opcoes: ["morador", "proprietario"],
    fonte: "as contas desta vistoria comparadas com o contrato (morador = conta do morador; proprietario = conta do dono)",
    oServidorNaoDeduzPeloMomento: true,
    semOCampo: "o app deduz pelo momento, pelo modelo A, e só nesse caso",
    modeloA: { entrada: { captura: "morador", conferencia: "proprietario" }, saida: { captura: "proprietario", conferencia: "morador" } },
    textoQuandoONomeENulo: { morador: "o morador", proprietario: "o proprietário" },
  });
  // Com o campo, vale o campo (uma só fonte), mesmo que o momento diga outra coisa.
  assert.equal(papelDaParte("entrada", "captura", "proprietario"), "proprietario");
  assert.equal(papelDaParte("saida", "conferencia", "proprietario"), "proprietario");
  // Sem o campo (resposta da .6): o modelo A, pelo momento.
  assert.equal(papelDaParte("entrada", "captura", undefined), "morador");
  assert.equal(papelDaParte("entrada", "conferencia", undefined), "proprietario");
  assert.equal(papelDaParte("saida", "captura", undefined), "proprietario");
  assert.equal(papelDaParte("saida", "conferencia", undefined), "morador");
  // A resposta da .6, sem papel, continua válida.
  const antiga: RespostaDaVistoria = { ...EXEMPLO_DA_VISTORIA, pessoas: { captura: { nome: null }, conferencia: { nome: "Paulo Mendes" } } };
  assert.equal(antiga.pessoas?.captura.papel, undefined);
});

test("f2-servidor.7: o documento regista o papel de cada parte", () => {
  const doc = readFileSync("docs/vistoria-guiada/f2-contrato-servidor.md", "utf8");
  for (const t of ["`f2-servidor.7`", "## 14.", "`pessoas.captura.papel`", "`pessoas.conferencia.papel`", "«o morador»", "«o proprietário»", "O servidor não deduz o papel pelo momento", "Nota de versão (.7)"]) assert.ok(doc.includes(t), t);
});
