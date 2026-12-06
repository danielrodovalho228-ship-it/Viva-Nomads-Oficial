// ORDEM-DUET-2052, camada (a) — o chamador no GitHub da sonda de saúde. Chama SONDA_URL (por omissão a produção);
// saudável = 200 com { ok: true }. Tenta 2 vezes (um soluço da rede não abre alerta). Não saudável: abre um issue com o
// rótulo `alerta-saude` (ou comenta no que já estiver aberto) pela API do GitHub e sai com código 1. Não depende do
// Supabase nem da Vercel para avisar: o aviso é o issue (e o e-mail do GitHub a quem segue o repositório).
// Variáveis: SONDA_URL, GITHUB_TOKEN, GITHUB_REPOSITORY, GITHUB_API_URL, GITHUB_SERVER_URL, GITHUB_RUN_ID,
// VERCEL_AUTOMATION_BYPASS_SECRET (só na prova contra uma prévia), SONDA_PAUSA_MS (pausa entre tentativas).
const URL_SONDA = process.env.SONDA_URL || "https://vivanomads.com.br/api/saude";
const TENTATIVAS = 2;
const PAUSA_MS = Number(process.env.SONDA_PAUSA_MS ?? 20000);
const TEMPO_LIMITE_MS = 30000;
const ROTULO = "alerta-saude";
/** Quem a notificação do GitHub tem de alcançar (ORDEM-DUET-2056 §2). */
const AVISAR = "@danielrodovalho228-ship-it";

async function umaTentativa() {
  const cabecalhos = { "user-agent": "viva-sonda-saude", accept: "application/json" };
  const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  if (bypass) cabecalhos["x-vercel-protection-bypass"] = bypass;
  try {
    const r = await fetch(URL_SONDA, { headers: cabecalhos, signal: AbortSignal.timeout(TEMPO_LIMITE_MS), cache: "no-store" });
    const texto = await r.text();
    let corpo = null;
    try {
      corpo = JSON.parse(texto);
    } catch {
      /* corpo que não é JSON: não saudável */
    }
    const saudavel = r.status === 200 && corpo !== null && corpo.ok === true;
    return { saudavel, estado: `HTTP ${r.status}${corpo === null ? " (resposta que não é JSON)" : corpo.ok === true ? "" : " (ok falso)"}` };
  } catch (e) {
    return { saudavel: false, estado: `sem resposta (${e instanceof Error ? e.message : "erro"})` };
  }
}

async function github(metodo, caminho, corpo) {
  const api = process.env.GITHUB_API_URL || "https://api.github.com";
  const r = await fetch(`${api}${caminho}`, {
    method: metodo,
    headers: {
      authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      accept: "application/vnd.github+json",
      "content-type": "application/json",
      "user-agent": "viva-sonda-saude",
    },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const texto = await r.text();
  return { status: r.status, corpo: texto ? JSON.parse(texto) : null };
}

async function alertar(estados) {
  const repo = process.env.GITHUB_REPOSITORY;
  const corrida = `${process.env.GITHUB_SERVER_URL || "https://github.com"}/${repo}/actions/runs/${process.env.GITHUB_RUN_ID || ""}`;
  const quando = new Date().toISOString();
  const texto = [
    `A sonda de saúde falhou em ${quando}.`,
    "",
    `- Endereço: ${URL_SONDA}`,
    ...estados.map((e, i) => `- Tentativa ${i + 1}: ${e}`),
    `- Corrida: ${corrida}`,
    "",
    "A resposta da sonda não diz qual parte falhou. O pormenor está na linha `[ALERTA CRÍTICO saude]` do registo da Vercel.",
    "",
    // ORDEM-DUET-2056 §2: a menção faz a notificação do GitHub chegar mesmo a quem não segue o repositório.
    `${AVISAR}: a sonda de saúde está a falhar.`,
  ].join("\n");
  // O rótulo pode ainda não existir (422 = já existe).
  await github("POST", `/repos/${repo}/labels`, { name: ROTULO, color: "d73a4a", description: "Alerta da sonda de saúde (/api/saude)" });
  const abertos = await github("GET", `/repos/${repo}/issues?labels=${ROTULO}&state=open&per_page=1`);
  const aberto = Array.isArray(abertos.corpo) && abertos.corpo.length > 0 ? abertos.corpo[0] : null;
  if (aberto) {
    const r = await github("POST", `/repos/${repo}/issues/${aberto.number}/comments`, { body: texto });
    console.log(`Alerta acrescentado ao issue aberto #${aberto.number} (HTTP ${r.status}).`);
    return r.status < 300;
  }
  const r = await github("POST", `/repos/${repo}/issues`, { title: "Alerta de saúde: a sonda /api/saude falhou", body: texto, labels: [ROTULO] });
  console.log(`Issue de alerta aberto: ${r.corpo?.html_url ?? `HTTP ${r.status}`}.`);
  return r.status < 300;
}

const estados = [];
for (let i = 0; i < TENTATIVAS; i++) {
  const t = await umaTentativa();
  if (t.saudavel) {
    console.log(`Sonda saudável (${URL_SONDA}).`);
    process.exit(0);
  }
  estados.push(t.estado);
  console.log(`Tentativa ${i + 1}: ${t.estado}`);
  if (i < TENTATIVAS - 1) await new Promise((ok) => setTimeout(ok, PAUSA_MS));
}
let avisado = false;
try {
  avisado = await alertar(estados);
} catch (e) {
  console.error(`Não consegui abrir o issue: ${e instanceof Error ? e.message : e}`);
}
console.error(`Sonda NÃO saudável (${URL_SONDA})${avisado ? "" : " — e o issue não abriu"}.`);
process.exit(1);
