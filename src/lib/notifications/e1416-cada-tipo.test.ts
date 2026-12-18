/*
  E1416, item 22 da lista-master (Gerente, 18/12): um e-mail real de CADA TIPO lido por dentro no Modelo 1 completo.
  O D2 (e1416-emails-por-dentro) lê o catálogo inteiro; estes tipos saem pelo sendEmail mas NÃO estão no catálogo, e até
  aqui só eram conferidos no html montado (moldura-nova, retrato-conteudo, avisos-internos), nunca depois do envio:
   D7 cada tipo de fora do catálogo sai pelo sendEmail REAL até ao Resend falso, montado pela MESMA função que o envio de
      produção usa, e a leitura por dentro lê todos, um a um, sem nenhum fora do Modelo 1:
        código de acesso (conta nova e conta existente) e recuperação com código (templates-supabase.ts);
        as provas às pioneiras (pioneiras-e287.ts); o aviso ao Daniel e o resumo do dia (avisos-daniel.ts, pelo
        processarAvisos); o e-mail final da conta apagada (enviarEmailFinalPor); o aviso de entrada nova com o html real
        (htmlDoTexto); os dois avisos internos das rotas (carteiras e empresas), na forma exacta da rota;
   D8 censo: cada ficheiro que chama sendEmail( está aqui classificado (catálogo, D7 ou ferramenta de teste). Um remetente
      novo sem classificação reprova, para nenhum tipo ficar sem leitura por dentro.
  Roda: node --test src/lib/notifications/e1416-cada-tipo.test.ts
*/
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { emailComCodigo, emailRecuperacaoComCodigo } from "./templates-supabase.ts";
import { PIONEIRAS, emailPioneira } from "./pioneiras-e287.ts";
import { layoutEmail } from "./modelo-email.ts";
import { processarAvisos, HORA_RESUMO, LIMITE_EMAILS_DIA, type Aviso } from "../agentes/avisos-daniel.ts";
import { enviarEmailFinalPor, htmlDoTexto } from "../conta/apagar-conta-servidor.ts";
import { emailAparelhoNovo } from "../seguranca/aparelho-novo.ts";
import { lerPorDentro } from "../../../scripts/lab/emails-por-dentro.mjs";

const SITE = "https://vivanomads.com.br";
const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = lerPorDentro as (base: string) => Promise<{ lidos: number; tipos: number; fora: { assunto: string; faltas: string[] }[] }>;

let falso: ChildProcess;
let base = "";

async function portaLivre(): Promise<number> {
  return new Promise((ok) => {
    const s = createServer().listen(0, "127.0.0.1", () => {
      const p = (s.address() as { port: number }).port;
      s.close(() => ok(p));
    });
  });
}

before(async () => {
  const porta = await portaLivre();
  falso = spawn(process.execPath, ["scripts/lab/resend-falso.mjs", String(porta)], { stdio: ["ignore", "pipe", "inherit"] });
  await new Promise<void>((ok) => falso.stdout!.on("data", (d) => String(d).includes("ouvindo") && ok()));
  base = `http://127.0.0.1:${porta}`;
});
after(() => falso?.kill());

test("D7 cada tipo de fora do catálogo sai pelo sendEmail real e é lido por dentro no Modelo 1", async () => {
  await fetch(`${base}/__limpar`, { method: "POST" });
  const antes = { ...process.env };
  const dir = mkdtempSync(join(tmpdir(), "e1416-tipo-"));
  process.env.INTEGRACOES_SIMULADAS = "on";
  process.env.LAB_RESEND_URL = base;
  process.env.LAB_OUTBOX = join(dir, "envios.jsonl");
  delete process.env.RESEND_API_KEY;
  delete process.env.EMAIL_TEST_OUTBOX;
  delete process.env.VERCEL_ENV;
  try {
    const { sendEmail } = await import("./email.ts");
    const enviar = async (m: { to: string; subject: string; html: string; text?: string; interno?: boolean; from?: string; replyTo?: string }) => {
      const r = await sendEmail(m);
      assert.ok(r.id && !r.error, `${m.subject}: ${r.error ?? "sem id"}`);
      return r;
    };
    let enviados = 0;

    // Código de acesso (conta nova / existente) e recuperação: codigo-por-email.ts e recuperar-senha.ts.
    for (const novo of [true, false]) {
      const c = emailComCodigo(novo, "123456");
      await enviar({ to: "pessoa@exemplo.test", subject: c.assunto, html: c.html });
      enviados++;
    }
    const rec = emailRecuperacaoComCodigo("123456");
    await enviar({ to: "pessoa@exemplo.test", subject: rec.assunto, html: rec.html });
    enviados++;

    // As provas às pioneiras: pioneiras-e287-envio.ts (sendEmail com o subject/html/text de emailPioneira).
    for (const p of PIONEIRAS) {
      const e = emailPioneira(p, SITE);
      await enviar({ to: "pessoa@exemplo.test", subject: e.subject, html: e.html, text: e.text });
      enviados++;
    }

    // O aviso ao Daniel e o resumo do dia: o processarAvisos real, com o envio de avisos-daniel-servidor.ts.
    const avisos: Aviso[] = Array.from({ length: LIMITE_EMAILS_DIA + 1 }, (_, i) => ({
      id: `a${i}`,
      origem_ronda: i === 0 ? "ronda-1" : null,
      assunto: `Aviso de teste ${i}`,
      corpo: "Corpo do aviso.",
      prioridade: "P2",
      link: i === 1 ? `${SITE}/admin/agentes` : null,
      origem_agente: null,
    }));
    const agora = new Date(Date.UTC(2026, 11, 18, HORA_RESUMO + 3 + 1));
    const r = await processarAvisos({
      destino: () => "equipe@exemplo.test",
      pendentes: async () => avisos,
      emailsHoje: async () => 0,
      resumoHoje: async () => false,
      reservar: async () => true,
      falhou: async (_id, erro) => assert.fail(erro),
      enviar: async (m) => {
        const s = await sendEmail({ interno: true, to: m.to, subject: m.subject, html: m.html, text: m.text, from: m.from, replyTo: m.replyTo });
        return s.error ? { ok: false, erro: s.error } : { ok: true };
      },
      agora: () => agora,
      siteUrl: SITE,
      segredo: "segredo-de-teste",
    });
    assert.deepEqual([r.enviados, r.resumidos], [LIMITE_EMAILS_DIA, 1], "os avisos e o resumo do dia saíram");
    enviados += LIMITE_EMAILS_DIA + 1;

    // O e-mail final da conta apagada (apagar-conta-actions.ts → enviarEmailFinalPor(sendEmail)).
    assert.equal(await enviarEmailFinalPor((m) => sendEmail(m))("pessoa@exemplo.test"), true);
    enviados++;

    // O aviso de entrada nova com o html REAL do envio (registrar-entrada-servidor.ts: htmlDoTexto).
    const a = emailAparelhoNovo("Chrome no Windows", "18/12/2026 06:22");
    await enviar({ to: "pessoa@exemplo.test", subject: a.assunto, html: htmlDoTexto(a.texto), text: a.texto });
    enviados++;

    // Os dois avisos internos das rotas, na forma da rota (a guarda e1416-avisos-internos prende essa forma).
    await enviar({ interno: true, to: "equipe@exemplo.test", subject: "Contato — carteira (10+ imóveis ou administradora)", html: layoutEmail("<h2>Novo pedido de contato sobre carteiras</h2><p>Nome: Ana<br>E-mail: ana@exemplo.test</p>", { siteUrl: SITE }) });
    await enviar({ interno: true, to: "equipe@exemplo.test", subject: "Lead B2B — Empresa Teste", html: layoutEmail("<h2>Novo contato corporativo</h2><p>Nome: Ana<br>Empresa: Empresa Teste</p>", { siteUrl: SITE }) });
    enviados += 2;

    const lido = await ler(base);
    assert.equal(lido.lidos, enviados, "todos os enviados foram lidos, um a um");
    assert.ok(enviados >= 15, `só ${enviados} enviados`);
    assert.deepEqual(lido.fora, []);
  } finally {
    process.env = antes;
  }
});

/** Cada remetente do código de produção e onde o seu tipo é lido por dentro. */
const REMETENTES: Record<string, "catálogo" | "D7" | "catálogo+D7" | "ferramenta"> = {
  "src/lib/notifications/index.ts": "catálogo", // montarNotificacao (todos os eventos do catálogo)
  "src/lib/fiscal/emitir.ts": "catálogo", // emailDocumentoFiscal
  "src/lib/seguranca/recuperacao-actions.ts": "catálogo", // emailCodigo2fa
  "src/lib/data/estadia-actions.ts": "catálogo", // emailCodigoAssinatura
  "src/lib/data/contrato-assinar-actions.ts": "catálogo", // emailCodigoAssinatura
  "src/lib/vinculo/actions.ts": "catálogo", // emailCodigoVinculo
  "src/lib/data/account-delete.ts": "catálogo", // emailExclusaoConta
  "src/lib/parceiros/admin-actions.ts": "catálogo", // emailParceriaAprovada
  "src/lib/auth/codigo-por-email.ts": "D7", // emailComCodigo
  "src/lib/auth/recuperar-senha.ts": "D7", // emailRecuperacaoComCodigo
  "src/lib/notifications/pioneiras-e287-envio.ts": "D7", // emailPioneira
  "src/app/api/admin/pioneiras-e287/route.ts": "D7", // emailPioneira (enviarPioneiraReal)
  "src/lib/agentes/avisos-daniel-servidor.ts": "D7", // processarAvisos
  "src/lib/data/apagar-conta-actions.ts": "D7", // enviarEmailFinalPor
  "src/lib/seguranca/registrar-entrada-servidor.ts": "D7", // emailAparelhoNovo + htmlDoTexto
  "src/app/api/plano-gestor/route.ts": "D7",
  "src/app/api/empresas/route.ts": "D7",
  "src/app/api/test-email/route.ts": "ferramenta", // reenvia o catálogo com a faixa de teste
  "src/lib/notifications/email.ts": "ferramenta", // o próprio sendEmail
};

function fontes(dir: string): string[] {
  const out: string[] = [];
  for (const n of readdirSync(join(RAIZ, dir))) {
    const p = `${dir}/${n}`;
    if (statSync(join(RAIZ, p)).isDirectory()) {
      if (!/harness$/.test(n)) out.push(...fontes(p));
    } else if (/\.(ts|tsx|mjs)$/.test(n) && !/\.test\.(ts|tsx|mjs)$/.test(n)) out.push(p);
  }
  return out;
}

test("D8 censo: cada remetente de e-mail do código está classificado (catálogo, D7 ou ferramenta)", () => {
  const achados = fontes("src").filter((f) => /\bsendEmail\(/.test(readFileSync(join(RAIZ, f), "utf8")));
  assert.ok(achados.length >= 15, `só ${achados.length} remetentes`);
  const sem = achados.filter((f) => !(f in REMETENTES));
  assert.deepEqual(sem, [], "remetente novo: o tipo dele tem de ser lido por dentro (catálogo/D2 ou D7) antes de entrar aqui");
  const fantasmas = Object.keys(REMETENTES).filter((f) => !achados.includes(f));
  assert.deepEqual(fantasmas, [], "a lista leva um remetente que já não envia");
});
