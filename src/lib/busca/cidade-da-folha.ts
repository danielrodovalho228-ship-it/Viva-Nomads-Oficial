/*
  E1397 (cura do Gerente, 11/12) — a cidade da folha "Buscar" quando a cidade da URL muda com a folha aberta. PURO.
  A /buscar lê a URL depois da hidratação: quem toca na barra logo ao carregar abre a folha antes de a cidade chegar.
  Enquanto a pessoa não tiver escrito nada no campo, a folha acompanha a URL; se já escreveu (ou escolheu), fica o dela.
*/
import { rotuloDaCidade } from "./cidades-da-busca.ts";

export function cidadeQuandoUrlMuda(r: { atual: string; mexeu: boolean; urlNova: string | null | undefined }): string {
  if (r.mexeu) return r.atual;
  return rotuloDaCidade(r.urlNova) ?? "";
}
