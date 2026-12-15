import Link from "next/link";
import { AlertTriangle, ArrowRight, CalendarDays, ChartNoAxesColumnIncreasing, Check, ChevronRight, ClipboardList, Columns3, LayoutGrid, Landmark, Lock, ReceiptText, Sofa, Wallet } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { FotoDoInicio } from "./foto-inicio-dono";
import { ehUrlDeImagem } from "@/lib/fotos-anuncio";
import type { Decisao } from "@/lib/painel/decisoes";
import type { FerramentaDoDono } from "@/config/ferramentas-dono";
import { atalhosDoInicio, PECA_NA_VIVA, estadosDosPassos, type BlocoPrincipalDono, type EstadoPasso } from "@/lib/painel/inicio-dono";
import type { CartaoHoje } from "@/lib/painel/hoje-dono";
import { classesDaGrade } from "@/lib/estilo/grade-sem-sozinho";
import type { CartaoDoDinheiro } from "@/lib/painel/dinheiro-dono";
import { CartaoDinheiro } from "./cartao-dinheiro";
import type { ProximosDoDono } from "@/lib/painel/proximos-30-dias";
import { ProximosTrintaDias } from "./proximos-30-dias";
import { useContadoresIniciais } from "@/components/painel/contadores-iniciais";
import type { PendenciasDoDono } from "@/lib/painel/pendencias-dono";
import { PendenciasDono } from "./pendencias-dono";

/** O estado de cada passo, com o rótulo do mockup painel-proprietario. */
/** RI1: sem rascunho a retomar, o passo atual é "Não iniciado" (nunca "Em andamento"). */
export const ROTULO_ESTADO_PASSO = { feito: "Concluído", agora: "Em andamento", nao_iniciado: "Não iniciado", depois: "Pendente" } as const;

const ICONE: Record<FerramentaDoDono["id"], typeof Wallet> = { simulador: ChartNoAxesColumnIncreasing, mobilia: Sofa, impostos: Landmark, carteira: LayoutGrid, ganhos: Wallet, agenda: CalendarDays, recibos: ReceiptText, comparar: Columns3 };

/**
 * PROP-6 — Início do dono (mockup painel-proprietario): faixa de alerta · bloco principal · três
 * atalhos; a "Peça na Viva" é a porta do topo (E1391, InicioDonoPeca). As regras estão em lib/painel/inicio-dono.ts. Sem foto do anúncio, o bloco principal fica sem foto.
 */
export function InicioDono({
  alerta,
  bloco,
  hoje = [],
  dinheiro = null,
  proximos = null,
  pendencias = null,
}: {
  alerta: Decisao | null;
  bloco: BlocoPrincipalDono;
  hoje?: CartaoHoje[];
  /** E1425 (fatia 1): o cartão do dinheiro; null para quem não tem imóvel. */
  dinheiro?: CartaoDoDinheiro | null;
  /** E1425 (fatia 2): o bloco "Próximos 30 dias"; null para quem não tem imóvel. */
  proximos?: ProximosDoDono | null;
  /** E1425 (fatia 3): o bloco "Pendências"; null para quem não tem imóvel. */
  pendencias?: PendenciasDoDono | null;
}) {
  // E218-A: o guia de ativação do dono mora nos "Próximos passos" do bloco principal (um guia só na tela).
  // E405 (02/11): só URL de imagem vira foto; o "nome" de uma foto de teste cai no espaço desenhado, nunca numa caixa cinza.
  const foto = bloco.foto && ehUrlDeImagem(bloco.foto) ? bloco.foto : null;
  const estados = estadosDosPassos(bloco);
  return (
    <div className="space-y-6" data-testid="inicio-dono">
      <h1 className="sr-only">Início</h1>
      {alerta && (
        <Link
          href={alerta.href}
          className="flex min-h-11 items-center gap-3 rounded-lg border border-amber-300 bg-amber-100 px-4 py-3 text-sm font-semibold text-amber-900"
          data-testid="inicio-dono-alerta"
        >
          <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">
            {alerta.texto}
            {alerta.prazoTexto ? <span className="font-normal"> — {alerta.prazoTexto}</span> : null}
          </span>
          <ArrowRight className="h-5 w-5 shrink-0" aria-hidden />
        </Link>
      )}

      {hoje.length > 0 && <HojeNoInicio cartoes={hoje} />}

      {/* E1425 (fatia 1): o cartão do dinheiro — Total contratado, Taxa da Viva, Fica para você. */}
      {dinheiro && <CartaoDinheiro cartao={dinheiro} />}

      {/* E1425 (fatia 3): documento em análise, mensagens por responder e anúncios pausados, cada linha a abrir o sítio certo.
          Conformidade (mockup de 11/12): "O que está pendente" vem antes dos próximos 30 dias. */}
      {pendencias && <PendenciasDono pendencias={pendencias} />}

      {/* E1425 (fatia 2): chegadas, saídas, visitas e contratos a terminar sem renovação, cada linha a abrir o sítio certo. */}
      {proximos && <ProximosTrintaDias proximos={proximos} />}

      <section className="rounded-lg border border-line bg-white p-4 sm:p-6" data-testid="inicio-dono-principal" data-tipo={bloco.tipo} aria-labelledby="inicio-dono-titulo">
        <div className={cn("grid gap-6", (foto || bloco.tipo === "rascunho") && "lg:grid-cols-2 lg:items-center lg:has-[[data-foto-falhou]]:grid-cols-1")}>
          {/* E501: a foto (ou o espaço desenhado do rascunho) com plano B quando a imagem não carrega. */}
          {(foto || bloco.tipo === "rascunho") && <FotoDoInicio foto={foto} rascunho={bloco.tipo === "rascunho"} />}
          <div className="min-w-0">
            <h2 id="inicio-dono-titulo" className="font-title text-2xl font-semibold text-ink sm:text-[28px]">
              {bloco.titulo}
            </h2>
            {bloco.tipo === "rascunho" && bloco.nome && (
              <p className="mt-1 truncate text-sm text-muted" data-testid="inicio-dono-nome">
                {bloco.nome}
              </p>
            )}
            {bloco.pct !== null && (
              <div className="mt-2" data-testid="inicio-dono-pct" data-pct={bloco.pct}>
                <p className="text-sm font-semibold text-forest">{bloco.pct}% pronto</p>
                <div className="mt-2 h-2 w-full rounded-full bg-surface-2" aria-hidden>
                  <div className="h-2 rounded-full bg-forest" style={{ width: `${bloco.pct}%` }} />
                </div>
              </div>
            )}
            <p className="mt-3 text-sm text-ink" data-testid="inicio-dono-linha">
              {bloco.linha}
            </p>
            <ButtonLink href={bloco.botao.href} className="mt-4 w-full" data-testid="inicio-dono-botao">
              {bloco.botao.rotulo} <ArrowRight className="h-4 w-4" aria-hidden />
            </ButtonLink>
            {bloco.passos.length > 0 && (
              <div className="mt-6">
                <p className="text-sm text-muted">Próximos passos</p>
                <ul className="mt-2 space-y-2" data-testid="inicio-dono-passos">
                  {bloco.passos.map((p, i) => {
                    const estado = estados[i];
                    return (
                    <li key={p.rotulo}>
                      {/* E494: o passo que leva ao mesmo lugar do botão acima não é atalho — só o estado, sem seta. */}
                      {p.href ? (
                        <Link href={p.href} className="flex min-h-11 items-center gap-3 rounded-lg bg-surface-2 px-3 text-sm text-ink">
                          <IconePasso estado={estado} />
                          <span className="min-w-0 flex-1 py-2">
                            {/* Conformidade painel-proprietario (01/11): o passo atual diz "Em andamento", como no mockup. */}
                            <strong className="font-semibold">{p.rotulo}</strong> — {ROTULO_ESTADO_PASSO[estado]}
                            {p.detalhe && <span className="block text-xs text-muted">{p.detalhe}</span>}
                          </span>
                          <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
                        </Link>
                      ) : (
                        <div className="flex min-h-11 items-center gap-3 rounded-lg bg-surface-2 px-3 text-sm text-ink" data-testid="inicio-dono-passo-atual">
                          <IconePasso estado={estado} />
                          <span className="min-w-0 flex-1 py-2">
                            <strong className="font-semibold">{p.rotulo}</strong> — {ROTULO_ESTADO_PASSO[estado]}
                            {p.detalhe && <span className="block text-xs text-muted">{p.detalhe}</span>}
                          </span>
                        </div>
                      )}
                    </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </div>
      </section>

    </div>
  );
}

/**
 * E797: as partes FIXAS do Início do dono — não dependem de leitura, então pintam no 1º quadro, fora do bloco de dados
 * que chega pelo fluxo. Aqui, as Ferramentas; a "Peça na Viva" é a porta do topo (InicioDonoPeca, logo abaixo).
 */
export function InicioDonoFixo() {
  // Cura da Pista 3 (#4662): o temImovel do servidor (o mesmo do menu, na 1ª pintura); sem leitura, nada se esconde.
  const temImovel = useContadoresIniciais()?.temImovel ?? true;
  return (
    <div className="mt-6 space-y-6" data-testid="inicio-dono-fixo">
      <section aria-labelledby="inicio-dono-ferramentas">
        <h2 id="inicio-dono-ferramentas" className="mb-3 font-title text-lg font-semibold text-ink lg:sr-only">
          Ferramentas
        </h2>
        <ul className={`grid gap-3 lg:gap-6 ${classesDaGrade(atalhosDoInicio({ temImovel }).length)}`} data-testid="inicio-dono-atalhos">
          {atalhosDoInicio({ temImovel }).map((a) => {
            const Icone = ICONE[a.id];
            return (
              <li key={a.id}>
                <Link
                  href={a.href}
                  className="flex min-h-11 items-center gap-4 rounded-lg border border-line bg-white p-4 lg:flex-col lg:p-6 lg:text-center"
                  data-testid={`inicio-dono-atalho-${a.id}`}
                >
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-sage-100 text-forest lg:h-16 lg:w-16 lg:rounded-full">
                    <Icone className="h-6 w-6 lg:h-8 lg:w-8" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-title text-base font-semibold text-ink lg:text-xl">{a.rotulo}</span>
                    <span className="hidden text-sm text-muted lg:block">{a.texto}</span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted lg:hidden" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
        {/* MENUS-5, item 3: as Ferramentas saíram do menu da Conta; o resto delas mora aqui. */}
        <Link href="/dashboard/ferramentas" className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-forest underline underline-offset-4" data-testid="inicio-dono-todas-ferramentas">
          Todas as ferramentas <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      </section>
    </div>
  );
}

/**
 * E1391 (a porta): a regra do Daniel — a porta do pedido de moradia sempre visível no ecrã principal. A "Peça na Viva" do
 * dono deixou o fim do Início (descia abaixo da dobra com os primeiros passos, as decisões e o convite da foto) e é a
 * porta do topo, logo abaixo da saudação (InicioPorta, no 1º quadro). Para o dono a porta é o mural (D6: "Ver pedidos de
 * moradia"); "Publicar pedido de moradia" é do morador.
 */
export function InicioDonoPeca() {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-line bg-white p-4 sm:p-6 lg:flex-row lg:items-center" data-testid="inicio-dono-peca">
      <div className="min-w-0 lg:flex-1">
        <h2 className="font-title text-xl font-semibold text-ink">{PECA_NA_VIVA.titulo}</h2>
        <p className="mt-1 text-sm text-muted">{PECA_NA_VIVA.texto}</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <ButtonLink href={PECA_NA_VIVA.principal.href} variant="outline" data-testid="inicio-dono-pedido">
          {PECA_NA_VIVA.principal.rotulo}
        </ButtonLink>
        <ButtonLink href={PECA_NA_VIVA.secundario.href} variant="outline" data-testid="inicio-dono-servico">
          {PECA_NA_VIVA.secundario.rotulo}
        </ButtonLink>
      </div>
    </section>
  );
}

/**
 * E190 (parte 2) — "Hoje": quem entra e quem sai hoje nos imóveis do dono (a mesma informação da Agenda, resumida). Os
 * cartões são os da própria tela (borda, fundo branco, seta), com a foto do morador ou as iniciais; cada um leva à
 * estadia. Sem nada hoje, a seção não existe.
 */
/**
 * E239 (mockup painel-proprietario): o ícone de cada passo — feito: ✓ branco num círculo verde cheio; o passo da vez:
 * prancheta; os que vêm depois: cadeado.
 */
function IconePasso({ estado }: { estado: EstadoPasso }) {
  if (estado === "feito") {
    return (
      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-forest" data-passo-icone="feito" aria-hidden>
        <Check className="h-4 w-4 text-white" strokeWidth={3} />
      </span>
    );
  }
  // RI1: o passo atual sem rascunho ("Não iniciado") leva o mesmo ícone do atual — é por onde se começa.
  const Icone = estado === "agora" || estado === "nao_iniciado" ? ClipboardList : Lock;
  return (
    <span className="grid h-6 w-6 shrink-0 place-items-center" data-passo-icone={estado} aria-hidden>
      <Icone className="h-5 w-5 text-ink/70" />
    </span>
  );
}

function HojeNoInicio({ cartoes }: { cartoes: CartaoHoje[] }) {
  return (
    <section aria-labelledby="inicio-dono-hoje" data-testid="inicio-dono-hoje">
      <h2 id="inicio-dono-hoje" className="mb-3 font-title text-lg font-semibold text-ink">
        Hoje
      </h2>
      {/* E219: no celular, uma coluna que não passa da tela (minmax(0,1fr)) — sem ela, um nome de imóvel longo esticava
          a coluna automática do grid e o cartão estourava a largura. No computador, as 2 colunas de sempre. */}
      <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-6">
        {cartoes.map((c) => (
          <li key={c.id} className="min-w-0">
            <Link
              href={c.href}
              className="flex min-h-11 w-full min-w-0 items-center gap-3 rounded-lg border border-line bg-white p-4 sm:gap-4"
              data-testid="inicio-dono-hoje-cartao"
              data-tipo={c.tipo}
            >
              <Avatar name={c.nome} photoUrl={c.fotoUrl ?? undefined} size={48} className="shrink-0" />
              <span className="min-w-0 flex-1">
                <span className={cn("block text-sm font-semibold", c.tipo === "entrada" ? "text-forest" : "text-ink")} data-testid="inicio-dono-hoje-rotulo">
                  {c.rotulo}
                  {c.horario ? <span className="font-normal text-muted"> · {c.horario}</span> : null}
                </span>
                <span className="block truncate font-title text-base font-semibold text-ink" data-testid="inicio-dono-hoje-nome">
                  {c.nome}
                </span>
                <span className="block truncate text-sm text-muted" data-testid="inicio-dono-hoje-imovel">
                  {c.imovel}
                </span>
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
