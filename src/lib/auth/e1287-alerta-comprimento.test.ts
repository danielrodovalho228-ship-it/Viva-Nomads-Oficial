/*
  E1287 (ESPEC-E1287 final, ORDEM-DUET 1694) — o alerta em tempo real quando o código de acesso sai com o comprimento
  errado, e o N1 (as frases e o formulário leem a constante do seu código).
  Corre o envio REAL (enviarCodigoPorEmail) e os alertas REAIS (alertas-operacionais + push-admins) com as bordas em
  dublê (src/lib/auth/e1287-harness/loader.mjs). As horas fixam-se com `agora`, nunca com o relógio real.
  Roda: node --test src/lib/auth/e1287-alerta-comprimento.test.ts
*/
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { TAMANHO_CODIGO } from "../seguranca/codigo-acesso.ts";

register(pathToFileURL("src/lib/auth/e1287-harness/loader.mjs"));

type Desfecho = Record<string, unknown>;
type Envio = { enviarCodigoPorEmail: (admin: unknown, email: string, novo: boolean, usuarioId?: string) => Promise<boolean> };
type Alertas = {
  alertarCodigoComComprimentoErrado: (n: number, agora?: Date) => Promise<void>;
  alertarFalhaDeEmail: (agora?: Date) => Promise<void>;
};
const envio = async () => (await import("./codigo-por-email.ts")) as unknown as Envio;
const alertas = async () => (await import("../notifications/alertas-operacionais.ts")) as unknown as Alertas;

// Valores marcados: se aparecerem em algo que saiu, a trava T4 cai.
const CODIGO_8 = "87654321";
const EMAIL = "marcado.e1287@exemplo.invalid";
const USUARIO = "a1b2c3d4-e128-4e12-8e12-e1287e1287e1";
const IP = /\b\d{1,3}(?:\.\d{1,3}){3}\b/;
const MARCA = "[ALERTA CRÍTICO E1287]";
const OPERACIONAL = "11111111-1111-4111-8111-111111111111";
const SEM_ALERTAS = "22222222-2222-4222-8222-222222222222";
const H10 = new Date("2026-12-03T10:15:00.000Z");
const H10b = new Date("2026-12-03T10:59:59.000Z");
const H11 = new Date("2026-12-03T11:00:01.000Z");

type Fake = { chaves: Set<string>; inserts: { chave: string; tipo: string }[] };
function fakeAdmin(o: { falhaChave?: string; perfisLanca?: boolean; insertLanca?: boolean } = {}): Fake {
  const chaves = new Set<string>();
  const inserts: { chave: string; tipo: string }[] = [];
  return {
    chaves,
    inserts,
    from(t: string) {
      if (t === "automacoes_envios")
        return {
          insert: async (row: { chave: string; tipo: string }) => {
            inserts.push(row);
            if (o.insertLanca) throw new Error("a ligação ao banco caiu");
            if (o.falhaChave) return { error: { code: o.falhaChave, message: "o banco não respondeu" } };
            if (chaves.has(row.chave)) return { error: { code: "23505", message: "duplicate key" } };
            chaves.add(row.chave);
            return { error: null };
          },
        };
      if (t === "profiles")
        return {
          select: () => ({
            eq: async () => {
              if (o.perfisLanca) throw new Error("a leitura dos admins rebentou");
              return {
                data: [
                  { id: OPERACIONAL, role: "admin", recebe_avisos_ceo: false, recebe_alertas_operacionais: true, email: "op@equipe.invalid", full_name: "Op", notif_email: true },
                  { id: SEM_ALERTAS, role: "admin", recebe_avisos_ceo: true, recebe_alertas_operacionais: false, email: "ceo@equipe.invalid", full_name: "Ceo", notif_email: true },
                ],
                error: null,
              };
            },
          }),
        };
      throw new Error(`tabela inesperada: ${t}`);
    },
  } as unknown as Fake;
}

const g = globalThis as Record<string, unknown>;
let logs: string[] = [];
const originais = { error: console.error, log: console.log, warn: console.warn };
beforeEach(() => {
  logs = [];
  for (const k of ["error", "log", "warn"] as const) console[k] = (...a: unknown[]) => void logs.push(a.map(String).join(" "));
  g.__e1287Notify = [];
  g.__e1287Emails = [];
  g.__e1287NotifyLanca = false;
  g.__e1287Codigo = CODIGO_8;
  g.__e1287Admin = fakeAdmin();
});
afterEach(() => Object.assign(console, originais));

const notifs = () => g.__e1287Notify as Desfecho[];
const emails = () => g.__e1287Emails as Desfecho[];
const linhas = () => logs.filter((l) => l.includes(MARCA));
const diagnostico = () => logs.filter((l) => l.includes("[enviarCodigoPorEmail] o código do Auth não tem o comprimento esperado"));
const admin = () => g.__e1287Admin as Fake;

// ———————————————————————————— o alerta ————————————————————————————

test("T1 — um código de 8 dígitos: um alerta push+central a cada admin operacional, sem e-mail; uma linha crítica; o envio devolve false", async () => {
  const ok = await (await envio()).enviarCodigoPorEmail({}, EMAIL, false, USUARIO);
  assert.equal(ok, false);
  assert.equal(emails().length, 0, "nenhum e-mail sai para a pessoa");
  assert.equal(notifs().length, 1, "só o admin com alertas operacionais");
  const n = notifs()[0];
  assert.equal(n.event, "alerta_codigo_comprimento");
  assert.equal(n.userId, OPERACIONAL);
  assert.equal(n.email, undefined, "sem e-mail");
  assert.equal(n.pushUrl, "/admin");
  assert.equal(n.prazoHoje, true, "fura o silêncio das 22h às 7h");
  assert.equal(linhas().length, 1);
  assert.equal(linhas()[0], `${MARCA} o código de acesso saiu com 8 dígitos; a casa usa ${TAMANHO_CODIGO}.`);
  assert.equal(diagnostico().length, 1, "o diagnóstico de hoje continua");
  assert.deepEqual(admin().inserts.map((i) => i.tipo), ["alerta_codigo_comprimento"]);
});

test("T2 — a segunda falha na mesma hora UTC cala tudo; na hora seguinte, sai outra vez", async () => {
  const a = await alertas();
  await a.alertarCodigoComComprimentoErrado(8, H10);
  await a.alertarCodigoComComprimentoErrado(8, H10b);
  assert.equal(notifs().length, 1);
  assert.equal(linhas().length, 1);
  await a.alertarCodigoComComprimentoErrado(8, H11);
  assert.equal(notifs().length, 2);
  assert.equal(linhas().length, 2);
  assert.deepEqual([...admin().chaves], ["alerta_codigo:2026-12-03T10", "alerta_codigo:2026-12-03T11"]);
});

test("T3 — a gravação da chave falha por outra razão (não 23505): a linha crítica sai na mesma, sem push nem Central", async () => {
  g.__e1287Admin = fakeAdmin({ falhaChave: "08006" });
  const ok = await (await envio()).enviarCodigoPorEmail({}, EMAIL, false, USUARIO);
  assert.equal(ok, false);
  assert.equal(notifs().length, 0);
  assert.equal(linhas().length, 1);
  assert.equal(diagnostico().length, 1);
});

// Fecho da Pista 3 (mordida do 4314, mutante M07c): o banco que cai a meio do insert (a promessa rejeita, sem `error`
// devolvido) é "outra razão" da D1 — a linha crítica sai na mesma, uma vez, sem push nem Central; nunca "repetida".
test("T3 (fecho da Pista 3) — o insert da chave lança (o banco caiu): a linha crítica sai na mesma, sem push nem Central", async () => {
  g.__e1287Admin = fakeAdmin({ insertLanca: true });
  const ok = await (await envio()).enviarCodigoPorEmail({}, EMAIL, false, USUARIO);
  assert.equal(ok, false);
  assert.equal(admin().inserts.length, 1, "a chave foi tentada");
  assert.equal(notifs().length, 0);
  assert.equal(linhas().length, 1);
  assert.equal(diagnostico().length, 1);
});

test("T3 (sem banco) — sem cliente de serviço, a linha crítica sai, sem push nem Central", async () => {
  g.__e1287Admin = null;
  await (await alertas()).alertarCodigoComComprimentoErrado(8, H10);
  assert.equal(notifs().length, 0);
  assert.equal(linhas().length, 1);
});

test("T4 — nem o push, nem a Central, nem a linha levam o código, o e-mail, o usuarioId ou um IP", async () => {
  await (await envio()).enviarCodigoPorEmail({}, EMAIL, false, USUARIO);
  const tudo = JSON.stringify(notifs()) + "\n" + linhas().join("\n") + "\n" + JSON.stringify(admin().inserts);
  for (const v of [CODIGO_8, EMAIL, USUARIO]) assert.ok(!tudo.includes(v), v);
  assert.doesNotMatch(tudo, IP);
  // O título e o corpo do evento são fixos: não interpolam nada.
  const { TEMPLATES } = (await import("../notifications/eventos-email.ts")) as unknown as { TEMPLATES: Record<string, { subject: string; body: (n?: string) => string; cta: string; path: string }> };
  const e = TEMPLATES.alerta_codigo_comprimento;
  assert.equal(e.subject, "O envio do código de acesso falhou");
  assert.equal(e.body(EMAIL), "O código de acesso saiu com um tamanho diferente do da tela. O envio do código pelo atendimento está parado. Confira o tamanho do código no Auth.");
  assert.equal(e.cta, "Abrir o admin");
  assert.equal(e.path, "/admin");
});

test("T5 — com o comprimento certo: nenhum alerta, nenhuma chave, e o e-mail sai como hoje", async () => {
  g.__e1287Codigo = "1".repeat(TAMANHO_CODIGO);
  const ok = await (await envio()).enviarCodigoPorEmail({}, EMAIL, false, USUARIO);
  assert.equal(ok, true);
  assert.equal(emails().length, 1);
  assert.equal(notifs().length, 0);
  assert.equal(admin().inserts.length, 0);
  assert.equal(linhas().length, 0);
});

test("T6 — a rota e a Viva respondem como hoje: o falso vira 503 e 'Não consegui enviar o código agora.'", () => {
  const cad = readFileSync("src/lib/auth/cadastro-fechado.ts", "utf8");
  assert.match(cad, /\(await enviar\(admin, email, false\)\) \? \{ status: 200, body: \{ ok: true \} \} : \{ status: 503, body: FALHA \}/);
  assert.match(cad, /if \(!\(await enviar\(admin, email, !error\)\)\) return \{ status: 503, body: FALHA \}/);
  const viva = readFileSync("src/lib/atendimento/viva-servidor.ts", "utf8");
  const i = viva.indexOf("    enviar_codigo_acesso: async");
  const t = viva.slice(i, viva.indexOf("\n    },", i));
  assert.match(t, /const ok = await enviarCodigoPorEmail\(admin, email, false, userId\);/);
  assert.match(t, /: \{ conteudo: "Não consegui enviar o código agora\.", erro: true \}/);
});

test("T7 — um alerta que rebenta não muda o resultado: o envio devolve false, sem excepção", async () => {
  g.__e1287NotifyLanca = true;
  assert.equal(await (await envio()).enviarCodigoPorEmail({}, EMAIL, false, USUARIO), false);
  g.__e1287NotifyLanca = false;
  g.__e1287Admin = fakeAdmin({ perfisLanca: true });
  assert.equal(await (await envio()).enviarCodigoPorEmail({}, EMAIL, false, USUARIO), false);
  assert.equal(diagnostico().length, 2);
});

test("T(a) (estático) — a matriz: só push e Central, só o admin; o evento é alerta operacional com push e só da equipe", async () => {
  const { MATRIZ_NOTIFICACOES, ALERTAS_OPERACIONAIS_COM_PUSH } = (await import("../../config/matriz-notificacoes.ts")) as unknown as {
    MATRIZ_NOTIFICACOES: Record<string, { papeis: string[]; canais: string[] }>;
    ALERTAS_OPERACIONAIS_COM_PUSH: readonly string[];
  };
  assert.deepEqual(MATRIZ_NOTIFICACOES.alerta_codigo_comprimento.canais, ["push", "central"]);
  assert.deepEqual(MATRIZ_NOTIFICACOES.alerta_codigo_comprimento.papeis, ["admin"]);
  assert.ok(ALERTAS_OPERACIONAIS_COM_PUSH.includes("alerta_codigo_comprimento"));
  const cat = readFileSync("src/lib/notifications/catalogo-emails.ts", "utf8");
  assert.match(cat.slice(cat.indexOf("export const EVENTOS_SO_EQUIPE"), cat.indexOf("];", cat.indexOf("export const EVENTOS_SO_EQUIPE"))), /"alerta_codigo_comprimento"/);
});

test("T(a) (execução) — o admin sem 'alertas operacionais' não recebe nada", async () => {
  await (await alertas()).alertarCodigoComComprimentoErrado(8, H10);
  assert.deepEqual(notifs().map((n) => n.userId), [OPERACIONAL]);
});

test("T(chave) — a chave do e-mail não cala o alerta do código na mesma hora, e vice-versa", async () => {
  const a = await alertas();
  await a.alertarFalhaDeEmail(H10);
  await a.alertarCodigoComComprimentoErrado(8, H10);
  assert.deepEqual(notifs().map((n) => n.event), ["alerta_email_falhou", "alerta_codigo_comprimento"]);
  g.__e1287Notify = [];
  g.__e1287Admin = fakeAdmin();
  await a.alertarCodigoComComprimentoErrado(8, H10);
  await a.alertarFalhaDeEmail(H10);
  assert.deepEqual(notifs().map((n) => n.event), ["alerta_codigo_comprimento", "alerta_email_falhou"]);
  assert.deepEqual([...admin().chaves].sort(), ["alerta_codigo:2026-12-03T10", "alerta_email:2026-12-03T10"]);
});

// ———————————————————————————— N1: as frases leem a constante do seu código ————————————————————————————

const ler = (p: string) => readFileSync(p, "utf8");
const VIVA = "src/lib/atendimento/viva-servidor.ts";
const RESET = "src/app/auth/reset/codigo/page.tsx";
const ESTADIA = "src/app/(dashboard)/dashboard/estadia/[contratoId]/estadia-tela.tsx";
const trechoViva = () => {
  const s = ler(VIVA);
  const i = s.indexOf("    enviar_codigo_acesso: async");
  return s.slice(i, s.indexOf("\n    },", i));
};

test("N1 — a frase da Viva lê TAMANHO_CODIGO (nada de '6 dígitos' à mão)", () => {
  const t = fonteSemComentarios(trechoViva());
  assert.doesNotMatch(t, /6 dígitos/);
  assert.match(t, /É só digitar os \$\{TAMANHO_CODIGO\} dígitos na tela Entrar/);
});

test("N1 — a recuperação de senha lê TAMANHO_CODIGO no erro, no parágrafo, no aria-label e no placeholder", () => {
  const s = fonteSemComentarios(ler(RESET));
  assert.doesNotMatch(s, /6 dígitos/);
  assert.match(s, /Digite o código de \$\{TAMANHO_CODIGO\} dígitos que chegou no seu e-mail\./);
  assert.match(s, /Digite o e-mail da conta e o código de \{TAMANHO_CODIGO\} dígitos que enviamos\./);
  assert.match(s, /aria-label=\{`Código de \$\{TAMANHO_CODIGO\} dígitos`\}/);
  assert.match(s, /placeholder=\{`Código de \$\{TAMANHO_CODIGO\} dígitos`\}/);
});

test("N1 (E1309, ORDEM-1753) — a tela do código lê TAMANHO_CODIGO: cabeçalho, linha de antes do envio, erro, aria-label", () => {
  const s = fonteSemComentarios(ler("src/components/auth/login-por-codigo.tsx"));
  assert.doesNotMatch(s, /6 dígitos/);
  assert.match(s, /`Enviamos um código de \$\{TAMANHO_CODIGO\} dígitos para \$\{email\.trim\(\)\}\.`/);
  assert.match(s, /`Sem senha: enviamos um código de \$\{TAMANHO_CODIGO\} dígitos para o seu e-mail\. Se ainda não tem conta, ela é criada aqui\.`/);
  assert.match(s, /`Digite os \$\{TAMANHO_CODIGO\} dígitos do código\.`/);
  assert.match(s, /aria-label=\{`Código de \$\{TAMANHO_CODIGO\} dígitos`\}/);
});

test("N1 (E1309, ORDEM-1753) — MSG_CODIGO_INCORRETO lê TAMANHO_CODIGO e diz o mesmo de hoje", async () => {
  const s = fonteSemComentarios(ler("src/lib/seguranca/codigo-acesso.ts"));
  const i = s.indexOf("export const MSG_CODIGO_INCORRETO");
  const linha = s.slice(i, s.indexOf(";", i));
  assert.doesNotMatch(linha, /6 dígitos/);
  assert.match(linha, /Confira os \$\{TAMANHO_CODIGO\} dígitos/);
  const { MSG_CODIGO_INCORRETO } = await import("../seguranca/codigo-acesso.ts");
  assert.equal(MSG_CODIGO_INCORRETO, "Código incorreto ou vencido. Confira os 6 dígitos ou peça um novo código.");
});

test("N1 — o aditivo lê a constante do código de assinatura, não a do Auth", () => {
  const s = fonteSemComentarios(ler(ESTADIA));
  assert.doesNotMatch(s, /6 dígitos/);
  assert.match(s, /Assine o aditivo com o código de \{TAMANHO_CODIGO_ASSINATURA\} dígitos enviado ao seu e-mail/);
  assert.doesNotMatch(s, /\bTAMANHO_CODIGO\b(?!_ASSINATURA)/);
});

test("N1 — gerarCodigoAssinatura deriva o tamanho de TAMANHO_CODIGO_ASSINATURA (sem o 6 nem o 1_000_000 à mão)", () => {
  const s = fonteSemComentarios(ler("src/lib/contrato-codigo.ts"));
  const i = s.indexOf("export function gerarCodigoAssinatura");
  const f = s.slice(i, s.indexOf("\n}", i));
  assert.match(f, /TAMANHO_CODIGO_ASSINATURA/);
  assert.doesNotMatch(f, /1_000_000|padStart\(6\b|\b6\b/);
});

test("N1 (execução) — a Viva diz 'os 6 dígitos' com o envio bem-sucedido, e o código de assinatura dá 6 dígitos com zeros", async () => {
  const linha = trechoViva().match(/\? \{ conteudo: (`[^`]*`) \}/);
  assert.ok(linha, "a resposta de sucesso");
  const { TEXTO_VALIDADE_CODIGO } = await import("../seguranca/codigo-acesso.ts");
  const texto = new Function("TAMANHO_CODIGO", "TEXTO_VALIDADE_CODIGO", `return ${linha[1]};`)(TAMANHO_CODIGO, TEXTO_VALIDADE_CODIGO) as string;
  assert.match(texto, /É só digitar os 6 dígitos na tela Entrar; ele vale por 10 minutos\./);
  const c = (await import("../contrato-codigo.ts")) as unknown as { gerarCodigoAssinatura: (s?: (m: number) => number) => string; TAMANHO_CODIGO_ASSINATURA: number };
  assert.equal(c.TAMANHO_CODIGO_ASSINATURA, 6);
  assert.equal(c.gerarCodigoAssinatura(() => 0), "000000");
  assert.equal(c.gerarCodigoAssinatura((m) => m - 1), "999999");
  assert.match(c.gerarCodigoAssinatura(), /^\d{6}$/);
});

// ———————————————————————————— N1-F (D4): o validador e o campo da recuperação ————————————————————————————

test("N1-F (estático) — o validador lê TAMANHO_CODIGO; o campo tem TAMANHO_CODIGO + 1 com o comentário do separador", () => {
  const rec = fonteSemComentarios(ler("src/lib/auth/recuperar-codigo.ts"));
  const i = rec.indexOf("export function codigoRecuperacaoValido");
  const f = rec.slice(i, rec.indexOf("\n}", i));
  assert.doesNotMatch(f, /\\d\{6\}|\{6\}|\b6\b/);
  assert.match(f, /TAMANHO_CODIGO/);
  const bruta = ler(RESET);
  const s = fonteSemComentarios(bruta);
  const j = s.indexOf('data-testid="reset-codigo-codigo"');
  const campo = s.slice(s.lastIndexOf("<input", j), j);
  assert.doesNotMatch(campo, /maxLength=\{[67]\}/);
  assert.match(campo, /maxLength=\{TAMANHO_CODIGO \+ 1\}/);
  const k = bruta.indexOf('data-testid="reset-codigo-codigo"');
  const vizinhanca = bruta.slice(Math.max(0, bruta.lastIndexOf("<input", k) - 400), k);
  assert.match(vizinhanca, /\{\/\*[^*]*\+ 1[^*]*espaço separador[^*]*\*\/\}/);
});

test("N1-F (comportamento) — o validador aceita TAMANHO_CODIGO dígitos e recusa um a menos, um a mais, letras e o espaço por tirar", async () => {
  const { codigoRecuperacaoValido } = await import("./recuperar-codigo.ts");
  const n = (k: number) => "7".repeat(k);
  assert.equal(codigoRecuperacaoValido(n(TAMANHO_CODIGO)), true);
  assert.equal(codigoRecuperacaoValido(n(TAMANHO_CODIGO - 1)), false);
  assert.equal(codigoRecuperacaoValido(n(TAMANHO_CODIGO + 1)), false);
  assert.equal(codigoRecuperacaoValido("a".repeat(TAMANHO_CODIGO)), false);
  const meio = Math.floor(TAMANHO_CODIGO / 2);
  const comEspaco = `${n(meio)} ${n(TAMANHO_CODIGO - meio)}`;
  assert.equal(comEspaco.length, TAMANHO_CODIGO + 1, "o separador cabe no máximo do campo");
  assert.equal(codigoRecuperacaoValido(comEspaco), false, "o espaço por tirar");
  assert.equal(codigoRecuperacaoValido(comEspaco.replace(/\s/g, "")), true, "o envio tira o espaço");
});

test("N1-F (comportamento, constante trocada) — com TAMANHO_CODIGO = 8, o validador aceita 8 dígitos e recusa 6", async () => {
  const m = (await import(pathToFileURL("src/lib/auth/recuperar-codigo.ts").href + "?tam=8")) as { codigoRecuperacaoValido: (c: string) => boolean };
  assert.equal(m.codigoRecuperacaoValido("8".repeat(8)), true);
  assert.equal(m.codigoRecuperacaoValido("8".repeat(6)), false);
  assert.equal(m.codigoRecuperacaoValido("8".repeat(9)), false);
});

// ———————————————————————————— N1-F do aditivo (ORDEM-1698): o campo lê TAMANHO_CODIGO_ASSINATURA ————————————————————————————

test("N1-F aditivo (estático) — o campo e a verificação do comprimento leem TAMANHO_CODIGO_ASSINATURA (nenhum 6 à mão)", () => {
  const s = fonteSemComentarios(ler(ESTADIA));
  const j = s.indexOf('data-testid="aditivo-codigo"');
  const campo = s.slice(s.lastIndexOf("<input", j), j);
  assert.doesNotMatch(campo, /maxLength=\{6\}/);
  assert.match(campo, /maxLength=\{TAMANHO_CODIGO_ASSINATURA\}/);
  assert.doesNotMatch(s, /codigo\.length\s*[!=]==?\s*6\b/);
  assert.match(s, /disabled=\{pendente \|\| !codigoAssinaturaCompleto\(codigo\) \|\| !aceite\}/);
  const h = fonteSemComentarios(ler("src/lib/contrato-codigo-campo.ts"));
  assert.doesNotMatch(h, /\b6\b/);
  assert.match(h, /TAMANHO_CODIGO_ASSINATURA/);
});

test("N1-F aditivo (comportamento) — aceita o comprimento da constante e recusa um dígito a menos e um a mais", async () => {
  const { codigoAssinaturaCompleto } = (await import("../contrato-codigo-campo.ts")) as { codigoAssinaturaCompleto: (c: string) => boolean };
  const { TAMANHO_CODIGO_ASSINATURA: n } = (await import("../contrato-codigo-tamanho.ts")) as { TAMANHO_CODIGO_ASSINATURA: number };
  assert.equal(codigoAssinaturaCompleto("4".repeat(n)), true);
  assert.equal(codigoAssinaturaCompleto("4".repeat(n - 1)), false);
  assert.equal(codigoAssinaturaCompleto("4".repeat(n + 1)), false);
  const m = (await import(pathToFileURL("src/lib/contrato-codigo-campo.ts").href + "?tam=8")) as { codigoAssinaturaCompleto: (c: string) => boolean };
  assert.equal(m.codigoAssinaturaCompleto("8".repeat(8)), true, "com a constante trocada para 8");
  assert.equal(m.codigoAssinaturaCompleto("8".repeat(6)), false);
});
