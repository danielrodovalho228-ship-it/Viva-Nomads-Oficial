/*
  Complemento do prompt 23 (reteste do Muse, 18/10), item 1 — PURO e testável.
  Endereço exato da visita PRESENCIAL: só para o morador daquela visita, só depois da confirmação e só enquanto a
  visita não passou (até 3 h depois do horário confirmado). Antes, depois ou cancelada: só a região aproximada.
*/

/** Folga depois do horário confirmado (a visita pode atrasar um pouco). */
export const FOLGA_ENDERECO_MS = 3 * 3600_000;

/** A21: a folga em horas, tirada da regra (se a janela mudar, a frase muda com ela). */
export const HORAS_FOLGA_ENDERECO = FOLGA_ENDERECO_MS / 3_600_000;

/**
 * A21 (texto fechado pelo coordenador, 16/12; revisão legal da Dra. Beatriz): a frase única de quando aparece o endereço
 * exato, igual ao comportamento real — o contrato assinado pelas duas partes, ou a visita presencial confirmada, só ao
 * morador dessa visita e só até a folga depois do horário. O aceite da candidatura, só, não liberta nada.
 * Lida por /para-proprietarios, pela página do anúncio e por /seguranca.
 */
export const TEXTO_ENDERECO_EXATO = `O endereço exato só aparece depois que o contrato é assinado pelas duas partes. Com uma visita presencial confirmada, o morador dessa visita vê o endereço desde a confirmação até ${HORAS_FOLGA_ENDERECO} ${HORAS_FOLGA_ENDERECO === 1 ? "hora" : "horas"} depois do horário marcado.`;

export function mostraEnderecoDaVisita(
  v: { modalidade: string; status: string; horarioConfirmado: string | null },
  agora: Date,
): boolean {
  if (v.modalidade !== "presencial" || v.status !== "confirmado" || !v.horarioConfirmado) return false;
  const t = Date.parse(v.horarioConfirmado);
  return Number.isFinite(t) && agora.getTime() <= t + FOLGA_ENDERECO_MS;
}

/**
 * E184: a visita confirmada cujo horário já passou (com a mesma folga) não é mais "Confirmada": sai o botão de
 * cancelar e a etiqueta diz que o horário passou. Só a tela muda; o status gravado continua o mesmo.
 */
export function visitaJaPassou(v: { status: string; horarioConfirmado: string | null }, agora: Date): boolean {
  if (v.status !== "confirmado" || !v.horarioConfirmado) return false;
  const t = Date.parse(v.horarioConfirmado);
  return Number.isFinite(t) && agora.getTime() > t + FOLGA_ENDERECO_MS;
}

export interface EnderecoVisita {
  /** "Rua Modesta Maria, 120, apto 302 · Saraiva · Uberlândia" */
  texto: string;
  /** Link "Abrir no mapa" (busca pelo endereço; nenhuma coordenada é exposta). */
  mapa: string;
}

/** Monta o endereço a partir do imóvel (rua/número/complemento ficam em exact_address; o bairro em address). */
export function enderecoDaVisita(p: {
  exact_address?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  draft_data?: Record<string, unknown> | null;
}): EnderecoVisita | null {
  // E184: anúncio sem a linha exata gravada usa rua, número e complemento do cadastro (o mesmo que a internet usa).
  const d = p.draft_data ?? {};
  const txt = (x: unknown) => (typeof x === "string" ? x : "");
  const exato = (p.exact_address ?? "").trim() || linhaEnderecoExato(txt(d.street), txt(d.numero), txt(d.complemento));
  if (!exato) return null;
  const partes = [exato, (p.address ?? "").trim(), (p.city ?? "").trim()].filter(Boolean);
  const texto = partes.join(" · ");
  const busca = [...partes, (p.state ?? "").trim(), "Brasil"].filter(Boolean).join(", ");
  return { texto, mapa: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(busca)}` };
}

/** E211: a região aproximada (bairro · cidade) — o que se mostra antes da confirmação e depois que a visita passou. */
export function regiaoDaVisita(p: { address?: string | null; city?: string | null }): string | null {
  const partes = [(p.address ?? "").trim(), (p.city ?? "").trim()].filter(Boolean);
  return partes.length ? partes.join(" · ") : null;
}

/** Rua, número e complemento do cadastro numa linha só (o que vai para exact_address). */
export function linhaEnderecoExato(rua: string, numero: string, complemento: string): string {
  return [rua.trim(), numero.trim(), complemento.trim()].filter(Boolean).join(", ").slice(0, 300);
}

/*
  Visita PEDIDA cujos horários propostos já passaram todos: aparece como "Expirada". Nada é cancelado sozinho (decisão
  do coordenador): o status gravado segue "pedido"; o dono ainda pode propor outro horário ou recusar, e o morador
  pode cancelar. Só a tela muda.
*/
export const ROTULO_EXPIRADA = "Expirada";

/** Horários do pedido que ainda não passaram (os únicos que o dono pode confirmar — o servidor recusa os passados). */
export function horariosAindaValidos(horarios: readonly string[], agora: Date): string[] {
  return horarios.filter((h) => {
    const t = Date.parse(h);
    return Number.isFinite(t) && t > agora.getTime();
  });
}

export function visitaExpirada(v: { status: string; horarios: readonly string[] }, agora: Date): boolean {
  return v.status === "pedido" && v.horarios.length > 0 && horariosAindaValidos(v.horarios, agora).length === 0;
}
