// Trava do truncamento da deriva (t1826 A4): dois dublês para correr a CLI scripts/teste/deriva.mjs sem rede e de forma
// determinística.
//  - o módulo "postgres" passa a ser um banco VAZIO (cada consulta devolve []): a deriva nomeia todas as diferenças;
//  - o process.stderr passa a escrever DEPOIS (como um pipe cheio, que o libuv põe em fila): uma CLI que termina com
//    process.exit() antes de a fila escoar perde as linhas — é o mecanismo do truncamento que se viu no laboratório.
import { register } from "node:module";
register("data:text/javascript," + encodeURIComponent(`
  const falso = "data:text/javascript," + encodeURIComponent("export default function postgres() { const sql = async () => []; sql.end = async () => {}; return sql; }");
  export async function resolve(s, c, n) { return s === "postgres" ? { url: falso, shortCircuit: true } : n(s, c); }
`));
const escrever = process.stderr.write.bind(process.stderr);
process.stderr.write = (chunk, enc, cb) => {
  setTimeout(() => escrever(chunk, enc, cb), 5);
  return false;
};
