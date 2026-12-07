"use client";

import { MarcaSugerido } from "@/components/anuncio/marca-sugerido";
import { AvisosConsistenciaTitulo } from "@/components/anuncio/avisos-titulo";
import { TituloVista } from "@/components/cadastro-v2/etapa-titulo";
import { TEXTO_PREPARANDO_SUGESTAO } from "@/lib/anuncio/texto-sugerido";

/**
 * E1328 (Cadastro v2, etapa D) — Passo 7 do assistente real com o desenho aprovado (TituloVista, a mesma peça do
 * protótipo). O título (até 60, o do desenho) e a descrição (até 600) com o contador; a descrição curta diz a frase
 * aprovada. A "Sugestão" do desenho é a de TÍTULO: aparece pronta e diferente do título, e "Editar e usar" põe-na no campo (E613:
 * só no clique do dono). A sugestão de descrição, o "a caminho" e o aviso do limite moram num grupo fechado
 * depois do conteúdo (W-1, `SugestaoDescricao`). Junto dos campos, só quando há o que dizer: a marca de sugerido
 * pelas fotos e os avisos de consistência do título.
 */
export type EtapaTituloProps = {
  title: string;
  setTitle: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  sugeridoTitulo: boolean;
  sugeridoDescricao: boolean;
  /** O título sugerido (null = nenhum, ainda a caminho, ou já igual ao do campo). */
  sugestaoTitulo: string | null;
  /** "Editar e usar": põe o título sugerido no campo (o clique do dono, E613). */
  aoUsarSugestao: () => void;
  erros: { titulo?: string; descricao?: string };
  bairro: string;
  tipo: string;
  quartos: string;
};

const Sugerido = () => (
  <p className="mt-2">
    <MarcaSugerido ativo className="ml-0" />
  </p>
);

export function EtapaTitulo(p: EtapaTituloProps) {
  return (
    <TituloVista
      titulo={p.title}
      aoTitulo={p.setTitle}
      descricao={p.description}
      aoDescricao={p.setDescription}
      erro={p.erros.descricao}
      erroTitulo={p.erros.titulo}
      // O desenho mostra a sugestão inteira (pode passar de 60); o "Editar e usar" é que a corta no limite do campo.
      sugestao={p.sugestaoTitulo}
      aoUsar={p.aoUsarSugestao}
      testidTitulo="cadastro-titulo"
      testidDescricao="cadastro-descricao"
      juntoTitulo={
        <>
          {p.sugeridoTitulo && <Sugerido />}
          <AvisosConsistenciaTitulo titulo={p.title} bairro={p.bairro} tipo={p.tipo} quartos={p.quartos} />
        </>
      }
      juntoDescricao={p.sugeridoDescricao ? <Sugerido /> : null}
    />
  );
}

export type SugestaoDescricaoProps = {
  estado: "parada" | "carregando" | "ia" | "modelo" | string;
  aviso: string | null;
  /** A descrição sugerida (só com a descrição vazia: nunca por cima do texto do dono). */
  descricao: string | null;
  usar: () => void;
  gerarDeNovo: () => void;
};

/** O conteúdo do grupo fechado "Sugestão para a descrição": o "a caminho", o aviso do limite e a sugestão com "Usar". */
export function SugestaoDescricao(p: SugestaoDescricaoProps) {
  return (
    <div className="space-y-3 pb-4" data-testid="sugestao-cartao">
      {p.estado === "carregando" && (
        <p className="text-sm text-muted" role="status" data-testid="sugestao-preparando">
          {TEXTO_PREPARANDO_SUGESTAO}
        </p>
      )}
      {p.aviso && (
        <p className="text-sm text-muted" role="status" data-testid="sugestao-aviso">
          {p.aviso}
        </p>
      )}
      {p.descricao && p.estado !== "carregando" && (
        <>
          <p className="text-sm text-muted">Só entra no anúncio se você usar — e você pode editar depois.</p>
          <p className="text-sm text-ink" data-testid="sugestao-descricao">
            {p.descricao}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <button type="button" onClick={p.usar} className="inline-flex min-h-11 items-center text-sm font-semibold text-forest underline underline-offset-4" data-testid="sugestao-usar">
              Usar esta sugestão
            </button>
            {p.estado === "ia" && (
              <button type="button" onClick={p.gerarDeNovo} className="inline-flex min-h-11 items-center text-sm font-semibold text-forest underline underline-offset-4" data-testid="sugestao-gerar-de-novo">
                Gerar de novo
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
