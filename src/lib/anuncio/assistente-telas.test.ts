/*
  Assistente de cadastro em 10 passos — textos e regras puras das telas (mockups cadastro-imovel-01..10).
  Roda: node --test src/lib/anuncio/assistente-telas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TELAS_ASSISTENTE, TEXTOS_REVISAO, TIPOS_ASSISTENTE, linhaPrevia, linhaRevisao, localPrevia, progressoPasso, textoPasso, tituloDaPrevia, TITULO_PREVIA_PENDENTE } from "./assistente-telas.ts";
import { ETAPAS_ASSISTENTE } from "./assistente-dez-etapas.ts";
import { PROPERTY_TYPES } from "../amenities.ts";
import { PHOTOS } from "../media.ts";

// MUDANÇA DECLARADA (E1328, etapa D — Passo 2): o título do Passo 2 é a pergunta do protótipo aprovado, "Fotos do imóvel".
test("10 telas com o título dos mockups, na ordem do mapa de dados", () => {
  assert.equal(TELAS_ASSISTENTE.length, 10);
  assert.deepEqual(
    TELAS_ASSISTENTE.map((t) => t.titulo),
    // Asserção alterada (E1436 fatia 1, 11/12): os títulos e a ordem dos mockups e1436-cadastro-completo.
    ["Que tipo de imóvel é?", "Onde fica o imóvel?", "As fotos do imóvel", "Detalhes e comodidades", "Regras da casa", "Preço e custos", "Disponibilidade", "Título e descrição", "Documentos e confiança", "Revise e publique"],
  );
  assert.equal(ETAPAS_ASSISTENTE.length, TELAS_ASSISTENTE.length);
});

test("vocabulário da casa: sem hóspede, viajante, reserva, check-in, temporada nem comissão", () => {
  const textos = TELAS_ASSISTENTE.map((t) => `${t.rotulo} ${t.titulo} ${t.subtitulo}`).join(" ") + TIPOS_ASSISTENTE.map((t) => `${t.rotulo} ${t.alt}`).join(" ");
  assert.doesNotMatch(textos, /hósped|viajante|reserva|check-in|temporada|comiss/i);
  // Asserção alterada (E1436 fatia 1, 11/12): o endereço é o Passo 2 e o porquê é o do mockup; a frase do endereço exato muda de lugar, não sai.
  // E1328 (etapa C), mudança declarada: o passo do endereço diz quando o endereço exato aparece (a frase do coordenador).
  // O porquê do cabeçalho passa a ser o do mockup; a frase fica no topo do bloco do endereço (Passo 2).
  assert.equal(TELAS_ASSISTENTE[1].subtitulo, "Conferimos a cidade logo no começo, para você não perder tempo se a Viva ainda não chegou lá.");
  // Asserção alterada (Dúvida 10 do #4587, opção (a) do Gerente, 14/12): a frase provisória do topo do bloco do endereço saiu; a regra do
  // endereço exato é a do aviso que abre a etapa (E1432).
  assert.doesNotMatch(readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/page.tsx", import.meta.url), "utf8"), /endereco-exato-protegido/);
  // Junção da main na pilha E1436 (14/12): o E1432 pôs a AJUDA_ENDERECO no cabeçalho; no E1436 o cabeçalho é o porquê.
  assert.doesNotMatch(TELAS_ASSISTENTE[1].subtitulo, /CEP/);
});

test("'Passo X de 10' e a barra de progresso", () => {
  assert.equal(textoPasso(0), "Passo 1 de 10");
  assert.equal(textoPasso(9), "Passo 10 de 10");
  assert.equal(progressoPasso(0), 10);
  assert.equal(progressoPasso(5), 60);
  assert.equal(progressoPasso(9), 100);
});

test("01-b (E87): os 9 tipos num array só, na ordem pedida — nenhum tipo do catálogo some", () => {
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 1): a ordem e os rótulos do desenho aprovado (capturas passo-01-*).
  assert.deepEqual(TIPOS_ASSISTENTE.map((t) => t.rotulo), ["Apartamento", "Casa", "Studio / kitnet", "Casa de condomínio", "Cobertura", "Loft", "Flat / apart-hotel", "Quarto privativo", "Chácara/Sítio"]);
  assert.deepEqual(TIPOS_ASSISTENTE.map((t) => t.valor).sort(), PROPERTY_TYPES.map((t) => t.value).sort());
  for (const t of TIPOS_ASSISTENTE) {
    assert.match(t.alt, /^Foto de /, `alt descreve o tipo: ${t.valor}`);
    assert.doesNotMatch(t.alt, /ilustrativ/i, `E271: alt neutro: ${t.valor}`);
  }
});

// Asserção alterada (E1436 fatia 1, 11/12): a Disponibilidade é o Passo 7 e o porquê é o do mockup.
test("E102-A: subtítulo da Disponibilidade sem 'aluguel'", () => {
  assert.equal(TELAS_ASSISTENTE[6].subtitulo, "Diga a partir de quando o imóvel recebe e os dias que já estão ocupados.");
  assert.doesNotMatch(TELAS_ASSISTENTE.map((t) => `${t.titulo} ${t.subtitulo}`).join(" "), /alugu/i);
});

test("prévia (E630): o título do dono; sem título, pendente — nunca tipo + bairro como se fosse o título", () => {
  assert.deepEqual(tituloDaPrevia("  Studio no Centro "), { texto: "Studio no Centro", pendente: false });
  for (const vazio of ["", "   ", "\n\t"]) assert.deepEqual(tituloDaPrevia(vazio), { texto: TITULO_PREVIA_PENDENTE, pendente: true });
  assert.equal(TITULO_PREVIA_PENDENTE, "Título ainda não definido");
});

test("prévia: '2 quartos · 65 m²' só com o que existe; lugar com a UF", () => {
  assert.equal(linhaPrevia(2, 65), "2 quartos · 65 m²");
  assert.equal(linhaPrevia(1, 0), "1 quarto");
  assert.equal(linhaPrevia(0, 30), "30 m²");
  assert.equal(linhaPrevia(0, 0), "");
  assert.equal(localPrevia("Santa Mônica", "Uberlândia", "mg"), "Santa Mônica, Uberlândia - MG"); // E101: a mesma linha pública do anúncio
  assert.equal(localPrevia("", "", ""), "");
});

// MUDANÇA DECLARADA (E1328, etapa D — Passo 1): a tela Tipo é a do desenho aprovado (TipoVista, a mesma do
// protótipo) — os nove tipos à vista em linhas grandes, a foto à esquerda; saiu a grade de três com "Ver mais tipos"
// (E607). O que fica: sem carrossel, sem chips nem "Outros tipos", foto em todo tipo (a de PHOTOS.cadastro), o alt neutro
// (E271) e nenhum selo "Imagem ilustrativa" (E265).
test("tela Tipo (01-b, E607 → E1328): os nove tipos à vista, em linhas, foto em TODA linha; sem carrossel nem chips", () => {
  const vista = readFileSync(new URL("../../components/cadastro-v2/etapa-tipo.tsx", import.meta.url), "utf8");
  const tela = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/etapa-tipo.tsx", import.meta.url), "utf8");
  assert.match(tela, /<TipoVista\s+tipos=\{TIPOS_ASSISTENTE\}/, "a tela real desenha a lista inteira com a vista partilhada");
  assert.match(vista, /<input type="radio" name="tipo" value=\{t\.valor\} checked=\{escolhido\}/);
  assert.match(vista, /\{p\.tipos\.map\(/, "todos os tipos, sem recorte");
  for (const f of [vista, tela]) {
    assert.doesNotMatch(f, /snap-x|overflow-x-auto|tipos-seta|scrollBy/, "sem carrossel");
    assert.doesNotMatch(f, /TIPOS_A_VISTA|tipos-ver-mais|\.slice\(0,/, "nenhum tipo escondido");
    assert.doesNotMatch(f, /SELO_ILUSTRATIVA|selo-ilustrativa|Imagem ilustrativa/);
    assert.doesNotMatch(f, /Outros tipos|rounded-full border px-4/, "sem a seção 'Outros tipos' e sem chips");
  }
  assert.match(vista, /<img src=\{t\.foto\} alt="" /, "E1328: decorativa — o nome do tipo, na mesma label, é o nome do rádio");
  // Os caminhos combinados: Apartamento e Quarto ficam com as atuais; as outras sete em public/images/imoveis/.
  assert.deepEqual(
    [PHOTOS.cadastro.tipoCasa, PHOTOS.cadastro.tipoStudio, PHOTOS.cadastro.tipoLoft, PHOTOS.cadastro.tipoCobertura, PHOTOS.cadastro.tipoCasaCondominio, PHOTOS.cadastro.tipoFlat, PHOTOS.cadastro.tipoChacara],
    ["tipo-casa", "tipo-studio", "tipo-loft", "tipo-cobertura", "tipo-casa-condominio", "tipo-flat", "placeholder-imovel-chacara"].map((n) => `/images/imoveis/${n}.webp`),
  );
  assert.equal(PHOTOS.cadastro.tipoApartamento, "/images/imoveis/placeholder-imovel-fachada.webp");
  assert.equal(PHOTOS.cadastro.tipoQuarto, "/images/imoveis/placeholder-imovel-quarto.webp");
  const fotoDo: Record<string, string> = {
    apartamento: PHOTOS.cadastro.tipoApartamento, casa: PHOTOS.cadastro.tipoCasa, studio: PHOTOS.cadastro.tipoStudio,
    casa_condominio: PHOTOS.cadastro.tipoCasaCondominio, cobertura: PHOTOS.cadastro.tipoCobertura, loft: PHOTOS.cadastro.tipoLoft,
    flat: PHOTOS.cadastro.tipoFlat, quarto: PHOTOS.cadastro.tipoQuarto, chacara: PHOTOS.cadastro.tipoChacara,
  };
  for (const t of TIPOS_ASSISTENTE) assert.equal(t.foto, fotoDo[t.valor], `foto do tipo ${t.valor}`);
});

test("revisão (cadastro-imovel-10): a linha do cartão e os textos sem hóspede nem cobrança pela plataforma", () => {
  assert.equal(linhaRevisao(1, 1, 40), "1 quarto · 1 banheiro · 40 m²");
  assert.equal(linhaRevisao(2, 2, 65), "2 quartos · 2 banheiros · 65 m²");
  assert.equal(linhaRevisao(0, 1, 0), "1 banheiro");
  assert.equal(linhaRevisao(0, 0, 0), "");
  assert.equal(TEXTOS_REVISAO.lista, "Lista de conferência");
  assert.equal(TEXTOS_REVISAO.listaTudoCerto, "Tudo certo para publicar");
  for (const t of Object.values(TEXTOS_REVISAO)) assert.doesNotMatch(String(t), /h[oó]spede|cobrad|comiss|reserva/i);
});
