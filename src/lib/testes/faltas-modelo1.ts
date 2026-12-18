/*
  E1416: os marcadores da casca única do Modelo 1 aprovado (apoio de teste, não monta e-mail). PURO, sem imports: a guarda de unidade
  (e1416-casca-unica.test.ts) e a leitura por dentro do laboratório (scripts/lab/emails-por-dentro.mjs) usam a mesma regra.
*/

/** Os marcadores do Modelo 1 aprovado; devolve o que falta (vazio = conforme). */
export function faltasDoModelo1(html: string): string[] {
  const h = html;
  const faltas: string[] = [];
  if (!/<body[^>]*background:#EEF3F2/i.test(h)) faltas.push("fundo #EEF3F2");
  if (!/class="vn-card"[^>]*border:1px solid #DCE7E4/i.test(h)) faltas.push("borda #DCE7E4 do cartão");
  if (!/class="vn-rod"[^>]*background:#F6FAF9/i.test(h)) faltas.push("rodapé #F6FAF9");
  if (!/<img src="[^"]*\/email-mark\.png"/.test(h)) faltas.push("logótipo em imagem");
  if (!/<img src="[^"]*\/email-instagram\.png"[^>]*alt="Instagram"/.test(h)) faltas.push("Instagram em imagem");
  if (!/<img src="[^"]*\/email-youtube\.png"[^>]*alt="YouTube"/.test(h)) faltas.push("YouTube em imagem");
  // As iniciais do avatar (paleta do site, src/lib/avatar.ts) podem ser #1c6b3a: é o rosto da pessoa, não a casca.
  const semIniciais = h.toLowerCase().replace(/<span data-iniciais[^>]*>/g, "");
  for (const antigo of ["#f1f5f4", "#e5e7eb", "#f8fafc", "#1c6b3a"]) if (semIniciais.includes(antigo)) faltas.push(`cor da casca antiga ${antigo}`);
  if ((h.match(/<!--vn:conteudo-->/g) ?? []).length !== 1) faltas.push("uma só casca (marca vn:conteudo uma vez)");
  return faltas;
}

/**
 * O e-mail que o PRÓPRIO Supabase envia (os 6 modelos de conta), lido como chegou: o GoTrue renderiza o modelo com o
 * html/template do Go, que tira os comentários HTML, por isso a marca <!--vn:conteudo--> não chega à caixa. Aqui "uma só
 * casca" é um <body> e um só cartão vn-card; e nenhuma variável {{ }} pode ficar por preencher.
 */
export function faltasDoModelo1Supabase(html: string): string[] {
  const faltas = faltasDoModelo1(html).filter((f) => f !== "uma só casca (marca vn:conteudo uma vez)");
  if ((html.match(/<body\b/gi) ?? []).length !== 1) faltas.push("um só <body>");
  if ((html.match(/class="vn-card"/g) ?? []).length !== 1) faltas.push("um só cartão vn-card");
  if (/\{\{/.test(html)) faltas.push("variável do modelo por preencher");
  return faltas;
}
