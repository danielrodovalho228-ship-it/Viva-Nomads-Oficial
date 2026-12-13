/*
  Minha conta F5 (mockup tela 7) — "O que a Viva guarda, e por quê", na Conta › Privacidade. Puro (node --test).
  Nada de prazo novo: cada linha repete o que o apagar da conta (E1349, LISTAS/PRAZOS) e o inventário de dados
  (config/retencao.ts) já dizem. O prazo dos contratos é o mesmo do e-mail final (PRAZOS, a confirmar pela Dra. Beatriz).
  PROPOSTA DE TEXTO.
*/
import { PRAZOS } from "./apagar-conta.ts";

export const TITULO_GUARDA = "O que a Viva guarda, e por quê";
export const TEXTO_FALAR_SOBRE_DADOS = "Falar com a Viva sobre os meus dados";

export type ItemGuarda = { titulo: string; prazo: string; porque: string };

export const GUARDA_DA_VIVA: readonly ItemGuarda[] = [
  {
    titulo: "Perfil e identidade",
    prazo: "Enquanto a conta existir",
    porque: "É sua conta. Ao apagá-la, o perfil sai; o CPF e o CNPJ ficam, porque os documentos fiscais os usam.",
  },
  {
    titulo: "Contratos e pagamentos",
    prazo: `Por ${PRAZOS.anosDepoisDoContrato} anos depois do fim de cada contrato`,
    porque: "Obrigação legal: contratos, recibos, documentos fiscais e pagamentos ficam guardados, só com acesso da equipe.",
  },
  {
    titulo: "Conversas de uma estadia",
    prazo: "As mensagens ligadas a um contrato",
    porque: "Ficam para a outra pessoa da estadia. Se você apagar a conta, aparecem com o autor \"Conta apagada\".",
  },
  {
    titulo: "Resultado da verificação de identidade",
    prazo: "Enquanto a conta existir",
    porque: "Só o resultado: a Viva não grava imagem de documento nem selfie.",
  },
];
