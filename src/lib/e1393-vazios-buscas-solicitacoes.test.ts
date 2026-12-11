/*
  E1393 — os dois vazios do painel que ficaram sem desenho na fornada 6 do E1374 (prova ao vivo do #4494):
    1. Buscas salvas: o vazio é UM só (VazioBuscasSalvas, com o desenho "busca") e aparece também quando a pessoa apaga a
       última busca da lista — antes a lista ficava em branco, sem desenho nem frase.
    2. Solicitações do morador: "Você ainda não abriu nenhuma solicitação." ganha o desenho "manutencao", do tamanho dos
       outros vazios (h-24 w-32), centrado e antes da frase; sem ícone de linha.
  Fronteira da E1370: só o estado vazio muda; o resto das duas telas fica igual.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(p, "utf8");
const VAZIO = "src/components/busca/vazio-buscas-salvas.tsx";

test("E1393-1a: o vazio das buscas salvas é um componente só, com o desenho 'busca'", () => {
  assert.ok(existsSync(VAZIO), `falta ${VAZIO}`);
  const v = ler(VAZIO);
  assert.match(v, /export function VazioBuscasSalvas\b/);
  assert.match(v, /<EmptyState\s+ilustracao="busca"/);
  assert.match(v, /title="Nenhuma busca salva ainda"/);
  assert.doesNotMatch(v, /\bicon=/);
});

test("E1393-1b: a página e a lista usam esse vazio — também depois de apagar a última busca", () => {
  const pagina = ler("src/app/(dashboard)/dashboard/buscas/page.tsx");
  assert.match(pagina, /<VazioBuscasSalvas \/>/);
  assert.doesNotMatch(pagina, /<EmptyState/);
  const lista = ler("src/components/busca/lista-buscas-salvas.tsx");
  assert.match(lista, /if \(buscas\.length === 0\) return <VazioBuscasSalvas \/>;/);
});

test("E1393-2: Solicitações do morador vazia com o desenho 'manutencao', antes da frase, sem ícone de linha", () => {
  const s = ler("src/app/(dashboard)/dashboard/solicitacoes/page.tsx");
  const i = s.indexOf("Você ainda não abriu nenhuma solicitação.");
  assert.ok(i > 0);
  const bloco = s.slice(s.lastIndexOf("<Panel", i), s.indexOf("</Panel>", i));
  assert.match(bloco, /data-testid="solicitacoes-vazio-morador"/);
  assert.match(bloco, /<IlustracaoViva nome="manutencao" className="mx-auto h-24 w-32" \/>/);
  assert.ok(bloco.indexOf("<IlustracaoViva") < bloco.indexOf("Você ainda não abriu"), "o desenho vem antes da frase");
  assert.doesNotMatch(bloco, /<(Wrench|Plus|Clock|CheckCircle2|AlertTriangle)\b/);
});
