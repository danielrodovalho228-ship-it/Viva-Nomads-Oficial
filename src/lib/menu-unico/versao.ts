/*
  E1427 fatia B, MU-3 (decisão do Gerente): "a versão mostrada é a versão real da app, vinda da configuração, não o número
  de exemplo do mockup". O app (viva-nomads-app) anuncia a sua versão — Constants.expoConfig.version, a do app.json — no
  User-Agent do WebView: "VivaNomadsApp/<versão> (expo)" ou "(expo; piloto)" (src/vistoria/apresentacao.ts de lá).
  Dentro do app mostra-se essa; no navegador, sem app, a do site (package.json). PURO.
*/
import { VERSAO_DA_VIVA } from "./menu-unico.ts";

const UA_APP = /(?:^|\s)VivaNomadsApp\/(\d+\.\d+\.\d+)(?=[\s(]|$)/;

/** A versão que o app anuncia no User-Agent; null fora do app (ou se a marca não traz um número de versão). */
export function versaoDoApp(ua: string | null | undefined): string | null {
  return ua?.match(UA_APP)?.[1] ?? null;
}

/** A versão mostrada no fim do menu e nas Configurações: a do app, quando é o app; senão, a do site. */
export function versaoMostrada(ua: string | null | undefined): string {
  return versaoDoApp(ua) ?? VERSAO_DA_VIVA;
}
