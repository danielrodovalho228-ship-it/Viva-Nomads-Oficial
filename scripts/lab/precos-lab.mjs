/*
  E1291 (ORDEM-DUET-1708) — carga fixa da tabela de preços de Uberlândia, SÓ no laboratório (Supabase LOCAL).
  Chamada apenas por seed-lab.mjs, depois da trava de banco local; não é migração e nunca toca a tabela real.

  • A cidade é gravada como na produção: "Uberlandia", sem acento. A página pública (/parceiros/avaliadores) tem de
    mostrar "Uberlândia" pelo mapa de nomes (src/lib/cidades.ts) — a t1838 prova-o no ecrã.
  • Os valores NÃO são os da produção nem os do mockup (150/250/350): um valor escrito na página com os números do
    mockup não passaria a t1838.
  • vigente_desde fixo no passado: em vigor em qualquer relógio, e mais antigo que as linhas que os specs semeiam
    (as deles ganham enquanto existem, e esta volta a valer quando eles limpam).
  • Nenhum spec escreve nem apaga "Uberlandia" (trava L4 em tests/laboratorio/e1291-carga-fixa-precos.test.ts); a t303
    usa uma cidade com sufixo próprio.
*/
export const CARGA_FIXA_PRECOS = {
  cidade: "Uberlandia",
  vigenteDesde: "2026-01-01T00:00:00Z",
  linhas: [
    { porte: "estudio", valor: 155 },
    { porte: "q1_2", valor: 255 },
    { porte: "q3_mais", valor: 355 },
  ],
};

/** Regrava a carga fixa (idempotente): apaga só as linhas da cidade exata da carga e volta a inserir as três. */
export async function semearPrecosDoLaboratorio(admin) {
  const { cidade, vigenteDesde, linhas } = CARGA_FIXA_PRECOS;
  const apagar = await admin.from("vistoria_precos").delete().eq("cidade", cidade);
  if (apagar.error) throw new Error(`carga fixa de preços (apagar): ${apagar.error.message}`);
  const inserir = await admin.from("vistoria_precos").insert(linhas.map((l) => ({ cidade, porte: l.porte, valor: l.valor, vigente_desde: vigenteDesde })));
  if (inserir.error) throw new Error(`carga fixa de preços (inserir): ${inserir.error.message}`);
}
