import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CANAIS_AVISO, HORARIO_SILENCIO, TIPOS_AVISO } from "./tela-notificacoes.ts";
import { DICA_EMAIL } from "../../config/dica-email-notificacoes.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

/*
  Menu, tela 11 (mockup menu-destinos-celular.html, ramo mockups): Conta › Notificações, as sobras por cima do #4697
  (o horário de silêncio). A tela já existia (/dashboard/notificacoes); aqui entra a forma do mockup: os canais primeiro
  (no aplicativo, WhatsApp, e-mail), depois os temas, a nota do silêncio e um só "Guardar" no fim, com o botão e a letra
  das telas do menu. Os textos que o mockup muda e que não são verdade hoje ficam como estão (Dúvidas do PR).
  Roda: node --test --experimental-strip-types src/lib/conta/menu-tela-11.test.ts
*/
const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const TELA = fonteSemComentarios(ler("src/components/account/tela-notificacoes.tsx"));
const pos = (s: string) => {
  const i = TELA.indexOf(s);
  assert.ok(i >= 0, `falta ${s}`);
  return i;
};

test("NT-1: a ordem do mockup — os canais, os temas, o silêncio e o Guardar, antes do 'Neste aparelho'", () => {
  // Asserção alterada (cura CD-8 da Pista 4): os canais e os temas no MESMO cartão, os canais primeiro.
  const canais = pos("CANAIS_AVISO.map(");
  const tipos = pos("TIPOS_AVISO.map(");
  const silencio = pos('data-testid="notif-silencio"');
  const guardar = pos('data-testid="notif-salvar"');
  const aparelho = pos('data-testid="notif-neste-aparelho"');
  assert.ok(canais < tipos, "os canais antes dos temas");
  assert.ok(tipos < silencio, "os temas antes do silêncio");
  assert.ok(silencio < guardar, "o Guardar depois do silêncio: grava os canais e os temas de uma vez");
  assert.ok(guardar < aparelho, "o 'Neste aparelho' grava na hora, fora do Guardar");
  // Um só botão de gravar as preferências.
  assert.equal(TELA.match(/onClick=\{salvar\}/g)?.length, 1);
});

test("NT-2: os canais na ordem do mockup (no aplicativo, WhatsApp, e-mail); os dois temas do mockup no fim", () => {
  assert.deepEqual(
    CANAIS_AVISO.map((c) => c.canal),
    ["push", "whatsapp", "email"],
  );
  assert.deepEqual(
    TIPOS_AVISO.map((t) => t.categoria),
    ["mensagens", "lembretes", "sugestoes", "outros"],
  );
});

test("NT-3: o 'Guardar' do mockup, com o botão das telas do menu, e as mesmas travas de antes", () => {
  assert.match(TELA, /variant="fim"[^>]*onClick=\{salvar\}[^>]*disabled=\{salvando \|\| carregando\}[^>]*data-testid="notif-salvar"/);
  assert.match(TELA, /aria-hidden \/>\} Guardar\s*<\/Button>/);
  assert.doesNotMatch(TELA, /Salvar preferências/);
  assert.match(TELA, /"Preferências salvas\."/);
});

test("NT-4: a letra e as tintas do mockup nas linhas e nos títulos dos cartões", () => {
  assert.match(TELA, /import \{ COR_DO_FIM, LETRA_DO_FIM \} from "@\/components\/menu-unico\/tela-do-fim";/);
  const linha = TELA.slice(pos("function Linha("));
  assert.match(linha, /LETRA_DO_FIM\.rotulo/);
  assert.match(linha, /LETRA_DO_FIM\.apoio/);
  assert.match(linha, /COR_DO_FIM\.tinta/);
  assert.match(linha, /COR_DO_FIM\.apoio/);
  assert.doesNotMatch(linha, /text-lg|text-sm/);
  // Asserção alterada (cura CD-8b da Pista 4, comentário 7722794715): os cartões como os do mockup (borda e cantos de
  // 12 px) são quatro — o das preferências (canais e temas), o da nota do silêncio, o "Neste aparelho" e o da equipe.
  assert.equal(TELA.match(/rounded-xl border border-line bg-white/g)?.length, 4);
});

test("NT-5: os textos do mockup que não são verdade hoje não entram", () => {
  const textos = [...CANAIS_AVISO, ...TIPOS_AVISO].map((t) => `${t.titulo} ${t.texto}`).join(" ") + HORARIO_SILENCIO.texto + HORARIO_SILENCIO.nota;
  // O WhatsApp não é só para dinheiro e urgências (notify() manda quando quem chama passa o telefone); não há resumo das 9h.
  assert.doesNotMatch(textos, /dinheiro e urgências|resumo das 9h/);
  // A dica do e-mail continua a aprovada (E1161), à letra.
  assert.equal(CANAIS_AVISO.find((c) => c.canal === "email")!.texto, DICA_EMAIL);
  assert.doesNotMatch(TELA + textos, /\b(tu|teu|tua|teus|tuas|podes|recebes)\b/i);
});

// Curas do veredito da Pista 4 (comentário 7717580863, cabeça 9599f5e68f): CD-1 e CD-8.
test("NT-6 (CD-8): um só cartão com as linhas, sem o título 'Canais'; o silêncio é a nota curta no seu cartão, debaixo dele", () => {
  const i = pos('data-testid="notif-preferencias"');
  const cartao = TELA.slice(TELA.lastIndexOf("<section", i), TELA.indexOf("</section>", i));
  assert.match(cartao, /CANAIS_AVISO\.map\(/);
  assert.match(cartao, /TIPOS_AVISO\.map\(/);
  assert.equal(cartao.match(/<ul\b/g)?.length, 1, "uma lista só");
  assert.doesNotMatch(TELA, />\s*Canais\s*</);
  assert.doesNotMatch(TELA, /notif-canais-titulo/);
  // Asserção alterada (cura CD-8b da Pista 4, comentário 7722794715): a nota dentro de um cartão branco, como o .card
  // do mockup (antes, a nota solta); o título só para o leitor de tela, um parágrafo na letra de apoio do mockup.
  const j = pos('data-testid="notif-silencio"');
  const nota = TELA.slice(TELA.lastIndexOf("<section", j), TELA.indexOf("</section>", j));
  assert.match(nota, /^<section className="rounded-xl border border-line bg-white px-4 py-3 sm:px-6" aria-labelledby="notif-silencio-titulo"/);
  assert.match(nota, /<h2 id="notif-silencio-titulo" className="sr-only">/);
  assert.equal(nota.match(/<p\b/g)?.length, 1);
  assert.match(nota, /<p className=\{cn\(COR_DO_FIM\.apoio, LETRA_DO_FIM\.texto\)\}>/);
  // A frase solta de antes entra na nota (já não fica sozinha entre os cartões).
  assert.equal(TELA.match(/Decisões que dependem de você e avisos de segurança chegam sempre\./g)?.length, 1);
  assert.ok(nota.includes("Decisões que dependem de você e avisos de segurança chegam sempre."));
});

test("NT-7 (CD-1): a cabeça do mockup na rota (cabecaDoMenu)", () => {
  const rota = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/notificacoes/page.tsx"));
  // Asserção alterada (prova ao vivo do Gerente, 15/12, item 3): a tela recebe também o fato único da conta (dono).
  assert.match(rota, /<CascaConta ativo="notificacoes" cabecaDoMenu>\s*<TelaNotificacoes inicial=\{inicial\} dono=\{dono\} \/>/);
});

/*
  Prova ao vivo do Gerente (15/12, conta inquilino1, item 3): a tela 11 de quem não tem casa trazia textos do dono —
  "pedidos que combinam com o seu imóvel" (Sugestões e novidades) e "perguntas de interessados" (a dica do e-mail; o
  new_lead só vai ao dono). Os textos do dono continuam a fonte (a dica aprovada do E1161, à letra); o de quem não tem
  casa sai deles, sem a parte que não é sua. Ter casa é o fato único da conta (temImovelAnunciado, a leitura do menu).
*/
test("NT-9 (prova ao vivo, item 3): quem não tem casa não lê os textos do dono; o dono lê os de sempre", async () => {
  const { DICA_EMAIL_MORADOR, textoParaAConta } = await import("./tela-notificacoes.ts");
  const doMorador = [...CANAIS_AVISO, ...TIPOS_AVISO].map((t) => textoParaAConta(t.texto, false)).join(" ");
  assert.doesNotMatch(doMorador, /perguntas de interessados|seu imóvel|interessad/i);
  // O dono: tudo igual ao de antes.
  for (const t of [...CANAIS_AVISO, ...TIPOS_AVISO]) assert.equal(textoParaAConta(t.texto, true), t.texto);
  // A dica de quem não tem casa é a aprovada sem "perguntas de interessados": os nomes de "chegam sempre" ficam todos.
  assert.equal(DICA_EMAIL_MORADOR, "Mensagens, lembretes e atualizações dos seus pedidos. Decisões, contrato, pagamentos e avisos de segurança chegam sempre por e-mail. Ligado por padrão. Os avisos no app sempre aparecem.");
  assert.equal(textoParaAConta(DICA_EMAIL, false), DICA_EMAIL_MORADOR);
  assert.equal(textoParaAConta(TIPOS_AVISO.find((t) => t.categoria === "sugestoes")!.texto, false), "Imóveis novos para o seu pedido ou busca");
  // A tela escolhe o texto pela conta, e a página lê o fato único e passa-o.
  assert.match(TELA, /export function TelaNotificacoes\(\{ inicial = null, dono = true \}: \{ inicial\?: PreferenciasIniciais \| null; dono\?: boolean \}\)/);
  assert.equal(TELA.match(/texto=\{textoParaAConta\((c|t)\.texto, dono\)\}/g)?.length, 2);
  const pagina = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/notificacoes/page.tsx"));
  assert.match(pagina, /import \{ temImovelAnunciado \} from "@\/lib\/data\/menu-actions";/);
  assert.match(pagina, /<TelaNotificacoes inicial=\{inicial\} dono=\{dono\} \/>/);
});
