/*
  E1328 (Cadastro v2, etapa D, Passo 3 — Endereço): a fiação do assistente real com a vista aprovada (EnderecoVista).
   • O cabeçalho do desenho: "Onde fica o imóvel?" e a linha de ajuda (a do endereço exato); o passo inteiro dentro de
     v2-conteudo; sem o cartão branco do E104 e sem a legenda do asterisco (o desenho não tem nenhum dos dois).
   • A vista partilhada: a busca pelo CEP ou pela rua, os seis campos, o mapa com o pino. O número que falta diz a frase
     aprovada ("Informe o número."). Sem exemplo dentro dos campos, sem a dica fixa do CEP, sem o aviso de privacidade em
     caixa nem o resumo com etiquetas (a ajuda da etapa já diz o que o aviso dizia).
   • W-1: o que só o real tem fica junto do campo e só quando há o que dizer (a resposta do CEP, as opções da busca, o
     conflito com a matrícula, o bairro do CEP, a cidade fora da área) — dentro do bloco.
   • "Arraste o pino até a entrada do prédio.": o pino é de verdade — arrastável, gravado no rascunho junto do endereço a
     que pertence (muda o endereço, o pino velho deixa de valer) e usado no ponto gravado ao publicar.
  Roda: node --test src/lib/cadastro-v2/e1328-etapa-d-passo3.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ERRO_DA_ETAPA } from "../prototipos/cadastro/textos.ts";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const PAGINA = ler("app/(dashboard)/dashboard/imoveis/novo/page.tsx");
const TELA = ler("app/(dashboard)/dashboard/imoveis/novo/etapa-onde-fica.tsx");
const PROTO = ler("components/cadastro-v2/etapas-1-4.tsx");
const MAPA = ler("components/anuncio/mapa-marcar-ponto.tsx");

const corpoTela = () => TELA.slice(TELA.indexOf("export function EtapaOndeFica"), TELA.indexOf("export function AtalhoMatricula"));
const blocoPasso3 = () => {
  const i = PAGINA.indexOf("{step === ETAPA.endereco && (");
  assert.ok(i > 0, "o bloco do Passo 3");
  return PAGINA.slice(i, PAGINA.indexOf("{step === ETAPA.fotos && (", i));
};

test("o cabeçalho do desenho (pergunta e ajuda); o passo dentro de v2-conteudo; sem o cartão branco nem a legenda do asterisco", () => {
  assert.match(PAGINA, /\) : step === ETAPA\.endereco \? \(\s*(\/\/[^\n]*\n\s*)*<CabecalhoPasso pergunta=\{PERGUNTA\[3\]\} ajuda=\{AJUDA\[3\]\} testidPergunta="passo-titulo" \/>/);
  assert.match(blocoPasso3(), /^\{step === ETAPA\.endereco && \(\s*<div data-testid="v2-conteudo">\s*<EtapaOndeFica/);
  assert.doesNotMatch(PAGINA, /step === ETAPA\.endereco && "rounded-xl border border-line bg-white/, "sem o cartão branco do E104");
  // MUDANÇA DECLARADA (E1328, etapa D, Passo 4): o desenho aprovado do Passo 4 também não tem a legenda do asterisco.
  assert.doesNotMatch(PAGINA, /<LegendaObrigatorio/, "sem a legenda do asterisco (Passos 3 e 4)");
});

test("o número que falta diz a frase aprovada; os outros campos seguem recusando o vazio", () => {
  assert.equal(ERRO_DA_ETAPA[3].mensagem, "Informe o número.");
  assert.match(PAGINA, /if \(!numero\.trim\(\)\) e\.numero = ERRO_DA_ETAPA\[3\]\.mensagem;/);
  for (const r of [/if \(!street\.trim\(\)\) e\.rua = "Informe a rua\.";/, /if \(!neighborhood\.trim\(\)\) e\.bairro = "Informe o bairro\.";/, /if \(!city\.trim\(\)\) e\.cidade = "Informe a cidade\.";/]) assert.match(PAGINA, r);
});

test("a tela real desenha com a EnderecoVista; nada de exemplo, dica fixa, caixa da privacidade ou resumo", () => {
  const c = corpoTela();
  assert.match(c, /<EnderecoVista\b/);
  assert.match(c, /data-testid="etapa-onde-fica"/);
  for (const fora of [/placeholder/i, /Com o CEP, preenchemos rua, bairro e cidade\./, /endereco-privacidade/, /<ResumoEndereco/, /<Labeled/, /NUNCA aparecem no anúncio público/]) assert.doesNotMatch(c, fora, String(fora));
  // Os campos do real guardam os testids e os nomes sem autofill (prompt 22).
  for (const [campo, testid, nome] of [["cep", "cadastro-cep", "a1"], ["rua", "cadastro-rua", "a2"], ["numero", "cadastro-numero", "a3"], ["complemento", "cadastro-complemento", "a4"], ["bairro", "cadastro-bairro", "a5"], ["cidade", "cadastro-cidade", "a6"]]) {
    assert.match(c, new RegExp(`${campo}: \\{[^}]*"data-testid": "${testid}"[^}]*name: "vn-cadastro-${nome}"`), campo);
  }
  // O protótipo desenha com a mesma peça.
  assert.match(PROTO, /<EnderecoVista\b/);
});

test("W-1: o que só o real tem fica junto do campo, só quando há o que dizer", () => {
  const c = corpoTela();
  const junto = c.slice(c.indexOf("junto={{"), c.indexOf("mapa={", c.indexOf("junto={{")));
  for (const campo of ["busca", "cep", "rua", "bairro", "cidade"]) assert.match(junto, new RegExp(`\\n {10}${campo}: `), campo);
  for (const testid of ["cep-resultado", "cep-incompleto", "endereco-matricula-conflito", "aviso-bairro", "aviso-cidade-fora", "busca-opcoes"]) assert.match(c, new RegExp(`data-testid="${testid}"`), testid);
});

test("a busca pelo CEP ou pela rua: um CEP vai ao campo do CEP (e à busca dele); o texto busca a rua na cidade", () => {
  const c = corpoTela();
  assert.match(c, /const cepDigitado = ehSoCep\(texto\) \? digitosCep\(texto\) : null;/);
  assert.match(c, /if \(cepDigitado\) p\.setCep\(formatarCep\(cepDigitado\)\);/);
  assert.match(c, /buscarPorEndereco\(p\.uf \|\| "MG", p\.city \|\| CIDADE_PADRAO, ruaDaBusca\.split\(","\)\[0\]/);
  assert.match(c, /p\.onEscolherEndereco\(o\);\s*setBusca\(null\);/);
});

test("o pino é de verdade: arrastável, do endereço a que pertence, gravado no rascunho e usado ao publicar", () => {
  assert.match(MAPA, /draggable: true/);
  assert.match(corpoTela(), /<MapaMarcarPonto\b[^>]*onMarcar=\{\(pt\) => p\.setPino\(pt\)\}/);
  assert.match(PAGINA, /const chaveDoPino = chavePinoEndereco\(\{ cep, rua: street, numero, cidade: city \}\);/);
  assert.match(PAGINA, /const pinoValido = pinoEndereco && pinoEndereco\.chave === chaveDoPino \? pinoEndereco : null;/);
  assert.match(PAGINA, /pinoEndereco: pinoValido,/, "gravado no rascunho");
  assert.match(PAGINA, /const coords = pinoValido \?\? \(await geocodeForSave\(\{ street: enderecoCompleto, neighborhood, city \}\)\);/);
});

test("a chave do pino: o mesmo endereço (sem diferença de espaço, maiúscula ou máscara do CEP) mantém o pino; outro, não", async () => {
  const { chavePinoEndereco, pinoDoRascunho } = await import("./pino-endereco.ts");
  const a = chavePinoEndereco({ cep: "38408-100", rua: "Rua Rio Grande do Norte", numero: "1200", cidade: "Uberlândia" });
  assert.equal(chavePinoEndereco({ cep: "38408100", rua: " rua rio grande do norte ", numero: "1200 ", cidade: "UBERLÂNDIA" }), a);
  assert.notEqual(chavePinoEndereco({ cep: "38408-100", rua: "Rua Rio Grande do Norte", numero: "1201", cidade: "Uberlândia" }), a);
  assert.notEqual(chavePinoEndereco({ cep: "38408-101", rua: "Rua Rio Grande do Norte", numero: "1200", cidade: "Uberlândia" }), a);
  // Do rascunho só volta um pino bem formado (números finitos, dentro do Brasil, com a chave).
  assert.deepEqual(pinoDoRascunho({ lat: -18.9, lng: -48.2, chave: a }), { lat: -18.9, lng: -48.2, chave: a });
  for (const ruim of [null, "x", { lat: "1", lng: 2, chave: a }, { lat: -18.9, lng: -48.2 }, { lat: 40, lng: -48.2, chave: a }, { lat: Number.NaN, lng: -48.2, chave: a }]) assert.equal(pinoDoRascunho(ruim), null, JSON.stringify(ruim));
});

test("W-3: o anúncio novo não nasce numa cidade (o campo começa vazio, como no desenho); a edição traz a cidade gravada", () => {
  assert.match(PAGINA, /const \[uf, setUf\] = useState\(""\);/);
  assert.match(PAGINA, /const \[city, setCity\] = useState\(""\);/);
  assert.match(PAGINA, /if \(s\(d\.city\)\) setCity\(d\.city as string\);/, "o rascunho traz a cidade dele");
});

test("a etiqueta 'veio da matrícula' (prompt 19) segue junto da rua e do complemento que a matrícula preencheu", () => {
  const c = corpoTela();
  assert.match(TELA, /const VeioDaMatricula = \(\) => \(\n[^\n]*data-testid="veio-da-matricula"/);
  assert.match(c, /p\.daMatricula\?\.has\("endereco"\) && <VeioDaMatricula \/>/);
  assert.match(c, /complemento: p\.daMatricula\?\.has\("complemento"\) \? <VeioDaMatricula \/> : null,/);
});
