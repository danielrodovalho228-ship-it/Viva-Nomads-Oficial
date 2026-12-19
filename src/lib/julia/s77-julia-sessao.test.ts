/*
  §77, cura da mordida da Pista 3 no #4909 (19/12). O ciclo da conversa por voz, com o microfone e o cliente da ElevenLabs
  falsos, que contam o que acontece de verdade:
    - endSession exatamente uma vez ao encerrar, ao cancelar enquanto liga e ao sair da página (J21, J22, J23);
    - todas as faixas da sondagem do microfone paradas, também quando a ligação falha depois (J19);
    - «Encerrar» em «ligando» volta ao botão (J9);
    - o mudo mostrado é o mesmo que o setMicMuted recebeu, e o anel só está ativo em «conversa» (J24, J26);
    - só a fala da IA aparece, e a conversa nova começa limpa, sem a fala nem o mudo da anterior (J25, J27, J34).
  A conversa é gravada e transcrita: a sessão e o microfone têm de fechar quando a pessoa manda parar.
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SessaoJulia, anelAtivo, rotuloDoAnel, type DepsDaSessao, type OpcoesDaSessao, type VistaDaSessao } from "./sessao.ts";
import { ESTADO_INICIAL_JULIA, proximoEstadoJulia, type EventoJulia } from "./estado.ts";
import { TEXTOS_JULIA } from "./textos.ts";

const ler = (p: string) => readFileSync(p, "utf8");

/** Uma promessa que o teste resolve quando quiser (para parar o fluxo a meio). */
function adiada<T>() {
  let resolver!: (v: T) => void;
  let rejeitar!: (e: unknown) => void;
  const promessa = new Promise<T>((res, rej) => {
    resolver = res;
    rejeitar = rej;
  });
  return { promessa, resolver, rejeitar };
}

/** O mundo falso: microfone com faixas que contam stop(), cliente que conta sessões, endSession e setMicMuted. */
function mundo(opcoes: { agenteId?: string | null; microfone?: "dado" | "negado"; ligacao?: "abre" | "falha" } = {}) {
  const conta = { pedidosMic: 0, faixas: 0, faixasParadas: 0, sessoes: 0, endSession: 0, mudos: [] as boolean[] };
  const eventos: EventoJulia[] = [];
  const vistas: VistaDaSessao[] = [];
  let opcoesDaSessao: OpcoesDaSessao | null = null;
  let micAdiado: ReturnType<typeof adiada<{ getTracks(): { stop(): void }[] }>> | null = null;
  let sessaoAdiada: ReturnType<typeof adiada<void>> | null = null;
  const novoFluxo = () => {
    const faixas = [0, 1].map(() => ({ stop: () => void (conta.faixasParadas += 1) }));
    conta.faixas += faixas.length;
    return { getTracks: () => faixas };
  };
  const deps: DepsDaSessao = {
    agenteId: opcoes.agenteId === undefined ? "agente-falso" : opcoes.agenteId,
    pedirMicrofone: () => {
      conta.pedidosMic += 1;
      if (opcoes.microfone === "negado") return Promise.reject(Object.assign(new Error("recusado"), { name: "NotAllowedError" }));
      if (micAdiado) return micAdiado.promessa;
      return Promise.resolve(novoFluxo());
    },
    carregarCliente: async () => ({
      startSession: async (o: OpcoesDaSessao) => {
        conta.sessoes += 1;
        opcoesDaSessao = o;
        if (sessaoAdiada) await sessaoAdiada.promessa;
        if (opcoes.ligacao === "falha") throw new Error("sem ligação");
        return {
          endSession: async () => void (conta.endSession += 1),
          setMicMuted: (m: boolean) => void conta.mudos.push(m),
        };
      },
    }),
  };
  const sessao = new SessaoJulia(deps, (ev) => eventos.push(ev), (v) => vistas.push(v));
  return {
    sessao,
    conta,
    eventos,
    vistas,
    get opcoes() {
      return opcoesDaSessao;
    },
    segurarMicrofone() {
      micAdiado = adiada();
      return { soltar: () => micAdiado!.resolver(novoFluxo()) };
    },
    segurarSessao() {
      sessaoAdiada = adiada();
      return { soltar: () => sessaoAdiada!.resolver() };
    },
  };
}

const esperar = () => new Promise((r) => setTimeout(r, 0));

// ── J22, J21, J23: a sessão fecha de facto ────────────────────────────────────────────────────────────────────────

test("J22: «Encerrar a conversa» fecha a sessão de voz exatamente uma vez", async () => {
  const m = mundo();
  await m.sessao.ligar();
  assert.deepEqual(m.eventos, [{ tipo: "ligou" }]);
  m.sessao.encerrar();
  m.sessao.encerrar();
  await esperar();
  assert.equal(m.conta.endSession, 1);
});

test("J21: cancelar enquanto liga fecha a sessão que abre depois, e o estado não volta a «conversa»", async () => {
  const m = mundo();
  const s = m.segurarSessao();
  const ligar = m.sessao.ligar();
  await esperar();
  assert.equal(m.conta.sessoes, 1, "a sessão já foi pedida");
  m.sessao.encerrar();
  s.soltar();
  await ligar;
  assert.equal(m.conta.endSession, 1, "a sessão que abriu depois do cancelamento foi fechada");
  assert.deepEqual(m.eventos, [], "nenhum «ligou» depois do cancelamento");
});

test("J21: cancelar enquanto o microfone é pedido não chega a abrir sessão", async () => {
  const m = mundo();
  const mic = m.segurarMicrofone();
  const ligar = m.sessao.ligar();
  m.sessao.encerrar();
  mic.soltar();
  await ligar;
  assert.equal(m.conta.sessoes, 0);
  assert.equal(m.conta.faixasParadas, m.conta.faixas, "a sondagem tardia também é parada");
  assert.deepEqual(m.eventos, []);
});

test("J23: sair da página com a conversa aberta fecha a sessão (uma vez)", async () => {
  const m = mundo();
  await m.sessao.ligar();
  m.sessao.desmontar();
  await esperar();
  assert.equal(m.conta.endSession, 1);
});

test("J23: o componente chama a saída da sessão ao desmontar", () => {
  assert.match(ler("src/components/julia/julia-secao.tsx"), /useEffect\(\(\) => \(\) => sessao\.desmontar\(\), \[sessao\]\);/);
});

test("depois de encerrar, a desconexão que a própria sessão avisa não muda o estado", async () => {
  const m = mundo();
  await m.sessao.ligar();
  m.sessao.encerrar();
  m.opcoes!.onDisconnect({ reason: "user" });
  assert.deepEqual(m.eventos, [{ tipo: "ligou" }]);
});

test("a desconexão do agente ou por erro, com a conversa aberta, chega ao estado", async () => {
  const m = mundo();
  await m.sessao.ligar();
  m.opcoes!.onDisconnect({ reason: "error" });
  assert.deepEqual(m.eventos, [{ tipo: "ligou" }, { tipo: "desligou", motivo: "error" }]);
});

// ── J19: o microfone da sondagem ──────────────────────────────────────────────────────────────────────────────────

test("J19: todas as faixas da sondagem do microfone são paradas, também quando a ligação depois falha", async () => {
  const m = mundo({ ligacao: "falha" });
  await m.sessao.ligar();
  assert.deepEqual(m.eventos, [{ tipo: "falhou" }]);
  assert.equal(m.conta.faixas, 2);
  assert.equal(m.conta.faixasParadas, 2);
});

test("J19: sem agente configurado, as faixas são paradas e o estado é «falhou»", async () => {
  const m = mundo({ agenteId: null });
  await m.sessao.ligar();
  assert.deepEqual(m.eventos, [{ tipo: "falhou" }]);
  assert.equal(m.conta.faixasParadas, m.conta.faixas);
  assert.equal(m.conta.sessoes, 0);
});

test("o microfone negado avisa «microfone-negado» e não abre sessão", async () => {
  const m = mundo({ microfone: "negado" });
  await m.sessao.ligar();
  assert.deepEqual(m.eventos, [{ tipo: "microfone-negado" }]);
  assert.equal(m.conta.sessoes, 0);
});

// ── J9: «Encerrar» enquanto liga ──────────────────────────────────────────────────────────────────────────────────

test("J9: «Encerrar» em «ligando» volta ao botão (estado puro)", () => {
  const ligando = ([{ tipo: "tocar" }, { tipo: "comecar" }] as EventoJulia[]).reduce(proximoEstadoJulia, ESTADO_INICIAL_JULIA);
  assert.equal(ligando.fase, "ligando");
  assert.equal(proximoEstadoJulia(ligando, { tipo: "encerrar" }).fase, "fechado");
});

test("J9: o botão «Encerrar» do componente despacha «encerrar» e fecha a sessão", () => {
  const c = ler("src/components/julia/julia-secao.tsx");
  assert.match(c, /function encerrar\(\) \{\s*despachar\(\{ tipo: "encerrar" \}\);\s*sessao\.encerrar\(\);\s*\}/);
  assert.match(c, /onClick=\{encerrar\}/);
});

// ── J24, J26: o anel ──────────────────────────────────────────────────────────────────────────────────────────────

test("J24: o mudo mostrado é o mesmo que o microfone recebeu", async () => {
  const m = mundo();
  await m.sessao.ligar();
  m.sessao.alternarMicrofone();
  assert.deepEqual(m.conta.mudos, [true]);
  assert.equal(m.vistas.at(-1)!.mudo, true);
  assert.equal(rotuloDoAnel(m.vistas.at(-1)!.mudo), TEXTOS_JULIA.toqueParaFalar);
  m.sessao.alternarMicrofone();
  assert.deepEqual(m.conta.mudos, [true, false]);
  assert.equal(m.vistas.at(-1)!.mudo, false);
  assert.equal(rotuloDoAnel(m.vistas.at(-1)!.mudo), TEXTOS_JULIA.toqueParaPausar);
});

test("J24: sem conversa aberta, o anel não mexe no microfone nem no que mostra", () => {
  const m = mundo();
  m.sessao.alternarMicrofone();
  assert.deepEqual(m.conta.mudos, []);
  assert.equal(m.vistas.length, 0);
});

test("J26: o anel só está ativo em «conversa»; o componente usa a regra e o rótulo puros", () => {
  for (const fase of ["fechado", "consentimento", "ligando", "microfone-negado", "falha", "fecho"] as const) assert.equal(anelAtivo(fase), false, fase);
  assert.equal(anelAtivo("conversa"), true);
  const c = ler("src/components/julia/julia-secao.tsx");
  assert.match(c, /disabled=\{!anelAtivo\(estado\.fase\)\}/);
  assert.match(c, /aria-pressed=\{!vista\.mudo\}/);
  assert.equal((c.match(/rotuloDoAnel\(vista\.mudo\)/g) ?? []).length, 2);
});

// ── J25, J27, J34: o que aparece ──────────────────────────────────────────────────────────────────────────────────

test("J25: só a fala da IA aparece; a fala da pessoa não", async () => {
  const m = mundo();
  await m.sessao.ligar();
  m.opcoes!.onMessage({ source: "user", message: "quanto custa anunciar?" });
  assert.equal(m.vistas.at(-1)!.fala, null);
  m.opcoes!.onMessage({ source: "ai", message: "Anunciar é grátis." });
  assert.equal(m.vistas.at(-1)!.fala, "Anunciar é grátis.");
});

test("J27 e J34: a conversa nova começa sem a fala nem o mudo da anterior", async () => {
  const m = mundo();
  await m.sessao.ligar();
  m.opcoes!.onMessage({ source: "ai", message: "Olá." });
  m.sessao.alternarMicrofone();
  assert.deepEqual(m.vistas.at(-1), { fala: "Olá.", mudo: true });
  m.sessao.encerrar();
  const ligar = m.sessao.ligar();
  assert.deepEqual(m.vistas.at(-1), { fala: null, mudo: false }, "limpa já no começo da ligação");
  await ligar;
  assert.equal(m.conta.endSession, 1);
});

test("a fala de uma sessão já encerrada não aparece na seguinte", async () => {
  const m = mundo();
  await m.sessao.ligar();
  const antiga = m.opcoes!;
  m.sessao.encerrar();
  await m.sessao.ligar();
  antiga.onMessage({ source: "ai", message: "fala velha" });
  assert.equal(m.vistas.at(-1)!.fala, null);
});

// ── O componente só liga pela sessão ──────────────────────────────────────────────────────────────────────────────

test("o componente liga só depois do consentimento, pela sessão, e o cliente da ElevenLabs só por import()", () => {
  const c = ler("src/components/julia/julia-secao.tsx");
  assert.match(c, /if \(!pedeMicrofone\(estado\)\) return;\s*void sessao\.ligar\(\);/);
  assert.equal((c.match(/sessao\.ligar\(\)/g) ?? []).length, 1);
  assert.match(c, /pedirMicrofone: \(\) => navigator\.mediaDevices\.getUserMedia\(\{ audio: true \}\)/);
  assert.match(c, /carregarCliente: async \(\) => \(await import\("@elevenlabs\/client"\)\)\.Conversation/);
});

// ── Remordida da Pista 3 no #4909 (comentário 7869603287, 19/12): C5, C8, K13, K19, K21 ────────────────────────────

/**
 * Um mundo em que cada pedido de microfone, cada carga do cliente e cada sessão tem a sua própria promessa, que o
 * teste resolve ou rejeita quando quiser. Assim a tentativa antiga e a nova podem acabar por qualquer ordem.
 */
function mundoEmFila() {
  type Fluxo = { getTracks(): { stop(): void }[] };
  const fluxo = (): Fluxo => ({ getTracks: () => [{ stop: () => undefined }] });
  const mics: ReturnType<typeof adiada<Fluxo>>[] = [];
  const clientes: ReturnType<typeof adiada<void>>[] = [];
  const inicios: ReturnType<typeof adiada<void>>[] = [];
  const sessoes: { opcoes: OpcoesDaSessao; endSession: number }[] = [];
  const eventos: EventoJulia[] = [];
  const deps: DepsDaSessao = {
    agenteId: "agente-falso",
    pedirMicrofone: () => {
      const d = adiada<Fluxo>();
      mics.push(d);
      return d.promessa;
    },
    carregarCliente: async () => {
      const d = adiada<void>();
      clientes.push(d);
      await d.promessa;
      return {
        startSession: async (opcoes: OpcoesDaSessao) => {
          const s = { opcoes, endSession: 0 };
          sessoes.push(s);
          const d2 = adiada<void>();
          inicios.push(d2);
          await d2.promessa;
          return { endSession: async () => void (s.endSession += 1), setMicMuted: () => undefined };
        },
      };
    },
  };
  const sessao = new SessaoJulia(deps, (ev) => eventos.push(ev), () => undefined);
  return { sessao, mics, clientes, inicios, sessoes, eventos, fluxo };
}

const recusa = () => Object.assign(new Error("recusado"), { name: "NotAllowedError" });

test("K13: a recusa do microfone da tentativa antiga não leva a ligação nova a «microfone negado»", async () => {
  const m = mundoEmFila();
  const antiga = m.sessao.ligar();
  await esperar();
  m.sessao.encerrar(); // encerra enquanto o navegador pergunta pelo microfone
  const nova = m.sessao.ligar(); // toca outra vez: com o consentimento dado, vai direto a «ligando»
  await esperar();
  assert.equal(m.mics.length, 2);
  m.mics[0].rejeitar(recusa()); // só agora o pedido antigo é recusado
  await antiga;
  assert.deepEqual(m.eventos, [], "a recusa antiga não avisa nada");
  m.mics[1].resolver(m.fluxo());
  await esperar();
  m.clientes[0].resolver();
  await esperar();
  m.inicios[0].resolver();
  await nova;
  assert.deepEqual(m.eventos, [{ tipo: "ligou" }], "a ligação nova liga, sem «microfone-negado»");
});

test("K19: a falha da carga do cliente da tentativa antiga não leva a ligação nova a «falha»", async () => {
  const m = mundoEmFila();
  const antiga = m.sessao.ligar();
  m.mics[0].resolver(m.fluxo());
  await esperar();
  assert.equal(m.clientes.length, 1, "a tentativa antiga está a carregar o cliente");
  m.sessao.encerrar();
  const nova = m.sessao.ligar();
  m.mics[1].resolver(m.fluxo());
  await esperar();
  m.clientes[0].rejeitar(new Error("o cliente antigo não carregou"));
  await antiga;
  assert.deepEqual(m.eventos, [], "a falha antiga não avisa nada");
  m.clientes[1].resolver();
  await esperar();
  m.inicios[0].resolver();
  await nova;
  assert.deepEqual(m.eventos, [{ tipo: "ligou" }], "a ligação nova liga, sem «falhou»");
});

test("K19: o startSession da tentativa antiga a rejeitar depois de a nova começar não avisa «falhou»", async () => {
  const m = mundoEmFila();
  const antiga = m.sessao.ligar();
  m.mics[0].resolver(m.fluxo());
  await esperar();
  m.clientes[0].resolver();
  await esperar();
  assert.equal(m.sessoes.length, 1, "a sessão antiga foi pedida");
  m.sessao.encerrar();
  const nova = m.sessao.ligar();
  await esperar();
  m.inicios[0].rejeitar(new Error("a sessão antiga não abriu"));
  await antiga;
  assert.deepEqual(m.eventos, [], "a falha antiga não avisa nada");
  m.mics[1].resolver(m.fluxo());
  await esperar();
  m.clientes[1].resolver();
  await esperar();
  m.inicios[1].resolver();
  await nova;
  assert.deepEqual(m.eventos, [{ tipo: "ligou" }]);
});

async function conversaAberta() {
  const m = mundoEmFila();
  const ligar = m.sessao.ligar();
  m.mics[0].resolver(m.fluxo());
  await esperar();
  m.clientes[0].resolver();
  await esperar();
  m.inicios[0].resolver();
  await ligar;
  assert.deepEqual(m.eventos, [{ tipo: "ligou" }]);
  return m;
}

test("K21: depois de o agente desligar, sair da página não chama endSession na sessão que já acabou", async () => {
  const m = await conversaAberta();
  m.sessoes[0].opcoes.onDisconnect({ reason: "agent" });
  assert.deepEqual(m.eventos.at(-1), { tipo: "desligou", motivo: "agent" });
  m.sessao.desmontar();
  await esperar();
  assert.equal(m.sessoes[0].endSession, 0);
});

test("K21: depois de o agente desligar, ligar de novo não chama endSession na sessão que já acabou", async () => {
  const m = await conversaAberta();
  m.sessoes[0].opcoes.onDisconnect({ reason: "agent" });
  void m.sessao.ligar();
  m.sessao.encerrar();
  await esperar();
  assert.equal(m.sessoes[0].endSession, 0);
});

test("C5: o anel do componente chama sessao.alternarMicrofone()", () => {
  const c = ler("src/components/julia/julia-secao.tsx");
  const anel = c.match(/<button\b(?:(?!<\/button>)[\s\S])*?data-testid="julia-anel"/)?.[0] ?? "";
  assert.ok(anel, "o botão julia-anel existe");
  assert.match(anel, /onClick=\{\(\) => sessao\.alternarMicrofone\(\)\}/);
});

test("C8: o componente mostra a fala da Júlia (vista.fala) no julia-fala", () => {
  const c = ler("src/components/julia/julia-secao.tsx");
  assert.match(c, /\{vista\.fala && \(\s*<p\b[^>]*data-testid="julia-fala"[^>]*>\s*\{vista\.fala\}\s*<\/p>/);
});
