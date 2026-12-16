/*
  E1501 (classe C do Início, decisão do coordenador de 15/12, 18:14) — os passos do perfil vivem no Perfil; o Início tem um
  só cartão de próximo passo (a decisão mais urgente). Quando o passo mais urgente de uma pessoa É um passo do perfil — um
  passo que trava uma porta real —, é esse que o cartão mostra, com o link para o passo no Perfil. Sem duplicar a peça dos
  passos e lendo a MESMA fonte da porta: hoje a porta que um passo do perfil trava é a do pedido de moradia (chegaAosDonos:
  e-mail confirmado; com SMS_ATIVO, também o telefone).
  Roda: node --test --experimental-strip-types src/lib/painel/e1501-passo-do-perfil-no-inicio.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { decisaoMaisUrgente, decisoesDoMorador, type DadosDecisoes, type PortaDoPedidoParaDecisao } from "./decisoes.ts";
import { passoQueTravaOPedido, passosDoPerfil, ROTULO_ACAO } from "../perfil/passos-do-perfil.ts";
import { ROTA_CONFIRMAR_CONTATO, tituloFaltaConfirmar } from "../pedidos/confirmacao.ts";
import { HREF_DADOS_DA_CONTA } from "../verificacoes/minhas-verificacoes.ts";

const RAIZ = join(import.meta.dirname, "../../..");
const ler = (p: string) => fonteSemComentarios(readFileSync(join(RAIZ, p), "utf8"));
const AGORA = new Date("2026-12-16T12:00:00Z");
const OK = "2026-12-01T10:00:00Z";
const porta = (extra: Partial<PortaDoPedidoParaDecisao> = {}): PortaDoPedidoParaDecisao => ({
  pedidoId: "p1",
  criadoEm: "2026-12-10T10:00:00Z",
  situacao: { emailConfirmadoEm: OK, telefoneConfirmadoEm: null, telefoneVerificadoEm: null },
  sms: { ligada: false, ligadaEm: null },
  ...extra,
});
const doPerfil = (d: DadosDecisoes) => decisoesDoMorador(d, AGORA).filter((x) => x.tipo === "perfil");

test("NP-1: o passo que trava o pedido sai da peça dos passos (mesmo rótulo, mesmo link do Perfil)", () => {
  assert.equal(passoQueTravaOPedido([]), null);
  assert.deepEqual(passoQueTravaOPedido(["e-mail"]), { rotulo: ROTULO_ACAO.confirmarEmail, href: HREF_DADOS_DA_CONTA });
  assert.deepEqual(passoQueTravaOPedido(["telefone"]), { rotulo: ROTULO_ACAO.verificarTelefone, href: ROTA_CONFIRMAR_CONTATO });
  assert.deepEqual(passoQueTravaOPedido(["e-mail", "telefone"]), passoQueTravaOPedido(["e-mail"]), "o e-mail vem antes");
  // As mesmas ações que a peça dos passos mostra para os mesmos fatos.
  const base = { temTelefone: true, temFoto: true, temApresentacao: true, identidade: "fora" as const };
  const semEmail = passosDoPerfil("morador", { ...base, emailConfirmado: false, telefoneVerificado: false, smsLigada: false });
  assert.deepEqual(passoQueTravaOPedido(["e-mail"]), semEmail.passos.find((p) => p.id === "email_telefone")!.acao);
  const semTel = passosDoPerfil("morador", { ...base, emailConfirmado: true, telefoneVerificado: false, smsLigada: true });
  assert.deepEqual(passoQueTravaOPedido(["telefone"]), semTel.passos.find((p) => p.id === "telefone_verificado")!.acao);
});

test("NP-2: o pedido parado na porta vira a decisão do perfil, com o texto da porta e o link do passo", () => {
  const semEmail = doPerfil({ portaDoPedido: porta({ situacao: { emailConfirmadoEm: null, telefoneConfirmadoEm: null, telefoneVerificadoEm: null } }) });
  assert.equal(semEmail.length, 1);
  assert.equal(semEmail[0].texto, tituloFaltaConfirmar(["e-mail"]));
  assert.equal(semEmail[0].href, HREF_DADOS_DA_CONTA);
  assert.equal(semEmail[0].prazo, null);
  // SMS ligado depois do pedido? Não: pedido criado DEPOIS de ligar — sai já do ar, sem prazo.
  const semTel = doPerfil({ portaDoPedido: porta({ sms: { ligada: true, ligadaEm: "2026-12-05T00:00:00Z" } }) });
  assert.equal(semTel.length, 1);
  assert.equal(semTel[0].texto, tituloFaltaConfirmar(["telefone"]));
  assert.equal(semTel[0].href, ROTA_CONFIRMAR_CONTATO);
  assert.equal(semTel[0].prazo, null);
});

test("NP-3: na graça dos 7 dias o pedido ainda chega, e a decisão leva o prazo da porta", () => {
  const [d] = doPerfil({ portaDoPedido: porta({ criadoEm: "2026-12-10T10:00:00Z", sms: { ligada: true, ligadaEm: "2026-12-12T00:00:00Z" } }) });
  assert.ok(d, "o telefone em falta trava o pedido daqui a dias");
  assert.equal(d.prazo, "2026-12-19T00:00:00.000Z", "ligada + 7 dias, a mesma conta de chegaAosDonos");
  assert.match(d.prazoTexto ?? "", /^Até /);
  assert.equal(d.atrasada, false);
});

test("NP-4: porta aberta, sem pedido ou graça vencida sem pedido no ar — nada inventado", () => {
  assert.deepEqual(doPerfil({ portaDoPedido: porta() }), [], "e-mail confirmado e SMS desligado: o pedido chega");
  assert.deepEqual(doPerfil({ portaDoPedido: porta({ situacao: { emailConfirmadoEm: OK, telefoneConfirmadoEm: OK, telefoneVerificadoEm: OK }, sms: { ligada: true, ligadaEm: OK } }) }), []);
  assert.deepEqual(doPerfil({ portaDoPedido: null }), []);
  assert.deepEqual(doPerfil({}), []);
});

test("NP-5: o passo que trava vem antes das ofertas sem prazo (é o próximo passo mais urgente)", () => {
  const ds = decisoesDoMorador(
    {
      ofertasPedido: [{ id: "o1", imovel: "Studio", status: "enviada" }],
      portaDoPedido: porta({ situacao: { emailConfirmadoEm: null, telefoneConfirmadoEm: null, telefoneVerificadoEm: null } }),
    },
    AGORA,
  );
  assert.equal(decisaoMaisUrgente(ds)?.tipo, "perfil");
});

test("NP-6: uma fonte só — a regra da porta, o passo da peça e nenhum segundo cartão no Início", () => {
  const dec = ler("src/lib/painel/decisoes.ts");
  const morador = dec.slice(dec.indexOf("export function decisoesDoMorador"), dec.indexOf("export function ordenarDecisoes"));
  assert.match(morador, /faltaConfirmar\(/);
  assert.match(morador, /chegaAosDonos\(/);
  assert.match(morador, /passoQueTravaOPedido\(/);
  assert.match(morador, /tituloFaltaConfirmar\(/);
  const srv = ler("src/lib/data/painel-decisoes.ts");
  assert.match(srv, /situacaoDoInquilino\(/, "o contato pela fonte da porta");
  assert.match(srv, /lerChaveSms\(/, "a chave SMS pela fonte única");
  assert.match(srv, /portaDoPedido: porta\.porta,/, "a porta lida chega aos dados das decisões");
  assert.match(srv, /from\("pedidos_moradia"\)[\s\S]{0,200}\.eq\("status", "ativo"\)/);
  assert.match(ler("src/app/(dashboard)/dashboard/inicio-dados.tsx"), /portaDoPedido: dados\.portaDoPedido/);
  const inicio = ler("src/app/(dashboard)/dashboard/visao-geral-client.tsx");
  assert.doesNotMatch(inicio, /DegrausPerfil|meusPassosDoPerfil|passosDoPerfil/, "os passos vivem no Perfil, não no Início");
});
