/*
  E1385 (ORDEM-DUET-2258 e 2261, decisões do coordenador, mensagens 127 e 128) — o "24 h" de disponibilidade lia-se como
  promessa e sai de TODOS os sítios: ajuda, botão "Falar com a Viva", cabeçalho do chat, Como funciona, aviso de chat
  fora do ar, rodapé dos e-mails, chamado aberto e instruções ao modelo da Viva. O prazo de uma pessoa só aparece
  interpolado da fonte (PRAZO_PESSOA); escrito à mão falha, nem que diga 24 horas. Cerca: "sessão de 24 h"
  (E1319/E1320) e "aviso das 24 h" (E1283) ficam.
  A trava corre o detector sobre os TEXTOS REAIS: o trecho de cada superfície lido do ficheiro, com as constantes
  resolvidas pelo valor verdadeiro de src/config/atendimento.ts.
  Roda: node --test src/lib/atendimento/e1385-sem-24h-atendimento.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import * as atendimentoConfig from "../../config/atendimento.ts";
import { INDISPONIVEL_CHAT, SYSTEM_VIVA_CHAT } from "./viva-chat.ts";
import { fontes } from "./viva-prompt.ts";
import { AVISO_VIVA } from "./viva-regras.ts";
import * as contaAjuda from "../conta/ajuda.ts";

/** As constantes que as superfícies usam, com o valor real. */
const atendimento: Record<string, unknown> = { ...atendimentoConfig, ...contaAjuda };
import { JANELA_24H, PALAVRAS_DE_ATENDIMENTO, vinteQuatroHDeAtendimento } from "./vinte-quatro-h.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const TEXTO_AJUDA = "O Assistente Viva responde a qualquer hora. Quando o seu caso precisa de uma pessoa da equipe, mostramos o prazo de resposta.";

test("detector: '24 h' a menos de 60 caracteres de assistente/atendimento/suporte/chat/responde/Falar com (antes ou depois, sem caixa)", () => {
  assert.equal(JANELA_24H, 60);
  assert.deepEqual([...PALAVRAS_DE_ATENDIMENTO], ["assistente", "atendimento", "suporte", "chat", "responde", "falar com"]);
  for (const t of [
    "Assistente Viva 24 h · resposta de uma pessoa em até 24 h",
    "Falar com a Viva · 24 h",
    "o suporte responde em até 24 h",
    "24 h de ATENDIMENTO",
    "24h, assistente",
    "resposta em 24 horas do suporte",
    "o chat funciona 24 horas",
    "uma pessoa responde em até 24 h",
  ])
    assert.notDeepEqual(vinteQuatroHDeAtendimento(t), [], t);
});

test("detector: a fronteira dos 60 caracteres (59 de intervalo apanha, 60 não)", () => {
  assert.equal(vinteQuatroHDeAtendimento(`suporte${".".repeat(59)}24 h`).length, 1);
  assert.deepEqual(vinteQuatroHDeAtendimento(`suporte${".".repeat(60)}24 h`), []);
  assert.equal(vinteQuatroHDeAtendimento(`24 h${".".repeat(59)}suporte`).length, 1);
  assert.deepEqual(vinteQuatroHDeAtendimento(`24 h${".".repeat(60)}suporte`), []);
});

test("cerca: a sessão de 24 h (E1319/E1320) e o aviso das 24 h (E1283) não são atendimento — o detector não os apanha", () => {
  for (const t of ["A sua sessão de 24 h terminou. Entre de novo para continuar.", "Enviamos o aviso das 24 h antes da entrada.", "Sem 24 h aqui: 240 horas não contam, 124 h também não."])
    assert.deepEqual(vinteQuatroHDeAtendimento(t), [], t);
  // Só o número 24: 124 h ou 24hs ao lado do suporte não são o "24 h".
  for (const t of ["O suporte guarda 124 h de registo.", "suporte: 24hs de teste"]) assert.deepEqual(vinteQuatroHDeAtendimento(t), [], t);
});

/** O texto visível do elemento com o data-testid, com cada {CONSTANTE} trocada pelo valor real do atendimento. */
function textoReal(arquivo: string, testid: string): string {
  const fonte = fonteSemComentarios(readFileSync(new URL(`../../${arquivo}`, import.meta.url), "utf8")); // o comentário não se vê
  const m = fonte.match(new RegExp(`data-testid="${testid}"[^>]*>([\\s\\S]*?)</p>`));
  assert.ok(m, `${arquivo}: sem o elemento ${testid}`);
  const resolvido = m[1]
    .replace(/\{"\s*"\}/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/\{([A-Z_][A-Z0-9_]*)\}/g, (_, nome: string) => {
      const v = atendimento[nome];
      assert.equal(typeof v, "string", `${arquivo}: {${nome}} não é texto do atendimento`);
      return v as string;
    });
  assert.doesNotMatch(resolvido, /[{}]/, `${arquivo}: expressão por resolver em ${testid}`);
  return resolvido.replace(/\s+/g, " ").trim();
}

const SUPERFICIES: [string, string, string][] = [
  ["/ajuda (cartão Fale com a Viva)", "app/(public)/ajuda/page.tsx", "ajuda-promessa"],
  ["/ajuda/fale-com-a-viva (subtítulo)", "app/(public)/ajuda/fale-com-a-viva/page.tsx", "fale-promessa"],
  ["botão Falar com a Viva", "components/ajuda/falar-com-a-viva.tsx", "falar-com-a-viva"],
  ["/dashboard/conta/ajuda (cartão de contato)", "components/account/tela-ajuda.tsx", "ajuda-contato-linha"],
];

test("os textos reais da ajuda e do botão não têm '24 h' de atendimento", () => {
  for (const [nome, arquivo, testid] of SUPERFICIES) assert.deepEqual(vinteQuatroHDeAtendimento(textoReal(arquivo, testid)), [], nome);
});

test("a ajuda explica o assistente com a frase decidida (sem número), e o botão fica só 'Falar com a Viva'", () => {
  assert.equal(atendimento.TEXTO_ASSISTENTE_AJUDA, TEXTO_AJUDA);
  assert.equal(textoReal("components/account/tela-ajuda.tsx", "ajuda-contato-linha"), TEXTO_AJUDA);
  assert.equal(textoReal("app/(public)/ajuda/page.tsx", "ajuda-promessa"), TEXTO_AJUDA);
  assert.equal(textoReal("app/(public)/ajuda/fale-com-a-viva/page.tsx", "fale-promessa"), TEXTO_AJUDA);
  assert.equal(textoReal("components/ajuda/falar-com-a-viva.tsx", "falar-com-a-viva"), "Falar com a Viva");
  assert.doesNotMatch(TEXTO_AJUDA, /\d/, "o prazo é o do esperaResposta: nenhum número escrito");
});

// ── ORDEM-DUET-2261: o âmbito alargado ──────────────────────────────────────────────────────────────────────────────

/** Os ficheiros de todos os sítios do atendimento (a trava lê-os inteiros, sem comentários). */
const ARQUIVOS = [
  "config/atendimento.ts",
  "app/(public)/ajuda/page.tsx",
  "app/(public)/ajuda/fale-com-a-viva/page.tsx",
  "app/(public)/como-funciona/page.tsx",
  "components/ajuda/falar-com-a-viva.tsx",
  "components/ajuda/viva-chat.tsx",
  "components/ajuda/central-ajuda.tsx",
  "components/account/tela-ajuda.tsx",
  "lib/conta/ajuda.ts",
  "lib/atendimento/viva-chat.ts",
  "lib/atendimento/viva-prompt.ts",
  "lib/atendimento/viva-regras.ts",
  "lib/atendimento/servidor.ts",
];
/** A ÚNICA frase com "24 horas" que pode ficar: a proibição pedida pelo coordenador, nas instruções ao modelo. */
const PROIBICAO = "Nunca diga que o atendimento é 24 horas.";
const fonteDe = (a: string) => fonteSemComentarios(readFileSync(new URL(`../../${a}`, import.meta.url), "utf8"));

test("nenhum '24 h' ou '24 horas' escrito à mão perto do atendimento, em nenhum dos ficheiros dos sítios", () => {
  for (const a of ARQUIVOS) {
    const sem = fonteDe(a).split(PROIBICAO).join(" ");
    assert.deepEqual(vinteQuatroHDeAtendimento(sem), [], a);
  }
});

test("a proibição aparece uma só vez, nas instruções (config/atendimento.ts), e vai para os dois modelos", () => {
  const vezes = ARQUIVOS.map((a) => [a, fonteDe(a).split(PROIBICAO).length - 1] as const).filter(([, n]) => n > 0);
  assert.deepEqual(vezes, [["config/atendimento.ts", 1]]);
  assert.equal(
    atendimento.INSTRUCAO_DISPONIBILIDADE,
    "Nunca diga que o atendimento é 24 horas. Diga que você responde a qualquer hora; quando o caso precisar de uma pessoa da equipe, informe o prazo que o sistema mostra: uma pessoa responde em até 24 h.",
  );
  assert.match(fonteDe("config/atendimento.ts"), /uma pessoa responde em até \$\{PRAZO_PESSOA\}\.`;/, "o prazo da instrução é interpolado");
  for (const [nome, sistema] of [["chat", SYSTEM_VIVA_CHAT], ["chamados (fontes)", fontes()]] as const) {
    assert.ok(sistema.includes(atendimento.INSTRUCAO_DISPONIBILIDADE as string), `${nome}: sem a instrução`);
    assert.doesNotMatch(sistema, /Assistente Viva 24 h/, nome);
    assert.deepEqual(vinteQuatroHDeAtendimento(sistema.split(PROIBICAO).join(" ").replace(/em até 24 h/g, "em até {prazo}")), [], `${nome}: só o prazo interpolado`);
  }
});

test("o prazo de uma pessoa sai da fonte (PRAZO_PESSOA = PROMESSA_HUMANA_H) e a promessa antiga não existe mais", () => {
  assert.equal(atendimento.PRAZO_PESSOA, `${atendimento.PROMESSA_HUMANA_H} h`);
  assert.equal("PROMESSA_ATENDIMENTO" in atendimento, false);
  assert.equal("ASSISTENTE_HORAS" in atendimento, false);
  const raiz = new URL("../../", import.meta.url).pathname;
  const usos: string[] = [];
  const andar = (d: string) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) andar(p);
      else if (/\.(ts|tsx)$/.test(n) && !n.endsWith(".test.ts") && /\b(PROMESSA_ATENDIMENTO|ASSISTENTE_HORAS)\b/.test(fonteSemComentarios(readFileSync(p, "utf8")))) usos.push(p.slice(raiz.length));
    }
  };
  andar(raiz);
  assert.deepEqual(usos, []);
});

test("cabeçalho do chat: 'Assistente Viva · responde a qualquer hora'", () => {
  assert.equal(atendimento.CABECALHO_CHAT, "Assistente Viva · responde a qualquer hora");
  assert.match(fonteDe("components/ajuda/viva-chat.tsx"), /data-testid="chat-cabecalho">\s*\{semPromessa \? "Assistente virtual da Viva Nomads" : CABECALHO_CHAT\}/);
});

test("Como funciona: o mesmo texto da Ajuda", () => {
  assert.equal(textoReal("app/(public)/como-funciona/page.tsx", "cf-prazo-resposta"), `Ficou alguma dúvida? Fale com a Viva · ${TEXTO_AJUDA}`);
});

test("aviso de chat fora do ar: o assistente fora do ar; chamado; uma pessoa em até {prazo} (interpolado)", () => {
  assert.equal(INDISPONIVEL_CHAT, 'O assistente está fora do ar agora. Toque em "Falar com uma pessoa" para abrir um chamado: uma pessoa da equipe responde em até 24 h.');
  assert.match(fonteDe("lib/atendimento/viva-chat.ts"), /export const INDISPONIVEL_CHAT = `[^`]*responde em até \$\{PRAZO_PESSOA\}\.`;/);
});

test("rodapé dos e-mails do atendimento: 'Dúvidas? Fale com a Viva pela Central de Ajuda.'", () => {
  assert.equal(atendimento.RODAPE_EMAIL_ATENDIMENTO, "Dúvidas? Fale com a Viva pela Central de Ajuda.");
  const srv = fonteDe("lib/atendimento/servidor.ts");
  assert.match(srv, /font-size:13px;">\$\{RODAPE_EMAIL_ATENDIMENTO\}<\/p>/);
  assert.doesNotMatch(srv, /Dúvidas: \$\{SUPORTE_EMAIL\}/);
});

test("chamado aberto: 'responde em até {prazo}', com o prazo interpolado (frasePrazo e o aviso da Viva)", () => {
  assert.equal(atendimentoConfig.frasePrazo("p3"), "Uma pessoa da equipe responde em até 24 h.");
  assert.match(atendimentoConfig.frasePrazo("p1"), /uma pessoa responde em até 24 h\.$/);
  assert.match(AVISO_VIVA, /falar com uma pessoa da equipe, que responde em até 24 h\.$/);
  const cfg = fonteDe("config/atendimento.ts");
  assert.equal((cfg.match(/responde em até \$\{PRAZO_PESSOA\}\./g) ?? []).length, 3, "frasePrazo p1, p3 e a instrução");
  assert.match(fonteDe("lib/atendimento/viva-regras.ts"), /que responde em até \$\{PRAZO_PESSOA\}\.`;/);
});

// Cura dos mutantes U1/U2 (Pista 3): "Prazo de uma pessoa da equipe: até 24 h" escrito à mão no viva-prompt passava — a
// janela do detector não tem palavra do atendimento nesse trecho. Nos ficheiros dos sítios, NENHUM "24 h"/"24 horas" fica
// escrito à mão (o prazo sai de PRAZO_PESSOA); as exceções são a proibição pedida e o prazo da manutenção "Média".
const EXCECOES_24H: Record<string, string[]> = {
  "components/ajuda/central-ajuda.tsx": ['<option value="media">Média — atrapalha o dia a dia (24 h)</option>'],
};
test("nenhum '24 h'/'24 horas' escrito à mão nos ficheiros dos sítios (o prazo só por PRAZO_PESSOA)", () => {
  for (const a of ARQUIVOS) {
    let sem = fonteDe(a).split(PROIBICAO).join(" ");
    for (const e of EXCECOES_24H[a] ?? []) {
      assert.equal(sem.split(e).length - 1, 1, `${a}: a exceção "${e}" existe uma vez`);
      sem = sem.split(e).join(" ");
    }
    assert.deepEqual([...sem.matchAll(/(?<!\d)24\s?h(?:oras)?\b/gi)].map((m) => sem.slice(Math.max(0, m.index - 40), m.index + 8)), [], a);
  }
  assert.equal((fonteDe("lib/atendimento/viva-prompt.ts").match(/\$\{PRAZO_PESSOA\}/g) ?? []).length, 2, "os dois prazos do viva-prompt interpolados");
});
