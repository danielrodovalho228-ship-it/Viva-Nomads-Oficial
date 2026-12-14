import { expect, type Locator } from "@playwright/test";
import { lerSaida, liberarLimiteCodigo } from "./laboratorio";

/*
  Segurança F2 — o passo do código da confirmação extra nas ações de dinheiro, no laboratório: o código chega ao e-mail
  (a saída do laboratório). `clicar` dispara a ação que pede o código; depois o código vai no campo `${prefixo}-codigo`.
*/
async function emailsPara(email: string) {
  return (await lerSaida()).filter((l) => l.servico === "email" && l.para === email) as { corpo?: string }[];
}

export async function comCodigoDoEmail(escopo: Locator, prefixo: string, email: string, clicar: () => Promise<void>, codigoErrado?: string): Promise<void> {
  await liberarLimiteCodigo();
  const antes = (await emailsPara(email)).length;
  await clicar();
  await expect.poll(async () => (await emailsPara(email)).length, { message: "o código chegou ao e-mail", timeout: 20_000 }).toBeGreaterThan(antes);
  const certo = ((await emailsPara(email)).at(-1)?.corpo ?? "").match(/(\d{6})/)?.[1] ?? "";
  expect(certo, "o e-mail traz o código").toMatch(/^\d{6}$/);
  await expect(escopo.getByTestId(`${prefixo}-confirmacao`)).toContainText("Confirme que é você");
  await escopo.getByTestId(`${prefixo}-codigo`).fill(codigoErrado ?? certo);
  await escopo.getByTestId(`${prefixo}-confirmar`).click();
}
