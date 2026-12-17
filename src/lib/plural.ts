/**
 * A palavra certa para uma contagem. Auditoria pública 03 do Astra (16/12/2026): nenhum texto mostrado ao utilizador
 * leva marcador "(s)"; a contagem diz-se a sério — `${n} ${plural(n, "ponto", "pontos")}` ("1 ponto", "3 pontos").
 * Inteiros: singular só para 1 (e -1); 0 vai no plural ("0 pontos"). Decimais (o simulador mostra "~1,5"): singular
 * abaixo de 2, como manda a norma ("1,5 contrato", "2,5 contratos").
 * A trava é src/lib/plural-sem-marcador-guardas.test.ts.
 */
export function plural(n: number, singular: string, plural: string): string {
  const a = Math.abs(n);
  if (Number.isInteger(a)) return a === 1 ? singular : plural;
  return a < 2 ? singular : plural;
}
