/*
  L1 (ordem do coordenador, 17/12): /privacidade e /termos alinhadas com o código. A trava abre as DUAS páginas de verdade
  (o page.tsx real, desenhado com renderToStaticMarkup, mais as descrições para o Google) e confere:
   • L1-1: nenhuma das duas diz "comissão", "inquilino" nem uma forma do português de Portugal da lista FORMAS_DE_PORTUGAL;
   • L1-2: Termos §8 — começa pela regra única exata (TEXTO_REGRA_UNICA, com a renovação: "a renovação nunca se omite",
     varredura de 12/12, regra.ts; correção da cerca pelo coordenador, 17/12), a escada é FRASE_ESCADA_TAXAS e o exemplo é o
     da função (src/lib/comissao.ts) com as constantes; nenhuma percentagem fora da escada;
   • L1-3: os textos aprovados (A a G) e as constantes (CONTATO_NUNCA_TROCADO, SELO_DOCUMENTO_CONFERIDO_PELA_VIVA,
     GARANTIA_DISPONIVEL_HOJE, TEXTO_EXCLUSAO_CONTA); a CAF fora da tabela; o bloco de revisão jurídica com a linha da G.
  Roda: node --test src/lib/legal/l1-privacidade-termos-guardas.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  CONTATO_NUNCA_TROCADO,
  FRASE_ESCADA_TAXAS,
  GARANTIA_DISPONIVEL_HOJE,
  SELO_DOCUMENTO_CONFERIDO_PELA_VIVA,
} from "../../config/textos-regulados.ts";
import { FAIXAS_COMISSAO_PADRAO, TAXA_COMISSAO_PADRAO, TEXTO_REGRA_UNICA, VEZES_DA_TAXA_TEXTO, pctTexto } from "../cobranca/regra.ts";
import { valorComissao } from "../comissao.ts";
import { TEXTO_EXCLUSAO_CONTA } from "../conta/apagar-conta.ts";
import { formatBRL } from "../utils.ts";
import { HORAS_FOLGA_ENDERECO, TEXTO_ENDERECO_EXATO } from "../visitas/endereco-visita.ts";

register("./l1-render-harness/loader.mjs", import.meta.url);

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ARQ = { termos: "src/app/(public)/termos/page.tsx", privacidade: "src/app/(public)/privacidade/page.tsx" } as const;

/** O texto que a pessoa lê: o HTML desenhado sem marcas, com os espaços (e o espaço fixo do R$) normalizados. */
const texto = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/[\s\u00a0]+/g, " ")
    .trim();
const norm = (s: string) => s.replace(/[\s\u00a0]+/g, " ").trim();

type Pagina = { default: () => unknown; metadata: { title?: unknown; description?: unknown } };
async function pagina(nome: keyof typeof ARQ) {
  const m = (await import(new URL(`../../../${ARQ[nome]}`, import.meta.url).href)) as Pagina;
  const corpo = texto(renderToStaticMarkup(h(m.default as () => null)));
  return { corpo, google: norm(`${String(m.metadata.title)} ${String(m.metadata.description)}`), fonte: readFileSync(RAIZ + ARQ[nome], "utf8") };
}
const termos = await pagina("termos");
const privacidade = await pagina("privacidade");

/** Palavra inteira com acentos: o \\b do JavaScript não vê "ã" nem "ó" como letra, por isso a fronteira é por \\p{L}. */
const palavra = (corpo: string) => new RegExp(`(?<!\\p{L})(?:${corpo})(?!\\p{L})`, "iu");

/** Formas do português de Portugal que não valem nas páginas (pt-BR entre parênteses no nome). */
export const FORMAS_DE_PORTUGAL: Array<[string, RegExp]> = [
  ["utilizador (usuário)", palavra("utilizador(?:es|a|as)?")],
  ["registo (registro)", palavra("registos?")],
  ["ecrã (tela)", palavra("ecrãs?")],
  ["telemóvel (celular)", palavra("telem[óo]ve(?:l|is)")],
  ["equipa (equipe)", palavra("equipas?")],
  ["facto (fato)", palavra("factos?")],
  ["contacto (contato)", palavra("contact(?:o|os|ar|e)")],
  ["secção (seção)", palavra("sec[çc](?:ão|ões)")],
  ["actual (atual)", palavra("actua(?:l|is|lizad[oa]s?|lização)")],
  ["excepção (exceção)", palavra("excep[çc](?:ão|ões)")],
  ["acção (ação)", palavra("ac[çc](?:ão|ões)")],
  ["direcção (direção)", palavra("direc[çc](?:ão|ões)")],
  ["óptimo (ótimo)", palavra("[óo]ptim[oa]s?")],
  ["objectivo (objetivo)", palavra("objectiv[oa]s?")],
  ["receção (recepção)", palavra("rece[çc]ão")],
  ["aceites, particípio (aceitos)", palavra("(?:já|foram|são|ser|sido)\\s+aceites")],
  ["palavra-passe (senha)", palavra("palavras?-passe")],
];

const PROIBIDOS: Array<[string, RegExp]> = [
  ["comissão", palavra("comiss(?:ão|ões|ao|oes)")],
  ["inquilino", palavra("inquilin[oa]s?")],
  ...FORMAS_DE_PORTUGAL,
];

function achados(onde: string, t: string): string[] {
  return PROIBIDOS.flatMap(([nome, re]) => {
    const m = re.exec(t);
    return m ? [`${onde}: "${nome}" em …${t.slice(Math.max(0, m.index - 30), m.index + 40)}…`] : [];
  });
}

test("L1-1 — as duas páginas e as descrições para o Google: sem comissão, inquilino nem forma de Portugal", () => {
  const todos = [
    ...achados("/termos", termos.corpo),
    ...achados("/termos (Google)", termos.google),
    ...achados("/privacidade", privacidade.corpo),
    ...achados("/privacidade (Google)", privacidade.google),
  ];
  assert.deepEqual(todos, []);
});

test("L1-1b — a própria trava apanha o que diz apanhar (amostra)", () => {
  assert.equal(achados("x", "a comissão paga pelo inquilino, no ecrã do utilizador; óptimo").length, 5);
  assert.deepEqual(achados("x", "um imóvel equipado, a ação certa, a seção 8, o contato"), []);
  assert.deepEqual(achados("x", "o morador paga a taxa de serviço; telefone e e-mail nunca são trocados"), []);
});

const EXEMPLO = { meses: 3, aluguelMensal: 3000, taxa: TAXA_COMISSAO_PADRAO };
const TEXTO_EXEMPLO = norm(
  `Exemplo: contrato de ${EXEMPLO.meses} meses com aluguel de ${formatBRL(EXEMPLO.aluguelMensal)} por mês, na faixa de ${pctTexto(EXEMPLO.taxa)}: taxa de serviço de ${formatBRL(valorComissao(EXEMPLO.aluguelMensal, EXEMPLO.meses, EXEMPLO.taxa))}.`,
);

test("L1-2 — Termos §8: a regra única exata, a escada da constante, o exemplo da função, nenhuma percentagem fora da escada", () => {
  assert.equal(valorComissao(3000, 3, TAXA_COMISSAO_PADRAO), 1080, "o exemplo aprovado: R$ 1.080");
  assert.equal(TEXTO_EXEMPLO, "Exemplo: contrato de 3 meses com aluguel de R$ 3.000 por mês, na faixa de 12%: taxa de serviço de R$ 1.080.");
  const i = termos.corpo.indexOf("8. Taxa de serviço e indicações");
  assert.ok(i > 0, "o título da seção 8");
  const s8 = termos.corpo.slice(i);
  assert.ok(TEXTO_REGRA_UNICA.includes(VEZES_DA_TAXA_TEXTO) && /renova/.test(VEZES_DA_TAXA_TEXTO), "a regra única diz a renovação");
  assert.ok(
    s8.startsWith(`8. Taxa de serviço e indicações ${norm(TEXTO_REGRA_UNICA)} ${norm(FRASE_ESCADA_TAXAS)} O morador não paga taxa de serviço. ${TEXTO_EXEMPLO}`),
    s8,
  );
  assert.equal(s8.split(norm(TEXTO_REGRA_UNICA)).length, 2, "a regra única uma vez só, sem frase de renovação escrita à mão");
  assert.equal((s8.match(/renova/gi) ?? []).length, (TEXTO_REGRA_UNICA.match(/renova/gi) ?? []).length, "a renovação só pela constante");
  assert.ok(s8.includes("As recompensas do programa de indicação são liberadas apenas após o evento qualificador real"), s8);
  const escada = new Set(FAIXAS_COMISSAO_PADRAO.filter((f) => !f.negociavel).map((f) => pctTexto(f.taxa)));
  const fora = [...termos.corpo.matchAll(/\d+(?:,\d+)?%/g)].map((m) => m[0]).filter((p) => !escada.has(p));
  assert.deepEqual(fora, [], "percentagens fora da escada");
  assert.doesNotMatch(termos.corpo, /cobrada na assinatura|condição negociada|20 ou mais/i);
  assert.doesNotMatch(termos.fonte, /\b1\.080\b|\b9\.000\b|12%|10%|8%|6%/, "números da seção 8 escritos à mão no page.tsx");
});

test("L1-3 — Termos: os textos aprovados A, B e C e as constantes", () => {
  assert.equal(termos.google, "Termos de Uso Termos de Uso do Viva Nomads. A plataforma conecta proprietários e moradores e não é parte do contrato de locação.");
  assert.ok(termos.corpo.includes("4. Verificação de moradores (em breve)"));
  assert.ok(termos.corpo.includes("A plataforma cobra do proprietário a taxa de serviço (seção 8) e, quando contratados, serviços opcionais."));
  const s6 = termos.corpo.slice(termos.corpo.indexOf("6. Qualificação do imóvel"), termos.corpo.indexOf("7. Simulador"));
  assert.ok(s6.trim().endsWith(SELO_DOCUMENTO_CONFERIDO_PELA_VIVA), s6);
  assert.ok(termos.corpo.includes(GARANTIA_DISPONIVEL_HOJE));
});

test("L1-3 — Privacidade: os textos aprovados A, E, F e G e as constantes", () => {
  assert.ok(privacidade.google.includes("proprietários e moradores"), privacidade.google);
  assert.ok(privacidade.corpo.includes("7. Verificação de identidade do morador (em breve)"));
  assert.ok(privacidade.corpo.includes("cobrar a taxa de serviço e os serviços opcionais"));
  assert.doesNotMatch(privacidade.corpo, /cobrar assinatura/i);
  assert.ok(privacidade.corpo.includes(`Após o aceite, aparece a identidade (nome e foto); ${CONTATO_NUNCA_TROCADO}, e a conversa segue toda pela plataforma.`));
  assert.ok(
    privacidade.corpo.includes(
      `Asaas Cobrança da taxa de serviço do proprietário, ${VEZES_DA_TAXA_TEXTO}; o aluguel é pago pelo morador direto ao proprietário, fora da plataforma`,
    ),
  );
  assert.doesNotMatch(privacidade.corpo, /\bCAF\b|Combate à Fraude|biometria/i, "a CAF sai da tabela (nenhum provedor contratado)");
  assert.ok(privacidade.corpo.includes(norm(TEXTO_EXCLUSAO_CONTA)));
  assert.match(privacidade.fonte, /PONTOS PARA REVISÃO JURÍDICA/);
  assert.ok(
    privacidade.fonte.includes(
      "[ ] Provedor de verificação de identidade: entra na tabela só quando contratado pela LTDA (transferência internacional: pauta da Dra. Beatriz).",
    ),
  );
});

/*
  A21 na Privacidade §4 (texto F da ordem L1, 17/12: "a seguir, a frase do A21 pela constante (3 horas interpoladas)";
  esperou a fusão do #4832, que trouxe TEXTO_ENDERECO_EXATO). A frase vem logo depois do fim aprovado da §4, igual à
  constante, uma vez só, e o page.tsx não escreve a regra nem as horas à mão.
*/
test("A21 — Privacidade §4: o fim aprovado seguido da frase única do endereço exato (constante, horas interpoladas)", () => {
  assert.match(TEXTO_ENDERECO_EXATO, new RegExp(`até ${HORAS_FOLGA_ENDERECO} horas? depois do horário marcado`), "as horas vêm da regra");
  const fim = `Após o aceite, aparece a identidade (nome e foto); ${CONTATO_NUNCA_TROCADO}, e a conversa segue toda pela plataforma.`;
  const i = privacidade.corpo.indexOf("4. Compartilhamento");
  const s4 = privacidade.corpo.slice(i, privacidade.corpo.indexOf("5. Suboperadores", i));
  assert.ok(i > 0 && s4.trim().endsWith(`${fim} ${norm(TEXTO_ENDERECO_EXATO)}`), s4);
  assert.equal(privacidade.corpo.split(norm(TEXTO_ENDERECO_EXATO)).length, 2, "a frase do A21 uma vez só");
  assert.match(privacidade.fonte, /import \{ TEXTO_ENDERECO_EXATO \} from "@\/lib\/visitas\/endereco-visita";/);
  assert.doesNotMatch(privacidade.fonte, /endere[çc]o exato só aparece|\d+\s*horas? depois do horário/i, "a regra do A21 escrita à mão");
});

test("L1-3 — as duas páginas com a mesma data de 'Última atualização'", () => {
  const data = (t: string) => /Última atualização: (\d{1,2} de [a-zç]+ de \d{4})/.exec(t)?.[1];
  assert.ok(data(termos.corpo));
  assert.equal(data(termos.corpo), data(privacidade.corpo));
});
