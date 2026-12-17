/*
  E1460 fatia 3 — cadeado 2: o proprietário CNPJ recebe RECIBO, nunca uma pendência de nota de serviço sobre aluguel.
  Aluguel não é serviço e não tem nota fiscal, nem para CPF nem para CNPJ. O proprietário CNPJ pode anexar um documento
  do contador dele, se quiser: é opcional e não cria pendência.
   N1 o documento da locação é sempre o recibo da plataforma, para PF e PJ (com ou sem a declaração da nota);
   N2 o PJ não tem pendência de nota: sem resposta à pergunta, o documento conclui; a Conta não mostra pendência;
   N3 o recibo sai para o proprietário PJ, declare ele "Sim", "Não" ou nada (emissão REAL no arnês e1460-f3);
   N4 o anexo do contador (regra pura): só o proprietário PJ do recibo; PDF, JPG ou PNG até 10 MB;
   N5 anexar (servidor real): quem não é parte, o morador, o dono PF e o recibo anulado são recusados; o dono PJ grava
      no armazenamento privado; nenhuma pendência nasce de não anexar;
   N6 abrir o anexo: só as partes, por ligação assinada curta; sem anexo, nada;
   N7 a tela de Recibos e notas e a rota.
  Roda: node --test src/lib/fiscal/e1460-f3-cnpj-recibo.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

register("./e1460-f3-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const { documentoDaLocacao, emiteNotaLocacaoParaGravar } = await import("./nota-locacao.ts");
const { emitirDoPagamento } = (await import("./emitir.ts")) as unknown as { emitirDoPagamento: (id: string) => Promise<{ ok: boolean; motivo?: string }> };
// Novos nesta fatia: sem eles (o código de antes), N4–N6 falham.
const puro = (await import("./anexo-contador.ts").catch(() => null)) as typeof import("./anexo-contador.ts") | null;
const serv = (await import("./anexo-contador-servidor.ts").catch(() => null)) as typeof import("./anexo-contador-servidor.ts") | null;
const sem = () => assert.fail("o anexo do contador não existe");
const validarAnexoContador = puro?.validarAnexoContador ?? sem;
const anexarDocumentoDoContador = serv?.anexarDocumentoDoContador ?? sem;
const linkDoAnexoContador = serv?.linkDoAnexoContador ?? sem;

type Linha = Record<string, unknown>;
const g = globalThis as unknown as { __e1460f3Admin?: unknown; __e1460f3Conteudos?: unknown[] };
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const ESTRANHO = "f0f0f0f0-0000-4000-8000-000000000003";
const C = "c0c0c0c0-0000-4000-8000-0000000000c1";
const PG = "e0e0e0e0-0000-4000-8000-000000000001";
const DOC = "b0b0b0b0-0000-4000-8000-000000000001";
const CPF_OK = "52998224725";
const CNPJ_OK = "11222333000181";

let db: ReturnType<typeof criarBanco>;
let objetos: Map<string, { bytes: Uint8Array; tipo: string }>;
let assinadas: { caminho: string; segundos: number }[];
let uploadFalha = false;

/** O cliente de serviço com um armazenamento que lista e assina (o do banco falso não o faz). */
function adminComArmazenamento() {
  return {
    ...db.admin,
    storage: {
      from: (bucket: string) => ({
        upload: async (caminho: string, bytes: Uint8Array, o: { contentType: string }) => uploadFalha ? { data: null, error: { message: "falha forçada" } } : (objetos.set(`${bucket}/${caminho}`, { bytes, tipo: o.contentType }), { data: { path: caminho }, error: null }),
        list: async (pasta: string, o: { search?: string } = {}) => ({
          data: [...objetos.keys()].filter((k) => k.startsWith(`${bucket}/${pasta}/`)).map((k) => ({ name: k.slice(`${bucket}/${pasta}/`.length) })).filter((x) => !o.search || x.name.includes(o.search)),
          error: null,
        }),
        createSignedUrl: async (caminho: string, segundos: number) => {
          if (!objetos.has(`${bucket}/${caminho}`)) return { data: null, error: { message: "não existe" } };
          assinadas.push({ caminho, segundos });
          return { data: { signedUrl: `https://armazenamento.invalid/${caminho}?t=${segundos}` }, error: null };
        },
      }),
    },
  };
}

/** A leitura pela sessão da pessoa: o RLS dos documentos (só as partes) e do próprio perfil. */
function sessaoDe(userId: string, o: { admin?: boolean; perfilFalha?: boolean } = {}) {
  const ver = criarBanco({
    // O RLS também deixa o admin ler todos os documentos.
    documentos_fiscais: (db.banco.documentos_fiscais ?? []).filter((d) => o.admin || d.owner_id === userId || d.tenant_id === userId),
    profiles: (db.banco.profiles ?? []).filter((p) => p.id === userId),
  });
  if (o.perfilFalha) ver.falhas.add("profiles:select");
  return ver.admin;
}
const ADMIN = "adadadad-0000-4000-8000-0000000000ad";

function semear(dono: Linha = {}, doc: Linha = {}) {
  const imovel = { owner_id: DONO, title: "Apto Centro", address: "Centro", exact_address: "Rua A, 1", city: "Recife", state: "PE" };
  db = criarBanco({
    contratos: [{ id: C, tenant_id: MORADOR, property_id: "im1", properties: imovel }],
    profiles: [
      { id: DONO, full_name: "Dono Ltda", person_type: "pj", cnpj: CNPJ_OK, company_name: "Dono Ltda", cpf_representante: CPF_OK, cpf: null, emite_nota_locacao: null, email: "dono@teste.invalid", ...dono },
      { id: MORADOR, full_name: "Morador Teste", person_type: "pf", cpf: CPF_OK, cnpj: null, email: "morador@teste.invalid" },
      { id: ESTRANHO, full_name: "Outra Pessoa", person_type: "pj", cnpj: CNPJ_OK, cpf: null, email: "x@teste.invalid" },
    ],
    pagamentos_bloco: [{
      id: PG, contrato_id: C, bloco_id: null, tipo: "aluguel", parte: 1, valor: 2000, forma: "pix", data_pagamento: "2026-12-01", confirmado_pelo_inquilino: true, anulado_em: null, encargos: [],
      contrato_blocos: { numero_bloco: 1, meses: 1, inicio: "2026-12-01", fim: "2026-12-31" }, contratos: { aluguel_mensal: 2000, prazo_total_dias: 30 },
    }],
    documentos_fiscais: [{ id: DOC, tipo: "recibo_aluguel", numero: "REC-2026-000009", owner_id: DONO, tenant_id: MORADOR, contrato_id: C, pagamento_id: PG, anulado_em: null, pdf_path: "2026/recibo_aluguel/REC-2026-000009.pdf", ...doc }],
    documentos_falhas: [],
  });
  objetos = new Map();
  assinadas = [];
  g.__e1460f3Admin = adminComArmazenamento();
  g.__e1460f3Conteudos = [];
}
beforeEach(() => semear());
// #4622: o arquivo de teste começa pelos bytes do seu tipo (o anexo confere os primeiros bytes).
const INICIO: Record<string, number[]> = { "application/pdf": [0x25, 0x50, 0x44, 0x46], "image/jpeg": [0xff, 0xd8, 0xff], "image/png": [0x89, 0x50, 0x4e, 0x47] };
const bytesDe = (tipo: string, tamanho: number) => {
  const b = new Uint8Array(tamanho);
  b.set((INICIO[tipo] ?? []).slice(0, tamanho));
  return b;
};
const arquivo = (tipo = "application/pdf", tamanho = 1000) => ({ tipo, tamanho, bytes: bytesDe(tipo, tamanho) });

test("N1 o documento da locação é sempre o recibo, para PF e PJ, com ou sem a declaração", () => {
  for (const tipoPessoa of ["pf", "pj"]) for (const emiteNota of [true, false, null]) assert.equal(documentoDaLocacao({ tipoPessoa, emiteNota }), "recibo", `${tipoPessoa}/${emiteNota}`);
});

test("N2 o PJ não tem pendência de nota: sem resposta o documento conclui; a Conta não mostra pendência", () => {
  assert.deepEqual(emiteNotaLocacaoParaGravar("pj", null), { ok: true, valor: null });
  assert.deepEqual(emiteNotaLocacaoParaGravar("pj", undefined), { ok: true, valor: null });
  assert.deepEqual(emiteNotaLocacaoParaGravar("pj", true), { ok: true, valor: true });
  const fonte = readFileSync("src/lib/fiscal/nota-locacao.ts", "utf8");
  assert.doesNotMatch(fonte, /PENDENCIA_NOTA_LOCACAO|faltaRespostaNotaLocacao/);
  assert.doesNotMatch(readFileSync("src/lib/data/perfil-actions.ts", "utf8"), /faltaNotaLocacao|faltaRespostaNotaLocacao/);
  const tela = readFileSync("src/components/account/conta-secoes.tsx", "utf8");
  assert.doesNotMatch(tela, /PENDENCIA_NOTA_LOCACAO|nota-locacao-pendencia|pendente=\{doc\.faltaNotaLocacao\}/);
});

test("N3 o recibo sai para o proprietário PJ, declare ele Sim, Não ou nada", async () => {
  for (const emite of [true, false, null]) {
    semear({ emite_nota_locacao: emite }, { id: "x", pagamento_id: "outro" });
    const r = await emitirDoPagamento(PG);
    assert.equal(r.ok, true, `${emite}: ${r.motivo}`);
    assert.equal((db.banco.documentos_fiscais ?? []).filter((d) => d.pagamento_id === PG && d.tipo === "recibo_aluguel").length, 1, String(emite));
    assert.equal((db.banco.documentos_falhas ?? []).length, 0, "nenhuma pendência");
  }
});

test("N4 a regra pura do anexo: PDF, JPG ou PNG até 10 MB", () => {
  // ASSERÇÃO ALTERADA (#4622): cada caso leva agora os bytes do seu tipo (arquivo()); antes ia só tipo e tamanho.
  assert.equal(validarAnexoContador(arquivo("application/pdf", 1000)).ok, true);
  assert.equal(validarAnexoContador(arquivo("image/jpeg", 1000)).ok, true);
  assert.equal(validarAnexoContador(arquivo("image/png", 10 * 1024 * 1024)).ok, true);
  assert.equal(validarAnexoContador(arquivo("image/png", 10 * 1024 * 1024 + 1)).ok, false);
  assert.equal(validarAnexoContador(arquivo("application/zip", 1000)).ok, false);
  assert.equal(validarAnexoContador(arquivo("text/html", 1000)).ok, false);
  assert.equal(validarAnexoContador(arquivo("application/pdf", 0)).ok, false);
});

test("N5 anexar: só o proprietário PJ do recibo; grava no privado; não anexar não cria pendência", async () => {
  const anexar = (quem: string, a = arquivo()) => anexarDocumentoDoContador({ sessao: sessaoDe(quem) as never, admin: g.__e1460f3Admin as never, userId: quem }, DOC, a);
  assert.equal((await anexar(ESTRANHO)).ok, false, "quem não é parte");
  assert.equal((await anexar(MORADOR)).ok, false, "o morador");
  (db.banco.profiles ?? []).find((p) => p.id === MORADOR)!.person_type = "pj";
  assert.equal((await anexar(MORADOR)).ok, false, "o morador, mesmo PJ, não é o proprietário");
  assert.equal((await anexarDocumentoDoContador({ sessao: sessaoDe(ADMIN, { admin: true }) as never, admin: g.__e1460f3Admin as never, userId: ADMIN }, DOC, arquivo())).ok, false, "o admin");
  assert.equal(objetos.size, 0);
  assert.equal((await anexar(DONO, arquivo("application/zip"))).ok, false, "tipo recusado");
  const r = await anexar(DONO);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual([...objetos.keys()], [`documentos/contador/${DOC}`]);
  assert.equal(objetos.get(`documentos/contador/${DOC}`)!.tipo, "application/pdf");
  semear({ person_type: "pf", cpf: CPF_OK, cnpj: null });
  assert.equal((await anexar(DONO)).ok, false, "o dono PF não tem anexo do contador");
  semear({ person_type: null });
  assert.equal((await anexar(DONO)).ok, false, "conta sem tipo: não é PJ");
  semear();
  const semPerfil = await anexarDocumentoDoContador({ sessao: sessaoDe(DONO, { perfilFalha: true }) as never, admin: g.__e1460f3Admin as never, userId: DONO }, DOC, arquivo());
  assert.equal(semPerfil.ok, false, "o perfil não se lê: não grava");
  assert.match(String((semPerfil as { erro?: string }).erro), /Tente de novo/, "e diz para tentar de novo, não que a conta não é PJ");
  assert.equal(objetos.size, 0);
  uploadFalha = true;
  assert.equal((await anexar(DONO)).ok, false, "o armazenamento falha: diz que falhou");
  uploadFalha = false;
  semear({}, { anulado_em: "2026-12-02T00:00:00.000Z" });
  assert.equal((await anexar(DONO)).ok, false, "recibo anulado");
  semear({}, { tipo: "comprovante_caucao" });
  assert.equal((await anexar(DONO)).ok, false, "só no recibo de aluguel");
  assert.equal((db.banco.documentos_falhas ?? []).length, 0);
});

test("N6 abrir o anexo: só as partes, por ligação assinada curta; sem anexo, nada", async () => {
  const link = (quem: string) => linkDoAnexoContador({ sessao: sessaoDe(quem) as never, admin: g.__e1460f3Admin as never, userId: quem }, DOC);
  assert.equal(await link(DONO), null, "sem anexo");
  await anexarDocumentoDoContador({ sessao: sessaoDe(DONO) as never, admin: g.__e1460f3Admin as never, userId: DONO }, DOC, arquivo());
  assert.match(String(await link(DONO)), /contador\//);
  assert.match(String(await link(MORADOR)), /contador\//);
  assert.equal(await link(ESTRANHO), null, "quem não é parte não abre");
  assert.equal(await linkDoAnexoContador({ sessao: sessaoDe(ADMIN, { admin: true }) as never, admin: g.__e1460f3Admin as never, userId: ADMIN }, DOC), null, "o admin não abre o conteúdo");
  assert.ok(assinadas.every((a) => a.segundos <= 120), "ligação curta");
});

test("N7 a tela de Recibos e notas tem o anexo opcional (só PJ) e a rota abre só para as partes", () => {
  const tela = readFileSync("src/app/(dashboard)/dashboard/recibos/page.tsx", "utf8");
  assert.match(tela, /data-testid="recibo-anexo-contador"/);
  assert.match(tela, /souPj &&/);
  assert.match(tela, /opcional/i);
  const rota = readFileSync("src/app/api/documentos/[id]/contador/route.ts", "utf8");
  assert.match(rota, /linkDoAnexoContador\(/);
  assert.match(rota, /NextResponse\.redirect\(url, 302\)/);
});
