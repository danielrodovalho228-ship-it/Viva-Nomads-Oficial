"use client";

/*
  E1458 · A. O pagamento com Pix — as 5 telas do mockup 56539943 (aprovado pelo Daniel), só apresentação. Quem decide
  qual mostra é o estado do servidor (pagamento-pix.tsx, com a regra pura em src/lib/pix-morador/pix.ts).
  Cada tela: "Voltar", o título, a linha de contexto, um cartão, o primário (um só) e a nota de baixo.
*/
import Link from "@/components/ui/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TEXTOS_PIX, brlPix, textoDoDocumento, type ItemPago } from "@/lib/pix-morador/pix";

const CARTAO = "mt-4 rounded-xl bg-white p-4 ring-1 ring-line";
const SECAO = "mb-2 text-base font-semibold text-ink";
const NOTA = "mt-3 text-center text-xs leading-relaxed text-muted";

function Moldura({ testId, voltarHref, titulo, contexto, children }: { testId: string; voltarHref: string; titulo: string; contexto: ReactNode; children: ReactNode }) {
  return (
    <section data-testid={testId} className="mx-auto w-full max-w-md">
      <Link href={voltarHref} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-forest" data-testid="pix-voltar">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Voltar
      </Link>
      <h1 className="font-title text-2xl font-semibold leading-tight text-ink">{titulo}</h1>
      <p className="mt-1 text-sm text-muted" data-testid="pix-contexto">
        {contexto}
      </p>
      {children}
    </section>
  );
}

function Erro({ erro }: { erro: string | null }) {
  if (!erro) return null;
  return (
    <p role="alert" data-testid="pix-erro" className="mt-3 text-sm text-red-600">
      {erro}
    </p>
  );
}

export type FormaPagamento = "pix" | "cartao";

/** A1 — escolher como pagar. */
export function TelaEscolherForma({
  voltarHref,
  contrato,
  valor,
  forma,
  onForma,
  onContinuar,
  enviando,
  erro,
}: {
  voltarHref: string;
  contrato: string;
  valor: number;
  forma: FormaPagamento;
  onForma: (f: FormaPagamento) => void;
  onContinuar: () => void;
  enviando: boolean;
  erro: string | null;
}) {
  const t = TEXTOS_PIX.escolher;
  const opcao = (f: FormaPagamento, nome: string, texto: string) => (
    <button
      type="button"
      role="radio"
      aria-checked={forma === f}
      data-testid={`pix-forma-${f}`}
      onClick={() => onForma(f)}
      className={cn(
        "mt-2 flex min-h-13 w-full items-center gap-3 rounded-xl border px-3 py-3 text-left",
        forma === f ? "border-2 border-forest bg-sage-100" : "border-line bg-white",
      )}
    >
      <b className="text-base text-ink">{nome}</b>
      <span className="text-sm text-muted">{texto}</span>
    </button>
  );
  return (
    <Moldura testId="pix-escolher" voltarHref={voltarHref} titulo={t.titulo} contexto={t.sub(contrato, valor)}>
      <div className={CARTAO}>
        <p className={SECAO} id="pix-forma-rotulo">
          {t.rotulo}
        </p>
        <div role="radiogroup" aria-labelledby="pix-forma-rotulo">
          {opcao("pix", t.pixNome, t.pix)}
          {opcao("cartao", t.cartaoNome, t.cartao)}
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted">{t.aviso}</p>
      </div>
      {forma === "cartao" && (
        <p className="mt-3 text-sm text-muted" data-testid="pix-cartao-indisponivel">
          {t.cartaoIndisponivel}
        </p>
      )}
      <Erro erro={erro} />
      <Button type="button" className="mt-4 w-full" onClick={onContinuar} data-testid="pix-continuar" disabled={enviando || forma !== "pix"}>
        {forma === "pix" ? t.continuar : t.continuarCartao}
      </Button>
    </Moldura>
  );
}

/** A2 — o código Pix, com o tempo a contar. */
export function TelaCodigoPix({
  voltarHref,
  valor,
  relogio,
  payload,
  qr,
  onCopiar,
  copiado,
}: {
  voltarHref: string;
  valor: number;
  relogio: string;
  payload: string;
  qr: string | null;
  onCopiar: () => void;
  copiado: boolean;
}) {
  const t = TEXTOS_PIX.codigo;
  return (
    <Moldura
      testId="pix-codigo"
      voltarHref={voltarHref}
      titulo={t.titulo}
      contexto={
        <>
          {`${brlPix(valor)} · o código expira em `}
          <b data-testid="pix-relogio" className="tabular-nums text-ink">
            {relogio}
          </b>
        </>
      }
    >
      <div className={cn(CARTAO, "text-center")}>
        <p className={cn(SECAO, "text-left")}>{t.camera}</p>
        {qr && (
          // eslint-disable-next-line @next/next/no-img-element -- QR gerado pelo servidor (data URL), sem otimização a fazer
          <img src={qr} alt="QR Code do Pix" width={170} height={170} data-testid="pix-qr" className="mx-auto my-2 h-[170px] w-[170px] rounded-lg border-2 border-ink bg-white p-2" />
        )}
        <p className="mt-2 text-xs text-muted">{t.copieECole}</p>
        <p data-testid="pix-copia-e-cola" className="mt-2 break-all rounded-lg bg-surface-2 px-3 py-2 text-left font-mono text-[11px] text-ink">
          {payload}
        </p>
        <Button type="button" variant="secondary" className="mt-3 w-full" onClick={onCopiar} data-testid="pix-copiar">
          {t.copiar}
        </Button>
        {copiado && (
          <p role="status" className="mt-2 text-xs font-semibold text-forest" data-testid="pix-copiado">
            {t.copiado}
          </p>
        )}
      </div>
      <p className={NOTA} aria-live="polite">
        {t.mudaSozinha}
      </p>
    </Moldura>
  );
}

/** A3 — à espera da confirmação do banco. */
export function TelaEsperaPix({ voltarHref, valor, contrato, contratoHref }: { voltarHref: string; valor: number; contrato: string; contratoHref: string }) {
  const t = TEXTOS_PIX.espera;
  return (
    <Moldura testId="pix-espera" voltarHref={voltarHref} titulo={t.titulo} contexto={t.sub(valor, contrato)}>
      <div className={cn(CARTAO, "text-center")} role="status">
        <div data-testid="pix-girando" aria-hidden="true" className="mx-auto my-2 h-11 w-11 rounded-full border-4 border-line border-t-forest motion-safe:animate-spin" />
        <p className="text-sm text-ink">
          <b>{t.destaque}</b>
        </p>
        <p className="mt-2 text-xs leading-relaxed text-muted">{t.texto}</p>
      </div>
      <ButtonLink href={contratoHref} variant="secondary" className="mt-4 w-full" data-testid="pix-voltar-contrato">
        {t.voltar}
      </ButtonLink>
    </Moldura>
  );
}

/** A4 — confirmado, com o que foi pago. */
export function TelaPixConfirmado({
  voltarHref,
  quando,
  itens,
  total,
  caucao,
  instrucoesHref,
}: {
  voltarHref: string;
  quando: string;
  itens: ItemPago[];
  total: number;
  caucao: number;
  instrucoesHref: string;
}) {
  const t = TEXTOS_PIX.confirmado;
  const linha = (testId: string, rotulo: string, valor: number, total = false) => (
    <div key={testId} data-testid={testId} className={cn("flex justify-between gap-3 border-b border-line py-2 text-sm text-ink last:border-b-0", total && "font-semibold")}>
      <span>{rotulo}</span>
      <span className="tabular-nums">{brlPix(valor)}</span>
    </div>
  );
  return (
    <Moldura testId="pix-confirmado" voltarHref={voltarHref} titulo={t.titulo} contexto={t.sub(quando)}>
      <div className={CARTAO}>
        <p className={SECAO}>{t.oQue}</p>
        {itens.map((i) => linha(`pix-linha-${i.chave}`, i.rotulo, i.valor))}
        {linha("pix-linha-total", t.total, total, true)}
        <p className="mt-2 text-xs leading-relaxed text-muted" data-testid="pix-documento">
          {textoDoDocumento(caucao)}
        </p>
      </div>
      <ButtonLink href={instrucoesHref} className="mt-4 w-full" data-testid="pix-instrucoes">
        {t.instrucoes}
      </ButtonLink>
    </Moldura>
  );
}

/** A5 — o código expirou: nada cobrado, a casa continua à espera. */
export function TelaPixExpirado({
  voltarHref,
  valor,
  contrato,
  onGerar,
  enviando,
  erro,
}: {
  voltarHref: string;
  valor: number;
  contrato: string;
  onGerar: () => void;
  enviando: boolean;
  erro: string | null;
}) {
  const t = TEXTOS_PIX.expirado;
  return (
    <Moldura testId="pix-expirado" voltarHref={voltarHref} titulo={t.titulo} contexto={TEXTOS_PIX.espera.sub(valor, contrato)}>
      <div className={CARTAO}>
        <p className={SECAO}>{t.nada}</p>
        <p className="text-sm leading-relaxed text-ink">{t.texto}</p>
        <p className="mt-2 text-sm leading-relaxed text-ink">{t.quando}</p>
      </div>
      <Erro erro={erro} />
      <Button type="button" className="mt-4 w-full" onClick={onGerar} data-testid="pix-gerar-novo" disabled={enviando}>
        {t.gerar}
      </Button>
      <p className={NOTA}>{t.devolve}</p>
    </Moldura>
  );
}
