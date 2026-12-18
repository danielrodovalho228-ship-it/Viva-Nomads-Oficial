import Link from "@/components/ui/link";
import { Bell, Wrench } from "lucide-react";
import { Panel, StatCard } from "@/components/dashboard/primitives";
import { CascaConta } from "@/components/account/casca-conta";
import { TelaNotificacoes } from "@/components/account/tela-notificacoes";
import { avisosRecentes } from "@/lib/data/manutencao-actions";
import { dataHoraBrasilia } from "@/config/atendimento";
import { listarPropostas } from "@/lib/data/propostas-actions";
import { textoVencimento } from "@/lib/propostas/regras";
import { pedidosNovosCompativeis } from "@/lib/data/pedidos-actions";
import { avisosParaAsTelas } from "@/lib/data/avisos-telas";
import { ListaAvisos } from "@/components/account/lista-avisos";
import { IrParaAvisos } from "@/components/account/ir-para-avisos";
import { TextoManutencaoVazia } from "@/components/account/link-manutencao";
import { FILTROS_AVISOS, type FiltroAvisos } from "@/lib/notifications/sino";
import { getCanais } from "@/lib/data/canais-actions";
import { getCategoriasDesligadas } from "@/lib/data/notif-categorias-actions";
import { getAlertasEquipe } from "@/lib/data/pedidos-actions";
import { temImovelAnunciado } from "@/lib/data/menu-actions";
import type { PreferenciasIniciais } from "@/lib/conta/tela-notificacoes";

const MSG_AVISOS_NAO_CARREGARAM = "Não conseguimos carregar os avisos agora. Recarregue a página em instantes.";

/**
 * Notificações (critério 5) — E176 (parte 2): UMA página só, na casca da Conta. Em cima, o título e os dois cartões
 * do mockup perfil-06 (tipos de aviso e canais, LIGADOS por padrão); embaixo, os avisos (#avisos): propostas, pedidos
 * de moradia e manutenção. O sino e os e-mails continuam chegando aqui.
 */
export default async function NotificacoesPage({ searchParams }: { searchParams: Promise<{ prioridade?: string | string[] }> }) {
  const pedido = (await searchParams).prioridade;
  // E444 item 3: "e mais N avisos críticos" (faixa) abre já filtrado.
  const filtroInicial: FiltroAvisos = FILTROS_AVISOS.find((f) => f.id === pedido)?.id ?? "todos";
  const [r, todas, pedidosNovos, caixa, inicial, dono] = await Promise.all([
    avisosRecentes(),
    // Achado nº 13: a falha das propostas não pode virar "nada para responder" calado.
    listarPropostas({ exigir: true }).catch(() => null),
    pedidosNovosCompativeis().catch(() => ({ total: 0, recentes: [] })),
    // E444 item 3: a lista da tabela de avisos (Pista B, 0286). Falha de leitura ≠ "nenhum aviso".
    // E1242 reaberto (ORDEM-DUET 1247): a mesma leitura e a mesma regra do sino — os resolvidos não aparecem, nem no
    // filtro "Críticos" nem como "Não lido".
    avisosParaAsTelas(100).then((t) => t?.avisos ?? null).catch(() => "falhou" as const),
    // E549: as preferências lidas aqui — os interruptores já chegam com o estado. Falha de leitura = null: a tela relê
    // no navegador e, se falhar de novo, mostra "Tentar de novo" (achados 52/53: nunca abre com "tudo ligado" inventado).
    Promise.all([getCategoriasDesligadas(), getCanais(), getAlertasEquipe().catch(() => null)])
      .then(([desligadas, canais, equipe]): PreferenciasIniciais => ({ desligadas, canais, equipe }))
      .catch(() => null),
    // Prova ao vivo do Gerente (15/12, item 3): quem não tem casa lê os textos sem a parte do dono (o fato único do menu).
    temImovelAnunciado(),
  ]);
  const avisos = r?.avisos ?? [];
  // Propostas esperando a SUA resposta (prompt 27, item 7): o aviso no site, junto do push e do e-mail.
  const propostas = (todas ?? []).filter((p) => p.aguardandoVoce);
  const naoCarregou = todas === null || r?.falhou === true;
  const agora = new Date();
  return (
    <CascaConta ativo="notificacoes" cabecaDoMenu>
      <TelaNotificacoes inicial={inicial} dono={dono} />
      {/* E489: "Ver todas" do sino (#avisos) leva à lista abaixo, não às preferências acima. */}
      <IrParaAvisos alvo="avisos" titulo="h-avisos" />

      <section
        id="avisos"
        aria-labelledby="h-avisos"
        className="mt-8 scroll-mt-24"
        data-testid="notificacoes-avisos"
      >
        <h2
          id="h-avisos"
          tabIndex={-1}
          className="mb-4 font-title text-lg font-semibold text-ink focus:outline-none"
        >
          Avisos recentes
        </h2>
        <ListaAvisos avisos={caixa === "falhou" ? [] : (caixa ?? [])} falhou={caixa === "falhou"} filtroInicial={filtroInicial} />
        {naoCarregou && (
          <p role="alert" data-testid="avisos-falha" className="mb-4 rounded-lg border border-line bg-white px-3 py-2 text-sm text-amber-900">
            {MSG_AVISOS_NAO_CARREGARAM}
          </p>
        )}
        <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4">
          <StatCard
            label="Manutenções em aberto"
            value={r?.falhou ? "—" : (r?.abertas ?? 0)}
            icon={Wrench}
          />
          <StatCard
            label="Atualizações recentes"
            value={r?.falhou ? "—" : avisos.length}
            icon={Bell}
          />
        </div>

        {/* Prompt 30, item 5: o sino do dono — pedidos de moradia novos que combinam com um imóvel dele. */}
        {pedidosNovos.total > 0 && (
          <Panel
            title="Pedidos de moradia novos para você"
            className="mb-6"
            data-testid="avisos-pedidos"
          >
            <p className="text-sm text-ink">
              <strong data-testid="avisos-pedidos-total">
                {pedidosNovos.total}
              </strong>{" "}
              {/* E504: a frase inteira num texto só (antes: pedaços com {" "} saíam colados na leitura/cópia: "combinamcom", "nãotiverama"). */}
              {` ${pedidosNovos.total === 1 ? "pedido combina" : "pedidos combinam"} com um imóvel seu e ainda não ${pedidosNovos.total === 1 ? "teve" : "tiveram"} a sua oferta.`}
            </p>
            <Link
              href="/dashboard/pedidos-cidade"
              className="mt-2 inline-block text-sm font-medium text-forest underline"
            >
              Ver em &quot;Novos para você&quot;
            </Link>
          </Panel>
        )}

        {propostas.length > 0 && (
          <Panel
            title="Propostas para responder"
            className="mb-6"
            data-testid="avisos-propostas"
          >
            <ul className="divide-y divide-sage-100">
              {propostas.map((p) => (
                <li
                  key={p.id}
                  className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm"
                  data-testid="aviso-proposta"
                >
                  <span className="min-w-0">
                    <span className="block text-ink">
                      {p.papel === "tenant"
                        ? "Você recebeu uma proposta"
                        : "Contraproposta para responder"}{" "}
                      — {textoVencimento(p.validaAte, agora)}
                    </span>
                    <span className="block text-xs text-muted">
                      {p.numero} · {p.imovel}
                    </span>
                  </span>
                  <Link
                    href={`/dashboard/propostas/${p.id}`}
                    className="shrink-0 text-xs font-medium text-forest underline"
                  >
                    Responder
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        )}

        <Panel
          title="Atualizações de manutenção"
          data-testid="avisos-manutencao"
        >
          {avisos.length === 0 && r?.falhou ? (
            <p className="text-sm text-muted">{MSG_AVISOS_NAO_CARREGARAM}</p>
          ) : avisos.length === 0 ? (
            // E468: o destino segue o papel ativo (parceiro → Pedidos do painel dele; dono e morador → Solicitações).
            <TextoManutencaoVazia />
          ) : (
            <ul className="divide-y divide-sage-100">
              {avisos.map((a) => (
                <li
                  key={a.id}
                  className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm"
                >
                  <span className="min-w-0">
                    <span className="block text-ink">{a.texto}</span>
                    <span className="block text-xs text-muted">
                      {a.imovel} · {dataHoraBrasilia(new Date(a.criadoEm))}
                    </span>
                  </span>
                  {/* Cada atualização é uma ordem de manutenção (de um imóvel ou estadia): abre em Solicitações. */}
                  <Link
                    href="/dashboard/solicitacoes"
                    className="shrink-0 text-xs font-medium text-forest underline"
                  >
                    Abrir
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </section>
    </CascaConta>
  );
}
