"use client";

import { useState } from "react";
import { Check, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import { TIPOS_ENSAIO, type Estado } from "@/lib/prototipos/cadastro/fixtures";
import { COMODIDADES, DETALHES, ENDERECO, ESTADO_IDENTIDADE, FOTOS, TEXTO_IDENTIDADE } from "@/lib/prototipos/cadastro/textos";
import { CampoTexto, Contador, ErroCampo } from "./campos";
import { FotosVista } from "./etapa-fotos";
import { GruposFechados } from "./etapa-comodidades";
import { useRascunhoVivo } from "./rascunho-vivo";

type Props = { estado: Estado; erro: string | null };

/** Passo 1 — Tipo: linhas grandes, cada uma com uma foto real do acervo e o nome do tipo (nada de ícone num quadrado). */
export function EtapaTipo({ erro }: Props) {
  const { r, mudar } = useRascunhoVivo();
  return (
    <div>
      <fieldset aria-describedby={erro ? "tipo-erro" : undefined}>
        <legend className="sr-only">Tipo do imóvel</legend>
        <ul className="grid gap-2">
          {TIPOS_ENSAIO.map((t) => {
            const escolhido = r.tipo === t.valor;
            return (
              <li key={t.valor}>
                <label
                  className={cn(
                    "flex min-h-20 cursor-pointer items-center gap-4 rounded-lg border bg-white p-2 pr-4",
                    escolhido ? "border-forest outline outline-forest" : erro ? "border-red-200" : "border-line hover:border-ink",
                  )}
                  data-testid={`v2-tipo-${t.valor}`}
                >
                  <input type="radio" name="tipo" value={t.valor} checked={escolhido} onChange={() => mudar({ tipo: t.valor })} className="sr-only" />
                  {/* eslint-disable-next-line @next/next/no-img-element -- foto do acervo da casa */}
                  <img src={t.foto} alt="" className="h-16 w-24 shrink-0 rounded-lg object-cover" />
                  <span className="flex-1 text-base font-semibold text-ink">{t.rotulo}</span>
                  {escolhido && <Check className="h-5 w-5 shrink-0 text-forest" aria-hidden />}
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
      {erro && <ErroCampo id="tipo-erro">{erro}</ErroCampo>}
      <p className="mt-6 text-sm text-muted" data-testid="v2-identidade-passo1">
        {TEXTO_IDENTIDADE} <span className="font-semibold text-ink">{ESTADO_IDENTIDADE[r.identidade]}.</span>
      </p>
    </div>
  );
}

/** Passo 2 — Fotos: a grelha com a capa em destaque, o contador e o par de exemplo — a vista partilhada com o real. */
export function EtapaFotos({ erro }: Props) {
  const { r } = useRascunhoVivo();
  const [selecionada, setSelecionada] = useState<string | null>(null);
  // W-1 (coordenador, 06/12): os opcionais do passo real em grupos fechados, com a mesma peça; o conteúdo vem do rascunho.
  const noRascunho = <p className="pb-4 text-sm text-muted">{COMODIDADES.grupoNoRascunho}</p>;
  return (
    <>
      <FotosVista
        fotos={r.fotos.map((url) => ({ id: url, url }))}
        concluidasNoEnvio={0}
        erro={erro}
        selecionada={selecionada}
        aoSelecionar={setSelecionada}
        aoAdicionar={() => {}}
      />
      <GruposFechados grupos={(["sugestoes", "dicas", "fotografo", "video", "ia"] as const).map((id) => ({ id, titulo: FOTOS.grupos[id], conteudo: noRascunho }))} />
    </>
  );
}

/** Passo 3 — Endereço: a busca e o pino no mapa; a linha da privacidade é a ajuda da etapa. */
export function EtapaEndereco({ erro }: Props) {
  const { r } = useRascunhoVivo();
  const e = r.endereco;
  return (
    <div>
      <CampoTexto id="busca-endereco" rotulo={ENDERECO.buscar} valor={e.cep ? `${e.rua}, ${e.numero}` : ""} />
      <div className="mt-4 grid gap-4 sm:grid-cols-6">
        <CampoTexto id="cep" rotulo={ENDERECO.cep} valor={e.cep} inputMode="numeric" className="sm:col-span-2" />
        <CampoTexto id="rua" rotulo={ENDERECO.rua} valor={e.rua} className="sm:col-span-4" />
        <CampoTexto id="numero" rotulo={ENDERECO.numero} valor={erro ? "" : e.numero} inputMode="numeric" erro={erro} className="sm:col-span-2" />
        <CampoTexto id="complemento" rotulo={ENDERECO.complemento} valor={e.complemento} className="sm:col-span-4" />
        <CampoTexto id="bairro" rotulo={ENDERECO.bairro} valor={e.bairro} className="sm:col-span-3" />
        <CampoTexto id="cidade" rotulo={ENDERECO.cidade} valor={e.cidade ? `${e.cidade} (${e.uf})` : ""} className="sm:col-span-3" />
      </div>
      {/* O mapa muda por natureza: na trava de fidelidade, é uma das zonas tapadas (data-mascara). */}
      <div className="relative mt-6 flex aspect-[16/9] items-center justify-center overflow-hidden rounded-lg border border-line bg-surface-3" data-mascara="mapa" data-testid="v2-mapa">
        {e.rua ? <MapPin className="h-8 w-8 text-forest" aria-hidden /> : null}
        <p className="absolute inset-x-0 bottom-0 bg-white px-3 py-2 text-sm text-muted">{ENDERECO.pino}</p>
      </div>
    </div>
  );
}

/** Passo 4 — Detalhes: os contadores numa grelha compacta, todos à vista. */
export function EtapaDetalhes({ erro }: Props) {
  const { r, mudar } = useRascunhoVivo();
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <Contador id="quartos" rotulo={DETALHES.quartos} valor={r.quartos} aoMudar={(n) => mudar({ quartos: n })} />
      <Contador id="banheiros" rotulo={DETALHES.banheiros} valor={r.banheiros} aoMudar={(n) => mudar({ banheiros: n })} />
      <div className={cn("col-span-2 rounded-lg border bg-white p-3 sm:col-span-1", erro ? "border-red-700" : "border-line")} data-testid="v2-contador-area">
        <CampoTexto id="area" rotulo={DETALHES.area} valor={erro ? "0" : r.areaM2 ? String(r.areaM2) : ""} inputMode="numeric" erro={erro} />
      </div>
      <Contador id="pessoas" rotulo={DETALHES.pessoas} valor={r.pessoas} aoMudar={(n) => mudar({ pessoas: n })} />
      <Contador id="vagas" rotulo={DETALHES.vagas} valor={r.vagas} aoMudar={(n) => mudar({ vagas: n })} />
    </div>
  );
}

