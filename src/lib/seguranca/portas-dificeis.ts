/*
  Segurança F3b — as portas difíceis: Perdi o celular e Recuperar o acesso pela identidade. FONTE ÚNICA dos passos:
  a Central de ajuda (pública: quem perdeu o acesso não consegue entrar) e Conta › Segurança leem daqui. Puro.
  Nada aqui cria caminho novo: os passos levam ao que já existe (entrar pelo código, Sessões e aparelhos, Não fui eu,
  trocar a senha, os códigos de recuperação das duas etapas, Fale com a Viva sem entrar).
*/

export interface PortaDificil {
  id: string;
  pergunta: string;
  passos: readonly string[];
}

export const TITULO_PORTAS_DIFICEIS = "Se algo der errado";

export const RECUPERAR_ACESSO: PortaDificil = {
  id: "recuperar-acesso",
  pergunta: "Perdi o acesso ao meu e-mail. Como recupero a conta?",
  passos: [
    "A conta da Viva entra pelo e-mail. Primeiro, tente recuperar o e-mail com o seu provedor (Gmail, Outlook e outros).",
    "Se não der, abra um chamado em Fale com a Viva, mesmo sem entrar, e diga o e-mail antigo da conta.",
    "A equipe só passa a conta para um e-mail novo depois de confirmar a sua identidade pela verificação com documento e selfie, comparada com a identidade da conta.",
    "A Viva nunca pede o seu código, a sua senha nem os códigos de recuperação, nem por chamado, nem por e-mail.",
  ],
};

export const PERDI_CELULAR: PortaDificil = {
  id: "perdi-celular",
  pergunta: "Perdi o celular. E agora?",
  passos: [
    "Entre de outro aparelho, com o código que chega no seu e-mail.",
    'Em Conta › Segurança, toque em "Fechar as outras sessões". Se acha que alguém usou o celular, toque em "Não fui eu" na sessão dele: as outras sessões são fechadas e as mudanças de dinheiro ficam paradas até a identidade ser confirmada outra vez.',
    "Se você criou uma senha, troque a senha em Conta › Segurança.",
    "Se a verificação em duas etapas estava no celular perdido, use um dos códigos de recuperação quando ele for pedido e ative de novo no aparelho novo.",
    `Se o seu e-mail só abria no celular perdido, veja "${RECUPERAR_ACESSO.pergunta}".`,
  ],
};

/** A resposta da Central de ajuda: os passos, em sequência. */
export function respostaDosPassos(porta: PortaDificil): string {
  return porta.passos.join(" ");
}
