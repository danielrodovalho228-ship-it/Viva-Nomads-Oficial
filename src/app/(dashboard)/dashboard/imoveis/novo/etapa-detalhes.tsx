"use client";

import type { ReactNode } from "react";
import { DetalhesVista, type CampoDetalhes, type ContadorDetalhes } from "@/components/cadastro-v2/etapa-detalhes";
import { MarcaSugerido } from "@/components/anuncio/marca-sugerido";
import type { CampoSugerido } from "./tipos";

/**
 * E1328 (Cadastro v2, etapa D) — Passo 4 do assistente real com o desenho aprovado (DetalhesVista, a mesma peça do
 * protótipo). Os números do meio são campos digitáveis (os testids de sempre); vazio é "0" no desenho e continua não
 * preenchido (W-3: nada nasce decidido — o "Pessoas" já não vira a sugestão ao chegar ao passo). O que só o real tem
 * (a marca de sugerido pela IA das fotos, a de veio da matrícula) aparece junto do contador, só quando há o que dizer.
 */
export type EtapaDetalhesProps = {
  bedrooms: string;
  setBedrooms: (v: string) => void;
  bathrooms: string;
  setBathrooms: (v: string) => void;
  areaM2: string;
  setAreaM2: (v: string) => void;
  maxGuests: string;
  setMaxGuests: (v: string) => void;
  parkingSpots: string;
  setParkingSpots: (v: string) => void;
  sugerido: (c: CampoSugerido) => boolean;
  tirarSugestao: (c: CampoSugerido) => void;
  daMatricula?: Set<string>;
  erros: Partial<Record<CampoDetalhes, string | undefined>>;
};

/** Prompt 19: o valor que veio da matrícula (editável) leva a etiqueta, junto do campo. */
const VeioDaMatricula = () => (
  <span className="mt-2 inline-flex items-center rounded-full bg-sage-100 px-2 py-1 text-[11px] font-semibold text-forest" data-testid="veio-da-matricula">
    veio da matrícula
  </span>
);

const Sugerido = () => (
  <p className="mt-2">
    <MarcaSugerido ativo className="ml-0" />
  </p>
);

/** O número que o contador mostra: vazio (ou inválido) é 0, como no desenho. */
export const numeroDoCampo = (v: string) => {
  const n = Number(v);
  return v.trim() === "" || !Number.isFinite(n) ? 0 : n;
};

export function EtapaDetalhes(p: EtapaDetalhesProps) {
  // Mexer no número tira a marca de sugerido (o dono confirmou); o campo de origem (IA) de cada contador.
  const doCampo: Record<ContadorDetalhes, { valor: string; mudar: (v: string) => void; sugestao?: CampoSugerido; testid: string }> = {
    quartos: { valor: p.bedrooms, mudar: p.setBedrooms, sugestao: "quartos", testid: "cadastro-quartos" },
    banheiros: { valor: p.bathrooms, mudar: p.setBathrooms, sugestao: "banheiros", testid: "cadastro-banheiros" },
    pessoas: { valor: p.maxGuests, mudar: p.setMaxGuests, sugestao: "capacidade", testid: "cadastro-capacidade" },
    vagas: { valor: p.parkingSpots, mudar: p.setParkingSpots, testid: "cadastro-vagas" },
  };
  const mudar = (c: ContadorDetalhes, v: string) => {
    doCampo[c].mudar(v);
    const s = doCampo[c].sugestao;
    if (s) p.tirarSugestao(s);
  };
  const ids = Object.keys(doCampo) as ContadorDetalhes[];
  const junto: Partial<Record<CampoDetalhes, ReactNode>> = {};
  for (const c of ids) {
    const s = doCampo[c].sugestao;
    if (s && p.sugerido(s)) junto[c] = <Sugerido />;
  }
  if (p.daMatricula?.has("vagas")) junto.vagas = <VeioDaMatricula />;
  if (p.daMatricula?.has("area")) junto.area = <VeioDaMatricula />;
  return (
    <DetalhesVista
      valores={{ quartos: numeroDoCampo(p.bedrooms), banheiros: numeroDoCampo(p.bathrooms), pessoas: numeroDoCampo(p.maxGuests), vagas: numeroDoCampo(p.parkingSpots) }}
      aoMudar={(c, n) => mudar(c, String(Math.max(0, n)))}
      campos={{
        quartos: { valor: p.bedrooms, aoDigitar: (v) => mudar("quartos", v), testid: doCampo.quartos.testid },
        banheiros: { valor: p.bathrooms, aoDigitar: (v) => mudar("banheiros", v), testid: doCampo.banheiros.testid },
        pessoas: { valor: p.maxGuests, aoDigitar: (v) => mudar("pessoas", v), testid: doCampo.pessoas.testid },
        vagas: { valor: p.parkingSpots, aoDigitar: (v) => mudar("vagas", v), testid: doCampo.vagas.testid },
      }}
      area={p.areaM2}
      aoArea={p.setAreaM2}
      testidArea="cadastro-area"
      erros={{ banheiros: p.erros.banheiros, area: p.erros.area, pessoas: p.erros.pessoas }}
      junto={junto}
    />
  );
}
