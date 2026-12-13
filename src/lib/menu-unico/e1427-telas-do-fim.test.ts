/*
  E1427 produção (Gerente, 12/12/2026): as quatro telas novas do fim do menu único, desenhadas no mockup aprovado
  docs/mockups/menu-destinos-celular.html (ramo `mockups`): Fale com a Viva (tela 15), Avalie o aplicativo (16),
  Configurações (17) e Sair (18). Cada tela na casca do painel, com "← Voltar", o título e os cartões do mockup; os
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

test("a peça comum das telas do fim: ← Voltar (volta para onde estava, ou o Início) e um título só", () => {
  const fonte = fonteSemComentarios(ler(PECA));
  assert.match(fonte, /← Voltar/);
  assert.match(fonte, /veioDeDentroDoSite\(/, "volta pelo histórico quando veio de dentro do site");
  assert.match(fonte, /href=\{padrao\}/, "sem histórico: o destino padrão");
  assert.equal(fonte.match(/<h1\b/g)?.length, 1);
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
  // Os prazos saem da fonte única do atendimento (nunca escritos à mão): urgente da estadia (P1) e o de uma pessoa.
  assert.equal(
    T.TEXTO_FALAR_COM_A_EQUIPE,
    `Escreve aqui e a equipe responde dentro da Viva. Assuntos urgentes da estadia têm resposta em até ${PRAZOS.p1.primeiraResposta} horas; os outros, em até ${PROMESSA_HUMANA_H} horas.`,
  );
  // A emergência: 193 (bombeiros) ou 190, a mesma regra da Central de ajuda (o mockup dizia só 190).
  assert.equal(T.TEXTO_EMERGENCIA, "Gás, fogo ou perigo: liga 193 ou 190 primeiro. O chamado da estadia não é para emergências.");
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
  assert.equal(T.TITULO_AVALIE, "Gostas da Viva?");
  assert.equal(T.TEXTO_AVALIE, "A tua avaliação ajuda outros moradores e proprietários a encontrarem a Viva.");
  assert.equal(T.TEXTO_LOJA, "Ao tocar em Avaliar agora, a loja do teu celular abre na página da Viva. Nada é publicado sem passares por lá.");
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
