/*
  A fonte única da guarda de anfitrião (o registo pequeno do E1282; ORDEM-DUET 1625). A semente (elenco.mjs) e o leitor
  da caixa (ler-caixa.mjs) recusam correr contra o banco de produção comparando o endereço de testes com
  PRODUCAO_SUPABASE_HOST. A comparação vive aqui, uma vez: os dois lados reduzidos ao nome do anfitrião (minúsculas, sem
  esquema, porta, caminho nem espaços). Antes, cada guião tinha a sua conta e comparava a variável crua — escrita como
  "https://<ref>.supabase.co/" ou com a porta, a guarda deixava passar a produção.
*/

/** O nome do anfitrião de um endereço ou de um anfitrião solto; vazio ou inválido → null. */
export function normalizarAnfitriao(valor) {
  const s = String(valor ?? "").trim();
  if (!s) return null;
  try {
    const h = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : `https://${s}`).hostname.toLowerCase().replace(/\.+$/, "");
    return h || null;
  } catch {
    return null;
  }
}

/**
 * E1290 (ORDEM-DUET 1638): a referência do projeto Supabase de um endereço ou anfitrião — "<ref>.supabase.co" ou o
 * anfitrião do banco "db.<ref>.supabase.co", em qualquer forma (esquema, porta, caminho, maiúsculas, ponto final).
 * Fora do supabase.co, vazio ou inválido → null.
 */
export function refDoAnfitriao(valor) {
  const h = normalizarAnfitriao(valor);
  const m = h ? /^(?:db\.)?([a-z0-9]+)\.supabase\.co$/.exec(h) : null;
  // "db.supabase.co" não é o banco de projeto nenhum.
  return m && h !== "db.supabase.co" ? m[1] : null;
}

/**
 * Os dois apontam para o mesmo projeto/anfitrião? Dois endereços do supabase.co comparam-se pela referência do projeto
 * (E1290: "db.<ref>" e "<ref>" são o mesmo); fora disso, pelo nome do anfitrião. Um lado vazio ou inválido não é "o mesmo".
 */
export function mesmoAnfitriao(a, b) {
  const ra = refDoAnfitriao(a);
  const rb = refDoAnfitriao(b);
  if (ra && rb) return ra === rb;
  const x = normalizarAnfitriao(a);
  const y = normalizarAnfitriao(b);
  return !!x && !!y && x === y;
}
