import "server-only";
import { carregarEstadia } from "@/lib/data/estadia";
import { CAUCAO_PRAZOS_ATIVA } from "@/lib/flags";
import { contaDaCaucaoNosItens, diaDoCorte } from "@/lib/caucao/devolucao-nos-prazos";
import { createAdminClient } from "@/lib/supabase/admin";
import { contaDaMaquinaE1248, estadoDaVistoriaDeSaida, type EntradaAcerto } from "@/lib/estadia/acerto-de-saida";
import type { RespostaConferencia } from "@/lib/conferencia";
import type { RespostaGravada } from "@/lib/estadia/conferencia-item-a-item";

/*
  Check-in, tela 6 (Acerto de saída) — a leitura do que a tela mostra. Só leitura, no servidor; quem não é parte do
  contrato não lê nada (carregarEstadia devolve null). Nada é calculado aqui: a conta é a da casa (contaDaCaucaoNosItens,
  com a chave dos prazos ligada e o contrato no regime dos itens), a devolução é a de caucao_acertos, o termo é o
  documento emitido e não anulado, e o estado da vistoria de saída sai da regra pura (estadoDaVistoriaDeSaida).
  Uma leitura que falha não vira "sem desconto" nem "sem devolução": lança, e a página mostra o erro.
*/
export type AcertoDaPagina = { encerrada: false } | { encerrada: true; entrada: EntradaAcerto };

/** "Encerrada em DD/MM/AAAA" (topoDaEstadia) → AAAA-MM-DD. */
const diaDoTopo = (texto: string) => {
  const m = /(\d{2})\/(\d{2})\/(\d{4})/.exec(texto);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
};

export async function carregarAcerto(contratoId: string): Promise<AcertoDaPagina | null> {
  const e = await carregarEstadia(contratoId);
  if (!e) return null;
  if (e.topo.fase !== "encerrada") return { encerrada: false };
  const admin = createAdminClient();
  if (!admin) throw new Error("serviço indisponível");

  const comPrazos = CAUCAO_PRAZOS_ATIVA && !!diaDoCorte();
  const [conta, itens, acertos, termo, saida] = await Promise.all([
    comPrazos ? contaDaCaucaoNosItens(admin, contratoId) : Promise.resolve(null),
    admin.from("caucao_desconto_itens").select("descricao, comodo, valor, status, foto_entrada_path, foto_saida_path, criado_em").eq("contrato_id", contratoId),
    admin.from("caucao_acertos").select("id, status, confirmacao_via, caucao_total, valor_devolvido, created_at").eq("contrato_id", contratoId).order("created_at", { ascending: true }),
    admin.from("documentos_fiscais").select("id").eq("contrato_id", contratoId).eq("tipo", "termo_devolucao_caucao").is("anulado_em", null).order("criado_em", { ascending: false }).limit(1).maybeSingle(),
    admin.from("conferencias").select("id, regime").eq("contrato_id", contratoId).eq("tipo", "saida").maybeSingle(),
  ]);
  for (const r of [itens, acertos, termo, saida]) if (r.error) throw new Error(`a leitura do acerto falhou (${r.error.message})`);

  let vistoria: Parameters<typeof estadoDaVistoriaDeSaida>[0] = null;
  const conf = saida.data as { id: string; regime: string | null } | null;
  if (conf) {
    const [ci, cr, cri] = await Promise.all([
      admin.from("conferencia_itens").select("id, parte").eq("conferencia_id", conf.id),
      admin.from("conferencia_respostas").select("parte, decisao, motivo").eq("conferencia_id", conf.id),
      admin.from("conferencia_item_respostas").select("item_id, parte, decisao, motivo, foto_path, decidido_em").eq("conferencia_id", conf.id),
    ]);
    for (const r of [ci, cr, cri]) if (r.error) throw new Error(`a leitura da vistoria de saída falhou (${r.error.message})`);
    vistoria = {
      regime: conf.regime,
      itens: (ci.data ?? []) as { id: string; parte: "proprietario" | "inquilino" }[],
      respostas: (cr.data ?? []) as RespostaConferencia[],
      respostasItem: ((cri.data ?? []) as { item_id: string; parte: "proprietario" | "inquilino"; decisao: "confere" | "contesta"; motivo: string | null; foto_path: string | null; decidido_em: string }[]).map(
        (r): RespostaGravada => ({ itemId: r.item_id, parte: r.parte, decisao: r.decisao, motivo: r.motivo, fotoPath: r.foto_path, decididoEm: r.decidido_em }),
      ),
    };
  }

  // §39(3): sem a chave dos prazos, a conta é a da máquina da E1248 — o último acerto e os itens da vistoria que ele retém.
  const listaDeAcertos = (acertos.data ?? []) as { id: string; status: string; confirmacao_via: string | null; caucao_total: number | string | null; valor_devolvido: number | string | null }[];
  const ultimo = listaDeAcertos[listaDeAcertos.length - 1] ?? null;
  let contaE1248: EntradaAcerto["conta"] = null;
  if (!comPrazos && ultimo) {
    const ret = await admin.from("caucao_acerto_itens").select("valor, item_id, conferencia_itens(comodo, descricao, foto_path, criado_em)").eq("acerto_id", ultimo.id);
    if (ret.error) throw new Error(`a leitura dos itens retidos falhou (${ret.error.message})`);
    type Retido = { valor: number | string; item_id: string; conferencia_itens: { comodo: string; descricao: string; foto_path: string | null; criado_em: string } | null };
    const retidos = ((ret.data ?? []) as unknown as Retido[])
      .filter((r) => r.conferencia_itens)
      .sort((a, b) => String(a.conferencia_itens!.criado_em).localeCompare(String(b.conferencia_itens!.criado_em)) || a.item_id.localeCompare(b.item_id))
      .map((r) => ({ comodo: r.conferencia_itens!.comodo, descricao: r.conferencia_itens!.descricao, valor: Number(r.valor), temFoto: !!r.conferencia_itens!.foto_path }));
    contaE1248 = contaDaMaquinaE1248({ status: ultimo.status, caucaoTotal: Number(ultimo.caucao_total ?? 0), valorDevolvido: Number(ultimo.valor_devolvido ?? 0) }, retidos);
  }

  const linhas = (itens.data ?? []) as { descricao: string | null; comodo: string; valor: number; status: string; foto_entrada_path: string | null; foto_saida_path: string | null; criado_em: string }[];
  return {
    encerrada: true,
    entrada: {
      contratoId,
      papel: e.papel === "proprietario" ? "dono" : "morador",
      duracaoMeses: e.meses || null,
      encerradaEm: diaDoTopo(e.topo.texto),
      vistoriaSaida: estadoDaVistoriaDeSaida(vistoria),
      conta: conta
        ? {
            caucao: conta.caucao,
            valorDevido: conta.valorDevido,
            itens: linhas
              .slice()
              .sort((a, b) => String(a.criado_em).localeCompare(String(b.criado_em)))
              .map((i) => ({ descricao: i.descricao, comodo: i.comodo, valor: Number(i.valor), status: i.status, comFotos: !!i.foto_entrada_path && !!i.foto_saida_path })),
          }
        : contaE1248,
      acertos: listaDeAcertos.map((a) => ({
        status: a.status,
        via: a.confirmacao_via,
        valorDevolvido: Number(a.valor_devolvido ?? 0),
      })),
      termoId: (termo.data as { id: string } | null)?.id ?? null,
    },
  };
}
