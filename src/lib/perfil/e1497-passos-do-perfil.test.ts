/*
  E1497 — a peça dos passos do perfil, por papel (item 4 das melhorias do Perfil da consulta do Airbnb; conjunto
  confirmado pelo coordenador em 15/12, mockup aprovado pelo Daniel). Decisão do coordenador: o "cartão de preparação" NÃO
  é um cartão novo — é o componente de passos do perfil (DegrausPerfil, Prompt 43) por papel, e as portas e os passos
  leem a mesma fonte. Cerca firme: mede PASSOS, nunca pontuação de confiança, probabilidade de aprovação nem
  percentagem; sem estadias nem histórico inventados — só os passos reais das portas que já existem.
  Roda: node --test --experimental-strip-types src/lib/perfil/e1497-passos-do-perfil.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { passosDoPerfil, type FatosPassos } from "./passos-do-perfil.ts";

const RAIZ = join(import.meta.dirname, "../../..");
const ler = (p: string) => fonteSemComentarios(readFileSync(join(RAIZ, p), "utf8"));

const nada: FatosPassos = {
  emailConfirmado: false,
  temTelefone: false,
  temFoto: false,
  temApresentacao: false,
  telefoneVerificado: false,
  smsLigada: false,
  identidade: "fora",
};
const tudo: FatosPassos = {
  emailConfirmado: true,
  temTelefone: true,
  temFoto: true,
  temApresentacao: true,
  telefoneVerificado: true,
  smsLigada: true,
  identidade: { feita: true },
  chavePix: true,
  dadosFiscaisOk: true,
};

test("PP-1: morador — os passos reais, na ordem, com o título que conta passos", () => {
  const r = passosDoPerfil("morador", { ...tudo, chavePix: undefined, dadosFiscaisOk: undefined });
  assert.deepEqual(r.passos.map((p) => p.id), ["email_telefone", "foto_apresentacao", "telefone_verificado", "documentos"]);
  assert.equal(r.total, 4);
  assert.equal(r.feitos, 4);
  assert.equal(r.titulo, "O seu perfil para morar — 4 de 4 passos");
  assert.equal(r.proximo, null, "tudo feito: nenhum botão");
});

test("PP-2: proprietário — os mesmos passos e mais a chave Pix e os dados fiscais, cada um no seu sítio", () => {
  const r = passosDoPerfil("proprietario", { ...nada, smsLigada: true, identidade: { feita: false, href: "/dashboard/verificacao" }, chavePix: false, dadosFiscaisOk: false });
  assert.deepEqual(r.passos.map((p) => p.id), ["email_telefone", "foto_apresentacao", "telefone_verificado", "documentos", "chave_pix", "dados_fiscais"]);
  assert.equal(r.titulo, "O seu perfil de proprietário — 0 de 6 passos");
  const href = Object.fromEntries(r.passos.map((p) => [p.id, p.acao?.href]));
  assert.equal(href.chave_pix, "/dashboard/conta/pagamentos");
  assert.equal(href.dados_fiscais, "/dashboard/conta/dados-fiscais");
  assert.equal(href.documentos, "/dashboard/verificacao");
  assert.equal(href.telefone_verificado, "/dashboard/conta/dados#celular");
  assert.equal(href.foto_apresentacao, "/dashboard/conta/perfil");
});

test("PP-3: o botão é a ação do PRIMEIRO passo em falta; passo feito não tem ação", () => {
  const r = passosDoPerfil("morador", { ...tudo, temApresentacao: false, telefoneVerificado: false });
  assert.equal(r.feitos, 2);
  assert.equal(r.titulo, "O seu perfil para morar — 2 de 4 passos");
  assert.deepEqual(r.proximo, { rotulo: "Completar a foto e a apresentação", href: "/dashboard/conta/perfil" });
  for (const p of r.passos) if (p.feito) assert.equal(p.acao, null, p.id);
});

test("PP-4: e-mail e telefone — a ação diz o que falta (o e-mail primeiro)", () => {
  assert.deepEqual(passosDoPerfil("morador", { ...tudo, emailConfirmado: false }).proximo, { rotulo: "Confirmar o e-mail", href: "/dashboard/conta/dados" });
  assert.deepEqual(passosDoPerfil("morador", { ...tudo, temTelefone: false }).proximo, { rotulo: "Informar o telefone", href: "/dashboard/conta/dados#celular" });
  assert.equal(passosDoPerfil("morador", { ...tudo, temTelefone: false }).passos[0].feito, false);
  assert.deepEqual(passosDoPerfil("morador", { ...tudo, emailConfirmado: false, temTelefone: false }).proximo, { rotulo: "Confirmar o e-mail", href: "/dashboard/conta/dados" });
});

test("PP-5: só passos que a pessoa pode dar hoje — telefone verificado sem SMS e identidade fora não entram no total", () => {
  // Sem o fornecedor de SMS (desligado até ao CNPJ), verificar o telefone não está aberto: o passo não conta.
  const semSms = passosDoPerfil("morador", { ...tudo, smsLigada: false, telefoneVerificado: false, identidade: "fora" });
  assert.deepEqual(semSms.passos.map((p) => p.id), ["email_telefone", "foto_apresentacao"]);
  assert.equal(semSms.titulo, "O seu perfil para morar — 2 de 2 passos");
  // Já verificado conta como feito mesmo com o SMS desligado (não se perde o que se fez).
  assert.ok(passosDoPerfil("morador", { ...tudo, smsLigada: false, telefoneVerificado: true }).passos.some((p) => p.id === "telefone_verificado" && p.feito));
  // Identidade em falta sem caminho aberto (em breve / não lida) não promete nada.
  assert.ok(!passosDoPerfil("morador", { ...tudo, identidade: "fora" }).passos.some((p) => p.id === "documentos"));
});

test("PP-6: cerca — passos, nunca percentagem, pontuação, confiança, probabilidade de aprovação nem estadias", () => {
  const textos = (["morador", "proprietario"] as const).flatMap((papel) =>
    [nada, tudo, { ...tudo, temFoto: false }].flatMap((f) => {
      const r = passosDoPerfil(papel, { ...f, identidade: f.identidade, smsLigada: true });
      return [r.titulo, ...(r.proximo ? [r.proximo.rotulo] : []), ...r.passos.flatMap((p) => [p.titulo, p.estado, p.acao?.rotulo ?? ""])];
    }),
  );
  for (const t of textos) assert.doesNotMatch(t, /%|pontua|confian|confiabil|probabil|aprova|estadia|histórico|nota\b/i, t);
  const fonte = ler("src/lib/perfil/passos-do-perfil.ts") + ler("src/components/account/degraus-perfil.tsx");
  assert.doesNotMatch(fonte, /%|\bpct\b|progressbar|<progress|confian|confiabil|probabil|pontua/i);
});

test("PP-7: as portas e os passos leem a mesma fonte (a ação do servidor)", () => {
  const acao = ler("src/lib/data/passos-do-perfil-actions.ts");
  // E-mail, telefone confirmado e verificado: a leitura única do contacto do pedido de moradia, com a regra única.
  assert.match(acao, /situacaoDoInquilino\(/);
  assert.match(acao, /telefoneConfirmado\(/);
  assert.match(acao, /lerChaveSms\(/);
  // Identidade: a fonte única.
  assert.match(acao, /estadoIdentidade\(/);
  // Papel: o mesmo da tela Papéis.
  assert.match(acao, /papeisDaConta\(/);
  // Proprietário: a chave Pix e os dados fiscais pelas leituras das suas telas.
  assert.match(acao, /minhaChavePix\(/);
  assert.match(acao, /dadosFiscaisDaConta\(/);
  assert.match(acao, /linhasDosDadosFiscais\(/);
});

test("PP-8: a peça é o componente de passos já decidido (não um cartão novo), por papel, com o botão do passo em falta", () => {
  const c = ler("src/components/account/degraus-perfil.tsx");
  assert.match(c, /meusPassosDoPerfil\(/);
  assert.doesNotMatch(c, /meusDegraus\(/);
  assert.match(c, /data-testid="degraus-perfil"/);
  assert.match(c, /data-testid="degrau-estado"/);
  assert.match(c, /data-testid=\{`passos-\$\{r\.papel\}-proximo`\}/);
  // Falha de leitura: aviso com "Tentar de novo" (achado 61), nunca os passos como "falta".
  assert.match(c, /data-testid="degraus-perfil-tentar"/);
  assert.match(c, /PERFIL_ATUALIZADO/);
});
