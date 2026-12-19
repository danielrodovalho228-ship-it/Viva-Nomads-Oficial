/**
 * §77 — a vida da conversa por voz da Júlia, fora do React para poder ser provada (cura da mordida da Pista 3 no #4909).
 * O microfone e o cliente de voz chegam injetados: no site, o getUserMedia e o cliente da ElevenLabs carregado por
 * import() ao tocar; nas travas, falsos que contam endSession, stop() e setMicMuted.
 *
 * As regras, porque a conversa é gravada e transcrita:
 *   - a sondagem do microfone para todas as faixas logo a seguir, aconteça o que acontecer depois;
 *   - encerrar, cancelar enquanto liga e sair da página fecham a sessão, uma só vez;
 *   - uma sessão que abre depois de a pessoa cancelar é fechada logo, e o estado não volta a «conversa»;
 *   - o mudo mostrado é sempre o que o microfone recebeu;
 *   - só a fala da IA aparece, e cada ligação começa limpa.
 */
import { desfechoDoMicrofone, type EventoJulia, type FaseJulia } from "./estado.ts";
import { TEXTOS_JULIA } from "./textos.ts";

export type FluxoDeAudio = { getTracks(): { stop(): void }[] };
export type ConversaDeVoz = { endSession(): Promise<void> | void; setMicMuted(mudo: boolean): void };
export type MensagemDaConversa = { source: "user" | "ai"; message: string };
export type OpcoesDaSessao = {
  agentId: string;
  connectionType: "webrtc";
  onDisconnect: (d: { reason: "user" | "agent" | "error" }) => void;
  onMessage: (m: MensagemDaConversa) => void;
};
export type ClienteDeVoz = { startSession(o: OpcoesDaSessao): Promise<ConversaDeVoz> };
export type DepsDaSessao = {
  agenteId: string | null;
  pedirMicrofone(): Promise<FluxoDeAudio>;
  carregarCliente(): Promise<ClienteDeVoz>;
};
export type VistaDaSessao = { readonly fala: string | null; readonly mudo: boolean };

export const VISTA_INICIAL: VistaDaSessao = { fala: null, mudo: false };

/** O anel (ligar/pausar o microfone) só responde com a conversa aberta. */
export function anelAtivo(fase: FaseJulia): boolean {
  return fase === "conversa";
}

/** O que o anel diz: pausado, «Toque para falar»; aberto, «Ouvindo você. Toque para pausar.». */
export function rotuloDoAnel(mudo: boolean): string {
  return mudo ? TEXTOS_JULIA.toqueParaFalar : TEXTOS_JULIA.toqueParaPausar;
}

export class SessaoJulia {
  private conversa: ConversaDeVoz | null = null;
  /** Cada ligação tem um número; encerrar avança-o, e o que chega de uma ligação antiga é ignorado ou fechado. */
  private tentativa = 0;
  private vista: VistaDaSessao = VISTA_INICIAL;

  private readonly deps: DepsDaSessao;
  private readonly avisar: (ev: EventoJulia) => void;
  private readonly mostrar: (v: VistaDaSessao) => void;

  constructor(deps: DepsDaSessao, avisar: (ev: EventoJulia) => void, mostrar: (v: VistaDaSessao) => void) {
    this.deps = deps;
    this.avisar = avisar;
    this.mostrar = mostrar;
  }

  private atual(n: number): boolean {
    return n === this.tentativa;
  }

  private atualizar(parte: Partial<VistaDaSessao>): void {
    this.vista = { ...this.vista, ...parte };
    this.mostrar(this.vista);
  }

  /** Liga: pede o microfone (sondagem, faixas paradas logo a seguir), carrega o cliente e abre a sessão. */
  async ligar(): Promise<void> {
    this.fecharConversa();
    const minha = ++this.tentativa;
    this.atualizar(VISTA_INICIAL);

    let fluxo: FluxoDeAudio;
    try {
      fluxo = await this.deps.pedirMicrofone();
    } catch (e) {
      if (this.atual(minha)) this.avisar({ tipo: desfechoDoMicrofone((e as { name?: string } | null)?.name) });
      return;
    }
    for (const faixa of fluxo.getTracks()) faixa.stop();

    let aberta: ConversaDeVoz | null = null;
    try {
      const cliente = await this.deps.carregarCliente();
      if (!this.deps.agenteId) throw new Error("Júlia sem agente configurado (NEXT_PUBLIC_JULIA_AGENTE_ID)");
      // Cancelada enquanto pedia o microfone ou carregava o cliente: não abre sessão nenhuma.
      if (!this.atual(minha)) return;
      aberta = await cliente.startSession({
        agentId: this.deps.agenteId,
        connectionType: "webrtc",
        onDisconnect: (d) => {
          if (!aberta || this.conversa !== aberta) return;
          this.conversa = null;
          this.avisar({ tipo: "desligou", motivo: d.reason });
        },
        onMessage: (m) => {
          if (m.source === "ai" && this.atual(minha)) this.atualizar({ fala: m.message });
        },
      });
    } catch {
      if (this.atual(minha)) this.avisar({ tipo: "falhou" });
      return;
    }
    if (!this.atual(minha)) {
      // A pessoa cancelou enquanto ligava: a sessão que abriu agora fecha já.
      void aberta.endSession();
      return;
    }
    this.conversa = aberta;
    this.avisar({ tipo: "ligou" });
  }

  /** «Encerrar a conversa» (ou cancelar enquanto liga): fecha a sessão aberta e anula a ligação em curso. */
  encerrar(): void {
    this.tentativa += 1;
    this.fecharConversa();
  }

  /** Sair da página: o mesmo que encerrar. */
  desmontar(): void {
    this.encerrar();
  }

  /** O anel: pausa ou abre o microfone; o que se mostra é o que o microfone recebeu. */
  alternarMicrofone(): void {
    if (!this.conversa) return;
    const mudo = !this.vista.mudo;
    this.conversa.setMicMuted(mudo);
    this.atualizar({ mudo });
  }

  private fecharConversa(): void {
    const c = this.conversa;
    this.conversa = null;
    if (c) void c.endSession();
  }
}
