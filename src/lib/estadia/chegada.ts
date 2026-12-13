/*
  Check-in, tela 1 (mockup checkin-checkout-completo, "A sua chegada"; ordem do Gerente de 12/12/2026). PURO.
   - botoesDeNavegacao: Waze e Google Maps a partir do link do mapa que a página já tem (o mesmo endereço exato, que só
     existe com as duas assinaturas). Sem busca no link, nenhum botão.
   - aoChegar: o bloco "Ao chegar" para quem chega, com o prazo da conferência de entrada da fonte única (o prazo que o
     servidor já calcula, as 48 horas) e a entrada para a conferência, pela abertura dela (tela 2).
  Modelo actual (Option B, Prompt 35B): as duas partes registam; aqui só se lembra e se leva lá.
*/
import { JANELA_ENTRADA_HORAS, textoPrazoConferencia } from "../conferencia.ts";
import { HREF_ABERTURA_CONFERENCIA } from "./abertura-conferencia.ts";

export interface BotaoNavegacao {
  rotulo: "Waze" | "Google Maps";
  href: string;
  testid: string;
}

/** Waze e Google Maps do mesmo endereço; o Google Maps é o link de sempre ("Abrir no mapa"). */
export function botoesDeNavegacao(mapa: string): BotaoNavegacao[] {
  let busca: string | null = null;
  try {
    busca = new URL(mapa).searchParams.get("query");
  } catch {
    busca = null;
  }
  if (!busca || !busca.trim()) return [];
  return [
    { rotulo: "Waze", href: `https://waze.com/ul?q=${encodeURIComponent(busca)}&navigate=yes`, testid: "estadia-abrir-waze" },
    { rotulo: "Google Maps", href: mapa, testid: "estadia-abrir-mapa" },
  ];
}

export const TITULO_AO_CHEGAR = "Ao chegar";
export const ROTULO_IR_CONFERENCIA = "Ir para a conferência de entrada";

export interface BlocoAoChegar {
  texto: string;
  href: string;
}

/**
 * O bloco "Ao chegar": só para o morador, com o contrato assinado pelas duas partes e ativo (é quando a conferência
 * existe, como no contrato), e só até ao fim do prazo. Sem prazo do servidor, nada (nenhuma data inventada).
 */
export function aoChegar(
  p: { papel: "inquilino" | "proprietario"; assinadoPorAmbos: boolean; status: string; contratoId: string; prazoEntradaEm: string | null },
  agora: Date,
): BlocoAoChegar | null {
  if (p.papel !== "inquilino" || !p.assinadoPorAmbos || p.status !== "ativo" || !p.prazoEntradaEm) return null;
  const prazo = new Date(p.prazoEntradaEm);
  if (Number.isNaN(prazo.getTime()) || agora.getTime() > prazo.getTime()) return null;
  return {
    texto: `Faça a conferência de entrada em até ${JANELA_ENTRADA_HORAS} horas depois da entrada (${textoPrazoConferencia(prazo)}). É ela que registra como o imóvel estava quando você entrou.`,
    // Tela 2: a entrada leva à abertura da conferência de entrada (que leva à captura).
    href: HREF_ABERTURA_CONFERENCIA(p.contratoId, "entrada"),
  };
}
