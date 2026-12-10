/*
  E1368 (i) — guarda das páginas públicas de SERVIÇOS. Chamada na 1ª linha de cada página (e do generateMetadata da
  página do parceiro), antes de ler dados. Flag desligada: redireccionamento TEMPORÁRIO (a porta volta com a flag) ou 404.
*/
import { notFound, redirect } from "next/navigation";
import { servicosPublicosLigados } from "@/lib/flags";
import { saidaSemServicos, type PaginaServicos } from "./servicos-publicos-regra";

export function exigirServicosPublicos(pagina: PaginaServicos): void {
  if (servicosPublicosLigados()) return;
  const saida = saidaSemServicos(pagina);
  if (saida.tipo === "redirecionar") redirect(saida.para);
  notFound();
}
