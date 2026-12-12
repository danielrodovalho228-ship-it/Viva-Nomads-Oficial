// Ponto 7a (0393): recupera os valores ANTIGOS das cobranças da taxa, só de leitura junto do Asaas (GET).
// Sem --gravar, só conta. Com --gravar, preenche só o valor que falta (nunca troca um registado).
// Imprime só contagens: nenhum id, valor ou pessoa. Segredos só no ambiente, nunca no repositório:
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... ASAAS_API_KEY=... ASAAS_ENV=production \
//     node scripts/cobrancas/recuperar-valores.ts [--gravar]
import { createClient } from "@supabase/supabase-js";
import { recuperarValoresDasCobrancas, valorDoPagamento } from "../../src/lib/payments/recuperar-valores.ts";

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
const asaas = process.env.ASAAS_API_KEY;
if (!url || !chave || !asaas) {
  console.error("Defina SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY e ASAAS_API_KEY.");
  process.exit(1);
}
const base = process.env.ASAAS_ENV === "production" ? "https://api.asaas.com/v3" : "https://sandbox.asaas.com/api/v3";
const gravar = process.argv.includes("--gravar");

// Só leitura no fornecedor: um GET por cobrança. Falha ou resposta estranha = sem resposta (nada se grava).
async function lerValor(id: string): Promise<number | null> {
  try {
    const res = await fetch(`${base}/payments/${encodeURIComponent(id)}`, { method: "GET", headers: { access_token: asaas! } });
    if (!res.ok) return null;
    return valorDoPagamento(await res.json());
  } catch {
    return null;
  }
}

const admin = createClient(url, chave, { auth: { persistSession: false } });
const r = await recuperarValoresDasCobrancas(admin, lerValor, { gravar });
console.log(`modo: ${gravar ? "gravar" : "só contar"}`);
console.log(`cobranças da taxa por preencher: ${r.semValor}`);
console.log(`lidas no fornecedor: ${r.lidasNoFornecedor} · recuperadas: ${r.recuperadas} · sem resposta: ${r.semResposta}`);
console.log(`sem cobrança no fornecedor (teste, demonstração, sem taxa): ${r.semFornecedor}`);
console.log(`gravadas agora: ${r.gravadas}`);
