import { listMyProperties } from "@/lib/data/properties";
import { createClient } from "@/lib/supabase/server";
import { prontidaoDosImoveis } from "@/lib/anuncio/prontidao-servidor";
import type { Prontidao } from "@/lib/anuncio/prontidao";
import { meusPedidosDeAjuda } from "@/lib/data/ajuda-publicacao-actions";
import { donoPodeDecidir, ROTULO_STATUS } from "@/lib/ajuda-publicacao/ajuda";
import { DecisaoRascunho } from "@/components/property/decisao-rascunho";
import { revisoesDoDono, type UltimaRevisao } from "@/lib/central/revisao-servidor";
import { MyPropertiesClient } from "./imoveis-client";
import { cartoesDosMeusImoveis } from "@/lib/data/meus-imoveis-numeros";
import type { CartaoDoImovel } from "@/lib/painel/imoveis-e-interessados";
import { TEXTO_RASCUNHO_SALVO } from "@/components/layout/moldura-assistente";
import { createAdminClient } from "@/lib/supabase/admin";
import { lerOcupacao } from "@/lib/data/ocupacao";
import { linhaDaOcupacao } from "@/lib/painel/ocupacao-meus-imoveis";

/**
 * "Meus imóveis": o servidor busca a lista REAL do proprietário e a prontidão de
 * cada anúncio (fonte única: lib/anuncio/prontidao); a renderização fica no
 * client (imoveis-client), que suporta o modo demonstração do admin.
 */
export default async function MyPropertiesPage({ searchParams }: { searchParams: Promise<{ saiu?: string }> }) {
  // CADASTRO-MOLDURA: o "Sair" do assistente chega aqui com ?saiu=assistente e a linha do rascunho salvo.
  const saiuDoAssistente = (await searchParams).saiu === "assistente";
  // A lista e o usuário não dependem um do outro: busca os dois juntos (ordem 0f66a754, item 4).
  const [properties, supabase, ajudas] = await Promise.all([listMyProperties({ exigir: true }), createClient(), meusPedidosDeAjuda().catch(() => null)]);
  const prontidao: Record<string, Prontidao> = {};
  // 64-B: o motivo de cada pausa (decide se o dono vê "Reativar" ou o caminho da Viva).
  const pausas: Record<string, string | null> = {};
  // Central, fatia 1b: o rascunho enviado para a revisão (ou devolvido, com o motivo).
  let revisoes: Record<string, UltimaRevisao> = {};
  // E1467, fatia 2: os números do cartão (interessados, estadias, favoritos) e a linha do nível. Falhou → sem números.
  let cartoes: Record<string, CartaoDoImovel> = {};
  // E1425 (mockup menu-destinos, tela 7): "Ocupada até … Livre a partir de …" em cada casa no ar, pela leitura do E1298.
  const ocupacao: Record<string, string> = {};
  if (supabase && properties.length) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const noAr = properties.filter((p) => p.status === "active");
      const hoje = new Date();
      const desde = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(hoje);
      const [mapa, { data: motivos }, lidos, faixas] = await Promise.all([
        // E498: rascunho conta a qualificação, como a barra do assistente e o Início.
        prontidaoDosImoveis(supabase, user.id, properties.map((p) => p.id), { qualificacaoDoRascunho: true }),
        supabase.from("properties").select("id, pausa_motivo").eq("owner_id", user.id).eq("status", "paused"),
        cartoesDosMeusImoveis(user.id, properties).catch(() => ({}) as Record<string, CartaoDoImovel>),
        // Falhou a leitura → nenhuma linha (nunca "Livre agora" por palpite).
        noAr.length ? lerOcupacao(noAr.map((p) => p.id), { blocos: supabase, contratos: createAdminClient() }, { desde }).catch(() => null) : null,
      ]);
      if (faixas) for (const p of noAr) {
        const linha = linhaDaOcupacao(p, faixas.get(p.id) ?? [], hoje);
        if (linha) ocupacao[p.id] = linha;
      }
      cartoes = lidos;
      // E508 (D-S2-04): anúncio publicado (no ar ou pausado) não carrega pendência de cadastro na lista — saiu a dica
      // "Informe o tipo de entrada" do topo e o link do cartão. O tipo segue obrigatório para publicar anúncio novo.
      for (const [id, pr] of mapa) prontidao[id] = pr;
      for (const m of (motivos ?? []) as { id: string; pausa_motivo: string | null }[]) pausas[m.id] = m.pausa_motivo;
      revisoes = await revisoesDoDono(supabase, properties.filter((p) => p.status === "draft").map((p) => p.id));
    }
  }
  return (
    <>
      {saiuDoAssistente && (
        <p role="status" className="mb-4 rounded-xl border border-sage-200 bg-sage-100 px-4 py-3 text-sm text-forest" data-testid="rascunho-fica-salvo">
          {TEXTO_RASCUNHO_SALVO}
        </p>
      )}
      {/* Achado 55: falhou a leitura → aviso (o pedido pode ter uma decisão sua esperando), sem derrubar a lista. */}
      {ajudas === null && (
        <p role="alert" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-ink" data-testid="ajuda-andamento-falha">
          Não foi possível carregar o andamento dos seus pedidos de ajuda para publicar agora. Recarregue a página para tentar de novo.
        </p>
      )}
      {ajudas && ajudas.length > 0 && (
        <section className="mb-4 rounded-xl border border-sage-200 bg-sage-100 p-4 text-sm text-forest" data-testid="ajuda-andamento">
          <h2 className="font-medium text-ink">Publicamos para você</h2>
          <ul className="mt-1 space-y-1">
            {ajudas.map((a) => (
              <li key={a.id}>
                Pedido de {new Date(a.criado_em).toLocaleDateString("pt-BR")}: <strong>{ROTULO_STATUS[a.status]}</strong>
                {donoPodeDecidir(a.status) && <DecisaoRascunho id={a.id} />}
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-muted">Nada vai ao ar sem a sua aprovação.</p>
        </section>
      )}
      <MyPropertiesClient properties={properties} prontidao={prontidao} pausas={pausas} revisoes={revisoes} cartoes={cartoes} ocupacao={ocupacao} />
    </>
  );
}
