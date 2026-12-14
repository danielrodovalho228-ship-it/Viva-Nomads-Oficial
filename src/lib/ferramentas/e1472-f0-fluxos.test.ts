/*
  E1472 (ordem do Gerente de 12/12/2026, F0 da frente das ferramentas): REORGANIZAÇÃO DOS FLUXOS DAS FERRAMENTAS.
  O padrão único, sem exceções:
   (1) cada ferramenta tem página e URL próprias: Desempenho do anúncio, Importar calendário e Mensagens programadas
       deixam de cair nas páginas de outras áreas; o Seguro incêndio ganha a sua página, em estruturação;
   (2) Voltar verdadeiro em TODAS as páginas de ferramenta, no topo, acima do título, sempre para /dashboard/ferramentas
       (um link, não o histórico do navegador); o Voltar do índice vai para /dashboard;
   (3) o título é o nome do cartão, palavra por palavra, com a frase curta de finalidade;
   (4) cabeçalho estável dentro de Ferramentas: o destaque do topo não salta entre áreas e nenhuma subnavegação de outra
       área aparece;
   (5) os nomes dos grupos vêm de uma constante só;
   (6) o selo do sino e a faixa crítica aparecem pelo estado real, sem piscar entre cargas;
   (7) Fechamento: lista ou detalhe, nunca empilhados; passo desativado diz o porquê;
   (8) Verificação: passos com estado e ação, não texto morto;
   (9) Solicitações: um estado só por cartão, no vocabulário do E1470.
  Vermelho antes (sem a fonte nova, o import cai); verde depois. Roda: node --test src/lib/ferramentas/e1472-f0-fluxos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import {
  FERRAMENTAS_DONO,
  GRUPOS_FERRAMENTAS,
  IMPORTAR_CALENDARIO,
  HREF_FERRAMENTAS,
  paginaDeFerramenta,
  voltarDaFerramenta,
  cabecalhoDaFerramenta,
} from "../../config/ferramentas-dono.ts";
import { TELAS_DE_ABA } from "../navegacao/voltar-painel.ts";
import { painelMostraVoltar } from "../navegacao/voltar-painel.ts";
import { ABAS_PROPRIETARIO, abaAtivaPainel, subabaAtivaPainel } from "../../config/abas-painel.ts";
import { avisosGuardados, guardarAvisos, MAX_IDADE_AVISOS_MS } from "../notifications/sino.ts";
import { vistaDoFechamento, porqueDoPassoFechado } from "../fechamento/vista.ts";
import { passosDaVerificacao } from "../identidade/passos.ts";
import { estadoDoCartao } from "../chamados-estadia/regras.ts";
import { SEGURO_EM_ESTRUTURACAO } from "./paginas.ts";

const RAIZ = new URL("../../../", import.meta.url);
const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, RAIZ), "utf8"));
const pagina = (href: string) => `src/app/(dashboard)${href}/page.tsx`;
const TODAS = [...FERRAMENTAS_DONO.map((f) => ({ id: f.id, rotulo: f.rotulo, descricao: f.descricao, href: f.href })), IMPORTAR_CALENDARIO];

test("1. cada ferramenta tem página e URL próprias, sem âncora e fora das páginas de outras áreas", () => {
  assert.equal(TODAS.length, 21, "as 20 ferramentas e o Importar calendário");
  assert.equal(new Set(TODAS.map((f) => f.href)).size, TODAS.length, "uma URL por ferramenta");
  for (const f of TODAS) {
    assert.ok(f.href, `${f.id} tem URL`);
    assert.doesNotMatch(f.href!, /#/, `${f.id}: sem âncora numa página de outra área`);
    assert.ok(existsSync(new URL(pagina(f.href!), RAIZ)), `${f.id}: a página existe (${f.href})`);
    // Nenhuma ferramenta mora numa aba ou subaba de outra área (Contratos, Interessados, Estadia…).
    assert.ok(!TELAS_DE_ABA.includes(f.href!), `${f.id}: ${f.href} é tela de outra área`);
  }
  const href = (id: string) => TODAS.find((f) => f.id === id)?.href;
  assert.equal(href("desempenho"), "/dashboard/ferramentas/desempenho-do-anuncio");
  assert.equal(href("mensagens-programadas"), "/dashboard/ferramentas/mensagens-programadas");
  assert.equal(href("importar-calendario"), "/dashboard/ferramentas/importar-calendario");
  assert.equal(href("seguro-incendio"), "/dashboard/ferramentas/seguro-incendio");
  const seguro = ler(pagina("/dashboard/ferramentas/seguro-incendio"));
  assert.match(seguro, /\{SEGURO_EM_ESTRUTURACAO\.selo\}/);
  assert.equal(SEGURO_EM_ESTRUTURACAO.selo, "Em estruturação");
  assert.doesNotMatch(seguro + Object.values(SEGURO_EM_ESTRUTURACAO).join(" "), /R\$\s?\d/, "nada de preço inventado");
  // A página Todas as ferramentas leva ao Importar calendário pela URL dele (antes caía em Meus imóveis).
  assert.match(ler(pagina("/dashboard/ferramentas")), /href=\{IMPORTAR_CALENDARIO\.href\}/);
});

test("2. Voltar verdadeiro: toda página de ferramenta volta para /dashboard/ferramentas; o índice, para /dashboard", () => {
  assert.equal(HREF_FERRAMENTAS, "/dashboard/ferramentas");
  for (const f of TODAS) {
    assert.equal(voltarDaFerramenta(f.href!), "/dashboard/ferramentas", f.id);
    assert.ok(painelMostraVoltar(f.href!), `${f.id}: o Voltar aparece`);
  }
  assert.equal(voltarDaFerramenta("/dashboard/ferramentas"), "/dashboard");
  assert.ok(painelMostraVoltar("/dashboard/ferramentas"));
  assert.equal(voltarDaFerramenta("/dashboard/contratos"), null, "fora das ferramentas, o Voltar de sempre");
  // O Voltar é um link para a página que anuncia — sem router.back() nessas páginas — e vem antes do título (casca).
  const v = ler("src/components/layout/voltar-painel.tsx");
  assert.match(v, /const destino = voltarDaFerramenta\(pathname\);/);
  assert.match(v, /if \(destino\) \{[\s\S]*?<Link href=\{destino\}[\s\S]*?data-testid="voltar-ferramentas"/);
  const ramo = v.slice(v.indexOf("if (destino) {"), v.indexOf("data-testid=\"voltar-ferramentas\""));
  assert.doesNotMatch(ramo, /router\.back\(\)/);
  // Nenhum outro "voltar" de área dentro das páginas das ferramentas (o da Conta, na Verificação).
  assert.match(ler("src/components/ui/voltar-celular.tsx"), /if \(paginaDeFerramenta\(pathname\)\) return null;/);
});

test("3. o título é o nome do cartão, palavra por palavra, com a frase curta de finalidade", () => {
  for (const f of TODAS) {
    const c = cabecalhoDaFerramenta(f.href!);
    assert.deepEqual(c, { titulo: f.rotulo, finalidade: f.descricao }, f.id);
  }
  assert.equal(cabecalhoDaFerramenta("/dashboard/garantias"), null, "a Caução da área Contratos fica com o nome dela");
  for (const nome of ["Garantia locatícia", "Verificação de identidade", "Solicitações de manutenção"]) {
    assert.ok(TODAS.some((f) => f.rotulo === nome), nome);
  }
  // O título das páginas (PageTitle) lê a fonte pelo caminho: o h1 continua um só, no mesmo lugar.
  const p = ler("src/components/dashboard/primitives.tsx");
  const titulo = p.slice(p.indexOf("export function PageTitle"), p.indexOf("export function StatCard"));
  assert.match(titulo, /<h1 [^>]*data-titulo-pagina>\s*<NomeDaPagina padrao=\{title\} \/>/);
  // ASSERÇÃO ALTERADA (decisão do Gerente, 14/12: nas ferramentas, o subtítulo é a frase da tela do mockup; a página pode
  // passar a versão com os dados da conta em subtituloDaTela).
  assert.match(titulo, /<FinalidadeDaPagina padrao=\{subtitle\} daTela=\{subtituloDaTela\} \/>/);
  const n = ler("src/components/dashboard/nome-da-pagina.tsx");
  assert.match(n, /cabecalhoDaFerramenta\(pathname/);
  assert.match(n, /subtituloNaPagina\(pathname/);
});

test("4. cabeçalho estável: dentro de Ferramentas o topo acende o Início e não aparece subnavegação de outra área", () => {
  for (const href of ["/dashboard/ferramentas", ...TODAS.map((f) => f.href!)]) {
    assert.equal(paginaDeFerramenta(href), true, href);
    assert.equal(abaAtivaPainel(ABAS_PROPRIETARIO, href)?.id, "inicio", `${href}: o destaque fica no Início`);
    assert.equal(subabaAtivaPainel(ABAS_PROPRIETARIO, href), null, `${href}: sem subaba de outra área`);
  }
  assert.equal(paginaDeFerramenta("/dashboard/contratos"), false);
  assert.equal(abaAtivaPainel(ABAS_PROPRIETARIO, "/dashboard/contratos")?.id, "contratos", "a área Contratos segue igual");
  assert.equal(abaAtivaPainel(ABAS_PROPRIETARIO, "/dashboard/garantias")?.id, "contratos");
});

test("5. os nomes dos grupos vêm de uma constante só (config/ferramentas-dono.ts)", () => {
  assert.deepEqual(GRUPOS_FERRAMENTAS.map((g) => g.titulo), ["Análise e cálculo", "Fechamento e documentos", "Proteção e garantias", "Para operar"]);
  const SRC = new URL("../../", import.meta.url).pathname;
  const andar = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? andar(p) : /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
    });
  const fora = andar(SRC)
    .filter((p) => !p.endsWith("config/ferramentas-dono.ts"))
    .filter((p) => /"(Análise e cálculo|Fechamento e documentos|Proteção e garantias|Para operar)"/.test(fonteSemComentarios(readFileSync(p, "utf8"))));
  assert.deepEqual(fora, [], "nome de grupo escrito à mão fora da fonte");
});

test("6. o selo do sino e a faixa crítica saem do estado real, guardado entre cargas (sem piscar)", () => {
  const agora = Date.parse("2026-12-12T15:00:00Z");
  const real = { naoLidas: 3, maiorPrioridade: "critico" as const, recentes: [], criticos: [], falhou: false, lido: true };
  const cru = guardarAvisos(real, agora);
  assert.deepEqual(avisosGuardados(cru, agora + 1000), real, "o estado lido volta na carga seguinte");
  assert.equal(avisosGuardados(cru, agora + MAX_IDADE_AVISOS_MS + 1), null, "velho demais: espera a leitura nova");
  assert.equal(avisosGuardados("lixo", agora), null);
  assert.equal(avisosGuardados(null, agora), null);
  assert.equal(guardarAvisos({ ...real, lido: false }, agora), null, "o estado de partida (não lido) nunca é guardado");
  const s = ler("src/components/painel/sino-avisos.tsx");
  // O selo e a faixa só aparecem com o estado lido (da leitura ou da última carga), nunca com o de partida.
  assert.match(s, /const rotulo = s\.lido \? rotuloContagem\(s\.naoLidas\) : null;/);
  assert.match(s, /if \(!s\.lido\) return null;/);
  assert.match(s, /avisosGuardados\(/);
  assert.match(s, /guardarAvisos\(/);
  // Ao sair da conta, o estado guardado vai embora (o da próxima pessoa nunca é o desta).
  assert.match(ler("src/components/layout/dashboard-shell.tsx"), /esquecerAvisos\(\)/);
});

test("7. Fechamento: lista OU detalhe, nunca empilhados; o passo desativado diz o porquê", () => {
  const linhas = (n: number) => n;
  assert.equal(vistaDoFechamento({ pedido: false, linhas: linhas(3), naoEncontrado: false, temContexto: true }), "lista");
  assert.equal(vistaDoFechamento({ pedido: true, linhas: linhas(3), naoEncontrado: false, temContexto: true }), "detalhe");
  assert.equal(vistaDoFechamento({ pedido: false, linhas: linhas(1), naoEncontrado: false, temContexto: true }), "detalhe");
  assert.equal(vistaDoFechamento({ pedido: true, linhas: linhas(2), naoEncontrado: true, temContexto: true }), "lista");
  assert.equal(vistaDoFechamento({ pedido: false, linhas: linhas(0), naoEncontrado: false, temContexto: false }), "vazio");
  const c = ler("src/app/(dashboard)/dashboard/fechamento/closing-client.tsx");
  assert.match(c, /const vista = vistaDoFechamento\(/);
  assert.doesNotMatch(c, /\{lista\}\s*<ClosingFlow/, "a lista não fica por cima do assistente");
  assert.match(ler("src/app/(dashboard)/dashboard/fechamento/page.tsx"), /pedido=\{Boolean\(c\)\}/);
  const steps = ["Candidatura", "Garantia", "Contrato"];
  assert.equal(porqueDoPassoFechado(2, 0, steps), "Abre depois de concluir o passo 1, Candidatura.");
  const f = ler("src/app/(dashboard)/dashboard/fechamento/closing-flow.tsx");
  assert.match(f, /const porque = reachable \? null : porqueDoPassoFechado\(i, maxReached, STEPS\);/);
  assert.match(f, /aria-describedby=\{porque \? `passo-porque-\$\{i\}` : undefined\}/);
  assert.match(f, /data-testid="fechamento-passo-porque"/);
});

test("8. Verificação: passos com estado e ação, não texto morto", () => {
  const casos = [
    { estado: "confirmada", texto: "Identidade confirmada · válida até 18/11/2027", validoAte: "2027-11-18", vencidaEm: null, acao: null },
    { estado: "vencida", texto: "Identidade vencida", validoAte: null, vencidaEm: "2026-11-01", acao: { texto: "Confirmar de novo", href: "/dashboard/verificacao" } },
    { estado: "simulavel", texto: "Verificar", validoAte: null, vencidaEm: null, acao: { texto: "Verificar", href: "/dashboard/verificacao" } },
    { estado: "em_breve", texto: "Conferida pela equipe da Viva", validoAte: null, vencidaEm: null, acao: null },
    { estado: "conferida_equipe", texto: "Conferida pela equipe da Viva", validoAte: null, vencidaEm: null, acao: null },
  ] as const;
  for (const id of [...casos, null]) {
    const passos = passosDaVerificacao(id);
    assert.deepEqual(passos.map((p) => p.id), ["documento", "prova-de-vida", "validade"], String(id?.estado));
    for (const p of passos) {
      assert.ok(["feito", "a_fazer", "indisponivel"].includes(p.estado), `${id?.estado}/${p.id}: estado`);
      assert.ok(p.detalhe.length > 0, `${id?.estado}/${p.id}: o estado dito em palavras`);
      if (p.estado !== "feito") assert.ok(p.acao, `${id?.estado}/${p.id}: o que não está feito tem ação`);
    }
  }
  assert.ok(passosDaVerificacao(casos[0]).every((p) => p.estado === "feito"));
  assert.equal(passosDaVerificacao(casos[1])[0].acao?.tipo, "verificar");
  assert.equal(passosDaVerificacao(casos[3])[1].acao?.tipo, "avisar", "em breve: avisar quando abrir");
  const v = ler("src/app/(dashboard)/dashboard/verificacao/page.tsx");
  // ASSERÇÃO ALTERADA (veredito DEFEITO da Pista 4 à F6, 7717579466: a tela 18 na forma do mockup, o estado em vez dos 3 passos): os passos continuam a ser a fonte (estadoDaVerificacao lê passosDaVerificacao); a tela desenha o estado.
  assert.match(v, /estadoDaVerificacao\(/);
  assert.match(v, /data-testid="verificacao-estado" data-tom=\{e\.tom\}/);
  assert.match(v, /data-testid="verificacao-estado-acao"/);
});

test("9. Solicitações: um estado só por cartão, no vocabulário do E1470", () => {
  const agora = new Date("2026-12-12T15:00:00Z");
  const base = { status: "aberto", priority: "media", openedAt: "2026-12-12T14:00:00Z", firstResponseAt: null } as const;
  assert.deepEqual(estadoDoCartao(base, agora).rotulo, "Aberto");
  assert.deepEqual(estadoDoCartao({ ...base, priority: "urgente" }, agora).rotulo, "Urgente · 4h");
  assert.deepEqual(estadoDoCartao({ ...base, status: "em_andamento" }, agora).rotulo, "Em atendimento");
  assert.deepEqual(estadoDoCartao({ ...base, status: "visto" }, agora).rotulo, "Em atendimento");
  assert.deepEqual(estadoDoCartao({ ...base, status: "resolvido", priority: "urgente" }, agora).rotulo, "Resolvido");
  assert.deepEqual(estadoDoCartao({ ...base, openedAt: "2026-12-10T10:00:00Z" }, agora).rotulo, "Prazo vencido");
  const c = ler("src/components/manutencao/cartao-ordem.tsx");
  const cartao = c.slice(c.indexOf('data-testid="solicitacao-cartao"'), c.indexOf("{aberto && ("));
  assert.equal((cartao.match(/rounded-full/g) ?? []).length, 1, "um selo de estado só no cartão fechado");
  assert.match(c, /const estado = estadoDoCartao\(o, new Date\(\)\);/);
  assert.match(cartao, /\{estado\.rotulo\}/);
  assert.doesNotMatch(cartao, /SO_PRIORITY_META|SO_STATUS_META|<PrazoOrdem|<SolucaoOrdem/);
  const detalhe = c.slice(c.indexOf("{aberto && ("));
  assert.match(detalhe, /<PrazoOrdem o=\{o\} \/>/, "o prazo e a solução seguem no detalhe");
  assert.match(detalhe, /<SolucaoOrdem o=\{o\} \/>/);
});
