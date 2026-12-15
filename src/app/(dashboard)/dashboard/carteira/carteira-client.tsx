"use client";

import { nomeDaFerramenta } from "@/config/ferramentas-dono";

import { ButtonLink } from "@/components/ui/button";
import Link from "next/link";
import { Building2, KeyRound, Wallet, AlertTriangle, CircleDot, CalendarClock, Hourglass } from "lucide-react";
import { PageTitle, Panel, StatCard, EmptyState } from "@/components/dashboard/primitives";
import { FORMULAS_CARTEIRA, indicadoresCarteira, type ItemCarteira, type SituacaoCarteira } from "@/lib/carteira-dono";
import { addDiasISO } from "@/lib/contrato-blocos";
import { useDashDemo, useDemoMode, DemoBadge } from "@/lib/demo/demo-mode";
import { useExemplos } from "@/lib/demo/usar-exemplos";
import { dataBR, formatBRL } from "@/lib/utils";
import { ROTULO_MENSAL } from "@/lib/precos";
import { HREF_RENOVAR } from "@/lib/estadia/renovacao";
import { GraficoMeses } from "@/components/ferramentas/graficos";
import type { MesDoGrafico } from "@/lib/ferramentas/dia-a-dia";
import {
  cabecaDaCarteira,
  NOTA_FONTE_CARTEIRA,
  NOTA_RENOVACAO_CARTEIRA,
  subtituloDaCarteira,
  vencimentosAChegar,
  type NumeroDaCabeca,
  type VencimentoAChegar,
} from "@/lib/ferramentas/carteira-tela";

/**
 * Análise da carteira (complemento do prompt 27, item 8). A fonte é o BANCO (getCarteiraDoDono, lida no servidor e
 * recebida em `itens`). Só o modo demonstração do admin troca a fonte pelo seed em memória — as duas nunca se misturam.
 */
export function CarteiraClient({ itens, seisMeses }: { itens: ItemCarteira[]; seisMeses: MesDoGrafico[] | null }) {
  const demo = useDashDemo();
  const { on: adminDemo } = useDemoMode();
  // E980: os exemplos chegam sob demanda (só com a demonstração ligada).
  const exemplos = useExemplos(demo);
  const fonte: ItemCarteira[] = demo ? (exemplos?.DEMO_PORTFOLIO ?? []) : itens;

  if (fonte.length === 0) {
    return (
      <>
        <PageTitle title={nomeDaFerramenta("/dashboard/carteira")} subtitle="Ocupação, valor mensal e vencimentos de todos os seus imóveis ativos." />
        <EmptyState
          ilustracao="anunciar"
          title="Sua carteira está vazia"
          text="Quando você tiver imóveis ativos, a visão consolidada — ocupação, valor mensal e vencimentos — aparece aqui." action={<ButtonLink href="/dashboard/imoveis/novo" variant="secondary" size="sm">Anunciar um imóvel</ButtonLink>} />
      </>
    );
  }

  const m = indicadoresCarteira(fonte);
  const vagos = fonte.filter((i) => i.situacao === "vago");
  // E1471 F6+, tela 12: na demonstração do admin os 6 meses não vêm do banco — a receita fica "—", nunca inventada.
  const meses = demo ? null : seisMeses;
  const cabeca = cabecaDaCarteira(fonte, meses);
  const aChegar = vencimentosAChegar(fonte);

  return (
    <div data-testid="carteira-analise">
      <PageTitle
        title={nomeDaFerramenta("/dashboard/carteira")}
        subtitle={subtituloDaCarteira(m.ativos)}
        subtituloDaTela={subtituloDaCarteira(m.ativos)}
        action={adminDemo ? <DemoBadge /> : undefined}
      />

      {/* E1471 F6+, tela 12 do mockup: os 4 números da cabeça. */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" data-testid="carteira-cabeca">
        {cabeca.map((n) => (
          <NumeroCabeca key={n.chave} n={n} valorBruto={n.chave === "ocupacao" ? m.ocupacaoPct : n.chave === "ativos" ? m.ativos : undefined} />
        ))}
      </div>

      <div className="mt-6">
        {meses ? (
          <GraficoMeses
            meses={meses}
            titulo="Receita dos últimos 6 meses"
            texto="Os aluguéis registrados nas suas casas ativas em cada mês, pela data do pagamento. A caução não entra."
            testid="carteira-seis-meses"
            destaque={meses[meses.length - 1]?.mes}
          />
        ) : (
          <p data-cartao className="rounded-xl border border-line bg-white p-4 text-sm text-muted" role="status" data-testid="carteira-seis-meses-indisponivel">
            Não conseguimos ler os pagamentos dos seus contratos agora, então a receita dos 6 meses não aparece. Tente de novo em instantes.
          </p>
        )}
        <p className="mt-2 text-xs text-muted" data-testid="carteira-nota-fonte">{NOTA_FONTE_CARTEIRA}</p>
      </div>

      <Panel title="Vencimentos a chegar" className="mt-6">
        {aChegar.length === 0 ? (
          <p className="text-sm text-muted" data-testid="carteira-a-chegar-vazio">Nenhum contrato termina nos próximos 90 dias.</p>
        ) : (
          <ul className="divide-y divide-line" data-testid="carteira-a-chegar">
            {aChegar.map((v) => (
              <LinhaAChegar key={v.propertyId} v={v} />
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-muted" data-testid="carteira-nota-renovacao">{NOTA_RENOVACAO_CARTEIRA}</p>
      </Panel>

      {/* O detalhe de antes continua abaixo da cabeça do mockup: as situações, as fórmulas, os vagos e a tabela. */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div data-testid="carteira-ind-reservados" data-valor={m.reservados}>
          <StatCard label="Reservados" value={m.reservados} icon={Hourglass} hint="Aguardando assinatura ou 1º pagamento" />
        </div>
        <div data-testid="carteira-ind-vagos" data-valor={m.vagos}>
          <StatCard label="Vagos" value={m.vagos} icon={KeyRound} />
        </div>
        <div data-testid="carteira-ind-receita" data-valor={m.receitaVigencia}>
          <StatCard label="Receita mensal em vigência" value={formatBRL(m.receitaVigencia)} icon={Wallet} />
        </div>
        <div data-testid="carteira-ind-a-comecar" data-valor={m.contratadaAComecar}>
          <StatCard label="Contratada a começar" value={formatBRL(m.contratadaAComecar)} icon={CalendarClock} />
        </div>
      </div>

      <Panel title="Como calculamos" className="mt-6">
        <ul className="space-y-2 text-sm text-ink" data-testid="carteira-formulas">
          {Object.values(FORMULAS_CARTEIRA).map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </Panel>

      <Panel title="Vagos" className="mt-6">
        {vagos.length === 0 ? (
          <p className="text-sm text-muted">Nenhum imóvel vago.</p>
        ) : (
          <ul className="space-y-3" data-testid="carteira-vagos">
            {vagos.map((i) => (
              <li key={i.propertyId} className="flex flex-wrap items-center justify-between gap-2 text-sm" data-testid="carteira-vago">
                <span className="min-w-0">
                  <span className="block font-medium text-ink">{i.titulo}</span>
                  <span className="text-xs text-muted">{i.bairro}</span>
                </span>
                <Link
                  href={`/dashboard/pedidos-cidade?imovel=${i.propertyId}`}
                  className="alvo-toque font-medium text-forest underline"
                  data-testid="carteira-pedidos-compativeis"
                >
                  Ver pedidos compatíveis
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {m.vence30.length > 0 && (
        <div className="mt-6 rounded-xl border border-champagne bg-champagne/10 p-4">
          <h2 className="flex items-center gap-2 font-title text-sm font-semibold text-ink">
            <AlertTriangle className="h-4 w-4 text-champagne" /> Atenção
          </h2>
          <p className="mt-2 text-sm text-ink">
            {m.vence30.length === 1 ? "1 contrato termina" : `${m.vence30.length} contratos terminam`} em até 30 dias. Prepare a renovação ou anuncie a disponibilidade.
          </p>
        </div>
      )}

      <Panel title="Imóveis" className="mt-6">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm" data-testid="carteira-tabela">
            <thead>
              <tr className="border-b border-sage-200 text-left text-muted">
                <th className="pb-2 font-medium">Imóvel</th>
                <th className="pb-2 font-medium">Situação</th>
                <th className="pb-2 font-medium">Morador</th>
                <th className="pb-2 text-right font-medium">{ROTULO_MENSAL}</th>
                <th className="pb-2 font-medium">Início</th>
                <th className="pb-2 font-medium">Fim</th>
                <th className="pb-2 font-medium">Contrato</th>
              </tr>
            </thead>
            <tbody>
              {fonte.map((i) => (
                <tr
                  key={i.propertyId}
                  className="border-b border-sage-200/60 last:border-0"
                  data-testid="carteira-linha"
                  data-situacao={i.situacao}
                  data-imovel={i.propertyId}
                >
                  <td className="py-3">
                    <p className="font-medium text-ink">{i.titulo}</p>
                    <p className="text-xs text-muted">{i.bairro}</p>
                  </td>
                  <td className="py-3">
                    <Situacao s={i.situacao} />
                    {i.selo && (
                      <span className="mt-1 block text-xs text-muted" data-testid="carteira-selo">
                        {i.selo}
                      </span>
                    )}
                    {(i.proximos ?? []).map((p) => (
                      <span key={p.contratoId} className="mt-1 block text-xs font-medium text-forest" data-testid="carteira-proximo" data-contrato={p.contratoId}>
                        Próximo morador a partir de {p.inicio ? dataBR(p.inicio) : "—"}
                        {p.morador ? ` · ${p.morador}` : ""} ·{" "}
                        <Link href={`/dashboard/contratos/${p.contratoId}`} className="underline">
                          {p.contratoNumero}
                        </Link>
                      </span>
                    ))}
                  </td>
                  <td className="py-3 text-ink">{i.morador ?? "—"}</td>
                  <td className="py-3 text-right text-ink">{i.valorMensal > 0 ? formatBRL(i.valorMensal) : "—"}</td>
                  <td className="py-3 text-ink" data-testid="carteira-inicio">{i.inicio ? dataBR(i.inicio) : "—"}</td>
                  <td className="py-3 text-ink" data-testid="carteira-fim">
                    {/* E1089: `i.fim` é a última noite; a coluna mostra a saída (o dia seguinte). */}
                    {i.fim ? dataBR(addDiasISO(i.fim, 1)) : "—"}
                    {i.diasAteFim != null && i.diasAteFim >= 0 && <span className="block text-xs text-muted">em {i.diasAteFim + 1} dias</span>}
                  </td>
                  <td className="py-3">
                    {i.contratoId ? (
                      <Link href={`/dashboard/contratos/${i.contratoId}`} className="font-medium text-forest underline" data-testid="carteira-contrato">
                        {i.contratoNumero}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

const ROTULO: Record<SituacaoCarteira, string> = { ocupado: "Ocupado", reservado: "Reservado", vago: "Vago" };
const COR: Record<SituacaoCarteira, string> = {
  ocupado: "bg-sage-100 text-forest",
  reservado: "bg-amber-50 text-amber-800",
  vago: "bg-red-50 text-red-700",
};

function Situacao({ s }: { s: SituacaoCarteira }) {
  return <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${COR[s]}`}>{ROTULO[s]}</span>;
}

const ICONE: Record<NumeroDaCabeca["chave"], typeof Wallet> = { "receita-mes": Wallet, ocupacao: CircleDot, ativos: Building2, proximo: CalendarClock };
const TESTID: Record<NumeroDaCabeca["chave"], string> = {
  "receita-mes": "carteira-ind-receita-mes",
  ocupacao: "carteira-ind-ocupacao",
  ativos: "carteira-ind-ativos",
  proximo: "carteira-ind-proximo",
};

function NumeroCabeca({ n, valorBruto }: { n: NumeroDaCabeca; valorBruto?: number }) {
  return (
    <div data-testid={TESTID[n.chave]} data-valor={valorBruto ?? n.valor}>
      <StatCard label={n.rotulo} value={n.valor} icon={ICONE[n.chave]} hint={n.dica} />
    </div>
  );
}

const PONTO: Record<VencimentoAChegar["tom"], string> = { urgente: "bg-red-500", atencao: "bg-champagne", calmo: "bg-sage" };

function LinhaAChegar({ v }: { v: VencimentoAChegar }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-sm" data-testid="carteira-vencimento" data-tom={v.tom}>
      <span className="min-w-0">
        <span className="flex items-center gap-2 font-medium text-ink">
          <span className={`h-2 w-2 shrink-0 rounded-full ${PONTO[v.tom]}`} aria-hidden /> {v.titulo}
        </span>
        {v.contrato && v.contratoId && (
          <span className="block text-xs text-muted">
            contrato{" "}
            <Link href={`/dashboard/contratos/${v.contratoId}`} className="underline">
              {v.contrato}
            </Link>{" "}
            ·{" "}
            <Link href={HREF_RENOVAR(v.contratoId)} className="font-medium text-forest underline" data-testid="carteira-preparar-renovacao">
              Preparar renovação
            </Link>
          </span>
        )}
      </span>
      <span className="font-semibold tabular-nums text-ink" data-testid="carteira-vencimento-dias">{v.dias}</span>
    </li>
  );
}
