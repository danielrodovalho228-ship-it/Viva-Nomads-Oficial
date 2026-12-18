/*
  Página nova do anúncio — fatia 3 (mockup pagina-anuncio-ube003-completa-*-17-12, ramo mockups 61b432542; ordem do
  coordenador, 17/12; §38: preparada enquanto a Pista 3 morde o #4857, nasce da main depois da fusão).
  As secções que faltam, na ordem do mockup e pelas peças que já existem (nada se copia, nada se inventa):
  Destaques, O que tem por perto, Ver o caminho para morar, O imóvel e o que está incluso, Espaço de trabalho, Regras
  (com as linhas de hoje), Bom saber, Nível, Privacidade, Avaliações (média só a partir de 5), Sobre o proprietário (o selo
  do documento do imóvel, com a pergunta), Outros imóveis e a barra de baixo do celular. Os dados vêm da MESMA função nas
  duas páginas, sem sessão (a rota nova é estática).
  Roda: node --test src/lib/anuncio/pagina-nova-fatia3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { EA } from "./anuncio-novo-estilo.ts";

const RAIZ = join(import.meta.dirname, "..", "..", "..");
const ler = (rel: string) => fonteSemComentarios(readFileSync(join(RAIZ, rel), "utf8"));
const ROTA = "src/app/(public)/imoveis/[id]";
const ROTA_NOVA = "src/app/(public)/anuncio-novo/[id]";
const PASTA_NOVA = "src/components/anuncio-novo";
const DADOS = "src/lib/data/dados-do-anuncio.ts";

/** A ordem das secções do mockup (computador e celular): os ids das <section> da página nova. */
export const ORDEM_SECOES = [
  "sobre",
  "destaques",
  "localizacao",
  "perto",
  "caminho",
  "disponibilidade",
  "incluso",
  "trabalho",
  "regras",
  "bom-saber",
  "nivel",
  "privacidade",
  "avaliacoes",
  "proprietario",
  "outros",
] as const;

test("as secções aparecem uma vez cada, na ordem do mockup", () => {
  const nova = ler(`${PASTA_NOVA}/anuncio-novo.tsx`);
  let antes = -1;
  for (const id of ORDEM_SECOES) {
    // Só o atributo id (data-testid="…" também contém o texto id="…").
    const achados = nova.match(new RegExp(` id="${id}"`, "g")) ?? [];
    assert.equal(achados.length, 1, `id="${id}" uma vez`);
    const aqui = nova.indexOf(` id="${id}"`);
    assert.ok(aqui > antes, `id="${id}" depois do anterior`);
    antes = aqui;
  }
});

test("cada secção usa a peça que já existe (há uma versão só)", () => {
  const nova = ler(`${PASTA_NOVA}/anuncio-novo.tsx`);
  const pecas: [string, string][] = [
    ["DestaquesImovel", "@/components/property/destaques-imovel"],
    ["LocationNearby", "@/components/property/location-nearby"],
    ["GoogleProximities", "@/components/property/google-proximities"],
    ["CaminhoReserva", "@/components/property/caminho-reserva"],
    ["AmenitiesGrid", "@/components/property/amenities-grid"],
    ["WorkspaceSection", "@/components/property/workspace-section"],
    ["StayRules", "@/components/property/stay-rules"],
    ["BomSaber", "@/components/property/bom-saber"],
    ["NivelImovel", "@/components/niveis/nivel-imovel"],
    ["PadraoMinimoImovel", "@/components/conforto/padrao-minimo-imovel"],
    ["PrivacidadeAcesso", "@/components/property/privacidade-acesso"],
    ["ImoveisParecidos", "@/components/property/imoveis-parecidos"],
  ];
  for (const [peca, de] of pecas) {
    assert.match(nova, new RegExp(`import \\{[^}]*\\b${peca}\\b[^}]*\\} from "${de}";`), `${peca} importado de ${de}`);
    assert.match(nova, new RegExp(`<${peca}\\b`), `<${peca}> montado`);
  }
  // As Regras da estadia: as linhas de hoje (duração, pets, crianças, silêncio) e a frase das Vistorias, num bloco só.
  const regras = nova.slice(nova.indexOf('id="regras"'), nova.indexOf('id="bom-saber"'));
  assert.match(regras, /<StayRules\b/);
  assert.match(regras, /\{FRASE_VISTORIAS\}/);
});

test("os dados vêm da MESMA função nas duas páginas, sem sessão", () => {
  assert.ok(existsSync(join(RAIZ, DADOS)), `${DADOS} existe`);
  const dados = ler(DADOS);
  assert.match(dados, /export async function dadosDoAnuncio\(/);
  assert.doesNotMatch(dados, /cookies\(|headers\(|@\/lib\/supabase\/server"|getUser\(|usuarioDaLeitura/, "nada de sessão");
  for (const fn of ["getPerfilProprietario", "exibicao59DoImovel", "autoresDasAvaliacoes", "linkDeVideoAprovado", "estruturaPublicaDoImovel", "donoEhContaTeste", "documentoDoImovelParaSelo", "outrosImoveis"]) {
    assert.match(dados, new RegExp(`\\b${fn}\\(`), `${fn} lido na função partilhada`);
  }
  const hoje = ler(`${ROTA}/page.tsx`);
  const nova = ler(`${ROTA_NOVA}/page.tsx`);
  for (const [nome, fonte] of [["hoje", hoje], ["nova", nova]] as const) {
    assert.match(fonte, /import \{ dadosDoAnuncio \} from "@\/lib\/data\/dados-do-anuncio";/, `${nome}: importa a função partilhada`);
    assert.match(fonte, /await dadosDoAnuncio\(property\)/, `${nome}: chama a função partilhada`);
  }
  assert.doesNotMatch(hoje, /Promise\.all\(\[/, "a página de hoje já não tem a sua cópia da leitura");
  // Os dois acertos de hoje sobre o anúncio, tal e quais: o vídeo só com o link aprovado pela equipe (E133 d) e os autores
  // das avaliações (Prompt 61-A).
  assert.match(dados, /if \(!linkAprovado\) property\.videoUrl = undefined;/);
  assert.match(dados, /if \(autores\.size && property\.reviews\) property\.reviews = property\.reviews\.map\(\(r\) => \(r\.id && autores\.has\(r\.id\) \? \{ \.\.\.r, \.\.\.autores\.get\(r\.id\) \} : r\)\);/);
});

test("Avaliações: a média só a partir de 5, também no bloco (a regra ganha ao mockup '4,5 · 2')", () => {
  const reviews = ler("src/components/property/reviews.tsx");
  // A página de hoje não muda: sem a prop, o bloco mostra o que mostra hoje.
  assert.match(reviews, /notaPublica\?: string \| null/);
  assert.match(reviews, /notaPublica !== undefined \? notaPublica : /);
  const nova = ler(`${PASTA_NOVA}/anuncio-novo.tsx`);
  const aval = nova.slice(nova.indexOf('id="avaliacoes"'), nova.indexOf('id="proprietario"'));
  assert.match(aval, /<Reviews property=\{property\} notaPublica=\{textoNotaPublica\(property\)\} \/>/);
  assert.match(aval, /<AvaliacoesExemplo /, "o exemplo continua com as suas avaliações de exemplo");
});

test("Sobre o proprietário: o selo do documento do imóvel e 'Fazer uma pergunta' pela mesma janela de hoje", () => {
  const nova = ler(`${PASTA_NOVA}/anuncio-novo.tsx`);
  assert.match(nova, /<ProprietarioDoAnuncio proprietario=\{dados\.proprietario\} documentoImovel=\{dados\.documentoImovel\} taxaManutencao=\{dados\.exibicao59\?\.taxaManutencao \?\? null\} zona=\{RAZOES_DA_PAGINA\.proprietario\} zonaRegra=\{RAZOES_DA_PAGINA\.proprietarioExemplo\} \/>/);
  const reserva = ler(`${PASTA_NOVA}/reserva.tsx`);
  assert.match(reserva, /<OwnerCard property=\{property\} proprietario=\{proprietario\} documentoImovel=\{documentoImovel\} taxaManutencao=\{taxaManutencao\} onMensagem=\{exemplo \? undefined : pedido\.abrirPergunta\} zona=\{zona\} zonaRegra=\{zonaRegra\} \/>/);
  // A pergunta sai da property-detail para a peça partilhada, tal e qual (como a candidatura na fatia 2).
  const hook = ler("src/components/property/pedido-no-anuncio.tsx");
  assert.match(hook, /abrirPergunta/);
  assert.match(hook, /const abrirPergunta = \(\) => \{\n\s*setComposeText\(""\);\n\s*setComposeKind\("duvida"\);/);
  assert.match(hook, /abrirPergunta, pergunta \};/);
  assert.match(reserva, /\{pedido\.pergunta\}/, "a janela da pergunta montada na página nova");
  const hoje = ler(`${ROTA}/property-detail.tsx`);
  assert.match(hoje, /\{pergunta\}/, "a página de hoje monta a mesma janela");
  assert.doesNotMatch(hoje, /setComposeKind\("duvida"\)/, "a página de hoje usa a pergunta da peça partilhada");
});

test("Outros imóveis e a barra de baixo do celular, pelas peças de hoje", () => {
  const nova = ler(`${PASTA_NOVA}/anuncio-novo.tsx`);
  assert.match(nova, /<ImoveisParecidos imoveis=\{dados\.similar\} titulo=\{dados\.tituloOutros\} zona=\{RAZOES_DA_PAGINA\.outros\} \/>/);
  const reserva = ler(`${PASTA_NOVA}/reserva.tsx`);
  assert.match(reserva, /<BarraFixaCelular\b[^>]*onSolicitar=\{pedido\.abrirSolicitacao\}/);
  // Como no mockup, a barra da página nova fica com o preço e o "Pedir para morar": sem a função, nada de "Agendar visita"
  // (um botão sem destino). A página de hoje passa a função e a barra dela não muda.
  assert.doesNotMatch(reserva, /onAgendarVisita/);
  const barra = ler("src/components/property/barra-fixa-celular.tsx");
  assert.match(barra, /onAgendarVisita\?: \(\) => void;/);
  assert.match(barra, /\{onAgendarVisita && \(\s*<button type="button" onClick=\{onAgendarVisita\} data-testid="barra-agendar-visita"/);
  assert.match(ler(`${ROTA}/property-detail.tsx`), /<BarraFixaCelular[\s\S]*?onAgendarVisita=\{\(\) => \{/);
  assert.match(ler(`${PASTA_NOVA}/anuncio-novo.tsx`), /<BarraDoAnuncio haReal=\{haReal\} \/>/);
});

test("a faixa do anúncio de exemplo vem de uma constante, lida pelas duas páginas", () => {
  const cfg = ler("src/config/exemplo-proprietarios.ts");
  assert.match(cfg, /export const FAIXA_ANUNCIO_EXEMPLO = "Anúncio de exemplo: aqui não dá para pedir, escrever nem agendar\. Veja como funciona e escolha um imóvel real\.";/);
  const barra = ler("src/components/property/barra-fixa-celular.tsx");
  assert.doesNotMatch(barra, /Anúncio de exemplo: aqui/, "sem o texto escrito na peça");
  assert.match(barra, /\{FAIXA_ANUNCIO_EXEMPLO\}/);
  assert.match(ler(`${PASTA_NOVA}/anuncio-novo.tsx`), /\{FAIXA_ANUNCIO_EXEMPLO\}/);
});

test("nada do exemplo do mockup entra na página (nomes, bairros, preços e avaliações são do UBE-003)", () => {
  const tudo = ["anuncio-novo.tsx", "reserva.tsx", "pessoal.tsx"].map((f) => ler(`${PASTA_NOVA}/${f}`)).join("\n");
  for (const t of ["Lúcia", "Tibery", "Coworking", "Renata", "Jorge A.", "Santa Mônica", "4.100", "2.900", "3.400", "Quintal amplo"]) {
    assert.ok(!tudo.includes(t), `"${t}" não vem do mockup`);
  }
});

test("as medidas novas do mockup (celular e computador) vivem no ficheiro de estilo da página", () => {
  const medidas: Record<string, string[]> = {
    /* .sub2 (computador) */
    subtitulo: ["text-[12px]", "font-[800]", "uppercase", "tracking-[.06em]", "text-[#0e7c86]"],
    /* .rule */
    linha: ["py-[9px]", "border-b", "border-[#eef3f5]", "text-[14.5px]"],
    /* .acc */
    acordeao: ["py-[11px]", "text-[14.5px]", "font-[700]"],
    /* .chip */
    chip: ["text-[12.5px]", "bg-[#eef4f2]", "border-[#d7e4e7]", "rounded-full", "px-[11px]", "py-[5px]"],
    /* .stars */
    estrelas: ["text-[#b8860b]", "text-[14px]"],
    /* .qbtn */
    pergunta: ["border-[1.5px]", "border-[#0e7c86]", "rounded-[12px]", "p-[12px]", "text-[14.5px]", "font-[800]"],
    /* .simc */
    outro: ["rounded-[12px]", "border-[#e0e9ec]"],
    /* .bb (celular) */
    barra: ["sticky", "bottom-0", "bg-white", "border-t", "border-[#e0e9ec]", "px-[14px]", "pt-[12px]", "md:hidden"],
    /* .bp */
    barraPreco: ["text-[16px]", "font-[800]", "leading-[1.2]"],
    /* .go */
    barraBotao: ["rounded-full", "bg-[#0e7c86]", "px-[18px]", "py-[13px]", "text-[14.5px]", "font-[800]"],
  };
  const ea = EA as Record<string, string>;
  for (const [chave, tokens] of Object.entries(medidas)) {
    assert.equal(typeof ea[chave], "string", `EA.${chave}`);
    const classes = new Set(ea[chave].split(/\s+/));
    for (const t of tokens) assert.ok(classes.has(t), `EA.${chave} tem ${t}`);
  }
});
