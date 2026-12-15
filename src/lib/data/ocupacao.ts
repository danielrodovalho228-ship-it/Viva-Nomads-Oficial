/*
  E1298 — a OCUPAÇÃO de um imóvel, lida num só sítio para o calendário público (getDatasIndisponiveis) e para a busca
  (attachBloqueios): bloqueio do dono (bloqueado), bloqueio importado de outra agenda (ocupado) e contrato ativo —
  incluindo o que espera assinaturas — (ocupado). Contrato cancelado ou encerrado não ocupa. Só datas: nunca quem mora.
  Só leitura: nenhuma escrita em property_blocks nem em contratos.

  PURO (sem server-only): os clientes chegam injetados — o de bloqueios (o do pedido) e o de SERVIÇO para contratos
  (o RLS não deixa o público ler contratos). Sem cliente de serviço, não há contratos (como o calendário de sempre).
*/
import { lerDaterange, STATUS_OCUPA_IMOVEL } from "../contrato-periodo.ts";

export type TipoOcupacao = "ocupado" | "bloqueado";
export interface FaixaOcupada {
  inicio: string; // AAAA-MM-DD
  fim: string; // AAAA-MM-DD, inclusivo
  tipo: TipoOcupacao;
}

type Resposta = { data: unknown; error: { code?: string; message?: string } | null };
/** O pedaço do cliente do Supabase que a leitura usa (o real e o falso das travas servem). */
export interface ClienteLeitura {
  from: (tabela: string) => any; // eslint-disable-line @typescript-eslint/no-explicit-any -- o cliente do banco, real ou o falso das travas
}
export interface ClientesOcupacao {
  blocos: ClienteLeitura | null;
  contratos: ClienteLeitura | null;
}

/** Erro da leitura da ocupação, com o código do banco para a linha de diagnóstico. */
export class FalhaOcupacao extends Error {
  readonly onde: "bloqueios" | "contratos";
  readonly codigo: string;
  constructor(onde: "bloqueios" | "contratos", codigo: string) {
    super(`Não foi possível ler a ocupação do imóvel (${onde}).`);
    this.onde = onde;
    this.codigo = codigo;
  }
}

/**
 * A ocupação de cada imóvel da lista: uma consulta de bloqueios e uma de contratos para todos os ids. `desde` (AAAA-MM-DD)
 * deixa de fora o que acabou antes. `semImportados` deixa de fora o bloqueio importado de outra agenda (a exportação do
 * iCal: o calendário de outro site não volta para ele). LANÇA se qualquer leitura falhar — nunca "tudo livre".
 */
export async function lerOcupacao(
  ids: string[],
  clientes: ClientesOcupacao,
  opcoes: { desde?: string; semImportados?: boolean } = {},
): Promise<Map<string, FaixaOcupada[]>> {
  const porId = new Map<string, FaixaOcupada[]>();
  if (ids.length === 0) return porId;
  const juntar = (id: string, f: FaixaOcupada) => porId.set(id, [...(porId.get(id) ?? []), f]);

  if (clientes.blocos) {
    let q = clientes.blocos.from("property_blocks").select("property_id, inicio, fim, origem").in("property_id", ids);
    if (opcoes.desde) q = q.gte("fim", opcoes.desde);
    const { data, error } = (await q.order("inicio", { ascending: true })) as Resposta;
    if (error) throw new FalhaOcupacao("bloqueios", String(error.code ?? "desconhecido"));
    for (const b of (data ?? []) as { property_id: string; inicio: string; fim: string; origem?: string | null }[]) {
      if (opcoes.semImportados && b.origem === "importado") continue;
      juntar(String(b.property_id), { inicio: String(b.inicio), fim: String(b.fim), tipo: b.origem === "importado" ? "ocupado" : "bloqueado" });
    }
  }

  if (clientes.contratos) {
    const { data, error } = (await clientes.contratos
      .from("contratos")
      .select("property_id, periodo")
      .in("property_id", ids)
      .eq("status", STATUS_OCUPA_IMOVEL)
      .not("periodo", "is", null)) as Resposta;
    if (error) throw new FalhaOcupacao("contratos", String(error.code ?? "desconhecido"));
    for (const c of (data ?? []) as { property_id: string; periodo: unknown }[]) {
      const p = lerDaterange(c.periodo);
      if (!p || (opcoes.desde && p.fim < opcoes.desde)) continue;
      juntar(String(c.property_id), { ...p, tipo: "ocupado" });
    }
  }
  return porId;
}

/** O que a busca guarda de cada imóvel: os intervalos ocupados (só datas) e se a ocupação foi conferida. */
export interface ImovelComOcupacao {
  id: string;
  bloqueios?: { inicio: string; fim: string }[];
  ocupacaoConferida?: boolean;
}

/**
 * A ocupação da busca, pela MESMA leitura do calendário. Falhou a leitura → a lista fica inteira, nenhum imóvel conferido
 * (o filtro de datas não tira ninguém por palpite e a /buscar avisa), a linha de diagnóstico sai e o alerta é pedido.
 */
export async function ocupacaoDaBusca(
  lista: ImovelComOcupacao[],
  clientes: ClientesOcupacao,
  opcoes: { hoje: string; aoFalhar?: () => Promise<unknown> },
): Promise<void> {
  if (lista.length === 0) return;
  let porId: Map<string, FaixaOcupada[]>;
  try {
    porId = await lerOcupacao(
      lista.map((p) => p.id),
      clientes,
      { desde: opcoes.hoje },
    );
  } catch (e) {
    const codigo = e instanceof FalhaOcupacao ? `${e.onde} ${e.codigo}` : e instanceof Error ? e.message : String(e);
    console.error(`[E1298 ocupação] a leitura da ocupação da busca falhou: ${codigo}`);
    for (const p of lista) p.ocupacaoConferida = false;
    try {
      await opcoes.aoFalhar?.();
    } catch {
      /* o alerta nunca derruba a busca */
    }
    return;
  }
  for (const p of lista) {
    p.ocupacaoConferida = true;
    const faixas = porId.get(p.id);
    if (faixas?.length) p.bloqueios = faixas.map(({ inicio, fim }) => ({ inicio, fim }));
  }
}
