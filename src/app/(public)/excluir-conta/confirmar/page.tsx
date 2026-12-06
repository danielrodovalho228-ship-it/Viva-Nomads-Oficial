import { redirect } from "next/navigation";

/* ORDEM-DUET-1992 (correção 4): o link de confirmação do fluxo antigo (e-mails já enviados) leva à página do painel (ORDEM-DUET-1997, decisão 2). */
export default function ConfirmarExclusaoPage() {
  redirect("/dashboard/conta/apagar");
}
