"use client";

import { useEffect, useState } from "react";
import Link from "@/components/ui/link";
import { Avatar } from "@/components/ui/avatar";
import { NumerosDoModo } from "@/components/account/reputacao-do-modo";
import { FatosDoEspelho } from "@/components/account/fatos-do-espelho";
import { grafiaDaCidade } from "@/lib/cidades";
import { meuPerfilPublico, type MeuPerfilPublico } from "@/lib/data/papeis-actions";
import { selosExplicados } from "@/lib/perfil/selos-explicados";
import { ComExplicacao } from "@/components/confianca/com-explicacao";

/** O que nunca aparece para os outros (Prompt 43, item 2). */
export const NUNCA_APARECE = "CPF ou CNPJ, telefone, e-mail, documentos e dados fiscais";

/**
 * "Seu perfil público" (Prompt 43, item 2): mostra exatamente o que os outros veem — nome curto, foto, cidade, frase,
 * idiomas, avaliações e selos. Documentos, contatos e dados fiscais nunca aparecem.
 * DP-1, opção A (decisão do coordenador, 16/12): UMA lista de números, a do papel do MODO ATIVO (NumerosDoModo, o mesmo
 * modo do seletor do menu), com a soma e os textos da fonte única (numeros-de-confianca.ts; FU-1/FU-2). Os selos ficam
 * numa linha só (E1499).
 * Item 54 (ronda de prova das 03h do Gerente, 19/12): o cabeçalho diz o desde, os imóveis e a resposta como a página
 * pública (FatosDoEspelho); antes dizia só o ano ("Na Viva desde 2026") e nada dos imóveis nem da resposta.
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
  // E1499: os selos com a frase datada; sem a data que o prova, o selo não aparece.
  const selos = selosExplicados(p.selos, p.fatosSelos ?? {});
  return (
    <section className="rounded-xl border border-line bg-white p-4 sm:p-6" data-testid="seu-perfil-publico">
      <div className="flex items-center gap-4">
        <Avatar name={p.nome} size={64} photoUrl={p.fotoUrl ?? undefined} />
        <div className="min-w-0">
          <p className="font-title text-lg font-semibold text-ink" data-testid="perfil-publico-nome">{p.nome}</p>
          {p.cidade && <p className="text-sm text-muted">{grafiaDaCidade(p.cidade)}</p>}
          <FatosDoEspelho publico={p} />
        </div>
      </div>
      {p.bio && <p className="mt-4 text-sm text-ink">{p.bio}</p>}
      {/* DP-1, opção A: os números do modo ativo (uma lista só no cartão); sem nada, a frase do arranque a frio. */}
      <NumerosDoModo />
      <dl className="mt-4 divide-y divide-line border-y border-line text-sm">
        <div className="flex justify-between gap-4 py-3">
          <dt className="text-muted">Idiomas que fala</dt>
          <dd className="text-right font-semibold text-ink">{p.idiomas.length ? p.idiomas.join(", ") : "Não informado"}</dd>
        </div>
        <div className="flex justify-between gap-4 py-3">
          <dt className="text-muted">Selos</dt>
          <dd className="flex flex-wrap justify-end gap-x-3 text-right font-semibold text-ink" data-testid="perfil-publico-selos">
            {selos.length
              ? selos.map((s) => (
                  <ComExplicacao key={s.rotulo} frase={s.frase}>
                    {s.rotulo}
                  </ComExplicacao>
                ))
              : "Nenhum ainda"}
          </dd>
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
