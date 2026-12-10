/*
  E1374, fornada 6 (ordem do Gerente, 10/12): os vazios dos painéis com o desenho da família da Viva (E1370), na exceção ao
  Prompt 48 aberta para a família (09/12; o prop `ilustracao` do EmptyState veio na fornada 1).
    • três desenhos novos: "agenda" (o calendário com o dia marcado), "manutencao" (a caixa de ferramentas) e "avisos" (o sino);
    • primeiro os 3 VazioOnboardingBloco sem desenho (interessados, pedidos de moradia, pedidos ao parceiro);
    • depois os EmptyState do painel (/dashboard e os componentes dele), cada um com o desenho do seu assunto e sem o
      ícone de linha; e as mensagens: a caixa sem conversa nenhuma e a caixa de avisos vazia (só em "todos");
    • fora: o admin (levantamento do E1374), os vazios de FILTRO (a pessoa tem coisas, só não neste filtro) e o
      "Nenhuma conversa aberta" do lado do chat (não é vazio da caixa).
  Os desenhos (chão, paleta, sem sombra) são cobrados pela trava da E1370, que lê NOMES_ILUSTRACAO.
  Roda: node --test src/lib/e1374-f6-vazios-painel.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { NOMES_ILUSTRACAO } from "./ilustracoes/nomes.ts";

const SRC = new URL("../", import.meta.url).pathname;
const ler = (p: string) => fonteSemComentarios(readFileSync(join(SRC, p), "utf8"));
const blocos = (s: string) => [...s.matchAll(/<EmptyState\b[\s\S]*?\/>(?=\s*[\n)}:])/g)].map((m) => m[0]);

/** Cada EmptyState do painel: [ficheiro, um pedaço único do título, o desenho]. */
const VAZIOS: [string, string, string][] = [
  ["components/parceiros/pedidos-do-parceiro.tsx", '"Nenhum horário combinado"', "agenda"],
  ["components/avaliacoes/recebidas-lista.tsx", '"Nenhuma avaliação publicada ainda"', "criterios"],
  ["components/avaliacoes/painel.tsx", '"Nada para avaliar agora"', "checklist"],
  ["components/avaliacoes/painel.tsx", '"Você ainda não avaliou ninguém"', "confirmado"],
  ["components/automacao/imoveis-fixos.tsx", '"Nenhum imóvel fixo"', "anunciar"],
  ["app/(dashboard)/dashboard/carteira/carteira-client.tsx", '"Sua carteira está vazia"', "anunciar"],
  ["app/(dashboard)/dashboard/carteira/page.tsx", "MIN_IMOVEIS_ANALISE_CARTEIRA", "cidade"],
  ["app/(dashboard)/dashboard/agenda/page.tsx", "TEXTOS_AGENDA_MORADOR.vazioTitulo", "agenda"],
  ["app/(dashboard)/dashboard/agenda/page.tsx", '"Nenhum imóvel ainda"', "anunciar"],
  ["app/(dashboard)/dashboard/imoveis/imoveis-client.tsx", '"Você ainda não tem imóveis"', "anunciar"],
  ["app/(dashboard)/dashboard/comparar/page.tsx", '"Favorite ao menos 2 imóveis"', "criterios"],
  ["app/(dashboard)/dashboard/propostas/page.tsx", '"Nenhuma proposta por enquanto"', "contrato"],
  ["app/(dashboard)/dashboard/ganhos/page.tsx", '"Nenhum contrato em vigência ainda"', "dinheiro"],
  ["app/(dashboard)/dashboard/recibos/page.tsx", '"Nenhum documento neste mês"', "dinheiro"],
  ["app/(dashboard)/dashboard/reembolsos/page.tsx", '"A devolução da caução fica no contrato"', "seguranca"],
  ["app/(dashboard)/dashboard/servicos/avaliacao/page.tsx", "aChegar.titulo", "checklist"],
  ["app/(dashboard)/dashboard/servicos/avaliacao/page.tsx", "TITULO_SEM_IMOVEL", "anunciar"],
  ["app/(dashboard)/dashboard/servicos/page.tsx", '"Nenhum pedido ainda"', "manutencao"],
  ["app/(dashboard)/dashboard/visao-geral-client.tsx", '"Salve seus favoritos"', "favoritos"],
  ["app/(dashboard)/dashboard/buscas/page.tsx", '"Nenhuma busca salva ainda"', "busca"],
  ["app/(dashboard)/dashboard/garantias/garantias-client.tsx", '"Nenhuma caução ainda"', "seguranca"],
  ["app/(dashboard)/dashboard/visitas/page.tsx", '"Nenhuma visita ainda"', "agenda"],
  ["app/(dashboard)/dashboard/solicitacoes/page.tsx", '"Nenhuma solicitação ainda"', "manutencao"],
  ["app/(dashboard)/dashboard/candidaturas/page.tsx", '"Você ainda não se candidatou"', "escolha"],
  ["app/(dashboard)/dashboard/locacoes/locacoes-client.tsx", '"Você ainda não tem estadias"', "chaves"],
  ["app/(dashboard)/dashboard/orcamentos/nova/page.tsx", '"Escolha um interessado"', "conversa"],
  ["app/(dashboard)/dashboard/fechamento/closing-client.tsx", "TEXTOS_FECHOS.semPorFecharTitulo", "contrato"],
  ["app/(dashboard)/dashboard/fechamento/closing-client.tsx", '"Nenhuma candidatura aceita ainda"', "escolha"],
  ["app/(dashboard)/dashboard/contratos/contratos-client.tsx", '"Nenhum contrato ainda"', "contrato"],
  ["app/(dashboard)/dashboard/contratos/contratos-inquilino.tsx", '"Nenhum contrato ainda"', "contrato"],
];

/**
  Os EmptyState do painel que ficam sem desenho, nomeados: o de orçamentos troca o título para o vazio de FILTRO ("Nada
  neste filtro"); a caixa de e-mails de teste é ferramenta do laboratório (como o admin, fora do levantamento do E1374).
*/
const SEM_DESENHO = ["app/(dashboard)/dashboard/orcamentos/orcamentos-client.tsx", "components/account/caixa-emails-teste.tsx"];

test("F6-1: a família ganha 'agenda', 'manutencao' e 'avisos'", () => {
  for (const n of ["agenda", "manutencao", "avisos"]) assert.ok((NOMES_ILUSTRACAO as readonly string[]).includes(n), n);
});

test("F6-2: os 3 VazioOnboardingBloco sem desenho ganham o seu", () => {
  const tres: [string, string, string][] = [
    ["app/(dashboard)/dashboard/leads/leads-client.tsx", "interessados", "conversa"],
    ["app/(dashboard)/dashboard/pedidos/pedidos-client.tsx", "pedidosMorador", "cidade"],
    ["components/parceiros/pedidos-do-parceiro.tsx", "pedidosParceiro", "manutencao"],
  ];
  for (const [f, vazio, nome] of tres) {
    const s = ler(f);
    assert.ok(s.includes(`<VazioOnboardingBloco vazio={VAZIOS_ONBOARDING.${vazio}} ilustracao="${nome}" />`), `${f}: ${vazio} → ${nome}`);
  }
  // Nenhum VazioOnboardingBloco do painel fica sem desenho.
  const todos = arquivos(join(SRC, "app/(dashboard)")).concat(arquivos(join(SRC, "components")));
  for (const p of todos) for (const m of ler(relative(SRC, p)).matchAll(/<VazioOnboardingBloco\b[^>]*\/>/g))
    assert.match(m[0], /\bilustracao="\w+"/, `${relative(SRC, p)}: ${m[0]}`);
});

test("F6-3: cada EmptyState do painel com o desenho do seu assunto, sem o ícone de linha", () => {
  for (const [f, titulo, nome] of VAZIOS) {
    const b = blocos(ler(f)).filter((x) => x.includes(titulo));
    assert.equal(b.length, 1, `${f}: um EmptyState com ${titulo}`);
    assert.match(b[0], new RegExp(`\\bilustracao="${nome}"`), `${f}: ${titulo} → ${nome}`);
    assert.doesNotMatch(b[0], /\bicon=/, `${f}: ${titulo} sem o ícone de linha`);
  }
});

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return arquivos(p);
    return /\.tsx$/.test(n) && !/\.test\./.test(n) ? [p] : [];
  });
}

test("F6-4: nenhum EmptyState do painel fica de fora (só o vazio de filtro, nomeado)", () => {
  const painel = arquivos(join(SRC, "app/(dashboard)/dashboard")).concat(
    // O admin (app/(dashboard)/admin e components/admin) fica fora do E1374.
    arquivos(join(SRC, "components")).filter((p) => !p.endsWith("components/dashboard/primitives.tsx") && !p.includes("/components/admin/")),
  );
  const semDesenho: string[] = [];
  let total = 0;
  for (const p of painel) {
    const rel = relative(SRC, p);
    for (const b of blocos(ler(rel))) {
      total++;
      if (!/\bilustracao="/.test(b)) semDesenho.push(rel);
    }
  }
  assert.deepEqual(semDesenho, SEM_DESENHO);
  assert.equal(total, VAZIOS.length + SEM_DESENHO.length, "a tabela cobre todos os EmptyState do painel");
});

test("F6-5: as mensagens — a caixa sem conversa nenhuma ('conversa') e a caixa de avisos vazia ('avisos', só em todos)", () => {
  const m = ler("app/(dashboard)/dashboard/mensagens/messages-client.tsx");
  const vazio = m.slice(m.indexOf("if (conversations.length === 0)"), m.indexOf('data-testid="mensagens-vazio-texto"'));
  assert.match(vazio, /data-testid="mensagens-vazio">\s*<IlustracaoViva nome="conversa" className="h-24 w-32" \/>/);
  assert.equal((m.match(/<IlustracaoViva\b/g) ?? []).length, 1, "só a caixa vazia; o filtro e o lado do chat ficam sem desenho");
  const a = ler("components/account/lista-avisos.tsx");
  assert.match(a, /\{filtro === "todos" && <IlustracaoViva nome="avisos" className="h-24 w-32" \/>\}/);
  assert.equal((a.match(/<IlustracaoViva\b/g) ?? []).length, 1);
  const i = a.indexOf('data-testid="avisos-caixa-vazia"');
  assert.ok(i > 0 && a.indexOf('<IlustracaoViva nome="avisos"', i) > i, "o desenho fica dentro da caixa vazia");
});
