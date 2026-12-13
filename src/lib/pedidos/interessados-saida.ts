/*
  E1418 F3 — a saída a um toque da lista de interessados: o link assinado (HMAC com o segredo do servidor), como o do
  alerta de busca. Só servidor (node:crypto): fica fora de interessados.ts, que os componentes de cliente importam.
*/
import crypto from "node:crypto";

export function assinarSaidaInteressado(id: string, segredo: string): string {
  return crypto
    .createHmac("sha256", segredo)
    .update(`interessados-cidade:${id}`)
    .digest("base64url");
}

export function conferirSaidaInteressado(
  id: string,
  assinatura: string,
  segredo: string,
): boolean {
  if (!/^[0-9a-f-]{36}$/i.test(id) || !assinatura || !segredo) return false;
  const esperado = Buffer.from(assinarSaidaInteressado(id, segredo));
  const recebido = Buffer.from(assinatura);
  return (
    esperado.length === recebido.length &&
    crypto.timingSafeEqual(esperado, recebido)
  );
}
