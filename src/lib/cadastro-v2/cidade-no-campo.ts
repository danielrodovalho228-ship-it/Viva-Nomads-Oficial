/*
  E1328 (Cadastro v2, etapa D, Passo 3): o que o campo da cidade mostra. PURO.
  Fora do campo, a cidade com a UF entre parênteses ("Uberlândia (MG)"); a escrever nele, só a cidade — assim o que a
  pessoa digita (e o que se grava) nunca leva a UF.
  Roda: node --test src/lib/cadastro-v2/e1328-etapa-d-passo3.test.ts
*/
export function cidadeNoCampo(cidade: string, uf: string, editando: boolean): string {
  return !editando && cidade && uf ? `${cidade} (${uf})` : cidade;
}
