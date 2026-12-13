/*
  Z-067 (Gerente): a estadia do Zeus tem de ficar COMPLETA — assinada e com a prova da assinatura no dossiê, no estado
  exacto em que um contrato assinado de verdade a deixa. Por isso a semente cria-a POR ASSINAR e quem a assina são as
  duas contas, pelo fluxo REAL do site de testes (pedir o código, ler o código na caixa simulada, aceitar, enviar):
  scripts/teste/assinar-estadia.mjs, o passo seguinte do workflow da semente. Esta trava prova o que corre sem browser:
  a trava de banco, a leitura do código no corpo do e-mail real, quem falta assinar, a conferência do dossiê, que o
  contrato-semente VN-CT-9CC98299 é recusado, e que nenhum código entra no registo.
  Roda: node --test tests/teste/ordem-z067-assinatura-pelo-site.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ASSUNTO_DO_CODIGO,
  alvoDaAssinatura,
  assinarEstadia,
  codigoDoCorpo,
  conferirAssinada,
  quemFaltaAssinar,
  travaDaAssinatura,
} from "../../scripts/teste/assinar-estadia.mjs";
import { IMOVEIS_DA_SEMENTE, PROPRIETARIO2, ZEUS_MORADOR } from "../../scripts/teste/elenco.mjs";
import { emailCodigoAssinatura } from "../../src/lib/notifications/montar-email.ts";
import { ASSUNTOS } from "../../src/lib/notifications/assuntos.ts";

const Z067 = "[semente] Imóvel 7 — Proprietário 2 (estadia do Zeus, Z-067)";
const ENV_OK = {
  TESTE_SUPABASE_URL: "https://sslopjrgkqbpekvniakl.supabase.co",
  PRODUCAO_SUPABASE_HOST: "esezeutgtycekfosxplk.supabase.co",
  TESTE_SUPABASE_SERVICE_ROLE_KEY: "chave-falsa",
  TESTE_SENHA: "uma-senha-de-teste-com-16+",
};

/** O corpo que a caixa simulada grava (src/lib/notifications/email.ts, sem Resend): o HTML em texto puro. */
function corpoDaCaixa(html: string): string {
  return html
    .replace(/<a\b[^>]*\bhref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_m: string, href: string, rotulo: string) => `${rotulo} (${href}) `)
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 4000);
}

test("a trava: só o banco de TESTE_SUPABASE_URL, nunca o de produção; sem a chave de serviço ou a senha, não corre", () => {
  assert.deepEqual(travaDaAssinatura(ENV_OK), []);
  assert.ok(travaDaAssinatura({ ...ENV_OK, TESTE_SUPABASE_URL: "https://esezeutgtycekfosxplk.supabase.co" }).some((e) => /produção/.test(e)));
  assert.ok(travaDaAssinatura({ ...ENV_OK, PRODUCAO_SUPABASE_HOST: "" }).length > 0, "sem o host de produção para comparar, recusa");
  assert.ok(travaDaAssinatura({ ...ENV_OK, TESTE_SUPABASE_SERVICE_ROLE_KEY: "" }).length > 0);
  assert.ok(travaDaAssinatura({ ...ENV_OK, TESTE_SENHA: "curta" }).length > 0);
});

test("o alvo é a estadia do Zeus com o proprietario2 (Imóvel 7), a única a assinar pelo site; o Imóvel 4 fica de fora", () => {
  const alvo = alvoDaAssinatura(IMOVEIS_DA_SEMENTE);
  assert.deepEqual(alvo, { titulo: Z067, proprietario: PROPRIETARIO2, inquilino: ZEUS_MORADOR });
  assert.equal(IMOVEIS_DA_SEMENTE.filter((i: { assinarPeloSite?: boolean }) => i.assinarPeloSite).length, 1);
  assert.throws(() => alvoDaAssinatura([]), /nenhuma/);
});

test("o código sai do corpo do e-mail REAL de assinatura (o mesmo montador do site), e só ele", () => {
  const m = emailCodigoAssinatura("https://teste.vivanomads.com.br", { imovel: Z067, codigo: "482913" });
  assert.equal(m.assunto.startsWith(ASSUNTO_DO_CODIGO), true, "o filtro de assunto é o do e-mail real");
  assert.equal(ASSUNTO_DO_CODIGO, ASSUNTOS.codigoAssinatura);
  assert.equal(codigoDoCorpo(corpoDaCaixa(m.html)), "482913");
  // Outros 6 dígitos no texto (um CEP, um telefone) não se confundem com o código.
  assert.equal(codigoDoCorpo(`CEP 123456 ${corpoDaCaixa(m.html)} 654321`), "482913");
  assert.equal(codigoDoCorpo("sem código nenhum"), null);
  assert.equal(codigoDoCorpo(undefined), null);
});

test("quem falta assinar: o inquilino e depois o proprietário; quem já assinou (coluna e registo) fica de fora", () => {
  const vazio = { assinado_inquilino_em: null, assinado_proprietario_em: null };
  assert.deepEqual(quemFaltaAssinar(vazio, []), ["inquilino", "proprietario"]);
  const inq = { assinado_inquilino_em: "2026-12-13T10:00:00Z", assinado_proprietario_em: null };
  assert.deepEqual(quemFaltaAssinar(inq, [{ papel: "inquilino", hash_documento: "h1" }]), ["proprietario"]);
  const ambos = { assinado_inquilino_em: "2026-12-13T10:00:00Z", assinado_proprietario_em: "2026-12-13T10:05:00Z" };
  assert.deepEqual(quemFaltaAssinar(ambos, [{ papel: "inquilino", hash_documento: "h1" }, { papel: "proprietario", hash_documento: "h2" }]), []);
});

test("o dossiê completo: as duas datas, os dois registos com o hash do resumo e as regras congeladas", () => {
  const contrato = { assinado_inquilino_em: "2026-12-13T10:00:00Z", assinado_proprietario_em: "2026-12-13T10:05:00Z", pets_regras_congeladas: { pets: [] } };
  const regs = [
    { papel: "inquilino", hash_documento: "a".repeat(64) },
    { papel: "proprietario", hash_documento: "b".repeat(64) },
  ];
  assert.deepEqual(conferirAssinada(contrato, regs), []);
  // Só as colunas (o estado que a semente deixava antes): falta a prova no dossiê.
  assert.ok(conferirAssinada(contrato, []).some((e) => /registo/.test(e)));
  assert.ok(conferirAssinada(contrato, [regs[0]]).some((e) => /proprietario/.test(e)));
  assert.ok(conferirAssinada(contrato, [regs[0], { papel: "proprietario", hash_documento: "" }]).some((e) => /hash/.test(e)));
  assert.ok(conferirAssinada({ ...contrato, assinado_proprietario_em: null }, regs).some((e) => /proprietário/.test(e)));
  assert.ok(conferirAssinada({ ...contrato, pets_regras_congeladas: null }, regs).some((e) => /congeladas/.test(e)));
});

/** O banco e o browser falsos do passo de assinatura. */
function falsos(opcoes: { contratoId?: string; jaAssinado?: boolean; semCodigo?: boolean } = {}) {
  const id = opcoes.contratoId ?? "7a7a7a7a-0000-4000-8000-000000000067";
  const estado = {
    contrato: { id, assinado_inquilino_em: null as string | null, assinado_proprietario_em: null as string | null, pets_regras_congeladas: null as unknown },
    registos: [] as { papel: string; hash_documento: string }[],
    instrucoes: false,
  };
  if (opcoes.jaAssinado) {
    estado.contrato.assinado_inquilino_em = "2026-12-13T10:00:00Z";
    estado.contrato.assinado_proprietario_em = "2026-12-13T10:05:00Z";
    estado.contrato.pets_regras_congeladas = { pets: [] };
    estado.registos.push({ papel: "inquilino", hash_documento: "h1" }, { papel: "proprietario", hash_documento: "h2" });
  }
  const assinaturas: { email: string; caminho: string; codigo: string | null }[] = [];
  const porto = {
    acharEstadia: async (titulo: string) => (titulo === Z067 ? id : null),
    garantirInstrucoes: async () => {
      const novo = !estado.instrucoes;
      estado.instrucoes = true;
      return novo;
    },
    lerEstado: async () => ({ contrato: { ...estado.contrato }, registos: [...estado.registos] }),
    lerCodigo: async (_email: string, _desde: string) => (opcoes.semCodigo ? null : "735102"),
  };
  const navegador = {
    assinar: async (email: string, caminho: string, obterCodigo: () => Promise<string>) => {
      const codigo = await obterCodigo();
      assinaturas.push({ email, caminho, codigo });
      const papel = email === ZEUS_MORADOR ? "inquilino" : "proprietario";
      if (papel === "inquilino") estado.contrato.assinado_inquilino_em = "2026-12-13T10:00:00Z";
      else estado.contrato.assinado_proprietario_em = "2026-12-13T10:05:00Z";
      estado.contrato.pets_regras_congeladas ??= { pets: [] };
      estado.registos.push({ papel, hash_documento: `hash-${papel}` });
    },
  };
  return { porto, navegador, assinaturas, estado, id };
}

test("assinarEstadia: as duas contas assinam pelo site, cada uma na sua página, e o dossiê fica completo; nenhum código no registo", async () => {
  const f = falsos();
  const linhas: string[] = [];
  const r = await assinarEstadia({ porto: f.porto, navegador: f.navegador, alvo: alvoDaAssinatura(IMOVEIS_DA_SEMENTE), log: (s: string) => linhas.push(s) });
  assert.deepEqual(
    f.assinaturas.map((a) => [a.email, a.caminho]),
    [
      [ZEUS_MORADOR, `/dashboard/locacoes/${f.id}`],
      [PROPRIETARIO2, `/dashboard/contratos/${f.id}`],
    ],
  );
  assert.equal(f.estado.instrucoes, true, "o proprietário tem as instruções de entrada (o site recusa assinar sem elas)");
  assert.equal(r.contrato, `VN-CT-${f.id.slice(0, 8).toUpperCase()}`);
  assert.ok(!linhas.join("\n").includes("735102"), "o código nunca entra no registo");
  assert.ok(linhas.some((l) => /2 registos/.test(l)));
});

test("assinarEstadia: idempotente — a estadia já assinada não abre o browser", async () => {
  const f = falsos({ jaAssinado: true });
  await assinarEstadia({ porto: f.porto, navegador: f.navegador, alvo: alvoDaAssinatura(IMOVEIS_DA_SEMENTE), log: () => undefined });
  assert.equal(f.assinaturas.length, 0);
});

test("assinarEstadia: recusa o contrato-semente VN-CT-9CC98299 (intocado) e a estadia que não existe", async () => {
  const f = falsos({ contratoId: "9cc98299-1111-4111-8111-111111111111" });
  await assert.rejects(assinarEstadia({ porto: f.porto, navegador: f.navegador, alvo: alvoDaAssinatura(IMOVEIS_DA_SEMENTE), log: () => undefined }), /9CC98299/);
  assert.equal(f.assinaturas.length, 0);
  assert.equal(f.estado.instrucoes, false, "nada escrito no contrato-semente");
  const g = falsos();
  await assert.rejects(assinarEstadia({ porto: g.porto, navegador: g.navegador, alvo: { ...alvoDaAssinatura(IMOVEIS_DA_SEMENTE), titulo: "outro" }, log: () => undefined }), /semente/);
});

test("assinarEstadia: sem o código na caixa, falha sem dizer código nenhum", async () => {
  const f = falsos({ semCodigo: true });
  await assert.rejects(assinarEstadia({ porto: f.porto, navegador: f.navegador, alvo: alvoDaAssinatura(IMOVEIS_DA_SEMENTE), log: () => undefined }), /caixa/);
});

test("o workflow da semente: o passo de assinar vem DEPOIS da semente, contra o site de testes, com o bypass e sem imprimir segredos", () => {
  const y = readFileSync(".github/workflows/semear-teste.yml", "utf8");
  const iSemente = y.indexOf("run: node scripts/teste/semear.mjs");
  const iAssinar = y.indexOf("run: node scripts/teste/assinar-estadia.mjs");
  assert.ok(iSemente > 0 && iAssinar > iSemente, "assinar depois de semear");
  const passo = y.slice(y.lastIndexOf("- name:", iAssinar));
  for (const s of ["TESTE_SUPABASE_URL", "TESTE_SUPABASE_SERVICE_ROLE_KEY", "TESTE_SENHA", "TESTE_VERCEL_BYPASS"]) assert.match(passo, new RegExp(`${s}: \\$\\{\\{ secrets\\.${s} \\}\\}`));
  assert.match(passo, /PRODUCAO_SUPABASE_HOST: \$\{\{ vars\.PRODUCAO_SUPABASE_HOST \}\}/);
  assert.ok(y.indexOf("playwright install") > iSemente && y.indexOf("playwright install") < iAssinar, "o Chromium instala-se antes de assinar");
  assert.doesNotMatch(y, /echo .*secrets\./);
});

// ——— Pista 3, mordida do #4732: travas dos sobreviventes B2 e B6 ———
test("alvo (Pista 3): duas estadias marcadas para assinar pelo site é recusa, não a primeira que vier", () => {
  const [a] = IMOVEIS_DA_SEMENTE.filter((i) => i.assinarPeloSite);
  assert.throws(() => alvoDaAssinatura([a, { ...a, titulo: `${a.titulo} (cópia)` }]), /mais de uma/);
  assert.throws(() => alvoDaAssinatura([]), /nenhuma/);
});

test("assinarEstadia (Pista 3): o código só se lê dos e-mails recentes (folga de 2 min), nunca de um código antigo da caixa", async () => {
  const f = falsos();
  const desdes: string[] = [];
  const ler = f.porto.lerCodigo;
  f.porto.lerCodigo = async (email: string, desde: string) => {
    desdes.push(desde);
    return ler(email, desde);
  };
  const antes = Date.now();
  await assinarEstadia({ porto: f.porto, navegador: f.navegador, alvo: alvoDaAssinatura(IMOVEIS_DA_SEMENTE), log: () => undefined });
  assert.equal(desdes.length, 2);
  for (const d of desdes) {
    const t = new Date(d).getTime();
    assert.ok(t >= antes - 125_000 && t <= Date.now() - 115_000, `desde ${d} fora da folga de 2 minutos`);
  }
});
