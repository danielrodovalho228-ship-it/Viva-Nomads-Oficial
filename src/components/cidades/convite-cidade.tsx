"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "@/components/ui/link";
import { MUNICIPIOS } from "@/lib/municipios";
import { lerCidadeUf } from "@/lib/pedidos/formulario";
import type { PapelInteresse } from "@/lib/cidades-liberadas/regras";
import { registrarInteresseCidade, statusCidade } from "@/lib/cidades-liberadas/actions";
import { TEXTOS_PORTA_AVISO as T, rotuloCidadeAviso, voltaAteAtendida, type CidadeAtendida } from "@/lib/cidades-liberadas/porta-aviso";
import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";
import { buttonClasses } from "@/components/ui/button";
import { useAuthStore } from "@/lib/store";
import { semQuedaDeRede } from "@/lib/erro-de-rede";

const ERRO_CIDADE = "Não reconhecemos esta cidade. Escreva como no exemplo: Patrocínio, MG.";

/**
 * A porta do aviso de cidade (ordem 335b4064, item 3; desenho do E1486 peça 2, mockup 1A/1B/1C): quando a cidade buscada
 * ainda não é atendida, aparece "Não encontrou a sua cidade?" com o campo (já com a cidade digitada) e o Avise-me, que grava
 * o interesse (só com sessão; o contato é o do perfil). Depois, o aviso confirmado devolve a pessoa à busca.
 * `texto` pode ser o rótulo digitado ("Goiânia – GO"): só vale cidade reconhecida na lista do IBGE. `semDesenho`: onde a
 * tela já mostra o desenho da busca por cima (a busca vazia), o aviso confirmado não o repete.
 */
export function ConviteCidade({ texto, papel = "inquilino", semDesenho = false }: { texto: string; papel?: PapelInteresse; semDesenho?: boolean }) {
  const alvo = lerCidadeUf(MUNICIPIOS, texto);
  const logado = useAuthStore((s) => Boolean(s.user));
  const [fechada, setFechada] = useState(false);
  const [atendidas, setAtendidas] = useState<CidadeAtendida[]>([]);
  const [campo, setCampo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [confirmado, setConfirmado] = useState<CidadeAtendida | null>(null);
  const [pendente, iniciar] = useTransition();
  const cidade = alvo?.cidade ?? "";
  const uf = alvo?.uf ?? "";

  useEffect(() => {
    let vivo = true;
    if (!cidade) {
      Promise.resolve().then(() => vivo && (setFechada(false), setConfirmado(null), setErro(null)));
      return () => {
        vivo = false;
      };
    }
    statusCidade(cidade, uf)
      .then((r) => {
        if (!vivo) return;
        setFechada(!r.liberada);
        setAtendidas(r.atendidas ?? []);
        setCampo(rotuloCidadeAviso({ cidade, uf }));
        setConfirmado(null);
        setErro(null);
      })
      .catch(() => vivo && setFechada(false));
    return () => {
      vivo = false;
    };
  }, [cidade, uf]);

  if (!alvo || !fechada) return null;

  if (confirmado) {
    const volta = voltaAteAtendida(atendidas);
    return (
      <div role="status" data-testid="convite-cidade" className="mt-4 flex w-full max-w-md flex-col items-center rounded-xl border border-line bg-white p-6 text-center">
        {!semDesenho && <IlustracaoViva nome="busca" className="h-24 w-32" />}
        <p className="mt-2 font-title text-xl font-semibold text-ink" data-testid="convite-cidade-confirmado">
          {T.confirmado}
        </p>
        <p className="mt-2 text-sm text-muted">
          {T.quandoChegar} <b className="text-ink">{rotuloCidadeAviso(confirmado)}</b>
          {T.primeirosASaber} {volta.frase}
        </p>
        <Link href={volta.href} className={buttonClasses({ className: "mt-6 w-full" })} data-testid="convite-cidade-ver">
          {volta.acao}
        </Link>
        <button
          type="button"
          onClick={() => {
            setConfirmado(null);
            setErro(null);
          }}
          className={buttonClasses({ variant: "secondary", className: "mt-3 w-full" })}
          data-testid="convite-cidade-mudar"
        >
          {T.mudar}
        </button>
      </div>
    );
  }

  function avisar() {
    // Visitante: entra e volta para a mesma tela (nada se grava sem sessão).
    if (!logado) {
      window.location.assign(`/auth?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }
    const escolhida = lerCidadeUf(MUNICIPIOS, campo);
    if (!escolhida) {
      setErro(ERRO_CIDADE);
      return;
    }
    setErro(null);
    iniciar(async () => {
      const r = await semQuedaDeRede(registrarInteresseCidade({ cidade: escolhida.cidade, uf: escolhida.uf, papel }));
      if (r.ok) setConfirmado(escolhida);
      else setErro(r.erro ?? "Não foi possível registrar.");
    });
  }

  // Sem <form>: no pedido de moradia a porta mora dentro do formulário do pedido (um form não entra noutro).
  return (
    <div data-testid="convite-cidade" className="mt-4 w-full max-w-md rounded-xl border border-dashed border-forest bg-white p-4 text-left">
      <p className="text-base font-semibold text-ink">{T.titulo}</p>
      <p className="mt-1 text-sm text-muted">{T.texto}</p>
      <div className="mt-3 flex flex-col gap-3">
        <label className="sr-only" htmlFor="convite-cidade-campo">
          Cidade do aviso
        </label>
        <input
          id="convite-cidade-campo"
          type="text"
          value={campo}
          onChange={(e) => setCampo(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              avisar();
            }
          }}
          placeholder={T.exemplo}
          autoComplete="off"
          className="min-h-11 w-full rounded-xl border border-line bg-surface-2 px-3 text-base text-ink placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest"
          data-testid="convite-cidade-campo"
        />
        {erro && (
          <p role="alert" className="text-sm text-red-600" data-testid="convite-cidade-erro">
            {erro}
          </p>
        )}
        <button type="button" onClick={avisar} disabled={pendente} className={buttonClasses({ className: "w-full" })} data-testid="convite-cidade-botao">
          {T.acao}
        </button>
      </div>
    </div>
  );
}
