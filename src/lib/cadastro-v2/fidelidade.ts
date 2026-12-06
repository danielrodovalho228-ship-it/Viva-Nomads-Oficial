/*
  E1328 (Cadastro v2) — a conta da trava de fidelidade: a tela real × a captura aprovada do protótipo. PURO.
  Um pixel conta como diferente quando a soma das diferenças de R, G e B passa de 30 E nenhum vizinho a até 1 px na outra
  imagem tem a mesma cor (nos dois sentidos): o antisserrilhado e o subpixel de uma letra deslocada meio pixel (a
  captura da página inteira tem altura fracionária) ficam de fora; o que muda de verdade (um bloco, uma cor, um texto)
  conta. As zonas tapadas ("Guardado há…", o mapa) não entram na conta nem no total.
  Roda: node --test src/lib/cadastro-v2/e1328-fidelidade.test.ts
*/

/** A diferença tolerada entre a tela real e a captura aprovada (coordenador, 04/12): 0,5%. */
export const TOLERANCIA_FIDELIDADE = 0.005;

export interface ZonaTapada {
  x: number;
  y: number;
  largura: number;
  altura: number;
}

/** `a` e `b`: pixels RGBA (4 bytes por pixel), da mesma largura e altura. */
export function diferencaDePixels(a: Uint8Array, b: Uint8Array, largura: number, altura: number, tapadas: readonly ZonaTapada[] = [], limiar = 30, vizinhanca = 1) {
  const n = largura * altura * 4;
  if (a.length !== n || b.length !== n) throw new Error(`tamanho diferente: esperado ${largura}×${altura} (${n} bytes); veio ${a.length} e ${b.length}`);
  const tapado = new Uint8Array(largura * altura);
  for (const z of tapadas) {
    const x0 = Math.max(0, Math.floor(z.x));
    const y0 = Math.max(0, Math.floor(z.y));
    const x1 = Math.min(largura, Math.ceil(z.x + z.largura));
    const y1 = Math.min(altura, Math.ceil(z.y + z.altura));
    for (let y = y0; y < y1; y++) tapado.fill(1, y * largura + x0, y * largura + Math.max(x0, x1));
  }
  const perto = (x: Uint8Array, i: number, y: Uint8Array, j: number) => Math.abs(x[i] - y[j]) + Math.abs(x[i + 1] - y[j + 1]) + Math.abs(x[i + 2] - y[j + 2]) <= limiar;
  /** O pixel (px, py) de `x` tem par em `y` no mesmo lugar ou a até `vizinhanca` px? */
  const temPar = (x: Uint8Array, y: Uint8Array, px: number, py: number) => {
    for (let dy = -vizinhanca; dy <= vizinhanca; dy++) {
      const qy = py + dy;
      if (qy < 0 || qy >= altura) continue;
      for (let dx = -vizinhanca; dx <= vizinhanca; dx++) {
        const qx = px + dx;
        if (qx < 0 || qx >= largura) continue;
        if (perto(x, (py * largura + px) * 4, y, (qy * largura + qx) * 4)) return true;
      }
    }
    return false;
  };
  let diferentes = 0;
  let comparados = 0;
  for (let p = 0; p < largura * altura; p++) {
    if (tapado[p]) continue;
    comparados++;
    if (perto(a, p * 4, b, p * 4)) continue;
    const px = p % largura;
    const py = (p - px) / largura;
    if (!temPar(a, b, px, py) || !temPar(b, a, px, py)) diferentes++;
  }
  return { diferentes, comparados, fracao: comparados ? diferentes / comparados : 0 };
}
