"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { apagarMinhaConta, enviarCodigoParaApagar, situacaoParaApagar, type SituacaoApagar } from "@/lib/data/apagar-conta-actions";
import { LISTAS, MSG_PENDENCIAS, MSG_SEM_CONEXAO, PALAVRA_CONFIRMACAO, TEXTO_ANTES_DE_APAGAR, TEXTO_PODE_VOLTAR, type ItemPendencia } from "@/lib/conta/apagar-conta";
import { MotivoDaSaida } from "@/components/account/motivo-da-saida";
import { normalizarCodigo, TEXTO_VALIDADE_CODIGO } from "@/lib/seguranca/codigo-acesso";
import { sairDeFacto } from "@/lib/sessao/terminar-sessao";

/*
  E1349 (ORDEM-DUET-1986) — Conta › Privacidade › Apagar minha conta. A MESMA tela no site e no app (D12): sem ramo do
  modo app. Mostra o que se apaga, o que fica e o que fica guardado; as pendências (§2) com o link de cada uma; a conta da
  equipe recusada. Para confirmar: escrever APAGAR e o código novo enviado ao e-mail. Textos novos: PROPOSTA DE TEXTO.
*/
export function ApagarConta() {
  const [s, setS] = useState<SituacaoApagar | null>(null);
  const [pend, setPend] = useState<ItemPendencia[] | null>(null);
  const [enviado, setEnviado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [palavra, setPalavra] = useState("");
  const [codigo, setCodigo] = useState("");
  // E1352: o motivo opcional (nada selecionado).
  const [motivo, setMotivo] = useState<string | null>(null);
  const [apagando, setApagando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState(false);

  useEffect(() => {
    let vivo = true;
    situacaoParaApagar()
      .then((r) => vivo && setS(r))
      .catch(() => vivo && setS({ estado: "falhou" }));
    return () => {
      vivo = false;
    };
  }, []);

  async function enviar() {
    setEnviando(true);
    setErro(null);
    const r = await enviarCodigoParaApagar().catch(() => ({ ok: false, erro: "Sem conexão. Tente de novo." }));
    setEnviando(false);
    if (r.ok) setEnviado(true);
    else setErro(r.erro ?? "Não foi possível enviar o código agora.");
  }

  async function confirmar() {
    setApagando(true);
    setErro(null);
    const r = await apagarMinhaConta({ palavra, codigo, motivo }).catch(() => ({ ok: false as const, erro: MSG_SEM_CONEXAO }));
    setApagando(false);
    if (r.ok) {
      // A conta acabou no servidor (o soft delete do Auth derrubou as sessões). ORDEM-DUET-1992 (decisão 2): aqui, no
      // momento do sucesso, a sessão deste navegador acaba pela saída sem rede do E1319. A confirmação mora na página
      // pública (o painel, sem sessão, mandaria para /auth).
      setFeito(true);
      const supabase = createClient();
      if (supabase) await sairDeFacto(supabase.auth).catch(() => undefined);
      window.location.replace("/privacidade/apagar-conta?feita=1");
      return;
    }
    if ("pendencias" in r && r.pendencias?.length) setPend(r.pendencias);
    setErro(r.erro);
  }

  if (feito) return <p className="text-base text-muted" aria-busy>Sua conta foi apagada. Abrindo a confirmação…</p>;

  if (!s) return <p className="text-base text-muted" data-testid="apagar-conta" aria-busy>Carregando…</p>;

  const itens = pend ?? (s.estado === "pendencias" ? s.itens : null);

  return (
    <div className="grid gap-6" data-testid="apagar-conta">
      {s.estado === "sem_sessao" && <p className="text-base text-ink">Entre na conta para apagá-la.</p>}
      {s.estado === "falhou" && <p className="text-base text-ink">Não foi possível ler sua conta agora. Tente de novo daqui a pouco.</p>}
      {s.estado === "equipe" && (
        <p className="text-base text-ink" data-testid="apagar-equipe">
          {s.mensagem}
        </p>
      )}

      {itens && (
        <section data-testid="apagar-pendencias" className="grid gap-3">
          <p className="text-base font-semibold text-ink">{MSG_PENDENCIAS}</p>
          <ul className="grid gap-2">
            {itens.map((i) => (
              <li key={`${i.href}-${i.texto}`} className="text-base text-ink">
                {i.texto}:{" "}
                <Link href={i.href} className="font-semibold underline underline-offset-4">
                  ver e fechar
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {s.estado === "pode" && !itens && (
        <>
          {/* F5 (mockup tela 8): as travas ditas antes, não só quando há pendência. */}
          <p className="text-base text-ink" data-testid="apagar-antes">
            {TEXTO_ANTES_DE_APAGAR}
          </p>
          <section className="grid gap-2" data-testid="apagar-lista-apaga">
            <h2 className="text-lg font-semibold text-ink">O que apagamos já</h2>
            <ul className="list-disc space-y-1 pl-4 text-base text-ink">
              {LISTAS.apaga.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </section>
          <section className="grid gap-2" data-testid="apagar-lista-fica">
            <h2 className="text-lg font-semibold text-ink">O que fica, sem o seu nome</h2>
            <ul className="list-disc space-y-1 pl-4 text-base text-ink">
              {LISTAS.fica.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </section>
          <section className="grid gap-2" data-testid="apagar-lista-guardado">
            <h2 className="text-lg font-semibold text-ink">O que guardamos pelo prazo da lei, só com acesso da equipe</h2>
            <ul className="list-disc space-y-1 pl-4 text-base text-ink">
              {LISTAS.guardado.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </section>

          <MotivoDaSaida valor={motivo} aoMudar={setMotivo} />

          <section className="grid gap-4">
            <p className="text-base text-ink">
              Para confirmar, enviamos um código novo para o seu e-mail. Ele vale por {TEXTO_VALIDADE_CODIGO}.
            </p>
            <Button variant="secondary" size="lg" onClick={() => void enviar()} disabled={enviando} data-testid="apagar-enviar-codigo">
              {enviado ? "Enviar outro código" : "Enviar o código"}
            </Button>
            {enviado && (
              <>
                <label className="grid gap-1">
                  <span className="text-base font-semibold text-ink">Escreva {PALAVRA_CONFIRMACAO}</span>
                  <input
                    className="input"
                    placeholder=" "
                    autoComplete="off"
                    value={palavra}
                    onChange={(e) => setPalavra(e.target.value)}
                    data-testid="apagar-palavra"
                  />
                </label>
                <label className="grid gap-1">
                  <span className="text-base font-semibold text-ink">O código que chegou no seu e-mail</span>
                  <input
                    className="input"
                    placeholder=" "
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={codigo}
                    onChange={(e) => setCodigo(normalizarCodigo(e.target.value))}
                    data-testid="apagar-codigo"
                  />
                </label>
                <Button variant="destructive" size="lg" onClick={() => void confirmar()} disabled={apagando} data-testid="apagar-confirmar">
                  Apagar minha conta
                </Button>
              </>
            )}
          </section>
        </>
      )}

      {erro && (
        <p role="alert" className="text-base text-red-700" data-testid="apagar-erro">
          {erro}
        </p>
      )}
    </div>
  );
}

/**
 * A confirmação depois de apagar (na página pública /privacidade/apagar-conta?feita=1). A sessão deste navegador já
 * acabou na tela (sairDeFacto); se ainda restar alguma (outra aba), a mesma saída sem rede limpa-a aqui.
 */
export function ContaApagadaAviso() {
  useEffect(() => {
    const supabase = createClient();
    if (supabase) void sairDeFacto(supabase.auth).catch(() => undefined);
  }, []);
  return (
    <section className="grid gap-3" data-testid="apagar-feito">
      {/* PROPOSTA DE TEXTO (E1349) */}
      <h2 className="text-xl font-semibold text-ink">Sua conta foi apagada.</h2>
      <p className="text-base text-ink">Enviamos um último e-mail com o que ficou guardado e por quanto tempo.</p>
      <p className="text-base text-ink" data-testid="apagar-pode-voltar">
        {TEXTO_PODE_VOLTAR}
      </p>
      <Link href="/" className="inline-flex min-h-11 items-center text-base font-semibold text-ink underline underline-offset-4">
        Ir para o início
      </Link>
    </section>
  );
}
