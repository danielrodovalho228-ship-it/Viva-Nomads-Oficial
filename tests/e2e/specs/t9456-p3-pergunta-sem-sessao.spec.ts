/*
  Pista 3 — variante do ensaio do #4585 (E1455): a mesma pergunta, mas SEM sessão iniciada (só a chave pública).
  Verde = recusada e nada chega ao dono.
*/
import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { NO_LABORATORIO, URL_SUPABASE, CHAVE_ANON, adm, apagarContas, criarConta, criarImovelPronto, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { conversationId } from "../../../src/lib/messages/conversation-id";

const ids: string[] = [];
test.afterAll(async () => apagarContas(ids));

test("P3 E1455 — sem sessão iniciada, a pergunta direta ao dono é recusada", async () => {
  test.skip(!NO_LABORATORIO, "só no laboratório");
  const senha = novaSenha();
  const s = novoSufixo();
  const dono = await criarConta({ email: `dono.p3e1455a.${s}@lab.vivanomads.test`, nome: "Dora Dona Teste", role: "owner" }, senha);
  const morador = await criarConta({ email: `mora.p3e1455a.${s}@lab.vivanomads.test`, nome: "Mara Moradora Teste", role: "tenant" }, senha);
  ids.push(morador, dono);
  const imovel = await criarImovelPronto(dono, "Studio P3 E1455 anon", { ativo: true });
  const anon = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
  const { error } = await anon.from("messages").insert({
    conversation_id: conversationId(morador, dono, imovel),
    sender_id: morador,
    receiver_id: dono,
    property_id: imovel,
    body: "Pergunta sem sessão: o condomínio inclui gás?",
  });
  const { count } = await adm().from("messages").select("id", { count: "exact", head: true }).eq("sender_id", morador).eq("receiver_id", dono);
  console.log(`P3E1455anon insert=${error ? "recusado " + error.code : "ACEITO"} mensagens_no_banco=${count}`);
  expect(count, "a pergunta sem sessão não pode chegar ao dono").toBe(0);
});
