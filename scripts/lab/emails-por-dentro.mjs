#!/usr/bin/env node
/*
  E1416, cura da casca única (Gerente, 17/12): os e-mails do laboratório deixam de ser conferidos só pela CHEGADA.
  Depois dos testes de cada fatia, este comando pede ao Resend falso a lista do que foi enviado e lê cada e-mail POR
  DENTRO (GET /emails/:id, o html que foi pelo fio, como no Resend verdadeiro). Cada um tem de estar na casca única do
  Modelo 1 (faltasDoModelo1, a mesma regra da guarda de unidade).

  Uso: node scripts/lab/emails-por-dentro.mjs [base do Resend falso] [relatório .md]
       (padrão http://127.0.0.1:3999; o relatório vai também para o resumo do job, se houver)
  Sai 1 se algum e-mail estiver fora do Modelo 1, ou se o Resend falso não responder.
  O relatório leva só o assunto e o que falta: nunca o destinatário nem o corpo.
*/
import { appendFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { faltasDoModelo1 } from "../../src/lib/testes/faltas-modelo1.ts";

/** O assunto sem os números (códigos, datas, valores): os e-mails do mesmo tipo contam como um. */
const tipoDoAssunto = (assunto) => String(assunto ?? "").replace(/\d+/g, "#").trim();

export async function lerPorDentro(base) {
  const raiz = String(base).replace(/\/$/, "");
  const lista = await (await fetch(`${raiz}/__emails`)).json();
  const fora = [];
  const tipos = new Set();
  let lidos = 0;
  for (const { id } of lista) {
    const r = await fetch(`${raiz}/emails/${encodeURIComponent(id)}`);
    if (!r.ok) throw new Error(`o e-mail ${id} não se lê (${r.status})`);
    const e = await r.json();
    lidos += 1;
    tipos.add(tipoDoAssunto(e.subject));
    const faltas = faltasDoModelo1(String(e.html ?? ""));
    if (faltas.length) fora.push({ assunto: String(e.subject ?? ""), faltas });
  }
  return { lidos, tipos: tipos.size, fora };
}

function relatorio(r) {
  const linhas = ["### E-mails lidos por dentro (E1416)", "", `Lidos ${r.lidos} · tipos (assuntos) ${r.tipos} · fora do Modelo 1 ${r.fora.length}`];
  if (r.fora.length) {
    linhas.push("", "❌ fora do Modelo 1:", "", "| Assunto | O que falta |", "|---|---|");
    for (const f of r.fora) linhas.push(`| ${f.assunto.replace(/\|/g, "/")} | ${f.faltas.join("; ")} |`);
  } else if (r.lidos === 0) {
    linhas.push("", "Nenhum e-mail saiu nesta fatia.");
  }
  return linhas.join("\n") + "\n";
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const base = process.argv[2] ?? "http://127.0.0.1:3999";
  const saida = process.argv[3];
  let r;
  try {
    r = await lerPorDentro(base);
  } catch (e) {
    console.log(`::error::Leitura por dentro dos e-mails (E1416): o Resend falso não respondeu (${e instanceof Error ? e.message : e})`);
    process.exit(1);
  }
  const md = relatorio(r);
  process.stdout.write(md);
  if (saida) writeFileSync(saida, md);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  if (r.fora.length) {
    console.log(`::error::${r.fora.length} e-mail(s) fora do Modelo 1 (E1416)`);
    process.exit(1);
  }
}
