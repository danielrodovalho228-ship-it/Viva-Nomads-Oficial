/*
  E1432 — o bairro do NÚMERO. Caso real (rascunho 82eb65d7): Av. Comendador Alexandrino Garcia, 3441, CEP 38402-288,
  Uberlândia/MG. O CEP cobre um trecho da avenida e não sabe o número: o ViaCEP devolve o bairro "Minas Gerais", e o
  certo é Cazeca. Quem sabe o bairro daquele número é a localização do endereço completo (Mapbox Geocoding, o mesmo
  provedor que já põe o pino). Regra de agora:
   - o bairro do número VENCE o do CEP; o do CEP fica de reserva (sem resposta do número, ele continua no campo);
   - o bairro do número só vale com o MESMO número, a mesma rua, a mesma cidade e a mesma UF; nunca é o nome do
     estado, a sigla, a cidade nem o país (a "região" do Mapbox é o estado e nunca entra no Bairro);
   - o que a pessoa DIGITOU nunca é trocado (quem decide é a página, como no prompt 22).
  Puro: a rota /api/endereco/bairro faz o pedido; os testes passam a resposta.
*/

export interface EnderecoDoNumero {
  rua: string;
  numero: string;
  cidade: string;
  uf: string;
  cep?: string;
}

const ESTADOS: Record<string, string> = {
  AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia", CE: "Ceará", DF: "Distrito Federal",
  ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão", MT: "Mato Grosso", MS: "Mato Grosso do Sul", MG: "Minas Gerais",
  PA: "Pará", PB: "Paraíba", PR: "Paraná", PE: "Pernambuco", PI: "Piauí", RJ: "Rio de Janeiro", RN: "Rio Grande do Norte",
  RS: "Rio Grande do Sul", RO: "Rondônia", RR: "Roraima", SC: "Santa Catarina", SP: "São Paulo", SE: "Sergipe", TO: "Tocantins",
};

/** O nome do estado de uma UF ("MG" → "Minas Gerais"); UF desconhecida → "". */
export function nomeDoEstado(uf: string): string {
  return ESTADOS[uf.trim().toUpperCase()] ?? "";
}

/** Sem acento, sem caixa, só letras e números separados por um espaço. */
export const normalizar = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Os dígitos do número da casa ("3441 A" → "3441"); sem dígito → "". */
const digitosDoNumero = (n: string) => n.match(/\d+/)?.[0] ?? "";

const TIPOS_DE_RUA: Record<string, string> = { av: "avenida", r: "rua", al: "alameda", tv: "travessa", pc: "praca", pca: "praca", rod: "rodovia", est: "estrada" };
/** A rua para comparar: "Av. Comendador …" e "Avenida Comendador …" são a mesma. */
const ruaComparavel = (r: string) =>
  normalizar(r)
    .split(" ")
    .map((p, i) => (i === 0 ? (TIPOS_DE_RUA[p] ?? p) : p))
    .join(" ");

/** Há o bastante para perguntar o bairro do número? Rua (3+), número com dígito, cidade (2+) e UF de duas letras. */
export function podeBuscarBairroDoNumero(e: EnderecoDoNumero): boolean {
  return e.rua.trim().length >= 3 && !!digitosDoNumero(e.numero) && e.cidade.trim().length >= 2 && /^[A-Za-z]{2}$/.test(e.uf.trim());
}

/** A que endereço pertence uma resposta: mudou rua, número, cidade ou UF, a resposta antiga não vale. */
export function chaveBairroDoNumero(e: EnderecoDoNumero): string {
  return [ruaComparavel(e.rua), digitosDoNumero(e.numero), normalizar(e.cidade), e.uf.trim().toUpperCase()].join("|");
}

/** O pedido ao Geocoding v5 (mapbox.places): só endereços, no Brasil, em português, sem completar a busca. */
export function urlBairroDoNumero(base: string, token: string, e: EnderecoDoNumero): string {
  const cep = (e.cep ?? "").trim();
  const q = [`${e.rua.trim()} ${e.numero.trim()}`, cep, `${e.cidade.trim()} - ${e.uf.trim().toUpperCase()}`, "Brasil"].filter(Boolean).join(", ");
  const p = new URLSearchParams({ access_token: token, country: "br", language: "pt", types: "address", autocomplete: "false", limit: "5" });
  return `${base.replace(/\/+$/, "")}/geocoding/v5/mapbox.places/${encodeURIComponent(q)}.json?${p.toString()}`;
}

type Contexto = { id?: unknown; text?: unknown; short_code?: unknown };
const doTipo = (ctx: Contexto[], tipo: string) => ctx.find((c) => typeof c?.id === "string" && c.id.startsWith(`${tipo}.`));
const texto = (c: Contexto | undefined) => (typeof c?.text === "string" ? c.text.trim() : "");

/**
 * O bairro do número na resposta do Mapbox, ou null. Vale só a feição de endereço com o mesmo número, a mesma rua, a
 * mesma cidade e a mesma UF; o bairro é o "neighborhood" (ou, sem ele, a "locality"), nunca a região nem um nome de lugar.
 */
export function bairroDaResposta(resposta: unknown, e: EnderecoDoNumero): string | null {
  const features = (resposta as { features?: unknown } | null)?.features;
  if (!Array.isArray(features)) return null;
  const numero = digitosDoNumero(e.numero);
  const rua = ruaComparavel(e.rua);
  const cidade = normalizar(e.cidade);
  const uf = e.uf.trim().toUpperCase();
  if (!numero || !rua || !cidade) return null;
  const proibidos = new Set([normalizar(nomeDoEstado(uf)), normalizar(uf), cidade, "brasil", "brazil"].filter(Boolean));
  for (const f of features) {
    if (!f || typeof f !== "object") continue;
    const feicao = f as { place_type?: unknown; text?: unknown; address?: unknown; context?: unknown };
    if (!Array.isArray(feicao.place_type) || !feicao.place_type.includes("address")) continue;
    if (typeof feicao.address !== "string" || digitosDoNumero(feicao.address) !== numero) continue;
    if (typeof feicao.text !== "string" || ruaComparavel(feicao.text) !== rua) continue;
    const ctx = (Array.isArray(feicao.context) ? feicao.context : []) as Contexto[];
    if (normalizar(texto(doTipo(ctx, "place"))) !== cidade) continue;
    const regiao = doTipo(ctx, "region");
    if (typeof regiao?.short_code === "string" && regiao.short_code.toUpperCase() !== `BR-${uf}`) continue;
    const bairro = texto(doTipo(ctx, "neighborhood")) || texto(doTipo(ctx, "locality"));
    if (!bairro || proibidos.has(normalizar(bairro))) continue;
    return bairro;
  }
  return null;
}

/** O bairro que vale: o do número, se houver; senão o do CEP. */
export function bairroQueVale(o: { doCep: string; doNumero: string | null | undefined }): string {
  const n = (o.doNumero ?? "").trim();
  return n || o.doCep;
}

/**
 * O que a página faz quando chega o bairro do número:
 *  - "trocar" (sozinho): o campo está vazio, tem o bairro que o CEP pôs, ou tem o nome do próprio estado (o defeito do
 *    rascunho 82eb65d7) — e a pessoa não digitou o Bairro;
 *  - "perguntar": o campo tem outra coisa (digitada agora, digitada antes num rascunho reaberto, ou da matrícula);
 *  - "nada": sem bairro do número, ou o campo já é ele.
 */
export function decidirBairroDoNumero(o: { doNumero: string | null; atual: string; doCep: string | null; uf: string; digitado: boolean }): "trocar" | "perguntar" | "nada" {
  const n = normalizar(o.doNumero ?? "");
  const atual = normalizar(o.atual);
  if (!n || atual === n) return "nada";
  if (o.digitado) return "perguntar";
  const doCep = normalizar(o.doCep ?? "");
  const estado = normalizar(nomeDoEstado(o.uf));
  if (!atual || (doCep && atual === doCep) || (estado && atual === estado)) return "trocar";
  return "perguntar";
}
