/*
  Mensagens, fatia 2 (mockups aprovados, telas 3, 4 e 10) — os textos e as linhas da pergunta. PURO.
  • A pergunta (tela 10): o formulário com o aviso de segurança e a prévia do selo "O que <dono> vai ver".
  • Quem pergunta (tela 3): o cartão que o proprietário vê, montado SÓ com o que está confirmado (as linhas que a
    regra do servidor devolve; nada confirmado = sem cartão).
  • Envio travado (tela 4): a barra que mostra a trava que a regra do envio devolveu. A regra não muda aqui: a
    máscara e o bloqueio de contactos continuam no servidor e no filtro de sempre (#4585 e contact-guard).
  A porta da pergunta fica como está: estas telas não decidem quem pode perguntar.
*/

export const TITULO_PERGUNTA = "Fazer uma pergunta";
export const ROTULO_PERGUNTA = "A sua pergunta";
export const PLACEHOLDER_PERGUNTA = "Escreva aqui. Por exemplo: aceita pets? O quintal é fechado?";
export const AVISO_SEGURANCA_PERGUNTA =
  "Para a sua segurança: não compartilhe telefone, e-mail nem redes sociais antes do aceite. A Viva trava os contatos nas mensagens e a conversa fica toda aqui dentro.";
export const BOTAO_ENVIAR_PERGUNTA = "Enviar a pergunta";
export const LINHA_NOME_E_PERGUNTA = "O seu nome e a pergunta";
export const LINHA_IDENTIDADE_CONFIRMADA = "Identidade confirmada";
export const NOTA_SELO = "Só aparece o que a Viva confirmou de verdade.";
export const TITULO_QUEM_PERGUNTA = "Quem pergunta";
export const ENVIO_TRAVADO = "Envio travado.";

const primeiroNome = (nome: string | null | undefined): string | null => {
  const n = String(nome ?? "").trim().split(/\s+/)[0];
  return n ? n : null;
};

/** "O que Paulo vai ver" — sem artigo (não se adivinha o género); sem nome, "o proprietário". */
export function tituloDoSelo(nomeDono: string | null | undefined): string {
  const n = primeiroNome(nomeDono);
  return n ? `O que ${n} vai ver` : "O que o proprietário vai ver";
}

/** O contexto do formulário: "Casa 3 quartos · Tibery · Uberlândia". */
export function contextoDaPergunta(titulo: string, cidade: string | null | undefined): string {
  return [titulo.trim(), String(cidade ?? "").trim()].filter(Boolean).join(" · ");
}

/**
 * A prévia do selo de quem pergunta, para quem vai perguntar: o nome e a pergunta vão sempre; a identidade só entra
 * CONFIRMADA (o estado "confirmada" da fonte única — a conferência da equipa, o laudo vencido e a leitura falhada não
 * contam, como na regra da pergunta). Nunca uma linha de "por confirmar".
 */
export function linhasDoSeloPrevio(identidade: { estado: string } | null | undefined): string[] {
  return [LINHA_NOME_E_PERGUNTA, ...(identidade?.estado === "confirmada" ? [LINHA_IDENTIDADE_CONFIRMADA] : [])];
}

/** O cartão "Quem pergunta": só as linhas confirmadas que o servidor mandou; nenhuma = não há cartão (null). */
export function linhasQuemPergunta(linhas: readonly (string | null | undefined)[] | null | undefined): string[] | null {
  const ok = (linhas ?? []).map((l) => String(l ?? "").trim()).filter(Boolean);
  return ok.length ? ok : null;
}
