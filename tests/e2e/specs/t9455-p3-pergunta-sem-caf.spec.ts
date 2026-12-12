/*
  Pista 3 — ensaio do #4585 (E1455). A regra do Daniel: a pergunta ao proprietário só com a identidade CAF dos dois
  lados. O PR impõe-a no requestLead ("duvida"). Este ensaio pergunta se a mesma pergunta chega ao dono SEM passar
  por lá: o morador com sessão, SEM CAF, escreve direto em public.messages com a chave pública (a política
  "enviar mensagem", caso (c) da 0054: 1.º contato sobre anúncio ativo). Verde = recusado (a regra vale no servidor);
  vermelho = a pergunta passou sem CAF.
*/
import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { NO_LABORATORIO, URL_SUPABASE, CHAVE_ANON, adm, apagarContas, criarConta, criarImovelPronto, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { conversationId } from "../../../src/lib/messages/conversation-id";

const ids: string[] = [];
test.afterAll(async () => apagarContas(ids));

test("P3 E1455 — morador sem CAF não consegue mandar a pergunta direto ao dono (sem requestLead)", async () => {
  test.skip(!NO_LABORATORIO, "só no laboratório");
  const senha = novaSenha();
  const s = novoSufixo();
  const dono = await criarConta({ email: `dono.p3e1455.${s}@lab.vivanomads.test`, nome: "Dora Dona Teste", role: "owner" }, senha);
  const morador = await criarConta({ email: `mora.p3e1455.${s}@lab.vivanomads.test`, nome: "Mara Moradora Teste", role: "tenant" }, senha);
  ids.push(morador, dono);
  const imovel = await criarImovelPronto(dono, "Studio P3 E1455", { ativo: true });
  const { data: st } = await adm().from("properties").select("status").eq("id", imovel).single();
  expect(st?.status, "o anúncio está ativo").toBe("active");

  const sessao = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
  const { error: eLogin } = await sessao.auth.signInWithPassword({ email: `mora.p3e1455.${s}@lab.vivanomads.test`, password: senha });
  expect(eLogin).toBeNull();

  const { error } = await sessao.from("messages").insert({
    conversation_id: conversationId(morador, dono, imovel),
    sender_id: morador,
    receiver_id: dono,
    property_id: imovel,
    body: "Pergunta sem CAF: o condomínio inclui gás?",
  });
  const { count } = await adm().from("messages").select("id", { count: "exact", head: true }).eq("sender_id", morador).eq("receiver_id", dono);
  console.log(`P3E1455 insert=${error ? "recusado " + error.code : "ACEITO"} mensagens_no_banco=${count}`);
  expect(count, "a pergunta sem CAF não pode chegar ao dono").toBe(0);
});
