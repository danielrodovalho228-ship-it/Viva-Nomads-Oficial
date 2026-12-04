/*
  E1308 — login Google: as seis provas do coordenador (resposta 03/12, 14:21), em travas.
    G1 mesmo e-mail, mesma conta: a volta do Google não reescreve nada da conta (papel, selo de teste, marcas, histórico).
    G2 o cadastro fechado continua fechado: conta que acabou de nascer só pelo Google é recusada (sai a sessão, sai a conta).
    G3 a equipe continua a pedir o segundo fator: o portão AAL2 não olha o provedor.
    G4 Google com outro e-mail = outra conta; a página avisa; juntar contas não existe.
    G5 conta pausada ou excluída: o caminho do Google é o mesmo do código (nenhum desvio por provedor).
    G6 só nome e e-mail: a foto do Google não entra no perfil.
  Roda: node --test src/lib/auth/e1308-login-google.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  AVISO_EMAIL_DIFERENTE,
  JANELA_CONTA_NOVA_MS,
  avisoDaEntradaSocial,
  contaNascidaPeloProvedor,
  decidirVoltaSocial,
} from "./entrada-social.ts";
import { decidirPortaoMfa } from "../admin/mfa.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const AGORA = new Date("2026-12-04T12:00:00Z");
const ha = (ms: number) => new Date(AGORA.getTime() - ms).toISOString();

const contaAntigaComGoogle = { created_at: ha(30 * 24 * 3600 * 1000), identities: [{ provider: "email" }, { provider: "google" }] };
const contaNovaSoGoogle = { created_at: ha(5_000), identities: [{ provider: "google" }] };

test("G2 — conta nascida agora só pelo Google: é 'nascida pelo provedor'; com e-mail, antiga ou sem identidades, não é", () => {
  assert.equal(contaNascidaPeloProvedor(contaNovaSoGoogle, AGORA), true);
  assert.equal(contaNascidaPeloProvedor({ ...contaNovaSoGoogle, identities: [{ provider: "apple" }] }, AGORA), true, "Apple igual");
  assert.equal(contaNascidaPeloProvedor(contaAntigaComGoogle, AGORA), false, "conta antiga ligada ao Google");
  assert.equal(contaNascidaPeloProvedor({ created_at: ha(5_000), identities: [{ provider: "email" }, { provider: "google" }] }, AGORA), false, "tem identidade de e-mail");
  assert.equal(contaNascidaPeloProvedor({ created_at: ha(JANELA_CONTA_NOVA_MS + 1_000), identities: [{ provider: "google" }] }, AGORA), false, "fora da janela");
  assert.equal(contaNascidaPeloProvedor({ created_at: ha(5_000), identities: [] }, AGORA), false, "sem identidades: não decide por suposição");
  assert.equal(contaNascidaPeloProvedor({ created_at: ha(5_000), identities: null }, AGORA), false);
  assert.equal(contaNascidaPeloProvedor({ created_at: "lixo", identities: [{ provider: "google" }] }, AGORA), false, "data ilegível: não apaga ninguém");
  assert.equal(contaNascidaPeloProvedor(null, AGORA), false);
});

test("G2 — decisão da volta: fechado + nascida pelo provedor → recusar; o resto segue", () => {
  assert.equal(decidirVoltaSocial({ fechado: true, user: contaNovaSoGoogle, agora: AGORA }), "recusar-sem-conta");
  assert.equal(decidirVoltaSocial({ fechado: true, user: contaAntigaComGoogle, agora: AGORA }), "seguir", "G1: conta da semente com o mesmo e-mail entra");
  assert.equal(decidirVoltaSocial({ fechado: false, user: contaNovaSoGoogle, agora: AGORA }), "seguir", "produção: o cadastro aberto segue como hoje");
  assert.equal(decidirVoltaSocial({ fechado: false, user: contaAntigaComGoogle, agora: AGORA }), "seguir");
});

test("G2 — a rota da volta: confere a conta DEPOIS da troca; na recusa tira a sessão e apaga a conta recém-nascida", () => {
  const rota = ler("src/app/auth/callback/route.ts");
  const troca = rota.indexOf("exchangeCodeForSession(code)");
  const decide = rota.indexOf("decidirVoltaSocial(");
  assert.ok(troca > 0 && decide > troca, "a decisão vem depois da troca");
  assert.match(rota, /fechado: cadastroFechado\(\)/);
  assert.match(rota, /auth\.getUser\(\)/, "lê a conta da sessão que acabou de nascer");
  const recusa = rota.slice(decide);
  assert.match(recusa, /auth\.signOut\(\{ scope: "local" \}\)/);
  assert.match(recusa, /auth\.admin\.deleteUser\(user\.id\)/);
  assert.match(recusa, /social=sem-conta/);
  // Apagar só dentro do ramo da recusa: uma única chamada em toda a rota.
  assert.equal(rota.split("deleteUser(").length - 1, 1);
});

test("G2/G5 — a volta com erro do provedor (cadastro desligado no Auth, conta banida) cai em /auth com aviso, sem detalhes", () => {
  const rota = ler("src/app/auth/callback/route.ts");
  assert.match(rota, /social=falhou/);
  assert.ok(!/error_description/.test(rota.replace(/\/\/.*$/gm, "")), "a descrição do provedor nunca vai para a URL nem para a tela");
  assert.equal(avisoDaEntradaSocial("sem-conta"), "Não há conta da Viva com o e-mail desse Google. Entre com o código por e-mail.");
  assert.equal(avisoDaEntradaSocial("falhou"), "Não foi possível entrar com o Google agora. Entre com o código por e-mail ou tente de novo.");
  for (const outro of [null, "", "x", "toString", "__proto__"]) assert.equal(avisoDaEntradaSocial(outro), null, String(outro));
  const pagina = ler("src/app/auth/page.tsx");
  assert.match(pagina, /avisoDaEntradaSocial\(params\.get\("social"\)\)/);
});

test("G1 — a volta não escreve na conta: nada de profiles, metadados ou papel na rota", () => {
  const rota = ler("src/app/auth/callback/route.ts");
  assert.ok(!/from\("profiles"\)/.test(rota), "não lê nem escreve o perfil");
  assert.ok(!/updateUser|user_metadata|app_metadata|\.update\(|\.insert\(|\.upsert\(/.test(rota));
});

test("G3 — o portão do segundo fator não olha o provedor; sessão aal1 com fator → código", () => {
  const proxy = ler("src/proxy.ts");
  const ini = proxy.indexOf("if (isAdminRoute && user)");
  const fim = proxy.indexOf("rotaLeitorQa(pathname)", ini);
  const bloco = proxy.slice(ini, fim);
  assert.ok(ini > 0 && fim > ini);
  assert.match(bloco, /getAuthenticatorAssuranceLevel\(\)/);
  assert.ok(!/provider|app_metadata|identities|amr/.test(bloco), "nenhum desvio por provedor no portão");
  assert.equal(decidirPortaoMfa("aal1", "aal2"), "verificar");
  assert.equal(decidirPortaoMfa("aal1", "aal1"), "ativar");
  assert.equal(decidirPortaoMfa("aal2", "aal2"), "liberar");
  // A volta do Google passa pelo proxy (redireciona para o destino; nunca serve página de equipe direto).
  assert.match(ler("src/app/auth/callback/route.ts"), /NextResponse\.redirect\(new URL\(next, origin\)\)/);
});

test("G4 — a página avisa que outro e-mail abre outra conta; juntar contas não existe no código", () => {
  assert.equal(AVISO_EMAIL_DIFERENTE, "Use o Google com o mesmo e-mail da sua conta na Viva. Com outro e-mail, nasce outra conta.");
  const pagina = ler("src/app/auth/page.tsx");
  const botao = pagina.indexOf("Continuar com Google");
  const aviso = pagina.indexOf("{AVISO_EMAIL_DIFERENTE}");
  assert.ok(botao > 0 && aviso > botao, "o aviso fica junto do botão do Google");
  assert.match(pagina.slice(aviso - 200, aviso), /LOGIN_GOOGLE_ATIVO/, "só aparece com o Google ligado");
  const fontes = (dir: string): string[] =>
    readdirSync(new URL(`../../../${dir}`, import.meta.url), { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? fontes(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : []
    );
  for (const f of fontes("src")) assert.ok(!/linkIdentity|unlinkIdentity/.test(ler(f)), `${f}: juntar contas à mão não entra`);
});

test("G5 — conta pausada ou excluída: a rota da volta não tem desvio próprio (o mesmo do código)", () => {
  const rota = ler("src/app/auth/callback/route.ts");
  assert.ok(!/pausada|anonymized|banned/.test(rota));
});

test("G6 — a foto do Google não entra: nem o cadastro (handle_new_user) nem o código leem avatar/picture dos metadados", () => {
  const migs = readdirSync(new URL("../../../supabase/migrations", import.meta.url)).filter((f) => f.endsWith(".sql")).sort();
  const comFuncao = migs.filter((f) => /create or replace function public\.handle_new_user/i.test(ler(`supabase/migrations/${f}`)));
  const ultima = ler(`supabase/migrations/${comFuncao[comFuncao.length - 1]}`);
  const corpo = ultima.slice(ultima.search(/create or replace function public\.handle_new_user/i));
  const fimCorpo = corpo.indexOf("$$;");
  assert.ok(!/avatar|picture/i.test(corpo.slice(0, fimCorpo)), `${comFuncao[comFuncao.length - 1]}: o cadastro não copia a foto`);
  assert.match(corpo.slice(0, fimCorpo), /raw_user_meta_data ->> 'full_name'/, "o nome continua a vir");
  const fontes = (dir: string): string[] =>
    readdirSync(new URL(`../../../${dir}`, import.meta.url), { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? fontes(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : []
    );
  for (const f of fontes("src")) assert.ok(!/user_metadata\??\.(avatar_url|picture)|user_metadata\[["'](avatar_url|picture)/.test(ler(f)), `${f}: lê a foto do provedor`);
  // Nenhum pedido de escopo extra ao Google: só o padrão (nome e e-mail).
  const pagina = ler("src/app/auth/page.tsx");
  assert.ok(!/scopes\s*:/.test(pagina));
});
