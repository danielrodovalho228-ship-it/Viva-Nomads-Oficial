/*
  Página nova do anúncio, grupo 6 da fidelidade a 390: «Avaliações», «Sobre o proprietário», «Outros imóveis» e a barra
  de baixo, pela medida por bloco (decisão do coordenador de 18/12, opção A).
   • As peças são as da página de hoje (AvaliacoesExemplo, OwnerCard, ImoveisParecidos, BarraFixaCelular), ajustadas por
     fora e só no celular (max-md:); a 1280 não muda.
   • Com zona, os dados do exemplo tapam-se como dados (as avaliações, o perfil, os parecidos, o preço) e as marcas do
     exemplo como regra (o selo e o aviso, a mensagem sem botão, a faixa da barra e a saída para os imóveis reais).
   • As cercas que ficam debaixo das zonas têm trava aqui: o contacto nunca se troca, o exemplo não pede, e a promessa
     nova do mockup («Fazer uma pergunta», CAF) não entra.
  Roda: node --test src/lib/anuncio/pagina-nova-grupo6.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { EA } from "./anuncio-novo-estilo.ts";
import { BLOCOS_APROVADOS, NOTAS_DE_DESENHO, RAZOES_DA_PAGINA, ZONAS_DA_REFERENCIA } from "./blocos-do-anuncio.ts";
import { AVISO_EXEMPLO, FAIXA_ANUNCIO_EXEMPLO, SELO_EXEMPLO } from "../../config/exemplo-proprietarios.ts";

const ler = (f: string) => fonteSemComentarios(readFileSync(new URL(f, import.meta.url), "utf8"));
const PAGINA = ler("../../components/anuncio-novo/anuncio-novo.tsx");
const RESERVA = ler("../../components/anuncio-novo/reserva.tsx");
const ANTIGA = ler("../../app/(public)/imoveis/[id]/property-detail.tsx");
const AVAL = ler("../../components/property/avaliacoes-exemplo.tsx");
const DONO = ler("../../components/property/owner-card.tsx");
const PARECIDOS = ler("../../components/property/imoveis-parecidos.tsx");
const BARRA = ler("../../components/property/barra-fixa-celular.tsx");
const SELO = ler("../../components/property/selo-exemplo.tsx");
const COMO = ler("../../components/avaliacoes/como-funcionam-avaliacoes.tsx");
const TAPAR = /const tapar = zona \? \{ "data-fidelidade": "tapar", "data-fidelidade-tipo": zona\.tipo, "data-fidelidade-razao": zona\.razao \} : \{\};/;
const TAPAR_REGRA =
  /const taparRegra = zonaRegra \? \{ "data-fidelidade": "tapar", "data-fidelidade-tipo": zonaRegra\.tipo, "data-fidelidade-razao": zonaRegra\.razao \} : \{\};/;
const Z = "\\{ tipo: string; razao: string \\}";
const conta = (fonte: string, s: string) => fonte.split(s).length - 1;

test("G6-1: a página nova passa as zonas às quatro peças, dentro do estilo de cada uma; a de hoje não", () => {
  assert.match(
    PAGINA,
    /<section className=\{EA\.cartao\} id="avaliacoes" data-bloco="avaliacoes">\s*<div className=\{EA\.avaliacoes\}>\s*\{avaliacoesExemplo\.length > 0 \? <AvaliacoesExemplo avaliacoes=\{avaliacoesExemplo\} zona=\{RAZOES_DA_PAGINA\.avaliacoes\} zonaRegra=\{RAZOES_DA_PAGINA\.avaliacoesExemplo\} \/> : <Reviews property=\{property\} notaPublica=\{textoNotaPublica\(property\)\} \/>\}\s*<\/div>\s*<\/section>/,
  );
  assert.match(
    PAGINA,
    /<section className=\{EA\.cartao\} id="proprietario" data-bloco="proprietario">\s*<div className=\{EA\.proprietario\}>\s*<ProprietarioDoAnuncio proprietario=\{dados\.proprietario\} documentoImovel=\{dados\.documentoImovel\} taxaManutencao=\{dados\.exibicao59\?\.taxaManutencao \?\? null\} zona=\{RAZOES_DA_PAGINA\.proprietario\} zonaRegra=\{RAZOES_DA_PAGINA\.proprietarioExemplo\} \/>\s*<\/div>\s*<\/section>/,
  );
  assert.match(
    PAGINA,
    /<section id="outros" data-bloco="outros" className=\{EA\.outros\}>\s*<ImoveisParecidos imoveis=\{dados\.similar\} titulo=\{dados\.tituloOutros\} zona=\{RAZOES_DA_PAGINA\.outros\} \/>\s*<\/section>/,
  );
  assert.match(RESERVA, /<OwnerCard property=\{property\} proprietario=\{proprietario\} documentoImovel=\{documentoImovel\} taxaManutencao=\{taxaManutencao\} onMensagem=\{exemplo \? undefined : pedido\.abrirPergunta\} zona=\{zona\} zonaRegra=\{zonaRegra\} \/>/);
  assert.match(
    RESERVA,
    /<div className=\{EA\.barraCelular\} data-bloco="barra">\s*<BarraFixaCelular key=\{property\.id\} onSolicitar=\{pedido\.abrirSolicitacao\} haReal=\{haReal\} barra=\{barra\} pending=\{pedido\.pending !== null\} bloqueio=\{testeVisitante \? FAIXA_TESTE_VISITANTE : undefined\} aguardando=\{aguardandoPerfil\} zona=\{RAZOES_DA_PAGINA\.barra\} zonaRegra=\{RAZOES_DA_PAGINA\.barraExemplo\} \/>\s*<\/div>/,
  );
  assert.doesNotMatch(ANTIGA, /<(AvaliacoesExemplo|OwnerCard|ImoveisParecidos|BarraFixaCelular)\b[^>]*\bzona(Regra)?=/);
});

test("G6-2: Avaliações — os dados de cada avaliação e a média tapam-se como dados; o selo, o aviso e o «Escrever» como regra; o texto mede-se", () => {
  assert.match(AVAL, new RegExp(`export function AvaliacoesExemplo\\(\\{ avaliacoes, zona, zonaRegra \\}: \\{ avaliacoes: AvaliacaoExemplo\\[\\]; zona\\?: ${Z}; zonaRegra\\?: ${Z} \\}\\)`));
  assert.match(AVAL, new RegExp(`function CartaoAvaliacao\\(\\{ a, zona \\}: \\{ a: AvaliacaoExemplo; zona\\?: ${Z} \\}\\)`));
  assert.equal((AVAL.match(new RegExp(TAPAR.source, "g")) ?? []).length, 2, "o tapar no cartão e na secção");
  assert.match(AVAL, TAPAR_REGRA);
  assert.match(AVAL, /<div className="flex items-center gap-3" \{\.\.\.tapar\}>/);
  assert.match(AVAL, /<p className="mt-3 font-semibold text-ink" \{\.\.\.tapar\}>\{a\.titulo\}<\/p>/);
  assert.match(AVAL, /<p className="mt-1 text-sm text-muted" data-testid="avaliacao-texto">/);
  assert.match(AVAL, /<div className="mt-3 rounded-xl bg-sage-100 p-3" data-testid="avaliacao-resposta" \{\.\.\.tapar\}>/);
  assert.match(AVAL, /<span className="inline-flex items-center gap-1 text-base font-semibold text-forest" \{\.\.\.tapar\}>/);
  assert.equal(conta(AVAL, "{...tapar}"), 4);
  // As marcas do exemplo ficam (prompt 9: sempre com o selo e o aviso), tapadas como regra.
  assert.match(AVAL, /<SeloExemplo zona=\{zonaRegra\} \/>\s*<ComoFuncionamAvaliacoes zona=\{zonaRegra\} \/>/);
  assert.match(AVAL, /<p className="mt-2 text-sm text-muted" \{\.\.\.taparRegra\}>\{AVISO_EXEMPLO\}<\/p>/);
  assert.match(AVAL, /<div className="mt-4" \{\.\.\.taparRegra\}>[\s\S]*?disabled[\s\S]*?Disponível após uma estadia verificada\.\s*<\/p>\s*<\/div>/);
  assert.equal(conta(AVAL, "{...taparRegra}"), 2);
  assert.match(AVAL, /<GradeExemplo avaliacoes=\{aVista\} zona=\{zona\} \/>/);
  assert.match(AVAL, /<GradeExemplo avaliacoes=\{resto\} zona=\{zona\} \/>/);
  assert.equal(AVISO_EXEMPLO, "Anúncio de exemplo: nos anúncios reais estes dados vêm do perfil e das estadias verificadas.");
  assert.equal(SELO_EXEMPLO, "Anúncio de exemplo");
  for (const [nome, f] of [["SeloExemplo", SELO], ["ComoFuncionamAvaliacoes", COMO]] as const) {
    assert.match(f, TAPAR, nome);
    assert.equal(conta(f, "{...tapar}"), 1, nome);
  }
  assert.match(SELO, new RegExp(`export function SeloExemplo\\(\\{ className = "", zona \\}: \\{ className\\?: string; zona\\?: ${Z} \\}\\)`));
  assert.match(SELO, /data-testid="selo-exemplo"\s*\{\.\.\.tapar\}/);
  assert.match(COMO, new RegExp(`export function ComoFuncionamAvaliacoes\\(\\{ zona \\}: \\{ zona\\?: ${Z} \\} = \\{\\}\\)`));
  assert.match(COMO, /data-testid="avaliacoes-como-funcionam"\s*\{\.\.\.tapar\}/);
});

test("G6-3: Sobre o proprietário — o perfil tapa-se como dados, as marcas do exemplo como regra; a frase e o «Ver perfil completo» medem-se", () => {
  assert.match(DONO, new RegExp(`zona\\?: ${Z};`));
  assert.match(DONO, new RegExp(`zonaRegra\\?: ${Z};`));
  assert.match(DONO, /documentoImovel = null,\s*zona,\s*zonaRegra,\s*\}: \{/);
  assert.match(DONO, TAPAR);
  assert.match(DONO, TAPAR_REGRA);
  assert.match(DONO, /\{exemplo && <SeloExemplo zona=\{zonaRegra\} \/>\}/);
  assert.match(DONO, /<p className="mt-2 text-sm text-muted" data-testid="proprietario-exemplo" \{\.\.\.taparRegra\}>/);
  assert.match(DONO, /<div className="flex flex-col items-center rounded-xl bg-surface-2 p-4 text-center" \{\.\.\.tapar\}>/);
  assert.match(DONO, /\{d\.tempoNaViva && \(\s*<div \{\.\.\.tapar\}>/);
  assert.match(DONO, /<p className="mt-3 text-sm font-semibold text-ink" data-testid="proprietario-resumo" \{\.\.\.tapar\}>/);
  assert.match(DONO, /<ul className="mt-3 grid gap-2 text-sm text-ink" \{\.\.\.tapar\}>/);
  assert.match(DONO, /<p className="mt-3 inline-flex items-center gap-2 rounded-full bg-sage-100 px-3 py-2 text-xs font-medium text-forest" \{\.\.\.tapar\}>/);
  assert.equal(conta(DONO, "{...tapar}"), 5);
  assert.match(DONO, /<p role="status" data-testid="mensagem-demo" className="mt-3 rounded-xl bg-sage-100 p-3 text-sm text-ink" \{\.\.\.taparRegra\}>/);
  assert.equal(conta(DONO, "{...taparRegra}"), 2);
  // O que se mede fica sem tapar.
  assert.match(DONO, /\{d\.bio && <p className="mt-4 text-sm leading-relaxed text-muted" data-testid="proprietario-bio">\{d\.bio\}<\/p>\}/);
  assert.match(DONO, /<div className="mt-4 grid gap-2 sm:grid-cols-2" data-testid="proprietario-botoes">/);
  assert.match(DONO, /<Link href=\{d\.perfilHref\} data-testid="proprietario-perfil" className=\{buttonClasses\(\{ variant: "secondary", size: "md", className: "w-full" \}\)\}>/);
  // ProprietarioDoAnuncio leva as zonas da página ao cartão.
  assert.match(RESERVA, new RegExp(`zona\\?: ${Z};\\s*zonaRegra\\?: ${Z};`));
});

test("G6-4: a cerca do contacto e a promessa nova do mockup — debaixo da zona de regra, o texto da página fica travado aqui", () => {
  assert.match(
    DONO,
    /Este é um anúncio de exemplo: aqui não há botão de mensagem\. Nos anúncios reais, a conversa acontece\s+pelo chat da Viva; telefone, e-mail e redes sociais nunca são trocados\./,
  );
  assert.match(DONO, /const podeMensagem = !exemplo && !!onMensagem;/);
  for (const [nome, f] of [["anuncio-novo", PAGINA], ["reserva", RESERVA], ["owner-card", DONO]] as const) {
    assert.doesNotMatch(f, /Fazer uma pergunta/, `${nome}: o botão do mockup não entra`);
    assert.doesNotMatch(f, /\bCAF\b/, `${nome}: a promessa da CAF é conteúdo, fica nas Dúvidas`);
  }
});

test("G6-5: Outros imóveis — os parecidos tapam-se como dados; o título mede-se", () => {
  assert.match(PARECIDOS, new RegExp(`export function ImoveisParecidos\\(\\{ imoveis, titulo = "Imóveis parecidos", zona \\}: \\{ imoveis: Property\\[\\]; [\\s\\S]*?titulo\\?: string; zona\\?: ${Z} \\}\\)`));
  assert.match(PARECIDOS, TAPAR);
  assert.match(PARECIDOS, /<div className="mt-6 grid auto-rows-fr grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-6 sm:gap-y-8 lg:grid-cols-4" \{\.\.\.tapar\}>/);
  assert.equal(conta(PARECIDOS, "{...tapar}"), 1);
});

test("G6-6: a barra — o preço tapa-se como dados, a faixa e a saída do exemplo como regra; o exemplo nunca pede", () => {
  assert.match(BARRA, new RegExp(`zona\\?: ${Z};\\s*zonaRegra\\?: ${Z};`));
  assert.match(BARRA, TAPAR);
  assert.match(BARRA, TAPAR_REGRA);
  assert.match(BARRA, /<p data-testid="barra-demo" className="text-xs leading-snug text-muted" \{\.\.\.taparRegra\}>\s*\{FAIXA_ANUNCIO_EXEMPLO\}/);
  assert.match(BARRA, /data-testid="barra-total"[\s\S]{0,300}?className="flex min-h-11 min-w-0 flex-1 flex-col justify-center"\s*\{\.\.\.tapar\}/);
  assert.match(BARRA, /haReal && <div className="mt-1 flex items-center gap-4" \{\.\.\.taparRegra\}>/);
  assert.equal(conta(BARRA, "{...tapar}"), 1);
  assert.equal(conta(BARRA, "{...taparRegra}"), 2);
  // A cerca: no exemplo, o ramo da demonstração não tem o botão do pedido, só a saída para os imóveis reais.
  const demo = BARRA.slice(BARRA.indexOf("{barra.demonstracao ? ("), BARRA.indexOf(") : (", BARRA.indexOf("{barra.demonstracao ? (")));
  assert.ok(demo.length > 0);
  assert.doesNotMatch(demo, /barra-solicitar|onSolicitar/);
  assert.match(demo, /barra-ver-reais/);
  assert.equal(FAIXA_ANUNCIO_EXEMPLO, "Anúncio de exemplo: aqui não dá para pedir, escrever nem agendar. Veja como funciona e escolha um imóvel real.");
  for (const [nome, f] of [["anuncio-novo", PAGINA], ["reserva", RESERVA], ["barra", BARRA]] as const)
    assert.doesNotMatch(f, /não custa nada|não é contrato/, `${nome}: a frase do pedido do mockup não entra`);
});

test("G6-7: o desenho das quatro peças a 390, travado inteiro; a 1280 não muda (só max-md:); o quadro do lab reserva a barra", () => {
  for (const k of ["avaliacoes", "proprietario", "outros", "barraCelular"] as const)
    assert.ok(EA[k].split(/\s+/).every((c) => c.startsWith("max-md:")), `${k}: a 1280 não muda`);
  const T =
    "max-md:[&_h2]:mb-[8px] max-md:[&_h2]:pb-0 max-md:[&_h2]:text-[16.5px] max-md:[&_h2]:font-[800] max-md:[&_h2]:leading-[normal] max-md:[&_h2]:tracking-normal max-md:[&_h2]:text-[#17323f]";
  assert.equal(
    EA.avaliacoes,
    `${T} max-md:[&_h2>span]:text-[16.5px] max-md:[&_h2>span]:font-[800] max-md:[&_[data-testid=avaliacao-exemplo]]:rounded-none max-md:[&_[data-testid=avaliacao-exemplo]]:border-0 max-md:[&_[data-testid=avaliacao-exemplo]]:border-b max-md:[&_[data-testid=avaliacao-exemplo]]:border-[#eef3f4] max-md:[&_[data-testid=avaliacao-exemplo]]:px-0 max-md:[&_[data-testid=avaliacao-exemplo]]:py-[10px] max-md:[&_[data-testid=avaliacao-exemplo]>div:first-child>span:first-child]:hidden max-md:[&_[data-testid=avaliacao-texto]]:leading-[1.55] max-md:[&_[data-testid=avaliacao-texto]]:text-[#3d5563] max-md:[&_[data-testid=avaliacao-resposta]]:mt-[6px] max-md:[&_[data-testid=avaliacao-resposta]]:rounded-none max-md:[&_[data-testid=avaliacao-resposta]]:bg-transparent max-md:[&_[data-testid=avaliacao-resposta]]:p-0`,
  );
  assert.equal(
    EA.proprietario,
    `${T} max-md:[&_[data-testid=proprietario-bio]]:leading-[1.55] max-md:[&_[data-testid=proprietario-bio]]:text-[#3d5563] max-md:[&_[data-testid=proprietario-botoes]]:mt-[9px] max-md:[&_[data-testid=proprietario-perfil]]:justify-start max-md:[&_[data-testid=proprietario-perfil]]:border-0 max-md:[&_[data-testid=proprietario-perfil]]:bg-transparent max-md:[&_[data-testid=proprietario-perfil]]:px-0 max-md:[&_[data-testid=proprietario-perfil]]:text-[13.5px] max-md:[&_[data-testid=proprietario-perfil]]:font-[800] max-md:[&_[data-testid=proprietario-perfil]]:text-[#0a5c63]`,
  );
  assert.equal(
    EA.outros,
    "max-md:[&>section]:mt-0 max-md:[&>section]:rounded-[18px] max-md:[&>section]:border max-md:[&>section]:border-[#e0e9ec] max-md:[&>section]:bg-white max-md:[&>section]:p-[15px] max-md:[&>section]:shadow-[0_2px_8px_rgba(23,50,63,.05)] max-md:[&>section>h2]:mb-[8px] max-md:[&>section>h2]:pb-0 max-md:[&>section>h2]:text-[16.5px] max-md:[&>section>h2]:font-[800] max-md:[&>section>h2]:leading-[normal] max-md:[&>section>h2]:tracking-normal max-md:[&>section>h2]:text-[#17323f] max-md:[&>section>h2+div]:mt-0",
  );
  assert.equal(
    EA.barraCelular,
    "max-md:[&_[data-testid=barra-fixa-imovel]]:border-[#e0e9ec] max-md:[&_[data-testid=barra-fixa-imovel]]:px-[14px] max-md:[&_[data-testid=barra-fixa-imovel]]:pb-[18px] max-md:[&_[data-testid=barra-fixa-imovel]]:pt-[12px] max-md:[&_[data-testid=barra-preco-mes]]:text-[16px] max-md:[&_[data-testid=barra-preco-mes]]:font-[800]",
  );
  // O quadro do lab (só o laboratório): por baixo do conteúdo, a altura da barra fixa e 18 px, para a barra ficar a 28 px
  // do último cartão, como no .scr do mockup (o ecrã do lab é o quadro + 40 px, e a barra fica acima das abas, 61 px).
  assert.equal(EA.prototipo390, "mx-auto w-[390px] bg-[#f4f7f8] pb-[calc(var(--altura-barra-fixa,9.5rem)+18px)]");
  assert.equal(EA.moldura, "mx-auto max-w-[1120px] px-[14px] pb-[30px] pt-[22px] text-[#173a3d] md:px-[26px]", "a página não muda: só o quadro do lab");
});

test("G6-8: as zonas do grupo 6 (cerca 3), só a 390, e a aprovação (cerca 5); o Nível fica de fora", () => {
  const tipos = Object.fromEntries(
    (["avaliacoes", "avaliacoesExemplo", "proprietario", "proprietarioExemplo", "outros", "barra", "barraExemplo"] as const).map((k) => [k, RAZOES_DA_PAGINA[k].tipo]),
  );
  assert.deepEqual(tipos, { avaliacoes: "dados", avaliacoesExemplo: "regra", proprietario: "dados", proprietarioExemplo: "regra", outros: "dados", barra: "dados", barraExemplo: "regra" });
  assert.match(RAZOES_DA_PAGINA.proprietarioExemplo.razao, /nunca são trocados/);
  assert.match(RAZOES_DA_PAGINA.barraExemplo.razao, /não se pede/);
  const g6 = ["avaliacoes", "proprietario", "outros", "barra"];
  assert.deepEqual(
    ZONAS_DA_REFERENCIA.filter((z) => g6.includes(z.bloco)).map((z) => [z.bloco, z.tipo, z.trecho, !!z.linha, z.larguras]),
    [
      ["avaliacoes", "dados", "mar. 2026", false, [390]],
      ["avaliacoes", "dados", "Que bom que a mudança", false, [390]],
      ["avaliacoes", "dados", "out. 2025", false, [390]],
      ["avaliacoes", "regra", "Ver todas as avaliações", true, [390]],
      ["avaliacoes", "regra", "Avaliações de estadias verificadas", false, [390]],
      ["proprietario", "dados", "Uberlândia (MG)", false, [390]],
      ["proprietario", "dados", "5 imóveis na Viva", false, [390]],
      ["proprietario", "dados", "E-mail confirmado", false, [390]],
      ["proprietario", "dados", "Tempo na Viva", false, [390]],
      ["proprietario", "regra", "Fazer uma pergunta", true, [390]],
      ["proprietario", "regra", "Só com sessão iniciada", false, [390]],
      ["outros", "dados", "Santa Mônica", true, [390]],
      ["outros", "dados", "Tibery", true, [390]],
      ["barra", "dados", "R$ 4.100/mês", false, [390]],
      ["barra", "regra", "Enviar o pedido", false, [390]],
      ["barra", "regra", "Pedir para morar", false, [390]],
    ],
  );
  assert.deepEqual(BLOCOS_APROVADOS[390], [
    "faixa", "galeria", "cabeca", "sobre", "destaques", "localizacao", "caminho", "incluso", "trabalho", "regras", "bom-saber", "privacidade",
    "avaliacoes", "proprietario", "outros", "barra",
  ]);
  assert.ok(!BLOCOS_APROVADOS[390].includes("nivel"), "o Nível espera a decisão do coordenador");
  assert.deepEqual(BLOCOS_APROVADOS[1280], []);
});

test("G6-9: as zonas gravadas no referencia-390.json batem com o código para os quatro blocos", () => {
  const json = JSON.parse(readFileSync(new URL("../../../docs/capturas/anuncio-novo/referencia-390.json", import.meta.url), "utf8")) as {
    zonasDaReferencia: { bloco: string; tipo: string; trecho: string }[];
  };
  const dos = (b: string) => ["avaliacoes", "proprietario", "outros", "barra"].includes(b);
  assert.deepEqual(
    json.zonasDaReferencia.filter((z) => dos(z.bloco)).map((z) => [z.bloco, z.tipo, z.trecho]),
    [...NOTAS_DE_DESENHO, ...ZONAS_DA_REFERENCIA].filter((z) => dos(z.bloco) && z.larguras.includes(390)).map((z) => [z.bloco, z.tipo, z.trecho]),
  );
});
