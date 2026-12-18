import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { EstadoIdentidade } from "../identidade/estado.ts";

/*
  §34, PR de textos (ordem do Daniel, migrada da Code 4 em 17/12):
   • "Minhas verificações" passa a "Selos do perfil", com a frase de topo "Os selos que aparecem no seu perfil para quem
     vai alugar com você, e como conseguir cada um.";
   • em Conta, "Documentos e verificação" passa a "Documentos", com a frase de topo "Envie e acompanhe os seus documentos e
     os do imóvel. O que a Viva confere vira selo no seu perfil.";
   • a linha da identidade da tela Documentos fica escondida atrás de uma chave até haver fornecedor contratado, sem
     apagar nada (a linha continua a ser calculada; com a chave ligada volta a aparecer).
  Os nomes moram nas fontes únicas: secoes.ts (as secções da Conta) e menu-por-papel.ts (os nomes do menu).
  Roda: node --test --experimental-strip-types src/lib/conta/s34-textos.test.ts
*/
const ler = (p: string) => readFileSync(p, "utf8");
const ident = (o: Partial<EstadoIdentidade>): EstadoIdentidade => ({ estado: "em_breve", texto: "", validoAte: null, vencidaEm: null, acao: null, ...o });

test("S34-1: o nome 'Selos do perfil' mora em menu-por-papel.ts e a tela e o menu leem dali", async () => {
  const { NOME_SELOS_DO_PERFIL } = await import("../../config/menu-por-papel.ts");
  const { TITULO_MINHAS_VERIFICACOES, SUBTITULO_MINHAS_VERIFICACOES } = await import("../verificacoes/minhas-verificacoes.ts");
  assert.equal(NOME_SELOS_DO_PERFIL, "Selos do perfil");
  assert.equal(TITULO_MINHAS_VERIFICACOES, "Selos do perfil");
  assert.equal(SUBTITULO_MINHAS_VERIFICACOES, "Os selos que aparecem no seu perfil para quem vai alugar com você, e como conseguir cada um.");
  assert.match(ler("src/lib/verificacoes/minhas-verificacoes.ts"), /export const TITULO_MINHAS_VERIFICACOES = NOME_SELOS_DO_PERFIL;/);
  // O menu não escreve o nome à mão: lê o título da tela.
  const menu = ler("src/lib/menu-unico/menu-unico.ts");
  assert.match(menu, /\{ id: "verificacoes", rotulo: TITULO_MINHAS_VERIFICACOES, href: D\.verificacoes \}/);
  assert.doesNotMatch(menu, /rotulo: "Minhas verificações"/);
});

test("S34-2: o item do menu da Minha moradia diz 'Selos do perfil'", async () => {
  const { menuUnico } = await import("../menu-unico/menu-unico.ts");
  const { itens } = menuUnico({ morador: true, proprietario: false, avaliador: false, equipe: false, estadiaAtiva: false, imoveisAtivos: 0, indicacoes: false });
  const moradia = itens.find((i: { id: string }) => i.id === "moradia") as { filhos: { id: string; rotulo: string }[] } | undefined;
  assert.ok(moradia, "o grupo Minha moradia existe");
  assert.equal(moradia.filhos.find((f) => f.id === "verificacoes")?.rotulo, "Selos do perfil");
});

test("S34-3: a tela Selos do perfil mostra a frase de topo", () => {
  const p = ler("src/app/(dashboard)/dashboard/verificacoes/page.tsx");
  assert.match(p, /<TelaDoFim titulo=\{TITULO_MINHAS_VERIFICACOES\} subtitulo=\{SUBTITULO_MINHAS_VERIFICACOES\} testId="tela-verificacoes">/);
  const casca = ler("src/components/menu-unico/tela-do-fim.tsx");
  assert.match(casca, /\{subtitulo && <p className=\{cn\("mt-1", COR_DO_FIM\.apoio, LETRA_DO_FIM\.texto\)\} data-testid="tela-do-fim-subtitulo">\{subtitulo\}<\/p>\}/);
});

test("S34-4: em Conta, 'Documentos e verificação' passa a 'Documentos' (secoes.ts), com a frase de topo", async () => {
  const { itemDaSecao } = await import("./secoes.ts");
  const { TITULO_DOCUMENTOS_E_VERIFICACAO, SUBTITULO_DOCUMENTOS_E_VERIFICACAO, HREF_DOCUMENTOS_E_VERIFICACAO } = await import("./documentos-e-verificacao.ts");
  assert.equal(itemDaSecao("documentos-e-verificacao").rotulo, "Documentos");
  assert.equal(TITULO_DOCUMENTOS_E_VERIFICACAO, "Documentos");
  assert.equal(SUBTITULO_DOCUMENTOS_E_VERIFICACAO, "Envie e acompanhe os seus documentos e os do imóvel. O que a Viva confere vira selo no seu perfil.");
  // Nada se apaga: o endereço fica o mesmo (links salvos, e-mails).
  assert.equal(HREF_DOCUMENTOS_E_VERIFICACAO, "/dashboard/conta/documentos-e-verificacao");
});

test("S34-5: as pontes entre as duas telas dizem os nomes novos, lidos das fontes", async () => {
  const { NOTA_VERIFICACOES } = await import("./documentos-e-verificacao.ts");
  const { NOTA_DOCUMENTOS, NOTA_DOCUMENTOS_MORADOR } = await import("../verificacoes/minhas-verificacoes.ts");
  assert.equal(NOTA_VERIFICACOES, "O telefone, o e-mail e o estado de todas as suas verificações ficam em Minha moradia › Selos do perfil.");
  assert.equal(NOTA_DOCUMENTOS, "Os documentos da conta e das suas casas ficam em Conta › Documentos.");
  assert.equal(NOTA_DOCUMENTOS_MORADOR, "Os documentos da sua conta ficam em Conta › Documentos.");
  assert.match(ler("src/lib/conta/documentos-e-verificacao.ts"), /› \$\{NOME_SELOS_DO_PERFIL\}\.`;/);
});

test("S34-6: a chave do fornecedor de identidade nasce desligada e só liga com 'on'", async () => {
  const f = ler("src/lib/flags.ts");
  assert.match(f, /export const IDENTIDADE_FORNECEDOR_CONTRATADO = process\.env\.NEXT_PUBLIC_IDENTIDADE_FORNECEDOR_CONTRATADO === "on";/);
  const { IDENTIDADE_FORNECEDOR_CONTRATADO } = await import("../flags.ts");
  assert.equal(IDENTIDADE_FORNECEDOR_CONTRATADO, process.env.NEXT_PUBLIC_IDENTIDADE_FORNECEDOR_CONTRATADO === "on");
});

test("S34-7: a linha da identidade da tela Documentos só aparece com o fornecedor contratado, e não se apaga", async () => {
  const { linhaDaIdentidade, identidadeNaLista } = await import("./documentos-e-verificacao.ts");
  for (const e of [ident({ estado: "confirmada", validoAte: "2027-11-30" }), ident({ estado: "em_breve" }), ident({ estado: "conferida_equipe" }), null]) {
    const linha = linhaDaIdentidade(e);
    assert.equal(identidadeNaLista(linha, false), null);
    assert.deepEqual(identidadeNaLista(linha, true), linha);
  }
  const d = ler("src/lib/data/documentos-e-verificacao.ts");
  assert.match(d, /identidade: identidadeNaLista\(linhaDaIdentidade\(ident\), IDENTIDADE_FORNECEDOR_CONTRATADO\)/);
  assert.match(d, /identidade: LinhaDocumentoConta \| null;/);
  const p = ler("src/app/(dashboard)/dashboard/conta/documentos-e-verificacao/page.tsx");
  assert.match(p, /\{d\.identidade && <Linha linha=\{d\.identidade\} testid="documentos-identidade" \/>\}/);
});
