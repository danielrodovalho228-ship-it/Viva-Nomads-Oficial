/*
  E1427 — a conta real → o menu único. PURO: a casca do painel e o cabeçalho público chamam esta rotina com o que já leem
  (os contadores do painel, a parceria aprovada, o papel da equipe e o sino), e a trava e1427-menu-unico.test.ts corre-a.
*/
import type { ContaDoMenu, ContadorMenu } from "./menu-unico.ts";

export function contaDoMenu(p: {
  temImovel: boolean;
  parceiroAprovado: boolean;
  admin: boolean;
  estadiaAtiva: boolean;
  imoveisAtivos: number;
  indicacoes: boolean;
}): ContaDoMenu {
  // Conta única: toda conta pode morar; proprietário = já anunciou; avaliador = parceria aprovada; equipe = admin.
  return {
    morador: true,
    proprietario: p.temImovel,
    avaliador: p.parceiroAprovado,
    equipe: p.admin,
    estadiaAtiva: p.estadiaAtiva,
    imoveisAtivos: p.imoveisAtivos,
    indicacoes: p.indicacoes,
  };
}

/** A linha do cartão da pessoa ("Ver perfil · Proprietário e morador"). */
export function papeisDaConta(c: ContaDoMenu): string {
  const papeis = [c.proprietario && "proprietário", c.morador && "morador", c.avaliador && "avaliador"].filter(Boolean) as string[];
  const frase = papeis.length > 1 ? `${papeis.slice(0, -1).join(", ")} e ${papeis[papeis.length - 1]}` : papeis[0] ?? "";
  return frase.charAt(0).toUpperCase() + frase.slice(1);
}

/** Os números ao lado das folhas: só os que a casca já lê; os outros ficam 0 (o número não aparece). */
export function contagensDoMenu(
  c: { propostasAguardando: number },
  avisosNaoLidos: number
): Record<ContadorMenu, number> {
  // "Contratos" do menu é o do dono (Contratos e dinheiro); os contadores do painel só têm os contratos que o MORADOR
  // assina, por isso não entram ali.
  return { mensagens: 0, interessados: 0, avisos: avisosNaoLidos, propostas: c.propostasAguardando, pedidos: 0, contratos: 0 };
}
