"use client";

import type { ChangeEvent, InputHTMLAttributes, ReactNode } from "react";
import { MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import { ENDERECO } from "@/lib/prototipos/cadastro/textos";
import { ErroCampo } from "./campos";

/**
 * E1328 (Cadastro v2, etapa D) — Passo 3, Endereço: a vista partilhada pelo protótipo aprovado e pelo assistente real
 * (como TipoVista no Passo 1 e FotosVista no Passo 2). A busca pelo CEP ou pela rua, os seis campos com rótulo real
 * (CEP e rua, número e complemento, bairro e cidade) e o mapa com o pino e a linha "Arraste o pino até a entrada do
 * prédio." — nada mais no bloco. A linha da privacidade é a ajuda da etapa (FRASE_ENDERECO_EXATO), no cabeçalho.
 * O que só o real tem (a resposta do CEP, as opções da busca, o conflito com a matrícula, o bairro do CEP, a cidade
 * fora da área) entra por `junto`: aparece junto do campo, só quando há o que dizer, dentro do bloco (W-1).
 */
export type CampoEnderecoVista = "busca" | "cep" | "rua" | "numero" | "complemento" | "bairro" | "cidade";

/** A ordem do desenho, com a largura de cada campo na grelha de 6 colunas (a partir de sm). */
const GRELHA: { campo: Exclude<CampoEnderecoVista, "busca">; colunas: string }[] = [
  { campo: "cep", colunas: "sm:col-span-2" },
  { campo: "rua", colunas: "sm:col-span-4" },
  { campo: "numero", colunas: "sm:col-span-2" },
  { campo: "complemento", colunas: "sm:col-span-4" },
  { campo: "bairro", colunas: "sm:col-span-3" },
  { campo: "cidade", colunas: "sm:col-span-3" },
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

export function EnderecoVista(v: EnderecoVistaProps) {
  return (
    <div data-testid="v2-endereco">
      <Campo id="busca" rotulo={ENDERECO.buscar} v={v} />
      <div className="mt-4 grid gap-4 sm:grid-cols-6">
        {GRELHA.map(({ campo, colunas }) => (
          <Campo key={campo} id={campo} rotulo={ENDERECO[campo]} v={v} className={colunas} />
        ))}
      </div>
      {/* O mapa muda por natureza: na trava de fidelidade, é uma das zonas tapadas (data-mascara). `isolate` (E436): as
          camadas do Leaflet (z 400 a 1000) e a linha do pino ficam dentro da caixa, nunca acima do cabeçalho fixo. */}
      <div className="relative isolate mt-6 flex aspect-[16/9] items-center justify-center overflow-hidden rounded-lg border border-line bg-surface-3" data-mascara="mapa" data-testid="v2-mapa">
        {v.mapa ? <div className="absolute inset-0 z-0">{v.mapa}</div> : v.comPino ? <MapPin className="h-8 w-8 text-forest" aria-hidden /> : null}
        <p className="absolute inset-x-0 bottom-0 z-[500] bg-white px-3 py-2 text-sm text-muted">{ENDERECO.pino}</p>
      </div>
    </div>
  );
}
