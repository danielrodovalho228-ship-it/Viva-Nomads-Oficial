/*
  PROP-6 — Início do dono (mockup painel-proprietario).
  Roda: node --test src/lib/painel/inicio-dono.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ATALHOS_INICIO_DONO, PECA_NA_VIVA, alertaDoTopo, blocoPrincipalDono } from "./inicio-dono.ts";
import { checklistProprietario, type FatosConta } from "../onboarding/ativacao.ts";
import { ordenarDecisoes, type Decisao } from "./decisoes.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const dec = (id: string, extra: Partial<Decisao> = {}): Decisao => ({ id, tipo: "proposta", texto: `Decisão ${id}`, href: `/x/${id}`, prazo: null, prazoTexto: null, atrasada: false, ...extra });

test("a faixa mostra UMA pendência: a atrasada antes, depois o prazo mais próximo", () => {
  assert.equal(alertaDoTopo([]), null);
  // Asserção alterada (E1500, 15/12): a faixa recebe a lista JÁ ORDENADA pela fonte (decisoesDoProprietario →
  // ordenarDecisoes) e mostra a primeira; antes reordenava por regra própria e aceitava lista desordenada.
  assert.equal(alertaDoTopo(ordenarDecisoes([dec("a"), dec("b", { prazo: "2026-11-02" }), dec("c", { prazo: "2026-11-01" })]))?.id, "c");
  // Asserção alterada (E1500, 15/12): a atrasada tem o prazo já passado, por isso abre a lista; o caso antigo (atrasada
  // com prazo DEPOIS de uma no prazo) não existe na fonte (comPrazo/prazoDaOrdem: atrasada = prazo antes de agora).
  assert.equal(alertaDoTopo(ordenarDecisoes([dec("b", { prazo: "2026-11-01" }), dec("d", { atrasada: true, prazo: "2026-10-01" })]))?.id, "d");
});

const itens = [
  { label: "Fotos e título", ok: true, href: "/e/fotos" },
  { label: "Detalhes básicos (banheiros e área)", ok: false, href: "/e/detalhes" },
  { label: "Preço e regras", ok: false, href: "/e/preco" },
];

test("com rascunho: 'Continue seu anúncio', % pronto, próximo passo e 'Continuar de onde parou' no item que falta", () => {
  const b = blocoPrincipalDono({ rascunho: { id: "r1", pct: 47, pronto: false, itens, foto: "https://x/capa.webp" }, decisoes: [dec("a")], temAnuncio: false, fotoAnuncio: null });
  assert.equal(b.tipo, "rascunho");
  assert.equal(b.titulo, "Continue seu anúncio");
  assert.equal(b.pct, 47);
  assert.equal(b.linha, "Próximo passo: detalhes básicos (banheiros e área)");
  assert.deepEqual(b.botao, { rotulo: "Continuar de onde parou", href: "/e/detalhes" });
  assert.deepEqual(b.passos.map((p) => [p.rotulo, p.feito]), [["Fotos e título", true], ["Detalhes básicos (banheiros e área)", false], ["Preço e regras", false]]);
  assert.equal(b.foto, "https://x/capa.webp");
});

test("sem rascunho: a decisão vira 'Próximo passo'; sem nada, o caminho real; sem anúncio, SEM foto", () => {
  const d = blocoPrincipalDono({ rascunho: null, decisoes: [dec("a", { atrasada: true })], temAnuncio: true, fotoAnuncio: "https://x/f.webp" });
  assert.deepEqual([d.tipo, d.titulo, d.linha, d.botao.href, d.foto], ["decisao", "Próximo passo", "Decisão a", "/x/a", "https://x/f.webp"]);
  const p = blocoPrincipalDono({ rascunho: null, decisoes: [], temAnuncio: false, fotoAnuncio: null });
  assert.deepEqual([p.tipo, p.foto, p.botao.href], ["primeiro_anuncio", null, "/dashboard/imoveis/novo"]);
  const e = blocoPrincipalDono({ rascunho: null, decisoes: [], temAnuncio: true, fotoAnuncio: null });
  assert.deepEqual([e.tipo, e.foto], ["em_dia", null]);
});

test("Peça na Viva (um botão cheio) e os atalhos do mockup (mais Ganhos, cura E1467)", () => {
  // Asserção alterada (E1391, 11/12): o proprietário recebe a porta do mural, não a ação do morador (D6).
  assert.equal(PECA_NA_VIVA.principal.rotulo, "Ver pedidos de moradia");
  assert.equal(PECA_NA_VIVA.secundario.rotulo, "Pedir um serviço");
  // ASSERÇÃO ALTERADA (E1467, cura da ronda de produção, 12/12): o 4.º atalho, Ganhos (sempre alcançável, mesmo caminho).
  // ASSERÇÃO ALTERADA (E1471 F1): os atalhos são o conjunto da fonte única (decidir, depois o dia a dia).
  assert.deepEqual(ATALHOS_INICIO_DONO.map((a) => a.rotulo), ["Simulador do imóvel", "Análise da carteira", "Ganhos", "Agenda", "Recibos e notas"]);
  const c = readFileSync("src/components/painel/inicio-dono.tsx", "utf8");
  assert.match(c, /href=\{PECA_NA_VIVA\.secundario\.href\} variant="outline"/);
  // Sem foto: nada de imagem inventada — a foto só vem de bloco.foto; no rascunho sem foto, o placeholder desenhado (E308).
  // E405 (02/11): a foto do bloco passa pelo filtro de URL (const foto) antes de virar imagem.
  // E501: a foto e o placeholder moram em FotoDoInicio, que recebe a foto já filtrada (const foto).
  assert.match(c, /\(foto \|\| bloco\.tipo === "rascunho"\) && <FotoDoInicio foto=\{foto\}/);
  const f = readFileSync("src/components/painel/foto-inicio-dono.tsx", "utf8");
  assert.match(f, /if \(foto && !falhou\)/);
  assert.match(f, /if \(!rascunho\) return <span hidden data-foto-falhou="" \/>;/);
  const v = readFileSync("src/app/(dashboard)/dashboard/visao-geral-client.tsx", "utf8");
  assert.match(v, /if \(mode === "owner" && !demo && inicioDono\)/);
});

const fatosDono = (extra: Partial<FatosConta> = {}): FatosConta =>
  ({ imoveis: 0, imoveisAtivos: 0, rascunhoComDados: false, rascunhoComFotos: false, rascunhoComValor: false, entrouComoDono: true, ...extra }) as FatosConta;

test("E218-A: dono novo sem rascunho — o guia de ativação (4 passos) dentro do bloco principal", () => {
  const b = blocoPrincipalDono({ rascunho: null, decisoes: [], temAnuncio: false, fotoAnuncio: null, checklist: checklistProprietario(fatosDono()) });
  assert.equal(b.tipo, "primeiro_anuncio");
  assert.deepEqual(
    b.passos.map((p) => p.rotulo),
    // ASSERÇÃO ALTERADA (RI2): a ordem do assistente — as fotos primeiro.
    ["Fotos do imóvel", "Endereço e dados do imóvel", "Valor mensal", "Publicar"]
  );
  assert.ok(b.passos.every((p) => !p.feito));
  assert.equal(b.passos[0].detalhe, "Mínimo de 8, de dia e na horizontal.");
  // Sem guia (ativado ou ausente), sem passos.
  assert.deepEqual(blocoPrincipalDono({ rascunho: null, decisoes: [], temAnuncio: false, fotoAnuncio: null }).passos, []);
});

test("E218-A: com rascunho, os passos são os do rascunho (o guia não repete o que já está lá)", () => {
  const b = blocoPrincipalDono({
    rascunho: { id: "r1", pct: 40, pronto: false, itens, foto: null },
    decisoes: [],
    temAnuncio: false,
    fotoAnuncio: null,
    checklist: checklistProprietario(fatosDono({ imoveis: 1, rascunhoComDados: true })),
  });
  assert.equal(b.tipo, "rascunho");
  assert.deepEqual(b.passos.map((p) => p.rotulo), ["Fotos e título", "Detalhes básicos (banheiros e área)", "Preço e regras"]);
});

test("E218-A, caso obrigatório: rascunho PRONTO e não publicado leva a revisar ESSE rascunho, nunca a um anúncio novo", () => {
  const b = blocoPrincipalDono({
    rascunho: { id: "r9", pct: 100, pronto: true, itens: itens.map((i) => ({ ...i, ok: true })), foto: "https://x/capa.webp" },
    decisoes: [],
    temAnuncio: false,
    fotoAnuncio: null,
    checklist: checklistProprietario(fatosDono({ imoveis: 1, rascunhoComDados: true, rascunhoComFotos: true, rascunhoComValor: true })),
  });
  assert.equal(b.titulo, "Publique seu anúncio");
  assert.equal(b.botao.href, "/dashboard/imoveis/novo?draft=r9&etapa=revisao");
  assert.notEqual(b.botao.href, "/dashboard/imoveis/novo");
  assert.notEqual(b.tipo, "primeiro_anuncio");
});

test("E218-A: com anúncio publicado o guia some (decisão ou em dia), e o modo dono nunca tem dois guias", () => {
  const ativado = checklistProprietario(fatosDono({ imoveis: 1, imoveisAtivos: 1 }));
  assert.equal(ativado.ativado, true);
  assert.equal(blocoPrincipalDono({ rascunho: null, decisoes: [], temAnuncio: true, fotoAnuncio: null, checklist: ativado }).tipo, "em_dia");
  assert.equal(blocoPrincipalDono({ rascunho: null, decisoes: [dec("a")], temAnuncio: true, fotoAnuncio: null, checklist: ativado }).tipo, "decisao");
  const ler = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
  const visao = ler("../../app/(dashboard)/dashboard/visao-geral-client.tsx");
  // O modo dono só renderiza o InicioDono (sem ChecklistAtivacaoBloco do proprietário ao lado)...
  const inicioRamo = visao.indexOf('if (mode === "owner" && !demo && inicioDono)');
  const ramoDono = visao.slice(inicioRamo, visao.indexOf("\n  }", inicioRamo)).replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(ramoDono, /ChecklistAtivacaoBloco|checklist=/);
  // ...e o morador/parceiro seguem com o deles (E167, #1392).
  assert.match(visao, /const blocosMorador = checklists\.filter\(\(c\) => c\.papel !== "proprietario"\)/);
  const inicio = ler("../../components/painel/inicio-dono.tsx");
  assert.doesNotMatch(fonteSemComentarios(inicio), /ChecklistAtivacaoBloco/);
  // O servidor monta os passos do bloco a partir do guia do dono (fonte única).
  const pagina = ler("../../app/(dashboard)/dashboard/inicio-dados.tsx");
  assert.match(pagina, /checklist: checklists\.find\(\(c\) => c\.papel === "proprietario"\) \?\? null/);
});

test("E494: o passo que leva ao MESMO lugar do botão não é atalho (só estado); os outros seguem com o link", () => {
  const b = blocoPrincipalDono({ rascunho: { id: "r1", pct: 30, pronto: false, itens: [
    { label: "Fotos", ok: true, href: "/dashboard/imoveis/novo?draft=r1&etapa=fotos" },
    { label: "Endereço", ok: false, href: "/dashboard/imoveis/novo?draft=r1&etapa=endereco" },
    { label: "Detalhes", ok: false, href: "/dashboard/imoveis/novo?draft=r1&etapa=detalhes" },
  ], foto: null, retomar: "/dashboard/imoveis/novo?draft=r1&etapa=endereco" }, decisoes: [], temAnuncio: false, fotoAnuncio: null });
  assert.equal(b.botao.href, "/dashboard/imoveis/novo?draft=r1&etapa=endereco");
  const por = Object.fromEntries(b.passos.map((p) => [p.rotulo, p.href]));
  assert.equal(por["Endereço"], null, "Endereço = Continuar de onde parou: sem link próprio");
  assert.equal(por["Fotos"], "/dashboard/imoveis/novo?draft=r1&etapa=fotos");
  assert.equal(por["Detalhes"], "/dashboard/imoveis/novo?draft=r1&etapa=detalhes");
  // Nenhum passo de nenhum bloco repete o destino do botão.
  for (const p of b.passos) assert.notEqual(p.href, b.botao.href);
});

test("E494: a tela desenha o passo sem link como estado (sem seta), e o resto como atalho", () => {
  const tela = readFileSync(new URL("../../components/painel/inicio-dono.tsx", import.meta.url), "utf8");
  assert.match(tela, /p\.href \? \(/);
  assert.match(tela, /data-testid="inicio-dono-passo-atual"/);
});

test("E1391 D6: a Peça na Viva do morador segue com a ação dele (Publicar pedido de moradia), separada da do dono", async () => {
  const mod = await import("./inicio-dono.ts");
  const m = (mod as Record<string, unknown>).PECA_NA_VIVA_MORADOR as typeof PECA_NA_VIVA | undefined;
  assert.ok(m, "falta PECA_NA_VIVA_MORADOR");
  assert.equal(m.principal.rotulo, "Publicar pedido de moradia");
  assert.equal(m.principal.href, "/pedidos/novo");
  assert.equal(m.secundario.href, "/dashboard/servicos");
  const v = readFileSync("src/app/(dashboard)/dashboard/visao-geral-client.tsx", "utf8");
  const corpo = v.slice(v.indexOf("export function PecaNaVivaMorador"));
  assert.match(corpo.slice(0, 1500), /PECA_NA_VIVA_MORADOR\.principal\.href/);
});
