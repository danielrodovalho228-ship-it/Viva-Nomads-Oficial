"use client";

import { useEffect, useState } from "react";
import Link from "@/components/ui/link";
import { CheckCircle2, Circle } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { meusPassosDoPerfil } from "@/lib/data/passos-do-perfil-actions";
import type { PassosDoPerfil } from "@/lib/perfil/passos-do-perfil";
import { PERFIL_ATUALIZADO } from "@/components/account/foto-perfil";

/**
 * Os passos do perfil (Prompt 43), por papel (E1497): a lista com o estado de cada passo (Feito / Falta), o título que
 * conta passos e o botão com a ação do primeiro passo em falta. Sem barra de progresso, sem percentagem, sem pontuação.
 */
export function DegrausPerfil() {
  const [degraus, setDegraus] = useState<PassosDoPerfil[] | null>(null);
  // Achado 61: falhou a leitura → aviso com "Tentar de novo" (nunca os degraus como "pendentes").
  const [falhou, setFalhou] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  useEffect(() => {
    let vivo = true;
    const ler = () =>
      meusPassosDoPerfil()
        .then((d) => {
          if (!vivo) return;
          setFalhou(false);
          setDegraus(d);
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
  if (falhou && !degraus)
    return (
      <p role="alert" className="rounded-xl border border-line bg-white p-4 text-sm text-red-700" data-testid="degraus-perfil-falha">
        Não foi possível carregar o estado do seu perfil agora.{" "}
        <button type="button" className="font-semibold text-forest underline underline-offset-2" onClick={() => setTentativa((n) => n + 1)} data-testid="degraus-perfil-tentar">
          Tentar de novo
        </button>
      </p>
    );
  if (!degraus) return null;
  return (
    <div className="space-y-4" data-testid="degraus-perfil">
      {degraus.map((r) => (
        <section key={r.papel} className="rounded-xl border border-line bg-white p-4" data-testid={`passos-${r.papel}`} aria-labelledby={`passos-${r.papel}-titulo`}>
          <h2 id={`passos-${r.papel}-titulo`} className="font-title text-lg font-semibold text-ink">
            {r.titulo}
          </h2>
          <ol className="mt-2 divide-y divide-line">
            {r.passos.map((d) => (
              <li
                key={d.id}
                // E67c: o estado ("Feito" / "Falta") fica numa coluna só, alinhado no mesmo ponto em todas as linhas.
                className="grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-3 py-3 sm:grid-cols-[minmax(0,1fr)_9rem]"
                data-degrau={d.id}
                data-feito={d.feito ? "1" : "0"}
              >
                <span className="flex min-w-0 items-start gap-2">
                  {/* E1496: o estado é o ícone do conjunto (certo no círculo / círculo), como no resto da Conta; nunca glifo solto. */}
                  {d.feito ? <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-forest" aria-hidden /> : <Circle className="mt-1 h-4 w-4 shrink-0 text-muted" aria-hidden />}
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-ink">{d.titulo}</span>
                  </span>
                </span>
                <span className={d.feito ? "text-sm text-forest" : "text-sm text-muted"} data-testid="degrau-estado">
                  {d.estado}
                </span>
              </li>
            ))}
          </ol>
          {r.proximo && (
            <Link
              href={r.proximo.href}
              className={buttonClasses({ variant: "secondary", size: "md", className: "mt-3" })}
              data-testid={`passos-${r.papel}-proximo`}
            >
              {r.proximo.rotulo}
            </Link>
          )}
        </section>
      ))}
    </div>
  );
}
