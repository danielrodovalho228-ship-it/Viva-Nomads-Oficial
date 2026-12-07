/*
  ORDEM-DUET-2055 — a configuração da vigia da suíte (src/lib/laboratorio/vigia-suite.ts).
  VALIDADE_TOKEN_VIGIA: o dia (AAAA-MM-DD) em que o GITHUB_WATCHDOG_TOKEN expira. Quem renova o token troca esta data,
  ou define GITHUB_WATCHDOG_TOKEN_VALIDADE na Vercel (produção), que vence a deste ficheiro sem precisar de um deploy de
  código. A vigia avisa a equipa (alerta operacional, uma vez por dia) quando faltam AVISO_VALIDADE_DIAS ou menos.
*/
export const VALIDADE_TOKEN_VIGIA = "2027-02-18";
export const AVISO_VALIDADE_DIAS = 14;
