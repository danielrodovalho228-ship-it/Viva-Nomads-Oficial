import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FAIXAS_COMISSAO_PADRAO } from "../cobranca/regra.ts";
import { GRUPOS_DO_MENU } from "../../config/menu-por-papel.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import {
  HREF_EXTRATO,
  HREF_RECIBOS,
  HREF_TAXAS_E_PAGAMENTOS,
  INTRO_PLANO,
  NOTA_RECIBOS,
  PAGAMENTO_DA_TAXA,
  SEM_TAXA_AINDA,
  TITULO_TAXAS_E_PAGAMENTOS,
  faixaDeHoje,
  linhaDosRecebimentos,
  ultimaTaxa,
} from "./taxas-e-pagamentos.ts";

/*
  Menu, tela 10 (mockup menu-destinos-celular.html, ramo mockups): Conta › Taxas e pagamentos. O plano (a taxa de hoje
  pela regra única, taxaDoDonoAgora), como a taxa é paga (Pix, uma cobrança por contrato: asaas.ts), os recebimentos
  (a chave Pix da Conta › Pagamentos), a última taxa (a congelada no contrato) e o caminho para os recibos e o extrato.
  Roda: node --test --experimental-strip-types src/lib/conta/taxas-e-pagamentos.test.ts
*/
const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const [f12, f35] = FAIXAS_COMISSAO_PADRAO;

test("TP-1: a faixa de hoje sai da regra única, com a origem dita sem inventar", () => {
  assert.deepEqual(faixaDeHoje({ taxa: 0.1, origem: "faixa", faixaNoFechamento: f35, imoveisAtivos: 4 }), {
    taxa: "10%",
    linha: "faixa de 3–5 imóveis ativos; você tem 4",
  });
  assert.deepEqual(faixaDeHoje({ taxa: 0.12, origem: "faixa", faixaNoFechamento: f12, imoveisAtivos: 1 }), {
    taxa: "12%",
    linha: "faixa de 1–2 imóveis ativos; você tem 1",
  });
  assert.equal(faixaDeHoje({ taxa: 0.12, origem: "faixa", faixaNoFechamento: f12, imoveisAtivos: 0 })?.linha, "faixa de 1–2 imóveis ativos; você ainda não tem imóvel ativo");
  assert.deepEqual(faixaDeHoje({ taxa: 0.07, origem: "admin", faixaNoFechamento: f35, imoveisAtivos: 4 }), { taxa: "7%", linha: "taxa combinada com a Viva" });
  assert.equal(
    faixaDeHoje({ taxa: 0.1, origem: "faixa_com_queda_recente", faixaNoFechamento: f12, imoveisAtivos: 2 })?.linha,
    "a taxa de antes vale por mais 30 dias depois que a carteira diminuiu; você tem 2",
  );
  assert.equal(faixaDeHoje(null), null);
});

test("TP-2: os recebimentos dizem a chave mascarada, a falta dela ou a falha, sempre com o caminho para a Pagamentos", () => {
  assert.deepEqual(linhaDosRecebimentos({ rotuloTipo: "CPF", mascarada: "***.456.789-**" }), {
    detalhe: "Chave Pix CPF: ***.456.789-**",
    estado: "Cadastrada",
    tom: "ok",
    href: "/dashboard/conta/pagamentos",
  });
  const sem = linhaDosRecebimentos(null);
  assert.equal(sem.estado, "Falta cadastrar");
  assert.equal(sem.tom, "atencao");
  assert.match(sem.detalhe, /o morador paga o aluguel direto a você/);
  const falha = linhaDosRecebimentos("falha");
  assert.equal(falha.estado, "Não foi possível ler agora");
  assert.equal(falha.tom, "neutro");
  for (const l of [sem, falha]) assert.equal(l.href, "/dashboard/conta/pagamentos");
});

test("TP-3: a última taxa é a do contrato mais recente com taxa gravada, pelo número público", () => {
  const u = ultimaTaxa([
    { id: "aaaaaaaa-0000-0000-0000-000000000001", criadoEm: "2026-10-01T10:00:00Z", comissaoValor: 300 },
    { id: "bbbbbbbb-0000-0000-0000-000000000002", criadoEm: "2026-11-20T10:00:00Z", comissaoValor: 410 },
    { id: "cccccccc-0000-0000-0000-000000000003", criadoEm: "2026-12-01T10:00:00Z", comissaoValor: 0 },
  ]);
  assert.deepEqual(u, { contrato: "VN-CT-BBBBBBBB", valor: "R$ 410" });
  assert.deepEqual(ultimaTaxa([{ id: "dddddddd-1", criadoEm: "2026-11-20T10:00:00Z", comissaoValor: 1080.5 }]), { contrato: "VN-CT-DDDDDDDD", valor: "R$ 1.080,50" });
  assert.equal(ultimaTaxa([]), null);
  assert.equal(ultimaTaxa([{ id: "eeeeeeee-1", criadoEm: "2026-11-20T10:00:00Z", comissaoValor: 0 }]), null);
});

test("TP-4: os textos fixos dizem o que é verdade (grátis, Pix, sem cartão, só com contrato) e sem as palavras proibidas", () => {
  assert.equal(TITULO_TAXAS_E_PAGAMENTOS, "Taxas e pagamentos");
  assert.equal(HREF_TAXAS_E_PAGAMENTOS, "/dashboard/conta/taxas-e-pagamentos");
  assert.match(INTRO_PLANO, /^Anunciar é grátis\./);
  assert.match(INTRO_PLANO, /uma vez por contrato e uma vez por renovação/);
  assert.match(INTRO_PLANO, /só com contrato fechado/);
  assert.match(PAGAMENTO_DA_TAXA.detalhe, /Pix/);
  // A linha diz o que a cobrança faz de verdade: a taxa sai numa cobrança Pix do Asaas (payments/asaas.ts).
  assert.match(ler("src/lib/payments/asaas.ts"), /billingType: "PIX"/);
  assert.match(PAGAMENTO_DA_TAXA.detalhe, /cartão ainda não/);
  assert.match(SEM_TAXA_AINDA, /só é cobrada com contrato fechado/);
  const t = [INTRO_PLANO, PAGAMENTO_DA_TAXA.detalhe, SEM_TAXA_AINDA, TITULO_TAXAS_E_PAGAMENTOS].join(" ");
  assert.doesNotMatch(t, /comiss|assinatura|plano pago|hósped|reserva/i);
  // Os caminhos vêm das abas do proprietário (fonte única), não escritos à mão.
  assert.equal(HREF_RECIBOS, "/dashboard/recibos");
  assert.equal(HREF_EXTRATO, "/dashboard/ganhos");
});

test("TP-5: o menu abre a tela própria, com o nome dela, e a lacuna 10 sai do mapa", () => {
  const menu = ler("src/lib/menu-unico/menu-unico.ts");
  assert.match(menu, /taxasEPagamentos: HREF_TAXAS_E_PAGAMENTOS, \/\/ 10/);
  assert.doesNotMatch(menu, /\{ tela: 10,/);
  assert.match(menu, /\{ id: "taxas-e-pagamentos", rotulo: TITULO_TAXAS_E_PAGAMENTOS, href: D\.taxasEPagamentos, saida: true \}/);
});

test("TP-6: a página lê pelas fontes únicas e mostra o plano, as linhas, os recibos e o extrato", () => {
  const p = ler("src/app/(dashboard)/dashboard/conta/taxas-e-pagamentos/page.tsx");
  // Asserção alterada (cura CD-1 da Pista 4): a cabeça do mockup (cabecaDoMenu), sem o subtítulo no ecrã.
  // Asserção alterada (cura da casca da Conta, SEQ-1): a secção é a da própria tela, não a Pagamentos.
  assert.match(p, /<CascaConta ativo="taxas-e-pagamentos" cabecaDoMenu titulo=\{TITULO_TAXAS_E_PAGAMENTOS\}/);
  assert.match(p, /await taxasDaConta\(\)/);
  for (const id of ["taxas-plano", "taxas-faixa", "taxas-pagamento-da-taxa", "taxas-recebimentos", "taxas-ultima", "taxas-recibos", "taxas-extrato", "taxas-morador"])
    assert.match(p, new RegExp(`"${id}"`), id);
  const d = ler("src/lib/data/taxas-e-pagamentos.ts");
  assert.match(d, /taxaDoDonoAgora\(admin, user\.id\)/);
  assert.match(d, /minhaChavePix\(\)/);
  assert.match(d, /\.from\("contratos"\)\s*\.select\("id, created_at, comissao_valor, properties!inner\(owner_id\)"\)\s*\.eq\("properties\.owner_id", user\.id\)/);
});

test("TP-7: a faixa do app diz o nome da tela, não o \"Conta\" genérico", async () => {
  const { tituloDaTelaApp } = await import("../nav-mobile.ts");
  assert.equal(tituloDaTelaApp(HREF_TAXAS_E_PAGAMENTOS), TITULO_TAXAS_E_PAGAMENTOS);
});

// Curas do veredito da Pista 4 (comentário 7717579856, cabeça 090437e388): CD-1 a CD-5.
const PAG = () => fonteSemComentarios(ler("src/app/(dashboard)/dashboard/conta/taxas-e-pagamentos/page.tsx"));

test("TP-8 (CD-1, CD-2): a cabeça do mockup e o plano num cartão do fim, num parágrafo só com a faixa em negrito", () => {
  const p = PAG();
  // Asserção alterada (cura da casca da Conta, SEQ-1): a secção é a da própria tela, não a Pagamentos.
  assert.match(p, /<CascaConta ativo="taxas-e-pagamentos" cabecaDoMenu titulo=\{TITULO_TAXAS_E_PAGAMENTOS\}/);
  assert.doesNotMatch(p, /\bPanel\b|font-title text-(xl|2xl)/);
  assert.match(p, /<CartaoDoFim titulo="Seu plano" testId="taxas-plano">/);
  // Um parágrafo: a introdução e a faixa de hoje em negrito, na letra do mockup; sem a base nem a escada à parte.
  assert.match(p, /<b className=\{COR_DO_FIM\.tinta\} data-testid="taxas-faixa">\{d\.faixa\.taxa\}<\/b>/);
  assert.doesNotMatch(p, /BASE_DA_TAXA|FRASE_ESCADA_TAXAS/);
  // A base cabe na frase do mockup ("sobre o aluguel do período").
  assert.match(INTRO_PLANO, /sobre o aluguel do período/);
});

test("TP-9 (CD-3): as linhas como as do mockup — nome, apoio e o valor ou 'Ver ›' à direita; sem pílula", () => {
  const p = PAG();
  const linha = p.slice(p.indexOf("function Linha("));
  assert.match(linha, /LETRA_DO_FIM\.rotulo/);
  assert.match(linha, /LETRA_DO_FIM\.apoio/);
  assert.match(linha, /LETRA_DO_FIM\.valor/);
  assert.doesNotMatch(linha, /rounded-full|text-lg|font-title|text-sm|text-xs/);
  // O "Ver ›" fica à direita, na mesma linha; a falta de chave diz "Cadastrar ›" (a cor de atenção, sem pílula).
  assert.match(linha, /\{acao\} ›/);
  assert.match(p, /acao=\{d\.recebimentos\.tom === "atencao" \? "Cadastrar" : "Ver"\}/);
  assert.match(p, /<CartaoDoFim testId="taxas-linhas">/);
});

test("TP-10 (CD-4, CD-5): a nota dos recibos num cartão, com o grupo do menu de hoje; o extrato no botão do fim, em largura total", () => {
  const p = PAG();
  assert.match(p, /<CartaoDoFim testId="taxas-recibos">/);
  assert.match(p, /<ButtonLink href=\{HREF_EXTRATO\} variant="fim" className="w-full" data-testid="taxas-extrato">/);
  assert.doesNotMatch(p, /variant="secondary"/);
  // O caminho dito é o do menu: "Recibos e documentos" mora no grupo Contratos e dinheiro (GRUPOS_DO_MENU.dinheiro).
  assert.equal(NOTA_RECIBOS, `Os recibos de aluguel e os documentos ficam em ${GRUPOS_DO_MENU.dinheiro} › Recibos e documentos.`);
  const menu = ler("src/lib/menu-unico/menu-unico.ts");
  const dinheiro = menu.slice(menu.indexOf("function contratosEDinheiro("), menu.indexOf("function mensagensEFerramentas("));
  assert.match(dinheiro, /rotulo: G\.dinheiro/);
  assert.match(dinheiro, /\{ id: "recibos", rotulo: "Recibos e documentos"/);
});
