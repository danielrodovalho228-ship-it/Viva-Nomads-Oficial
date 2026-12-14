"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { FOTO_ATUALIZADA, PERFIL_ATUALIZADO } from "@/components/account/foto-perfil";
import { topoDaMinhaConta, type TopoDaMinhaConta } from "@/lib/data/minha-conta-actions";

/**
 * Minha conta F1 (tela 1): o cartão de quem é, no topo da conta (menu do celular e lateral do computador). A identidade
 * confirmada é afirmada; a que falta é um convite (nunca um muro); a leitura que falhou não mostra linha nenhuma.
 * Falhou o topo inteiro, o cartão não aparece (o menu continua a funcionar por baixo).
 */
export function TopoMinhaConta() {
  const [t, setT] = useState<TopoDaMinhaConta | null>(null);
  useEffect(() => {
    let vivo = true;
    const ler = () =>
      topoDaMinhaConta()
        .then((r) => vivo && setT(r))
        .catch(() => undefined);
    ler();
    window.addEventListener(FOTO_ATUALIZADA, ler);
    window.addEventListener(PERFIL_ATUALIZADO, ler);
    return () => {
      vivo = false;
      window.removeEventListener(FOTO_ATUALIZADA, ler);
      window.removeEventListener(PERFIL_ATUALIZADO, ler);
    };
  }, []);
  if (!t) return null;
  return (
    <section className="flex items-center gap-3 rounded-xl border border-line bg-white p-4" aria-label="A sua conta" data-testid="minha-conta-topo">
      <Avatar name={t.nome} size={56} photoUrl={t.fotoUrl ?? undefined} />
      <div className="min-w-0">
        <p className="truncate font-title text-lg font-semibold text-ink" data-testid="minha-conta-nome">
          {t.nome}
        </p>
        {t.desde && <p className="text-xs text-muted">{t.desde}</p>}
        {t.identidade &&
          (t.identidade.href ? (
            <Link href={t.identidade.href} className="mt-1 inline-flex min-h-6 items-center text-xs font-semibold text-forest underline underline-offset-2" data-testid="minha-conta-identidade" data-confirmada="0">
              {t.identidade.texto}
            </Link>
          ) : (
            <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-forest" data-testid="minha-conta-identidade" data-confirmada="1">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> {t.identidade.texto}
            </p>
          ))}
      </div>
    </section>
  );
}
