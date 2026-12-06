import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { CAUCAO_PRAZOS_ATIVA } from "@/lib/flags";
import { linkProtegidoDe } from "@/lib/protecao/servidor";
import { janelaEncerrada, prazoDaJanela } from "@/lib/conferencia";
import { janelaVigente } from "@/lib/data/janela-conferencia";
import { diaDoCorte, valorDaCaucaoRecebida } from "@/lib/caucao/devolucao-nos-prazos";
import { prazosDaSaida, saidaDoContrato } from "@/lib/caucao/prazos";
import { podeDarParecer, type ParecerView } from "@/lib/caucao/parecer";

/*
  E1261 PR 1 — o que o cartão do contrato do DONO precisa para o parecer (ESPEC-E1261 v11, secções 3 e 10.2; R7, R13,
  R14). Só leitura, no servidor; a chave vive dentro (sem ela, nada). O regime é a mesma regra da ação (podeDarParecer):
  a caução recebida, a saída depois do corte e a conferência de ENTRADA com a marca. As fotos saem pelo link protegido.
*/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const dia = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);

export async function pareceresDosContratos(contratoIds: string[]): Promise<Record<string, ParecerView>> {
  if (!CAUCAO_PRAZOS_ATIVA || !diaDoCorte()) return {};
  const corte = diaDoCorte()!;
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return {};
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return {};
  const agora = new Date();
  const hoje = dia(agora);
  const out: Record<string, ParecerView> = {};
  for (const id of contratoIds.filter((x) => UUID_RE.test(x))) {
    try {
      const { data: c } = await admin.from("contratos").select("garantia, encerrado_em, properties(owner_id), contrato_blocos(inicio, fim, status)").eq("id", id).maybeSingle();
      if (!c || (c.properties as unknown as { owner_id?: string } | null)?.owner_id !== user.id) continue;
      const blocos = (c.contrato_blocos ?? []) as { inicio: string | null; fim: string | null; status?: string | null }[];
      const [{ data: linha }, { data: confs }, caucao] = await Promise.all([
        admin.from("caucao_prazos").select("saida_em, parecer_em, devolvida_em").eq("contrato_id", id).maybeSingle(),
        admin.from("conferencias").select("id, tipo, aviso_foto_em, fechada_em").eq("contrato_id", id),
        valorDaCaucaoRecebida(admin, id),
      ]);
      const l = linha as { saida_em: string; parecer_em: string | null; devolvida_em: string | null } | null;
      const saida = l?.saida_em ?? saidaDoContrato(blocos.map((b) => b.fim).filter((x): x is string => !!x), c.encerrado_em as string | null);
      const lista = (confs ?? []) as { id: string; tipo: string; aviso_foto_em: string | null; fechada_em: string | null }[];
      const entrada = lista.find((x) => x.tipo === "entrada") ?? null;
      const saidaConf = lista.find((x) => x.tipo === "saida") ?? null;
      if (!saida || caucao == null) continue;
      const { parecerAte } = prazosDaSaida(saida);
      const podeDar = podeDarParecer({ garantia: c.garantia as string | null, caucaoRecebida: caucao > 0, saida, corte, marcaEntrada: entrada?.aviso_foto_em ?? null }) && !l?.parecer_em && !l?.devolvida_em && hoje <= parecerAte;
      if (!podeDar) continue;
      const janela = await janelaVigente(admin, id, blocos, agora);
      const conferenciaAberta = !saidaConf?.fechada_em && !janelaEncerrada("saida", janela.datas, agora, janela.gravado.saida);
      const abreEm = prazoDaJanela("saida", janela.datas, janela.gravado.saida)?.toISOString() ?? null;
      const idsConf = [entrada?.id, saidaConf?.id].filter((x): x is string => !!x);
      const { data: itens } = idsConf.length ? await admin.from("conferencia_itens").select("id, conferencia_id, parte, comodo, descricao, foto_path").in("conferencia_id", idsConf) : { data: [] };
      const todos = (itens ?? []) as { id: string; conferencia_id: string; parte: string; comodo: string; descricao: string; foto_path: string | null }[];
      const vista = (i: (typeof todos)[number]) => ({ id: i.id, comodo: i.comodo, descricao: i.descricao, fotoUrl: linkProtegidoDe(i.foto_path, user.id) });
      out[id] = {
        contratoId: id,
        podeDar,
        conferenciaAberta,
        abreEm,
        parecerAte,
        caucao,
        itensSaida: todos.filter((i) => i.conferencia_id === saidaConf?.id && i.parte === "proprietario").map(vista),
        itensEntrada: todos.filter((i) => i.conferencia_id === entrada?.id && !!i.foto_path).map(vista),
      };
    } catch (e) {
      console.error("[caucao-parecer] a leitura do parecer falhou:", id, e instanceof Error ? e.message : e);
    }
  }
  return out;
}
