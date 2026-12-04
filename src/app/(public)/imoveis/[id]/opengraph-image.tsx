import { readFile } from "node:fs/promises";
import { rotuloPrecoDoImovel } from "@/lib/cartao-estadia";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getProperty } from "@/lib/data/properties";
import { mesesDoCartao } from "@/lib/cartao-preco";

import { quartosTexto } from "@/lib/anuncio/plural";
import { linhaLocalizacao } from "@/lib/localizacao";
import { isExemplo } from "@/lib/demo-listing";
import { MARCA_EXEMPLO_PREVIA } from "@/lib/anuncio/metadados-imovel";

export const alt = "Imóvel no Viva Nomads";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OG({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await getProperty(id);
  // E1297 perna B: o exemplo leva a marca visível na imagem da prévia (decide pelo id).
  const exemplo = isExemplo(id);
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
          {p?.readyToLiveBadge && (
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
          <div
            style={{
              display: "flex",
              alignSelf: "flex-start",
              color: "#0A0A0A",
              background: "#FACC15",
              fontSize: 30,
              fontWeight: 800,
              padding: "12px 24px",
              borderRadius: 12,
            }}
          >
            {MARCA_EXEMPLO_PREVIA}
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
