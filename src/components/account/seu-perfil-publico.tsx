"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { LinhasDaReputacao } from "@/components/account/reputacao-do-modo";
import { grafiaDaCidade } from "@/lib/cidades";
import { meuPerfilPublico, type MeuPerfilPublico } from "@/lib/data/papeis-actions";

/** O que nunca aparece para os outros (Prompt 43, item 2). */
export const NUNCA_APARECE = "CPF ou CNPJ, telefone, e-mail, documentos e dados fiscais";

/**
 * "Seu perfil público" (Prompt 43, item 2): mostra exatamente o que os outros veem — nome curto, foto, cidade, frase,
 * idiomas, avaliações e selos. Documentos, contatos e dados fiscais nunca aparecem.
 * E1487-A (o trio): a reputação (números, avaliações recebidas, selos e "Membro desde") segue o modo ativo
 * (LinhasDaReputacao); o resto é da pessoa, igual nos dois modos.
 */
export function SeuPerfilPublico() {
  const [p, setP] = useState<MeuPerfilPublico | null | undefined>(undefined);
  useEffect(() => {
    let vivo = true;
    meuPerfilPublico()
      .then((r) => vivo && setP(r))
      .catch(() => vivo && setP(null));
    return () => {
      vivo = false;
    };
  }, []);
  if (p === undefined) return null;
  if (p === null) return <p className="text-sm text-muted">Não foi possível ler seu perfil agora. Recarregue a página.</p>;
  return (
    <section className="rounded-xl border border-line bg-white p-4 sm:p-6" data-testid="seu-perfil-publico">
      <div className="flex items-center gap-4">
        <Avatar name={p.nome} size={64} photoUrl={p.fotoUrl ?? undefined} />
        <div className="min-w-0">
          <p className="font-title text-lg font-semibold text-ink" data-testid="perfil-publico-nome">{p.nome}</p>
          {p.cidade && <p className="text-sm text-muted">{grafiaDaCidade(p.cidade)}</p>}
        </div>
      </div>
      {p.bio && <p className="mt-4 text-sm text-ink">{p.bio}</p>}
      <dl className="mt-4 divide-y divide-line border-y border-line text-sm">
        {/* E1487-A (o trio): os números, as avaliações recebidas e os selos são os do MODO ATIVO (o mesmo do menu). */}
        <LinhasDaReputacao />
        <div className="flex justify-between gap-4 py-3">
          <dt className="text-muted">Idiomas que fala</dt>
          <dd className="text-right font-semibold text-ink">{p.idiomas.length ? p.idiomas.join(", ") : "Não informado"}</dd>
        </div>
      </dl>
      <p className="mt-4 text-sm text-muted" data-testid="perfil-publico-nunca">
        Nunca aparece para os outros: {NUNCA_APARECE}.
      </p>
      {p.href && (
        <Link href={p.href} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-ink underline underline-offset-4 hover:text-forest">
          Abrir a sua página pública
        </Link>
      )}
    </section>
  );
}
