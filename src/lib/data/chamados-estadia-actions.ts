"use server";
/*
  E1470 F1 — os chamados da estadia: abrir (só quem mora, só com a estadia a decorrer) e ler (as duas partes do
  contrato). O chamado é a ordem de manutenção que já existe (service_orders) e o número é o do chamado da Central
  (chamados.numero_publico) — a abertura passa por abrirChamado, a mesma porta da Central (triagem, aviso de emergência,
  limite de 8 por hora e o aviso ao proprietário de hoje). As regras ficam no módulo puro lib/chamados-estadia/regras.
*/
import { revalidatePath } from "next/cache";
import { contextoDaEstadia, periodoDoContrato } from "@/lib/data/estadia";
import { topoDaEstadia } from "@/lib/estadia/estadia";
import { abrirChamado } from "@/lib/data/atendimento-actions";
import { linhaParaOrdem, type LinhaOrdem } from "@/lib/manutencao-solicitacoes";
import type { ServiceOrder } from "@/lib/service-orders";
import {
  ordenarFilaDoProprietario,
  portaDosChamados,
  validarChamado,
  type FaseDaEstadia,
} from "@/lib/chamados-estadia/regras";

const COLUNAS_CHAMADO =
  "id, category, priority, description, status, opened_at, first_response_at, resolved_at, property_id, provisoria_em, solucao_marcada_em, solucao_confirmada_em, reaberta_em, prioridade_original, reclassificacao_pedida_em, properties(title, city)";

export interface ChamadosDaEstadia {
  papel: "inquilino" | "proprietario";
  fase: FaseDaEstadia;
  porta: ReturnType<typeof portaDosChamados>;
  imovel: string;
  ordens: ServiceOrder[];
}

/** Os chamados de UM contrato, para as duas partes; quem não é parte não descobre que o contrato existe. */
export async function chamadosDaEstadia(contratoId: string): Promise<{ ok: true; dados: ChamadosDaEstadia } | { ok: false; error: string }> {
  const ctx = await contextoDaEstadia(contratoId);
  if ("erro" in ctx) return { ok: false, error: ctx.erro };
  const { admin, papel, c } = ctx;
  const fase = topoDaEstadia(periodoDoContrato(c), c).fase;
  const { data, error } = await admin.from("service_orders").select(COLUNAS_CHAMADO).eq("contrato_id", c.id).order("opened_at", { ascending: false }).limit(100);
  if (error) return { ok: false, error: "Não foi possível ler os chamados agora. Tente de novo." };
  const linhas = (data ?? []) as unknown as LinhaOrdem[];
  const ids = linhas.map((l) => l.id);
  const [{ data: nums }, { data: fotos }] = ids.length
    ? await Promise.all([
        admin.from("chamados").select("service_order_id, numero_publico").in("service_order_id", ids),
        admin.from("service_order_fotos").select("id, service_order_id").in("service_order_id", ids).order("criada_em"),
      ])
    : [{ data: [] }, { data: [] }];
  const numero = new Map(((nums ?? []) as { service_order_id: string; numero_publico: string | null }[]).map((n) => [n.service_order_id, n.numero_publico ?? undefined]));
  const fotosDa = new Map<string, string[]>();
  for (const f of (fotos ?? []) as { id: string; service_order_id: string }[]) fotosDa.set(f.service_order_id, [...(fotosDa.get(f.service_order_id) ?? []), f.id]);
  const ordens = linhas.map((l) => ({ ...linhaParaOrdem(l), numero: numero.get(l.id), fotoIds: fotosDa.get(l.id) ?? [] }));
  return {
    ok: true,
    dados: {
      papel,
      fase,
      porta: portaDosChamados({ fase, papel }),
      imovel: c.properties?.title?.trim() || "Imóvel",
      // A fila do proprietário: urgentes primeiro, depois o prazo mais curto. Quem mora vê do mais novo ao mais velho.
      ordens: papel === "proprietario" ? ordenarFilaDoProprietario(ordens) : ordens,
    },
  };
}

export interface AbrirChamadoDaEstadiaInput {
  contratoId: string;
  categoria: string;
  urgencia: string;
  descricao: string;
  /** Quantas fotos vêm a seguir (sobem depois, pela rota do servidor, já com o id da ordem). */
  fotos: number;
}

export type ResultadoAbertura =
  | { ok: true; ordemId: string | null; numero: string | null; aviso: string; emergencia: boolean }
  | { ok: false; error: string; campo?: "categoria" | "urgencia" | "descricao" | "fotos" };

export async function abrirChamadoDaEstadia(input: AbrirChamadoDaEstadiaInput): Promise<ResultadoAbertura> {
  const v = validarChamado(input);
  if (!v.ok) return { ok: false, error: v.erro, campo: v.campo };
  const ctx = await contextoDaEstadia(input.contratoId);
  if ("erro" in ctx) return { ok: false, error: ctx.erro };
  const { admin, papel, c, userId } = ctx;
  const porta = portaDosChamados({ fase: topoDaEstadia(periodoDoContrato(c), c).fase, papel });
  if (!porta.podeAbrir) {
    return { ok: false, error: porta.texto ?? (papel === "proprietario" ? "Quem abre o chamado é quem mora." : "Esta estadia já não recebe chamados.") };
  }
  const r = await abrirChamado({
    categoria: "manutencao",
    mensagem: v.valor.descricao,
    canal: "site",
    contratoId: c.id,
    urgencia: v.valor.prioridade,
    categoriaManutencao: v.valor.categoria,
  });
  if (!r.ok) return { ok: false, error: r.error };
  // A ordem criada pela abertura (o mesmo pedido, do lado das partes): pelo número público, só do próprio morador.
  const { data: ch } = await admin.from("chamados").select("service_order_id").eq("numero_publico", r.numero).eq("usuario_id", userId).maybeSingle();
  const ordemId = (ch as { service_order_id: string | null } | null)?.service_order_id ?? null;
  revalidatePath(`/dashboard/estadia/${c.id}/chamados`);
  return { ok: true, ordemId, numero: r.numero, aviso: r.aviso, emergencia: r.emergencia };
}
