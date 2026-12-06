import { test, expect, type Page, type APIRequestContext } from "@playwright/test";
import { inflateSync } from "node:zlib";
import { randomBytes } from "node:crypto";
import { NO_LABORATORIO, adm, criarConta, criarImovelPronto } from "../fixtures/laboratorio";

/*
  T2262 — E1297 perna B (ORDEM-DUET-1760/1765), fecho da Pista 3: as três coisas da dúvida (a) e a faixa, na página
  SERVIDA e na imagem SERVIDA — as travas do PR leem o texto do código e a t2238 vê só ube-003 e ube-001.
   1. Os 15 exemplos (ube-001…015): título da aba "Anúncio de exemplo · …" e robots noindex.
   2. Um anúncio REAL (dono real, título normal): nenhuma das duas marcas — título sem "exemplo", sem noindex, og:title e
      og:description sem a marca, alt de sempre, imagem SEM a faixa amarela.
   3. O anúncio de TESTE aberto sem conta pelo link — dono conta de teste (E786) e "[TESTE QA]" no título: a mesma marca
      e o mesmo noindex, com a faixa na imagem.
   4. A faixa legível a ~300 px: na imagem reduzida a 300 px de largura, a faixa amarela tem ≥ 150×30 px e o texto
      escuro dentro dela forma DUAS linhas com ≥ 8 px de altura cada.
*/
const AMARELO = [0xfa, 0xcc, 0x15];
const perto = (d: Uint8Array | Buffer, i: number, c: number[], tol: number) => Math.abs(d[i] - c[0]) <= tol && Math.abs(d[i + 1] - c[1]) <= tol && Math.abs(d[i + 2] - c[2]) <= tol;

/** Lê um PNG de 8 bits (RGB ou RGBA, sem entrelaçamento — o que o ImageResponse serve) para RGBA. */
function lerPng(b: Buffer): { width: number; height: number; data: Uint8Array } {
  let o = 8, width = 0, height = 0, tipo = 0;
  const idat: Buffer[] = [];
  while (o < b.length) {
    const len = b.readUInt32BE(o), nome = b.toString("ascii", o + 4, o + 8), d = b.subarray(o + 8, o + 8 + len);
    if (nome === "IHDR") { width = d.readUInt32BE(0); height = d.readUInt32BE(4); tipo = d[9]; if (d[8] !== 8 || d[12] !== 0) throw new Error("PNG fora do formato"); }
    if (nome === "IDAT") idat.push(d);
    o += 12 + len;
  }
  const bpp = tipo === 6 ? 4 : tipo === 2 ? 3 : 0;
  if (!bpp) throw new Error(`PNG tipo ${tipo}`);
  const raw = inflateSync(Buffer.concat(idat)), linha = width * bpp, px = new Uint8Array(linha * height);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (linha + 1)], src = y * (linha + 1) + 1, dst = y * linha;
    for (let x = 0; x < linha; x++) {
      const a = x >= bpp ? px[dst + x - bpp] : 0, c = y ? px[dst - linha + x] : 0, cc = y && x >= bpp ? px[dst - linha + x - bpp] : 0;
      const pa = Math.abs(c - cc), pb = Math.abs(a - cc), pc = Math.abs(a + c - 2 * cc);
      const pred = f === 1 ? a : f === 2 ? c : f === 3 ? (a + c) >> 1 : f === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? c : cc) : 0;
      px[dst + x] = (raw[src + x] + pred) & 255;
    }
  }
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = px[i * bpp]; data[i * 4 + 1] = px[i * bpp + 1]; data[i * 4 + 2] = px[i * bpp + 2]; data[i * 4 + 3] = bpp === 4 ? px[i * bpp + 3] : 255;
  }
  return { width, height, data };
}

type Faixa = { amarelos: number; w300: number; h300: number; linhas300: number[] };
function medirFaixa(png: Buffer): Faixa {
  const img = lerPng(png);
  let x0 = img.width, y0 = img.height, x1 = -1, y1 = -1, amarelos = 0;
  for (let y = 0; y < img.height; y++)
    for (let x = 0; x < img.width; x++) {
      if (!perto(img.data, (y * img.width + x) * 4, AMARELO, 18)) continue;
      amarelos++;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  const k = 300 / img.width;
  if (amarelos < 500) return { amarelos, w300: 0, h300: 0, linhas300: [] };
  // linhas do texto escuro dentro da faixa: corridas de filas com pixels escuros
  const linhas: number[] = [];
  let corrida = 0;
  for (let y = y0; y <= y1; y++) {
    let escuros = 0;
    for (let x = x0; x <= x1; x++) {
      const i = (y * img.width + x) * 4;
      if (img.data[i] < 90 && img.data[i + 1] < 90 && img.data[i + 2] < 90) escuros++;
    }
    if (escuros >= 3) corrida++;
    else if (corrida) { linhas.push(corrida); corrida = 0; }
  }
  if (corrida) linhas.push(corrida);
  return { amarelos, w300: (x1 - x0 + 1) * k, h300: (y1 - y0 + 1) * k, linhas300: linhas.filter((h) => h * k >= 3).map((h) => +(h * k).toFixed(1)) };
}

async function ler(page: Page, request: APIRequestContext, rota: string) {
  const resp = await page.goto(rota, { waitUntil: "domcontentloaded" });
  expect(resp?.status(), rota).toBe(200);
  const meta = async (sel: string) => (await page.locator(sel).first().getAttribute("content", { timeout: 15_000 }).catch(() => null)) ?? "";
  const robots = await page.locator('meta[name="robots"]').evaluateAll((ms) => ms.map((m) => m.getAttribute("content") ?? "").join("|"));
  const og = await meta('meta[property="og:image"]');
  const img = og ? await request.get(new URL(og, page.url()).toString()) : null;
  return {
    titulo: await page.title(),
    robots,
    ogTitulo: await meta('meta[property="og:title"]'),
    ogDescricao: await meta('meta[property="og:description"]'),
    alt: await meta('meta[property="og:image:alt"]'),
    faixa: img && img.status() === 200 ? medirFaixa(await img.body()) : null,
  };
}

test.describe("T2262 — E1297 (b): exemplo, teste e real, servidos", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("1. os 15 exemplos: aba marcada e noindex", async ({ page }) => {
    test.setTimeout(180_000);
    for (let n = 1; n <= 15; n++) {
      const rota = `/imoveis/ube-${String(n).padStart(3, "0")}`;
      const resp = await page.goto(rota, { waitUntil: "domcontentloaded" });
      expect(resp?.status(), rota).toBe(200);
      await expect(page, rota).toHaveTitle(/^Anúncio de exemplo · /);
      const robots = await page.locator('meta[name="robots"]').evaluateAll((ms) => ms.map((m) => m.getAttribute("content") ?? "").join("|"));
      expect(robots, rota).toMatch(/noindex/);
    }
  });

  test("4. a faixa do exemplo legível a ~300 px (ube-003)", async ({ page, request }) => {
    test.setTimeout(90_000);
    const r = await ler(page, request, "/imoveis/ube-003");
    expect(r.faixa, "a imagem responde").not.toBeNull();
    const f = r.faixa!;
    expect(f.w300, `faixa ${f.w300.toFixed(0)}×${f.h300.toFixed(0)} a 300 px`).toBeGreaterThanOrEqual(150);
    expect(f.h300).toBeGreaterThanOrEqual(30);
    expect(f.linhas300.length, `linhas de texto: ${JSON.stringify(f.linhas300)}`).toBe(2);
    for (const h of f.linhas300) expect(h, "altura da linha a 300 px").toBeGreaterThanOrEqual(8);
  });

  test("2 e 3. real sem marca nenhuma; teste (dono teste e [TESTE QA]) com a marca, noindex e faixa", async ({ page, request }) => {
    test.skip(!NO_LABORATORIO, "Só no laboratório (cria contas e anúncios).");
    test.setTimeout(240_000);
    const sufixo = randomBytes(4).toString("hex");
    const real = await criarConta({ email: `t2262-real-${sufixo}@lab.invalid`, nome: "Dona Real", role: "owner" }, "Senha-forte-2262!");
    const teste = await criarConta({ email: `t2262-teste-${sufixo}@lab.invalid`, nome: "Dona Teste", role: "owner" }, "Senha-forte-2262!");
    expect((await adm().from("profiles").update({ is_teste: true }).eq("id", teste)).error).toBeNull();
    expect((await adm().from("profiles").select("is_teste").eq("id", real).single()).data?.is_teste ?? false).toBe(false);
    const idReal = await criarImovelPronto(real, `Studio real ${sufixo}`, { ativo: true });
    const idDonoTeste = await criarImovelPronto(teste, `Studio do dono teste ${sufixo}`, { ativo: true });
    const idMarcaTitulo = await criarImovelPronto(real, `[TESTE QA] Studio ${sufixo}`, { ativo: true });

    const r = await ler(page, request, `/imoveis/${idReal}`);
    expect(r.titulo).not.toMatch(/exemplo/i);
    expect(r.titulo).toContain(`Studio real ${sufixo}`);
    expect(r.robots).not.toMatch(/noindex/);
    expect(r.ogTitulo).not.toMatch(/exemplo/i);
    expect(r.ogDescricao).not.toMatch(/exemplo/i);
    expect(r.alt).toBe("Imóvel no Viva Nomads");
    expect(r.faixa, "a imagem do real responde").not.toBeNull();
    expect(r.faixa!.amarelos, "nenhuma faixa amarela na imagem do real").toBeLessThan(500);

    for (const [nome, id] of [["dono conta de teste", idDonoTeste], ["[TESTE QA] no título", idMarcaTitulo]] as const) {
      const t = await ler(page, request, `/imoveis/${id}`);
      expect(t.titulo, nome).toMatch(/^Anúncio de exemplo · /);
      expect(t.robots, nome).toMatch(/noindex/);
      expect(t.ogTitulo, nome).toMatch(/^Anúncio de exemplo · /);
      expect(t.ogDescricao, nome).toMatch(/^Anúncio de exemplo\. /);
      expect(t.alt, nome).toBe("Foto ilustrativa de um anúncio de exemplo da Viva Nomads");
      expect(t.faixa?.amarelos ?? 0, `${nome}: a faixa na imagem`).toBeGreaterThanOrEqual(500);
    }
  });
});
