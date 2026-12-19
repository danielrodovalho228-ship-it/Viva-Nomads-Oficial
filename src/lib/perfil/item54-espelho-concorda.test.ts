/*
  Item 54 da lista master (ronda de prova das 03h do Gerente, 19/12, conta do Paulo):
   (a) o topo do espelho dizia «Na Viva desde 2026» e o cartão inferior e a página pública «Na Viva desde outubro de 2026»;
   (b) o topo não mostrava imóveis nem resposta, o cartão inferior a resposta sem os imóveis, a página pública os três;
   (c) «Selos do perfil» dizia «Identidade — Confirmada» sem selo de identidade no espelho nem na página pública;
   (d) o cartão inferior apontava para /proprietarios/<…> (plural, 404);
   (tel) «Verificar telefone» caía no topo de Dados quando a leitura do estado do telefone falhava (sem #celular).
  A cura: o espelho concorda consigo próprio e com o público (fatosDoEspelho, da fonte única fatosDoDono), e as ligações
  caem na página certa.
  Roda: node --test --experimental-strip-types src/lib/perfil/item54-espelho-concorda.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CHAVES_DO_ESPELHO, fatosDoDono, fatosDoEspelho } from "./fatos-do-dono.ts";
import { identidadeNosSelos, paraQueServe } from "../verificacoes/minhas-verificacoes.ts";
import { porQuePedimos } from "../conta/documentos-e-verificacao.ts";

const ler = (p: string) => readFileSync(p, "utf8");

const DONO = { desde: "2026-10-03T12:00:00Z", imoveisAtivos: 0, resposta: { taxa: 88, tempo: "em cerca de 10 horas" }, ehDono: true };

test("(a)+(b) o dono: desde, imóveis e resposta, os mesmos textos (e a mesma ordem) da página pública", () => {
  assert.deepEqual(CHAVES_DO_ESPELHO, ["desde", "imoveis", "resposta"]);
  const espelho = fatosDoEspelho(DONO);
  assert.deepEqual(espelho, [
    { chave: "desde", texto: "Na Viva desde outubro de 2026" },
    { chave: "imoveis", texto: "0 imóveis na Viva" },
    { chave: "resposta", texto: "Responde 88% das conversas, em cerca de 10 horas" },
  ]);
  // A página pública desenha fatosDoDono: os mesmos fatos, texto a texto.
  const publico = fatosDoDono({ cidade: "Uberlândia", desde: DONO.desde, imoveis: DONO.imoveisAtivos, numeros: null, resposta: DONO.resposta, idiomas: ["Português"] });
  for (const f of espelho) assert.deepEqual(publico.find((x) => x.chave === f.chave), f, f.chave);
});

test("(b) sem conversas suficientes, «Novo na Viva» como na página pública; contagem que falhou não inventa zero", () => {
  assert.deepEqual(fatosDoEspelho({ ...DONO, resposta: null }).find((f) => f.chave === "resposta"), { chave: "resposta", texto: "Novo na Viva" });
  assert.equal(fatosDoEspelho({ ...DONO, imoveisAtivos: null }).some((f) => f.chave === "imoveis"), false);
  assert.deepEqual(fatosDoEspelho({ ...DONO, imoveisAtivos: 1 }).find((f) => f.chave === "imoveis"), { chave: "imoveis", texto: "1 imóvel na Viva" });
});

test("(b) o morador: só o desde (imóveis e resposta são do dono)", () => {
  assert.deepEqual(fatosDoEspelho({ desde: "2026-10-03T12:00:00Z", imoveisAtivos: null, resposta: null, ehDono: false }), [{ chave: "desde", texto: "Na Viva desde outubro de 2026" }]);
  assert.deepEqual(fatosDoEspelho({ desde: null, imoveisAtivos: null, resposta: null, ehDono: false }), []);
});

test("(a)+(b) as duas partes do espelho leem fatosDoEspelho com o data-fato da página pública; nada de getFullYear", () => {
  const topo = ler("src/components/account/seu-perfil-publico.tsx");
  assert.doesNotMatch(topo, /getFullYear/);
  assert.match(topo, /<FatosDoEspelho publico=\{p\} \/>/);
  const fatos = ler("src/components/account/fatos-do-espelho.tsx");
  assert.match(fatos, /fatosDoEspelho\(/);
  assert.match(fatos, /data-fato=\{f\.chave\}/);
  // DP-1: o topo segue o modo; imóveis e resposta só no modo proprietário de quem anuncia.
  assert.match(fatos, /const modo = useModoDoPerfil\(\);/);
  assert.match(fatos, /ehDono: publico\.ehDono && modo === "proprietario"/);
  // Uma contagem de imóveis só no cartão: a lista do modo deixa a dela ao cabeçalho.
  assert.match(ler("src/components/account/reputacao-do-modo.tsx"), /const numeros = r\.numeros\.filter\(\(n\) => n\.id !== "imoveis"\);/);
  const inferior = ler("src/components/account/espelho-papel.tsx");
  assert.match(inferior, /fatosDoEspelho\(/);
  assert.match(inferior, /data-fato=/);
  assert.doesNotMatch(inferior, /desdeLabel\(/);
});

test("(c) a tela Selos esconde a identidade atrás da chave §34; as frases não prometem o selo da identidade", () => {
  const linha = { titulo: "Identidade", detalhe: "confirmada com documento e selfie", estado: "Confirmada", tom: "ok" as const, href: null };
  assert.equal(identidadeNosSelos(linha, false), null);
  assert.deepEqual(identidadeNosSelos(linha, true), linha);
  const dados = ler("src/lib/data/minhas-verificacoes.ts");
  assert.match(dados, /identidade: identidadeNosSelos\(linhaDaIdentidadeVerif\(ident\), IDENTIDADE_FORNECEDOR_CONTRATADO\)/);
  assert.match(dados, /validade: IDENTIDADE_FORNECEDOR_CONTRATADO \? validadeDaIdentidade\(ident\) : null/);
  const pagina = ler("src/app/(dashboard)/dashboard/verificacoes/page.tsx");
  assert.match(pagina, /\{v\.identidade && <Linha linha=\{v\.identidade\} testid="verificacoes-identidade" \/>\}/);
  for (const t of [paraQueServe(true), paraQueServe(false), porQuePedimos(true), porQuePedimos(false)]) {
    assert.doesNotMatch(t, /identidade confirmada aparece/i, t);
  }
});

test("(d) o cartão inferior abre a página pública pela mesma href do topo; o plural antigo cai no singular", () => {
  const inferior = ler("src/components/account/espelho-papel.tsx");
  assert.match(inferior, /href=\{publico\.href\}/);
  assert.match(inferior, /data-testid="espelho-abrir-pagina"/);
  assert.doesNotMatch(inferior, /\/proprietarios\//);
  const cfg = ler("next.config.ts");
  assert.match(cfg, /\{ source: "\/proprietarios\/:id", destination: "\/proprietario\/:id", permanent: true \}/);
});

test("(tel) o painel #celular desenha-se sempre: lendo e com a leitura falhada, a âncora existe", () => {
  const t = ler("src/components/account/telefone-verificacao.tsx");
  assert.doesNotMatch(t, /if \(estado === undefined \|\| estado === null\) return null;/);
  assert.match(t, /data-testid="telefone-lendo"/);
  // VO-1 (mordida da Pista 4, 19/12): pt-BR com o gerúndio, como os outros 339 «Carregando/Lendo/Enviando» do site.
  assert.match(t, /Lendo o estado do celular…/);
  assert.doesNotMatch(t, /\bA ler\b/);
  // Nota da Pista 4: os dois ramos sem estado devolvem a moldura com a âncora (antes só se proibia a linha antiga exata).
  assert.match(t, /if \(estado === undefined\) \{\s*return \(\s*<MolduraCelular>/);
  assert.match(t, /if \(estado === null\) \{\s*return \(\s*<MolduraCelular>/);
  assert.match(t, /data-testid="telefone-sem-leitura"/);
  assert.match(t, /Não foi possível ler o estado do celular agora\. Recarregue a página\./);
  // O id da âncora fica num só Panel, desenhado em todos os estados.
  assert.equal((t.match(/id="celular"/g) ?? []).length, 1);
});
