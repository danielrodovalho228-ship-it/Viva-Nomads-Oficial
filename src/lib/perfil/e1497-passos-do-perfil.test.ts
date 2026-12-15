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
  assert.equal(r.titulo, "Seu perfil para morar: 4 de 4 passos");
  assert.equal(r.proximo, null, "tudo feito: nenhum botão");
});

test("PP-2: proprietário — os mesmos passos e mais a chave Pix e os dados fiscais, cada um no seu sítio", () => {
  const r = passosDoPerfil("proprietario", { ...nada, smsLigada: true, identidade: { feita: false, href: "/dashboard/verificacao" }, chavePix: false, dadosFiscaisOk: false });
  assert.deepEqual(r.passos.map((p) => p.id), ["email_telefone", "foto_apresentacao", "telefone_verificado", "documentos", "chave_pix", "dados_fiscais"]);
  assert.equal(r.titulo, "Seu perfil de proprietário: 0 de 6 passos");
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
  assert.equal(r.titulo, "Seu perfil para morar: 2 de 4 passos");
  assert.deepEqual(r.proximo, { rotulo: "Completar foto e apresentação", href: "/dashboard/conta/perfil" });
  for (const p of r.passos) if (p.feito) assert.equal(p.acao, null, p.id);
});

test("PP-4: e-mail e telefone — a ação diz o que falta (o e-mail primeiro)", () => {
  assert.deepEqual(passosDoPerfil("morador", { ...tudo, emailConfirmado: false }).proximo, { rotulo: "Confirmar e-mail", href: "/dashboard/conta/dados" });
  assert.deepEqual(passosDoPerfil("morador", { ...tudo, temTelefone: false }).proximo, { rotulo: "Informar telefone", href: "/dashboard/conta/dados#celular" });
  assert.equal(passosDoPerfil("morador", { ...tudo, temTelefone: false }).passos[0].feito, false);
  assert.deepEqual(passosDoPerfil("morador", { ...tudo, emailConfirmado: false, temTelefone: false }).proximo, { rotulo: "Confirmar e-mail", href: "/dashboard/conta/dados" });
});

test("PP-5: só passos que a pessoa pode dar hoje — telefone verificado sem SMS e identidade fora não entram no total", () => {
  // Sem o fornecedor de SMS (desligado até ao CNPJ), verificar o telefone não está aberto: o passo não conta.
  const semSms = passosDoPerfil("morador", { ...tudo, smsLigada: false, telefoneVerificado: false, identidade: "fora" });
  assert.deepEqual(semSms.passos.map((p) => p.id), ["email_telefone", "foto_apresentacao"]);
  assert.equal(semSms.titulo, "Seu perfil para morar: 2 de 2 passos");
  // Já verificado conta como feito mesmo com o SMS desligado (não se perde o que se fez).
  assert.ok(passosDoPerfil("morador", { ...tudo, smsLigada: false, telefoneVerificado: true }).passos.some((p) => p.id === "telefone_verificado" && p.feito));
  // Identidade em falta sem caminho aberto (em breve / não lida) não promete nada.
  assert.ok(!passosDoPerfil("morador", { ...tudo, identidade: "fora" }).passos.some((p) => p.id === "documentos"));
});

test("PP-6: cerca — passos, nunca percentagem, pontuação, confiança, probabilidade de aprovação nem estadias", () => {
  const textos = (["morador", "proprietario", "avaliador"] as const).flatMap((papel) =>
    [nada, tudo, { ...tudo, temFoto: false }].flatMap((f) => {
      const r = passosDoPerfil(papel, { ...f, identidade: f.identidade, smsLigada: true });
      return [r.titulo, ...(r.proximo ? [r.proximo.rotulo] : []), ...r.passos.flatMap((p) => [p.titulo, p.estado, p.acao?.rotulo ?? ""])];
    }),
  );
  for (const t of textos) assert.doesNotMatch(t, /Confirmámos|à espera|O seu perfil/, t);
  for (const t of textos) assert.doesNotMatch(t, /%|pontua|confian|confiabil|probabil|aprova|estadia|histórico|nota\b/i, t);
  const fonte = ler("src/lib/perfil/passos-do-perfil.ts") + ler("src/components/account/degraus-perfil.tsx");
  assert.doesNotMatch(fonte, /Confirmámos|à espera|O seu perfil/, "formas proibidas pelo verificador de português");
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

test("PP-9: textos fechados do coordenador (15/12) — estados por passo, botão sem artigo, avaliador com os passos comuns", () => {
  const r = passosDoPerfil("proprietario", { ...nada, smsLigada: true, identidade: { feita: false, href: "/dashboard/verificacao" }, chavePix: false, dadosFiscaisOk: false });
  const estado = Object.fromEntries(r.passos.map((p) => [p.id, p.estado]));
  assert.deepEqual(estado, {
    email_telefone: "Falta completar",
    foto_apresentacao: "Falta completar",
    telefone_verificado: "Falta fazer",
    documentos: "Falta enviar",
    chave_pix: "Falta completar",
    dados_fiscais: "Falta completar",
  });
  const rotulo = Object.fromEntries(r.passos.map((p) => [p.id, p.acao?.rotulo]));
  assert.equal(rotulo.telefone_verificado, "Verificar telefone");
  assert.equal(rotulo.documentos, "Enviar documentos");
  assert.equal(rotulo.chave_pix, "Cadastrar chave Pix");
  assert.equal(rotulo.dados_fiscais, "Completar dados fiscais");
  for (const p of passosDoPerfil("proprietario", { ...tudo }).passos) assert.equal(p.estado, "Feito", p.id);
  const av = passosDoPerfil("avaliador", { ...tudo, chavePix: undefined, dadosFiscaisOk: undefined, temFoto: false });
  assert.equal(av.titulo, "Seu perfil de avaliador: 3 de 4 passos");
  assert.deepEqual(av.passos.map((p) => p.id), ["email_telefone", "foto_apresentacao", "telefone_verificado", "documentos"]);
  // Constantes únicas: o componente não escreve título, estado nem rótulo próprios.
  const c = ler("src/components/account/degraus-perfil.tsx");
  assert.doesNotMatch(c, /Seu perfil|Falta (enviar|fazer|completar)|"Feito"/);
});

test("PP-10: o avaliador lê a mesma fonte do papel (parceria aprovada pelo papeisDaConta)", () => {
  const acao = ler("src/lib/data/passos-do-perfil-actions.ts");
  assert.match(acao, /ativo\("parceiro"\)\) r\.push\(passosDoPerfil\("avaliador", base\)\)/);
});

test("PP-11 (Pista 4, PP-A): uma leitura falhada da identidade LANÇA — nunca encolhe o total em silêncio", () => {
  const acao = ler("src/lib/data/passos-do-perfil-actions.ts");
  // A falha de estadoIdentidade sobe até à peça, que mostra o aviso com "Tentar de novo" (achado 61).
  assert.doesNotMatch(acao, /estadoIdentidade\([^)]*\)\s*\.catch\(/, "sem engolir a falha da identidade");
  assert.match(acao, /if \(!admin\) throw new Error\(/, "sem o cliente de serviço não há leitura: lança");
  // "fora" só para quem não tem caminho aberto (em breve / indisponível), nunca para uma leitura falhada.
  assert.match(acao, /: "fora";/);
  const c = ler("src/components/account/degraus-perfil.tsx");
  assert.match(c, /\.catch\(\(\) => vivo && setFalhou\(true\)\)/, "a falha vira o aviso, não uma lista menor");
});

test("PP-12 (Pista 4, PP-B): os ícones de estado do conjunto (E1496) e o título ao lado do ícone", () => {
  const c = ler("src/components/account/degraus-perfil.tsx");
  assert.match(c, /import \{[^}]*\bCheckCircle2\b[^}]*\} from "lucide-react";/);
  assert.doesNotMatch(c, /<Check\b/, "sem o certo nu");
  assert.match(c, /\{d\.feito \? <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-forest" aria-hidden \/> : <Circle className="mt-1 h-4 w-4 shrink-0 text-muted" aria-hidden \/>\}/);
  // O título é o primeiro elemento do bloco ao lado do ícone (a medida do t2505: svg → irmão → primeiro filho).
  assert.match(c, /<span className="min-w-0">\s*<span className="block text-sm font-semibold text-ink">\{d\.titulo\}<\/span>\s*<\/span>/);
});
