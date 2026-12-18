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
import { mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { emailComCodigo, emailRecuperacaoComCodigo } from "./templates-supabase.ts";
import { PIONEIRAS, emailPioneira } from "./pioneiras-e287.ts";
import { layoutEmail } from "./modelo-email.ts";
import { processarAvisos, HORA_RESUMO, LIMITE_EMAILS_DIA, type Aviso } from "../agentes/avisos-daniel.ts";
import { enviarEmailFinalPor, htmlDoTexto } from "../conta/apagar-conta-servidor.ts";
import { comCascaUnica } from "./modelo-email.ts";
import { SITE_URL } from "../site.ts";
import { emailDoAvisoDaCidade } from "../pedidos/interessados.ts";
import { lerPorDentro } from "../../../scripts/lab/emails-por-dentro.mjs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

// Remordida da Pista 3 (#4859): o código de acesso e o aviso de entrada nova saem pela ROTINA REAL (só as bordas são
// dublês: o cliente de serviço e a ligação do Auth). O modelo, o htmlDoTexto e o sendEmail são os de produção.
register(pathToFileURL("src/lib/notifications/e1416-harness/loader.mjs"));
const g = globalThis as { __e1416Admin?: unknown; __e1416Codigo?: string };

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

/** Quantos e-mails o Resend falso já aceitou; e o html/text de cada um aceite depois disso. */
async function quantosNoFalso(): Promise<number> {
  return ((await (await fetch(`${base}/__emails`)).json()) as unknown[]).length;
}
async function recebidosDesde(n: number): Promise<{ html: string | null; text: string | null }[]> {
  const lista = ((await (await fetch(`${base}/__emails`)).json()) as { id: string }[]).slice(n);
  assert.ok(lista.length > 0, "nada chegou ao Resend falso");
  return Promise.all(lista.map(async (e) => (await (await fetch(`${base}/emails/${e.id}`)).json()) as { html: string | null; text: string | null }));
}

/** Um cliente de serviço dublê para a entrada: a pessoa já entrou noutro aparelho, este é novo e o alerta nasce agora. */
function adminDeEntradaNova() {
  const tabela = (nome: string) => ({
    select: () => ({ eq: async () => ({ data: nome === "aparelhos_conhecidos" ? [{ aparelho: "Safari no iPhone" }] : [], error: null }) }),
    upsert: () => {
      const r = Promise.resolve({ data: null, error: null });
      return Object.assign(r, { select: async () => ({ data: nome === "alertas_aparelho" ? [{ id: 1 }] : [], error: null }) });
    },
  });
  return { from: tabela };
}

/** Corre um processo filho sem bloquear (o Resend falso corre neste mesmo processo de teste). */
function correr(cmd: string, args: string[], env: Record<string, string | undefined>): Promise<{ codigo: number | null; texto: string }> {
  return new Promise((ok) => {
    const f = spawn(cmd, args, { env: env as NodeJS.ProcessEnv, stdio: ["ignore", "pipe", "pipe"] });
    let texto = "";
    f.stdout!.on("data", (d) => (texto += d));
    f.stderr!.on("data", (d) => (texto += d));
    f.on("close", (codigo) => ok({ codigo, texto }));
  });
}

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

    // Código de acesso (conta nova / existente): a rotina REAL enviarCodigoPorEmail (codigo-por-email.ts).
    const { enviarCodigoPorEmail } = await import("../auth/codigo-por-email.ts");
    g.__e1416Codigo = "123456";
    for (const novo of [true, false]) {
      const desde = await quantosNoFalso();
      assert.equal(await enviarCodigoPorEmail({} as never, "pessoa@exemplo.test", novo), true, `código (novo=${novo}) não saiu`);
      // O que chegou ao Resend é o html do modelo, tal e qual (não um <p> solto que a casca embrulhou).
      const [recebido] = await recebidosDesde(desde);
      assert.equal(recebido.html, emailComCodigo(novo, "123456").html, `código (novo=${novo}): o html não é o do modelo`);
      enviados++;
    }
    // A recuperação com código (recuperar-senha.ts): a montagem dela; o envio é preso pela trava D9.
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

    // O aviso aos interessados da cidade (E1418 F3, interessados-servidor.ts): a montagem dela, pelo sendEmail real; o
    // envio do ficheiro é preso pela trava D9 (manda o html de emailDoAvisoDaCidade).
    const avisoCidade = emailDoAvisoDaCidade({ cidade: "Uberlândia", uf: "MG", linkCidade: `${SITE}/cidades/uberlandia`, linkSair: `${SITE}/interessados/sair?i=x&t=y` });
    await enviar({ to: "pessoa@exemplo.test", subject: avisoCidade.subject, html: avisoCidade.html, text: avisoCidade.text });
    enviados++;

    // O e-mail final da conta apagada (apagar-conta-actions.ts → enviarEmailFinalPor(sendEmail)).
    assert.equal(await enviarEmailFinalPor((m) => sendEmail(m))("pessoa@exemplo.test"), true);
    enviados++;

    // O aviso de entrada nova: a rotina REAL registrarEntradaDe (registrar-entrada-servidor.ts), num aparelho novo.
    const { registrarEntradaDe } = await import("../seguranca/registrar-entrada-servidor.ts");
    const desdeEntrada = await quantosNoFalso();
    const entrada = await registrarEntradaDe(adminDeEntradaNova() as never, {
      userId: "00000000-0000-4000-8000-000000000001",
      email: "pessoa@exemplo.test",
      sessaoId: "00000000-0000-4000-8000-000000000002",
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
    });
    assert.deepEqual(entrada, { ok: true, decisao: "novo" }, "o aviso de entrada nova não saiu");
    const [aviso] = await recebidosDesde(desdeEntrada);
    assert.ok(aviso.text && aviso.text.includes("\n\n"), "o aviso leva o texto em parágrafos");
    assert.equal(aviso.html, comCascaUnica(htmlDoTexto(aviso.text), SITE_URL), "aviso de entrada nova: o html não é o htmlDoTexto do texto enviado");
    enviados++;

    // Os dois avisos internos das rotas, na forma da rota (a guarda e1416-avisos-internos prende essa forma).
    await enviar({ interno: true, to: "equipe@exemplo.test", subject: "Contato — carteira (10+ imóveis ou administradora)", html: layoutEmail("<h2>Novo pedido de contato sobre carteiras</h2><p>Nome: Ana<br>E-mail: ana@exemplo.test</p>", { siteUrl: SITE }) });
    await enviar({ interno: true, to: "equipe@exemplo.test", subject: "Lead B2B — Empresa Teste", html: layoutEmail("<h2>Novo contato corporativo</h2><p>Nome: Ana<br>Empresa: Empresa Teste</p>", { siteUrl: SITE }) });
    enviados += 2;

    // O alarme do backup (scripts/backup/alarme.ts): envia direto pelo Resend, fora do sendEmail. Corre o PRÓPRIO script,
    // como o finalizar.sh o chama, com o desvio do laboratório (o mesmo do sendEmail) até ao Resend falso.
    const trab = mkdtempSync(join(tmpdir(), "e1416-alarme-"));
    writeFileSync(join(trab, "alarme_motivos.json"), JSON.stringify(["A cópia do banco falhou: teste do laboratório."]));
    const saida = await correr(process.execPath, ["scripts/backup/alarme.ts", "enviar", "copia", trab], {
      ...process.env,
      AVISO_DANIEL_EMAIL: "equipe@exemplo.test",
      RESEND_API_KEY: "",
      GITHUB_ACTIONS: "",
    });
    assert.equal(saida.codigo, 0, `o alarme não saiu: ${saida.texto}`);
    assert.match(saida.texto, /Alarme enviado por e-mail a 1 destinatário/);
    enviados++;

    const lido = await ler(base);
    assert.equal(lido.lidos, enviados, "todos os enviados foram lidos, um a um");
    assert.ok(enviados >= 15, `só ${enviados} enviados`);
    assert.deepEqual(lido.fora, []);
  } finally {
    process.env = antes;
  }
});

/**
 * Cada remetente do código (src e scripts) e onde o seu tipo é lido por dentro.
 * `html`: o que a chamada de envio do ficheiro manda como html (a mesma expressão que o D7 lê); `monta`: de onde ela vem.
 * Pista 3 (#4859): o D7 monta pela função de montar; sem estas travas, o remetente podia deixar de a usar (Y1, Y2).
 */
type Classe = "catálogo" | "D7" | "ferramenta";
const REMETENTES: Record<string, { classe: Classe; html?: RegExp; monta?: RegExp; alem?: [string, RegExp] }> = {
  "src/lib/notifications/index.ts": { classe: "catálogo" }, // montarNotificacao (todos os eventos do catálogo)
  "src/lib/fiscal/emitir.ts": { classe: "catálogo" }, // emailDocumentoFiscal
  "src/lib/seguranca/recuperacao-actions.ts": { classe: "catálogo" }, // emailCodigo2fa
  "src/lib/data/estadia-actions.ts": { classe: "catálogo" }, // emailCodigoAssinatura
  "src/lib/data/contrato-assinar-actions.ts": { classe: "catálogo" }, // emailCodigoAssinatura
  "src/lib/vinculo/actions.ts": { classe: "catálogo" }, // emailCodigoVinculo
  "src/lib/data/account-delete.ts": { classe: "catálogo" }, // emailExclusaoConta
  "src/lib/parceiros/admin-actions.ts": { classe: "catálogo" }, // emailParceriaAprovada
  "src/lib/auth/codigo-por-email.ts": { classe: "D7", html: /^\(\{ to: email, subject: assunto, html, /, monta: /const \{ assunto, html \} = emailComCodigo\(novo, codigo\);/ },
  "src/lib/auth/recuperar-senha.ts": { classe: "D7", html: /^\(\{ to: email, subject: assunto, html, /, monta: /const \{ assunto, html \} = emailRecuperacaoComCodigo\(codigo\);/ },
  "src/lib/notifications/pioneiras-e287-envio.ts": { classe: "D7", html: /\bhtml: e\.html,/, monta: /const e = emailPioneira\(p\);/ },
  "src/app/api/admin/pioneiras-e287/route.ts": { classe: "D7", html: /^\(p\)$/, monta: /enviar: \(p\) => sendEmail\(p\),[\s\S]*enviarPioneiraReal\(deps, / },
  "src/lib/agentes/avisos-daniel-servidor.ts": { classe: "D7", html: /\bhtml: m\.html,/, monta: /async enviar\(m\) \{\s*const r = await sendEmail\(/ },
  "src/lib/data/apagar-conta-actions.ts": { classe: "D7", html: /^\(m\)$/, monta: /depsDoServidor\(admin, \{[\s\S]{0,200}enviarEmail: \(m\) => sendEmail\(m\),/, alem: ["src/lib/conta/apagar-conta-servidor.ts", /enviarEmailFinal: enviarEmailFinalPor\(x\.enviarEmail\),/] },
  "src/lib/seguranca/registrar-entrada-servidor.ts": { classe: "D7", html: /\bhtml: htmlDoTexto\(m\.texto\), text: m\.texto \}/, monta: /const m = emailAparelhoNovo\(aparelho, / },
  "src/app/api/plano-gestor/route.ts": { classe: "D7", html: /\bhtml: layoutEmail\(\s*`<h2>Novo pedido de contato sobre carteiras<\/h2>/ },
  "src/app/api/empresas/route.ts": { classe: "D7", html: /\bhtml: layoutEmail\(\s*`<h2>Novo contato corporativo<\/h2>/ },
  "src/lib/data/interessados-servidor.ts": { classe: "D7", html: /\bhtml: e\.html,/, monta: /const e = emailDoAvisoDaCidade\(\{/ },
  "scripts/backup/alarme.ts": { classe: "D7", html: /\bhtml: alarme\.html, text: alarme\.texto \}/, monta: /const alarme = montarAlarme\(/ },
  "src/app/api/test-email/route.ts": { classe: "ferramenta" }, // reenvia o catálogo com a faixa de teste
  "src/lib/notifications/email.ts": { classe: "ferramenta" }, // o próprio sendEmail
};

function fontes(dir: string): string[] {
  const out: string[] = [];
  for (const n of readdirSync(join(RAIZ, dir))) {
    const p = `${dir}/${n}`;
    if (statSync(join(RAIZ, p)).isDirectory()) {
      if (!/harness$/.test(n) && n !== "node_modules") out.push(...fontes(p));
    } else if (/\.(ts|tsx|mjs|js)$/.test(n) && !/\.(test|spec)\.(ts|tsx|mjs|js)$/.test(n)) out.push(p);
  }
  return out;
}

/** Qualquer saída de e-mail para o Resend: o sendEmail (com qualquer nome), o fetch direto à API e o SDK. */
const SAIDAS_RESEND: [string, RegExp][] = [
  ["sendEmail(", /\bsendEmail\s*\(/],
  ["import do sendEmail (com outro nome)", /\bsendEmail\s+as\s+\w+|\bsendEmail\s*:\s*\w+/],
  ["import do módulo de envio", /(?:from|import\()\s*["'][^"']*(?:notifications\/email|^\.\/email)(?:\.ts)?["']/m],
  ["import relativo do módulo de envio", /(?:from|import\()\s*["']\.\/email(?:\.ts)?["']/],
  ["API do Resend", /api\.resend\.com/],
  ["SDK do Resend", /new\s+Resend\s*\(|from\s+["']resend["']/],
];

/** O código sem comentários (o ajudante da casa) e sem imports só de tipo: um comentário que fala do sendEmail não envia. */
function soCodigo(src: string): string {
  return fonteSemComentarios(src).replace(/^\s*import\s+type\b[^;]*;?$/gm, "");
}

function saidasDe(src: string): string[] {
  const codigo = soCodigo(src);
  return SAIDAS_RESEND.filter(([, re]) => re.test(codigo)).map(([n]) => n);
}

/** O nome com que o ficheiro chama o envio (sendEmail ou o apelido do import) e o texto de cada chamada. */
function chamadasDeEnvio(src: string): string[] {
  const nomes = new Set(["sendEmail"]);
  for (const m of src.matchAll(/\bsendEmail\s+as\s+(\w+)|\bsendEmail\s*:\s*(\w+)/g)) nomes.add(m[1] ?? m[2]);
  const out: string[] = [];
  const re = new RegExp(`\\b(?:${[...nomes].join("|")})\\s*\\(|\\bfetch\\(\\s*(?:url|"https://api\\.resend\\.com/emails")\\s*,`, "g");
  for (const m of src.matchAll(re)) {
    let i = m.index! + m[0].length - 1;
    if (src[i] === ",") {
      // fetch(url, { … }): a chamada é o objecto de opções, que leva o body com o html.
      i = src.indexOf("{", i);
      let d = 0;
      const ini = i;
      for (; i < src.length; i++) if (src[i] === "{") d++; else if (src[i] === "}" && --d === 0) break;
      out.push(src.slice(ini, i + 1));
      continue;
    }
    let d = 0;
    const ini = i;
    for (; i < src.length; i++) if (src[i] === "(") d++; else if (src[i] === ")" && --d === 0) break;
    out.push(src.slice(ini, i + 1));
  }
  return out.filter((c) => !/^\(\s*\w+\s*:\s*\w+[^)]*\)\s*$/.test(c) || /html/.test(c)).filter((c) => !/^\(\s*(params|p)\s*:\s*EmailParams/.test(c));
}

test("D8 censo: toda saída de e-mail para o Resend (src e scripts) está classificada (catálogo, D7 ou ferramenta)", () => {
  const todos = [...fontes("src"), ...fontes("scripts")];
  const achados = todos.filter((f) => saidasDe(readFileSync(join(RAIZ, f), "utf8")).length > 0);
  assert.ok(achados.length >= 16, `só ${achados.length} remetentes`);
  const sem = achados.filter((f) => !(f in REMETENTES)).map((f) => `${f} (${saidasDe(readFileSync(join(RAIZ, f), "utf8")).join(", ")})`);
  assert.deepEqual(sem, [], "remetente novo: o tipo dele tem de ser lido por dentro (catálogo/D2 ou D7) antes de entrar aqui");
  const fantasmas = Object.keys(REMETENTES).filter((f) => !achados.includes(f));
  assert.deepEqual(fantasmas, [], "a lista leva um remetente que já não envia");
});

test("D8 o censo vê o sendEmail com outro nome, o fetch direto à API do Resend e o SDK", () => {
  assert.deepEqual(saidasDe('import { sendEmail as enviarSemCenso } from "@/lib/notifications/email";\nawait enviarSemCenso(m);').includes("import do sendEmail (com outro nome)"), true);
  assert.ok(saidasDe('const { sendEmail: x } = await import("../notifications/email.ts");').length > 0);
  assert.ok(saidasDe('import * as correio from "@/lib/notifications/email";').length > 0);
  assert.ok(saidasDe('import { sendEmail } from "./email.ts";').length > 0);
  assert.deepEqual(saidasDe('await fetch("https://api.resend.com/emails", { method: "POST" });'), ["API do Resend"]);
  assert.deepEqual(saidasDe('const r = new Resend(chave);'), ["SDK do Resend"]);
  assert.deepEqual(saidasDe('import { Resend } from "resend";'), ["SDK do Resend"]);
  assert.deepEqual(saidasDe("const x = enviarEmail(m);"), []);
  // Um comentário que fala do sendEmail e um import só de tipo não são remetentes; o código ao lado do comentário é.
  assert.deepEqual(saidasDe("/** o { error } do sendEmail (e um lançamento) */\n// sendEmail (x)\nimport type { EmailResult } from \"./email.ts\";"), []);
  assert.ok(saidasDe('const u = "https://api.resend.com/emails"; // envio').length > 0, "o // de um URL não apaga a linha");
});

test("D9 cada remetente D7 manda o html da função de montar que o D7 lê (um envio por ficheiro, nenhum html solto)", () => {
  for (const [f, r] of Object.entries(REMETENTES)) {
    if (r.classe !== "D7") continue;
    const src = readFileSync(join(RAIZ, f), "utf8");
    const chamadas = chamadasDeEnvio(src);
    assert.equal(chamadas.length, 1, `${f}: ${chamadas.length} envios (esperado 1)`);
    assert.match(chamadas[0], r.html!, `${f}: o envio já não manda o html da função de montar`);
    if (r.monta) assert.match(src, r.monta, `${f}: a função de montar saiu do caminho do envio`);
    if (r.alem) assert.match(readFileSync(join(RAIZ, r.alem[0]), "utf8"), r.alem[1], `${r.alem[0]}: a função de montar saiu do caminho do envio`);
    // Nenhum html escrito à mão no envio, fora da moldura (layoutEmail): <p>…</p> solto reprova.
    const semMoldura = chamadas[0].replace(/layoutEmail\([\s\S]*$/, "");
    assert.doesNotMatch(semMoldura, /["'`]\s*</, `${f}: html escrito à mão no envio`);
  }
});

test("D9 a trava reprova os mutantes da Pista 3 (Y1, Y2, Y3b, Y4b)", () => {
  const codigo = readFileSync(join(RAIZ, "src/lib/auth/codigo-por-email.ts"), "utf8");
  const y1 = codigo.replace("sendEmail({ to: email, subject: assunto, html, ", "sendEmail({ to: email, subject: assunto, html: `<p>Seu código: ${codigo}</p>`, ");
  assert.notEqual(y1, codigo);
  assert.doesNotMatch(chamadasDeEnvio(y1)[0], REMETENTES["src/lib/auth/codigo-por-email.ts"].html!);
  const entrada = readFileSync(join(RAIZ, "src/lib/seguranca/registrar-entrada-servidor.ts"), "utf8");
  const y2 = entrada.replace("html: htmlDoTexto(m.texto)", "html: `<p>${m.texto}</p>`");
  assert.notEqual(y2, entrada);
  assert.doesNotMatch(chamadasDeEnvio(y2)[0], REMETENTES["src/lib/seguranca/registrar-entrada-servidor.ts"].html!);
  assert.ok(saidasDe('import { sendEmail as enviarSemCenso } from "@/lib/notifications/email";').length > 0, "Y3b");
  assert.ok(saidasDe('await fetch("https://api.resend.com/emails", {});').length > 0, "Y4b");
});

test("D10 o desvio do alarme para o Resend falso só vale no laboratório: sem INTEGRACOES_SIMULADAS, ou em produção, nada vai ao falso", async () => {
  const trab = mkdtempSync(join(tmpdir(), "e1416-alarme-guarda-"));
  writeFileSync(join(trab, "alarme_motivos.json"), JSON.stringify(["A cópia do banco falhou: teste da guarda."]));
  const casos: [string, Record<string, string>][] = [
    ["sem INTEGRACOES_SIMULADAS", { INTEGRACOES_SIMULADAS: "" }],
    ["em produção", { INTEGRACOES_SIMULADAS: "on", VERCEL_ENV: "production" }],
  ];
  for (const [nome, extra] of casos) {
    await fetch(`${base}/__limpar`, { method: "POST" });
    const s = await correr(process.execPath, ["scripts/backup/alarme.ts", "enviar", "copia", trab], {
      PATH: process.env.PATH ?? "",
      LAB_RESEND_URL: base,
      AVISO_DANIEL_EMAIL: "equipe@exemplo.test",
      ...extra,
    });
    // Sem a chave verdadeira, o alarme pede o segredo (como em produção) e não toca no Resend falso.
    assert.equal(s.codigo, 1, `${nome}: ${s.texto}`);
    assert.match(s.texto, /falta o segredo RESEND_API_KEY/, nome);
    assert.equal((await ler(base)).lidos, 0, `${nome}: o alarme foi ao Resend falso`);
  }
});
