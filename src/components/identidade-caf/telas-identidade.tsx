"use client";

/*
  E1458 · B. Confirmar a identidade — as 4 telas do mockup 56539943 (aprovado pelo Daniel), só apresentação. Quem decide
  qual mostra é confirmar-identidade.tsx, com a regra pura em src/lib/identidade/confirmar.ts.
  Cada tela: "Voltar", o título, a linha de contexto, um cartão, o primário (um só) e a nota de baixo.
  A captura é o passo hospedado da CAF: nenhuma destas telas abre a câmara nem recebe a foto.
*/
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { TEXTOS_IDENTIDADE } from "@/lib/identidade/confirmar";

const CARTAO = "mt-4 rounded-xl bg-white p-4 ring-1 ring-line";
const SECAO = "mb-2 text-base font-semibold text-ink";
const TEXTO = "text-sm leading-relaxed text-ink";
const NOTA = "mt-3 text-center text-xs leading-relaxed text-muted";
const MIUDO = "mt-2 text-xs leading-relaxed text-muted";
const VOLTAR = "inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-forest";

function Moldura({
  testId,
  voltar,
  titulo,
  contexto,
  children,
}: {
  testId: string;
  voltar: { href: string } | { onClick: () => void };
  titulo: string;
  contexto: string;
  children: ReactNode;
}) {
  const conteudo = (
    <>
      <ArrowLeft className="h-4 w-4" aria-hidden />
      Voltar
    </>
  );
  return (
    <section data-testid={testId} className="mx-auto w-full max-w-md">
      {"href" in voltar ? (
        <Link href={voltar.href} className={VOLTAR} data-testid="id-voltar">
          {conteudo}
        </Link>
      ) : (
        <button type="button" onClick={voltar.onClick} className={VOLTAR} data-testid="id-voltar">
          {conteudo}
        </button>
      )}
      <h1 className="font-title text-2xl font-semibold leading-tight text-ink">{titulo}</h1>
      <p className="mt-1 text-sm text-muted" data-testid="id-contexto">
        {contexto}
      </p>
      {children}
    </section>
  );
}

function Erro({ erro }: { erro: string | null }) {
  if (!erro) return null;
  return (
    <p role="alert" data-testid="id-erro" className="mt-3 text-sm text-red-600">
      {erro}
    </p>
  );
}

/** Duas linhas de texto dentro da moldura, como no mockup. */
const DuasLinhas = ({ l }: { l: readonly [string, string] }) => (
  <>
    {l[0]}
    <br />
    {l[1]}
  </>
);

/** B1 — porquê confirmar. */
export function TelaPorque({ voltarHref, nome, onComecar }: { voltarHref: string; nome: string; onComecar: () => void }) {
  const t = TEXTOS_IDENTIDADE.porque;
  return (
    <Moldura testId="id-porque" voltar={{ href: voltarHref }} titulo={t.titulo} contexto={t.sub(nome)}>
      <div className={CARTAO}>
        <p className={SECAO}>{t.secao}</p>
        <p className={TEXTO}>
          Com a identidade confirmada, pode <b className="font-semibold">fazer perguntas</b> aos proprietários e <b className="font-semibold">pedir para morar</b>. O
          selo aparece no seu perfil, nos pedidos e nas perguntas.
        </p>
        <p className={`mt-2 ${TEXTO}`}>{t.parceira}</p>
      </div>
      <Button type="button" className="mt-4 w-full" onClick={onComecar} data-testid="id-comecar">
        {t.cta}
      </Button>
      <p className={NOTA}>{t.nota}</p>
    </Moldura>
  );
}

/** B2 — a foto do documento (passo 1 de 2). */
export function TelaDocumento({ onVoltar, onTirar, enviando, erro }: { onVoltar: () => void; onTirar: () => void; enviando: boolean; erro: string | null }) {
  const t = TEXTOS_IDENTIDADE.documento;
  return (
    <Moldura testId="id-documento" voltar={{ onClick: onVoltar }} titulo={t.titulo} contexto={t.sub}>
      <div className={CARTAO}>
        <div data-testid="id-moldura-documento" className="rounded-xl border-2 border-dashed border-sage bg-sage-100 px-4 py-6 text-center text-sm text-muted">
          <DuasLinhas l={t.moldura} />
        </div>
        <p className={`mt-3 ${TEXTO}`}>{t.dica}</p>
      </div>
      <Erro erro={erro} />
      <Button type="button" className="mt-4 w-full" onClick={onTirar} data-testid="id-tirar-documento" disabled={enviando}>
        {t.cta}
      </Button>
      <p className={NOTA}>{t.nota}</p>
    </Moldura>
  );
}

/** B3 — a selfie (passo 2 de 2). */
export function TelaSelfie({ onVoltar, onTirar, enviando, erro }: { onVoltar: () => void; onTirar: () => void; enviando: boolean; erro: string | null }) {
  const t = TEXTOS_IDENTIDADE.selfie;
  return (
    <Moldura testId="id-selfie" voltar={{ onClick: onVoltar }} titulo={t.titulo} contexto={t.sub}>
      <div className={CARTAO}>
        <div
          data-testid="id-moldura-rosto"
          className="mx-auto my-2 flex h-48 w-36 items-center justify-center rounded-full border-2 border-dashed border-forest px-4 text-center text-sm text-forest"
        >
          <span>
            <DuasLinhas l={t.moldura} />
          </span>
        </div>
        <p className={`mt-2 ${TEXTO}`}>{t.dica}</p>
        <p className={MIUDO}>{t.quem}</p>
      </div>
      <Erro erro={erro} />
      <Button type="button" className="mt-4 w-full" onClick={onTirar} data-testid="id-tirar-selfie" disabled={enviando}>
        {t.cta}
      </Button>
    </Moldura>
  );
}

/** B4 — o selo ativo. */
export function TelaConfirmada({ voltarHref, nome, quando }: { voltarHref: string; nome: string; quando: string }) {
  const t = TEXTOS_IDENTIDADE.confirmada;
  return (
    <Moldura testId="id-confirmada" voltar={{ href: voltarHref }} titulo={t.titulo} contexto={t.sub(nome, quando)}>
      <div className={CARTAO}>
        <p className={SECAO}>{t.secao}</p>
        <p className={TEXTO}>
          <b className="font-semibold">{t.selo}</b>
        </p>
        <p className={`mt-1 ${TEXTO}`}>{t.onde}</p>
        <div className="mt-3">
          {t.linhas.map(([rotulo, valor], i) => (
            <div key={rotulo} data-testid={`id-linha-${i}`} className="flex justify-between gap-3 border-b border-line py-2 text-sm text-ink last:border-b-0">
              <span>{rotulo}</span>
              <span className="font-semibold">{valor}</span>
            </div>
          ))}
        </div>
        <p className={MIUDO}>{t.aviso}</p>
      </div>
      <ButtonLink href={voltarHref} className="mt-4 w-full" data-testid="id-voltar-fim">
        {t.cta}
      </ButtonLink>
    </Moldura>
  );
}
