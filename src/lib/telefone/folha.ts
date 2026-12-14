/*
  E1486 peça 7 — a folha do telefone dentro do fluxo (mockup mockups-perfil-degraus-telefone.html, ecrãs 2 e 3). PURO.
  Sobe dentro do Pedir para morar e da publicação, sem levar a pessoa à Conta:
    • com o fornecedor de SMS ligado e o número por verificar: o código de 6 dígitos ("Confirmar e continuar");
    • antes do CNPJ (sem fornecedor): "Verificação de telefone em breve" — o número fica guardado e o fluxo continua.
      Nada bloqueia; mostra-se uma vez por aparelho, para não ser um passo a mais em cada pedido.
  Sem leitura do estado ou sem número guardado: nenhuma folha (nunca trava o fluxo). Nunca no cadastro inicial.
*/

export type ContextoFolhaTelefone = "candidatura" | "publicacao";
export type FolhaTelefone = "nenhuma" | "codigo" | "em-breve";

/** O "em breve" já foi visto neste aparelho (guardado no navegador). */
export const CHAVE_EM_BREVE_VISTO = "viva:folha-telefone-em-breve";

export function decidirFolhaTelefone(e: {
  estado: { disponivel: boolean; verificado: boolean } | null;
  telefone: string | null;
  emBreveJaVisto: boolean;
}): FolhaTelefone {
  if (!e.estado) return "nenhuma";
  if (!(e.telefone ?? "").trim()) return "nenhuma";
  if (e.estado.verificado) return "nenhuma";
  if (e.estado.disponivel) return "codigo";
  return e.emBreveJaVisto ? "nenhuma" : "em-breve";
}

/** "+5534991234567" ou "34991234567" → "(34) 99123-4567"; outro formato volta como veio. */
export function numeroNaFolha(t: string): string {
  const d = t.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return t;
}

const NOME_DO_FLUXO: Record<ContextoFolhaTelefone, string> = { candidatura: "candidatura", publicacao: "publicação" };

export function textosFolhaTelefone(contexto: ContextoFolhaTelefone, telefone: string) {
  const n = numeroNaFolha(telefone);
  const fluxo = NOME_DO_FLUXO[contexto];
  return {
    codigo: {
      titulo: "Verifique o seu telefone",
      texto: `Enviámos um código de 6 dígitos por SMS para ${n}. Escreva o código para continuar a ${fluxo}.`,
      confirmar: "Confirmar e continuar",
      trocar: "Trocar o número",
    },
    emBreve: {
      titulo: "Verificação de telefone em breve",
      texto: `A Viva ainda está a ligar a verificação por SMS. Por agora, o seu número ${n} fica guardado e a ${fluxo} continua normalmente.`,
      continuar: "Continuar",
      nota: "Quando a verificação ligar, ela é pedida aqui mesmo, neste ponto do fluxo. Nunca no cadastro inicial.",
    },
  };
}

/** "Não chegou? Reenviar em 0:42"; com o tempo esgotado, só "Não chegou? Reenviar". */
export function relogioReenvio(segundos: number): string {
  if (segundos <= 0) return "Não chegou? Reenviar";
  return `Não chegou? Reenviar em ${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`;
}
