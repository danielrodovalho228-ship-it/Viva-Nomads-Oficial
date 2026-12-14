"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";
import { meusDegrausPorPapel } from "@/lib/data/papeis-actions";
import type { BlocoDegraus, LinhaDegrau } from "@/lib/onboarding/degraus-papel";
import { PERFIL_ATUALIZADO } from "@/components/account/foto-perfil";

/**
 * E1486 peça 6 (mockup mockups-perfil-degraus-telefone.html, ecrã 1): "O seu perfil" — a conta e os dois papéis, cada
 * linha com o estado e o que falta com ligação direta para onde se resolve. Os blocos vêm do servidor, da mesma fonte
 * das portas (lib/onboarding/degraus-papel.ts).
 */
export function DegrausPerfil() {
  const [blocos, setBlocos] = useState<BlocoDegraus[] | null>(null);
  // Achado 61: falhou a leitura → aviso com "Tentar de novo" (nunca os degraus como "por fazer").
  const [falhou, setFalhou] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  useEffect(() => {
    let vivo = true;
    const ler = () =>
      meusDegrausPorPapel()
        .then((b) => {
          if (!vivo) return;
          setFalhou(false);
          setBlocos(b);
        })
        .catch(() => vivo && setFalhou(true));
    ler();
    // CONTA-A, item 5: o progresso anda — nome, foto ou telefone salvos refazem a lista na hora.
    window.addEventListener(PERFIL_ATUALIZADO, ler);
    return () => {
      vivo = false;
      window.removeEventListener(PERFIL_ATUALIZADO, ler);
    };
  }, [tentativa]);
  if (falhou && !blocos)
    return (
      <p role="alert" className="rounded-xl border border-line bg-white p-4 text-sm text-red-700" data-testid="degraus-perfil-falha">
        Não foi possível carregar o estado do seu perfil agora.{" "}
        <button type="button" className="font-semibold text-forest underline underline-offset-2" onClick={() => setTentativa((n) => n + 1)} data-testid="degraus-perfil-tentar">
          Tentar de novo
        </button>
      </p>
    );
  if (!blocos) return null;
  return (
    <section data-testid="degraus-perfil" aria-labelledby="degraus-titulo">
      <h2 id="degraus-titulo" className="font-title text-xl font-semibold text-ink">
        O seu perfil
      </h2>
      <p className="mt-1 text-sm text-muted">O que está feito e o que falta, num só lugar. Nada aqui é pedido antes da hora: cada coisa entra quando for precisa.</p>
      <div className="mt-3 space-y-3">
        {blocos.map((b) => (
          <div key={b.id} className="rounded-xl border border-line bg-white px-4 pb-2 pt-3" data-testid="degraus-bloco" data-bloco={b.id} data-faltam={b.faltam}>
            <div className="mb-1 flex items-center gap-2">
              <h3 className="flex-1 text-base font-semibold text-ink">{b.titulo}</h3>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${b.faltam === 0 ? "bg-soft text-forest" : "bg-amber-50 text-amber-800"}`}
                data-testid="degraus-bloco-estado"
              >
                {b.estado}
              </span>
            </div>
            <ul className="divide-y divide-line">
              {b.linhas.map((l) => (
                <Linha key={l.id} l={l} />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function Linha({ l }: { l: LinhaDegrau }) {
  const icone = l.feito
    ? "bg-forest text-white"
    : l.opcional
      ? "bg-soft text-muted"
      : "border-2 border-amber-300 bg-white text-amber-700";
  return (
    <li className="grid grid-cols-[1.5rem_minmax(0,1fr)_6.5rem] items-center gap-3 py-2" data-degrau={l.id} data-feito={l.feito ? "1" : "0"}>
      <span className={`flex h-6 w-6 items-center justify-center rounded-full ${icone}`} aria-hidden>
        {l.feito && <Check className="h-3.5 w-3.5" />}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-ink">{l.titulo}</span>
        <span className="block text-xs text-muted">{l.texto}</span>
        {l.selo && (
          <span className="mt-1 inline-flex rounded-full bg-soft px-3 py-1 text-xs font-semibold text-forest" data-testid="degrau-selo">
            {l.selo}
          </span>
        )}
      </span>
      <span className="flex justify-end" data-testid="degrau-estado">
        {l.acao ? (
          <Link href={l.acao.href} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-forest hover:underline">
            {l.acao.rotulo}
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        ) : (
          <span className="sr-only">{l.feito ? "Feito" : l.opcional ? "Opcional" : "Falta"}</span>
        )}
      </span>
    </li>
  );
}
