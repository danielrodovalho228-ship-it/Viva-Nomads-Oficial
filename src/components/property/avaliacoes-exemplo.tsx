"use client";

import { useState } from "react";
import { ComoFuncionamAvaliacoes } from "@/components/avaliacoes/como-funcionam-avaliacoes";
import { Star } from "lucide-react";
import { numBR } from "@/lib/utils";
import { iniciais, corAvatar } from "@/lib/avatar";
import { AVISO_EXEMPLO, type AvaliacaoExemplo } from "@/config/exemplo-proprietarios";
import { SeloExemplo } from "@/components/property/selo-exemplo";
import { AbreFecha } from "@/components/ui/abre-fecha";
import { maisRecentesPrimeiro } from "@/lib/anuncio/abre-fecha";

const MESES = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
const mesAno = (aaaamm: string) => `${MESES[Number(aaaamm.slice(5, 7)) - 1] ?? ""} ${aaaamm.slice(0, 4)}`.trim();
const LIMITE = 140;

function Estrelas({ nota }: { nota: number }) {
  return (
    <span className="inline-flex" aria-label={`Nota ${numBR(nota, 0)} de 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} aria-hidden className={i <= nota ? "h-4 w-4 fill-champagne text-champagne" : "h-4 w-4 text-sage-200"} />
      ))}
    </span>
  );
}

function CartaoAvaliacao({ a, zona }: { a: AvaliacaoExemplo; zona?: { tipo: string; razao: string } }) {
  // Grupo 6 da página nova: com zona, o nome, a data, a estadia e a resposta tapam-se como dados; o texto mede-se.
  const tapar = zona ? { "data-fidelidade": "tapar", "data-fidelidade-tipo": zona.tipo, "data-fidelidade-razao": zona.razao } : {};
  const [aberto, setAberto] = useState(false);
  const longo = a.texto.length > LIMITE;
  return (
    <article data-testid="avaliacao-exemplo" className="rounded-xl border border-sage-200 p-4">
      <div className="flex items-center gap-3" {...tapar}>
        <span
          aria-hidden
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-semibold text-white"
          style={{ backgroundColor: corAvatar(a.autor) }}
        >
          {iniciais(a.autor)}
        </span>
        <div className="min-w-0">
          <p className="font-medium text-ink">{a.autor}</p>
          <p className="text-xs text-muted">{mesAno(a.mes)}</p>
        </div>
        <span className="ml-auto">
          <Estrelas nota={a.nota} />
        </span>
      </div>
      <p className="mt-3 font-semibold text-ink" {...tapar}>{a.titulo}</p>
      <p className="mt-1 text-sm text-muted" data-testid="avaliacao-texto">{longo && !aberto ? `${a.texto.slice(0, LIMITE).trimEnd()}…` : a.texto}</p>
      {longo && (
        <button type="button" onClick={() => setAberto(!aberto)} aria-expanded={aberto} className="alvo-toque mt-1 text-sm font-semibold text-forest underline underline-offset-2">
          {aberto ? "Ler menos" : "Ler mais"}
        </button>
      )}
      {a.resposta && (
        <div className="mt-3 rounded-xl bg-sage-100 p-3" data-testid="avaliacao-resposta" {...tapar}>
          <p className="text-xs font-semibold text-forest">Resposta do proprietário</p>
          <p className="mt-1 text-sm text-ink">{a.resposta}</p>
        </div>
      )}
    </article>
  );
}

/** Grade par (varredura 04/11): com número ímpar, a última avaliação ocupa a linha inteira. */
function GradeExemplo({ avaliacoes, zona }: { avaliacoes: AvaliacaoExemplo[]; zona?: { tipo: string; razao: string } }) {
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-2 sm:[&>:last-child:nth-child(odd)]:col-span-full">
      {avaliacoes.map((a) => (
        <CartaoAvaliacao key={`${a.autor}-${a.mes}`} a={a} zona={zona} />
      ))}
    </div>
  );
}

/**
 * Avaliações ILUSTRATIVAS dos anúncios de exemplo (prompt 9). Sempre com o selo "Anúncio de exemplo"
 * e o aviso; nunca entram no JSON-LD nem na média de anúncio real.
 */
export function AvaliacoesExemplo({ avaliacoes, zona, zonaRegra }: { avaliacoes: AvaliacaoExemplo[]; zona?: { tipo: string; razao: string }; zonaRegra?: { tipo: string; razao: string } }) {
  // Grupo 6 da página nova: a média tapa-se como dados; o selo, o aviso, o «Como funcionam» e o «Escrever» como regra.
  const tapar = zona ? { "data-fidelidade": "tapar", "data-fidelidade-tipo": zona.tipo, "data-fidelidade-razao": zona.razao } : {};
  const taparRegra = zonaRegra ? { "data-fidelidade": "tapar", "data-fidelidade-tipo": zonaRegra.tipo, "data-fidelidade-razao": zonaRegra.razao } : {};
  const media = avaliacoes.reduce((s, a) => s + a.nota, 0) / avaliacoes.length;
  const { aVista, resto } = maisRecentesPrimeiro(avaliacoes, (a) => a.mes);
  return (
    <section aria-labelledby="avaliacoes-title" data-testid="avaliacoes-exemplo">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 id="avaliacoes-title" className="flex items-center gap-2 font-title text-2xl font-semibold text-ink">
          Avaliações
          <span className="inline-flex items-center gap-1 text-base font-semibold text-forest" {...tapar}>
            <Star className="h-4 w-4 fill-champagne text-champagne" aria-hidden />
            {numBR(media, 1)} · {avaliacoes.length}
          </span>
        </h2>
        <SeloExemplo zona={zonaRegra} />
        <ComoFuncionamAvaliacoes zona={zonaRegra} />
      </div>
      <p className="mt-2 text-sm text-muted" {...taparRegra}>{AVISO_EXEMPLO}</p>
      {/* E1454 fatia 2 (mockup aprovado): as duas mais recentes à vista; as outras abrem em "Ver todas as avaliações". */}
      <GradeExemplo avaliacoes={aVista} zona={zona} />
      {resto.length > 0 && (
        <AbreFecha
          className="mt-2"
          titulo="Ver todas as avaliações"
          resumo="As duas mais recentes ficam à vista. As outras abrem aqui."
          testidBotao="avaliacoes-ver-todas"
        >
          <GradeExemplo avaliacoes={resto} zona={zona} />
        </AbreFecha>
      )}
      <div className="mt-4" {...taparRegra}>
        <button
          type="button"
          disabled
          aria-describedby="escrever-avaliacao-dica"
          className="inline-flex min-h-11 cursor-not-allowed items-center rounded-full border border-sage-200 px-4 text-sm font-semibold text-muted"
        >
          Escrever avaliação
        </button>
        <p id="escrever-avaliacao-dica" className="mt-2 text-xs text-muted">
          Disponível após uma estadia verificada.
        </p>
      </div>
    </section>
  );
}
