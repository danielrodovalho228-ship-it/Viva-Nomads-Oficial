/*
  MODELO ÚNICO de e-mail do Viva Nomads (ordem d250ea2f, item 1) — PURO (sem
  imports "@/…"), para os e-mails do app (templates.ts) e os de conta do
  Supabase (supabase/templates/) saírem do MESMO layout.
  HTML e-mail-safe: tabelas + estilo inline; modo escuro por @media
  (prefers-color-scheme) e color-scheme.
*/
import { AVISO_ANTIGOLPE, rodapeAntigolpeHtml } from "./aviso-antigolpe.ts";
import { REGRA_ANTIGOLPE } from "../seguranca/antigolpe.ts";
import { REDES_EMAIL, type RedeDoEmail } from "../../config/redes.ts";

/** `href` (E438): a imagem real do assunto (capa do anúncio, foto do parceiro) é clicável para a página dele. */
export type ImagemEmail = { src: string; alt: string; href?: string };

/**
 * Blocos do rodapé que ficam PRONTOS mas DESLIGADOS: só ligam depois do CNPJ e
 * do app nas lojas (preencher os dados e trocar `ativo` para true).
 * Redes: LIGADO com REDES_EMAIL (Prompt 35A, item 4; E1416: o Instagram e o YouTube, de src/config/redes.ts).
 */
export interface RodapeOpcional {
  lojas: { ativo: boolean; ios: string; android: string };
  redes: { ativo: boolean; links: RedeDoEmail[] };
  endereco: { ativo: boolean; texto: string };
}

export const RODAPE_OPCIONAL: RodapeOpcional = {
  lojas: { ativo: false, ios: "", android: "" },
  redes: { ativo: REDES_EMAIL.length > 0, links: [...REDES_EMAIL] },
  endereco: { ativo: false, texto: "" },
};

export function rodapeOpcionalHtml(cfg: RodapeOpcional = RODAPE_OPCIONAL): string {
  const partes: string[] = [];
  if (cfg.lojas.ativo && (cfg.lojas.ios || cfg.lojas.android)) {
    const l = [
      cfg.lojas.ios ? `<a href="${cfg.lojas.ios}" style="color:#0A4FD6;">App Store</a>` : "",
      cfg.lojas.android ? `<a href="${cfg.lojas.android}" style="color:#0A4FD6;">Google Play</a>` : "",
    ].filter(Boolean);
    partes.push(`Baixe o app: ${l.join(" · ")}`);
  }
  // E1416: as redes saem daqui para a linha social por baixo do logótipo (linhaSocialHtml).
  if (cfg.endereco.ativo && cfg.endereco.texto) partes.push(cfg.endereco.texto);
  if (!partes.length) return "";
  return `<p class="vn-mut" style="margin:10px 0 0;font-size:12.5px;line-height:1.65;color:${CINZA_EMAIL};">${partes.join("<br>")}</p>`;
}

/**
 * E1416: o símbolo de cada rede (PNG 52×52 na cor da marca, em public/). Rede sem símbolo não entra: nada de
 * ligação de reserva nem espaço vazio. O YouTube (decisão do Daniel, 15/12/2026) vai ao lado do Instagram.
 */
export const ICONE_REDE: Readonly<Record<string, string>> = { Instagram: "email-instagram.png", YouTube: "email-youtube.png" };

/** E1416: a linha social, por baixo do logótipo, na cor da marca. */
export function linhaSocialHtml(siteUrl: string, cfg: RodapeOpcional = RODAPE_OPCIONAL): string {
  if (!cfg.redes.ativo) return "";
  const icones = cfg.redes.links
    .filter((r) => ICONE_REDE[r.nome])
    .map((r) => {
      const img = `<img src="${siteUrl}/${ICONE_REDE[r.nome]}" width="26" height="26" alt="${r.nome}" style="display:block;border:0;">`;
      // E1416: rede com endereço ainda pendente (o canal do YouTube) mostra o símbolo sem ligação, nunca um endereço inventado.
      return r.url
        ? `<a href="${r.url}" aria-label="${r.nome} da Viva Nomads" rel="noopener" style="display:inline-block;margin-right:10px;text-decoration:none;">${img}</a>`
        : `<span style="display:inline-block;margin-right:10px;">${img}</span>`;
    });
  return icones.length ? `<p style="margin:0 0 12px;font-size:0;line-height:0;">${icones.join("")}</p>` : "";
}

/**
 * ORDEM-DUET-2249: a célula do conteúdo PARTE PALAVRAS LONGAS. Um código, um endereço ou um nome de variável sem
 * ponto de quebra alargava a tabela além da tela do celular (t206, alerta_vigia_validade a 390 px). overflow-wrap:
 * anywhere entra na largura mínima da tabela (break-word não entra); word-break:break-word cobre os clientes que não
 * conhecem "anywhere". Trava: e2249-emails-partem-palavras-longas.test.ts.
 */
/**
 * E1416 (mockup aprovado em 11/12): a paleta única dos e-mails. O verde-azulado da marca só no nome, no botão e nas
 * ligações; o resto é tinta, cinza e uma caixa quase branca de borda fina. Sem barra nem cartão verde.
 */
export const MARCA_EMAIL = "#0F766E";
/** E1416 (Gerente, 13/12): a identificação da empresa no rodapé. O CNPJ entra quando for emitido, não antes. */
export const IDENTIFICACAO_EMAIL = "Viva Nomads · Moradias mobiliadas de 30 a 180 dias";
export const TINTA_EMAIL = "#17323F";
export const TEXTO_EMAIL = "#33505E";
export const CINZA_EMAIL = "#7A929E";
export const BORDA_EMAIL = "#DCE7E4";
export const CAIXA_EMAIL = "#FBFDFD";

export const QUEBRA_PALAVRAS_LONGAS = "overflow-wrap:anywhere;word-break:break-word;";

const ESTILO = `<style>
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  @media (prefers-color-scheme: dark) {
    .vn-bg { background:#0f1512 !important; }
    .vn-card { background:#18211c !important; border-color:#2a3830 !important; }
    .vn-rod { background:#131a16 !important; border-color:#2a3830 !important; }
    .vn-t { color:#eaf3ee !important; }
    .vn-p { color:#cbd5d0 !important; }
    .vn-mut { color:#9fb0a7 !important; }
    .vn-box { background:#1f2b25 !important; border-color:#3a4d42 !important; }
  }
</style>`;

export function botaoEmail(url: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td class="vn-botao" style="border-radius:8px;background:${MARCA_EMAIL};">
    <a href="${url}" style="display:inline-block;padding:13px 28px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:8px;">${label}</a>
  </td></tr></table>`;
}

/**
 * Bloco "dados úteis" (imóvel, período, prazo…). Valores já vêm escapados por quem chama. E1416: o resumo do mockup —
 * caixa quase branca, borda fina, a etiqueta pequena POR CIMA do valor (nada lado a lado, cabe no celular).
 */
export function blocoDados(linhas: { rotulo: string; valor: string }[]): string {
  if (!linhas.length) return "";
  const rows = linhas
    .map(
      (l) =>
        `<tr><td style="padding:0 0 10px;"><div class="vn-mut" style="font-size:11px;font-weight:700;letter-spacing:0.07em;text-transform:uppercase;color:${CINZA_EMAIL};">${l.rotulo}</div><div class="vn-t" style="margin-top:2px;font-size:15px;font-weight:600;color:${TINTA_EMAIL};">${l.valor}</div></td></tr>`,
    )
    .join("");
  return `<table role="presentation" cellpadding="0" cellspacing="0" class="vn-box" style="width:100%;margin:0 0 20px;background:${CAIXA_EMAIL};border:1px solid ${BORDA_EMAIL};border-radius:12px;"><tr><td style="padding:16px 18px 6px;"><table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;">${rows}</table></td></tr></table>`;
}

/**
 * E1416, cerca (a): as marcas <!--vn:pre--> e <!--vn:conteudo--> separam o conteúdo de cada e-mail da moldura; o
 * retrato (e1416-retrato-conteudo.test.ts) lê só o que está entre elas. A moldura muda; o conteúdo, não.
 */
export function layoutEmail(
  inner: string,
  o: { siteUrl: string; image?: ImagemEmail; preheader?: string; rodape?: RodapeOpcional; semLinkEntrar?: boolean },
): string {
  const site = o.siteUrl;
  const hero = o.image
    ? `<tr><td style="padding:0;font-size:0;line-height:0;">${o.image.href ? `<a href="${o.image.href}">` : ""}<img src="${o.image.src}" alt="${o.image.alt}" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0;" />${o.image.href ? "</a>" : ""}</td></tr>`
    : "";
  const pre = o.preheader
    ? `<!--vn:pre--><div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;">${o.preheader}</div><!--/vn:pre-->`
    : "";
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">${ESTILO}</head><body class="vn-bg" style="margin:0;padding:0;background:#EEF3F2;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">${pre}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="vn-bg" style="background:#EEF3F2;padding:24px 12px;"><tr><td align="center">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" class="vn-card" style="max-width:600px;width:100%;background:#ffffff;border:1px solid ${BORDA_EMAIL};border-radius:14px;overflow:hidden;">
      <!--vn:conteudo-->${hero}
      <tr><td style="padding:26px 30px 14px;${QUEBRA_PALAVRAS_LONGAS}">${inner}</td></tr><!--/vn:conteudo-->
      <tr><td class="vn-rod" style="padding:18px 30px 22px;background:#F6FAF9;border-top:1px solid #E7EFED;">
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 8px;"><tr>
          <td style="vertical-align:middle;"><img src="${site}/email-mark.png" width="28" height="28" alt="Viva Nomads" style="display:block;border:0;"></td>
          <td style="vertical-align:middle;padding-left:8px;font-size:17px;font-weight:800;letter-spacing:-0.3px;"><span style="color:#0A4FD6;">Viva</span><span style="color:#5DBB1E;">Nomads</span></td>
        </tr></table>
        ${linhaSocialHtml(site, o.rodape)}
        <p class="vn-mut" style="margin:0;font-size:12.5px;line-height:1.65;color:${CINZA_EMAIL};">Se você não solicitou este e-mail, pode ignorá-lo com segurança.<br>Precisa de ajuda? <a href="${site}/ajuda" style="color:${MARCA_EMAIL};font-weight:600;text-decoration:none;">Central de Ajuda</a> · <a href="${site}" style="color:${MARCA_EMAIL};font-weight:600;text-decoration:none;">vivanomads.com.br</a> · <a href="${site}/dashboard/notificacoes" style="color:${MARCA_EMAIL};font-weight:600;text-decoration:none;">Gerenciar avisos</a></p>
        ${rodapeAntigolpeHtml(site)}
        <p class="vn-mut" style="margin:10px 0 0;font-size:12.5px;line-height:1.65;color:${CINZA_EMAIL};">${IDENTIFICACAO_EMAIL}</p>
        ${rodapeOpcionalHtml(o.rodape)}
      </td></tr>
    </table>
  </td></tr></table>
  </body></html>`;
}

/**
 * E1416, cura de 15/12: a casca ÚNICA de todo e-mail que sai. HTML que já vem no Modelo 1 (layoutEmail, a marca
 * <!--vn:conteudo-->) passa igual; fragmento solto (o aviso de entrada nova, a mensagem final de apagar conta, avisos
 * internos) entra na mesma layoutEmail — sem variante por tipo e sem segunda casca.
 */
export function comCascaUnica(html: string, siteUrl: string): string {
  return html.includes("<!--vn:conteudo-->") ? html : layoutEmail(html, { siteUrl });
}

/** Rodapé do texto puro (mesmos links do HTML). */
export function rodapeTexto(siteUrl: string): string {
  return [
    `— ${IDENTIFICACAO_EMAIL}`,
    `Precisa de ajuda? Central de Ajuda: ${siteUrl}/ajuda`,
    `Gerenciar avisos: ${siteUrl}/dashboard/notificacoes`,
    // E206: a linha antifraude do HTML também no texto puro.
    `${AVISO_ANTIGOLPE} Dicas de segurança: ${siteUrl}/seguranca`,
    // E1491: a regra pública anti-golpe, a seguir ao aviso (a mesma linha do HTML).
    REGRA_ANTIGOLPE,
    "Plataforma em fase de testes. Lançamento oficial em 2027.",
  ].join("\n");
}
