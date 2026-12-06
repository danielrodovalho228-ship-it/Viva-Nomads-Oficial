/*
  E1353 (ORDEM-DUET-2021) — o servidor manda o channelId certo em todo push. O id deriva da categoria do evento na matriz
  de notificações (src/config/matriz-notificacoes.ts), de uma fonte só, com o mapa fixo:
    mensagens → mensagens · lembretes → lembretes · decisao → decisoes · seguranca → seguranca ·
    outros → outros-avisos · sugestoes → sugestoes.
  Os avisos da equipe seguem a categoria da matriz (hoje "outros") → outros-avisos. Nenhum push sai sem um dos seis ids
  (o antigo "avisos", que o app apaga na abertura, nunca mais).
  A lista do app (Viva-Nomads-App, src/canais.ts › CANAIS, main 1dcb3d9) está espelhada aqui, letra a letra; com o
  repositório do app ao lado (../Viva-Nomads-App ou ../viva-nomads-app), a trava lê também o ficheiro dele; sem ele, avisa.
  Roda: node --test src/lib/notifications/e1353-canal-do-push.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { MATRIZ_NOTIFICACOES } from "../../config/matriz-notificacoes.ts";
import * as expo from "./expo-push.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const { CANAIS_ANDROID, CANAL_DA_CATEGORIA, canalDoEvento, montarMensagens } = expo as unknown as {
  CANAIS_ANDROID: readonly string[];
  CANAL_DA_CATEGORIA: Record<string, string>;
  canalDoEvento: (e: string | null | undefined) => string;
  montarMensagens: (t: string[], p: { title: string; body: string; url?: string; categoria?: string | null; canal?: string | null }) => { channelId: string }[];
};

/** Viva-Nomads-App › src/canais.ts › CANAIS (ids, na ordem), main 1dcb3d9. */
const CANAIS_DO_APP = ["mensagens", "lembretes", "decisoes", "seguranca", "outros-avisos", "sugestoes"];
/** Viva-Nomads-App › src/canais.ts › CANAL_DA_CATEGORIA (os botões), main 1dcb3d9. */
const CANAL_DO_BOTAO_NO_APP: Record<string, string> = { mensagem: "mensagens", proposta: "decisoes", visita: "decisoes", assinatura: "decisoes" };

/**
 * ORDEM-DUET-2027 (dúvida 1): a pasta do app ao lado. O Linux distingue maiúsculas, por isso procuram-se os dois nomes
 * (o do GitHub e o do clone em minúsculas); sem nenhum, a trava avisa em vez de saltar a leitura em silêncio.
 */
export const PASTAS_DO_APP = ["../Viva-Nomads-App", "../viva-nomads-app"] as const;

test("E1353 C1 — a lista do servidor bate com a do app (os seis ids, na mesma ordem)", (t) => {
  assert.deepEqual([...CANAIS_ANDROID], CANAIS_DO_APP);
  const pasta = PASTAS_DO_APP.find((p) => existsSync(`${p}/src/canais.ts`));
  if (!pasta) t.diagnostic(`AVISO: nenhum src/canais.ts do app ao lado (${PASTAS_DO_APP.join(" nem ")}); só a cópia espelhada foi conferida.`);
  const doApp = pasta ? `${pasta}/src/canais.ts` : null;
  if (doApp) {
    const fonte = readFileSync(doApp, "utf8");
    const bloco = fonte.slice(fonte.indexOf("export const CANAIS"), fonte.indexOf("] as const", fonte.indexOf("export const CANAIS")));
    assert.deepEqual([...bloco.matchAll(/id: "([^"]+)"/g)].map((m) => m[1]), [...CANAIS_ANDROID], doApp);
  }
});

test("E1353 C2 — o mapa fixo categoria da matriz → canal", () => {
  assert.deepEqual(CANAL_DA_CATEGORIA, {
    mensagens: "mensagens",
    lembretes: "lembretes",
    decisao: "decisoes",
    seguranca: "seguranca",
    outros: "outros-avisos",
    sugestoes: "sugestoes",
  });
});

test("E1353 C3 — todo evento da matriz vai ao canal da sua categoria; um push de cada categoria leva o id certo", () => {
  const vistas = new Set<string>();
  for (const [evento, l] of Object.entries(MATRIZ_NOTIFICACOES) as [string, { categoria: string }][]) {
    const esperado = CANAL_DA_CATEGORIA[l.categoria];
    assert.ok(CANAIS_ANDROID.includes(esperado), `${evento}: ${l.categoria}`);
    assert.equal(canalDoEvento(evento), esperado, evento);
    if (vistas.has(l.categoria)) continue;
    vistas.add(l.categoria);
    const [m] = montarMensagens(["ExponentPushToken[a]"], { title: "T", body: "B", canal: canalDoEvento(evento) });
    assert.equal(m.channelId, esperado, `push de ${evento} (${l.categoria})`);
  }
  assert.deepEqual([...vistas].sort(), Object.keys(CANAL_DA_CATEGORIA).sort(), "a matriz tem evento de cada categoria");
});

test("E1353 C4 — avisos da equipe (só admin, categoria outros) → outros-avisos", () => {
  for (const e of ["chamado_equipe", "documento_recebido", "alerta_backup_falhou", "alerta_email_falhou", "alerta_codigo_comprimento", "alerta_ocupacao_busca"]) {
    assert.equal(canalDoEvento(e), "outros-avisos", e);
  }
});

test("E1353 C5 — nenhum push sai sem um dos seis ids: nunca \"avisos\"; evento fora da matriz ou canal inválido → outros-avisos", () => {
  for (const canal of [undefined, null, "", "avisos", "qualquer", "Mensagens"]) {
    const [m] = montarMensagens(["ExponentPushToken[a]"], { title: "T", body: "B", canal });
    assert.equal(m.channelId, "outros-avisos", String(canal));
  }
  for (const e of [undefined, null, "", "adiado", "evento_inexistente"]) assert.equal(canalDoEvento(e), "outros-avisos", String(e));
  for (const c of CANAIS_ANDROID) assert.equal(montarMensagens(["ExponentPushToken[a]"], { title: "T", body: "B", canal: c })[0].channelId, c);
  assert.doesNotMatch(fonteSemComentarios(readFileSync("src/lib/notifications/expo-push.ts", "utf8")), /["']avisos["']/);
});

test("E1353 C6 — os botões (categoryId) caem no mesmo canal que o app espera", () => {
  for (const [evento, botao] of [["new_message", "mensagem"], ["proposta_recebida", "proposta"], ["proposta_vencendo", "proposta"], ["visita_pedida", "visita"], ["visita_remarcada", "visita"]]) {
    assert.equal(canalDoEvento(evento), CANAL_DO_BOTAO_NO_APP[botao], evento);
  }
});

test("E1353 C7 — todo envio escolhe o canal: notify (pelo evento), adiado (pelo evento original), equipe e teste; o FCM também leva", () => {
  const srv = readFileSync("src/lib/notifications/push-servidor.ts", "utf8");
  assert.match(srv, /evento: p\.event, categoria: categoriaDoEvento\(p\.event\), canal: canalDoEvento\(p\.event\) \}\)/);
  assert.match(srv, /evento: "adiado", categoria: categoriaDoEvento\(l\.evento\), canal: canalDoEvento\(l\.evento\) \}\)/);
  assert.match(readFileSync("src/lib/notifications/push-admins.ts", "utf8"), /sendPushParaUsuarios\(ids, \{ \.\.\.c, canal: CANAL_DA_CATEGORIA\.outros \}\)/);
  assert.match(readFileSync("src/lib/data/push-actions.ts", "utf8"), /canal: CANAL_DA_CATEGORIA\.outros,/);
  const push = readFileSync("src/lib/notifications/push.ts", "utf8");
  assert.match(push, /\n  canal: CanalAndroid;\n/, "o canal é obrigatório no conteúdo do envio");
  assert.match(push, /android: \{ priority: "HIGH", notification: \{ channel_id: canalValido\(c\.canal\) \} \}/);
  // Toda chamada de envio no código passa o canal (a tipagem obriga; aqui, a contagem).
  const chamadas = [srv, readFileSync("src/lib/notifications/push-admins.ts", "utf8"), readFileSync("src/lib/data/push-actions.ts", "utf8")]
    .flatMap((s) => [...s.matchAll(/\bsendPush(?:ParaUsuarios)?\(([\s\S]*?)\)(?:\.catch|;)/g)].map((m) => m[1]));
  assert.equal(chamadas.length, 4, chamadas.join("\n---\n"));
  for (const c of chamadas) assert.match(c, /canal/, c);
});
