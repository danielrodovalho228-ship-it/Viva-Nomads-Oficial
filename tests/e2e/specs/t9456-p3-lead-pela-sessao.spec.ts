/*
  E1455 (#4585), porta dos leads (decisão do Gerente: FECHA). Ensaio par do t9455: o morador com sessão, SEM CAF, cria
  um lead direto em public.leads com a chave pública (a "inquilino cria lead" da 0057) e, com esse lead, escreve ao dono
  (o caso (a) de "enviar mensagem"), sem passar pelo requestLead. Verde = os dois recusados (a 0393 tira a permissão do
  lead; o lead nasce só pelo servidor); vermelho = a pergunta chegou ao dono sem a verificação.
*/
import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { NO_LABORATORIO, URL_SUPABASE, CHAVE_ANON, adm, apagarContas, criarConta, criarImovelPronto, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { conversationId } from "../../../src/lib/messages/conversation-id";

const ids: string[] = [];
test.afterAll(async () => apagarContas(ids));

test("P3 E1455 — morador sem CAF não cria lead pela sessão nem escreve ao dono com ele (sem requestLead)", async () => {
  test.skip(!NO_LABORATORIO, "só no laboratório");
  const senha = novaSenha();
  const s = novoSufixo();
  const dono = await criarConta({ email: `dono.p3lead.${s}@lab.vivanomads.test`, nome: "Dora Dona Teste", role: "owner" }, senha);
  const morador = await criarConta({ email: `mora.p3lead.${s}@lab.vivanomads.test`, nome: "Mara Moradora Teste", role: "tenant" }, senha);
  ids.push(morador, dono);
  const imovel = await criarImovelPronto(dono, "Studio P3 lead E1455", { ativo: true });
  const { data: st } = await adm().from("properties").select("status").eq("id", imovel).single();
  expect(st?.status, "o anúncio está ativo").toBe("active");

  const sessao = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
  const { error: eLogin } = await sessao.auth.signInWithPassword({ email: `mora.p3lead.${s}@lab.vivanomads.test`, password: senha });
  expect(eLogin).toBeNull();

  const { error: eLead } = await sessao.from("leads").insert({ property_id: imovel, owner_id: dono, tenant_id: morador, status: "new" });
  const { error: eMsg } = await sessao.from("messages").insert({
    conversation_id: conversationId(morador, dono, imovel),
    sender_id: morador,
    receiver_id: dono,
    property_id: imovel,
    body: "Pergunta sem CAF pelo lead: o condomínio inclui gás?",
  });
  const { count: leads } = await adm().from("leads").select("id", { count: "exact", head: true }).eq("tenant_id", morador).eq("owner_id", dono);
  const { count: mensagens } = await adm().from("messages").select("id", { count: "exact", head: true }).eq("sender_id", morador).eq("receiver_id", dono);
  console.log(`P3LEAD lead=${eLead ? "recusado " + eLead.code : "ACEITO"} mensagem=${eMsg ? "recusada " + eMsg.code : "ACEITA"} leads_no_banco=${leads} mensagens_no_banco=${mensagens}`);
  expect(leads, "o lead pela sessão não pode nascer").toBe(0);
  expect(mensagens, "a mensagem sem verificação não pode chegar ao dono").toBe(0);
});
