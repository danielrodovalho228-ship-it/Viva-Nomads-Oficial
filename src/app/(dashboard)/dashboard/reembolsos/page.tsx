"use client";

import { CampoData } from "@/components/ui/campo-data";
import { hojeEmBrasilia } from "@/lib/datas-brasilia";
import { CampoReais } from "@/components/ui/campo-reais";
import { useMemo, useState } from "react";
import {
  Plus,
  Trash2,
  BellRing,
  FileCheck2,
  AlertTriangle,
  Lock,
  CheckCircle2,
} from "lucide-react";
import { PageTitle, Panel, EmptyState } from "@/components/dashboard/primitives";
import { Button, ButtonLink } from "@/components/ui/button";
import { PlatformLegalNotice } from "@/components/legal-notice";
import { useDashDemo } from "@/lib/demo/demo-mode";
import {
  calcularReembolso,
  totalDescontos,
  PRAZO_REEMBOLSO_DIAS,
  prazoLimiteDoReembolso,
  type DescontoReembolso,
  type StatusReembolso,
} from "@/lib/caucao";
import { formatBRL } from "@/lib/utils";
import { CAUCAO_PRAZOS_ATIVA } from "@/lib/flags";
import { CORPO_DA_TELA_REAL, FAIXA_DO_EXEMPLO, SUBTITULO_DA_TELA_REAL } from "@/lib/caucao/simulador-textos";

// Locação encerrada (mock — viria do contrato/fechamento). A caução está em
// poupança da caução (art. 38, §2º); a plataforma só documenta o reembolso.
const LOCACAO = {
  contrato: "VN-CT-2026-0042", // consistency-ignore: dado de demonstração (ReembolsoPreview)
  inquilino: "Ana Carvalho", // consistency-ignore: persona de demonstração (ReembolsoPreview)
  imovel: "Imóvel mobiliado · Centro",
  caucao: 1800,
};

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between py-1">
      <span className="text-muted">{label}</span>
      <span className={strong ? "font-title font-semibold text-forest" : "font-medium text-ink"}>
        {value}
      </span>
    </div>
  );
}

/**
 * Reembolso da caução (fronteira demo/real). O fluxo abaixo usa uma locação
 * encerrada de EXEMPLO (contrato e inquilino fictícios), então só renderiza no
 * MODO DEMONSTRAÇÃO. Conta real vê o estado honesto — o reembolso abre a partir
 * de uma locação encerrada de verdade, sem dado fictício.
 */
export default function ReembolsosPage() {
  const demo = useDashDemo();
  return demo ? <ReembolsoPreview /> : <ReembolsoReal />;
}

function ReembolsoReal() {
  return (
    <div className="w-full">
      <PageTitle
        title="Reembolso da caução"
        subtitle={SUBTITULO_DA_TELA_REAL}
      />
      <EmptyState
        icon={FileCheck2}
        title="A devolução da caução fica no contrato"
        text={
          CAUCAO_PRAZOS_ATIVA
            ? CORPO_DA_TELA_REAL
            : "Quando a locação termina, registre a devolução em Contratos & blocos. O morador confirma, e o termo de devolução em PDF vai para os dois. O pagamento é feito pelo locador; a plataforma nunca movimenta o valor."
        }
        action={
          <ButtonLink href="/dashboard/contratos" variant="primary">
            Ver contratos e locações
          </ButtonLink>
        }
      />
      <div className="mt-4">
        <PlatformLegalNotice />
      </div>
    </div>
  );
}

function ReembolsoPreview() {
  // Fluxo 100% de DOCUMENTAÇÃO. A plataforma nunca movimenta o valor.
  const [descontos, setDescontos] = useState<DescontoReembolso[]>([]);
  const [motivo, setMotivo] = useState("");
  const [valor, setValor] = useState<number>(0);
  const [evidencia, setEvidencia] = useState("");
  const [prazoLimite, setPrazoLimite] = useState<string | null>(null);
  // E707: com a trava dos prazos ligada, o teto de 30 dias conta do check-out confirmado (informado aqui).
  const [checkout, setCheckout] = useState("");
  const [status, setStatus] = useState<StatusReembolso>("pendente");

  const totalDesc = useMemo(() => totalDescontos(descontos), [descontos]);
  const valorDevolver = useMemo(
    () => calcularReembolso(LOCACAO.caucao, descontos),
    [descontos]
  );

  function addDesconto() {
    if (!motivo.trim() || valor <= 0) return;
    setDescontos((d) => [...d, { motivo: motivo.trim(), valor, evidencia: evidencia.trim() || null }]);
    setMotivo("");
    setValor(0);
    setEvidencia("");
  }
  function removeDesconto(i: number) {
    setDescontos((d) => d.filter((_, idx) => idx !== i));
  }

  function notificarERegistrarPrazo() {
    // Sem a trava: 30 dias a partir de hoje (como antes). Com ela: teto externo do check-out informado.
    const hojeISO = hojeEmBrasilia();
    const limite = prazoLimiteDoReembolso({ prazosAtivos: CAUCAO_PRAZOS_ATIVA, hoje: hojeISO, checkout });
    setPrazoLimite(limite ? limite.split("-").reverse().join("/") : null);
  }
  function gerarComprovante() {
    setStatus("registrado"); // só marca o status e guarda a prova — não paga
  }

  return (
    <div>
      <PageTitle
        title="Reembolso da caução"
        subtitle="A plataforma calcula, notifica e documenta. O pagamento é feito pelo locador — a plataforma nunca movimenta o valor."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          {/* Contexto da locação */}
          <Panel>
            <div className="rounded-xl bg-surface-2 p-4 text-sm">
              <Row label="Contrato" value={LOCACAO.contrato} />
              <Row label="Morador" value={LOCACAO.inquilino} />
              <Row label="Imóvel" value={LOCACAO.imovel} />
              <Row label="Caução (devolvida no fim)" value={formatBRL(LOCACAO.caucao)} />
            </div>
          </Panel>

          {/* a) Comparação com a entrada (a conferência com fotos está por vir) */}
          <Panel title="1. Compare com o estado de entrada">
            <p className="text-sm text-muted">
              Compare o estado do imóvel com o registrado no início da locação — é o que
              fundamenta eventuais descontos. A conferência de entrada e saída com fotos e itens está{" "}
              <strong className="text-ink">em estruturação</strong>; por ora, anexe as evidências
              em cada desconto abaixo.
            </p>
          </Panel>

          {/* b) Descontos comprovados */}
          <Panel title="2. Descontos comprovados (danos/pendências)">
            <p className="text-sm text-muted">
              Cada desconto precisa de motivo, valor e evidência. Sem desconto, a caução volta
              integral.
            </p>

            {descontos.length > 0 && (
              <ul className="mt-3 space-y-2">
                {descontos.map((d, i) => (
                  <li
                    key={i}
                    className="flex items-center justify-between gap-3 rounded-xl border border-sage-200 px-3 py-2 text-sm"
                  >
                    <span className="min-w-0">
                      <span className="font-medium text-ink">{d.motivo}</span>{" "}
                      <span className="text-muted">
                        · {d.evidencia ? `evidência: ${d.evidencia}` : "sem evidência anexada"}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3">
                      <span className="font-medium text-ink">− {formatBRL(d.valor)}</span>
                      <button
                        type="button"
                        onClick={() => removeDesconto(i)}
                        aria-label="Remover desconto"
                        className="text-muted hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {/* Varredura 768 (passada 15): 2 colunas a partir do tablet (com 4, os campos não encolhiam e o "Adicionar" saía da tela). */}
            <div className="mt-3 grid gap-2 sm:grid-cols-2" data-testid="reembolso-linha-desconto">
              <input
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Motivo (ex.: reparo de parede)"
                className="h-11 min-w-0 rounded-lg border border-sage-200 px-3 py-2 text-sm outline-none focus:border-sage"
              />
              <CampoReais
                semPrefixo
                centavos
                value={valor || null}
                onChange={(v) => setValor(v ?? 0)}
                placeholder="Valor (R$)"
                ariaLabel="Valor (R$)"
                className="w-full h-11 min-w-0 rounded-lg border border-sage-200 px-3 py-2 text-sm outline-none focus:border-sage"
              />
              <input
                value={evidencia}
                onChange={(e) => setEvidencia(e.target.value)}
                placeholder="Evidência (arquivo/foto)"
                className="h-11 min-w-0 rounded-lg border border-sage-200 px-3 py-2 text-sm outline-none focus:border-sage"
              />
              <Button variant="outline" className="h-11" onClick={addDesconto} disabled={!motivo.trim() || valor <= 0}>
                <Plus className="h-4 w-4" /> Adicionar
              </Button>
            </div>

            {/* Detalhamento (locador e inquilino veem a mesma conta), com a legenda do exemplo colada por cima (E1261 PR 4: lote 34,
                saída 2; lote 37, dúvida 3). */}
            <p data-testid="reembolso-faixa-exemplo" className="mt-4 rounded-t-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800">
              {FAIXA_DO_EXEMPLO}
            </p>
            <div data-testid="reembolso-quadro-exemplo" className="rounded-b-xl bg-surface-2 p-4 text-sm">
              <Row label="Caução" value={formatBRL(LOCACAO.caucao)} />
              <Row label="Descontos comprovados" value={`− ${formatBRL(totalDesc)}`} />
              <div className="mt-1 border-t border-sage-200 pt-1">
                <Row label="Valor a devolver" value={formatBRL(valorDevolver)} strong />
              </div>
            </div>
          </Panel>

          {/* c) Notificar + prazo + comprovante */}
          <Panel title="3. Notificar, registrar prazo e gerar comprovante">
            <p className="text-sm text-muted">
              {CAUCAO_PRAZOS_ATIVA
                ? `A plataforma notifica as partes, registra o prazo e gera o comprovante. Parecer sem desconto, ou silêncio no 7º dia, deixa a devolução devida de imediato; os ${PRAZO_REEMBOLSO_DIAS} dias contados do check-out são só o teto externo.`
                : `A plataforma notifica as partes, registra o prazo legal (devolução em até ${PRAZO_REEMBOLSO_DIAS} dias após a entrega das chaves) e gera o comprovante.`}
            </p>
            {CAUCAO_PRAZOS_ATIVA && (
              <label className="mt-3 block text-sm font-medium text-ink">
                Data do check-out
                <CampoData value={checkout} onChange={(e) => setCheckout(e.target.value)} aria-label="Data do check-out" data-testid="reembolso-checkout" className="mt-1 block w-full max-w-xs rounded-lg border border-line bg-white px-3 py-2 text-ink" />
              </label>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="outline" onClick={notificarERegistrarPrazo}>
                <BellRing className="h-4 w-4" /> Notificar as partes
              </Button>
              <Button
                variant="gold"
                onClick={gerarComprovante}
                disabled={!prazoLimite || status === "registrado"}
              >
                <FileCheck2 className="h-4 w-4" /> Gerar comprovante (exemplo)
              </Button>
            </div>
            {prazoLimite && (
              <p className="mt-3 text-sm text-muted">
                Prazo limite de devolução: <strong className="text-ink">{prazoLimite}</strong>.
              </p>
            )}
          </Panel>

          {/* d) Status + quem paga */}
          {status === "registrado" && (
            <Panel>
              <div className="flex items-center gap-2 rounded-xl bg-sage-100 px-4 py-3 text-sm text-forest">
                <CheckCircle2 className="h-5 w-5" /> Exemplo registrado. Na conta real, o termo de devolução em PDF sai quando o morador confirma, em Contratos &amp; blocos.
              </div>
              <p className="mt-3 flex items-start gap-2 text-sm text-muted">
                <Lock className="mt-1 h-4 w-4 shrink-0" />O pagamento de{" "}
                <strong className="text-ink">{formatBRL(valorDevolver)}</strong> é feito pelo{" "}
                <strong className="text-ink">locador</strong>, da poupança da caução direto ao
                morador. A plataforma <strong className="text-ink">não transfere valores</strong>{" "}
                — apenas marca o status e guarda a prova.
              </p>
            </Panel>
          )}
        </div>

        {/* Coluna lateral: avisos honestos */}
        <aside className="space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            <p className="flex items-center gap-2 font-medium">
              <AlertTriangle className="h-4 w-4" /> Atenção ao prazo
            </p>
            <p className="mt-1">
              A devolução em atraso pode gerar, por lei, devolução em <strong>dobro</strong> ao
              morador. A responsabilidade é do locador, não da plataforma.
            </p>
          </div>
          <PlatformLegalNotice />
        </aside>
      </div>
    </div>
  );
}
