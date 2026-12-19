#!/usr/bin/env node
/*
  A estadia curta da prova da saída (ordem do coordenador, 17/12; Daniel: o mais rápido possível). Semeia, SÓ no banco de
  TESTE, uma estadia do proprietario2 com a inquilino1 que acaba hoje: 31 dias (o mínimo da casa é 30), a última noite
  é hoje e a saída é amanhã de manhã (saída = fim + 1, como no produto). Por que não a última noite ontem: às 06:00 o
  avancar_ciclo_blocos (0306) passa a encerrado_sem_renovacao todo contrato com fim < hoje, e daí o fecho
  (concluir_contrato_se_pronto, 0389) nunca chega — só um contrato ativo entra em encerrado_em_acerto.

  O que escreve é só o NASCIMENTO da estadia, que as portas do produto não deixam nascer no passado (a proposta e o
  contrato recusam datas passadas; a assinatura fecha na hora da entrada; a vistoria de entrada fecha 48 h depois):
    - um imóvel novo do proprietario2, ATIVO (como numa estadia real: pausado, o morador não lê a vistoria), com a
      marca no título e na descrição;
    - o contrato ativo, sem lead (a semente não inventa candidatura), com as duas datas de assinatura antes do início;
    - o bloco único, com o valor e a caução pela regra da casa (blocosEmDias: 50% do valor, até 3 aluguéis);
    - as instruções de entrada (contratos_checkin), com a marca;
    - o 1º aluguel e a caução recebidos e confirmados (pagamentos_bloco; os dois no bloco, como o produto grava desde a
      0367), com a marca;
    - a vistoria de entrada aberta no regime item a item, com 3 itens do morador, cada um com foto e a marca.
  O que NUNCA escreve (nascem das portas do produto no exercício): a vistoria de saída, o pedido de encerramento, o ENC,
  encerrado_em_acerto, concluido_em, chaves_entregues_em, o pedido de limpeza, o parecer/acerto e a devolução da caução.

  Cercas: só o banco de TESTE_SUPABASE_URL (a trava da semente: nunca o de produção); só as contas de teste (is_teste,
  ou registadas em excecoes-de-dominio.json) proprietario2 (owner) e inquilino1 (morador); idempotente (com o imóvel marcado, nada escreve). Desfazer:
  scripts/teste/limpar-estadia-curta.mjs (apaga só o que tem a marca).

  PERFIS (item 23 da lista-master, 19/12): o mesmo nascimento serve outra estadia, com a marca própria e outra
  distância até à saída. "curta" (o padrão) é a de 17/12: a saída amanhã. "item23" é a estadia de teste nova que fecha a
  prova do check-out (o gatilho da limpeza do §35, a tela 6 do §39(3), as avaliações do §36/§37, as mensagens e os
  e-mails lidos por dentro): a saída em hoje+6, para que a rotina das automações do dia seguinte (13:19 UTC no
  ambiente de teste) ache a saída a exatamente DIAS_ANTES_LIMPEZA (5) dias. O tempo encurta-se pelas datas, nunca pelas
  regras: nenhuma constante do produto muda.

  Uso (o workflow semear-teste.yml, com semente_estadia_curta = true e perfil_estadia = curta | item23):
    TESTE_SUPABASE_URL=… TESTE_SUPABASE_SERVICE_ROLE_KEY=… TESTE_SENHA=… PRODUCAO_SUPABASE_HOST=… \
    node scripts/teste/semente-estadia-curta.mjs
*/
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PROPRIETARIO2, travaDaSemente } from "./elenco.mjs";
import { pngDeTeste } from "./imagem-teste.mjs";
import { blocosEmDias, taxaSobreDias } from "../../src/lib/estadia-em-dias.ts";

export const MARCA = "[semente] estadia curta 17/12";
/** Os perfis da estadia semeada: a marca (o título do imóvel e tudo o que se marca) e a saída em N dias (1 = amanhã). */
export const PERFIS = {
  curta: { nome: "curta", marca: MARCA, saidaEmDias: 1, motivo: "prova da saída (ordem do coordenador, 17/12)" },
  item23: { nome: "item23", marca: "[semente] estadia item 23", saidaEmDias: 6, motivo: "estadia de teste nova do item 23 (§35, §36, §39(3))" },
};
/** A escolha do workflow (SEMENTE_PERFIL): vazio é a curta; nome desconhecido recusa. */
export function perfilDaSemente(nome) {
  if (!nome) return PERFIS.curta;
  const p = PERFIS[nome];
  if (!p || !Object.hasOwn(PERFIS, nome)) throw new Error(`perfil da semente desconhecido: ${nome} (curta | item23)`);
  return p;
}
export const DONO = PROPRIETARIO2;
export const MORADOR = "inquilino1@vivanomads.com.br";
/** As contas de teste registadas fora do domínio de testes (scripts/teste/excecoes-de-dominio.json): a inquilino1 é
 *  "conta de teste provada do elenco" (ORDEM-DUET-2273), mas no banco de teste não tem is_teste (corrida 50051309345). */
export const CONTAS_REGISTADAS = JSON.parse(readFileSync(new URL("./excecoes-de-dominio.json", import.meta.url), "utf8")).map((c) => c.email);
const deTeste = (c) => c.is_teste === true || CONTAS_REGISTADAS.includes(c.email);
const DIAS = 31;
const ALUGUEL = 3200;
const TAXA = 0.08; // Essencial (config/planos), como o contrato do laboratório (personas.criarContrato)

const DIA = 86_400_000;
/** O dia de Brasília (UTC−3) de um instante, em YYYY-MM-DD. */
const diaBrasilia = (d) => new Date(d.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);
const somarDias = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * DIA).toISOString().slice(0, 10);

/** PURO. As datas: a saída em perfil.saidaEmDias (Brasília; a curta: amanhã), a última noite na véspera, 31 noites. */
export function datasDaEstadia(agora, perfil = PERFIS.curta) {
  const fim = somarDias(diaBrasilia(agora), perfil.saidaEmDias - 1);
  const inicio = somarDias(fim, -(DIAS - 1));
  return { inicio, fim, saida: somarDias(fim, 1), dias: DIAS };
}

/** As recusas (vazio = pode correr): a trava da semente (banco de testes, nunca produção, a senha) e a chave de serviço. */
export function travaDaSementeCurta(env) {
  const erros = travaDaSemente(env);
  if (!env.TESTE_SUPABASE_SERVICE_ROLE_KEY) erros.push("falta TESTE_SUPABASE_SERVICE_ROLE_KEY");
  return erros;
}

/** PURO. Criar, nada (já semeada) ou erro (com o motivo). */
export function planoDaSemente({ dono, morador, marcados }) {
  if (!dono) return { acao: "erro", motivo: `a conta ${DONO} (proprietario2) não existe no banco de teste` };
  if (!morador) return { acao: "erro", motivo: `a conta ${MORADOR} (inquilino1) não existe no banco de teste` };
  for (const c of [dono, morador])
    if (!deTeste(c)) return { acao: "erro", motivo: `a conta ${c.email} não é de teste (is_teste = ${c.is_teste}, fora de excecoes-de-dominio.json)` };
  if (dono.role !== "owner") return { acao: "erro", motivo: "o proprietario2 não é de proprietário" };
  if (morador.role === "owner" || morador.role === "admin") return { acao: "erro", motivo: "a inquilino1 não é de morador" };
  if ((marcados ?? []).length > 1) return { acao: "erro", motivo: "mais de um imóvel com a marca: limpe antes de semear" };
  if ((marcados ?? []).length === 1) return { acao: "nada", imovelId: marcados[0].id };
  return { acao: "criar" };
}

/** PURO. As linhas do nascimento da estadia (os ids que dependem da escrita anterior entram no porto). */
export function linhasDaEstadia({ donoId, moradorId, hoje, perfil = PERFIS.curta }) {
  const MARCA = perfil.marca;
  const d = datasDaEstadia(hoje, perfil);
  const [bloco] = blocosEmDias(d.dias, ALUGUEL);
  const assinadoEm = `${somarDias(d.inicio, -2)}T13:00:00.000Z`;
  return {
    imovel: {
      owner_id: donoId,
      title: MARCA,
      description: `${MARCA}: imóvel de teste da ${perfil.motivo}, só no ambiente de teste.`,
      property_type: "Studio",
      address: "Centro",
      city: "Uberlândia",
      state: "MG",
      bedrooms: 1,
      bathrooms: 1,
      area_m2: 40,
      max_guests: 2,
      min_period_days: 30,
      max_period_days: 180,
      monthly_price: ALUGUEL,
      // Ativo, como o imóvel de uma estadia real: o morador só lê o imóvel ativo (0001, "imóveis ativos são públicos"),
      // e a vistoria dele passa pelo imóvel (0110). Pausado, a inquilino1 não via nenhuma vistoria (corrida 50068997216).
      status: "active",
    },
    contrato: {
      tenant_id: moradorId,
      owner_plan: "essential",
      faixa: "temporada",
      prazo_total_dias: d.dias,
      aluguel_mensal: ALUGUEL,
      tamanho_bloco_meses: bloco.meses,
      comissao_percent: TAXA,
      comissao_valor: taxaSobreDias(ALUGUEL, d.dias, TAXA),
      qtd_ocupantes: 1,
      status: "ativo",
      garantia: "caucao",
      assinado_inquilino_em: assinadoEm,
      assinado_proprietario_em: assinadoEm,
    },
    bloco: { numero_bloco: 1, inicio: d.inicio, fim: d.fim, meses: bloco.meses, valor: bloco.valor, caucao: bloco.caucao, status: "ativo" },
    checkin: { horario: "15:00", instrucoes: `${MARCA}: chaves na portaria; Wi-Fi no cartão da sala.`, plantao: "34999990000" },
    // O 1º aluguel (o do bloco), pago e confirmado no início: uma estadia de pé está paga (sem ele, a tela diz
    // "Aguardando 1º pagamento"). A 0367 (E1225): o aluguel e a caução nova ficam no bloco; sem bloco, só as cauções antigas.
    pagamentoAluguel: {
      tipo: "aluguel",
      valor: bloco.valor,
      forma: "pix",
      data_pagamento: d.inicio,
      marcado_por: donoId,
      confirmado_pelo_inquilino: true,
      confirmado_em: `${d.inicio}T18:00:00.000Z`,
      observacao: MARCA,
    },
    pagamentoCaucao: {
      tipo: "caucao",
      valor: bloco.caucao,
      forma: "pix",
      data_pagamento: d.inicio,
      marcado_por: donoId,
      confirmado_pelo_inquilino: true,
      confirmado_em: `${d.inicio}T18:00:00.000Z`,
      observacao: MARCA,
    },
    conferenciaEntrada: { tipo: "entrada", aberta_por: moradorId, regime: "item_a_item" },
    itensEntrada: [
      { parte: "inquilino", comodo: "Sala", descricao: `${MARCA}: sofá de 3 lugares sem manchas`, estado: "ok" },
      { parte: "inquilino", comodo: "Cozinha", descricao: `${MARCA}: fogão com as 4 bocas a acender`, estado: "ok" },
      { parte: "inquilino", comodo: "Quarto", descricao: `${MARCA}: parede com risco pequeno junto à porta`, estado: "desgaste_normal" },
    ],
  };
}

/** Semeia pelo porto. Devolve { resultado: "criada" | "ja-existe", … }; lança com o motivo em qualquer recusa. */
export async function garantirEstadiaCurta(porto, hoje = new Date(), perfil = PERFIS.curta) {
  const [dono, morador, marcados] = await Promise.all([porto.acharConta(DONO), porto.acharConta(MORADOR), porto.imoveisMarcados()]);
  const plano = planoDaSemente({ dono, morador, marcados });
  if (plano.acao === "erro") throw new Error(plano.motivo);
  if (plano.acao === "nada") return { resultado: "ja-existe", imovelId: plano.imovelId };
  const { imovelId, contratoId } = await porto.criarEstadia(linhasDaEstadia({ donoId: dono.id, moradorId: morador.id, hoje, perfil }));
  return { resultado: "criada", imovelId, contratoId };
}

export function portoSupabase(admin, perfil = PERFIS.curta) {
  const falha = (o, e) => {
    if (e) throw new Error(`${o}: ${e.message}`);
  };
  return {
    async acharConta(email) {
      const { data, error } = await admin.from("profiles").select("id, email, role, is_teste").eq("email", email).maybeSingle();
      falha(`achar ${email}`, error);
      return data;
    },
    async imoveisMarcados() {
      const { data, error } = await admin.from("properties").select("id, owner_id, title").eq("title", perfil.marca);
      falha("achar o imóvel marcado", error);
      return data ?? [];
    },
    async criarEstadia(l) {
      const { data: im, error: e1 } = await admin.from("properties").insert(l.imovel).select("id").single();
      falha("imóvel", e1);
      const { data: ct, error: e2 } = await admin.from("contratos").insert({ ...l.contrato, property_id: im.id }).select("id").single();
      falha("contrato", e2);
      const { data: bl, error: e3 } = await admin.from("contrato_blocos").insert({ ...l.bloco, contrato_id: ct.id }).select("id").single();
      falha("bloco", e3);
      falha("instruções", (await admin.from("contratos_checkin").insert({ ...l.checkin, contrato_id: ct.id, atualizado_em: new Date().toISOString() })).error);
      falha("1º aluguel", (await admin.from("pagamentos_bloco").insert({ ...l.pagamentoAluguel, contrato_id: ct.id, bloco_id: bl.id })).error);
      falha("caução", (await admin.from("pagamentos_bloco").insert({ ...l.pagamentoCaucao, contrato_id: ct.id, bloco_id: bl.id })).error);
      const { data: cf, error: e4 } = await admin.from("conferencias").insert({ ...l.conferenciaEntrada, contrato_id: ct.id }).select("id").single();
      falha("vistoria de entrada", e4);
      let k = 0;
      for (const item of l.itensEntrada) {
        const foto = `${ct.id}/semente-entrada-${++k}.png`;
        falha("foto do item", (await admin.storage.from("conferencia").upload(foto, pngDeTeste(640, 480, k), { contentType: "image/png", upsert: true })).error);
        falha("item da entrada", (await admin.from("conferencia_itens").insert({ ...item, conferencia_id: cf.id, foto_path: foto })).error);
      }
      return { imovelId: im.id, contratoId: ct.id };
    },
  };
}

const vnct = (id) => `VN-CT-${String(id).slice(0, 8).toUpperCase()}`;

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const env = process.env;
  const erros = travaDaSementeCurta(env);
  for (const e of erros) console.error(`::error::estadia curta: ${e}`);
  if (erros.length) process.exit(1);
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(env.TESTE_SUPABASE_URL, env.TESTE_SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const perfil = perfilDaSemente(env.SEMENTE_PERFIL);
    const r = await garantirEstadiaCurta(portoSupabase(admin, perfil), new Date(), perfil);
    const d = datasDaEstadia(new Date(), perfil);
    if (r.resultado === "criada") console.log(`✅ estadia semeada (${perfil.nome}, "${perfil.marca}"): contrato ${r.contratoId} (${vnct(r.contratoId)}), ${d.inicio} → última noite ${d.fim}, saída ${d.saida}`);
    else console.log(`✓ a estadia ${perfil.nome} já estava semeada (imóvel ${r.imovelId}): nada escrito`);
  } catch (e) {
    console.error(`::error::estadia curta: ${e instanceof Error ? e.message : e}`);
    process.exit(1);
  }
}
