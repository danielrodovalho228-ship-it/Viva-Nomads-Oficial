/*
  ORDEM-DUET-1960 — a fatia 25 do laboratório noturno faz duas corridas (o @processo-proprio primeiro, depois os
  @sensivel-carga), cada uma com o seu relatório JSON. Este script junta-as num só resultado.json da fatia, com a mesma
  junção do consolidar (juntar-resultados.mjs): o consolidar e a tabela por fatia leem UM arquivo por fatia.

  Uso: node scripts/lab/juntar-partes.mjs <saida.json> <parte.json>...
  Parte em falta (a corrida não chegou a gravar) avisa e não derruba: junta o que houver.
*/
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { juntar } from "./juntar-resultados.mjs";

const [saida, ...partes] = process.argv.slice(2);
if (!saida || partes.length === 0) {
  console.error("uso: juntar-partes.mjs <saida.json> <parte.json>...");
  process.exit(2);
}
const relatorios = [];
for (const p of partes) {
  if (!existsSync(p)) {
    console.error(`::warning::${p} não existe: a corrida não gravou o relatório.`);
    continue;
  }
  relatorios.push(JSON.parse(readFileSync(p, "utf8")));
}
mkdirSync(dirname(saida), { recursive: true });
writeFileSync(saida, JSON.stringify(juntar(relatorios)));
console.log(`${relatorios.length} parte(s) juntadas em ${saida}`);
