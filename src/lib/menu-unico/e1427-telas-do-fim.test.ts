/*
  E1427 produção (Gerente, 12/12/2026): as quatro telas novas do fim do menu único, desenhadas no mockup aprovado
  docs/mockups/menu-destinos-celular.html (ramo `mockups`): Fale com a Viva (tela 15), Avalie o aplicativo (16),
  Configurações (17) e Sair (18). Cada tela na casca do painel (com o "← Voltar" dela), o título e os cartões do mockup; os
  textos vêm de lib/menu-unico/telas-do-fim.ts. Nenhuma tela inventa destino: cada linha leva a uma página que já existe.
  Roda: node --test src/lib/menu-unico/e1427-telas-do-fim.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as T from "./telas-do-fim.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { violacoesEstilo } from "../estilo/regras-estilo.ts";
import { PRAZOS, PROMESSA_HUMANA_H } from "../../config/atendimento.ts";
import { hrefDoTema } from "../ajuda/temas.ts";
import { HREF_FALE_COM_A_VIVA } from "../ajuda/rotas.ts";
import { painelMostraVoltar } from "../navegacao/voltar-painel.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");
const pagina = (rota: string) => `src/app/(dashboard)${rota}/page.tsx`;
const PECA = "src/components/menu-unico/tela-do-fim.tsx";

/** A tela usa a peça comum (Voltar · título) e passa nas réguas da casa (sombra, raio, espaço, peso, cor). */
function confereTela(arquivo: string, testId: string) {
  assert.ok(existsSync(join(RAIZ, arquivo)), arquivo);
  const fonte = ler(arquivo);
  assert.match(fonteSemComentarios(fonte), /<TelaDoFim\b/, `${arquivo}: a peça comum`);
  assert.match(fonte, new RegExp(`testId="${testId}"`), `${arquivo}: ${testId}`);
  assert.deepEqual(violacoesEstilo(fonte), [], arquivo);
}

// O "← Voltar" do mockup é o da casca do painel (E720), por cima de toda tela interna: a peça não desenha um segundo
// (a 1.ª versão desenhava e a tela ficava com dois, visto no lado a lado com o mockup).
test("a peça comum das telas do fim: um título só; o ← Voltar é o da casca (E720), um só, nas quatro telas", () => {
  const fonte = fonteSemComentarios(ler(PECA));
  assert.doesNotMatch(fonte, /Voltar/, "sem Voltar próprio");
  assert.equal(fonte.match(/<h1\b/g)?.length, 1);
  for (const r of [T.HREF_TELA_FALE, T.HREF_TELA_AVALIE, T.HREF_TELA_CONFIGURACOES, T.HREF_TELA_SAIR]) assert.ok(painelMostraVoltar(r), `a casca põe o Voltar em ${r}`);
  assert.deepEqual(violacoesEstilo(ler(PECA)), []);
});

test("tela 15 — Fale com a Viva: os quatro temas, a equipe com os prazos da fonte, a emergência e o botão", () => {
  assert.equal(T.HREF_TELA_FALE, "/dashboard/fale-com-a-viva");
  confereTela(pagina(T.HREF_TELA_FALE), "tela-fale");
  // Os temas do mockup, cada um na página do tema da Central de ajuda que trata disso.
  assert.deepEqual(T.TEMAS_DA_FALE.map((t) => [t.rotulo, t.href]), [
    ["Contratos e pagamentos", hrefDoTema("contratos")],
    ["A minha estadia", hrefDoTema("morador")],
    ["Anunciar uma casa", hrefDoTema("proprietarios")],
    ["Segurança e confiança", hrefDoTema("seguranca")],
  ]);
  // Asserção alterada (decisão do Gerente, fatia B, MU-8): "você" em todo o produto, nunca "tu"; mesmo texto do mockup, na pessoa da casa.
  // Os prazos saem da fonte única do atendimento (nunca escritos à mão): urgente da estadia (P1) e o de uma pessoa.
  assert.equal(
    T.TEXTO_FALAR_COM_A_EQUIPE,
    `Escreva aqui e a equipe responde dentro da Viva. Assuntos urgentes da estadia têm resposta em até ${PRAZOS.p1.primeiraResposta} horas; os outros, em até ${PROMESSA_HUMANA_H} horas.`,
  );
  // Asserção alterada (decisão do Gerente, fatia B, d15): o número que é texto fixo segue o mockup (190); o que é dado vivo
  // (os prazos acima) vale o dado. E MU-8: "ligue", não "liga". A Central de ajuda (outra frente) segue com "193 ou 190".
  assert.equal(T.TEXTO_EMERGENCIA, "Gás, fogo ou perigo: ligue 190 primeiro. O chamado da estadia não é para emergências.");
  assert.match(ler("src/components/ajuda/central-ajuda.tsx"), /ligue 193 ou 190/);
  // "Enviar mensagem à equipe" abre a conversa e o chamado que já existem (Fale com a Viva, E84).
  assert.equal(T.HREF_ENVIAR_MENSAGEM, HREF_FALE_COM_A_VIVA);
  const fonte = fonteSemComentarios(ler(pagina(T.HREF_TELA_FALE)));
  for (const peca of ["TEMAS_DA_FALE", "TEXTO_FALAR_COM_A_EQUIPE", "TEXTO_EMERGENCIA", "HREF_ENVIAR_MENSAGEM"]) assert.match(fonte, new RegExp(peca), peca);
  assert.match(fonte, /Temas de ajuda/);
  assert.match(fonte, /Falar com a equipe/);
  assert.match(fonte, /Emergência de verdade/);
  assert.match(fonte, /Enviar mensagem à equipe/);
});

test("tela 16 — Avalie o aplicativo: as estrelas, o convite e Avaliar agora, que abre a loja noutra aba", () => {
  assert.equal(T.HREF_TELA_AVALIE, "/dashboard/avalie-o-aplicativo");
  confereTela(pagina(T.HREF_TELA_AVALIE), "tela-avalie");
  // Asserção alterada (decisão do Gerente, fatia B, MU-8): "você" em todo o produto, nunca "tu"; mesmo texto do mockup, na pessoa da casa.
  assert.equal(T.TITULO_AVALIE, "Você gosta da Viva?");
  assert.equal(T.TEXTO_AVALIE, "Sua avaliação ajuda outros moradores e proprietários a encontrarem a Viva.");
  assert.equal(T.TEXTO_LOJA, "Ao tocar em Avaliar agora, a loja do seu celular abre na página da Viva. Nada é publicado sem você passar por lá.");
  // A loja é a mesma da faixa "Abrir no app".
  assert.equal(T.HREF_LOJA_DA_VIVA, "https://play.google.com/store/apps/details?id=br.com.vivanomads.app");
  assert.ok(ler("src/components/app/links-do-app.tsx").includes(T.HREF_LOJA_DA_VIVA));
  const fonte = fonteSemComentarios(ler(pagina(T.HREF_TELA_AVALIE)));
  assert.match(fonte, /href=\{HREF_LOJA_DA_VIVA\}/);
  assert.match(fonte, /target="_blank"/);
  assert.match(fonte, /rel="noopener noreferrer"/);
  assert.match(fonte, /Avaliar agora/);
  assert.match(fonte, /centro/, "título e convite centrados, como no mockup");
  // Cinco estrelas, só desenho (nada é avaliado aqui).
  assert.match(fonte, /Array\.from\(\{ length: 5 \}/);
  assert.match(fonte, /aria-hidden/);
});

test("tela 17 — Configurações: idioma, privacidade, acessibilidade, sobre a Viva, apagar a conta e a versão", () => {
  assert.equal(T.HREF_TELA_CONFIGURACOES, "/dashboard/configuracoes");
  confereTela(pagina(T.HREF_TELA_CONFIGURACOES), "tela-configuracoes");
  // Asserção alterada (decisão do Gerente, fatia B, MU-8): "você" em todo o produto, nunca "tu"; mesmo texto do mockup, na pessoa da casa.
  // As linhas do mockup, na ordem; cada uma leva a uma página que já existe (a acessibilidade não existe: "em breve").
  assert.deepEqual(
    T.LINHAS_CONFIGURACOES.map((l) => [l.id, l.rotulo, l.apoio, l.href ?? null]),
    [
      ["idioma", "Idioma", "o idioma do aplicativo", null],
      ["privacidade", "Privacidade", "o que o seu perfil mostra e os seus dados", "/dashboard/conta/privacidade"],
      ["acessibilidade", "Acessibilidade", "texto maior e contraste", null],
      ["sobre", "Sobre a Viva", "quem somos, termos e privacidade", "/sobre"],
    ],
  );
  // Asserção alterada (decisão do Gerente, fatia B, MU-8): "você" em todo o produto, nunca "tu"; mesmo texto do mockup, na pessoa da casa.
  assert.deepEqual(T.APAGAR_CONTA, { rotulo: "Apagar a minha conta", apoio: "apaga os seus dados; contratos em curso seguem até ao fim", href: "/dashboard/conta/apagar", valor: "Apagar" });
  for (const href of ["/dashboard/conta/privacidade", "/sobre", "/dashboard/conta/apagar"]) {
    const p = href.startsWith("/dashboard") ? `src/app/(dashboard)${href}/page.tsx` : `src/app/(public)${href}/page.tsx`;
    assert.ok(existsSync(join(RAIZ, p)) || existsSync(join(RAIZ, "src/app/(dashboard)/dashboard/conta/[secao]/page.tsx")), href);
  }
  const fonte = fonteSemComentarios(ler(pagina(T.HREF_TELA_CONFIGURACOES)));
  // Asserção alterada (decisão do Gerente, fatia B, d17: Guardar activo e ligado à gravação real): o idioma abre uma
  // escolha de verdade (o guardado marcado, o inglês "em breve" sem se escolher), e a linha mostra o nome do guardado.
  assert.match(fonte, /\{nomeDoIdioma\} ›/);
  assert.match(fonte, /<EscolhaDoIdioma idioma=\{idioma\} \/>/);
  // A acessibilidade ainda não existe em produção: a linha diz "em breve" e não leva a lado nenhum.
  assert.match(fonte, /ROTULO_EM_BREVE/);
  // Asserção alterada (decisão do Gerente, fatia B, MU-3): a versão é a do app que abre a página (User-Agent) ou, no
  // navegador, a do site — a mesma regra do fim do menu (travas em e1427-versao-e-guardar.test.ts).
  assert.match(fonte, /Versão \{versao\}/);
  assert.match(fonte, /const versao = versaoMostrada\(/);
  // Asserção alterada (decisão do Gerente, fatia B, d17): Guardar activo, como no mockup, e ligado à gravação real; o
  // botão mora no formulário que envolve os cartões (o desligado só enquanto grava).
  assert.match(fonte, /<FormConfiguracoes>/);
  assert.match(ler("src/components/menu-unico/form-configuracoes.tsx"), /<Button type="submit" variant="fim" disabled=\{gravando\}[^>]*>\s*Guardar\s*<\/Button>/);
});

test("tela 18 — Sair: a confirmação antes de sair; Ficar na Viva volta; Sair faz a saída de sempre (sairDaCasca)", () => {
  assert.equal(T.HREF_TELA_SAIR, "/dashboard/sair");
  confereTela(pagina(T.HREF_TELA_SAIR), "tela-sair");
  assert.equal(T.TITULO_SAIR, "Sair da Viva?");
  // Asserção alterada (decisão do Gerente, fatia B, MU-8): "você" em todo o produto, nunca "tu"; mesmo texto do mockup, na pessoa da casa.
  assert.equal(T.TEXTO_SAIR, "Seus rascunhos, pedidos e buscas salvas ficam guardados na sua conta. Quando você entrar outra vez, está tudo no mesmo lugar.");
  assert.equal(T.TEXTO_SO_ESTE_APARELHO, "Sair fecha só esta sessão neste aparelho. Suas casas, contratos e conversas não mudam.");
  const pag = fonteSemComentarios(ler(pagina(T.HREF_TELA_SAIR)));
  assert.match(pag, /centro/);
  assert.match(pag, /<ConfirmarSaida\b/);
  const acao = "src/components/menu-unico/confirmar-saida.tsx";
  assert.deepEqual(violacoesEstilo(ler(acao)), [], acao);
  const fonte = fonteSemComentarios(ler(acao));
  // Sair: a MESMA saída do resto da casa (token de push deste aparelho, saída de facto, store, página inicial).
  assert.match(fonte, /sairDaCasca\(signOut, \(href\) => router\.push\(href\)\)/);
  assert.match(fonte, /data-testid="sair-confirmar"/);
  assert.match(fonte, />\s*Sair\s*</);
  // Ficar na Viva: volta para onde a pessoa estava (ou o Início), sem sair.
  assert.match(fonte, /data-testid="sair-ficar"/);
  assert.match(fonte, /Ficar na Viva/);
  assert.match(fonte, /veioDeDentroDoSite\(/);
  // Um toque só: o botão desliga enquanto sai.
  assert.match(fonte, /disabled=\{saindo\}/);
});

test("MU-8 (decisão do Gerente, fatia B): os textos das telas do fim falam por \"você\", nunca por \"tu\"", () => {
  const TU = /\b(tu|te|ti|contigo|teu|tua|teus|tuas|gostas|queres|podes|tens|passares|entrares|liga|escreve|escolhe)\b/i;
  const textos = Object.entries(T).flatMap(([nome, v]) =>
    typeof v === "string" ? [[nome, v]] : Array.isArray(v) ? v.map((l, i) => [`${nome}[${i}]`, JSON.stringify(l)]) : v && typeof v === "object" ? [[nome, JSON.stringify(v)]] : [],
  );
  assert.ok(textos.length > 10, "as peças de texto foram lidas");
  for (const [nome, texto] of textos) assert.doesNotMatch(String(texto), TU, String(nome));
});
