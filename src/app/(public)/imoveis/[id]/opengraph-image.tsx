import { readFile } from "node:fs/promises";
import { rotuloPrecoDoImovel } from "@/lib/cartao-estadia";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getProperty } from "@/lib/data/properties";
import { motivoForaDaBusca } from "@/lib/anuncio/visibilidade-publica";
import { mesesDoCartao } from "@/lib/cartao-preco";

import { quartosTexto } from "@/lib/anuncio/plural";
import { linhaLocalizacao } from "@/lib/localizacao";
import { isExemplo } from "@/lib/demo-listing";
import { donoEhContaTeste } from "@/lib/data/dono-conta-teste";
import { ALT_PREVIA, ALT_PREVIA_EXEMPLO, MARCA_EXEMPLO_PREVIA, marcadoComoExemplo } from "@/lib/anuncio/metadados-imovel";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * E1297 perna B (ORDEM-1760): o anúncio marcado (exemplo, ou teste aberto pelo link) leva a faixa e o selo "Pronto para
 * Morar" sai da imagem; uma fonte só (marcadoComoExemplo → isExemplo, a função dos cartões da busca). Sem o imóvel
 * carregado, o id ainda decide o exemplo.
 */
async function imovelMarcado(id: string) {
  // Adequação silenciosa: o anúncio fora do público (regra única) não leva título nem valor na imagem de partilha.
  const lido = await getProperty(id);
  const p = lido && !motivoForaDaBusca(lido) ? lido : undefined;
  const marcado = isExemplo(id) || (!!p && marcadoComoExemplo(p, await donoEhContaTeste(p.ownerId)));
  return { p, marcado };
}

/** O texto alternativo da imagem de partilha: o do exemplo no anúncio marcado; o de sempre no real. */
export async function generateImageMetadata({ params }: { params?: { id?: string } | Promise<{ id?: string }> }) {
  // A rota da imagem também chama isto sem o id (só para listar as variantes): aí não há anúncio a marcar.
  const id = (await params)?.id;
  const marcado = id ? (await imovelMarcado(id)).marcado : false;
  return [{ id: "previa", alt: marcado ? ALT_PREVIA_EXEMPLO : ALT_PREVIA, size, contentType }];
}

export default async function OG({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { p, marcado: exemplo } = await imovelMarcado(id);
  // Prompt 47: o mesmo rótulo de preço do cartão (total do mês e do período).
  const preco = p ? rotuloPrecoDoImovel(p, { meses: mesesDoCartao(undefined, p.minPeriodDays) }) : null;
  const mark = await readFile(join(process.cwd(), "public/brand/novo/vn-mark-128.png"));
  const markSrc = `data:image/png;base64,${mark.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0A0A0A",
          padding: 72,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 56,
                height: 56,
                borderRadius: 12,
                background: "#FFFFFF",
              }}
            >
              <img src={markSrc} width={44} height={44} alt="" />
            </div>
            <div style={{ display: "flex", fontSize: 34, fontWeight: 800 }}>
              <span style={{ color: "#FFFFFF" }}>Viva</span>
              <span style={{ color: "#8FD63A" }}>Nomads</span>
            </div>
          </div>
          {!exemplo && p?.readyToLiveBadge && (
            <div
              style={{
                display: "flex",
                color: "white",
                fontSize: 22,
                fontWeight: 700,
                padding: "10px 22px",
                borderRadius: 999,
                background: "linear-gradient(135deg, #1c6b3a, #6CBE2A)",
              }}
            >
              Pronto para Morar
            </div>
          )}
        </div>

        {exemplo && (
          // Legível na prévia do WhatsApp (~300 px de largura, 1/4 da imagem): 56 px aqui ≈ 14 px lá, em duas linhas.
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignSelf: "stretch",
              color: "#0A0A0A",
              background: "#FACC15",
              fontSize: 56,
              fontWeight: 800,
              lineHeight: 1.1,
              padding: "14px 28px",
              borderRadius: 14,
            }}
          >
            {MARCA_EXEMPLO_PREVIA.split(" · ").map((linha) => (
              <span key={linha}>{linha}</span>
            ))}
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ color: "rgba(255,255,255,0.6)", fontSize: 26 }}>
            {p ? linhaLocalizacao(p.neighborhood, p.city, p.state) || "Imóvel mobiliado" : "Imóvel mobiliado"}
          </div>
          <div style={{ color: "white", fontSize: 58, fontWeight: 800, lineHeight: 1.08, marginTop: 10, maxWidth: 1000 }}>
            {p?.title ?? "Imóvel mobiliado para estadia de 30 a 180 dias"}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "flex-end", gap: 20 }}>
          <div style={{ color: "#6CBE2A", fontSize: 52, fontWeight: 800 }}>
            {preco ? preco.valor : ""}
          </div>
          <div style={{ color: "rgba(255,255,255,0.6)", fontSize: 28, paddingBottom: 8 }}>
            {p && preco ? `/mês${preco.estadia ? ` · ${preco.estadia}` : ""} · ${quartosTexto(p.bedrooms)}` : ""}
          </div>
        </div>
      </div>
    ),
    size
  );
}
