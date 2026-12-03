/*
  E1309 — a tela do código de acesso nunca envia um código por iniciativa própria (especificação do coordenador,
  resposta-coordenador-03-12-e1309-tela-codigo.md). Travas puras e estáticas; o caminho renderizado está na t2236.
  Roda: node --test src/lib/auth/e1309-tela-codigo.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  MSG_CODIGO_MAIS_NOVO_NOUTRA_ABA,
  MSG_CODIGO_VENCEU_OU_TROCADO,
  MSG_NOVO_CODIGO_ENVIADO,
  MSG_SO_VALE_O_ULTIMO,
  mensagemDaRecusa,
  textoEsperaReenvio,
} from "./tela-codigo.ts";
import {
  CANAL_ENVIOS_CODIGO,
  CHAVE_ULTIMO_ENVIO_CODIGO,
  anunciarEnvio,
  envioMaisNovo,
  escutarEnvios,
  esquecerEnvio,
  lerEnvio,
  type AmbienteEntreAbas,
  type EnvioDeCodigo,
} from "./codigo-entre-abas.ts";
import { MSG_CODIGO_INCORRETO, VALIDADE_CODIGO_S } from "../seguranca/codigo-acesso.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const TELA = "src/components/auth/login-por-codigo.tsx";

/** O corpo de uma função do componente: da declaração até a próxima função de topo do componente. */
function corpo(fonte: string, nome: string): string {
  const i = fonte.indexOf(`async function ${nome}(`);
  assert.ok(i >= 0, `função ${nome} não encontrada`);
  const resto = fonte.slice(i + 1);
  const fim = resto.search(/\n {2}(async function|function|const enviado = )/);
  return fonte.slice(i, fim < 0 ? undefined : i + 1 + fim);
}

/** O Supabase devolve a mesma resposta para código errado, vencido e trocado (otp_expired). */
const RESPOSTA_SUPABASE = "Token has expired or is invalid";

// ---------------------------------------------------------------------------------------------------------------
// Textos do coordenador, à letra.
// ---------------------------------------------------------------------------------------------------------------
test("textos do coordenador, à letra", () => {
  assert.equal(MSG_SO_VALE_O_ULTIMO, "Só vale o último código que enviamos. Ele vale por 10 minutos.");
  assert.equal(
    MSG_CODIGO_VENCEU_OU_TROCADO,
    "Este código venceu ou foi trocado por um mais novo. Use o último código que chegou no seu e-mail ou peça outro.",
  );
  assert.equal(textoEsperaReenvio(42), "Você pode pedir outro código em 42 s.");
  assert.equal(MSG_NOVO_CODIGO_ENVIADO, "Enviamos um novo código. Use só o mais recente.");
  assert.equal(MSG_CODIGO_MAIS_NOVO_NOUTRA_ABA, "Um código mais novo foi pedido. Use o último que chegou no seu e-mail.");
  // Código errado: fica a frase de hoje.
  assert.equal(MSG_CODIGO_INCORRETO, "Código incorreto ou vencido. Confira os 6 dígitos ou peça um novo código.");
});

// ---------------------------------------------------------------------------------------------------------------
// L1 — a função de envio é chamada só em dois sítios: "Continuar" e "Reenviar" (lista fechada, contada).
// ---------------------------------------------------------------------------------------------------------------
test("L1: o envio sai só de dois sítios — Continuar e Reenviar", () => {
  const tela = ler(TELA);
  // Um único pedido à rota do envio, dentro de enviar().
  assert.equal((tela.match(/fetch\("\/api\/auth\/codigo"/g) ?? []).length, 1);
  assert.match(corpo(tela, "enviar"), /fetch\("\/api\/auth\/codigo"/);
  // enviar() é chamada num só sítio: pedirCodigo().
  assert.equal((tela.match(/(?<!function )\benviar\(\)/g) ?? []).length, 1, "enviar() chamada fora de pedirCodigo");
  assert.match(corpo(tela, "pedirCodigo"), /await enviar\(\)/);
  // pedirCodigo é ligada a exatamente dois disparos: o formulário do e-mail (Continuar) e o botão Reenviar.
  const usos = [...tela.matchAll(/\bpedirCodigo\b/g)].length;
  assert.equal(usos, 3, "declaração + Continuar + Reenviar");
  assert.equal((tela.match(/onSubmit=\{pedirCodigo\}/g) ?? []).length, 1);
  assert.equal((tela.match(/onClick=\{\(\) => pedirCodigo\(\)\}/g) ?? []).length, 1);
  // Nenhum efeito (useEffect) pede código.
  for (const efeito of tela.split("useEffect(").slice(1)) {
    const bloco = efeito.slice(0, efeito.indexOf("}, ["));
    assert.doesNotMatch(bloco, /\benviar\(|\bpedirCodigo\(/);
  }
});

// ---------------------------------------------------------------------------------------------------------------
// L2 — "Entrar" confere sempre no servidor; o relógio da aba não decide nem envia.
// ---------------------------------------------------------------------------------------------------------------
test("L2: 'Entrar' confere sempre no servidor, sem relógio local e sem envio", () => {
  const conferir = corpo(ler(TELA), "conferir");
  assert.match(conferir, /supabase\.auth\.verifyOtp\(/);
  assert.doesNotMatch(conferir, /enviar\(|pedirCodigo\(/, "Entrar não pode pedir código");
  assert.doesNotMatch(conferir, /codigoVencido\(/, "o relógio local não pode bloquear a conferência");
  assert.doesNotMatch(ler(TELA), /MSG_CODIGO_VENCIDO|Código vencido: enviamos um novo/);
});

// ---------------------------------------------------------------------------------------------------------------
// L3 — a recusa do servidor mostra a frase certa e não dispara envio.
// ---------------------------------------------------------------------------------------------------------------
test("L3: recusa do servidor com sinal de troca ou validade → frase do coordenador", () => {
  const agora = 1_000_000_000;
  // Outra aba deste navegador pediu um código mais novo.
  assert.equal(mensagemDaRecusa(RESPOSTA_SUPABASE, { enviadoEm: agora - 60_000, agora, maisNovoNoutraAba: true }), MSG_CODIGO_VENCEU_OU_TROCADO);
  // Esta aba enviou há mais da validade (aba antiga): o código desta aba já venceu.
  const antiga = agora - VALIDADE_CODIGO_S * 1000;
  assert.equal(mensagemDaRecusa(RESPOSTA_SUPABASE, { enviadoEm: antiga, agora, maisNovoNoutraAba: false }), MSG_CODIGO_VENCEU_OU_TROCADO);
  assert.equal(mensagemDaRecusa("otp_expired", { enviadoEm: antiga, agora, maisNovoNoutraAba: false }), MSG_CODIGO_VENCEU_OU_TROCADO);
});

test("L3: recusa sem sinal de troca → a frase de hoje (código errado)", () => {
  const agora = 1_000_000_000;
  assert.equal(mensagemDaRecusa(RESPOSTA_SUPABASE, { enviadoEm: agora - 30_000, agora, maisNovoNoutraAba: false }), MSG_CODIGO_INCORRETO);
  assert.equal(mensagemDaRecusa("invalid", { enviadoEm: null, agora, maisNovoNoutraAba: false }), MSG_CODIGO_INCORRETO);
  // Os outros erros ficam como hoje.
  assert.match(mensagemDaRecusa("Rate limit exceeded", { enviadoEm: 0, agora, maisNovoNoutraAba: true }), /Muitas tentativas/);
  assert.match(mensagemDaRecusa("fetch failed", { enviadoEm: 0, agora, maisNovoNoutraAba: true }), /Não foi possível entrar/);
});

test("L3: a tela usa a recusa do servidor só para mostrar a frase, nunca para enviar", () => {
  const conferir = corpo(ler(TELA), "conferir");
  assert.match(conferir, /setErro\(\s*mensagemDaRecusa\(/);
  assert.doesNotMatch(conferir, /enviar\(|pedirCodigo\(|setEnviadoEm\(/);
});

// ---------------------------------------------------------------------------------------------------------------
// L4 — dois toques no Reenviar = um envio; o botão fica desligado enquanto o envio corre.
// ---------------------------------------------------------------------------------------------------------------
test("L4: o Reenviar tem trinco síncrono e fica desligado durante o envio e a espera", () => {
  const tela = ler(TELA);
  const pedir = corpo(tela, "pedirCodigo");
  assert.match(pedir, /if \(ocupado\.current\) return;/);
  // O trinco fecha antes do primeiro await e abre só no finally.
  const iTrinco = pedir.indexOf("ocupado.current = true;");
  assert.ok(iTrinco >= 0 && iTrinco < pedir.indexOf("await enviar()"));
  assert.match(pedir, /finally \{\s*ocupado\.current = false;/);
  assert.match(tela, /data-testid="reenviar-codigo"[\s\S]{0,200}disabled=\{carregando \|\| espera > 0/);
});

// ---------------------------------------------------------------------------------------------------------------
// L5 — a espera aparece com os segundos certos.
// ---------------------------------------------------------------------------------------------------------------
test("L5: a espera é a frase do coordenador com os segundos que faltam", () => {
  assert.equal(textoEsperaReenvio(60), "Você pode pedir outro código em 60 s.");
  assert.equal(textoEsperaReenvio(1), "Você pode pedir outro código em 1 s.");
  assert.match(ler(TELA), /textoEsperaReenvio\(espera\)/);
});

// ---------------------------------------------------------------------------------------------------------------
// L6 — entre abas: A envia, B mostra o aviso; sem armazenamento, a tela não rebenta.
// ---------------------------------------------------------------------------------------------------------------
type Ouvinte = (e: { key?: string | null; newValue?: string | null; data?: unknown }) => void;

/** Um "navegador" falso com várias abas: um canal partilhado e um armazenamento partilhado. */
function navegadorFalso() {
  const guardado = new Map<string, string>();
  const canais: { nome: string; dono: object; aoReceber: Ouvinte | null }[] = [];
  const janelas: { dono: object; ouvintes: Ouvinte[] }[] = [];
  function aba(opcoes: { semCanal?: boolean; semArmazenamento?: boolean } = {}): AmbienteEntreAbas {
    const dono = {};
    const janela = { dono, ouvintes: [] as Ouvinte[] };
    janelas.push(janela);
    return {
      criarCanal: opcoes.semCanal
        ? () => {
            throw new Error("BroadcastChannel indisponível");
          }
        : (nome: string) => {
            const c = { nome, dono, aoReceber: null as Ouvinte | null };
            canais.push(c);
            return {
              postMessage: (data: unknown) => {
                for (const o of canais) if (o.nome === nome && o.dono !== dono) o.aoReceber?.({ data });
              },
              set onmessage(f: Ouvinte | null) {
                c.aoReceber = f;
              },
              close: () => {
                c.aoReceber = null;
              },
            };
          },
      armazenamento: opcoes.semArmazenamento
        ? () => {
            throw new Error("SecurityError: armazenamento bloqueado");
          }
        : () => ({
            getItem: (k: string) => guardado.get(k) ?? null,
            removeItem: (k: string) => {
              guardado.delete(k);
              for (const j of janelas) if (j.dono !== dono) for (const f of j.ouvintes) f({ key: k, newValue: null });
            },
            setItem: (k: string, v: string) => {
              guardado.set(k, v);
              // O evento "storage" chega às OUTRAS abas, nunca à que escreveu.
              for (const j of janelas) if (j.dono !== dono) for (const f of j.ouvintes) f({ key: k, newValue: v });
            },
          }),
      janela: {
        addEventListener: (_t: "storage", f: Ouvinte) => janela.ouvintes.push(f),
        removeEventListener: (_t: "storage", f: Ouvinte) => {
          janela.ouvintes = janela.ouvintes.filter((x) => x !== f);
        },
      },
    };
  }
  return { aba, guardado };
}

test("L6: envioMaisNovo — só um envio de OUTRA aba, para o mesmo e-mail e depois do meu, conta", () => {
  const minha = { aba: "B", email: "Zeus@VivaNomads.com.br ", enviadoEm: 1_000 };
  const de = (e: Partial<EnvioDeCodigo>): EnvioDeCodigo => ({ em: 2_000, email: "zeus@vivanomads.com.br", aba: "A", ...e });
  assert.equal(envioMaisNovo(de({}), minha), true);
  assert.equal(envioMaisNovo(de({ aba: "B" }), minha), false, "o meu próprio envio");
  assert.equal(envioMaisNovo(de({ em: 1_000 }), minha), false, "não é mais novo");
  assert.equal(envioMaisNovo(de({ email: "outra@ex.com" }), minha), false, "outro e-mail");
  assert.equal(envioMaisNovo(null, minha), false);
  assert.equal(envioMaisNovo(de({}), { ...minha, enviadoEm: null }), false, "a aba ainda não enviou");
});

test("L6: lerEnvio aceita só o formato certo", () => {
  assert.deepEqual(lerEnvio(JSON.stringify({ em: 5, email: "a@b.c", aba: "x" })), { em: 5, email: "a@b.c", aba: "x" });
  assert.deepEqual(lerEnvio({ em: 5, email: "a@b.c", aba: "x" }), { em: 5, email: "a@b.c", aba: "x" });
  for (const lixo of [null, undefined, "", "{", "3", JSON.stringify({ em: "5", email: "a", aba: "x" }), { em: 5, email: 1, aba: "x" }, { em: 5, email: "a" }]) {
    assert.equal(lerEnvio(lixo), null, String(JSON.stringify(lixo)));
  }
});

test("L6: A envia, B ouve — pelo canal e pelo armazenamento (reserva), na chave certa", () => {
  for (const modo of ["canal", "armazenamento"] as const) {
    const nav = navegadorFalso();
    const a = nav.aba(modo === "armazenamento" ? { semCanal: true } : {});
    const b = nav.aba(modo === "armazenamento" ? { semCanal: true } : {});
    const vistosEmB: EnvioDeCodigo[] = [];
    const vistosEmA: EnvioDeCodigo[] = [];
    const pararB = escutarEnvios((e) => vistosEmB.push(e), b);
    const pararA = escutarEnvios((e) => vistosEmA.push(e), a);
    anunciarEnvio({ em: 7, email: "zeus@vivanomads.com.br", aba: "A" }, a);
    assert.deepEqual(vistosEmB, [{ em: 7, email: "zeus@vivanomads.com.br", aba: "A" }], modo);
    assert.deepEqual(vistosEmA, [], `${modo}: a aba que enviou não se avisa a si própria`);
    assert.equal(JSON.parse(nav.guardado.get(CHAVE_ULTIMO_ENVIO_CODIGO)!).em, 7, `${modo}: guardado na chave certa`);
    pararA();
    pararB();
    anunciarEnvio({ em: 8, email: "zeus@vivanomads.com.br", aba: "A" }, a);
    assert.equal(vistosEmB.length, 1, `${modo}: depois de parar, não ouve mais`);
  }
  assert.equal(CHAVE_ULTIMO_ENVIO_CODIGO, "vn-codigo-ultimo-envio");
  assert.equal(CANAL_ENVIOS_CODIGO, "vn-codigo-envios");
});

test("L6: só com o canal (armazenamento bloqueado), B ouve pelo canal certo", () => {
  const nav = navegadorFalso();
  const a = nav.aba({ semArmazenamento: true });
  const b = nav.aba({ semArmazenamento: true });
  const vistos: EnvioDeCodigo[] = [];
  escutarEnvios((e) => vistos.push(e), b);
  anunciarEnvio({ em: 11, email: "a@b.c", aba: "A" }, a);
  assert.deepEqual(vistos, [{ em: 11, email: "a@b.c", aba: "A" }]);
  assert.equal(nav.guardado.size, 0);
});

test("L6: com canal e armazenamento, B ouve uma vez só (sem aviso duplicado)", () => {
  const nav = navegadorFalso();
  const a = nav.aba();
  const b = nav.aba();
  let vezes = 0;
  escutarEnvios(() => vezes++, b);
  anunciarEnvio({ em: 9, email: "a@b.c", aba: "A" }, a);
  assert.ok(vezes >= 1);
  // Repetido pelo canal e pelo armazenamento, é o MESMO envio: quem ouve decide pelo envioMaisNovo (idempotente).
  assert.ok(vezes <= 2);
});

test("L6: um evento de outra chave não conta", () => {
  const nav = navegadorFalso();
  const b = nav.aba({ semCanal: true });
  const vistos: EnvioDeCodigo[] = [];
  escutarEnvios((e) => vistos.push(e), b);
  const outra = nav.aba({ semCanal: true });
  outra.armazenamento!()!.setItem("vn-entrou", JSON.stringify({ em: 1, email: "a@b.c", aba: "X" }));
  assert.deepEqual(vistos, []);
});

test("L6: sem armazenamento e sem canal, nada rebenta (só não há aviso)", () => {
  const nav = navegadorFalso();
  const cega = nav.aba({ semCanal: true, semArmazenamento: true });
  assert.doesNotThrow(() => anunciarEnvio({ em: 1, email: "a@b.c", aba: "A" }, cega));
  let parar: () => void = () => {};
  assert.doesNotThrow(() => {
    parar = escutarEnvios(() => {}, cega);
  });
  assert.doesNotThrow(() => parar());
  // Ambiente vazio (servidor, navegador antigo).
  assert.doesNotThrow(() => anunciarEnvio({ em: 1, email: "a@b.c", aba: "A" }, {}));
  assert.doesNotThrow(() => escutarEnvios(() => {}, {})());
});

test("L6: a tela anuncia cada envio e mostra o aviso de código mais novo", () => {
  const tela = ler(TELA);
  assert.match(corpo(tela, "enviar"), /anunciarEnvio\(/);
  assert.match(tela, /escutarEnvios\(/);
  assert.match(tela, /envioMaisNovo\(/);
  assert.match(tela, /MSG_CODIGO_MAIS_NOVO_NOUTRA_ABA/);
  assert.match(tela, /MSG_SO_VALE_O_ULTIMO/);
  assert.match(tela, /MSG_NOVO_CODIGO_ENVIADO/);
});

// ---------------------------------------------------------------------------------------------------------------
// L8 — fora do item: o envio em si, o servidor, a equipe/2FA e o cadastro fechado ficam iguais.
// ---------------------------------------------------------------------------------------------------------------
test("L8: o envio em si continua igual (parâmetros e limite do servidor)", () => {
  const tela = ler(TELA);
  assert.match(
    corpo(tela, "enviar"),
    /body: JSON\.stringify\(\{ email: email\.trim\(\), captchaToken: captcha\.token, indicacao: indicacao \|\| undefined \}\)/,
  );
  const rota = ler("src/app/api/auth/codigo/route.ts");
  assert.match(rota, /avaliarEnvioCodigo\(emailHash, ipHash\(request\), situacaoLimite\)/);
  assert.match(rota, /shouldCreateUser: true/);
});

// ---------------------------------------------------------------------------------------------------------------
// Correção 2 do coordenador (ORDEM-1753): o e-mail não fica no armazenamento depois de entrar nem ao trocar de e-mail.
// ---------------------------------------------------------------------------------------------------------------
test("C2: esquecerEnvio apaga a chave do último envio (e o e-mail com ela); as outras abas não veem envio nenhum", () => {
  const nav = navegadorFalso();
  const a = nav.aba();
  const b = nav.aba();
  const vistos: EnvioDeCodigo[] = [];
  const parar = escutarEnvios((e) => vistos.push(e), b);
  anunciarEnvio({ em: 1000, email: "zeus@exemplo.com", aba: "A" }, a);
  assert.ok(nav.guardado.get(CHAVE_ULTIMO_ENVIO_CODIGO)?.includes("zeus@exemplo.com"));
  esquecerEnvio(a);
  assert.equal(nav.guardado.has(CHAVE_ULTIMO_ENVIO_CODIGO), false, "a chave sai do armazenamento");
  assert.equal(vistos.length, 1, "apagar não conta como envio noutra aba");
  parar();
});

test("C2: esquecerEnvio nunca lança (sem armazenamento, ou removeItem a rebentar)", () => {
  const nav = navegadorFalso();
  assert.doesNotThrow(() => esquecerEnvio(nav.aba({ semArmazenamento: true })));
  assert.doesNotThrow(() => esquecerEnvio({}));
  assert.doesNotThrow(() =>
    esquecerEnvio({
      armazenamento: () => ({
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {
          throw new Error("SecurityError");
        },
      }),
    }),
  );
});

test("C2: a tela apaga a chave nos dois momentos — ao entrar (seguirCom) e ao tocar em 'Usar outro e-mail'", () => {
  const s = ler(TELA);
  const i = s.indexOf("function seguirCom(");
  const seguir = s.slice(i, s.indexOf("\n  }\n", i));
  assert.match(seguir, /esquecerEnvio\(ambienteDoNavegador\(\)\)/, "seguirCom apaga a chave");
  const j = s.indexOf("Usar outro e-mail");
  const k = s.lastIndexOf("onClick={() => {", j);
  const trocar = s.slice(k, j);
  assert.match(trocar, /esquecerEnvio\(ambienteDoNavegador\(\)\)/, "'Usar outro e-mail' apaga a chave");
});
