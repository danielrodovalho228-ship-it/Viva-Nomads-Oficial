/*
  §29, fatia 5 — o cabeçalho da estadia, a partir da linha do contrato (sem outras leituras): o que as subtelas que
  só mostram "imóvel · contrato" precisam. Os mesmos valores da vista da Estadia (carregarEstadia): o número público
  do contrato e o "Imóvel" de recurso. O pedido de encerramento tem a mesma forma da vista.
*/
import { numeroPublicoContrato } from "../contrato-ref.ts";
import type { PapelEstadia } from "./estadia.ts";

export interface LinhaDoCabecalho {
  id: string;
  status: string;
  property_id: string;
  properties?: { title?: string | null; city?: string | null } | null;
}

export interface CabecalhoDaEstadia {
  id: string;
  numero: string;
  papel: PapelEstadia;
  status: string;
  imovel: { id: string; titulo: string; cidade: string | null };
}

export interface EncerramentoView {
  id: string;
  motivo: string;
  status: string;
  criadoEm: string;
  texto: string | null;
}

export function cabecalhoDaLinha(c: LinhaDoCabecalho, papel: PapelEstadia): CabecalhoDaEstadia {
  return {
    id: c.id,
    numero: numeroPublicoContrato(c.id),
    papel,
    status: c.status,
    imovel: { id: c.property_id, titulo: c.properties?.title ?? "Imóvel", cidade: c.properties?.city ?? null },
  };
}

export function encerramentoDaLinha(e: { id: string; motivo: string; status: string; criado_em: string; texto: string | null } | null): EncerramentoView | null {
  return e ? { id: e.id, motivo: e.motivo, status: e.status, criadoEm: e.criado_em, texto: e.texto } : null;
}
