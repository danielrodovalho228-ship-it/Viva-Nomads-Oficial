/*
  E1271 PR 2 — as personas e os construtores do laboratório num módulo PURO (ESPEC-E1271 v2, P2.1): nada corre ao
  importar, e cada construtor recebe o cliente de serviço. Mudaram de sítio sem mudar o que fazem: o seed-lab.mjs
  importa-os daqui (o laboratório verde é a prova), e a semente do ambiente de testes (scripts/teste/semear.mjs) também.
*/
import { deflateSync } from "node:zlib";
import sharp from "sharp";

export const PERSONAS = [
  { chave: "INQUILINO", email: "ana.lima@lab.vivanomads.test", nome: "Ana Lima", role: "tenant" },
  { chave: "INQUILINO2", email: "ana.costa@lab.vivanomads.test", nome: "Ana Costa", role: "tenant" },
  { chave: "INQUILINO3", email: "ana.souza@lab.vivanomads.test", nome: "Ana Souza", role: "tenant" },
  { chave: "PROPRIETARIO_GRATUITO", email: "paulo.gratuito@lab.vivanomads.test", nome: "Paulo Gratuito", role: "owner", plano: null },
  { chave: "PROPRIETARIO", email: "paulo.essencial@lab.vivanomads.test", nome: "Paulo Essencial", role: "owner", plano: "essential" },
  { chave: "PROPRIETARIO_PRO", email: "paulo.profissional@lab.vivanomads.test", nome: "Paulo Profissional", role: "owner", plano: "pro" },
  { chave: "PROPRIETARIO_GESTOR", email: "paulo.gestor@lab.vivanomads.test", nome: "Paulo Gestor", role: "owner", plano: null, gestor: true },
  { chave: "ADMIN", email: "roberta@lab.vivanomads.test", nome: "Roberta Admin", role: "admin" },
  { chave: "INVASOR", email: "gustavo@lab.vivanomads.test", nome: "Gustavo Teste", role: "tenant" },
  // Fixtures da Pista 3 (DUET-RONDA-0730/0549): t2050 (dono PJ que emite nota, 1 anúncio ativo) e t2045 (parceiros
  // publicados, requisitos da Pista 3 no #3901: A só galeria (capa = 1ª foto da galeria), B com capa, C só foto de perfil).
  { chave: "PROPRIETARIO_PJ_NOTA", email: "dora.nota@lab.vivanomads.test", nome: "Dora Nota", role: "owner" },
  { chave: "PARCEIRO_CAPA", email: "lia.capa@lab.vivanomads.test", nome: "Lia Capa", role: "tenant" },
  { chave: "PARCEIRO_GALERIA", email: "gil.galeria@lab.vivanomads.test", nome: "Gil Galeria", role: "tenant" },
  { chave: "PARCEIRO_FOTO", email: "caio.foto@lab.vivanomads.test", nome: "Caio Foto", role: "tenant" },
];

// ── PNG simples (cor sólida com faixas), sem dependências ───────────────────
function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(tipo, dados) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(dados.length);
  const td = Buffer.concat([Buffer.from(tipo), dados]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
export function png(w, h, [r, g, b]) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    const faixa = Math.floor(y / (h / 6)) % 2 ? 0.85 : 1; // "piso/parede"
    for (let x = 0; x < w; x++) {
      const o = y * (w * 3 + 1) + 1 + x * 3;
      raw[o] = r * faixa;
      raw[o + 1] = g * faixa;
      raw[o + 2] = b * faixa;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
export const COMODOS = [
  ["sala", [196, 170, 140]], ["quarto", [150, 170, 200]], ["cozinha", [210, 200, 160]], ["banheiro", [170, 205, 210]],
  ["varanda", [160, 190, 150]], ["home-office", [190, 180, 200]], ["area-servico", [200, 190, 180]], ["fachada", [180, 180, 170]],
];

export async function urlsDasFotos(admin) {
  const urls = [];
  for (const [nome, cor] of COMODOS) {
    const caminho = `lab/${nome}.png`;
    const { error } = await admin.storage.from("property-photos").upload(caminho, png(640, 480, cor), { contentType: "image/png", upsert: true });
    if (error) throw error;
    urls.push(admin.storage.from("property-photos").getPublicUrl(caminho).data.publicUrl);
  }
  return urls;
}

/** Contrato real (sem demo) para as telas de contrato: 60 dias, 1 bloco ativo de 2 meses. */
/**
 * @param {{ inicioEmDias?: number }} [opcoes] o início do bloco em dias a partir de hoje (por omissão −10: a estadia já
 *   começou, como o laboratório sempre fez; a semente UAT usa +10 para um contrato que ainda se possa assinar).
 */
/** Com `assinado`, o contrato nasce com as duas assinaturas (a mesma hora), no próprio insert. */
export async function criarContrato(admin, propertyId, tenantId, { inicioEmDias = -10, assinado = false } = {}) {
  const aluguel = 3200;
  const pct = 0.08; // Essencial (config/planos)
  const hoje = new Date();
  const iso = (d) => d.toISOString().slice(0, 10);
  const inicio = new Date(hoje.getTime() + inicioEmDias * 86400000);
  const fim = new Date(inicio.getTime() + 59 * 86400000);
  const { data, error } = await admin
    .from("contratos")
    .insert({
      property_id: propertyId,
      tenant_id: tenantId,
      owner_plan: "essential",
      faixa: "temporada",
      prazo_total_dias: 60,
      aluguel_mensal: aluguel,
      tamanho_bloco_meses: 2,
      comissao_percent: pct,
      comissao_valor: aluguel * 2 * pct, // valor total (2 meses) × taxa
      qtd_ocupantes: 1,
      status: "ativo",
      garantia: "caucao",
      ...(assinado ? { assinado_proprietario_em: hoje.toISOString(), assinado_inquilino_em: hoje.toISOString() } : {}),
    })
    .select("id")
    .single();
  if (error) throw new Error(`contrato: ${error.message}`);
  const { error: e2 } = await admin.from("contrato_blocos").insert({
    contrato_id: data.id,
    numero_bloco: 1,
    inicio: iso(inicio),
    fim: iso(fim),
    meses: 2,
    valor: aluguel * 2,
    caucao: aluguel,
    status: "ativo",
  });
  if (e2) throw new Error(`bloco do contrato: ${e2.message}`);
  return data.id;
}

/**
 * Risco 3 da semente (ORDEM-DUET 1581, opção i): renova a janela do contrato de entrada futura — o bloco 1 passa a
 * hoje+inicioEmDias..+59 — SÓ se o contrato estiver ativo e por assinar dos dois lados. ORDEM-DUET 1595 (lote 63, trava 4):
 * a condição está na própria escrita — a função remarcar_bloco_por_assinar (0377) trava a linha do contrato; uma assinatura
 * entre a leitura e a escrita deixa as datas como estão. Devolve true se remarcou; uma falha do banco rebenta.
 */
export async function renovarContrato(admin, contratoId, { inicioEmDias }) {
  const iso = (d) => d.toISOString().slice(0, 10);
  const inicio = new Date(Date.now() + inicioEmDias * 86400000);
  const fim = new Date(inicio.getTime() + 59 * 86400000);
  const { data, error } = await admin.rpc("remarcar_bloco_por_assinar", { p_contrato: contratoId, p_inicio: iso(inicio), p_fim: iso(fim) });
  if (error) throw new Error(`renovar o bloco do contrato: ${error.message}`);
  return data === true;
}

// CPF de teste VÁLIDO (dígitos certos) e único por persona: o aceite, a assinatura
// e o fechamento exigem o documento (0090). O T31 apaga e devolve o de uma persona.
export function cpfLab(n) {
  const base = String(310000000 + n * 7919).slice(0, 9).split("").map(Number);
  const dv = (d) => {
    const r = (d.reduce((s, x, i) => s + x * (d.length + 1 - i), 0) * 10) % 11;
    return r === 10 ? 0 : r;
  };
  base.push(dv(base));
  base.push(dv(base));
  return base.join("");
}

export async function criarImovel(admin, ownerId, i, fotos, extra = {}) {
  const { data, error } = await admin
    .from("properties")
    .insert({
      owner_id: ownerId,
      title: `Imóvel mobiliado de teste ${i} — laboratório`,
      description: "Imóvel de teste do laboratório: mobiliado, com home office, internet e cozinha completa. Pronto para morar.",
      property_type: "Studio",
      address: "Centro",
      city: "Uberlândia",
      state: "MG",
      bedrooms: 1,
      bathrooms: 1,
      area_m2: 40,
      max_guests: 2,
      min_period_days: 30,
      max_period_days: 180,
      monthly_price: 3200,
      status: "active",
      ...extra,
    })
    .select("id")
    .single();
  if (error) throw new Error(`imóvel ${i}: ${error.message}`);
  const { error: e2 } = await admin.from("property_photos").insert(fotos.map((u, k) => ({ property_id: data.id, url: u, sort_order: k })));
  if (e2) throw new Error(`fotos ${i}: ${e2.message}`);
  await admin.from("properties").update({ photo_count: fotos.length }).eq("id", data.id);
  // E604: todo anúncio publicado tem comodidade (como em produção) — a t2051 abre o bloco "comodidades" de cada um.
  const { error: e3 } = await admin.from("property_amenities").insert({ property_id: data.id, category: "seguranca", label: "Extintor de incêndio", sort_order: 0 });
  if (e3) throw new Error(`comodidade ${i}: ${e3.message}`);
  await confirmarConforto(admin, ownerId, data.id);
  return data.id;
}

/**
 * t2045 (E306): parceiro publicado (não é de teste: o visitante vê na /parceiros/buscar), com 3 fotos na galeria
 * (salvo `galeria: false`), uma capa própria se `capa` e uma foto de perfil se `avatar`. O bucket "parceiros" só aceita WEBP (migração 0190), como a página do parceiro grava.
 */
/** CNPJ válido e fixo por n (E648: parceiro só aparece na busca com CNPJ); mesmos dígitos do cnpjAleatorio das fixtures. */
export function cnpjLab(n) {
  const base = String(10000000 + n).slice(-8).split("").map(Number).concat([0, 0, 0, 1]);
  const dv = (b) => {
    const pesos = b.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const r = b.reduce((s, d, i) => s + d * pesos[i], 0) % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const d1 = dv(base);
  return [...base, d1, dv([...base, d1])].join("");
}

export async function criarParceiro(admin, userId, { nome, slug, categoria, capa, galeria = true, avatar = false, n }) {
  const webp = async (cor) => sharp(png(640, 360, cor)).webp({ quality: 85 }).toBuffer();
  const subir = async (path, cor) => {
    const { error } = await admin.storage.from("parceiros").upload(path, await webp(cor), { contentType: "image/webp", upsert: true });
    if (error) throw new Error(`foto do parceiro ${slug}: ${error.message}`);
  };
  const bannerPath = capa ? `${userId}/capa.webp` : null;
  if (bannerPath) await subir(bannerPath, [90, 120, 160]);
  const avatarPath = avatar ? `${userId}/foto.webp` : null;
  if (avatarPath) await subir(avatarPath, [210, 170, 120]);
  const { data, error } = await admin
    .from("parceiros")
    .insert({
      user_id: userId, tipo_pessoa: "pj", documento: cnpjLab(n), nome_publico: nome, slug, categorias: [categoria],
      descricao_curta: `Parceiro do laboratório (${categoria}).`, cidades: ["Uberlândia"], status: "publicado",
      publicado_em: new Date().toISOString(), banner_path: bannerPath, avatar_path: avatarPath,
    })
    .select("id")
    .single();
  if (error) throw new Error(`parceiro ${slug}: ${error.message}`);
  if (!galeria) return data.id;
  const cores = [[200, 150, 120], [120, 180, 140], [160, 140, 200]];
  const linhas = cores.map((_, k) => ({ parceiro_id: data.id, path: `${userId}/galeria-${k}.webp`, legenda: `Trabalho ${k + 1}`, ordem: k }));
  for (const [k, l] of linhas.entries()) await subir(l.path, cores[k]);
  const { error: eG } = await admin.from("parceiro_galeria").insert(linhas);
  if (eG) throw new Error(`galeria ${slug}: ${eG.message}`);
  return data.id;
}

// Prompt 59: os 10 itens do padrão mínimo (src/config/conforto-minimo.ts; a lista é conferida em src/lib/conforto/regras.test.ts).
export const CHAVES_CONFORTO = ["cama_colchao", "roupa_cama_banho", "agua_quente", "cozinha_basica", "ventilacao_quartos", "iluminacao", "fechadura_entrada", "entrega_limpa", "internet_informada", "mobilia_das_fotos", "lavanderia_acesso", "apoio_cama"];
export async function confirmarConforto(admin, ownerId, propertyId) {
  const agora = new Date().toISOString();
  const { error } = await admin
    .from("conforto_declaracoes")
    .upsert(CHAVES_CONFORTO.map((chave) => ({ property_id: propertyId, chave, confirmado: true, confirmado_por: ownerId, confirmado_em: agora, versao_lista: 2 })), { onConflict: "property_id,chave" });
  if (error) throw new Error(`padrão mínimo ${propertyId}: ${error.message}`);
}
