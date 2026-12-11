"use client";

import type { ReactNode } from "react";
import { OPERACOES, type Operacao } from "@/lib/anuncio/operacao";
import { TEXTO_HABITAVEL, TEXTO_IPTU, type DeclaracoesPasso10 } from "@/lib/anuncio/requisitos-passo10";
import { IDENTIDADE_OPCIONAL } from "@/lib/identidade/situacao";
import { useEstadoIdentidade } from "@/lib/identidade/use-estado-identidade";
import { ESTADO_IDENTIDADE, REVISAO } from "@/lib/prototipos/cadastro/textos";
import { DocumentosVista } from "@/components/cadastro-v2/etapa-revisao";
import { GruposFechados } from "@/components/cadastro-v2/etapa-comodidades";
import { ConvencaoDoCondominio } from "./declaracoes-passo10";
import { VerificarIdentidade } from "./etapa-onde-fica";

/**
 * E1436 (fatia 1) — a etapa 9, "Documentos e confiança" (mockups e1436-cadastro-completo): o documento do imóvel, a sua
 * identidade, quem opera o imóvel e as declarações. Antes moravam na revisão (E104, E271, decisão de 06/12); as peças, as
 * regras e os testids são os mesmos. A nota fiscal da taxa e o estado de cada item com a consequência entram na fatia 2.
 * Verificar a identidade (opcional, grupo fechado) também mora aqui: o documento do imóvel só se confere com a identidade
 * confirmada, e a confirmação noutra etapa deixava o documento "recebido" sem caminho na mesma tela.
 */
export function EtapaDocumentos(p: {
  /** E1322: null = quem opera ainda não foi respondido. */
  operacao: Operacao | null;
  setOperacao: (v: Operacao) => void;
  /** O documento da sublocação ou da gestão (DocumentoDaOperacao). */
  documentoOperacao: ReactNode;
  declaracoes: DeclaracoesPasso10;
  setDeclaracoes: (d: DeclaracoesPasso10) => void;
  emCondominio: boolean;
  /** O documento do imóvel (DocumentoDoImovel). */
  documentoImovel: ReactNode;
}) {
  // E748: a situação da identidade vem de uma fonte só (a mesma do Passo 1, IdentidadeOpcional).
  // O grupo "Verificar a identidade" recarrega-a ao confirmar.
  const { situacao, recarregar } = useEstadoIdentidade();
  const chaveIdentidade = situacao?.situacao ?? null;
  return (
    <div data-testid="etapa-documentos">
      <DocumentosVista
        documento={p.documentoImovel}
        identidade={{
          // Enquanto a situação não chega, só o nome; nunca um estado inventado.
          titulo: chaveIdentidade ? ESTADO_IDENTIDADE[chaveIdentidade] : "Identidade",
          texto: IDENTIDADE_OPCIONAL,
        }}
        operacoes={OPERACOES}
        operacao={p.operacao}
        aoOperacao={(v) => p.setOperacao(v as Operacao)}
        juntoOperacao={p.documentoOperacao}
        declaracoes={[
          { chave: "iptu", rotulo: TEXTO_IPTU, marcada: p.declaracoes.iptuOk, aoMudar: (m) => p.setDeclaracoes({ ...p.declaracoes, iptuOk: m }) },
          { chave: "habitavel", rotulo: TEXTO_HABITAVEL, marcada: p.declaracoes.habitavel, aoMudar: (m) => p.setDeclaracoes({ ...p.declaracoes, habitavel: m }) },
        ]}
        juntoDeclaracoes={p.emCondominio ? <div className="mt-3"><ConvencaoDoCondominio valor={p.declaracoes} onChange={p.setDeclaracoes} /></div> : null}
      />
      <GruposFechados grupos={[{ id: "identidade", titulo: REVISAO.grupos.identidade, conteudo: <div className="pb-4"><VerificarIdentidade onConfirmada={() => void recarregar()} /></div> }]} />
    </div>
  );
}
