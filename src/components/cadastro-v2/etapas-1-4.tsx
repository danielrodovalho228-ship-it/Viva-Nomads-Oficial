"use client";

import { useState } from "react";
import { TIPOS_ENSAIO, type Estado } from "@/lib/prototipos/cadastro/fixtures";
import { COMODIDADES, ESTADO_IDENTIDADE, FOTOS, TIPO } from "@/lib/prototipos/cadastro/textos";
import { FotosVista } from "./etapa-fotos";
import { TipoVista } from "./etapa-tipo";
import { EnderecoVista, VistaPublicaEndereco } from "./etapa-endereco";
import { DetalhesVista } from "./etapa-detalhes";
import { GruposFechados } from "./etapa-comodidades";
import { useRascunhoVivo } from "./rascunho-vivo";
import { FRASE_ENDERECO_EXATO } from "@/lib/cadastro-v2/moldura";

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

/** Passo 3 — Endereço: a vista partilhada com o real (EnderecoVista) — a busca, os campos e o mapa com o pino. */
export function EtapaEndereco({ erro }: Props) {
  const { r } = useRascunhoVivo();
  const e = r.endereco;
  return (
    <>
    {/* Dúvida 9 do #4699, opção (a) (13/12): como no real (E1436), a frase do endereço exato abre o bloco do endereço. */}
    <p data-testid="endereco-exato-protegido" className="mb-4 text-sm text-muted">{FRASE_ENDERECO_EXATO}</p>
    <EnderecoVista
      valores={{
        busca: e.cep ? `${e.rua}, ${e.numero}` : "",
        cep: e.cep,
        rua: e.rua,
        numero: erro ? "" : e.numero,
        complemento: e.complemento,
        bairro: e.bairro,
        cidade: e.cidade,
        estado: e.uf,
      }}
      erros={{ numero: erro }}
      atributos={{ cep: { inputMode: "numeric" }, numero: { inputMode: "numeric" } }}
      comPino={!!e.rua}
    />
    <VistaPublicaEndereco bairro={e.bairro} cidade={e.cidade} uf={e.uf} />
    </>
  );
}

/** Passo 4 — Detalhes: os contadores numa grelha compacta, todos à vista. */
export function EtapaDetalhes({ erro }: Props) {
  const { r, mudar } = useRascunhoVivo();
  const chave = { quartos: "quartos", banheiros: "banheiros", pessoas: "pessoas", vagas: "vagas" } as const;
  return (
    <DetalhesVista
      valores={{ quartos: r.quartos, banheiros: r.banheiros, pessoas: r.pessoas, vagas: r.vagas }}
      aoMudar={(c, n) => mudar({ [chave[c]]: n })}
      area={erro ? "0" : r.areaM2 ? String(r.areaM2) : ""}
      erros={{ area: erro }}
    />
  );
}

