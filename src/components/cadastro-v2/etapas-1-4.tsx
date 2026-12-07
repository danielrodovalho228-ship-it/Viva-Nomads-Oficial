"use client";

import { useState } from "react";
import { MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import { TIPOS_ENSAIO, type Estado } from "@/lib/prototipos/cadastro/fixtures";
import { COMODIDADES, DETALHES, ENDERECO, ESTADO_IDENTIDADE, FOTOS, TIPO } from "@/lib/prototipos/cadastro/textos";
import { CampoTexto, Contador } from "./campos";
import { FotosVista } from "./etapa-fotos";
import { TipoVista } from "./etapa-tipo";
import { GruposFechados } from "./etapa-comodidades";
import { useRascunhoVivo } from "./rascunho-vivo";

type Props = { estado: Estado; erro: string | null };

/**
 * Passo 1 — Tipo: a vista partilhada com o real (TipoVista) — linhas grandes, cada uma com a foto do acervo e o nome
 * do tipo, e a linha da identidade. W-1 (etapa D): os opcionais do passo real em grupos fechados, com a mesma peça; o
 * conteúdo vem do rascunho.
 */
export function EtapaTipo({ erro }: Props) {
  const { r, mudar } = useRascunhoVivo();
  const noRascunho = <p className="pb-4 text-sm text-muted">{COMODIDADES.grupoNoRascunho}</p>;
  return (
    <>
      <TipoVista tipos={TIPOS_ENSAIO} escolhido={r.tipo} aoEscolher={(tipo) => mudar({ tipo })} erro={erro} identidade={ESTADO_IDENTIDADE[r.identidade]} />
      <GruposFechados grupos={(["documento", "matricula", "importar", "ajuda"] as const).map((id) => ({ id, titulo: TIPO.grupos[id], conteudo: noRascunho }))} />
    </>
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

