/**
 * §77 — os estados da Júlia, parte pura. A folha de consentimento vem antes da primeira conversa da visita, e o
 * microfone só é pedido na fase «ligando», que só se alcança depois de «Começar a conversa».
 */
export type FaseJulia = "fechado" | "consentimento" | "ligando" | "conversa" | "microfone-negado" | "falha" | "fecho";

export type EstadoJulia = { readonly fase: FaseJulia; readonly consentiu: boolean };

export type EventoJulia =
  | { tipo: "tocar" }
  | { tipo: "fechar" }
  | { tipo: "comecar" }
  | { tipo: "microfone-negado" }
  | { tipo: "ligou" }
  | { tipo: "falhou" }
  | { tipo: "tentar-de-novo" }
  | { tipo: "encerrar" }
  | { tipo: "desligou"; motivo: "user" | "agent" | "error" }
  | { tipo: "voltar" };

export const ESTADO_INICIAL_JULIA: EstadoJulia = { fase: "fechado", consentiu: false };

export function proximoEstadoJulia(e: EstadoJulia, ev: EventoJulia): EstadoJulia {
  const ir = (fase: FaseJulia, consentiu = e.consentiu): EstadoJulia => ({ fase, consentiu });
  switch (e.fase) {
    case "fechado":
      return ev.tipo === "tocar" ? ir(e.consentiu ? "ligando" : "consentimento") : e;
    case "consentimento":
      if (ev.tipo === "comecar") return ir("ligando", true);
      if (ev.tipo === "fechar") return ir("fechado");
      return e;
    case "ligando":
      if (ev.tipo === "ligou") return ir("conversa");
      if (ev.tipo === "microfone-negado") return ir("microfone-negado");
      if (ev.tipo === "falhou") return ir("falha");
      if (ev.tipo === "encerrar") return ir("fechado");
      return e;
    case "conversa":
      if (ev.tipo === "encerrar") return ir("fecho");
      if (ev.tipo === "desligou") return ir(ev.motivo === "error" ? "falha" : "fecho");
      if (ev.tipo === "falhou") return ir("falha");
      return e;
    case "microfone-negado":
    case "falha":
      if (ev.tipo === "tentar-de-novo") return ir("ligando");
      if (ev.tipo === "voltar" || ev.tipo === "fechar") return ir("fechado");
      return e;
    case "fecho":
      return ev.tipo === "voltar" || ev.tipo === "fechar" ? ir("fechado") : e;
  }
}

/** O microfone só é pedido aqui: depois do consentimento, ao ligar. */
export function pedeMicrofone(e: EstadoJulia): boolean {
  return e.fase === "ligando" && e.consentiu;
}

/** O erro do getUserMedia: a recusa (da pessoa ou do site) é «microfone negado»; o resto é falha de ligação. */
export function desfechoDoMicrofone(nomeDoErro: string | undefined): "microfone-negado" | "falhou" {
  return nomeDoErro === "NotAllowedError" || nomeDoErro === "SecurityError" ? "microfone-negado" : "falhou";
}
