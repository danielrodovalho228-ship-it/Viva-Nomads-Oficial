/*
  Minha conta F2 — identidade e confiança (mockup minha-conta, telas 3 e 10 a 13). PURO.
  A tela escolhe-se pelas DUAS fontes únicas da identidade: o estado (lib/identidade/estado.ts: confirmada, vencida…)
  e a situação do envio (lib/identidade/situacao.ts: em conferência, recusada…). A leitura que falhou nunca vira
  "por confirmar": diz que não leu. A porta para confirmar é a de hoje (/dashboard/verificacao), igual.
  Só se escreve o que o código faz hoje: nada de avisos de 30/7 dias, checagens periódicas ou push que não existem.
  Cura (Pista 3, #4696@c80df486): a conta real de hoje (em_breve: a confirmação pelo parceiro ainda não está ativa) tem
  tela própria, "pela_equipe", com o texto da fonte única. E a ação (confirmar, renovar, tentar outra vez) só aparece
  quando o estado da fonte única a traz (simulavel, vencida) — nunca por defeito: antes, a conta real era convidada a
  "Confirmar a minha identidade" e caía em "Disponível em breve" (E152).
*/
import { TEXTO_CONFERIDA_EQUIPE, TEXTO_EM_BREVE, type ChaveIdentidade } from "../identidade/estado.ts";
import type { SituacaoIdentidade } from "../identidade/situacao.ts";
import { mesAnoBR } from "./minha-conta.ts";

export type TelaIdentidade = "confirmada" | "por_confirmar" | "pela_equipe" | "em_analise" | "expirada" | "recusada" | "sem_leitura";

export const HREF_CONFIRMAR = "/dashboard/verificacao";
export const HREF_FALAR_COM_A_VIVA = "/ajuda/fale-com-a-viva";
export const TEXTO_SO_APARECE_CONFIRMADO = "Só aparece aos outros o que estiver confirmado. Nada aqui é inventado.";
export const TEXTO_SO_O_RESULTADO = "A Viva guarda só o resultado da confirmação de identidade, não as fotos do documento nem a selfie.";
export const TEXTO_LINKEDIN = "Aparece como selo de confiança no perfil. Opcional, nunca trava nada.";

type Estado = { estado: ChaveIdentidade; validoAte: string | null; vencidaEm: string | null; acao?: { texto: string; href: string } | null };

export function telaDaIdentidade(e: Estado | null, situacao: SituacaoIdentidade | null): TelaIdentidade {
  if (!e || !situacao || e.estado === "indisponivel") return "sem_leitura";
  if (e.estado === "confirmada" || e.estado === "conferida_equipe") return "confirmada";
  if (situacao === "recusada") return "recusada";
  if (situacao === "em_conferencia") return "em_analise";
  if (e.estado === "vencida") return "expirada";
  if (e.estado === "em_breve") return "pela_equipe";
  return "por_confirmar";
}

export interface CartaoIdentidade {
  rotulo: string;
  detalhe: string;
  selo: string | null;
  ok: boolean;
}

export interface ConteudoDaTela {
  titulo: string;
  sub: string;
  cartao: CartaoIdentidade;
  blocos: { titulo: string; texto: string }[];
  acao: { texto: string; href: string } | null;
  falarComAViva: boolean;
}

const TITULO = "Identidade e confiança";

/** A ação da tela só existe se a fonte única a dá ao estado (simulavel, vencida); o texto é o da tela, a porta é a de hoje. */
const acaoSeAFonteDer = (e: Estado | null, texto: string) => (e?.acao ? { texto, href: HREF_CONFIRMAR } : null);

export function conteudoDaTela(tela: TelaIdentidade, e: Estado | null): ConteudoDaTela {
  switch (tela) {
    case "confirmada": {
      const ate = mesAnoBR(e?.validoAte);
      const detalhe =
        e?.estado === "conferida_equipe"
          ? `${TEXTO_CONFERIDA_EQUIPE}.`
          : `Documento e selfie, pela CAF. Vale 12 meses${ate ? `, até ${ate}` : ""}.`;
      return {
        titulo: TITULO,
        sub: TEXTO_SO_APARECE_CONFIRMADO,
        cartao: { rotulo: "Identidade confirmada", detalhe, selo: "Confirmada", ok: true },
        blocos: [],
        acao: null,
        falarComAViva: false,
      };
    }
    case "por_confirmar":
      return {
        titulo: TITULO,
        sub: TEXTO_SO_APARECE_CONFIRMADO,
        cartao: { rotulo: "Identidade", detalhe: "Ainda não confirmada.", selo: "Por confirmar", ok: false },
        blocos: [
          { titulo: "O que pode fazer já", texto: "Procurar, ver anúncios, guardar favoritos e falar com a Viva. Quase tudo." },
          { titulo: "Quando confirmar", texto: "A confirmação vale 12 meses. É um convite, nunca uma obrigação." },
        ],
        acao: acaoSeAFonteDer(e, "Confirmar a minha identidade"),
        falarComAViva: false,
      };
    case "pela_equipe":
      return {
        titulo: TITULO,
        sub: TEXTO_SO_APARECE_CONFIRMADO,
        cartao: { rotulo: "Identidade", detalhe: `${TEXTO_EM_BREVE}.`, selo: null, ok: false },
        blocos: [
          { titulo: "O que pode fazer já", texto: "Procurar, ver anúncios, guardar favoritos e falar com a Viva. Quase tudo." },
          { titulo: "Como é hoje", texto: "A identidade é conferida pela equipe da Viva. Isso não impede nada na sua conta." },
        ],
        acao: null,
        falarComAViva: true,
      };
    case "em_analise":
      return {
        titulo: "Identidade em análise",
        sub: "Enviou tudo. Agora é com o parceiro.",
        cartao: { rotulo: "Identidade", detalhe: "Enviada · à espera da resposta.", selo: "Em análise", ok: false },
        blocos: [
          { titulo: "Enquanto espera", texto: "Pode procurar, guardar favoritos e preparar o seu pedido. Não precisa de ficar nesta tela." },
          { titulo: "Se demorar", texto: "Se a resposta demorar, fale com a Viva e nós tratamos do caso." },
        ],
        acao: null,
        falarComAViva: true,
      };
    case "expirada": {
      const quando = mesAnoBR(e?.vencidaEm);
      return {
        titulo: TITULO,
        sub: TEXTO_SO_APARECE_CONFIRMADO,
        cartao: { rotulo: "Identidade", detalhe: quando ? `A confirmação venceu em ${quando}.` : "A confirmação venceu.", selo: "Expirada", ok: false },
        blocos: [
          {
            titulo: "Renovar é rápido",
            texto: "É o mesmo passo de sempre. Enquanto renova, o que já fez fica: pedidos, conversas e contratos não se perdem.",
          },
        ],
        acao: acaoSeAFonteDer(e, "Renovar a identidade"),
        falarComAViva: false,
      };
    }
    case "recusada":
      return {
        titulo: TITULO,
        sub: TEXTO_SO_APARECE_CONFIRMADO,
        cartao: { rotulo: "Identidade", detalhe: "A confirmação não foi aprovada.", selo: "Recusada", ok: false },
        blocos: [
          {
            titulo: "A confirmação foi recusada?",
            texto: "Acontece com foto escura ou documento vencido. Tente outra vez com luz e o documento válido. Se voltar a recusar, fale com a Viva e uma pessoa trata do seu caso.",
          },
        ],
        acao: acaoSeAFonteDer(e, "Tentar outra vez"),
        falarComAViva: true,
      };
    default:
      return {
        titulo: TITULO,
        sub: TEXTO_SO_APARECE_CONFIRMADO,
        cartao: { rotulo: "Identidade", detalhe: "Não foi possível ler a identidade agora. Tente de novo daqui a pouco.", selo: null, ok: false },
        blocos: [],
        acao: null,
        falarComAViva: false,
      };
  }
}

export interface LinhaContato {
  chave: "email" | "telefone";
  rotulo: string;
  detalhe: string;
  selo: string | null;
  ok: boolean;
}

/** E-mail e telefone: verificado afirma; a leitura do telefone que falhou (null) não afirma nada. */
export function contatosDaTela(c: { email: string; emailVerificado: boolean; telefone: string; telefoneVerificado: boolean | null }): LinhaContato[] {
  const linha = (chave: LinhaContato["chave"], nome: string, valor: string, verificado: boolean | null): LinhaContato => {
    const v = valor.trim();
    if (verificado) return { chave, rotulo: `${nome} verificado`, detalhe: v || "Informado", selo: "Verificado", ok: true };
    return { chave, rotulo: nome, detalhe: v || "Não informado", selo: verificado === false && v ? "Por verificar" : null, ok: false };
  };
  return [linha("email", "E-mail", c.email, c.emailVerificado), linha("telefone", "Telefone", c.telefone, c.telefoneVerificado)];
}
