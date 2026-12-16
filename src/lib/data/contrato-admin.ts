import { createAdminClient } from "@/lib/supabase/admin";
import { estadoDoDocumento, type EstadoDocumento } from "@/lib/fiscal/estado-documento";
import { getContratoParaEquipe } from "@/lib/data/contrato-assinar-actions";
import { COLUNAS_PROVAS, montarDadosProvas, nomeDoLaudo, textoOuNulo, totaisPagamentos, type DadosProvas, type PagamentoProva } from "@/lib/contrato-provas";
import { compararHashComResumo, hashResumo } from "@/lib/contrato-assinar";
import { estadoConferencia, estadoConferenciaLista, regimeDaConferencia, type EstadoConferencia, type EstadoConferenciaLista, type ParteConferencia, type RegimeConferencia, type RespostaConferencia, type TipoConferencia } from "@/lib/conferencia";
import type { ContestacaoDeItem, Contador, RespostaGravada } from "@/lib/estadia/conferencia-item-a-item";
import { blocoItemAItemEquipe } from "@/lib/central/vistoria-item-a-item-equipe";
import { mesesDoContrato } from "@/lib/admin/indicadores";
import { rotuloBaseTaxa } from "@/lib/taxa-servico-base";
import { assinaturasDoAdmin, type AssinaturaAdmin } from "@/lib/admin/assinaturas-admin";
import { horaDeEntrada } from "@/lib/data/janela-conferencia";
import { periodoDaEstadia, textoEntrada, textoSaida } from "@/lib/estadia/estadia";
import { taxaACancelarDoContrato } from "@/lib/contrato/taxa-a-cancelar";

/*
  Admin › contrato, só leitura (Prompt 35B, F5). A checagem de admin (ehAdmin, com AAL2) vem PRIMEIRO, dentro de
  getContratoParaEquipe; só depois o cliente de serviço lê o resto. Fotos e laudos por URL assinada de 10 min.
*/

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

const BUCKET_CONFERENCIA = "conferencia";
const URL_SEGUNDOS = 600;

export interface ConferenciaAdmin {
  tipo: TipoConferencia;
  estado: EstadoConferencia;
  itens: { id: string; parte: ParteConferencia; comodo: string; descricao: string; fotoUrl: string | null; criadoEm: string }[];
  respostas: { parte: ParteConferencia; decisao: "confirmou" | "contestou"; motivo: string | null; em: string }[];
  laudos: { nome: string; url: string | null; parte: ParteConferencia; em: string }[];
  /** Check-in, tela 5 (0421): opcao_b (as de antes) ou item_a_item. */
  regime: RegimeConferencia;
  /** Só no regime item a item: o contador e cada item contestado (a Central recebe o ITEM, não o registo inteiro). */
  itemAItem: { contador: Contador; contestacoes: (ContestacaoDeItem & { fotoUrl: string | null })[] } | null;
}

export interface ContratoAdminView {
  id: string;
  imovel: string;
  propertyId: string | null;
  selo: string;
  nomes: { proprietario: string | null; inquilino: string | null };
  criadoEm: string;
  resumo: string[];
  hashAtual: string;
  /** E197: registros com hash + as datas do contrato sem registro (hash null). */
  assinaturas: AssinaturaAdmin[];
  pagamentos: PagamentoProva[];
  /** E1460 fatia 6: o estado do documento de cada pagamento (a mesma ordem de pagamentos); só o estado, nunca o conteúdo. */
  estadosDocumento: (EstadoDocumento | null)[];
  totais: ReturnType<typeof totaisPagamentos>;
  taxa: string;
  prazoEntradaEm: string | null;
  /** E198: "Entrada: 01/10/2026" e "Saída: 31/10/2026" pelos blocos do contrato (a mesma fonte da página da estadia). */
  periodo: { entrada: string; saida: string };
  conferencias: ConferenciaAdmin[];
  /** A mesma montagem do pacote das partes (#901); a rota do admin acrescenta "Gerado pela equipe…". */
  provas: DadosProvas;
  /** E1289 (acréscimo T): a taxa pendente/vencida de um contrato cancelado sem as duas assinaturas (o botão "Cancelar a cobrança da taxa"); null = nada a cancelar. */
  taxaACancelar: "pendente" | "vencido" | null;
}

/**
 * Achado 41: a tela do contrato no admin e o PACOTE DE PROVAS (PDF registrado) saem daqui. Uma leitura que falha não pode
 * virar "Nenhuma das partes assinou" / "Nenhum pagamento marcado" — muito menos num documento oficial. Qualquer erro lança.
 */
function semFalhaDeLeitura(leituras: readonly { error: { message: string } | null }[]): void {
  const falha = leituras.find((r) => r.error);
  if (falha) throw new Error(`Falha ao ler as provas do contrato: ${falha.error!.message}`);
}

type AdminDb = NonNullable<ReturnType<typeof createAdminClient>>;
function lerFalhasAbertas(admin: AdminDb, ids: string[]) {
  return admin.from("documentos_falhas").select("pagamento_id").in("pagamento_id", ids).is("resolvido_em", null);
}

type LinhaRespostaItem = { conferencia_id: unknown; item_id: unknown; parte: unknown; decisao: unknown; motivo: unknown; foto_path: unknown; decidido_em: unknown };
type LinhaItem = { id: unknown; conferencia_id: unknown; parte: unknown; comodo: unknown; descricao: unknown };

/** Check-in, tela 5 (0421): o contador e os itens contestados de uma vistoria item a item; a foto pela URL assinada. */
async function itemAItemDaEquipe(
  conferenciaId: string,
  contratoId: string,
  tipo: TipoConferencia,
  itens: readonly LinhaItem[],
  respostas: readonly LinhaRespostaItem[],
  assinar: (path: unknown) => Promise<string | null>,
): Promise<ConferenciaAdmin["itemAItem"]> {
  const parteDe = (p: unknown): ParteConferencia => (p === "proprietario" ? "proprietario" : "inquilino");
  const b = blocoItemAItemEquipe({
    conferenciaId,
    contratoId,
    tipo,
    itens: itens.filter((i) => i.conferencia_id === conferenciaId).map((i) => ({ id: String(i.id), parte: parteDe(i.parte), comodo: String(i.comodo ?? ""), descricao: String(i.descricao ?? "") })),
    respostas: respostas
      .filter((r) => r.conferencia_id === conferenciaId)
      .map(
        (r): RespostaGravada => ({
          itemId: String(r.item_id),
          parte: parteDe(r.parte),
          decisao: r.decisao === "contesta" ? "contesta" : "confere",
          motivo: (r.motivo as string | null) ?? null,
          fotoPath: (r.foto_path as string | null) ?? null,
          decididoEm: String(r.decidido_em),
        }),
      ),
  });
  return { contador: b.contador, contestacoes: await Promise.all(b.contestacoes.map(async (x) => ({ ...x, fotoUrl: await assinar(x.fotoDaContestacao) }))) };
}

export async function carregarContratoAdmin(contratoId: string): Promise<ContratoAdminView | null> {
  const base = await getContratoParaEquipe(contratoId); // ehAdmin no servidor; null para quem não é admin
  if (!base) return null;
  const admin = createAdminClient();
  if (!admin) return null;

  const rodada1 = await Promise.all([
    admin.from("contratos").select("property_id, assinado_proprietario_em, assinado_inquilino_em, aluguel_mensal, prazo_total_dias, comissao_valor, comissao_percent, leads(accepted_at), contrato_blocos(inicio, fim)").eq("id", contratoId).maybeSingle(),
    admin.from("contrato_assinaturas").select(COLUNAS_PROVAS.assinaturas).eq("contrato_id", contratoId),
    admin.from("pagamentos_bloco").select(COLUNAS_PROVAS.pagamentos).eq("contrato_id", contratoId).order("data_pagamento"),
    admin.from("conferencias").select(`${COLUNAS_PROVAS.conferencias}, regime`).eq("contrato_id", contratoId),
    admin.from("contrato_aditivos").select(COLUNAS_PROVAS.aditivos).eq("contrato_id", contratoId),
    // E1074: os recibos e comprovantes do contrato, para o pacote nomear cada um.
    admin.from("documentos_fiscais").select(COLUNAS_PROVAS.documentos).eq("contrato_id", contratoId),
  ]);
  semFalhaDeLeitura(rodada1);
  const [{ data: extra }, { data: ass }, { data: pags }, { data: confs }, { data: aditivos }, { data: docs }] = rodada1;
  // E1460 fatia 6: as falhas abertas da fila "Documentos com falha", só o id do pagamento (o estado "erro").
  const pagamentoIds = ((pags ?? []) as { id?: unknown }[]).map((p) => String(p.id ?? ""));
  const ids = (confs ?? []).map((c) => c.id as string);
  const rodada2 = ids.length
    ? await Promise.all([
        admin.from("conferencia_itens").select(`id, criado_em, ${COLUNAS_PROVAS.itens}`).in("conferencia_id", ids).order("criado_em"),
        admin.from("conferencia_respostas").select(COLUNAS_PROVAS.respostas).in("conferencia_id", ids),
        admin.from("conferencia_laudos").select(COLUNAS_PROVAS.laudos).in("conferencia_id", ids),
        // Check-in, tela 5 (0421): as respostas por item (a Central recebe o item contestado).
        admin.from("conferencia_item_respostas").select("conferencia_id, item_id, parte, decisao, motivo, foto_path, decidido_em").in("conferencia_id", ids),
      ])
    : [{ data: [], error: null }, { data: [], error: null }, { data: [], error: null }, { data: [], error: null }];
  semFalhaDeLeitura(rodada2);
  const idsPg = pagamentoIds.filter(Boolean);
  const leituraFalhas = idsPg.length ? await lerFalhasAbertas(admin, idsPg) : { data: [], error: null };
  semFalhaDeLeitura([leituraFalhas]);
  const falhasAbertas = new Set(((leituraFalhas.data ?? []) as { pagamento_id: string | null }[]).map((f) => String(f.pagamento_id ?? "")));
  const [{ data: itens }, { data: respostas }, { data: laudos }, { data: respostasItem }] = rodada2;

  const v = base.visao;
  const provas = montarDadosProvas({
    contratoId,
    imovel: v.imovel,
    situacao: base.selo,
    registradoEm: base.criadoEm,
    resumo: v.resumo,
    prazoEntradaEm: v.prazoConferenciaEm,
    prazoSaidaEm: v.prazoConferenciaSaidaEm,
    assinaturas: ass ?? [],
    // E197: o pacote de provas lê as mesmas datas do contrato que a lista e a tela do admin.
    datasAssinatura: { proprietario: textoOuNulo(extra?.assinado_proprietario_em), inquilino: textoOuNulo(extra?.assinado_inquilino_em) },
    pagamentos: pags ?? [],
    documentos: docs ?? [],
    conferencias: confs ?? [],
    itens: itens ?? [],
    respostas: respostas ?? [],
    laudos: laudos ?? [],
    aditivos: aditivos ?? [],
  });

  const assinar = async (path: unknown) =>
    path ? ((await admin.storage.from(BUCKET_CONFERENCIA).createSignedUrl(String(path), URL_SEGUNDOS)).data?.signedUrl ?? null) : null;

  const conferencias: ConferenciaAdmin[] = await Promise.all(
    [...(confs ?? [])]
      .sort((a, b) => (a.tipo === b.tipo ? 0 : a.tipo === "entrada" ? -1 : 1))
      .map(async (c) => {
        const rs = (respostas ?? []).filter((r) => r.conferencia_id === c.id);
        const regime = regimeDaConferencia(c);
        const tipo = (c.tipo === "saida" ? "saida" : "entrada") as TipoConferencia;
        const itemAItem = regime === "item_a_item" ? await itemAItemDaEquipe(c.id as string, contratoId, tipo, itens ?? [], respostasItem ?? [], assinar) : null;
        return {
          regime,
          itemAItem,
          tipo,
          estado: estadoConferencia(rs as unknown as RespostaConferencia[]),
          itens: await Promise.all(
            (itens ?? [])
              .filter((i) => i.conferencia_id === c.id)
              .map(async (i) => ({
                id: String(i.id),
                parte: (i.parte === "proprietario" ? "proprietario" : "inquilino") as ParteConferencia,
                comodo: String(i.comodo ?? ""),
                descricao: String(i.descricao ?? ""),
                fotoUrl: await assinar(i.foto_path),
                criadoEm: String(i.criado_em),
              })),
          ),
          respostas: rs.map((r) => ({
            parte: (r.parte === "proprietario" ? "proprietario" : "inquilino") as ParteConferencia,
            decisao: (r.decisao === "contestou" ? "contestou" : "confirmou") as "confirmou" | "contestou",
            motivo: (r.motivo as string | null) ?? null,
            em: String(r.decidido_em),
          })),
          laudos: await Promise.all(
            (laudos ?? [])
              .filter((l) => l.conferencia_id === c.id)
              .map(async (l) => ({ nome: nomeDoLaudo(l.path), url: await assinar(l.path), parte: (l.parte === "proprietario" ? "proprietario" : "inquilino") as ParteConferencia, em: String(l.criado_em) })),
          ),
        };
      }),
  );

  const x = (extra ?? {}) as { property_id?: string; assinado_proprietario_em?: string | null; assinado_inquilino_em?: string | null; aluguel_mensal?: number | string | null; prazo_total_dias?: number | null; comissao_valor?: number | null; comissao_percent?: number | null; leads?: { accepted_at?: string | null } | null; contrato_blocos?: { inicio?: string | null; fim?: string | null }[] | null };
  // E1230: a equipe vê a hora de entrada das instruções do contrato (o leitor único); nunca a do anúncio.
  const periodo = periodoDaEstadia(x.contrato_blocos ?? [], await horaDeEntrada(admin, contratoId));
  const aluguelMensal = Number(x.aluguel_mensal ?? 0);
  const hashAtual = hashResumo(v.resumo);
  return {
    id: contratoId,
    imovel: v.imovel,
    propertyId: x.property_id ?? null,
    selo: base.selo,
    nomes: base.nomes,
    criadoEm: base.criadoEm,
    resumo: v.resumo,
    hashAtual,
    // E197: a lista lê as datas do contrato; o detalhe junta essas datas aos registros com hash.
    assinaturas: assinaturasDoAdmin(
      provas.assinaturas.map((a) => ({ ...a, comparacao: compararHashComResumo(v.resumo, a.hash, base.criadoEm) })),
      { proprietario: x.assinado_proprietario_em ?? null, inquilino: x.assinado_inquilino_em ?? null },
    ),
    pagamentos: provas.pagamentos,
    estadosDocumento: provas.pagamentos.map((p, i) => estadoDoDocumento(p, falhasAbertas.has(pagamentoIds[i]))),
    totais: totaisPagamentos(provas.pagamentos),
    taxa: rotuloBaseTaxa({
      valor: Number(x.comissao_valor ?? 0),
      percent: Number(x.comissao_percent ?? 0),
      aluguelMensal,
      meses: mesesDoContrato(x.prazo_total_dias ?? null),
      aceiteEm: x.leads?.accepted_at ?? null,
    }),
    prazoEntradaEm: v.prazoConferenciaEm,
    periodo: { entrada: textoEntrada(periodo), saida: textoSaida(periodo) },
    conferencias,
    provas,
    taxaACancelar: await taxaACancelarDoContrato(admin, contratoId),
  };
}

/**
 * Coluna "Conferência de entrada" da lista do admin: o estado de cada contrato (sem conferência = "Não aberta").
 * Lê em lotes de 200 ids (a URL do PostgREST tem limite). Só com o cliente de serviço já liberado por adminDaPagina.
 */
export async function estadosConferenciaEntrada(admin: Admin, contratoIds: string[]): Promise<Map<string, EstadoConferenciaLista>> {
  const out = new Map<string, EstadoConferenciaLista>(contratoIds.map((id) => [id, "nao_aberta"]));
  for (let i = 0; i < contratoIds.length; i += 200) {
    const lote = contratoIds.slice(i, i + 200);
    const { data, error } = await admin.from("conferencias").select("contrato_id, conferencia_respostas(parte, decisao, motivo)").eq("tipo", "entrada").in("contrato_id", lote);
    // Achado 101: a falha LANÇA (error.tsx) — senão todo contrato apareceria "Não aberta".
    if (error) throw new Error("Não foi possível ler as vistorias de entrada.");
    for (const c of (data ?? []) as unknown as { contrato_id: string; conferencia_respostas: RespostaConferencia[] | null }[]) {
      out.set(c.contrato_id, estadoConferenciaLista(true, c.conferencia_respostas ?? []));
    }
  }
  return out;
}
