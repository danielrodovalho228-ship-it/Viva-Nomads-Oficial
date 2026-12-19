// §81 — exporta os factos da Júlia, gerados das constantes do site, para docs/julia/factos-da-julia.md.
// Uso: npm run julia:factos   (ou: node --experimental-strip-types scripts/julia/exportar-factos.ts [destino])
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { CAMINHO_FACTOS_JULIA, factosDaJulia } from "../../src/lib/julia/factos.ts";

const destino = process.argv[2] ?? CAMINHO_FACTOS_JULIA;
mkdirSync(dirname(destino), { recursive: true });
writeFileSync(destino, factosDaJulia());
console.log(`factos da Júlia → ${destino}`);
