"use client";

import { useEffect, useState } from "react";
import Link from "@/components/ui/link";
import { Check, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { BrandImage } from "@/components/brand-image";
import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";
import { getMinhaIntencao, salvarMinhaIntencao } from "@/lib/data/intencao-actions";
import { INTENCOES, ROTULO_INTENCAO, type Intencao } from "@/lib/auth/entrada";
import {
  CARTOES_PRIMEIRO_ACESSO,
  HREF_CANDIDATURA_AVALIADOR,
  TEXTOS_PRIMEIRO_ACESSO,
  destinoDoPrimeiroAcesso,
  type CartaoPrimeiroAcesso,
} from "@/lib/auth/primeiro-acesso";

const DICA: Record<Intencao, string> = {
  morar: "Buscar imóvel mobiliado por meses",
  anunciar: "Anunciar e receber pedidos",
  servicos: "Limpeza, fotos, gestão e outros",
};

function Opcoes({ marcadas, alternar }: { marcadas: Intencao[]; alternar: (i: Intencao) => void }) {
  return (
    <div className="grid gap-3" role="group" aria-label="O que você quer fazer na Viva">
      {INTENCOES.map((i) => {
        const ativa = marcadas.includes(i);
        return (
          <button
            key={i}
            type="button"
            aria-pressed={ativa}
            data-testid={`intencao-${i}`}
            onClick={() => alternar(i)}
            // Cadastro v2, Lote 4 (11/12): a linha de escolha do v2 (Passo 1, Tipo) — canto lg, borda simples, fundo branco;
            // marcada com a borda e o contorno verdes e o visto.
            className={`flex min-h-14 items-center justify-between gap-3 rounded-lg border bg-white px-4 py-3 text-left transition-colors ${
              ativa ? "border-forest outline outline-forest" : "border-line hover:border-ink"
            }`}
          >
            <span>
              <span className="block text-base font-semibold text-ink">{ROTULO_INTENCAO[i]}</span>
              <span className="block text-xs text-muted">{DICA[i]}</span>
            </span>
            {ativa && <Check className="h-5 w-5 shrink-0 text-forest" aria-hidden />}
          </button>
        );
      })}
    </div>
  );
}

/**
 * E1486, peça 1 (mockup mockups-onboarding-primeiro-acesso.html, versão 2): o primeiro acesso em dois cartões, um toque.
 * Tocar no cartão grava a intenção e o modo do painel e segue (morar → a busca na cidade atendida; imóvel → o cadastro na
 * etapa 1). "Agora não" grava a resposta vazia (não pergunta de novo) e vai à busca. Sem cartão de serviços: o avaliador
 * fica num link discreto em baixo. No computador, à esquerda, a foto de boas-vindas e a promessa.
 */
export function EscolhaIntencaoEntrada({ saudacao, hrefBusca }: { saudacao: string; hrefBusca: string }) {
  const T = TEXTOS_PRIMEIRO_ACESSO;
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function concluir(cartao: CartaoPrimeiroAcesso | null) {
    if (salvando) return;
    setSalvando(true);
    setErro(null);
    const alvo = destinoDoPrimeiroAcesso(cartao, hrefBusca);
    const r = await salvarMinhaIntencao(alvo.intencao, alvo.modo).catch(() => ({ ok: false, error: "Não foi possível salvar agora." }));
    if (!r.ok) {
      setErro(r.error ?? "Não foi possível salvar agora.");
      setSalvando(false);
      return;
    }
    window.location.assign(alvo.destino);
  }

  return (
    <div className="grid min-h-screen grid-cols-1 bg-surface-2 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:bg-white" data-testid="tela-intencao">
      <aside className="hidden flex-col gap-8 bg-forest-700 p-8 text-white lg:flex" data-testid="intencao-painel">
        <Logo href="/" light />
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl">
          <BrandImage src="/images/home/home-hero-chegada.webp" alt="Sala mobiliada com luz da manhã e a mala de quem chega para ficar" rounded="rounded-xl" sizes="26rem" treat={false} className="h-full w-full" />
        </div>
        <div>
          <p className="font-title text-2xl font-semibold">{T.boasVindas}</p>
          <p className="mt-3 text-sm leading-relaxed text-white/90">{T.boasVindasTexto}</p>
        </div>
      </aside>

      <section className="flex min-w-0 justify-center px-4 py-6 sm:px-8 lg:items-center lg:py-12">
        <div className="w-full max-w-xl">
          <div className="mb-4 lg:hidden">
            <Logo href="/" />
          </div>
          <span className="inline-flex rounded-full border border-dashed border-forest px-3 py-1 text-xs font-semibold text-forest" data-testid="intencao-selo">
            {T.selo}
          </span>
          <h1 className="mt-3 font-title text-2xl font-semibold text-ink" data-testid="intencao-saudacao">{saudacao}</h1>
          <p className="mt-2 font-semibold text-forest" data-testid="intencao-promessa">{T.promessa}</p>
          <p className="mt-1 text-sm text-muted">{T.pergunta}</p>

          <div className="relative mt-4 aspect-[11/4] w-full overflow-hidden rounded-xl lg:hidden" data-testid="intencao-foto">
            <BrandImage src="/images/home/home-hero-chegada.webp" alt="Sala mobiliada com luz da manhã e a mala de quem chega para ficar" rounded="rounded-xl" sizes="100vw" treat={false} priority className="h-full w-full" />
          </div>

          <div className="mt-4 grid gap-3" role="group" aria-label={T.pergunta}>
            {CARTOES_PRIMEIRO_ACESSO.map((c) => (
              <button
                key={c.chave}
                type="button"
                data-testid={`intencao-${c.chave}`}
                disabled={salvando}
                onClick={() => concluir(c.chave)}
                className="flex flex-col items-center rounded-xl border border-line bg-white px-4 py-6 text-center transition-colors hover:border-forest disabled:opacity-60"
              >
                <IlustracaoViva nome={c.chave === "morar" ? "busca" : "anunciar"} className="h-16 w-20" />
                <span className="mt-2 text-lg font-semibold text-ink">{c.titulo}</span>
                <span className="mt-1 text-sm text-muted">{c.confianca}</span>
                <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-forest">
                  {c.acao} <ChevronRight className="h-4 w-4" aria-hidden />
                </span>
              </button>
            ))}
          </div>

          {erro && (
            <p role="alert" className="mt-4 text-sm text-red-600">
              {erro}
            </p>
          )}

          <div className="mt-4 flex flex-col items-center gap-1 text-center text-sm text-muted">
            <p>{T.mudarDepois}</p>
            <button type="button" data-testid="intencao-agora-nao" disabled={salvando} onClick={() => concluir(null)} className="inline-flex min-h-11 items-center font-semibold text-forest underline underline-offset-4 hover:text-ink">
              {salvando && <Loader2 className="mr-1 h-4 w-4 motion-safe:animate-spin" aria-hidden />}
              {T.agoraNao}
            </button>
            <p>
              {T.avaliadorPergunta}{" "}
              <Link href={HREF_CANDIDATURA_AVALIADOR} className="font-semibold text-forest underline underline-offset-4" data-testid="intencao-avaliador">
                {T.avaliadorLink}
              </Link>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

/** No Perfil (Conta): a mesma escolha, editável. Salvar não mexe em papel nem em permissão. */
export function MinhaIntencao() {
  const [marcadas, setMarcadas] = useState<Intencao[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [ok, setOk] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  // Achado 58: falhou a leitura → nada marcado por padrão que "Salvar" gravaria por cima; avisa e trava o salvar.
  const [falhouLeitura, setFalhouLeitura] = useState(false);

  useEffect(() => {
    let vivo = true;
    getMinhaIntencao()
      .then((v) => vivo && setMarcadas(v ?? []))
      .catch(() => vivo && setFalhouLeitura(true))
      .finally(() => vivo && setCarregando(false));
    return () => {
      vivo = false;
    };
  }, []);

  const alternar = (i: Intencao) => {
    setOk(false);
    setMarcadas((m) => (m.includes(i) ? m.filter((x) => x !== i) : [...m, i]));
  };

  async function salvar() {
    setSalvando(true);
    setErro(null);
    setOk(false);
    const r = await salvarMinhaIntencao(marcadas, null).catch(() => ({ ok: false, error: "Não foi possível salvar agora." }));
    setSalvando(false);
    if (r.ok) setOk(true);
    else setErro(r.error ?? "Não foi possível salvar agora.");
  }

  return (
    <div className="rounded-xl border border-sage-200 p-4" data-testid="minha-intencao">
      <h3 className="font-title text-base font-semibold text-ink">O que você quer fazer na Viva</h3>
      <p className="mt-1 text-sm text-muted">Define o que aparece primeiro no painel. Não muda o que você pode fazer na conta.</p>
      {carregando ? (
        // C6 (Conta): as três opções já ocupam o lugar enquanto a escolha salva chega — sem ícone girando e sem pulo.
        <div className="mt-4 grid gap-3" aria-busy="true" data-testid="minha-intencao-carregando">
          {[0, 1, 2].map((n) => (
            <span key={n} className="block h-14 rounded-lg border border-line bg-surface-2" aria-hidden />
          ))}
        </div>
      ) : falhouLeitura ? (
        <p role="alert" className="mt-3 text-sm text-red-600" data-testid="minha-intencao-falha">
          Não foi possível carregar suas escolhas agora. Recarregue a página para tentar de novo.
        </p>
      ) : (
        <>
          <div className="mt-4">
            <Opcoes marcadas={marcadas} alternar={alternar} />
          </div>
          {erro && (
            <p role="alert" className="mt-3 text-sm text-red-600">
              {erro}
            </p>
          )}
          <div className="mt-4 flex items-center gap-3">
            <Button type="button" variant="secondary" size="sm" onClick={salvar} disabled={salvando} data-testid="minha-intencao-salvar">
              {salvando && <Loader2 className="h-4 w-4 motion-safe:animate-spin" />}
              Salvar
            </Button>
            {ok && <span className="text-sm text-forest">Salvo.</span>}
          </div>
        </>
      )}
    </div>
  );
}
