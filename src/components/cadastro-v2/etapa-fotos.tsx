"use client";

import type { ReactNode } from "react";
import { Check, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { MINIMO_FOTOS } from "@/lib/prototipos/cadastro/fixtures";
import { FOTOS } from "@/lib/prototipos/cadastro/textos";
import { PARES_EXEMPLO } from "@/lib/fotos/guia";
import { textoContador } from "@/lib/cadastro-v2/fotos";
import { ErroCampo } from "./campos";

const TIPO_ARRASTO = "application/x-vn-foto";

/**
 * Uma foto da grelha: o mesmo formato no ensaio do protótipo e na galeria do rascunho. `naoImovel` (E133): sinalizada
 * "não parece ser do imóvel" e ainda sem confirmação — a casa leva data-nao-imovel="1" e nunca o selo "Capa".
 */
export type FotoDaGrelha = { id: string; url: string; naoImovel?: boolean };

/**
 * Cadastro v2 (E1328), etapa D — Passo 2 (Fotos): a vista CONTROLADA da grelha do protótipo (E1325), sem estado próprio.
 * O protótipo dá-lhe as fotos do ensaio; o assistente real, as do rascunho e o envio de verdade. Em repouso é o desenho
 * aprovado: o contador "N de 8 mínimas", a capa dobrada com o selo, os números, o botão tracejado e o par de exemplo.
 * Tocar numa foto seleciona-a (e tocar outra vez fecha); só então aparecem as ações que o assistente passar (`acoes`).
 * Arrastar uma foto sobre outra chama `aoMover` (a ordem do anúncio; a 1ª é a capa).
 */
export function FotosVista(p: {
  fotos: readonly FotoDaGrelha[];
  /** E259: as fotos já concluídas no envio contam no contador. */
  concluidasNoEnvio: number;
  erro: string | null;
  selecionada: string | null;
  aoSelecionar: (id: string | null) => void;
  aoAdicionar: () => void;
  aoMover?: (de: number, para: number) => void;
  /** Arquivos soltos na grelha (arrastados do computador): o mesmo envio do "Adicionar fotos". */
  aoSoltarArquivos?: (arquivos: File[]) => void;
  /** O que aparece com uma foto selecionada (capa, remover…), logo abaixo da grelha. */
  acoes?: ReactNode;
  /** O texto do botão enquanto envia ("Enviando 2 de 5…"); fora do envio, "Adicionar fotos". */
  textoBotao?: string;
  ocupado?: boolean;
}) {
  const total = p.fotos.length + p.concluidasNoEnvio;
  const par = PARES_EXEMPLO[0];
  return (
    <div>
      <p className={cn("text-sm font-semibold", total >= MINIMO_FOTOS ? "text-forest" : "text-ink")} data-testid="v2-fotos-contador">
        {textoContador(p.fotos.length, p.concluidasNoEnvio)}
      </p>
      <ol
        className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4"
        onDragOver={(e) => {
          if (p.aoSoltarArquivos && e.dataTransfer.types.includes("Files")) e.preventDefault();
        }}
        onDrop={(e) => {
          if (!p.aoSoltarArquivos || !e.dataTransfer.files.length) return;
          e.preventDefault();
          p.aoSoltarArquivos(Array.from(e.dataTransfer.files));
        }}
        data-testid="v2-fotos-grelha"
      >
        {p.fotos.map((f, i) => {
          const aberta = p.selecionada === f.id;
          return (
            <li
              key={f.id}
              className={cn("relative overflow-hidden rounded-lg bg-surface-3", i === 0 ? "col-span-2 row-span-2 aspect-[4/3]" : "aspect-[4/3]", aberta && "ring-2 ring-forest ring-offset-2")}
              draggable
              // A posição arrastada viaja no próprio arrasto (a vista não guarda estado).
              onDragStart={(e) => e.dataTransfer.setData(TIPO_ARRASTO, String(i))}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const de = Number.parseInt(e.dataTransfer.getData(TIPO_ARRASTO), 10);
                if (Number.isInteger(de) && p.aoMover) p.aoMover(de, i);
              }}
              data-nao-imovel={f.naoImovel ? "1" : undefined}
              data-testid={`v2-foto-${i + 1}`}
            >
              <button type="button" className="block h-full w-full" aria-pressed={aberta} aria-label={`Foto ${i + 1}: ${aberta ? "fechar as ações" : "ver as ações"}`} onClick={() => p.aoSelecionar(aberta ? null : f.id)} data-testid={`v2-foto-tocar-${i + 1}`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- a foto do imóvel (do acervo no ensaio, do envio no real) */}
                <img src={f.url} alt={`Foto ${i + 1}`} className="h-full w-full object-cover" />
              </button>
              {i === 0 && f.naoImovel ? (
                <span className="absolute left-2 top-2 rounded-full bg-white px-2 py-1 text-xs font-semibold text-red-700" data-testid="v2-capa-bloqueada">
                  {FOTOS.capaBloqueada}
                </span>
              ) : (
                <span className="absolute left-2 top-2 rounded-full bg-white px-2 py-1 text-xs font-semibold text-ink">{i === 0 ? FOTOS.capa : i + 1}</span>
              )}
            </li>
          );
        })}
        <li className={cn("aspect-[4/3]", p.fotos.length === 0 && "col-span-2 row-span-2")}>
          <button
            type="button"
            onClick={p.aoAdicionar}
            disabled={p.ocupado}
            className={cn("flex h-full w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-white text-sm font-semibold text-ink active:bg-surface-3", p.erro ? "border-red-700" : "border-ink")}
            data-testid="v2-fotos-adicionar"
          >
            <Plus className="h-5 w-5" aria-hidden /> {p.textoBotao ?? FOTOS.adicionar}
          </button>
        </li>
      </ol>
      {p.selecionada && p.acoes && (
        <div className="mt-3" data-testid="v2-foto-acoes">
          {p.acoes}
        </div>
      )}
      {p.erro && <ErroCampo id="fotos-erro">{p.erro}</ErroCampo>}
      <section className="mt-8" aria-labelledby="dica-fotos">
        <h2 id="dica-fotos" className="text-sm font-semibold text-ink">
          {FOTOS.dicaTitulo}
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {[
            { src: par.ruim, bom: false },
            { src: par.bom, bom: true },
          ].map((e) => (
            <figure key={e.src} className="overflow-hidden rounded-lg border border-line bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element -- par de exemplo do acervo (public/guia-fotos) */}
              <img src={e.src} alt={`${par.ambiente}: exemplo ${e.bom ? "bom" : "ruim"}`} className="aspect-[4/3] w-full object-cover" />
              <figcaption className={cn("flex items-center gap-2 px-3 py-2 text-sm font-semibold", e.bom ? "text-forest" : "text-red-700")}>
                {e.bom ? <Check className="h-4 w-4" aria-hidden /> : <X className="h-4 w-4" aria-hidden />}
                {e.bom ? FOTOS.dicaAssim : FOTOS.dicaEvite}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  );
}
