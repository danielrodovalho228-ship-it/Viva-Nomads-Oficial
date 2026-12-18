/*
  E1425, fatia 2 — "Próximos 30 dias" no Painel do proprietário (o Início do dono). PURO.
   • Chegadas e Saídas: contratos em vigor ou a começar (status "ativo"), assinados pelas duas partes, pelos blocos
     FIRMES — o bloco de renovação à espera de aceite ("pendente_aceite") ou recusado ("nao_aceito") não conta. A saída
     é o dia seguinte à última noite (E1089). As duas abrem a estadia.
   • Visitas: só as confirmadas (status "confirmado", com horário confirmado), no dia e na hora de Brasília; abrem o
     detalhe da visita. As de avaliação confirmadas entram pela regra única (visitasNaAgendaDoDono).
   • Contratos a terminar sem renovação: o fim firme cai na janela; abrem a renovação na página do contrato. Renovação
     proposta e ainda sem os dois aceites não é renovação marcada (a linha diz que está à espera).
  Janela: hoje e os 29 dias seguintes (30 dias), no dia de Brasília.
  Roda: node --test src/lib/painel/e1425-proximos-30-dias.test.ts
*/
import { diaBrasilia, horaBrasilia } from "../agenda.ts";
import { saidaPeloFim } from "../texto-do-periodo.ts";
import { HREF_ESTADIA } from "../estadia/estadia.ts";
import { ROTULO_VISITA_NA_AGENDA, visitasNaAgendaDoDono } from "../vistoria/visitas-confirmadas.ts";

export const DIAS_DA_JANELA = 30;

export const GRUPOS_PROXIMOS = [
  { id: "chegadas", titulo: "Chegadas", vazio: "Nenhuma chegada nestes 30 dias." },
  { id: "saidas", titulo: "Saídas", vazio: "Nenhuma saída nestes 30 dias." },
  { id: "visitas", titulo: "Visitas marcadas", vazio: "Nenhuma visita confirmada nestes 30 dias." },
  { id: "a_terminar", titulo: "Contratos a terminar sem renovação", vazio: "Nenhum contrato a terminar sem renovação nestes 30 dias." },
] as const;
export type GrupoProximos = (typeof GRUPOS_PROXIMOS)[number]["id"];

export const SEM_RENOVACAO = "Sem renovação marcada";
export const RENOVACAO_A_ESPERA = "Renovação proposta, aguardando o aceite das duas partes";
const ROTULO_MODALIDADE = { video: "Visita por vídeo", presencial: "Visita presencial" } as const;

export interface BlocoProximos {
  inicio: string | null;
  fim: string | null;
  status: string | null;
}
export interface ContratoProximos {
  id: string;
  propertyId: string;
  status: string;
  assinadoPelasDuas: boolean;
  blocos: BlocoProximos[];
}
export interface VisitaProximos {
  id: string;
  propertyId: string;
  modalidade: string | null;
  status: string;
  horarioConfirmado: string | null;
}
export interface AvaliacaoProximos {
  id: string;
  property_id: string;
  status: string;
  agendado_para: string | null;
}
export interface EntradaProximos {
  imoveis: { id: string; titulo: string }[];
  contratos: ContratoProximos[];
  visitas: VisitaProximos[];
  avaliacoes: AvaliacaoProximos[];
}

export interface LinhaProximos {
  id: string;
  grupo: GrupoProximos;
  /** AAAA-MM-DD, no dia de Brasília. */
  dia: string;
  /** "14:30" em Brasília, só nas visitas. */
  hora: string | null;
  imovel: string;
  rotulo: string;
  detalhe: string | null;
  href: string;
}

export type ProximosDoDono =
  | { estado: "sem_leitura" }
  | { estado: "pronto"; janela: { de: string; ate: string }; grupos: Record<GrupoProximos, LinhaProximos[]> };

const BLOCOS_NAO_FIRMES = new Set(["pendente_aceite", "nao_aceito"]);
const DATA = /^\d{4}-\d{2}-\d{2}$/;

function somarDias(dia: string, n: number): string {
  const [a, m, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Hoje e os 29 dias seguintes; `ate` é o último dia da janela (inclusivo). */
export function janelaDe(hoje: string): { de: string; ate: string } {
  return { de: hoje, ate: somarDias(hoje, DIAS_DA_JANELA - 1) };
}

export const HREF_RENOVACAO_DO_CONTRATO = (contratoId: string): string => `/dashboard/contratos/${contratoId}#renovar`;
const HREF_VISITA = (visitaId: string): string => `/dashboard/visitas/${visitaId}`;

export function proximos30Dias(e: EntradaProximos, hoje: string): ProximosDoDono {
  const janela = janelaDe(hoje);
  const dentro = (dia: string | null | undefined): dia is string => !!dia && DATA.test(dia) && dia >= janela.de && dia <= janela.ate;
  const titulos = new Map(e.imoveis.map((i) => [i.id, i.titulo?.trim() || "Imóvel"]));
  const grupos: Record<GrupoProximos, LinhaProximos[]> = { chegadas: [], saidas: [], visitas: [], a_terminar: [] };

  for (const c of e.contratos) {
    if (c.status !== "ativo" || !c.assinadoPelasDuas || !titulos.has(c.propertyId)) continue;
    const firmes = c.blocos.filter((b) => b.inicio && b.fim && !BLOCOS_NAO_FIRMES.has(String(b.status ?? "")));
    const imovel = titulos.get(c.propertyId) as string;
    const chegada = firmes.map((b) => b.inicio as string).sort()[0];
    const saida = saidaPeloFim(firmes.map((b) => b.fim as string).sort().at(-1));
    const base = { hora: null, imovel, detalhe: null };
    if (dentro(chegada)) grupos.chegadas.push({ ...base, id: `chegada-${c.id}`, grupo: "chegadas", dia: chegada, rotulo: "Chegada", href: HREF_ESTADIA(c.id) });
    if (dentro(saida)) {
      grupos.saidas.push({ ...base, id: `saida-${c.id}`, grupo: "saidas", dia: saida, rotulo: "Saída", href: HREF_ESTADIA(c.id) });
      const renovacaoAEspera = c.blocos.some((b) => b.status === "pendente_aceite" && !!b.inicio && b.inicio >= saida);
      grupos.a_terminar.push({
        ...base,
        id: `a-terminar-${c.id}`,
        grupo: "a_terminar",
        dia: saida,
        rotulo: "Contrato termina",
        detalhe: renovacaoAEspera ? RENOVACAO_A_ESPERA : SEM_RENOVACAO,
        href: HREF_RENOVACAO_DO_CONTRATO(c.id),
      });
    }
  }

  for (const v of e.visitas) {
    if (v.status !== "confirmado" || !v.horarioConfirmado || !titulos.has(v.propertyId)) continue;
    const dia = diaBrasilia(v.horarioConfirmado);
    if (!dentro(dia)) continue;
    grupos.visitas.push({
      id: `visita-${v.id}`,
      grupo: "visitas",
      dia,
      hora: horaBrasilia(v.horarioConfirmado),
      imovel: titulos.get(v.propertyId) as string,
      rotulo: v.modalidade === "presencial" ? ROTULO_MODALIDADE.presencial : ROTULO_MODALIDADE.video,
      detalhe: null,
      href: HREF_VISITA(v.id),
    });
  }

  for (const a of visitasNaAgendaDoDono(e.avaliacoes, titulos)) {
    const dia = diaBrasilia(a.quando);
    if (!dentro(dia)) continue;
    grupos.visitas.push({ id: a.id, grupo: "visitas", dia, hora: horaBrasilia(a.quando), imovel: a.imovel, rotulo: ROTULO_VISITA_NA_AGENDA, detalhe: null, href: a.href as string });
  }

  const ordem = (x: LinhaProximos, y: LinhaProximos) => x.dia.localeCompare(y.dia) || (x.hora ?? "").localeCompare(y.hora ?? "") || x.imovel.localeCompare(y.imovel, "pt-BR");
  for (const g of Object.values(grupos)) g.sort(ordem);
  return { estado: "pronto", janela, grupos };
}
