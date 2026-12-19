/*
  E1271 PR 2 — o elenco do ambiente de testes (ESPEC-E1271 v2, P2.2 e P2.3), puro: quem existe, com que marcas, e as
  travas da semente. Um domínio só, @teste.vivanomads.test (o laboratório no runner continua com @lab.vivanomads.test).
  Quatro famílias:
    personas    as 13 personas do laboratório, com a mesma parte local;
    equipe      a conta da equipe que decide: admin, SEM nenhuma marca de QA, sem qa_entradas, alertas ligados, TOTP;
    qa          a conta de QA com as marcas de produção: admin, qa_admin, is_teste;
    observador  a conta que lê as caixas de teste: qa_leitor (que só vale com is_teste, 0246).
  ORDEM-DUET-2260 (ORDEM-Z-038), uma quinta família:
    combinada   as contas combinadas para as jornadas do Zeus, com is_teste: a de proprietário,
                proprietario2@vivanomads.com.br, e (ORDEM-DUET-2268) a de morador comum, zeus@vivanomads.com.br (tenant,
                sem marca de QA nem de equipe). São as únicas do ELENCO fora do domínio de testes: cada uma entra pela
                lista de exceções (e-mail exacto, com motivo, scripts/teste/excecoes-de-dominio.json), nunca por uma
                regra de domínio. A mesma lista guarda (ORDEM-DUET-2273) as contas legítimas que já viviam no banco de
                testes fora do domínio; a semente não as cria nem as toca, só deixa de recusar a corrida por causa delas.
  ORDEM-DUET-2362 (decisão do Daniel, 11/12: não se gasta a conta da Lótus), uma sexta família:
    prova       a conta dedicada à prova de apagar a conta: morador, is_teste, sem marca de equipe nem de QA/leitor. A
                prova apaga-a; a semente seguinte recria-a vazia (sem pendências), com a senha do elenco.
  §79 do coordenador (18/12/2026), uma sétima família:
    papel-unico a conta só de morador (um só papel: sem imóvel, sem contrato, sem parceria), is_teste, sem marca de equipe
                nem de QA/leitor. Sem ela o seletor de modo escondido não se prova (o seletor só aparece com dois papéis).
*/
import { PERSONAS } from "../lab/personas.mjs";
import { mesmoAnfitriao, normalizarAnfitriao } from "./guarda-anfitriao.mjs";

export const DOMINIO_TESTE = "teste.vivanomads.test";
export const FAMILIAS = ["personas", "equipe", "qa", "observador", "combinada", "prova", "papel-unico"];

/** ORDEM-DUET-2260: a conta de proprietário das jornadas do Zeus (ORDEM-Z-038), a mesma que se usa em produção. */
export const PROPRIETARIO2 = "proprietario2@vivanomads.com.br";
/** ORDEM-DUET-2268: a conta de morador comum das jornadas do Zeus (ORDEM-Z-038). */
export const ZEUS_MORADOR = "zeus@vivanomads.com.br";
/** ORDEM-DUET-2362: a conta dedicada à prova de apagar a conta (a prova gasta-a; a semente recria-a). */
export const CONTA_PROVA_APAGAR = `prova.apagar.conta@${DOMINIO_TESTE}`;
/** §79 do coordenador: a conta de um só papel (só morador), para a prova do seletor de modo escondido. */
export const CONTA_SO_MORADOR = `so.morador@${DOMINIO_TESTE}`;

const normalizar = (email) => String(email ?? "").trim().toLowerCase();

/** A persona do laboratório no domínio de testes: a mesma parte local. */
export function paraDominioDeTestes(email) {
  return `${normalizar(email).split("@")[0]}@${DOMINIO_TESTE}`;
}

export const ELENCO = [
  ...PERSONAS.map((p) => ({
    familia: "personas",
    chave: p.chave,
    email: paraDominioDeTestes(p.email),
    nome: p.nome,
    marcas: { role: p.role, ...(p.role === "admin" ? { recebe_alertas_operacionais: true } : {}) },
  })),
  {
    familia: "equipe",
    chave: "EQUIPE_DECIDE",
    email: `equipe.decide@${DOMINIO_TESTE}`,
    nome: "Equipe Decide",
    marcas: { role: "admin", qa_admin: false, qa_leitor: false, is_teste: false, recebe_alertas_operacionais: true },
    totp: true,
  },
  { familia: "qa", chave: "QA_ADMIN", email: `qa.admin@${DOMINIO_TESTE}`, nome: "QA Admin", marcas: { role: "admin", qa_admin: true, qa_leitor: false, is_teste: true } },
  { familia: "observador", chave: "QA_LEITOR", email: `qa.leitor@${DOMINIO_TESTE}`, nome: "QA Leitor", marcas: { role: "tenant", qa_leitor: true, is_teste: true } },
  { familia: "combinada", chave: "PROPRIETARIO2", email: PROPRIETARIO2, nome: "Proprietário 2", marcas: { role: "owner", is_teste: true } },
  { familia: "combinada", chave: "ZEUS_MORADOR", email: ZEUS_MORADOR, nome: "Zeus Morador", marcas: { role: "tenant", is_teste: true } },
  {
    familia: "prova",
    chave: "PROVA_APAGAR",
    email: CONTA_PROVA_APAGAR,
    nome: "Prova Apagar Conta",
    marcas: { role: "tenant", is_teste: true, qa_admin: false, qa_leitor: false, recebe_alertas_operacionais: false },
  },
  { familia: "papel-unico", chave: "SO_MORADOR", email: CONTA_SO_MORADOR, nome: "Só Morador", marcas: { role: "tenant", is_teste: true, qa_admin: false, qa_leitor: false, recebe_alertas_operacionais: false } },
];

/**
 * Os imóveis e os contratos da semente: a chave natural é o título "[semente] …"; só se criam se faltarem. O contrato do
 * Imóvel 1 começou a 20/11 (entrada passada); o do Imóvel 4 (ORDEM-DUET 1576) tem a entrada 10 dias à frente, para o
 * dono ainda o poder assinar (as provas que precisam de blocos, pagamento e recibo).
 * Os Imóveis 6 e 7 são das provas Z-064 e Z-067 do Zeus (do proprietario2): o 6, negociável e sem contrato; o 7, com
 * uma estadia do Zeus que nasce assinada (`assinado`), noutro imóvel que não o do contrato-semente do Imóvel 4.
 * @type {{ titulo: string, dono: string, contratoCom?: string, inicioEmDias?: number, assinarPeloSite?: boolean, campos?: Record<string, unknown> }[]}
 */
export const IMOVEIS_DA_SEMENTE = [
  { titulo: "[semente] Imóvel 1 — Paulo Essencial", dono: `paulo.essencial@${DOMINIO_TESTE}`, contratoCom: `ana.souza@${DOMINIO_TESTE}` },
  { titulo: "[semente] Imóvel 4 — Paulo Essencial (entrada futura)", dono: `paulo.essencial@${DOMINIO_TESTE}`, contratoCom: `ana.souza@${DOMINIO_TESTE}`, inicioEmDias: 10 },
  { titulo: "[semente] Imóvel 2 — Paulo Gratuito", dono: `paulo.gratuito@${DOMINIO_TESTE}` },
  { titulo: "[semente] Imóvel 3 — Paulo Profissional", dono: `paulo.profissional@${DOMINIO_TESTE}` },
  // ORDEM-DUET-2257 (RELATORIO-Z-037): os outros são todos Centro, R$ 3.200, 1 quarto — Garagem, Quartos 2+/3+ e "Até
  // R$ 2.500" ficavam desactivados na busca de Uberlândia. Este junta os três ramos (3 quartos passa em 2+ e em 3+).
  // ORDEM-DUET-2260: o dono é o proprietario2, a conta das jornadas do Zeus.
  {
    titulo: "[semente] Imóvel 5 — Proprietário 2 (3 quartos, garagem)",
    dono: PROPRIETARIO2,
    campos: { property_type: "Apartamento", address: "Santa Mônica", bedrooms: 3, bathrooms: 2, area_m2: 85, max_guests: 5, parking_spots: 1, monthly_price: 2400 },
  },
  // Preparação do Gerente para a Z-064 (perna da contraproposta): um anúncio DEDICADO de preço NEGOCIÁVEL, do
  // proprietario2, sem contrato, para a conta do Zeus se candidatar e negociar. O valor é o já normalizado pela regra do
  // produto (src/lib/anuncio/negociacao.ts). Resposta do Gerente: só o valor mensal é negociável e não há valor mínimo;
  // meses e data de entrada são termos da proposta, no fluxo que já existe.
  {
    titulo: "[semente] Imóvel 6 — Proprietário 2 (negociável, Z-064)",
    dono: PROPRIETARIO2,
    campos: { negociacao: { aceita: true, itens: ["valor_mensal"], descontos: [] } },
  },
  // Preparação do Gerente para a Z-067: uma estadia LIVRE e ASSINADA do Zeus com o proprietario2, num imóvel só dela
  // (o contrato-semente do Imóvel 4 fica intocado). A semente cria-a POR ASSINAR (como qualquer contrato); quem a assina
  // são as duas contas, pelo fluxo real do site de testes (scripts/teste/assinar-estadia.mjs, o passo seguinte do
  // workflow da semente), para o dossiê ficar com a prova da assinatura como num contrato assinado de verdade.
  {
    titulo: "[semente] Imóvel 7 — Proprietário 2 (estadia do Zeus, Z-067)",
    dono: PROPRIETARIO2,
    contratoCom: ZEUS_MORADOR,
    inicioEmDias: 10,
    assinarPeloSite: true,
  },
];

/** D7 apertada (N = 0): as contas fora do domínio de testes que não estão nas exceções (e-mail exacto, com motivo). */
export function contasForaDoDominio(emails, excecoes) {
  const aceites = new Set((excecoes ?? []).map((x) => normalizar(x.email)));
  return emails.filter((e) => {
    const partes = normalizar(e).split("@");
    const noDominio = partes.length === 2 && partes[1] === DOMINIO_TESTE;
    return !noDominio && !aceites.has(normalizar(e));
  });
}

/**
 * A conferência do elenco depois de semear: cada família presente, cada conta com as suas marcas, e a equipe sem
 * qa_entradas e com o TOTP. Devolve os erros (vazio = certo).
 * @param {{ perfis: Record<string, unknown>[], qaEntradas: Record<string, number>, totp: Record<string, boolean> }} p
 */
export function conferirElenco({ perfis, qaEntradas, totp }) {
  const erros = [];
  const porEmail = new Map(perfis.map((p) => [normalizar(p.email), p]));
  // Uma família em falta aparece como as suas contas em falta (S5), cada uma nomeada com a família.
  for (const c of ELENCO) {
    const p = porEmail.get(c.email);
    if (!p) {
      erros.push(`falta a conta ${c.email} (família ${c.familia})`);
      continue;
    }
    for (const [marca, valor] of Object.entries(c.marcas)) {
      // Uma marca ausente nunca conta como certa (nem a que devia ser false): a coluna tem de vir lida.
      const real = Object.hasOwn(p, marca) ? p[marca] : "(ausente)";
      if (real !== valor) erros.push(`${c.email}: ${marca} é ${JSON.stringify(real)}, devia ser ${JSON.stringify(valor)}`);
    }
    if (c.familia === "equipe") {
      if ((qaEntradas?.[c.email] ?? 0) > 0) erros.push(`${c.email}: tem linhas em qa_entradas (a conta da equipe nunca entra pela porta de QA)`);
      if (c.totp && totp?.[c.email] !== true) erros.push(`${c.email}: sem o fator TOTP verificado`);
    }
  }
  return erros;
}

/** As travas da semente (P2.1a): recusa sem escrever nada. Nunca imprime hosts. */
export function travaDaSemente(env) {
  const erros = [];
  // A guarda de anfitrião da casa (guarda-anfitriao.mjs): os dois lados reduzidos ao nome, em qualquer forma.
  const alvoBruto = env.SUPABASE_URL_ALVO ?? env.TESTE_SUPABASE_URL ?? "";
  const alvo = normalizarAnfitriao(alvoBruto);
  const teste = normalizarAnfitriao(env.TESTE_SUPABASE_URL ?? "");
  const producao = normalizarAnfitriao(env.PRODUCAO_SUPABASE_HOST);
  if (!teste) erros.push("falta TESTE_SUPABASE_URL (ou não é um endereço válido)");
  if (!producao) erros.push("falta PRODUCAO_SUPABASE_HOST: sem o host de produção para comparar, a semente não corre");
  if (alvo && teste && alvo !== teste) erros.push("o banco a semear não é o de TESTE_SUPABASE_URL: recusado");
  if (mesmoAnfitriao(alvoBruto, env.PRODUCAO_SUPABASE_HOST)) erros.push("o banco a semear é o de produção: recusado");
  if (String(env.TESTE_SENHA ?? "").length < 16) erros.push("falta TESTE_SENHA (mínimo 16 caracteres)");
  return erros;
}
