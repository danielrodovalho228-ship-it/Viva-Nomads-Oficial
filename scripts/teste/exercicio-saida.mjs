#!/usr/bin/env node
/*
  A corrida da tabela F0–F5 (ordem do coordenador, 17/12): o exercício da saída sobre a estadia curta semeada
  (scripts/teste/semente-estadia-curta.mjs), no SITE DE TESTE, pelas portas do produto: as mesmas telas e ações que uma
  pessoa usa, com as contas de teste (proprietario2 e inquilino1; a equipe só para concluir o encerramento, com o 2FA).
  Captura cada tela a 390 e a 1280 (artefacto exercicio-saida-capturas do workflow) e escreve a tabela no resumo da corrida.

    F0  a estadia de pé: o contrato ativo, a última noite hoje, nos dois lados;
    F1  a vistoria de saída, o dono captura (modelo A): abertura → roteiro → cômodo a cômodo, com foto e estado;
    F2  o morador confere ou contesta item a item: um item conferido, outro contestado com motivo;
    F3  o gatilho da limpeza: o pedido ao parceiro (parceiro_pedidos) — só lê; não trava as seguintes;
    F4  o acerto (tela 6): o pedido de encerramento pelo morador, a equipe conclui (encerrado_em_acerto e a vistoria
        fecha), o parecer do dono com o desconto a apontar para o item da vistoria;
    F5  o fecho: o morador responde ao parecer e o contrato fica `concluido` pelo concluir_contrato_se_pronto() (só lido).

  Para na primeira fase que não fecha e diz onde e porquê (a F3 não trava). Nunca escreve no banco: só lê, com a chave
  de serviço, para conferir o que as telas gravaram. Antes de qualquer escrita pela tela que dependa de uma porta que não
  está ao alcance (o TOTP da equipe), para sem escrever.

  Uso (o workflow semear-teste.yml, com exercicio_saida = true):
    TESTE_SUPABASE_URL=… TESTE_SUPABASE_SERVICE_ROLE_KEY=… TESTE_SENHA=… PRODUCAO_SUPABASE_HOST=… \
    [TESTE_VERCEL_BYPASS=…] [TESTES_INQUILINO_EMAIL=… TESTES_INQUILINO_SENHA=…] [TESTE_EQUIPE_TOTP=…] \
    [SAIDA_CAPTURAS=pasta] [GITHUB_STEP_SUMMARY=…] node scripts/teste/exercicio-saida.mjs
*/
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { SITE_TESTE } from "./rotinas.mjs";
import { pngDeTeste } from "./imagem-teste.mjs";
import {
  DONO,
  MARCA,
  MORADOR,
  travaDaSementeCurta,
} from "./semente-estadia-curta.mjs";

export const EQUIPE = "equipe.decide@teste.vivanomads.test";
/** A devolução pelo cartão de sempre: a caução da semente (1653) menos R$ 300 pela boca do fogão contestada. */
const DEVOLVIDO = 1353;

export const FASES = [
  { id: "F0", nome: "A estadia de pé (contrato ativo, última noite hoje)" },
  { id: "F1", nome: "Vistoria de saída: o dono captura, cômodo a cômodo" },
  { id: "F2", nome: "O morador confere ou contesta item a item" },
  { id: "F3", nome: "O gatilho da limpeza", naoTrava: true },
  {
    id: "F4",
    nome: "O acerto (tela 6): descontos a apontar para os itens da vistoria",
  },
  { id: "F5", nome: "O fecho: concluido pelo concluir_contrato_se_pronto()" },
];

export const travaDoExercicio = (env) => travaDaSementeCurta(env);

/** A senha da inquilino1: a do segredo das prévias SÓ se esse segredo for o da inquilino1; senão a do elenco. */
export function senhaDoMorador(env) {
  const email = String(env.TESTES_INQUILINO_EMAIL ?? "")
    .trim()
    .toLowerCase();
  return email === MORADOR && env.TESTES_INQUILINO_SENHA
    ? env.TESTES_INQUILINO_SENHA
    : env.TESTE_SENHA;
}

/** PURO. O contrato do exercício: só o do imóvel marcado do proprietario2, com a inquilino1. */
export function alvoDoExercicio({ dono, morador, imoveis, contratos }) {
  if (!imoveis.length)
    throw new Error(
      "nenhum imóvel com a marca: corra a semente (semente_estadia_curta) primeiro",
    );
  if (imoveis.length > 1)
    throw new Error("mais de um imóvel com a marca: limpe e semeie de novo");
  const [im] = imoveis;
  if (im.title !== MARCA) throw new Error("o imóvel não tem a marca exacta");
  if (im.owner_id !== dono.id)
    throw new Error("o imóvel marcado não é do proprietario2");
  const deles = contratos.filter((c) => c.tenant_id === morador.id);
  if (deles.length !== contratos.length || !deles.length)
    throw new Error("o contrato do imóvel marcado não é da inquilino1");
  if (deles.length > 1)
    throw new Error(
      "o imóvel marcado tem mais de um contrato: espera-se um contrato só",
    );
  return { imovelId: im.id, contratoId: deles[0].id, status: deles[0].status };
}

/** Corre as fases pela ordem; para na primeira que não fecha (salvo as naoTrava). Uma exceção é "falhou". */
export async function correrFases(fases, passos, log = () => undefined) {
  const out = [];
  let parou = null;
  for (const f of fases) {
    if (parou) {
      out.push({
        id: f.id,
        nome: f.nome,
        estado: "nao_corrida",
        nota: `não corrida: a corrida parou em ${parou}`,
        capturas: [],
      });
      continue;
    }
    const passo = passos[f.id];
    let r;
    if (!passo) r = { estado: "nao_corrida", nota: "sem passo para esta fase" };
    else {
      try {
        r = await passo();
      } catch (e) {
        r = {
          estado: "falhou",
          nota: String(e instanceof Error ? e.message : e).split("\n")[0],
        };
      }
    }
    const linha = {
      id: f.id,
      nome: f.nome,
      estado: r.estado,
      nota: r.nota,
      capturas: r.capturas ?? [],
    };
    out.push(linha);
    log(`${f.id} ${r.estado}: ${r.nota}`);
    if (
      r.estado !== "ok" &&
      !f.naoTrava &&
      !(r.estado === "bloqueado" && r.segue === true)
    )
      parou = f.id;
  }
  return out;
}

const SINAL = {
  ok: "✅ ok",
  bloqueado: "⛔ bloqueado",
  falhou: "❌ falhou",
  nao_corrida: "⚪ não corrida",
};
const celula = (s) =>
  String(s ?? "")
    .replace(/\|/g, "/")
    .replace(/\n/g, " ");

export function tabelaDasFases(linhas) {
  return [
    "| Fase | O que prova | Resultado | Nota | Capturas |",
    "|---|---|---|---|---|",
    ...linhas.map(
      (l) =>
        `| ${l.id} | ${celula(l.nome)} | ${SINAL[l.estado] ?? l.estado} | ${celula(l.nota)} | ${l.capturas.length} |`,
    ),
  ].join("\n");
}

const semAcento = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export function nomeDaCaptura(fase, quem, tela, largura) {
  const t = semAcento(tela)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${fase}-${quem}-${t}-${largura}.png`;
}

/* ------------------------------------------------------------------ o site e o banco ------------------------------- */

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

function leitor(admin) {
  const ler = async (o, q) => {
    const { data, error } = await q;
    if (error) throw new Error(`${o}: ${error.message}`);
    return data;
  };
  return {
    conta: (email) =>
      ler(
        `conta ${email}`,
        admin
          .from("profiles")
          .select("id, email")
          .eq("email", email)
          .maybeSingle(),
      ),
    imoveis: () =>
      ler(
        "imóvel marcado",
        admin
          .from("properties")
          .select("id, owner_id, title")
          .eq("title", MARCA),
      ),
    contratos: (imovelId) =>
      ler(
        "contratos",
        admin
          .from("contratos")
          .select("id, tenant_id, status, concluido_em")
          .eq("property_id", imovelId),
      ),
    contrato: (id) =>
      ler(
        "contrato",
        admin
          .from("contratos")
          .select("id, status, concluido_em")
          .eq("id", id)
          .single(),
      ),
    bloco: (id) =>
      ler(
        "bloco",
        admin
          .from("contrato_blocos")
          .select("inicio, fim, status")
          .eq("contrato_id", id)
          .order("numero_bloco"),
      ),
    conferencia: (id, tipo) =>
      ler(
        "vistoria",
        admin
          .from("conferencias")
          .select("id, regime, fechada_em, chaves_entregues_em")
          .eq("contrato_id", id)
          .eq("tipo", tipo)
          .maybeSingle(),
      ),
    itens: (confId) =>
      ler(
        "itens",
        admin
          .from("conferencia_itens")
          .select("id, parte, comodo, descricao, estado")
          .eq("conferencia_id", confId)
          .order("criado_em"),
      ),
    respostasItens: (ids) =>
      ids.length
        ? ler(
            "respostas aos itens",
            admin
              .from("conferencia_item_respostas")
              .select("item_id, decisao")
              .in("item_id", ids),
          )
        : Promise.resolve([]),
    pedidosParceiro: (id) =>
      ler(
        "pedidos a parceiros",
        admin
          .from("parceiro_pedidos")
          .select("id, status")
          .eq("contrato_id", id),
      ),
    vinculosParceiro: (imovelId) =>
      ler(
        "parceiros do imóvel",
        admin
          .from("imovel_parceiros")
          .select("id, status")
          .eq("property_id", imovelId),
      ),
    sinaisDaChave: async () => {
      const [{ count: marcas }, { count: prazos }] = await Promise.all([
        admin
          .from("conferencias")
          .select("id", { count: "exact", head: true })
          .eq("tipo", "entrada")
          .not("aviso_foto_em", "is", null),
        admin
          .from("caucao_prazos")
          .select("contrato_id", { count: "exact", head: true }),
      ]);
      return { marcas: marcas ?? 0, prazos: prazos ?? 0 };
    },
    ultimoAcerto: async (id) =>
      (
        await ler(
          "acerto",
          admin
            .from("caucao_acertos")
            .select("status, tipo, valor_devolvido")
            .eq("contrato_id", id)
            .order("created_at", { ascending: false })
            .limit(1),
        )
      )[0] ?? null,
    pedidosEncerramento: (id) =>
      ler(
        "pedidos de encerramento",
        admin
          .from("contrato_encerramento_pedidos")
          .select("id, status")
          .eq("contrato_id", id),
      ),
  };
}

async function navegador({ bypass, pasta }) {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  const sessoes = {};
  async function entrar(chave, email, senha, totp) {
    const ctx = await browser.newContext({
      baseURL: SITE_TESTE,
      viewport: { width: 1280, height: 900 },
      extraHTTPHeaders: bypass ? { "x-vercel-protection-bypass": bypass } : {},
    });
    const page = await ctx.newPage();
    await page.goto("/auth?senha=1", { waitUntil: "domcontentloaded" });
    await page
      .waitForLoadState("networkidle", { timeout: 10_000 })
      .catch(() => undefined);
    for (
      let i = 0;
      i < 4 && !/\/(dashboard|admin)/.test(new URL(page.url()).pathname);
      i++
    ) {
      await page
        .locator('input[name="email"], input[type="email"]')
        .first()
        .fill(email);
      await page
        .locator('input[name="password"], input[type="password"]')
        .first()
        .fill(senha);
      await page
        .locator("form")
        .getByRole("button", { name: /^entrar$/i })
        .click();
      await page
        .waitForURL(/\/(dashboard|admin|auth\/verificar-codigo)/, {
          timeout: 15_000,
        })
        .catch(() => undefined);
      if (/verificar-codigo/.test(page.url())) break;
    }
    if (/verificar-codigo/.test(page.url())) {
      if (!totp)
        throw new Error(`${chave}: a conta pede o 2FA e não há segredo TOTP`);
      const { gerarCodigoTotp } = await import("../lab/totp.mjs");
      await page.locator("#codigo-2fa").fill(gerarCodigoTotp(totp));
      await page.getByRole("button", { name: /confirmar e entrar/i }).click();
      await page
        .waitForURL(/\/(dashboard|admin)/, { timeout: 30_000 })
        .catch(() => undefined);
    }
    if (!/\/(dashboard|admin)/.test(new URL(page.url()).pathname))
      throw new Error(`${chave} não entrou no site de teste`);
    await page.evaluate(() =>
      localStorage.setItem("vivanomads-role-asked", "1"),
    );
    sessoes[chave] = page;
    return page;
  }
  /** Captura a página nas duas larguras (página inteira) e devolve os nomes. */
  async function capturar(page, fase, quem, tela) {
    const nomes = [];
    for (const largura of [390, 1280]) {
      await page.setViewportSize({
        width: largura,
        height: largura === 390 ? 844 : 900,
      });
      await page.waitForTimeout(400);
      const nome = nomeDaCaptura(fase, quem, tela, largura);
      await page
        .screenshot({ path: join(pasta, nome), fullPage: true })
        .catch(() => undefined);
      nomes.push(nome);
    }
    await page.setViewportSize({ width: 1280, height: 900 });
    return nomes;
  }
  async function abrir(page, caminho) {
    await page.goto(caminho, { waitUntil: "domcontentloaded" });
    await page
      .waitForLoadState("networkidle", { timeout: 15_000 })
      .catch(() => undefined);
  }
  return { browser, entrar, capturar, abrir, sessoes };
}

/**
 * Só leitura: o que a inquilino1 lê pelo cliente dela (RLS), com a mesma consulta da página de conferir — para dizer
 * porque a lista vem vazia. Nunca escreve.
 */
async function diagnosticoDoMorador({ env, contratoId }) {
  if (!env.TESTE_SUPABASE_ANON_KEY)
    return "sem TESTE_SUPABASE_ANON_KEY para o diagnóstico";
  const { createClient } = await import("@supabase/supabase-js");
  const c = createClient(env.TESTE_SUPABASE_URL, env.TESTE_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: sessao, error: eLogin } = await c.auth.signInWithPassword({
    email: MORADOR,
    password: senhaDoMorador(env),
  });
  if (eLogin) return `a inquilino1 não entra pela API (${eLogin.message})`;
  const uid = sessao.user?.id ?? "";
  const { data: ct, error: e0 } = await c
    .from("contratos")
    .select("id, tenant_id")
    .eq("id", contratoId)
    .maybeSingle();
  const quem = `o login é o uid ${uid.slice(0, 8)}…; ${e0 ? `o contrato pela inquilino1: erro "${e0.message}"` : ct ? `lê o contrato (tenant_id ${String(ct.tenant_id).slice(0, 8)}…)` : "não lê o contrato"}`;
  const { data: confs, error: e1 } = await c
    .from("conferencias")
    .select("id, tipo")
    .eq("contrato_id", contratoId);
  if (e1) return `conferencias pela inquilino1: erro "${e1.message}"`;
  const ids = (confs ?? []).map((x) => x.id);
  const partes = [];
  for (const cols of [
    "id, conferencia_id, parte, comodo, descricao, foto_path, criado_em, precisa_reparo, estado",
    "id, conferencia_id, parte",
  ]) {
    const { data, error } = await c
      .from("conferencia_itens")
      .select(cols)
      .in("conferencia_id", ids);
    partes.push(
      `itens (${cols.split(",").length} colunas): ${error ? `erro "${error.message}"` : `${data.length} (${data.map((i) => i.parte).join("/")})`}`,
    );
  }
  await c.auth.signOut().catch(() => undefined);
  return `${quem}; a inquilino1 lê ${confs?.length ?? 0} vistoria(s) [${(confs ?? []).map((x) => x.tipo).join(", ")}]; ${partes.join("; ")}`;
}

/** As fases, sobre o site e o banco reais. */
function passosReais({ env, nav, ler, alvo }) {
  const id = alvo.contratoId;
  const HREF = `/dashboard/estadia/${id}`;
  const senhaDono = env.TESTE_SENHA;
  const texto = async (page) =>
    (
      await page
        .locator("main")
        .innerText()
        .catch(() => "")
    )
      .replace(/\s+/g, " ")
      .slice(0, 160);
  const dono = () => nav.sessoes.dono ?? nav.entrar("dono", DONO, senhaDono);
  const morador = () =>
    nav.sessoes.morador ?? nav.entrar("morador", MORADOR, senhaDoMorador(env));

  return {
    async F0() {
      const capturas = [];
      const c = await ler.contrato(id);
      const [b] = await ler.bloco(id);
      const d = await dono();
      for (const [tela, caminho] of [
        ["estadia", HREF],
        ["contrato", `/dashboard/contratos/${id}`],
      ]) {
        await nav.abrir(d, caminho);
        capturas.push(...(await nav.capturar(d, "F0", "dono", tela)));
      }
      let m;
      try {
        m = await morador();
      } catch (e) {
        return {
          estado: "bloqueado",
          nota: `a inquilino1 não entra no site de teste (${e.message}); a senha dela não é a do elenco`,
          capturas,
        };
      }
      const naoVe = [];
      for (const [tela, caminho] of [
        ["estadia", HREF],
        ["locacao", `/dashboard/locacoes/${id}`],
      ]) {
        await nav.abrir(m, caminho);
        capturas.push(...(await nav.capturar(m, "F0", "morador", tela)));
        // A página da estadia do morador mostra mesmo esta estadia (o título do imóvel é a marca), não um 404 nem outra.
        if (
          tela === "estadia" &&
          !(
            await m
              .locator("main")
              .innerText()
              .catch(() => "")
          ).includes(MARCA)
        )
          naoVe.push(`${caminho}: "${await texto(m)}"`);
      }
      if (naoVe.length)
        return {
          estado: "bloqueado",
          nota: `a inquilino1 não vê a estadia: ${naoVe.join("; ")}`,
          capturas,
        };
      const nota = `contrato ${c.status}, bloco ${b?.inicio} → ${b?.fim} (${b?.status})`;
      // Numa corrida que retoma, o contrato já pode estar depois da saída (pelas portas, numa corrida anterior).
      return {
        estado: ["ativo", "encerrado_em_acerto", "concluido"].includes(c.status)
          ? "ok"
          : "bloqueado",
        nota,
        capturas,
      };
    },

    async F1() {
      const capturas = [];
      // Idempotente: com a captura do dono já feita (2 itens ou mais), não regista de novo (numa corrida que retoma, a
      // abertura já pode ter fechado com o encerramento).
      const antes = await ler.conferencia(id, "saida");
      const jaFeitos = antes
        ? (await ler.itens(antes.id)).filter((i) => i.parte === "proprietario")
        : [];
      if (jaFeitos.length >= 2)
        return {
          estado: "ok",
          nota: `a captura do dono já estava feita (${jaFeitos.length} itens, regime ${antes.regime}): nada registado de novo`,
          capturas,
        };
      const d = await dono();
      await nav.abrir(d, `${HREF}/conferencia/saida`);
      capturas.push(
        ...(await nav.capturar(d, "F1", "dono", "abertura da saida")),
      );
      const comecar = d.getByTestId("conferencia-abertura-comecar");
      if (!(await comecar.count()))
        return {
          estado: "bloqueado",
          nota: `a abertura da vistoria de saída não oferece começar: "${await texto(d)}"`,
          capturas,
        };
      await comecar.click();
      await d.getByTestId("roteiro").waitFor({ timeout: 30_000 });
      await d
        .waitForLoadState("networkidle", { timeout: 10_000 })
        .catch(() => undefined);
      capturas.push(
        ...(await nav.capturar(d, "F1", "dono", "roteiro da saida")),
      );
      const links = await d.getByTestId("roteiro-comodo").evaluateAll((as) =>
        as.map((a) => ({
          href: a.getAttribute("href"),
          nome: (a.textContent ?? "").trim(),
        })),
      );
      if (links.length < 2)
        return {
          estado: "bloqueado",
          nota: `o roteiro tem ${links.length} cômodo(s); são precisos 2`,
          capturas,
        };
      const achados = [
        { estado: "ok", texto: `${MARCA}: sofá sem manchas, como na entrada` },
        {
          estado: "dano",
          texto: `${MARCA}: fogão com uma boca que não acende`,
        },
      ];
      for (const [k, a] of achados.entries()) {
        await nav.abrir(d, links[k].href);
        await d.getByTestId("comodo-form").waitFor({ timeout: 30_000 });
        await d.getByTestId("comodo-descricao").fill(a.texto);
        await d.getByTestId(`comodo-estado-${a.estado}`).click();
        await d.getByTestId("comodo-foto").setInputFiles({
          name: `saida-${k + 1}.png`,
          mimeType: "image/png",
          buffer: pngDeTeste(640, 480, k + 5),
        });
        capturas.push(
          ...(await nav.capturar(
            d,
            "F1",
            "dono",
            `comodo ${k + 1} antes de registrar`,
          )),
        );
        await d.getByTestId("comodo-registrar").click();
        const guardou = await d
          .getByRole("status")
          .filter({ hasText: "Item guardado" })
          .waitFor({ timeout: 30_000 })
          .then(
            () => true,
            () => false,
          );
        capturas.push(
          ...(await nav.capturar(
            d,
            "F1",
            "dono",
            `comodo ${k + 1} registrado`,
          )),
        );
        if (!guardou)
          return {
            estado: "falhou",
            nota: `o cômodo ${k + 1} não guardou: "${
              (await d
                .getByRole("alert")
                .first()
                .innerText()
                .catch(() => "")) || (await texto(d))
            }"`,
            capturas,
          };
      }
      const conf = await ler.conferencia(id, "saida");
      const itens = conf
        ? (await ler.itens(conf.id)).filter((i) => i.parte === "proprietario")
        : [];
      return {
        estado: itens.length >= 2 ? "ok" : "falhou",
        nota: `vistoria de saída ${conf ? `aberta (regime ${conf.regime})` : "não aberta"}, ${itens.length} item(ns) do dono`,
        capturas,
      };
    },

    async F2() {
      const capturas = [];
      // Idempotente: com o item conferido e o contestado já gravados, não responde de novo.
      const jaConf = await ler.conferencia(id, "saida");
      const jaItens = jaConf
        ? (await ler.itens(jaConf.id)).filter((i) => i.parte === "proprietario")
        : [];
      const jaRespostas = (
        await ler.respostasItens(jaItens.map((i) => i.id))
      ).map((r) => r.decisao);
      if (jaRespostas.includes("confere") && jaRespostas.includes("contesta"))
        return {
          estado: "ok",
          nota: `as respostas do morador já estavam gravadas (${jaRespostas.sort().join(", ")}): nada respondido de novo`,
          capturas,
        };
      const m = await morador();
      const lista = `${HREF}/conferencia/saida/conferir`;
      await nav.abrir(m, lista);
      capturas.push(
        ...(await nav.capturar(m, "F2", "morador", "itens para conferir")),
      );
      const confere = m.getByTestId("item-confere");
      if ((await confere.count()) < 2) {
        const diag = await diagnosticoDoMorador({ env, contratoId: id }).catch(
          (e) => `diagnóstico falhou: ${e.message}`,
        );
        return {
          estado: "bloqueado",
          nota: `a lista para conferir tem ${await confere.count()} item(ns) por conferir; ${diag}`,
          capturas,
        };
      }
      await confere.first().click();
      await m
        .waitForLoadState("networkidle", { timeout: 15_000 })
        .catch(() => undefined);
      await esperar(1500);
      await nav.abrir(m, lista);
      await m.getByTestId("item-contesta").first().click();
      await m.getByTestId("contestacao").waitFor({ timeout: 30_000 });
      await m
        .getByTestId("contestacao-motivo")
        .fill(`${MARCA}: a boca do fogão já falhava na entrada.`);
      capturas.push(...(await nav.capturar(m, "F2", "morador", "contestacao")));
      await m.getByTestId("contestacao-enviar").click();
      await m
        .waitForURL((u) => !u.searchParams.has("item"), { timeout: 30_000 })
        .catch(() => undefined);
      await nav.abrir(m, lista);
      capturas.push(
        ...(await nav.capturar(m, "F2", "morador", "itens respondidos")),
      );
      const conf = await ler.conferencia(id, "saida");
      const itens = conf
        ? (await ler.itens(conf.id)).filter((i) => i.parte === "proprietario")
        : [];
      const respostas = await ler.respostasItens(itens.map((i) => i.id));
      const decisoes = respostas.map((r) => r.decisao).sort();
      const ok = decisoes.includes("confere") && decisoes.includes("contesta");
      return {
        estado: ok ? "ok" : "falhou",
        nota: `respostas aos itens: ${decisoes.join(", ") || "nenhuma"}`,
        capturas,
      };
    },

    async F3() {
      const capturas = [];
      const d = await dono();
      await nav.abrir(d, HREF);
      capturas.push(
        ...(await nav.capturar(d, "F3", "dono", "estadia limpeza")),
      );
      const pedidos = await ler.pedidosParceiro(id);
      if (pedidos.length)
        return {
          estado: "ok",
          nota: `${pedidos.length} pedido(s) ao parceiro: ${pedidos.map((p) => p.status).join(", ")}`,
          capturas,
        };
      const vinculos = (await ler.vinculosParceiro(alvo.imovelId)).filter(
        (v) => v.status === "ativo",
      );
      return {
        estado: "bloqueado",
        nota: `nenhum pedido de limpeza. Não há gatilho na saída: o pedido nasce do cron diário (evento saida_em_5_dias), que exige um parceiro ativo no imóvel (vínculos ativos: ${vinculos.length}) e a vitrine de serviços ligada`,
        capturas,
      };
    },

    async F4() {
      const capturas = [];
      // A equipe conclui o encerramento com o 2FA: sem o segredo, para ANTES de pedir o encerramento (nada fica a meio).
      if (!env.TESTE_EQUIPE_TOTP)
        return {
          estado: "bloqueado",
          nota: "concluir o encerramento é da equipe, com 2FA (AAL2), e o workflow não tem o segredo TESTE_EQUIPE_TOTP; nada foi pedido",
          capturas,
        };
      if ((await ler.contrato(id)).status === "ativo") {
        const m = await morador();
        const pedidos = await ler.pedidosEncerramento(id);
        if (
          !pedidos.some((p) =>
            ["aberto", "em_conducao", "concluido"].includes(p.status),
          )
        ) {
          await nav.abrir(m, `${HREF}/encerrar`);
          capturas.push(
            ...(await nav.capturar(m, "F4", "morador", "pedir encerramento")),
          );
          await m.locator('[data-testid^="encerrar-motivo-"]').first().check();
          await m.getByTestId("encerrar-continuar").click();
          await m.getByTestId("encerrar-confirmar").click();
          await m.getByTestId("encerrar-confirmar-confirmar").click();
          await m
            .waitForURL((u) => !u.pathname.endsWith("/encerrar"), {
              timeout: 30_000,
            })
            .catch(() => undefined);
          capturas.push(
            ...(await nav.capturar(m, "F4", "morador", "encerramento pedido")),
          );
        }
        const eq =
          nav.sessoes.equipe ??
          (await nav.entrar(
            "equipe",
            EQUIPE,
            env.TESTE_SENHA,
            env.TESTE_EQUIPE_TOTP,
          ));
        await nav.abrir(eq, "/admin/contratos/encerramentos");
        capturas.push(
          ...(await nav.capturar(eq, "F4", "equipe", "encerramentos")),
        );
        const linha = eq
          .locator(`[data-testid="admin-encerramento"][data-contrato="${id}"]`)
          .first();
        if (!(await linha.count()))
          return {
            estado: "falhou",
            nota: "o pedido de encerramento não aparece na lista da equipe",
            capturas,
          };
        const conduzir = linha.getByTestId("encerramento-conduzir");
        if (await conduzir.count()) {
          await conduzir.click();
          await eq
            .waitForLoadState("networkidle", { timeout: 15_000 })
            .catch(() => undefined);
        }
        await linha.getByTestId("encerramento-concluir").click();
        await linha.getByTestId("encerramento-concluir-confirmar").click();
        for (
          let i = 0;
          i < 20 && (await ler.contrato(id)).status === "ativo";
          i++
        )
          await esperar(1500);
        capturas.push(
          ...(await nav.capturar(eq, "F4", "equipe", "encerramento concluido")),
        );
      }
      const c = await ler.contrato(id);
      if (c.status !== "encerrado_em_acerto" && c.status !== "concluido")
        return {
          estado: "falhou",
          nota: `depois de concluir o encerramento, o contrato está ${c.status}`,
          capturas,
        };
      // O parecer do dono (tela 6): o desconto aponta para o item contestado da vistoria.
      const d = await dono();
      await nav.abrir(d, "/dashboard/contratos");
      capturas.push(
        ...(await nav.capturar(d, "F4", "dono", "parecer da caucao")),
      );
      const dar = d.getByTestId("parecer-dar");
      if (await dar.count()) {
        await dar.first().click();
        capturas.push(
          ...(await nav.capturar(d, "F4", "dono", "parecer aberto")),
        );
        return {
          estado: "bloqueado",
          nota: "o parecer (tela 6) abriu; o preenchimento do desconto pela tela fica para a próxima corrida (ver as capturas)",
          capturas,
        };
      }
      // Sem o cartão do parecer: a tela 6 (o regime dos itens) não está ao alcance. O sinal da chave, só lido no banco.
      const sinais = await ler.sinaisDaChave();
      const porque = `a tela 6 não aparece ao dono: o cartão do parecer só existe com NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA ligada, o dia do corte e a marca da vistoria de entrada; no banco de teste há ${sinais.marcas} vistoria(s) de entrada com a marca e ${sinais.prazos} linha(s) de prazos da caução${sinais.marcas + sinais.prazos === 0 ? " (nenhum sinal de a chave alguma vez ter estado ligada no site de teste)" : ""}`;
      // O acerto pelo cartão de sempre (as mesmas telas do t2209): a devolução com o desconto do item contestado.
      const cartao = d
        .locator(`[data-contrato="${id}"]`)
        .getByTestId("devolucao-caucao")
        .or(d.getByTestId("devolucao-caucao"))
        .first();
      if (!(await cartao.count()))
        return {
          estado: "bloqueado",
          nota: `${porque}; e o cartão da devolução também não aparece`,
          capturas,
        };
      const acerto = await ler.ultimoAcerto(id);
      if (!acerto) {
        await cartao
          .getByRole("button", { name: "Registrar devolução da caução" })
          .click();
        await cartao.locator("input").first().fill(String(DEVOLVIDO));
        capturas.push(
          ...(await nav.capturar(d, "F4", "dono", "devolucao com desconto")),
        );
        await cartao
          .getByRole("button", { name: "Registrar devolução", exact: true })
          .click();
        for (let i = 0; i < 20 && !(await ler.ultimoAcerto(id)); i++)
          await esperar(1500);
        await nav.abrir(d, "/dashboard/contratos");
        capturas.push(
          ...(await nav.capturar(d, "F4", "dono", "devolucao registada")),
        );
      }
      const a = await ler.ultimoAcerto(id);
      if (!a)
        return {
          estado: "falhou",
          nota: `${porque}; a devolução pelo cartão de sempre não gravou`,
          capturas,
        };
      return {
        estado: "bloqueado",
        segue: true,
        nota: `${porque}. O acerto correu pelo cartão de sempre: devolução de R$ ${a.valor_devolvido} (${a.tipo}), ${a.status}`,
        capturas,
      };
    },

    async F5() {
      const capturas = [];
      const a = await ler.ultimoAcerto(id);
      if (a?.status === "aguardando_confirmacao") {
        const m = await morador();
        await nav.abrir(m, "/dashboard/locacoes");
        const pedido = m.getByTestId("devolucao-caucao").first();
        await pedido.waitFor({ timeout: 30_000 });
        capturas.push(
          ...(await nav.capturar(m, "F5", "morador", "devolucao a confirmar")),
        );
        await pedido.getByRole("button", { name: /Sim, recebi/ }).click();
        for (
          let i = 0;
          i < 20 &&
          (await ler.ultimoAcerto(id))?.status === "aguardando_confirmacao";
          i++
        )
          await esperar(1500);
        await nav.abrir(m, "/dashboard/locacoes");
        capturas.push(
          ...(await nav.capturar(m, "F5", "morador", "devolucao confirmada")),
        );
      }
      // O fecho é do banco: os gatilhos da 0389 chamam concluir_contrato_se_pronto() no último evento. Só se lê.
      for (
        let i = 0;
        i < 20 && (await ler.contrato(id)).status !== "concluido";
        i++
      )
        await esperar(1500);
      const d = await dono();
      await nav.abrir(d, HREF);
      capturas.push(...(await nav.capturar(d, "F5", "dono", "estadia no fim")));
      const c = await ler.contrato(id);
      const fim = await ler.ultimoAcerto(id);
      return {
        estado: c.status === "concluido" ? "ok" : "bloqueado",
        nota: `acerto ${fim?.status ?? "—"}; contrato ${c.status}${c.concluido_em ? `, concluído em ${c.concluido_em}` : ""}`,
        capturas,
      };
    },
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const env = process.env;
  const erros = travaDoExercicio(env);
  for (const e of erros) console.error(`::error::exercício da saída: ${e}`);
  if (erros.length) process.exit(1);
  const pasta = env.SAIDA_CAPTURAS || "exercicio-saida-capturas";
  mkdirSync(pasta, { recursive: true });
  let nav;
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(
      env.TESTE_SUPABASE_URL,
      env.TESTE_SUPABASE_SERVICE_ROLE_KEY,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const ler = leitor(admin);
    const [dono, morador, imoveis] = await Promise.all([
      ler.conta(DONO),
      ler.conta(MORADOR),
      ler.imoveis(),
    ]);
    if (!dono || !morador)
      throw new Error(
        "as contas proprietario2 e inquilino1 têm de existir no banco de teste",
      );
    const contratos =
      imoveis.length === 1 ? await ler.contratos(imoveis[0].id) : [];
    const alvo = alvoDoExercicio({ dono, morador, imoveis, contratos });
    console.log(
      `· o exercício sobre VN-CT-${alvo.contratoId.slice(0, 8).toUpperCase()} (${alvo.status})`,
    );
    nav = await navegador({
      bypass: env.TESTE_VERCEL_BYPASS || undefined,
      pasta,
    });
    const linhas = await correrFases(
      FASES,
      passosReais({ env, nav, ler, alvo }),
      (s) => console.log(s),
    );
    const tabela = tabelaDasFases(linhas);
    writeFileSync(join(pasta, "tabela.md"), `${tabela}\n`);
    if (env.GITHUB_STEP_SUMMARY)
      appendFileSync(
        env.GITHUB_STEP_SUMMARY,
        `## Exercício da saída — VN-CT-${alvo.contratoId.slice(0, 8).toUpperCase()}\n\n${tabela}\n`,
      );
    console.log(tabela);
    const caiu = linhas.find((l) => l.estado === "falhou");
    if (caiu) {
      console.error(
        `::error::exercício da saída: ${caiu.id} falhou: ${caiu.nota}`,
      );
      process.exitCode = 1;
    }
  } catch (e) {
    console.error(
      `::error::exercício da saída: ${e instanceof Error ? e.message.split("\n")[0] : e}`,
    );
    process.exitCode = 1;
  } finally {
    await nav?.browser.close().catch(() => undefined);
  }
}
