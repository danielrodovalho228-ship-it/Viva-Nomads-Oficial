import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import {
  apagarConta,
  emailFinal,
  itemDaPendencia,
  MSG_CODIGO_INVALIDO,
  MSG_CONTA_DA_EQUIPE,
  MSG_PALAVRA,
  MSG_FALHA,
  MSG_FALTA_ETAPA,
  MSG_PENDENCIAS,
  MSG_SEM_SESSAO,
  LISTAS,
  PALAVRA_CONFIRMACAO,
  PRAZOS,
  removerPendentes,
  type ApagadoNoBanco,
  type DepsApagar,
  type Pendencia,
} from "./apagar-conta.ts";
import { TAMANHO_CODIGO } from "../seguranca/codigo-acesso.ts";

/*
  E1349 (ORDEM-DUET-1986; resposta-coordenador-05-12-apagar-conta.md §6) — as travas D1 a D12 do apagar a conta.
  O fluxo do servidor é puro (dependências injectadas); a ordem dos passos é gravada e conferida. O banco (D4, D5, D7, D10,
  D11 no banco) corre na prova executada t1841; a jornada inteira (D13) na t2285 do laboratório.

  Asserções alteradas (ORDEM-DUET-1992, correções do coordenador ao 4414):
   - D8 (ordem): era banco → e-mail → acesso → arquivos; passa a banco → e-mail → arquivos → acesso, para que a repetição
     (com a sessão ainda viva) conclua os arquivos que falharam. O e-mail final continua antes de o acesso acabar.
   - D2: MSG_PENDENCIAS em português do Brasil ("apagar sua conta … precisam ser fechadas antes").
   - D8 (e-mail): o assunto passa a "Sua conta foi apagada"; o e-mail diz que o CPF/CNPJ fica guardado (conferência).
   - D11: só o banco é uma transação; depois dele, a falha responde MSG_FALTA_ETAPA (e não "Nada foi apagado").
*/

const EU = { id: "00000000-0000-4000-8000-00000000000a", email: "ana@lab.test" };

function deps(over: Partial<DepsApagar> = {}, passos: string[] = []): DepsApagar {
  return {
    usuario: async () => (passos.push("usuario"), EU),
    codigoValido: async (email, codigo) => (passos.push(`codigo:${email}:${codigo}`), codigo === "123456" ? EU.id : null),
    ehEquipe: async () => (passos.push("equipe"), false),
    pendencias: async () => (passos.push("pendencias"), []),
    apagarNoBanco: async () => (passos.push("banco"), { arquivos: [{ bucket: "avatars", path: `${EU.id}/avatar.webp` }], fotos: ["u1"] }),
    enviarEmailFinal: async (email) => (passos.push(`email:${email}`), true),
    encerrarAcesso: async (id) => void passos.push(`acesso:${id}`),
    removerArquivos: async () => (passos.push("arquivos"), { arquivos: [], fotos: [] }),
    gravarPendentes: async () => void passos.push("pendentes"),
    ...over,
  };
}

// ── D1: sem o código novo não se apaga; código errado ou vencido também falha ────────────────────────────────────────
test("D1 — sem a palavra APAGAR nada corre", async () => {
  const passos: string[] = [];
  for (const palavra of ["", "apagar", "APAGA", " APAGAR x"]) {
    const r = await apagarConta(deps({}, passos), { palavra, codigo: "123456" });
    assert.deepEqual(r, { ok: false, erro: MSG_PALAVRA });
  }
  assert.equal(PALAVRA_CONFIRMACAO, "APAGAR");
  assert.ok(!passos.includes("banco"));
});

test("D1 — sem código, código errado ou vencido: recusa e o banco não é tocado", async () => {
  for (const codigo of ["", "000000", "12345", "vencido"]) {
    const passos: string[] = [];
    const r = await apagarConta(deps({}, passos), { palavra: "APAGAR", codigo });
    assert.deepEqual(r, { ok: false, erro: MSG_CODIGO_INVALIDO }, codigo);
    assert.ok(!passos.includes("banco") && !passos.some((p) => p.startsWith("acesso")), codigo);
  }
});

test("D1 — o código de OUTRA conta não vale (o código confere a pessoa da sessão)", async () => {
  const passos: string[] = [];
  const r = await apagarConta(deps({ codigoValido: async () => "00000000-0000-4000-8000-0000000000bb" }, passos), { palavra: "APAGAR", codigo: "123456" });
  assert.deepEqual(r, { ok: false, erro: MSG_CODIGO_INVALIDO });
  assert.ok(!passos.includes("banco"));
});

test("D1 — o código é conferido com o e-mail da sessão, nunca com um e-mail vindo do formulário", async () => {
  const passos: string[] = [];
  await apagarConta(deps({}, passos), { palavra: "APAGAR", codigo: "123456" });
  assert.ok(passos.includes(`codigo:${EU.email}:123456`));
});

test("D1 — sem sessão, nada", async () => {
  const passos: string[] = [];
  const r = await apagarConta(deps({ usuario: async () => null }, passos), { palavra: "APAGAR", codigo: "123456" });
  assert.equal(r.ok, false);
  assert.ok(!passos.includes("banco"));
});

// ── D2: cada situação da §2 impede e mostra o item certo ─────────────────────────────────────────────────────────────
test("D2 — cada pendência impede, com o item e o link certos", async () => {
  const casos: [Pendencia, RegExp, RegExp][] = [
    [{ tipo: "contrato", refId: "c1" }, /contrato/i, /^\/dashboard\/contratos\/c1$/],
    [{ tipo: "caucao", refId: "c2" }, /caução/i, /^\/dashboard\/contratos\/c2$/],
    [{ tipo: "pagamento", refId: "c3" }, /pagamento|taxa/i, /^\/dashboard\/(contratos\/c3|fechamento\?c=c3)$/],
    [{ tipo: "encerramento", refId: "c4" }, /encerramento/i, /^\/dashboard\/contratos\/c4$/],
    [{ tipo: "chamado", refId: "h1" }, /chamado/i, /^\/dashboard\/conta\/ajuda/],
  ];
  for (const [p, texto, href] of casos) {
    const passos: string[] = [];
    const r = await apagarConta(deps({ pendencias: async () => [p] }, passos), { palavra: "APAGAR", codigo: "123456" });
    assert.equal(r.ok, false, p.tipo);
    if (r.ok) continue;
    assert.equal(r.erro, MSG_PENDENCIAS);
    assert.equal(r.pendencias?.length, 1, p.tipo);
    assert.match(r.pendencias![0].texto, texto, p.tipo);
    assert.match(r.pendencias![0].href, href, p.tipo);
    assert.ok(!passos.includes("banco"), p.tipo);
    assert.deepEqual(itemDaPendencia(p), r.pendencias![0]);
  }
  assert.equal(MSG_PENDENCIAS, "Ainda não é possível apagar sua conta: há coisas em andamento que precisam ser fechadas antes.");
});

// ── D9: a conta da equipe é recusada ─────────────────────────────────────────────────────────────────────────────────
test("D9 — conta da equipe: recusa e explica que o Daniel remove", async () => {
  const passos: string[] = [];
  const r = await apagarConta(deps({ ehEquipe: async () => true }, passos), { palavra: "APAGAR", codigo: "123456" });
  assert.deepEqual(r, { ok: false, erro: MSG_CONTA_DA_EQUIPE, equipe: true });
  assert.match(MSG_CONTA_DA_EQUIPE, /Daniel/);
  assert.ok(!passos.includes("banco"));
});

// ── D8 / D3 / D11: a ordem — banco numa chamada, e-mail final, os arquivos, e o acesso no fim ──────────────────────────
test("D8 — o e-mail final sai depois do banco e ANTES de o acesso (e o e-mail) acabar; os arquivos antes do acesso", async () => {
  const passos: string[] = [];
  const r = await apagarConta(deps({}, passos), { palavra: "APAGAR", codigo: "123456" });
  assert.deepEqual(r, { ok: true });
  const i = (s: string) => passos.findIndex((p) => p.startsWith(s));
  assert.ok(i("banco") > i("codigo") && i("banco") > i("pendencias") && i("banco") > i("equipe"));
  assert.ok(i("email:") > i("banco"), "o e-mail final depois do banco");
  assert.ok(i("acesso:") > i("email:"), "D8: o e-mail final antes de o e-mail sair");
  assert.ok(i("arquivos") > i("email:") && i("acesso:") > i("arquivos"), "os arquivos antes do acesso (a repetição conclui)");
  assert.ok(i("pendentes") > i("arquivos") && i("acesso:") > i("pendentes"), "a lista do que falta gravada antes do acesso");
  assert.equal(passos.filter((p) => p === "banco").length, 1, "D11: o banco numa chamada só");
});

test("D11 — o banco falha: nada mais corre (nem e-mail, nem acesso, nem arquivos)", async () => {
  const passos: string[] = [];
  const r = await apagarConta(
    deps({ apagarNoBanco: async () => (passos.push("banco"), Promise.reject(new Error("falha no meio"))) }, passos),
    { palavra: "APAGAR", codigo: "123456" },
  );
  assert.deepEqual(r, { ok: false, erro: MSG_FALHA }, "antes do banco: Nada foi apagado");
  assert.deepEqual(passos.filter((p) => /^(email|acesso|arquivos)/.test(p)), []);
});

test("D8 — o e-mail final diz o que ficou guardado, porquê e por quanto tempo", () => {
  const e = emailFinal();
  assert.equal(e.assunto, "Sua conta foi apagada");
  assert.match(e.texto, /contratos/i);
  assert.match(e.texto, /recibos|fiscais/i);
  assert.match(e.texto, /pagamentos/i);
  assert.match(e.texto, /caução/i);
  assert.match(e.texto, /5 anos/);
  assert.match(e.texto, /6 meses/);
  assert.match(e.texto, /lei|legal/i);
  assert.deepEqual(PRAZOS, { anosDepoisDoContrato: 5, mesesDosAcessos: 6 });
});

// ── D3: o acesso acaba pelo soft delete do Auth (e-mail livre; código e Google não chegam à conta antiga) ──────────
const SERVIDOR = "src/lib/data/apagar-conta-actions.ts";
const ler = (f: string) => (existsSync(f) ? readFileSync(f, "utf8") : "");

// ORDEM-DUET-1997 (asserção alterada em D3 e D11): as dependências do servidor mudaram-se para
// src/lib/conta/apagar-conta-servidor.ts (testáveis com um administrador falso); a ação liga-as. Lê-se os dois.
const lerServidor = () => ler(SERVIDOR) + ler("src/lib/conta/apagar-conta-servidor.ts");

test("D3 — encerrar o acesso: deleteUser(id, true) (soft delete) e o e-mail do perfil fica vazio; nunca ban, nunca hard delete", () => {
  const s = lerServidor();
  assert.ok(s, `falta ${SERVIDOR}`);
  assert.match(s, /auth\.admin\.deleteUser\(\s*\w+\s*,\s*true\s*\)/);
  assert.doesNotMatch(s, /ban_duration|deleteUser\(\s*\w+\s*\)/);
  assert.match(s, /from\("profiles"\)\s*\.update\(\{\s*email:\s*null\s*\}\)/);
});

// ── D11: tudo numa transação — o servidor chama UMA função do banco e não apaga nada por fora antes dela ──────────────
test("D11 — o servidor apaga só pela função apagar_conta (uma transação); nenhum delete por fora", () => {
  const s = lerServidor();
  assert.equal((s.match(/rpc\("apagar_conta"/g) ?? []).length, 1);
  assert.doesNotMatch(s, /\.delete\(\)/);
  assert.match(s, /rpc\("pendencias_para_apagar_conta"/);
});

test("D1 — o código vem do mesmo envio do E1309 e é conferido no servidor por verifyOtp num cliente sem cookies", () => {
  const s = ler(SERVIDOR);
  assert.match(s, /avaliarEnvioCodigo\(/, "o mesmo limite de envios");
  assert.match(s, /enviarCodigoPorEmail\(/, "o mesmo envio no laboratório");
  assert.match(s, /signInWithOtp\(\{[\s\S]*?shouldCreateUser:\s*false/, "o mesmo envio em produção, sem criar conta");
  // Asserção alterada (ORDEM-DUET-2002, W3): o verifyOtp mudou-se para o módulo do servidor (codigoValidoPeloCliente),
  // onde a saída da sessão que o código abriu fica testada; a ação passa-lhe o cliente sem cookies.
  assert.match(ler("src/lib/conta/apagar-conta-servidor.ts"), /verifyOtp\(\{\s*email[\s\S]*?type:\s*"email"\s*\}\)/);
  assert.match(s, /clienteDoCodigo,/);
  assert.match(s, /persistSession:\s*false/);
});

// ── D6: o perfil público some ────────────────────────────────────────────────────────────────────────────────────────
test("D6 — o perfil público do dono com a conta apagada é null (a página dá 404)", () => {
  const s = ler("src/lib/data/perfil-proprietario.ts");
  assert.match(s, /select\("full_name, is_teste, apagada_em"\)/);
  assert.match(s, /apagada_em\)\s*return null/);
});

// ── D12: a mesma página e o mesmo fluxo no app ───────────────────────────────────────────────────────────────────────
test("D12 — Conta › Privacidade › Apagar minha conta: uma página só, a mesma no site e no app", async () => {
  const pagina = ler("src/app/(dashboard)/dashboard/conta/apagar/page.tsx");
  assert.ok(pagina, "falta a página /dashboard/conta/apagar");
  assert.match(pagina, /<ApagarConta\b/);
  assert.doesNotMatch(pagina, /useModoApp|modoApp|ehApp/, "sem ramo do app: o mesmo fluxo");
  const priv = ler("src/components/account/tela-privacidade.tsx");
  assert.match(priv, /href="\/dashboard\/conta\/apagar"[\s\S]{0,200}Apagar minha conta/);
  const { destinoDaRota } = await import("../../config/rotas-app.ts");
  assert.equal(destinoDaRota("/dashboard/conta/apagar"), "app");
  assert.equal(destinoDaRota("/privacidade/apagar-conta"), "app");
  const publica = ler("src/app/(public)/privacidade/apagar-conta/page.tsx");
  assert.ok(publica, "falta a página pública /privacidade/apagar-conta");
  // Asserção alterada (A22, 16/12): a explicação e o botão que leva ao painel passaram para <ExplicacaoApagarConta>.
  assert.match(publica, /<ExplicacaoApagarConta\b/);
  assert.match(ler("src/components/account/explicacao-apagar-conta.tsx"), /\/dashboard\/conta\/apagar/);
});

test("D12 — a porta antiga sai da tela: nenhum rpc delete_user_account no src", () => {
  assert.doesNotMatch(ler("src/components/account/conta-secoes.tsx"), /delete_user_account/);
  assert.doesNotMatch(ler("src/components/account/sair-da-viva.tsx"), /DangerZone/);
});

// ── ORDEM-DUET-1992 (correções do coordenador ao 4414) ───────────────────────────────────────────────────────────────

/** Um banco e um armazenamento falsos: a lista dos pendentes vive em contas_apagadas; o armazenamento pode falhar. */
function mundo(o: { storageFalhaVezes?: number; fotosFalhamVezes?: number; authFalhaVezes?: number; emailFalhaVezes?: number } = {}) {
  const ARQ = [
    { bucket: "avatars", path: `${EU.id}/avatar.webp` },
    { bucket: "inquilino-docs", path: `${EU.id}/doc.pdf` },
  ];
  const FOTOS = ["https://x/storage/v1/object/public/property-photos/a/1.webp"];
  const st = {
    armazenamento: new Set<string>([...ARQ.map((a) => `${a.bucket}/${a.path}`), ...FOTOS]),
    pendentes: null as ApagadoNoBanco | null,
    apagada: false,
    acessoAcabou: false,
    emails: 0,
    emailPendente: false,
    diag: [] as string[],
    falhasStorage: o.storageFalhaVezes ?? 0,
    falhasFotos: o.fotosFalhamVezes ?? 0,
    falhasAuth: o.authFalhaVezes ?? 0,
    falhasEmail: o.emailFalhaVezes ?? 0,
  };
  const d = deps({
    apagarNoBanco: async () => {
      if (st.apagada) return { ...(st.pendentes ?? { arquivos: [], fotos: [] }), jaApagada: true, emailPendente: st.emailPendente };
      st.apagada = true;
      st.pendentes = { arquivos: ARQ, fotos: FOTOS };
      st.emailPendente = true;
      return { arquivos: ARQ, fotos: FOTOS };
    },
    enviarEmailFinal: async () => {
      if (st.falhasEmail > 0) return (st.falhasEmail--, false);
      return (st.emails++, true);
    },
    removerArquivos: (r) =>
      removerPendentes(
        {
          remover: async (bucket, caminhos) => {
            if (bucket === "inquilino-docs" && st.falhasStorage > 0) return (st.falhasStorage--, "storage fora do ar");
            for (const c of caminhos) st.armazenamento.delete(`${bucket}/${c}`);
            return null;
          },
          removerFotos: async (urls) => {
            if (st.falhasFotos > 0) return (st.falhasFotos--, "fotos fora do ar");
            for (const u of urls) st.armazenamento.delete(u);
            return null;
          },
        },
        r,
        (l) => st.diag.push(l),
      ),
    gravarPendentes: async (_id, p) => {
      st.pendentes = { arquivos: p.arquivos, fotos: p.fotos };
      st.emailPendente = p.emailFinal;
    },
    encerrarAcesso: async () => {
      if (st.falhasAuth > 0) {
        st.falhasAuth--;
        throw new Error("Auth fora do ar");
      }
      st.acessoAcabou = true;
    },
  });
  return { st, d };
}
const PEDIDO = { palavra: "APAGAR", codigo: "123456" };

test("P1 — o armazenamento falha uma vez: a lista fica gravada, a mensagem é a do pós-banco, e a segunda tentativa apaga tudo", async () => {
  const { st, d } = mundo({ storageFalhaVezes: 1, fotosFalhamVezes: 1 });
  const r1 = await apagarConta(d, PEDIDO);
  assert.deepEqual(r1, { ok: false, erro: MSG_FALTA_ETAPA });
  assert.equal(st.apagada, true);
  assert.deepEqual(st.pendentes, { arquivos: [{ bucket: "inquilino-docs", path: `${EU.id}/doc.pdf` }], fotos: ["https://x/storage/v1/object/public/property-photos/a/1.webp"] }, "a remoção tira da lista o que apagou");
  assert.equal(st.acessoAcabou, false, "com arquivos por remover, o acesso ainda não acaba (a repetição precisa da sessão)");
  assert.equal(st.diag.length, 2, "cada falha deixa uma linha de diagnóstico");
  assert.ok(st.diag.every((l) => l.startsWith("[E1349]") && !l.includes("@")), st.diag.join("\n"));
  const r2 = await apagarConta(d, PEDIDO);
  assert.deepEqual(r2, { ok: true });
  assert.equal(st.armazenamento.size, 0, "a segunda tentativa apaga tudo");
  assert.deepEqual(st.pendentes, { arquivos: [], fotos: [] });
  assert.equal(st.acessoAcabou, true);
  assert.equal(st.emails, 1, "o e-mail final sai uma vez só");
});

test("P2 — o Auth falha: a mensagem certa (conta apagada, falta uma etapa) e a repetição conclui o fim do acesso", async () => {
  const { st, d } = mundo({ authFalhaVezes: 1 });
  const r1 = await apagarConta(d, PEDIDO);
  assert.deepEqual(r1, { ok: false, erro: MSG_FALTA_ETAPA });
  assert.equal(MSG_FALTA_ETAPA, "Sua conta foi apagada, mas falta terminar uma etapa. Tente de novo daqui a pouco para concluir.");
  assert.equal(st.armazenamento.size, 0);
  assert.equal(st.acessoAcabou, false);
  const r2 = await apagarConta(d, PEDIDO);
  assert.deepEqual(r2, { ok: true });
  assert.equal(st.acessoAcabou, true);
  assert.equal(st.emails, 1, "a repetição não reenvia o e-mail final");
});

test("P2 — qualquer falha depois do banco responde a mensagem do pós-banco (nunca \"Nada foi apagado\")", async () => {
  const quebra = async () => Promise.reject(new Error("x"));
  for (const over of [{ removerArquivos: quebra }, { gravarPendentes: quebra }, { encerrarAcesso: quebra }] as Partial<DepsApagar>[]) {
    const r = await apagarConta(deps(over), PEDIDO);
    assert.deepEqual(r, { ok: false, erro: MSG_FALTA_ETAPA }, Object.keys(over)[0]);
  }
  assert.match(MSG_FALHA, /Nada foi apagado/);
  assert.doesNotMatch(MSG_FALTA_ETAPA, /Nada foi apagado/);
});

test("P3 — o tamanho do código vem de TAMANHO_CODIGO (família N1/E1287): sem \\d{6} escrito à mão no fluxo", async () => {
  const f = ler("src/lib/conta/apagar-conta.ts");
  assert.doesNotMatch(f, /\\d\{\d+\}/, "nenhum quantificador numérico escrito à mão");
  assert.match(f, /TAMANHO_CODIGO/);
  const certo = "7".repeat(TAMANHO_CODIGO);
  const vistos: string[] = [];
  await apagarConta(deps({ codigoValido: async (_e, c) => (vistos.push(c), null) }), { palavra: "APAGAR", codigo: certo });
  await apagarConta(deps({ codigoValido: async (_e, c) => (vistos.push(c), null) }), { palavra: "APAGAR", codigo: certo + "7" });
  assert.deepEqual(vistos, [certo], "só o código do tamanho certo vai ao Auth");
});

test("P4 — o link antigo de confirmação leva à página do painel; /excluir-conta só explica; o fluxo antigo sai de cena", () => {
  // Asserção alterada (ORDEM-DUET-1997, decisão 2): o destino passa da página pública à página do painel (Conta › Privacidade).
  // Asserção alterada (A22, 16/12): /excluir-conta volta a ser página pública (só explica e pede a entrada); o link antigo
  // de confirmação continua a redirecionar ao painel. O fluxo antigo (formulário, e-mail com link) segue fora de cena.
  for (const f of ["src/app/(public)/excluir-conta/page.tsx", "src/app/(public)/excluir-conta/confirmar/page.tsx"]) {
    const s = ler(f);
    if (f.endsWith("confirmar/page.tsx")) assert.match(s, /redirect\("\/dashboard\/conta\/apagar"\)/, f);
    assert.doesNotMatch(s, /ExcluirContaForm|confirmarExclusaoConta|solicitarExclusaoConta/, f);
  }
});

test("P5 — conferência do CPF: a emissão fiscal lê o CPF/CNPJ do perfil na hora; por isso ficam e a página e o e-mail dizem", () => {
  // O resultado da conferência, preso: se a emissão deixar de ler o perfil, esta trava pede para rever a decisão.
  // ASSERÇÃO ALTERADA (E1460 fatia 2): a mesma leitura do perfil na hora, agora com o tipo, a razão social e o CPF do
  // representante (a regra dos dados fiscais completos do proprietário).
  assert.match(ler("src/lib/fiscal/emitir.ts"), /from\("profiles"\)\.select\("id, full_name, cpf, cnpj, email, person_type, company_name, cpf_representante"\)/);
  assert.ok(LISTAS.guardado.some((l) => /CPF/.test(l) && /CNPJ/.test(l)), "CPF/CNPJ na lista do que guardamos pelo prazo da lei");
  assert.ok(LISTAS.apaga.some((l) => /LinkedIn/.test(l) && /empresa/i.test(l) && /frase/i.test(l)), "LinkedIn, frase da cidade e empresa apagam-se");
  assert.ok(!LISTAS.apaga.some((l) => /CPF|CNPJ/.test(l)));
  assert.match(emailFinal().texto, /CPF/);
  assert.match(emailFinal().texto, /CNPJ/);
});

test("P6 — no sucesso, a página termina a sessão local pela saída sem rede do E1319 (sairDeFacto)", () => {
  const c = ler("src/components/account/apagar-conta.tsx");
  assert.match(c, /import \{ sairDeFacto \} from "@\/lib\/sessao\/terminar-sessao"/);
  const sucesso = c.slice(c.indexOf("if (r.ok) {"), c.indexOf('window.location.replace("/privacidade/apagar-conta?feita=1")'));
  assert.match(sucesso, /await sairDeFacto\(/, "a sessão local acaba antes de sair da página");
  assert.doesNotMatch(c, /auth\.signOut\(/, "uma sequência só (a do E1319)");
});

test("Textos — português do Brasil: sem \"a sua\", \"Enviámos\", \"Apagámos\"; sem sessão e confirmação à letra", () => {
  assert.equal(MSG_SEM_SESSAO, "Sua sessão terminou. Entre de novo para apagar a conta.");
  const fontes = [
    "src/lib/conta/apagar-conta.ts",
    "src/components/account/apagar-conta.tsx",
    "src/app/(public)/privacidade/apagar-conta/page.tsx",
    "src/app/(dashboard)/dashboard/conta/apagar/page.tsx",
  ].map((f) => [f, ler(f)] as const);
  // Asserção alterada (A24, 16/12): a frase da exclusão é o texto fechado pelo coordenador, verbatim ("a sua conta", "os
  // seus dados"), e sai desta varredura; o resto continua sem "a sua". A diferença vai nas Dúvidas do PR do A24.
  const semTextoFechado = (s: string) => s.replace(/export const TEXTO_EXCLUSAO_CONTA = `[^`]*`;/, "");
  for (const [f, s] of fontes) assert.doesNotMatch(semTextoFechado(s), /\b[Aa] sua\b|Enviámos|Apagámos|precisam de ser|registos?\b|A carregar/, f);
  const c = ler("src/components/account/apagar-conta.tsx");
  assert.match(c, />Sua conta foi apagada\.</);
  assert.match(c, />Enviamos um último e-mail com o que ficou guardado e por quanto tempo\.</);
  assert.match(c, /Ir para o início/);
  assert.doesNotMatch(emailFinal().texto, /Apagámos|\b[Aa] sua\b|registos?\b/);
});

// ── ORDEM-DUET-1993 (fugitivos U da mordida de 745a70515) ────────────────────────────────────────────────────────────

test("U11 — o e-mail final falha depois de o banco apagar: falta uma etapa, o acesso fica para a repetição, que reenvia e conclui", async () => {
  const { st, d } = mundo({ emailFalhaVezes: 1 });
  const r1 = await apagarConta(d, PEDIDO);
  assert.deepEqual(r1, { ok: false, erro: MSG_FALTA_ETAPA });
  assert.equal(st.apagada, true);
  assert.equal(st.emails, 0);
  assert.equal(st.emailPendente, true, "o e-mail por enviar fica gravado com os pendentes");
  assert.equal(st.acessoAcabou, false, "o acesso não acaba antes do e-mail final (a repetição precisa da sessão)");
  assert.equal(st.armazenamento.size, 0, "os arquivos saem na mesma");
  const r2 = await apagarConta(d, PEDIDO);
  assert.deepEqual(r2, { ok: true });
  assert.equal(st.emails, 1, "a repetição envia o e-mail final");
  assert.equal(st.emailPendente, false);
  assert.equal(st.acessoAcabou, true);
  const r3 = await apagarConta(d, PEDIDO);
  assert.deepEqual(r3, { ok: true });
  assert.equal(st.emails, 1, "enviado, não se reenvia");
});

test("U11 — o e-mail final lança (em vez de devolver false): o mesmo caminho", async () => {
  const { st, d } = mundo();
  const r1 = await apagarConta({ ...d, enviarEmailFinal: async () => Promise.reject(new Error("Resend fora do ar")) }, PEDIDO);
  assert.deepEqual(r1, { ok: false, erro: MSG_FALTA_ETAPA });
  assert.equal(st.emailPendente, true);
  assert.equal(st.acessoAcabou, false);
});

test("U12 — o código com espaços à volta vale (o Auth recebe-o sem espaços)", async () => {
  const passos: string[] = [];
  const r = await apagarConta(deps({}, passos), { palavra: "APAGAR", codigo: "  123456 \t" });
  assert.deepEqual(r, { ok: true });
  assert.ok(passos.includes(`codigo:${EU.email}:123456`), passos.join(" "));
});

test("U14 — a ordem das verificações: a conta da equipe recusa antes de olhar as pendências", async () => {
  const passos: string[] = [];
  const r = await apagarConta(
    deps({ ehEquipe: async () => (passos.push("equipe"), true), pendencias: async () => (passos.push("pendencias"), [{ tipo: "contrato" as const, refId: "x" }]) }, passos),
    PEDIDO,
  );
  assert.deepEqual(r, { ok: false, erro: MSG_CONTA_DA_EQUIPE, equipe: true });
  assert.ok(!passos.includes("pendencias"), passos.join(" "));
  assert.ok(!passos.includes("banco"));
});

test("U15 — sem sessão sai a mensagem da sessão (não a do código), mesmo com um código errado", async () => {
  const passos: string[] = [];
  for (const codigo of ["123456", "000000", "", "12"]) {
    const r = await apagarConta(deps({ usuario: async () => (passos.push("usuario"), null) }, passos), { palavra: "APAGAR", codigo });
    assert.deepEqual(r, { ok: false, erro: MSG_SEM_SESSAO }, codigo);
  }
  assert.ok(!passos.some((p) => p.startsWith("codigo:")), "sem sessão o código não vai ao Auth");
});

// ── ORDEM-DUET-1997 (fugitivos V6b e V12 da re-mordida de a8d06b1bc) ─────────────────────────────────────────────────

test("V6b — só a foto do anúncio fica por remover: responde \"falta terminar uma etapa\", a foto fica na lista e o acesso não acaba", async () => {
  const { st, d } = mundo({ fotosFalhamVezes: 1 });
  assert.deepEqual(await apagarConta(d, PEDIDO), { ok: false, erro: MSG_FALTA_ETAPA });
  assert.deepEqual(st.pendentes, { arquivos: [], fotos: ["https://x/storage/v1/object/public/property-photos/a/1.webp"] });
  assert.equal(st.acessoAcabou, false);
  assert.equal(st.diag.length, 1);
  assert.deepEqual(await apagarConta(d, PEDIDO), { ok: true });
  assert.equal(st.armazenamento.size, 0);
});

test("V12 — a remoção que LANÇA (em vez de devolver o erro) também fica na lista, com a linha de diagnóstico", async () => {
  const diag: string[] = [];
  const ficam = await removerPendentes(
    {
      remover: async (bucket) => {
        if (bucket === "inquilino-docs") throw new Error("rede caiu");
        return null;
      },
      removerFotos: async () => Promise.reject(new Error("fotos: rede caiu")),
    },
    { arquivos: [{ bucket: "avatars", path: "a/avatar.webp" }, { bucket: "inquilino-docs", path: "a/doc.pdf" }], fotos: ["u1"] },
    (l) => diag.push(l),
  );
  assert.deepEqual(ficam, { arquivos: [{ bucket: "inquilino-docs", path: "a/doc.pdf" }], fotos: ["u1"] });
  assert.equal(diag.length, 2);
  assert.ok(diag[0].includes("rede caiu") && diag[1].includes("fotos: rede caiu"), diag.join("\n"));
});
