import { redirect } from "next/navigation";

/* ORDEM-DUET-1992 (correção 4): o link de confirmação do fluxo antigo (e-mails já enviados) leva à página nova. */
export default function ConfirmarExclusaoPage() {
  redirect("/privacidade/apagar-conta");
}
