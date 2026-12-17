"use client";

import type { ChangeEvent, InputHTMLAttributes, ReactNode } from "react";
import { Lock, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import { ENDERECO } from "@/lib/prototipos/cadastro/textos";
import { FRASE_ENDERECO_EXATO } from "@/lib/cadastro-v2/moldura";
import { ErroCampo } from "./campos";

/**
 * E1328 (Cadastro v2, etapa D) — Passo 3, Endereço: a vista partilhada pelo protótipo aprovado e pelo assistente real.
 * E1432 (mockup aprovado e1432-endereco-identificacao-aviso): a etapa abre com o aviso de privacidade, antes de qualquer
 * campo; depois a busca ("CEP ou endereço") e os campos na ordem do desenho, em duas colunas — Rua (largura toda),
 * Número | Complemento, CEP | Bairro, Cidade | Estado —, cada valor no seu campo (o Estado é campo próprio, a cidade vai
 * sem a UF). O mapa com o pino e a pergunta se ele está no lugar certo. O que só o real tem (a resposta do CEP, as
 * opções da busca, os avisos) entra por `junto`, junto do campo, só quando há o que dizer (W-1).
 */
export type CampoEnderecoVista = "busca" | "cep" | "rua" | "numero" | "complemento" | "bairro" | "cidade" | "estado";

/** A ordem do desenho (E1432), na grelha de duas colunas: a rua à largura toda, o resto aos pares. */
const GRELHA: { campo: Exclude<CampoEnderecoVista, "busca">; colunas?: string }[] = [
  { campo: "rua", colunas: "col-span-2" },
  { campo: "numero" },
  { campo: "complemento" },
  { campo: "cep" },
  { campo: "bairro" },
  { campo: "cidade" },
  { campo: "estado" },
];

export type EnderecoVistaProps = {
  valores: Record<CampoEnderecoVista, string>;
  /** Sem `aoMudar` (protótipo), os campos guardam o próprio valor. */
  aoMudar?: (campo: CampoEnderecoVista, valor: string, ev: ChangeEvent<HTMLInputElement>) => void;
  erros?: Partial<Record<CampoEnderecoVista, string | null | undefined>>;
  /** O que o real diz junto de um campo (a resposta do CEP, um aviso), só quando há o que dizer. */
  junto?: Partial<Record<CampoEnderecoVista, ReactNode>>;
  /** Os atributos de cada campo no real (testid, name, autoComplete, inputMode, foco…). */
  atributos?: Partial<Record<CampoEnderecoVista, InputHTMLAttributes<HTMLInputElement> & { "data-testid"?: string }>>;
  /** O mapa do real (o pino arrastável); sem ele, a caixa do desenho com o pino quando há rua. */
  mapa?: ReactNode;
  comPino: boolean;
};

function Campo(p: { id: CampoEnderecoVista; rotulo: string; v: EnderecoVistaProps; className?: string }) {
  const { valores, aoMudar, erros, junto, atributos } = p.v;
  const erro = erros?.[p.id] ?? null;
  const idErro = `${p.id}-erro`;
  const valor = aoMudar ? { value: valores[p.id], onChange: (e: ChangeEvent<HTMLInputElement>) => aoMudar(p.id, e.target.value, e) } : { defaultValue: valores[p.id] };
  return (
    <div className={p.className}>
      <label htmlFor={atributos?.[p.id]?.id ?? p.id} className="text-sm font-semibold text-ink">
        {p.rotulo}
      </label>
      <input
        id={p.id}
        {...(p.id === "estado" ? { maxLength: 2, autoCapitalize: "characters" } : {})}
        {...atributos?.[p.id]}
        {...valor}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? idErro : undefined}
        className={cn("mt-2 h-12 w-full rounded-lg border bg-white px-3 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest", erro ? "border-red-700" : "border-line")}
      />
      {erro && <ErroCampo id={idErro}>{erro}</ErroCampo>}
      {junto?.[p.id]}
    </div>
  );
}

/** E1432: o aviso que abre a etapa — o endereço exato fica protegido. */
function AvisoEnderecoProtegido() {
  return (
    <div className="mb-4 flex gap-3 rounded-xl border border-sage-200 bg-sage-100 px-3 py-3 text-sm leading-relaxed text-forest-700" data-testid="aviso-endereco-protegido">
      <Lock className="mt-1 h-4 w-4 shrink-0" aria-hidden />
      <p>
        <strong>{ENDERECO.aviso.titulo}</strong> {ENDERECO.aviso.texto}
      </p>
    </div>
  );
}

/** Pista 3 (#4843): o loading do mapa do passo 3 (next/dynamic): o mesmo pino da caixa, ao centro, até o mapa montar. */
export function MapaCarregando() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <MapPin className="h-8 w-8 text-forest" aria-hidden />
    </div>
  );
}

export function EnderecoVista(v: EnderecoVistaProps) {
  return (
    <div data-testid="v2-endereco">
      <AvisoEnderecoProtegido />
      <Campo id="busca" rotulo={ENDERECO.buscar} v={v} />
      <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4">
        {GRELHA.map(({ campo, colunas }) => (
          <Campo key={campo} id={campo} rotulo={ENDERECO[campo]} v={v} className={colunas} />
        ))}
      </div>
      {/* O mapa muda por natureza: na trava de fidelidade, é uma das zonas tapadas (data-mascara). `isolate` (E436): as
          camadas do Leaflet (z 400 a 1000) e a linha do pino ficam dentro da caixa, nunca acima do cabeçalho fixo. */}
      <div className="relative isolate mt-6 flex aspect-[16/9] items-center justify-center overflow-hidden rounded-lg border border-line bg-surface-3" data-mascara="mapa" data-testid="v2-mapa">
        {v.mapa ? <div className="absolute inset-0 z-0">{v.mapa}</div> : v.comPino ? <MapPin className="h-8 w-8 text-forest" aria-hidden /> : null}
        {/* Grupo C (t614/t621): sem mapa, a caixa declara o estado ao leitor de ecrã (ORDEM-DUET-2136), sem mudar o desenho. */}
        {!v.mapa && (
          <p role="status" className="sr-only">
            {ENDERECO.mapaVazio}
          </p>
        )}
        <p className="absolute inset-x-0 bottom-0 z-[500] bg-white px-3 py-2 text-sm text-muted">{ENDERECO.pino}</p>
      </div>
    </div>
  );
}

/**
 * E1432 (Tela 3, "a prova da promessa"): ainda na etapa, o dono vê como o anúncio mostra o lugar — a área aproximada e o
 * bairro, nunca a rua nem o número (a vista nem recebe a rua, o número ou o CEP).
 */
export function VistaPublicaEndereco(p: { bairro: string; cidade: string; uf: string }) {
  const bairro = p.bairro.trim();
  const regiao = [p.cidade.trim(), p.uf.trim()].filter(Boolean).join(", ");
  return (
    <section className="mt-6" aria-labelledby="vista-publica-endereco-titulo" data-testid="vista-publica-endereco">
      <h2 id="vista-publica-endereco-titulo" className="text-sm font-semibold text-ink">
        {ENDERECO.publica.titulo}
      </h2>
      {regiao && <p className="mt-1 text-sm text-muted">{regiao}</p>}
      <div className="mt-2 overflow-hidden rounded-lg border border-line">
        <div className="relative flex h-40 items-center justify-center bg-surface-3" aria-hidden>
          <span className="h-28 w-28 rounded-full border-2 border-forest/50 bg-forest/15" />
        </div>
        <p className="bg-white px-3 py-2 text-sm text-muted">
          <strong className="text-ink">{bairro ? `Localização aproximada: bairro ${bairro}.` : `Localização aproximada: ${regiao || "a região do imóvel"}.`}</strong> {FRASE_ENDERECO_EXATO}
        </p>
      </div>
      <p className="mt-3 flex gap-3 rounded-xl border border-sage-200 bg-sage-100 px-3 py-3 text-sm leading-relaxed text-forest-700">
        <Lock className="mt-1 h-4 w-4 shrink-0" aria-hidden />
        <span>{ENDERECO.publica.nota}</span>
      </p>
    </section>
  );
}
