/*
  E1308 — login Google: as seis provas do coordenador (resposta 03/12, 14:21), em travas.
    G1 mesmo e-mail, mesma conta: a volta do Google não reescreve nada da conta (papel, selo de teste, marcas, histórico).
    G2 o cadastro fechado continua fechado: conta nascida neste login só pelo Google é recusada (sai a sessão); apaga-se só com a guarda (A1, A2).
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
  CAMPOS_PERFIL_PREENCHIDO,
  FOTO_NOS_METADADOS,
  JANELA_NASCIDA_NO_LOGIN_MS,
  avisoDaEntradaSocial,
  avisoEmailDoProvedor,
  contaNascidaNesteLogin,
  decidirVoltaSocial,
  destinoDaVoltaSocial,
  linhaDoApagamento,
  nomeDoProvedor,
  perfilSemPreencher,
  retirarFotoDosMetadados,
} from "./entrada-social.ts";
import { destinoDepoisDaEntrada } from "./entrada.ts";
import { contaNova } from "../seguranca/codigo-acesso.ts";
import { decidirPortaoMfa } from "../admin/mfa.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const AGORA = new Date("2026-12-04T12:00:00Z");
const ha = (ms: number) => new Date(AGORA.getTime() - ms).toISOString();
const DIA = 24 * 3600 * 1000;

// Contas como o Auth as devolve depois da troca do código.
const nascidaAgora = { id: "u-nova", created_at: ha(4_000), last_sign_in_at: ha(3_000), identities: [{ provider: "google" }] };
const antigaSoGoogle = { id: "u-antiga", created_at: ha(30 * DIA), last_sign_in_at: ha(1_000), identities: [{ provider: "google" }] };
const antigaComEmail = { id: "u-semente", created_at: ha(30 * DIA), last_sign_in_at: ha(1_000), identities: [{ provider: "email" }, { provider: "google" }] };
const perfilVazio = { phone: null, avatar_url: null, bio: "", cidade: null, idiomas: [], is_verified: false, verification_progress: 0 };

test("A1 — a guarda: só a conta nascida NESTE login, só pelo Google, há poucos segundos", () => {
  assert.equal(JANELA_NASCIDA_NO_LOGIN_MS, 30_000);
  assert.equal(contaNascidaNesteLogin(nascidaAgora, AGORA), true);
  assert.equal(contaNascidaNesteLogin(antigaSoGoogle, AGORA), false, "conta antiga só com o Google");
  assert.equal(contaNascidaNesteLogin(antigaComEmail, AGORA), false, "conta da semente ligada ao Google");
  assert.equal(contaNascidaNesteLogin({ ...nascidaAgora, identities: [{ provider: "email" }, { provider: "google" }] }, AGORA), false, "tem outra forma de entrada");
  assert.equal(contaNascidaNesteLogin({ ...nascidaAgora, identities: [{ provider: "apple" }] }, AGORA), false, "só o Google");
  assert.equal(contaNascidaNesteLogin({ ...nascidaAgora, identities: [{ provider: "google" }, { provider: "email" }] }, AGORA), false, "o Google e mais uma forma de entrada");
  assert.equal(contaNascidaNesteLogin({ ...nascidaAgora, last_sign_in_at: ha(DIA) }, AGORA), false, "a entrada desta sessão não é a da criação");
  assert.equal(contaNascidaNesteLogin({ ...nascidaAgora, created_at: ha(JANELA_NASCIDA_NO_LOGIN_MS) }, AGORA), false, "no limite da janela já não é");
  assert.equal(contaNascidaNesteLogin({ ...nascidaAgora, created_at: ha(JANELA_NASCIDA_NO_LOGIN_MS - 1) }, AGORA), true);
  assert.equal(contaNascidaNesteLogin({ ...nascidaAgora, created_at: ha(10 * 60 * 1000) }, AGORA), false, "dez minutos não são poucos segundos");
  assert.equal(contaNascidaNesteLogin({ ...nascidaAgora, created_at: ha(-5_000) }, AGORA), false, "criada no futuro: não decide");
  assert.equal(contaNascidaNesteLogin({ ...nascidaAgora, last_sign_in_at: null }, AGORA), false, "sem a hora da entrada: não decide");
  assert.equal(contaNascidaNesteLogin({ ...nascidaAgora, last_sign_in_at: "lixo" }, AGORA), false);
  assert.equal(contaNascidaNesteLogin({ ...nascidaAgora, identities: [] }, AGORA), false, "sem identidades: não decide por suposição");
  assert.equal(contaNascidaNesteLogin({ ...nascidaAgora, identities: null }, AGORA), false);
  assert.equal(contaNascidaNesteLogin({ ...nascidaAgora, created_at: "lixo" }, AGORA), false, "data ilegível: não apaga ninguém");
  assert.equal(contaNascidaNesteLogin(null, AGORA), false);
});

test("A1 — perfil preenchido: qualquer campo da pessoa com valor; sem conseguir ler, conta como preenchido", () => {
  assert.equal(perfilSemPreencher(perfilVazio), true);
  assert.equal(perfilSemPreencher(null), true, "sem linha de perfil: nada preenchido");
  assert.equal(perfilSemPreencher("erro"), false, "leitura falhou: não apaga");
  const preenchidos: Record<string, unknown> = {
    phone: "+5534999990000",
    avatar_url: "u/foto.webp",
    bio: "Olá",
    cidade: "Uberlândia",
    data_nascimento: "1990-01-01",
    intencao: ["morar"],
    idiomas: ["pt"],
    motivo_estadia: "trabalho",
    local_trabalho: "centro",
    papel_ativo_escolhido_em: ha(1_000),
    is_verified: true,
    verification_progress: 20,
  };
  assert.deepEqual([...CAMPOS_PERFIL_PREENCHIDO].sort(), Object.keys(preenchidos).sort());
  for (const [campo, valor] of Object.entries(preenchidos)) assert.equal(perfilSemPreencher({ ...perfilVazio, [campo]: valor }), false, campo);
  assert.equal(perfilSemPreencher({ ...perfilVazio, full_name: "Nome do Google" }), true, "o nome vem do Google e não conta");
});

test("A1 — a decisão prova os dois lados: apaga só a recém-nascida vazia; a antiga nunca", () => {
  assert.equal(decidirVoltaSocial({ fechado: true, user: nascidaAgora, agora: AGORA, perfil: perfilVazio }), "recusar-e-apagar");
  assert.equal(decidirVoltaSocial({ fechado: true, user: nascidaAgora, agora: AGORA, perfil: null }), "recusar-e-apagar");
  assert.equal(decidirVoltaSocial({ fechado: true, user: nascidaAgora, agora: AGORA, perfil: { ...perfilVazio, phone: "1" } }), "recusar", "perfil preenchido: sai a sessão, a conta fica");
  assert.equal(decidirVoltaSocial({ fechado: true, user: nascidaAgora, agora: AGORA, perfil: "erro" }), "recusar");
  assert.equal(decidirVoltaSocial({ fechado: true, user: nascidaAgora, agora: AGORA }), "recusar", "perfil não lido: não apaga");
  for (const antiga of [antigaSoGoogle, antigaComEmail])
    for (const perfil of [perfilVazio, null, "erro" as const, undefined])
      assert.equal(decidirVoltaSocial({ fechado: true, user: antiga, agora: AGORA, perfil }), "seguir", `${antiga.id}: conta antiga entra e nunca se apaga`);
  assert.equal(decidirVoltaSocial({ fechado: false, user: nascidaAgora, agora: AGORA, perfil: perfilVazio }), "seguir", "produção: o cadastro aberto segue como hoje");
});

test("A2 — a rota: decide depois da troca; lê o perfil só da recém-nascida; apaga só no ramo da guarda, com linha de diagnóstico", () => {
  const rota = ler("src/app/auth/callback/route.ts");
  const troca = rota.indexOf("exchangeCodeForSession(code)");
  const decide = rota.indexOf("decidirVoltaSocial(");
  assert.ok(troca > 0 && decide > troca, "a decisão vem depois da troca");
  assert.match(rota, /const fechado = cadastroFechado\(\);/);
  assert.match(rota, /auth\.getUser\(\)/, "lê a conta da sessão que acabou de nascer");
  assert.match(rota, /if \(fechado && user && contaNascidaNesteLogin\(user, agora\)\) \{\s*const lido = await supabase\.from\("profiles"\)\.select\(CAMPOS_PERFIL_PREENCHIDO\.join\(","\)\)\.eq\("id", user\.id\)\.maybeSingle\(\);/);
  assert.match(rota, /perfil = lido\.error \? "erro" :/, "erro na leitura = não apaga");
  const recusa = rota.slice(decide);
  assert.match(recusa, /if \(volta !== "seguir" && user\) \{\s*await supabase\.auth\.signOut\(\{ scope: "local" \}\);/);
  const ramo = recusa.slice(recusa.indexOf('if (volta === "recusar-e-apagar") {'));
  assert.ok(ramo.length < recusa.length, "o apagamento tem o seu ramo");
  const corpoRamo = ramo.slice(0, ramo.indexOf("\n          }\n"));
  assert.match(corpoRamo, /auth\.admin\.deleteUser\(user\.id\)/);
  assert.match(corpoRamo, /console\.warn\(linhaDoApagamento\(\{ id: user\.id, criadaEm: user\.created_at, agora, ok: !!apagou && !apagou\.error \}\)\)/);
  assert.equal(rota.split("deleteUser(").length - 1, 1, "uma única chamada de apagar em toda a rota");
  assert.match(recusa, /social=sem-conta&provedor=\$\{PROVEDOR_DO_APAGAMENTO\}/);
});

test("A2 — a linha de diagnóstico: o id, a idade e o desfecho; nunca o e-mail", () => {
  const ok = linhaDoApagamento({ id: "u-nova", criadaEm: ha(4_000), agora: AGORA, ok: true });
  assert.equal(ok, "[E1308] cadastro fechado: conta u-nova nascida neste login pelo Google (há 4 s, perfil vazio) apagada");
  assert.match(linhaDoApagamento({ id: "u-nova", criadaEm: ha(4_000), agora: AGORA, ok: false }), /NÃO apagada \(erro do Auth\)$/);
});

test("F1 — a foto do Google sai dos metadados do Auth na volta; depois do login, os metadados não a trazem", () => {
  assert.deepEqual([...FOTO_NOS_METADADOS], ["avatar_url", "picture"]);
  const doGoogle = { full_name: "Ana", name: "Ana", email: "ana@exemplo.com", avatar_url: "https://lh3/x", picture: "https://lh3/x" };
  const patch = retirarFotoDosMetadados(doGoogle);
  assert.deepEqual(patch, { avatar_url: null, picture: null });
  // O Auth apaga a chave que recebe null: o que fica nos metadados depois do login.
  const depois = Object.fromEntries(Object.entries({ ...doGoogle, ...patch }).filter(([, v]) => v !== null));
  assert.deepEqual(depois, { full_name: "Ana", name: "Ana", email: "ana@exemplo.com" });
  for (const k of FOTO_NOS_METADADOS) assert.ok(!(k in depois), k);
  assert.deepEqual(retirarFotoDosMetadados({ picture: "x" }), { picture: null });
  assert.equal(retirarFotoDosMetadados({ full_name: "Ana" }), null, "sem foto: nada a mandar");
  assert.equal(retirarFotoDosMetadados(null), null);
  assert.equal(retirarFotoDosMetadados(undefined), null);
  const rota = ler("src/app/auth/callback/route.ts");
  const tira = rota.indexOf("const semFoto = retirarFotoDosMetadados(user?.user_metadata);");
  assert.ok(tira > rota.indexOf("auth.getUser()") && tira < rota.indexOf("decidirVoltaSocial("), "tira a foto em toda volta, antes da decisão");
  assert.match(rota, /if \(semFoto\) await supabase\.auth\.updateUser\(\{ data: semFoto \}\)/);
});

test("I1 — conta nova pelo Google passa pela MESMA tela de intenção da conta nova pelo código", () => {
  for (const user of [nascidaAgora, antigaSoGoogle, antigaComEmail, { created_at: ha(20 * 60 * 1000) }, null]) {
    const peloCodigo = destinoDepoisDaEntrada("/dashboard/favoritos", contaNova(user?.created_at, AGORA.getTime()));
    assert.equal(destinoDaVoltaSocial("/dashboard/favoritos", user, AGORA), peloCodigo, String(user?.created_at));
  }
  assert.equal(destinoDaVoltaSocial("/dashboard", nascidaAgora, AGORA), "/auth/intencao?redirect=%2Fdashboard");
  assert.equal(destinoDaVoltaSocial("/dashboard", antigaComEmail, AGORA), "/dashboard");
  const rota = ler("src/app/auth/callback/route.ts");
  assert.match(rota, /NextResponse\.redirect\(new URL\(destinoDaVoltaSocial\(next, user, agora\), origin\)\)/);
  assert.ok(!/NextResponse\.redirect\(new URL\(next, origin\)\)/.test(rota), "nenhum atalho direto ao destino");
  // O caminho do código usa as mesmas duas funções.
  assert.match(ler("src/components/auth/login-por-codigo.tsx"), /novo: contaNova\(u\.created_at, Date\.now\(\)\)/);
  assert.match(ler("src/app/auth/page.tsx"), /destinoDepoisDaEntrada\(postAuthTarget\(\), u\.novo\)/);
});

test("T1 — os textos aprovados, com {provedor}", () => {
  assert.equal(nomeDoProvedor("google"), "Google");
  assert.equal(nomeDoProvedor("apple"), "Apple");
  for (const outro of [null, undefined, "", "x", "toString", "__proto__"]) assert.equal(nomeDoProvedor(outro), "Google", String(outro));
  assert.equal(avisoEmailDoProvedor("Google", true), "Use o Google com o mesmo e-mail da sua conta na Viva. Com outro e-mail, você cria uma conta nova.");
  assert.equal(avisoEmailDoProvedor("Google", false), "Use o Google com o mesmo e-mail da sua conta na Viva.", "cadastro fechado: sem a frase da conta nova");
  assert.equal(avisoEmailDoProvedor("Apple", true), "Use o Apple com o mesmo e-mail da sua conta na Viva. Com outro e-mail, você cria uma conta nova.");
  assert.equal(
    avisoDaEntradaSocial("sem-conta", "google"),
    "Não encontramos uma conta da Viva com o e-mail deste Google. Se a sua conta usa outro e-mail, entre com o código."
  );
  assert.equal(avisoDaEntradaSocial("falhou", null), "Não foi possível entrar com o Google agora. Entre com o código por e-mail ou tente de novo.");
  assert.equal(avisoDaEntradaSocial("falhou", "apple"), "Não foi possível entrar com o Apple agora. Entre com o código por e-mail ou tente de novo.");
  for (const outro of [null, "", "x", "toString", "__proto__"]) assert.equal(avisoDaEntradaSocial(outro, "google"), null, String(outro));
});

test("T2 — a página: aviso junto do botão com o provedor; a frase da conta nova só com o cadastro aberto (servidor)", () => {
  const pagina = ler("src/app/auth/page.tsx");
  // E1311: o botão e o aviso moram em src/components/auth/bloco-social.tsx; a página passa o texto do aviso.
  const bloco = ler("src/components/auth/bloco-social.tsx");
  const botao = bloco.indexOf("Continuar com Google");
  const aviso = bloco.indexOf("{avisoGoogle}");
  assert.ok(botao > 0 && aviso > botao, "o aviso fica junto do botão do Google");
  assert.match(bloco.slice(aviso - 200, aviso), /bloco\.avisoGoogle && \(/, "só aparece com o botão do Google (flag ligada e fora do aplicativo)");
  assert.match(pagina, /avisoGoogle=\{avisoEmailDoProvedor\(nomeDoProvedor\("google"\), cadastroAberto\)\}/);
  assert.match(pagina, /const \[cadastroAberto, setCadastroAberto\] = useState\(false\);/, "até o servidor responder, não promete conta nova");
  assert.match(pagina, /cadastroEstaAberto\(\)\s*\.then\(\(aberto\) => vivo && setCadastroAberto\(aberto\)\)/);
  assert.match(pagina, /avisoDaEntradaSocial\(params\.get\("social"\), params\.get\("provedor"\)\)/);
  const acao = ler("src/app/auth/cadastro-aberto.ts");
  assert.match(acao, /^"use server";/);
  assert.match(acao, /return !cadastroFechado\(\);/);
});

test("G2/G5 — a volta com erro do provedor (cadastro desligado no Auth, conta banida) cai em /auth com aviso, sem detalhes", () => {
  const rota = ler("src/app/auth/callback/route.ts");
  assert.match(rota, /social=falhou/);
  assert.ok(!/error_description/.test(rota.replace(/\/\/.*$/gm, "")), "a descrição do provedor nunca vai para a URL nem para a tela");
});

test("G1 — a volta não reescreve a conta: só tira a foto dos metadados; o perfil só se lê", () => {
  const rota = ler("src/app/auth/callback/route.ts");
  assert.equal(rota.split("updateUser(").length - 1, 1, "a única escrita no Auth é a da foto");
  assert.match(rota, /updateUser\(\{ data: semFoto \}\)/);
  assert.ok(!/app_metadata|\.update\(|\.insert\(|\.upsert\(|\.delete\(/.test(rota), "nada de papel, marcas ou perfil escritos");
  assert.ok(!/from\("profiles"\)\.(update|insert|upsert|delete)/.test(rota));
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
  assert.match(ler("src/app/auth/callback/route.ts"), /NextResponse\.redirect\(new URL\(destinoDaVoltaSocial\(next, user, agora\), origin\)\)/);
});

test("G4 — juntar contas não existe no código (o aviso do outro e-mail está em T1/T2)", () => {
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
