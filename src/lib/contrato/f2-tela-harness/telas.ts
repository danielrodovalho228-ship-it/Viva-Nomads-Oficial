/* Harness de teste (Proposta e contrato, fatia 2): as telas reais do contrato em HTML estático. Só os testes a importam. */
import { register } from "node:module";

register("./loader.mjs", import.meta.url);

const { renderToStaticMarkup } = await import("react-dom/server");
const { createElement } = await import("react");
const telas = await import("../../../components/contrato/telas-do-contrato.tsx");

export const AGORA = Date.parse("2026-12-12T12:00:00Z");

export function dados(o: Record<string, unknown> = {}) {
  return {
    contratoId: "00000000-0000-4000-8000-0000000000c1",
    papel: "proprietario",
    status: "ativo",
    nomes: { proprietario: "Daniel Dono", inquilino: "Ana Souza" },
    conversaUrl: "/dashboard/mensagens?conversa=abc",
    assinadoProprietarioEm: "2026-12-12T09:12:00Z",
    assinadoInquilinoEm: null,
    fechada: false,
    ancoraAssinaturaEm: "2026-12-12T21:00:00Z",
    ultimoLembreteEm: null,
    primeiroPagamento: 3650,
    caucaoPrimeiroBloco: 1500,
    tipoPessoaDeQuemRecebe: "pf",
    agoraMs: AGORA,
    ...o,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const r = (C: any, props: Record<string, unknown>) => renderToStaticMarkup(createElement(C, props));
export const assinaturas = (o?: Record<string, unknown>) => r(telas.AssinaturasDoContrato, { d: dados(o) });
export const entrada = (o?: Record<string, unknown>) => r(telas.EntradaDoContrato, { d: dados(o) });
export const documentos = (o: Record<string, unknown>, docs: unknown) => r(telas.DocumentosDoContrato, { d: dados(o), docs });

export function textoDe(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/&nbsp;| /g, " ").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}
