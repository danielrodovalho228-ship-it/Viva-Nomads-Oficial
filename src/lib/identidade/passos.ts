/*
  E1472 (8): a Verificação de identidade em PASSOS, cada um com o estado e, quando não está feito, a ação — não texto
  morto. PURO; lê o estado único da identidade (estado.ts), o mesmo de todas as telas. PROPOSTA DE TEXTO.
   - documento com foto · prova de vida · validade de 12 meses;
   - "verificar": o botão da verificação desta tela (conta de teste, ou confirmar de novo);
   - "avisar": o parceiro ainda não abriu — avisar quando abrir;
   - "tentar": a leitura do estado falhou — tentar de novo.
*/
import { dataIdentidade, type EstadoIdentidade } from "./estado.ts";

export type EstadoDoPasso = "feito" | "a_fazer" | "indisponivel";
export interface AcaoDoPasso {
  tipo: "verificar" | "avisar" | "tentar";
  texto: string;
}
export interface PassoDaVerificacao {
  id: "documento" | "prova-de-vida" | "validade";
  rotulo: string;
  estado: EstadoDoPasso;
  detalhe: string;
  acao: AcaoDoPasso | null;
}

const ROTULO = { documento: "Documento com foto", "prova-de-vida": "Prova de vida", validade: "Validade de 12 meses" } as const;
const AVISAR: AcaoDoPasso = { tipo: "avisar", texto: "Avisar-me quando abrir" };

export function passosDaVerificacao(id: Pick<EstadoIdentidade, "estado" | "validoAte" | "vencidaEm" | "acao"> | null): PassoDaVerificacao[] {
  const p = (k: PassoDaVerificacao["id"], estado: EstadoDoPasso, detalhe: string, acao: AcaoDoPasso | null = null): PassoDaVerificacao => ({
    id: k,
    rotulo: ROTULO[k],
    estado,
    detalhe,
    acao: estado === "feito" ? null : acao,
  });
  if (!id) {
    const tentar: AcaoDoPasso = { tipo: "tentar", texto: "Tentar de novo" };
    const fala = "Não conseguimos ler a sua verificação agora.";
    return [p("documento", "indisponivel", fala, tentar), p("prova-de-vida", "indisponivel", fala, tentar), p("validade", "indisponivel", fala, tentar)];
  }
  switch (id.estado) {
    case "confirmada": {
      const ate = dataIdentidade(id.validoAte);
      return [
        p("documento", "feito", "Conferido."),
        p("prova-de-vida", "feito", "Conferida."),
        p("validade", "feito", ate ? `Válida até ${ate}.` : "Válida por 12 meses."),
      ];
    }
    case "vencida": {
      const verificar: AcaoDoPasso = { tipo: "verificar", texto: id.acao?.texto ?? "Confirmar de novo" };
      const em = dataIdentidade(id.vencidaEm);
      return [
        p("documento", "a_fazer", "Conferir de novo: a verificação venceu.", verificar),
        p("prova-de-vida", "a_fazer", "Fazer de novo, junto com o documento.", verificar),
        p("validade", "a_fazer", em ? `Venceu em ${em}.` : "Venceu.", verificar),
      ];
    }
    case "simulavel": {
      const verificar: AcaoDoPasso = { tipo: "verificar", texto: "Verificar (simulado — conta de teste)" };
      return [
        p("documento", "a_fazer", "Ainda não conferido.", verificar),
        p("prova-de-vida", "a_fazer", "Ainda não feita.", verificar),
        p("validade", "a_fazer", "Começa a contar quando a verificação passar.", verificar),
      ];
    }
    case "conferida_equipe":
      return [
        p("documento", "feito", "Conferido pela equipe da Viva."),
        p("prova-de-vida", "a_fazer", "Abre com o parceiro de verificação.", AVISAR),
        p("validade", "a_fazer", "Começa a contar com a prova de vida.", AVISAR),
      ];
    default:
      return [
        p("documento", "a_fazer", "Abre com o parceiro de verificação.", AVISAR),
        p("prova-de-vida", "a_fazer", "Abre com o parceiro de verificação.", AVISAR),
        p("validade", "a_fazer", "Começa a contar quando a verificação passar.", AVISAR),
      ];
  }
}
