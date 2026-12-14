/*
  Achado nº 24 (erros/estados vazios) — o Início do painel lê propostas, estadias, candidaturas, conversas e buscas
  salvas em paralelo. A falha de uma leitura virava lista vazia: "Hoje você tem 0 decisões" e contadores em 0, sem
  aviso. Aqui (PURO): o aviso do topo com o que não foi lido, e o número do contador ("—" quando não leu).
  Roda: node --test src/lib/painel/sem-leitura.test.ts
*/

export type FonteDoInicio = "propostas" | "estadias" | "candidaturas" | "conversas" | "buscas" | "conta" | "imoveis" | "interessados" | "decisoes";

const ROTULO: Record<FonteDoInicio, string> = {
  propostas: "propostas",
  estadias: "estadias",
  candidaturas: "candidaturas",
  conversas: "mensagens",
  buscas: "buscas salvas",
  // Achado 132: a conta pausada não lida nunca vira "conta ativa" sem aviso.
  conta: "o estado da sua conta (pausada ou ativa)",
  imoveis: "seus anúncios",
  interessados: "os interessados",
  decisoes: "contratos, visitas, solicitações e pendências",
};

/** "Não foi possível ler agora: propostas e estadias. As decisões e os números abaixo podem estar incompletos." */
export function avisoInicioSemLeitura(fontes: readonly FonteDoInicio[]): string | null {
  const nomes = [...new Set(fontes)].map((f) => ROTULO[f]);
  if (!nomes.length) return null;
  const lista = nomes.length === 1 ? nomes[0] : `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
  return `Não foi possível ler agora: ${lista}. As decisões e os números abaixo podem estar incompletos — recarregue a página em instantes.`;
}

/** O valor do contador: sem leitura (null), "—"; nunca "0" no lugar de "não sei". */
export function valorContador(n: number | null | undefined): string {
  return typeof n === "number" && Number.isFinite(n) ? String(n) : "—";
}

/*
  E1093 — o Início relê-se sozinho UMA vez quando alguma leitura falhou. Na montagem da página, todas as leituras de uma
  carga partilham a mesma confirmação de sessão: se ela falha, falham todas, e só uma carga nova confirma de novo. Em vez
  de deixar a pessoa a olhar para o aviso até recarregar, a página pede a si mesma uma carga nova, uma vez, e não outra
  nos 10 s seguintes (se a falha continuar, fica o aviso; nunca um laço de recargas).
*/
export const ESPERA_RELEITURA_INICIO_MS = 1_500;
export const INTERVALO_RELEITURA_INICIO_MS = 10_000;
export const CHAVE_RELEITURA_INICIO = "vn-inicio-releitura";

/** Pode pedir a releitura agora? `ultima` = quando esta aba a pediu pela última vez (ms), ou null. */
export function deveRelerOInicio(ultima: number | null, agora: number): boolean {
  if (ultima === null || !Number.isFinite(ultima)) return true;
  // Relógio para trás (valor guardado no futuro): não confia nele.
  if (ultima > agora) return true;
  return agora - ultima >= INTERVALO_RELEITURA_INICIO_MS;
}

/*
  E1425 (rondas de prova das 12h e das 15h, 13/12/2026): na primeira carga a faixa de ERRO aparecia e, 1,5 s depois, a
  releitura trazia o painel completo. Enquanto a releitura automática vai a caminho, a linha é a calma; a faixa de erro
  fica para quando a releitura já aconteceu (nos 10 s anteriores) e a falha continua.
*/
export const TEXTO_RELENDO_INICIO = "A atualizar os dados do Início…";

/** "relendo": esta carga vai pedir a releitura (linha calma). "aviso": a releitura já foi pedida e falhou de novo. */
export function estadoDoAvisoInicio(ultima: number | null, agora: number): "relendo" | "aviso" {
  return deveRelerOInicio(ultima, agora) ? "relendo" : "aviso";
}

/** O motivo de uma leitura falhada, para o registo: tempo, sessão ou o NOME do erro (a mensagem pode trazer dados). */
export function motivoDaFalhaInicio(e: unknown): string {
  if (!e || typeof e !== "object") return "erro";
  const { name, message } = e as { name?: unknown; message?: unknown };
  if (message === "tempo esgotado") return "tempo";
  if (name === "SessaoNaoConfirmada") return "sessao";
  return typeof name === "string" && name ? `erro:${name}` : "erro";
}

/** Uma linha por leitura falhada no registo do servidor: a prova da causa (antes a falha era silenciosa). */
export function linhaDoRegistoSemLeitura(fonte: FonteDoInicio, motivo: string, ms: number): string {
  return `[inicio-sem-leitura] fonte=${fonte} motivo=${motivo} ms=${Math.round(ms)}`;
}

/*
  E1425, Dúvida 3 do #4755 (decidida pelo Gerente, 14/12/2026): sem armazenamento onde gravar a marca da releitura, a
  carga não relê — cai direto no aviso. Sem a marca, cada carga voltaria a decidir "relendo" e o Início recarregaria de
  1,5 em 1,5 s sem nunca mostrar a faixa de erro.
*/
export interface ArmazenamentoDaAba {
  getItem(chave: string): string | null;
  setItem(chave: string, valor: string): void;
  removeItem(chave: string): void;
}

/** A chave da sonda: prova que a aba grava, sem tocar na marca da releitura (a decisão pode correr duas vezes). */
export const CHAVE_SONDA_RELEITURA_INICIO = "vn-inicio-releitura-sonda";

/** O que esta carga faz: reler (linha calma) ou avisar (faixa). Armazenamento que não lê ou não grava → aviso. */
export function decisaoDaReleitura(armazenamento: () => ArmazenamentoDaAba, agora: number): "relendo" | "aviso" {
  let ultima: number | null;
  try {
    const s = armazenamento();
    const guardado = s.getItem(CHAVE_RELEITURA_INICIO);
    ultima = guardado === null ? null : Number(guardado);
    s.setItem(CHAVE_SONDA_RELEITURA_INICIO, "1");
    s.removeItem(CHAVE_SONDA_RELEITURA_INICIO);
  } catch {
    return "aviso";
  }
  return estadoDoAvisoInicio(ultima, agora);
}
