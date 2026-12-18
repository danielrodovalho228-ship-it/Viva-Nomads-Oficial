/*
  E1454 fatia 1 — a página do anúncio igual ao mockup aprovado (celular e computador), prova de RENDERIZAÇÃO dos .tsx
  reais (harness da casa: só as bordas — next/link, next/image, ícones lucide — são dublês):
   • R1 ícones novos do "Tem" (mobiliado, máquina de lavar, cozinha, ar-condicionado, churrasqueira) e da "Privacidade";
   • R2 "Regras da estadia" num bloco único e completo; o "Bom saber" sem regras e sem "Sem regras informadas ainda";
   • R3 composição de custos aberta + tempo de resposta (relógio) junto ao preço;
   • R4 mapa da zona com o círculo tracejado e a legenda;
   • R5 partilhar e coração sobre a galeria também no computador;
   • R6 "Outros imóveis em {cidade}" no fim; "Disponível a partir de" no topo da Disponibilidade.
  Roda: node --test src/components/property/e1454-fatia1.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, type JSX } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SAMPLE_PROPERTIES } from "../../lib/properties.ts";
import type { Property } from "../../lib/types.ts";

register("./e1454-render-harness/loader.mjs", import.meta.url);

const { StayRules } = await import("./stay-rules.tsx");
const { BomSaber } = await import("./bom-saber.tsx");
const { AmenitiesGrid } = await import("./amenities-grid.tsx");
const { PrivacidadeAcesso } = await import("./privacidade-acesso.tsx");
const { ComposicaoCustos } = await import("./composicao-custos.tsx");
const { MapaZona } = await import("./mapa-zona.tsx");
const { PropertyGallery } = await import("../property-gallery.tsx");

type C = (p: Record<string, unknown>) => JSX.Element | null;
const r = (C: unknown, p: Record<string, unknown>) => renderToStaticMarkup(h(C as C, p));
const ler = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
const PAGINA = ler("../../app/(public)/imoveis/[id]/property-detail.tsx");
// Asserção alterada (página nova do anúncio, fatia 3): a leitura dos dados saiu da page.tsx para lib/data/dados-do-anuncio.ts, a função partilhada pelas duas páginas; a trava lê as duas.
const ROTA = (ler("../../app/(public)/imoveis/[id]/page.tsx") + ler("../../lib/data/dados-do-anuncio.ts"));
const ube003 = SAMPLE_PROPERTIES.find((p) => p.id === "ube-003")!;
const com = (o: Partial<Property>): Property => ({ ...ube003, ...o }) as Property;
const texto = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\s+/g, " ");

test("R1: o 'Tem' desenha os ícones novos do mockup; o que não tem desenho novo segue com o de sempre", () => {
  const html = r(AmenitiesGrid, { property: com({ amenities: ["Mobiliado completo", "Máquina de lavar", "Cozinha equipada", "Ar-condicionado", "Churrasqueira", "Vaga de garagem"] }) });
  for (const n of ["mobiliado", "maquina-lavar", "cozinha", "ar-condicionado", "churrasqueira"])
    assert.match(html, new RegExp(`data-icone="mockup-${n}"`), `falta o ícone novo ${n}`);
  // Só os itens (o título da categoria "Conforto" continua com o seu ícone).
  const itens = [...html.matchAll(/<li[^>]*data-testid="comodidade-item"[^>]*>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
  assert.ok(itens.length >= 6);
  for (const it of itens.filter((x) => /Mobiliado|Máquina|Cozinha|Ar-condicionado|Churrasqueira/.test(x)))
    assert.doesNotMatch(it, /data-icone="(Sofa|WashingMachine|CookingPot|AirVent|Flame)"/, `ícone antigo ainda no item: ${it}`);
  assert.ok(itens.some((x) => /Vaga de garagem/.test(x) && /data-icone="Car"/.test(x)), "o que não tem desenho novo segue com o de sempre");
});

test("R1: a 'Privacidade' desenha os ícones novos (sem câmeras, câmeras externas, chave)", () => {
  const html = r(PrivacidadeAcesso, { privacidade: ube003.privacidade, tipoEntrada: null });
  assert.match(html, /data-testid="bloco-privacidade"/);
  for (const n of ["sem-cameras", "cameras-externas", "chave"]) assert.match(html, new RegExp(`data-icone="mockup-${n}"`), n);
  assert.doesNotMatch(html, /data-icone="(VideoOff|Camera|KeyRound)"/);
});

test("R2: Regras da estadia num bloco único e completo (rótulo curto + valor)", () => {
  const html = r(StayRules, {
    property: com({ petsAllowed: true, petsRegras: undefined, childrenAllowed: true, regrasCasa: { silencio: { inicio: "22:00", fim: "07:00" } } } as Partial<Property>),
  });
  const t = texto(html);
  for (const par of ["Duração De 60 a 180 dias", "Pets Aceita", "Crianças Aceita", "Silêncio Das 22h às 7h"]) assert.ok(t.includes(par), `falta «${par}» em: ${t}`);
  assert.match(html, /data-testid="regras-casa-lista"/);
  assert.doesNotMatch(html, /caucao-lista|Caução e pagamento/, "a caução mudou-se para o Bom saber");
});

test("R2: Bom saber sem regras, sem 'Sem regras informadas ainda', 1º tema Caução e pagamento", () => {
  for (const p of SAMPLE_PROPERTIES) {
    const html = r(BomSaber, { property: p });
    assert.doesNotMatch(html, /Sem regras informadas ainda|regra-casa-|bom-saber-regras/, p.id);
    const temas = [...html.matchAll(/data-testid="bom-saber-(\w+)"/g)].map((m) => m[1]);
    assert.deepEqual(temas, ["caucao", "cancelamento", "seguranca", "manutencao"], p.id);
    assert.ok(texto(html).includes("A plataforma conecta, confere a documentação do imóvel e registra a negociação, mas nunca recebe o dinheiro."), p.id);
  }
});

test("R3: composição de custos aberta, com os rótulos do mockup e o relógio da resposta", () => {
  // Asserção alterada (A20, 16/12): "Total por 2 meses (estadia mínima) R$ 8.200" passa a "Valor por 2 meses R$ 8.200
  // aprox." e, logo por baixo, "Total da estadia, com as limpezas R$ 8.700 aprox." (preparo 250 + saída 250).
  const html = r(ComposicaoCustos, {
    property: com({ monthlyPrice: 3600, condoFee: 300, utilitiesMode: "fixed", utilitiesEstimate: 200, prepFee: 250, minPeriodDays: 60, limpezaEstadia: undefined }),
    resposta: "Lúcia costuma responder em até 12 horas",
  });
  const t = texto(html);
  for (const s of ["Aluguel R$ 3.600", "Condomínio R$ 300", "Contas (valor fixo por mês) R$ 200", "R$ 4.100 /mês, o total", "Valor por 2 meses R$ 8.200 aprox.", "Total da estadia, com as limpezas R$ 8.700 aprox.", "Limpeza de preparo (uma vez só, fora do mês) R$ 250", "Caução (devolvida na saída)", "Taxa da Viva Paga pelo proprietário", "Todos os custos à vista na hora de contratar."])
    assert.ok(t.includes(s), `falta «${s}» em: ${t}`);
  assert.match(html, /data-testid="resposta-junto-preco"[\s\S]*data-icone="mockup-relogio"[\s\S]*Lúcia costuma responder em até 12 horas/);
  assert.doesNotMatch(r(ComposicaoCustos, { property: ube003, resposta: null }), /resposta-junto-preco/, "sem dado real, sem linha");
});

test("R3: na página, a composição fica logo depois das pílulas no celular e o cartão do computador leva a resposta", () => {
  const iPilulas = PAGINA.indexOf("<SelosAnuncio");
  const iComp = PAGINA.indexOf("<ComposicaoCustos");
  assert.ok(iPilulas > 0 && iComp > iPilulas && iComp < PAGINA.indexOf("<PropertyTags"), "composição logo depois das pílulas");
  assert.match(PAGINA, /<ComposicaoCustos property=\{property\} resposta=\{resposta\} className="[^"]*lg:hidden"/);
  assert.match(PAGINA, /<PriceCard [^>]*resposta=\{resposta\}/);
  const cartao = ler("./price-card.tsx");
  assert.match(cartao, /data-testid="resposta-junto-preco-cartao"/);
});

test("R4: mapa da zona — círculo tracejado ao centro e a legenda do mockup, sem coordenada", () => {
  const html = r(MapaZona, { bairro: "Tibery" });
  assert.match(html, /<circle cx="160" cy="60" r="34"[^>]*stroke-dasharray="6 5"/);
  assert.ok(html.includes("O círculo é a zona aproximada. O ponto exato nunca aparece."));
  const local = ler("./location-nearby.tsx");
  assert.match(local, /semBase \? \(\s*<MapaZona/);
  assert.match(local, /data-testid="mapa-zona-legenda"/);
});

test("R5: partilhar e coração por cima da galeria também no computador; o topo já não os repete", () => {
  const acoes = h("span", { "data-testid": "acoes-teste" });
  const html = r(PropertyGallery, { photos: ["/a.jpg", "/b.jpg", "/c.jpg", "/d.jpg", "/e.jpg"], title: "T", acoes });
  assert.match(html, /data-testid="galeria-acoes-mosaico"[^>]*><span data-testid="acoes-teste">/);
  assert.match(html, /data-testid="galeria-acoes"/, "o celular continua com os ícones");
  assert.doesNotMatch(PAGINA, /titulo-icones/);
});

test("R6: 'Outros imóveis em {cidade}' no fim; 'Disponível a partir de' no topo da Disponibilidade", () => {
  // O cartão de imóvel puxa as ações do servidor (favoritos): a prova aqui é pela fonte do título.
  assert.match(ler("./imoveis-parecidos.tsx"), /<h2 id="imoveis-parecidos-titulo"[^>]*>\s*\{titulo\}\s*<\/h2>/);
  assert.match(ROTA, /outrosImoveis\(similares, property\)/);
  assert.match(PAGINA, /<ImoveisParecidos imoveis=\{similar\} titulo=\{tituloOutros\} \/>\s*<\/div>\s*\);\s*\}/, "no fim da página");
  // A frase mora logo abaixo do título "Disponibilidade" (depois de "Ver o caminho para morar"), antes do calendário.
  assert.match(PAGINA, /<CaminhoReserva \/>\s*<AvailabilityCalendar[^>]*aposTitulo=\{\s*fraseDisponivel && \(\s*<p[^>]*data-testid="disponivel-a-partir"/, "a frase entra pela vaga debaixo do título");
  const cal = ler("./availability-calendar.tsx");
  assert.match(cal, /Disponibilidade\s*<\/h2>\s*\{aposTitulo\}/, "o calendário põe a vaga logo depois do título");
});
