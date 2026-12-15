import { NextResponse } from "next/server";
import { sendEmail } from "@/lib/notifications/email";
import { consumirLimite, ipHash, HORA } from "@/lib/limites";
import { SITE_URL, SUPORTE_EMAIL } from "@/lib/site";
import { layoutEmail } from "@/lib/notifications/modelo-email";
import { CARTEIRAS_MINIMO_IMOVEIS } from "@/config/planos";
import { escaparHtml, validarLeadGestor } from "@/lib/cobranca/plano-gestor-lead";
import { HREF_FALE_COM_A_VIVA_GERAL, planoGestorPublico } from "@/config/plano-gestor-publico";

export const dynamic = "force-dynamic";

/**
 * Prompt 078 (16/11/2026): o pedido de contato "Fale com a Viva sobre carteiras" (carteira a partir de
 * CARTEIRAS_MINIMO_IMOVEIS imóveis ou administradora) → e-mail ao admin. Antes era o lead do Plano Gestor (ordem f768b951);
 * o endereço da rota ficou o mesmo. Nada é gravado no banco. Rota pública: valida e limita por IP.
 */
export async function POST(request: Request) {
  // E1375 (ORDEM-DUET-2205): com o plano gestor estacionado (flag desligada), a rota recusa o envio antes de tudo — nada é
  // validado nem enviado. O contacto das carteiras é o canal geral (Fale com a Viva).
  if (!planoGestorPublico()) {
    return NextResponse.json({ error: `Este formulário não está disponível. Fale com a Viva em ${HREF_FALE_COM_A_VIVA_GERAL}.` }, { status: 404 });
  }
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const v = validarLeadGestor(body);
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });

  if (!(await consumirLimite(`plano-gestor:ip:${ipHash(request)}`, 5, HORA))) {
    return NextResponse.json(
      { error: "Recebemos vários envios seguidos. Tente de novo em alguns minutos." },
      { status: 429 },
    );
  }

  const { lead } = v;
  const campos: [string, string][] = [
    ["Nome", lead.nome],
    ["E-mail", lead.email],
    ["Telefone", lead.telefone || "—"],
    ["Imóveis ativos (estimativa)", lead.imoveis ? String(lead.imoveis) : "—"],
  ];
  const r = await sendEmail({
    interno: true,
    to: process.env.EMPRESAS_LEAD_EMAIL ?? SUPORTE_EMAIL,
    subject: `Contato — carteira (${CARTEIRAS_MINIMO_IMOVEIS}+ imóveis ou administradora)`,
    // E1416 (Dúvida 3 do #4715): o aviso à equipa na moldura nova; o conteúdo não muda.
    html: layoutEmail(
      `<h2>Novo pedido de contato sobre carteiras</h2><p>${campos.map(([k, x]) => `${escaparHtml(k)}: ${escaparHtml(x)}`).join("<br>")}</p>`,
      { siteUrl: SITE_URL },
    ),
    text: campos.map(([k, x]) => `${k}: ${x}`).join("\n"),
  });
  return NextResponse.json({ ok: true, delivered: !r.demo });
}
