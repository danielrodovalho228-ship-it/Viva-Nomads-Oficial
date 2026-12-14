/*
  E1427 produção (Gerente, 12/12/2026): os textos e os destinos das quatro telas novas do fim do menu único, do mockup
  aprovado docs/mockups/menu-destinos-celular.html (ramo `mockups`): Fale com a Viva (15), Avalie o aplicativo (16),
  Configurações (17) e Sair (18). PURO (node --test). Os textos são os do mockup; onde ele contradiz uma regra da casa,
  vale a regra e a diferença fica escrita aqui e nas Dúvidas do PR #4618.
*/
import { PRAZOS, PROMESSA_HUMANA_H } from "../../config/atendimento.ts";
import { hrefDoTema } from "../ajuda/temas.ts";
import { HREF_FALE_COM_A_VIVA } from "../ajuda/rotas.ts";

/* MU-8 (decisão do Gerente, fatia B): "você" em todo o produto, nunca "tu". */

/* Tela 15 — Fale com a Viva: a central de ajuda dentro da Viva. */

export const HREF_TELA_FALE = "/dashboard/fale-com-a-viva";

/** Os temas do mockup, cada um na página do tema da Central de ajuda (E84) que trata do assunto. */
export const TEMAS_DA_FALE: readonly { rotulo: string; href: string }[] = [
  { rotulo: "Contratos e pagamentos", href: hrefDoTema("contratos") },
  { rotulo: "A minha estadia", href: hrefDoTema("morador") },
  { rotulo: "Anunciar uma casa", href: hrefDoTema("proprietarios") },
  { rotulo: "Segurança e confiança", href: hrefDoTema("seguranca") },
];

/** Os prazos vêm da fonte única do atendimento (E1385: nunca escritos à mão): urgente (P1) e o de uma pessoa. */
export const TEXTO_FALAR_COM_A_EQUIPE = `Escreva aqui e a equipe responde dentro da Viva. Assuntos urgentes da estadia têm resposta em até ${PRAZOS.p1.primeiraResposta} horas; os outros, em até ${PROMESSA_HUMANA_H} horas.`;

/** Decisão do Gerente (fatia B, d15): número que é texto fixo segue o mockup (190); número que é dado vivo vale o dado. */
export const TEXTO_EMERGENCIA = "Gás, fogo ou perigo: ligue 190 primeiro. O chamado da estadia não é para emergências.";

/** "Enviar mensagem à equipe": a conversa e o chamado que já existem (Fale com a Viva, E84). */
export const HREF_ENVIAR_MENSAGEM = HREF_FALE_COM_A_VIVA;

/* Tela 16 — Avalie o aplicativo: o item do fim do menu deles, na versão da Viva. */

export const HREF_TELA_AVALIE = "/dashboard/avalie-o-aplicativo";
export const TITULO_AVALIE = "Você gosta da Viva?";
export const TEXTO_AVALIE = "Sua avaliação ajuda outros moradores e proprietários a encontrarem a Viva.";
export const TEXTO_LOJA = "Ao tocar em Avaliar agora, a loja do seu celular abre na página da Viva. Nada é publicado sem você passar por lá.";
/** A loja do aplicativo: a mesma da faixa "Abrir no app" (components/app/links-do-app.tsx). */
export const HREF_LOJA_DA_VIVA = "https://play.google.com/store/apps/details?id=br.com.vivanomads.app";

/**
 * E1482 (cura interina): o aplicativo só está na loja quando a chave da faixa "Abrir no app" diz "on"
 * (NEXT_PUBLIC_APP_ANDROID_PUBLICADO). Sem ela, a página da loja responde 404 e o "Avaliar agora" fica inerte.
 */
export const aplicativoNaLoja = (chave: string | undefined): boolean => chave === "on";

/** E1482: o estado honesto enquanto o aplicativo não está na loja. PROPOSTA DE TEXTO. */
export const TEXTO_AINDA_NAO_NA_LOJA = "O aplicativo da Viva ainda não está na loja. Quando estiver, é por este botão que você vai avaliá-lo.";

/* Tela 17 — Configurações: a conta e o aplicativo, num lugar só. */

export const HREF_TELA_CONFIGURACOES = "/dashboard/configuracoes";

export interface LinhaConfiguracoes {
  id: "idioma" | "privacidade" | "acessibilidade" | "sobre";
  rotulo: string;
  apoio: string;
  /** Sem href: a linha não leva a outra página (o idioma abre por dentro; a acessibilidade ainda não existe). */
  href?: string;
}

export const LINHAS_CONFIGURACOES: readonly LinhaConfiguracoes[] = [
  { id: "idioma", rotulo: "Idioma", apoio: "o idioma do aplicativo" },
  { id: "privacidade", rotulo: "Privacidade", apoio: "o que o seu perfil mostra e os seus dados", href: "/dashboard/conta/privacidade" },
  // Lacuna (relatada ao Gerente): o texto maior e o contraste ainda não existem em produção.
  { id: "acessibilidade", rotulo: "Acessibilidade", apoio: "texto maior e contraste" },
  { id: "sobre", rotulo: "Sobre a Viva", apoio: "quem somos, termos e privacidade", href: "/sobre" },
];

/** A jornada de apagar a conta que já existe (E1349). */
export const APAGAR_CONTA = { rotulo: "Apagar a minha conta", apoio: "apaga os seus dados; contratos em curso seguem até ao fim", href: "/dashboard/conta/apagar", valor: "Apagar" } as const;

/* Tela 18 — Sair: o último item do menu, com a confirmação antes de sair. */

export const HREF_TELA_SAIR = "/dashboard/sair";
export const TITULO_SAIR = "Sair da Viva?";
export const TEXTO_SAIR = "Seus rascunhos, pedidos e buscas salvas ficam guardados na sua conta. Quando você entrar outra vez, está tudo no mesmo lugar.";
export const TEXTO_SO_ESTE_APARELHO = "Sair fecha só esta sessão neste aparelho. Suas casas, contratos e conversas não mudam.";
