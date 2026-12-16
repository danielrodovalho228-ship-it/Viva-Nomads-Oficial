"use server";

import { getTelefoneEstado } from "@/lib/data/telefone-actions";
import { cadastroCompleto, faltaNoCadastro, itensCadastro, type ItemCadastro } from "@/lib/perfil/cadastro-completo";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { emitirRecibosAEsperaDosDadosFiscais, recibosAEsperaDosDadosFiscais } from "@/lib/fiscal/emitir";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { codigoConfere } from "@/lib/seguranca/confirmacao-dinheiro-servidor";
import { exigirCodigoDinheiro, MSG_CODIGO_DINHEIRO } from "@/lib/seguranca/confirmacao-dinheiro";
import { MSG_DINHEIRO_PARADO } from "@/lib/seguranca/aparelho-novo";
import { dinheiroTravado } from "@/lib/seguranca/trava-dinheiro-servidor";
import { lerDocumento, lerNotaLocacao } from "@/lib/data/documento-servidor";
import { emiteNotaLocacaoParaGravar, faltaRespostaNotaLocacao } from "@/lib/fiscal/nota-locacao";
import { DOCUMENTO_VAZIO_PF, documentoCompleto, mascararCnpj, mascararCpf, msgDocumentoDuplicado, validarDocumento, type DocumentoInput, type TipoPessoa } from "@/lib/documento-pessoa";
import { contemContato } from "@/lib/pedidos/pedidos";
import { camposDosMeusDados } from "@/lib/conta-validacao";
import { motivosGuardados, validarMotivosEstadia } from "@/lib/anuncio/perto-motivo";
import { validarPorQueNaCidade, type PorQueNaCidade } from "@/lib/perfil/por-que-na-cidade";
import { validarEspacoTrabalho, type EspacoTrabalho } from "@/lib/perfil/espaco-trabalho";
import { itemTelefoneNoMedidor, pedeProfissao, validarBio, validarCidade, validarIdiomas } from "@/lib/perfil/perfil-publico";
import {
  isCategoriaKey,
  CATEGORIA_NAO_INFORMAR,
  CATEGORIA_OUTRO_PREFIX,
  CATEGORIA_OUTRO_MAXLEN,
} from "@/config/categorias-profissionais";

type Result = { ok: boolean; error?: string };

/**
 * Normaliza o valor para o formato ARMAZENADO, com sanitização SERVIDOR do campo
 * livre "Outro" (máx. 40, MESMA regra do bloqueio de contato — sem telefone/
 * e-mail/apps). Devolve null se inválido.
 */
function normalizarCategoria(raw: string): string | null {
  const v = (raw ?? "").trim();
  if (!v) return null;
  if (v === CATEGORIA_NAO_INFORMAR) return v;
  if (isCategoriaKey(v)) return v;
  if (v.startsWith(CATEGORIA_OUTRO_PREFIX)) {
    const livre = v.slice(CATEGORIA_OUTRO_PREFIX.length).trim().slice(0, CATEGORIA_OUTRO_MAXLEN);
    if (!livre) return CATEGORIA_OUTRO_PREFIX; // "Outro" sem texto
    if (contemContato(livre)) return null; // bloqueia telefone/e-mail/apps
    return CATEGORIA_OUTRO_PREFIX + livre;
  }
  return null;
}

/** Lê a MINHA categoria profissional (valor armazenado). null se ausente/demo. */
export async function getMinhaCategoria(): Promise<string | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  // Achado 69: a falha de leitura LANÇA — antes o formulário abria vazio e "Salvar" apagava o que estava gravado.
  const { data, error } = await supabase
    .from("profiles")
    .select("professional_category")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw new Error("Não foi possível ler sua categoria profissional agora.");
  return (data?.professional_category as string | null) ?? null;
}

/** Grava a MINHA categoria profissional (RLS: só o próprio perfil). */
export async function setMinhaCategoria(raw: string): Promise<Result> {
  const value = normalizarCategoria(raw);
  if (value === null) {
    return { ok: false, error: "Categoria inválida ou com contato no campo livre." };
  }
  const supabase = await createClient();
  if (!supabase) return { ok: true }; // demo/preview: sem servidor
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sessão expirada." };
  const { error } = await supabase
    .from("profiles")
    .update({ professional_category: value })
    .eq("id", user.id);
  if (error) return { ok: false, error: "Não foi possível salvar agora." };
  revalidatePath("/dashboard/conta");
  return { ok: true };
}

/** Lê o MEU cartão "Por que estou na cidade" (período, empresa, frase). */
export async function getMeuPorQueNaCidade(): Promise<PorQueNaCidade | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  // Achado 68: a falha de leitura LANÇA — antes o formulário abria vazio e "Salvar" apagava o que estava gravado.
  const { data, error } = await supabase
    .from("profiles")
    .select("cidade_periodo_inicio, cidade_periodo_fim, cidade_empresa, cidade_frase")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw new Error("Não foi possível ler seu cartão da cidade agora.");
  return {
    inicio: (data?.cidade_periodo_inicio as string | null) ?? null,
    fim: (data?.cidade_periodo_fim as string | null) ?? null,
    empresa: (data?.cidade_empresa as string | null) ?? null,
    frase: (data?.cidade_frase as string | null) ?? null,
  };
}

/** Grava o MEU cartão "Por que estou na cidade" (validado aqui; RLS: só o próprio perfil). */
export async function setMeuPorQueNaCidade(entrada: {
  inicio?: string;
  fim?: string;
  empresa?: string;
  frase?: string;
}): Promise<Result> {
  const v = validarPorQueNaCidade(entrada ?? {});
  if (!v.ok) return { ok: false, error: v.erro };
  const supabase = await createClient();
  if (!supabase) return { ok: true }; // demo/preview: sem servidor
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sessão expirada." };
  const { error } = await supabase
    .from("profiles")
    .update({
      cidade_periodo_inicio: v.valor.inicio,
      cidade_periodo_fim: v.valor.fim,
      cidade_empresa: v.valor.empresa,
      cidade_frase: v.valor.frase,
    })
    .eq("id", user.id);
  if (error) return { ok: false, error: "Não foi possível salvar agora." };
  revalidatePath("/dashboard/conta");
  return { ok: true };
}

/** Lê as MINHAS respostas sobre espaço de trabalho (ordem 286312f8). */
export async function getMeuEspacoTrabalho(): Promise<EspacoTrabalho | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  // Achado 67: a falha de leitura LANÇA — antes o formulário abria vazio e "Salvar" apagava o que estava gravado.
  const { data, error } = await supabase
    .from("profiles")
    .select("espaco_trabalho_oferta, espaco_trabalho_procura")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw new Error("Não foi possível ler seu espaço de trabalho agora.");
  const v = validarEspacoTrabalho({ oferta: data?.espaco_trabalho_oferta, procura: data?.espaco_trabalho_procura });
  return v.ok ? v.valor : { oferta: null, procura: null };
}

/** Grava as MINHAS respostas sobre espaço de trabalho (validado aqui; RLS: só o próprio perfil). */
export async function setMeuEspacoTrabalho(entrada: { oferta?: string; procura?: string }): Promise<Result> {
  const v = validarEspacoTrabalho(entrada ?? {});
  if (!v.ok) return { ok: false, error: v.erro };
  const supabase = await createClient();
  if (!supabase) return { ok: true }; // demo/preview: sem servidor
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sessão expirada." };
  const { error } = await supabase
    .from("profiles")
    .update({ espaco_trabalho_oferta: v.valor.oferta, espaco_trabalho_procura: v.valor.procura })
    .eq("id", user.id);
  if (error) return { ok: false, error: "Não foi possível salvar agora." };
  revalidatePath("/dashboard/conta");
  return { ok: true };
}

export interface MeusDados {
  fullName: string;
  email: string;
  phone: string;
  linkedin: string;
  /** Chave de MOTIVOS (pedidos.ts) ou "" — pré-preenche pedidos novos. */
  motivoEstadia: string;
  /** A4 (mockup perfil-04): a pílula "E-mail confirmado" ao lado do e-mail. */
  emailConfirmado: boolean;
}

/** Lê os MEUS dados pessoais (nome, e-mail, telefone, LinkedIn). */
/**
 * E789: a tela Conta/Perfil precisa das duas leituras (perfil público + dados pessoais). Pedidas do navegador como duas
 * Server Actions, elas viajam UMA DEPOIS DA OUTRA (o Next enfileira as ações do cliente) — dois idas-e-voltas, e a tela
 * ficava ~5 s em cartões brancos num celular lento. Aqui as duas rodam em paralelo no servidor e voltam numa resposta só.
 * Falha de qualquer uma LANÇA (achados 66 e 70: nunca abrir o formulário vazio).
 */
export async function getPerfilInicial(): Promise<{ perfil: MeuPerfilPublico | null; dados: MeusDados | null }> {
  const [perfil, dados] = await Promise.all([getMeuPerfilPublico(), getMeusDados()]);
  return { perfil, dados };
}

export async function getMeusDados(): Promise<MeusDados | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  // Achado 66: a falha de leitura LANÇA — antes o formulário abria vazio e "Salvar" apagava o que estava gravado.
  const { data, error } = await supabase
    .from("profiles")
    .select("full_name, phone, linkedin_url, motivo_estadia")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw new Error("Não foi possível ler seus dados agora.");
  return {
    fullName: (data?.full_name as string) ?? "",
    email: user.email ?? "",
    phone: (data?.phone as string) ?? "",
    linkedin: (data?.linkedin_url as string) ?? "",
    motivoEstadia: (data?.motivo_estadia as string) ?? "",
    emailConfirmado: !!user.email_confirmed_at,
  };
}

/**
 * Grava nome, telefone e (opcional) LinkedIn do PRÓPRIO perfil. Antes o botão
 * "Salvar alterações" da Conta não chamava nada — nenhum usuário conseguia
 * salvar. Validação no servidor (fonte da verdade); o banco ainda barra
 * contato no nome (0057). `linkedin` só é gravado quando vier (perfil do modo
 * inquilino).
 * E1162: o telefone também só é gravado quando vier — cada tela grava só o que
 * mostra (o Perfil não mostra o telefone e não o envia). A regra do que se
 * grava é `camposDosMeusDados`.
 */
export async function salvarMeusDados(input: {
  fullName: string;
  phone?: string;
  linkedin?: string;
  motivoEstadia?: string;
}): Promise<Result & { dados?: { fullName: string; phone?: string | null; linkedin: string | null; motivoEstadia: string | null } }> {
  const campos = camposDosMeusDados(input);
  if (!campos.ok) return { ok: false, error: campos.erro };
  const update = campos.valor;
  const dados = {
    fullName: update.full_name,
    ...(update.phone !== undefined ? { phone: update.phone } : {}),
    linkedin: update.linkedin_url ?? null,
    motivoEstadia: update.motivo_estadia ?? null,
  };

  const supabase = await createClient();
  if (!supabase) return { ok: true, dados };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sessão expirada. Entre de novo." };

  const { error } = await supabase.from("profiles").update(update).eq("id", user.id);
  if (error) {
    console.error("[salvarMeusDados]", error.code, error.message);
    return {
      ok: false,
      error: error.code === "42501" || /contato/i.test(error.message)
        ? "O nome não pode ter e-mail, telefone ou link."
        : "Não foi possível salvar agora. Tente de novo.",
    };
  }
  // E1460 fatia 2: o nome também é dado do recibo; com ele gravado, os recibos à espera tentam de novo.
  after(() => emitirRecibosAEsperaDosDadosFiscais(user.id));
  revalidatePath("/dashboard/conta");
  return { ok: true, dados };
}

/**
 * E1454 fatia 3: os motivos da estadia que ordenam o "O que tem por perto" (até 3, por ordem de importância). Sem sessão,
 * `logado: false` (a página guarda a escolha no aparelho). Falha de leitura (ex.: antes da 0412): sem motivo, sem lançar.
 */
export async function lerMeusMotivos(): Promise<{ logado: boolean; motivos: string[] | null; saudeConsentida: boolean }> {
  const supabase = await createClient();
  if (!supabase) return { logado: false, motivos: null, saudeConsentida: false };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { logado: false, motivos: null, saudeConsentida: false };
  const { data, error } = await supabase
    .from("profiles")
    .select("motivos_estadia, motivo_saude_consentido_em, motivo_estadia")
    .eq("id", user.id)
    .maybeSingle();
  if (error) {
    console.error("[lerMeusMotivos]", error.code, error.message);
    return { logado: true, motivos: null, saudeConsentida: false };
  }
  return { logado: true, motivos: motivosGuardados(data ?? null), saudeConsentida: !!data?.motivo_saude_consentido_em };
}

/**
 * E1454 fatia 3: grava os motivos (a troca no bloco do perto vale no perfil e nos outros anúncios). Regra única
 * (validarMotivosEstadia): até 3, chaves reais, sem repetir; saúde só com o consentimento expresso, que fica com a data;
 * sem saúde na lista, o consentimento sai. O motivo principal também vai para motivo_estadia (pré-preenche o pedido).
 */
export async function salvarMotivosEstadia(input: { motivos: unknown; consentimentoSaude: unknown }): Promise<Result & { motivos?: string[] }> {
  const r = validarMotivosEstadia(input);
  if (!r.ok) return { ok: false, error: r.erro };
  const v = r.valor;
  const supabase = await createClient();
  if (!supabase) return { ok: true, motivos: v.motivos_estadia };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sessão expirada. Entre de novo." };
  const { error } = await supabase
    .from("profiles")
    .update({
      motivos_estadia: v.motivos_estadia,
      motivo_estadia: v.motivo_estadia,
      motivo_saude_consentido_em: v.saude ? new Date().toISOString() : null,
    })
    .eq("id", user.id);
  if (error) {
    console.error("[salvarMotivosEstadia]", error.code, error.message);
    return { ok: false, error: "Não foi possível salvar agora. Tente de novo." };
  }
  return { ok: true, motivos: v.motivos_estadia };
}

export interface MeuDocumento {
  tipo: TipoPessoa;
  completo: boolean;
  /** Sempre MASCARADO: o número inteiro não sai do servidor. */
  cpf: string | null;
  cnpj: string | null;
  razaoSocial: string | null;
  cpfRepresentante: string | null;
  /** E574: PJ — declarou emitir nota fiscal da locação (null = não respondeu; PF = null). */
  emiteNotaLocacao: boolean | null;
  /** E574: PJ com o documento completo e sem a resposta — pendência na Conta, sem bloquear nada. */
  faltaNotaLocacao: boolean;
  /** E1460 fatia 2: recibos de pagamento parados à espera do nome e do documento (pendência na Conta). */
  recibosAEsperaDosDados: number;
}

/** O MEU documento (CPF ou CNPJ), mascarado. null sem sessão/demo. */
export async function getMeuDocumento(): Promise<MeuDocumento | null> {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const [p, nota, aEspera] = await Promise.all([lerDocumento(admin, user.id), lerNotaLocacao(admin, user.id), recibosAEsperaDosDadosFiscais(admin, user.id).catch(() => null)]);
  // E1460 fatia 2: leitura que falha não mostra a pendência (a fila do admin continua a ter a linha).
  const recibosAEsperaDosDados = aEspera ?? 0;
  if (!p) return { ...DOCUMENTO_VAZIO_PF, recibosAEsperaDosDados };
  const completo = documentoCompleto(p);
  return {
    tipo: p.person_type === "pj" ? "pj" : "pf",
    completo,
    cpf: mascararCpf(p.cpf),
    cnpj: mascararCnpj(p.cnpj),
    razaoSocial: (p.company_name as string | null) ?? null,
    cpfRepresentante: mascararCpf(p.cpf_representante),
    emiteNotaLocacao: p.person_type === "pj" ? nota : null,
    faltaNotaLocacao: completo && faltaRespostaNotaLocacao({ tipoPessoa: p.person_type, emiteNota: nota }),
    recibosAEsperaDosDados,
  };
}

/**
 * Grava o MEU documento (Cadastro confiável, 0090). Validação dos dígitos aqui
 * e no banco. Uma vez completo, só a equipe troca (evita trocar de CPF depois
 * de um contrato). O tipo (PF/PJ) é o escolhido no cadastro. Grava pelo
 * servidor: o usuário não edita esses campos direto (0090).
 */
export async function salvarMeuDocumento(input: Omit<DocumentoInput, "tipo"> & { emiteNotaLocacao?: boolean | null }, codigo: string): Promise<Result & { documento?: MeuDocumento }> {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return { ok: false, error: "Indisponível no momento." };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sessão expirada. Entre de novo." };
  const atual = await lerDocumento(admin, user.id);
  if (!atual) return { ok: false, error: "Perfil não encontrado." };
  if (documentoCompleto(atual)) return { ok: false, error: "Seu documento já está cadastrado. Para trocar, fale com o suporte." };
  const tipo: TipoPessoa = atual.person_type === "pj" ? "pj" : "pf";
  const v = validarDocumento({ ...input, tipo });
  if (!v.ok) return { ok: false, error: v.erro };
  // E574: o PJ só conclui o documento respondendo se emite nota fiscal da locação (o PF grava sempre null).
  const nota = emiteNotaLocacaoParaGravar(tipo, input.emiteNotaLocacao);
  if (!nota.ok) return { ok: false, error: nota.erro };
  // Segurança F2b: dado fiscal só se grava depois do código da confirmação extra (enviado ao e-mail da sessão).
  if (await dinheiroTravado(user.id)) return { ok: false, error: MSG_DINHEIRO_PARADO };
  if (!(await exigirCodigoDinheiro({ id: user.id, email: user.email ?? null }, codigo, codigoConfere))) return { ok: false, error: MSG_CODIGO_DINHEIRO };
  const update =
    tipo === "pf"
      ? { cpf: v.doc.cpf }
      : { cnpj: v.doc.cnpj, company_name: v.doc.razaoSocial, cpf_representante: v.doc.cpfRepresentante, emite_nota_locacao: nota.valor };
  const { error } = await admin.from("profiles").update(update).eq("id", user.id);
  if (error) {
    if (error.code === "23505") return { ok: false, error: msgDocumentoDuplicado(tipo) };
    if (error.code === "23514") return { ok: false, error: tipo === "pf" ? "CPF inválido." : "CNPJ ou CPF do representante inválido." };
    console.error("[salvarMeuDocumento]", error.code, error.message);
    return { ok: false, error: "Não foi possível salvar agora. Tente de novo." };
  }
  // E1460 fatia 2: com o documento gravado, os recibos à espera dos dados saem (depois da resposta; nunca a atrasa).
  after(() => emitirRecibosAEsperaDosDadosFiscais(user.id));
  revalidatePath("/dashboard/conta");
  return { ok: true, documento: (await getMeuDocumento()) ?? undefined };
}

/**
 * E574: o proprietário PJ responde (ou muda) se emite nota fiscal da locação. Quem já tinha o documento completo vê a
 * pergunta como pendência na Conta, sem bloquear nada. PF não tem a pergunta (nota de locação de PF não existe:
 * a plataforma gera o Recibo de Locação).
 */
export async function salvarMinhaNotaLocacao(resposta: boolean, codigo: string): Promise<Result & { documento?: MeuDocumento }> {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return { ok: false, error: "Indisponível no momento." };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sessão expirada. Entre de novo." };
  const atual = await lerDocumento(admin, user.id);
  if (!atual) return { ok: false, error: "Perfil não encontrado." };
  if (atual.person_type !== "pj") return { ok: false, error: "A pergunta da nota fiscal é só para empresa ou MEI." };
  const nota = emiteNotaLocacaoParaGravar("pj", resposta);
  if (!nota.ok) return { ok: false, error: nota.erro };
  // Segurança F2b: mudar a resposta da nota fiscal pede o código da confirmação extra.
  if (await dinheiroTravado(user.id)) return { ok: false, error: MSG_DINHEIRO_PARADO };
  if (!(await exigirCodigoDinheiro({ id: user.id, email: user.email ?? null }, codigo, codigoConfere))) return { ok: false, error: MSG_CODIGO_DINHEIRO };
  const { error } = await admin.from("profiles").update({ emite_nota_locacao: nota.valor }).eq("id", user.id);
  if (error) {
    console.error("[salvarMinhaNotaLocacao]", error.code, error.message);
    return { ok: false, error: "Não foi possível salvar agora. Tente de novo." };
  }
  revalidatePath("/dashboard/conta");
  return { ok: true, documento: (await getMeuDocumento()) ?? undefined };
}

/* ─────────── Perfil público (prompt 6): bio, idiomas e cidade + barra "Complete seu perfil" ─────────── */

export interface MeuPerfilPublico {
  bio: string;
  idiomas: string[];
  cidade: string;
  temFoto: boolean;
  profissao: string | null;
  motivo: string | null;
  /** Já anunciou ao menos um imóvel (a barra não pede profissão/motivo de quem só anuncia). */
  anuncia: boolean;
  /** Celular verificado (prompt 7). undefined = verificação por SMS indisponível: o item não entra na barra. */
  telefone?: boolean;
  /** "Cadastro completo" (Prompt 29): a mesma função que o admin vê na lista de usuários. */
  cadastro: { completo: boolean; falta: string; itens: ItemCadastro[] };
  /** CONTA-A: o nome da conta (topo e espelho) e o e-mail confirmado (pílula do espelho). */
  nome: string;
  emailConfirmado: boolean;
}

export async function getMeuPerfilPublico(): Promise<MeuPerfilPublico | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const adminDoc = createAdminClient();
  const [{ data, error }, { count, error: erroImoveis }, fone, doc] = await Promise.all([
    supabase.from("profiles").select("bio, idiomas, cidade, avatar_url, professional_category, motivo_estadia, full_name, role").eq("id", user.id).maybeSingle(),
    supabase.from("properties").select("id", { count: "exact", head: true }).eq("owner_id", user.id),
    getTelefoneEstado().catch(() => null),
    // Documento: lido pelo servidor (cliente de serviço); só o "tem/não tem" sai daqui.
    adminDoc ? lerDocumento(adminDoc, user.id).catch(() => null) : Promise.resolve(null),
  ]);
  // Achado 70: a falha de leitura não vira bio, cidade e idiomas vazios (que, salvos, apagariam o perfil).
  if (error || erroImoveis) throw new Error("Não foi possível ler o perfil público.");
  return {
    bio: (data?.bio as string | null) ?? "",
    idiomas: (data?.idiomas as string[] | null) ?? [],
    cidade: (data?.cidade as string | null) ?? "",
    temFoto: !!data?.avatar_url,
    profissao: (data?.professional_category as string | null) ?? null,
    motivo: (data?.motivo_estadia as string | null) ?? null,
    // E403: a lista do medidor só muda por ação da pessoa — profissão pelo cadastro, celular verificado sempre conta.
    anuncia: !pedeProfissao(data?.role as string | null),
    telefone: itemTelefoneNoMedidor(fone),
    nome: ((data?.full_name as string | null) ?? "").trim(),
    emailConfirmado: !!user.email_confirmed_at,
    cadastro: (() => {
      const d = {
        nome: (data?.full_name as string | null) ?? null,
        emailConfirmado: !!user.email_confirmed_at,
        cpf: doc?.cpf ?? null,
        cnpj: doc?.cnpj ?? null,
        foto: !!data?.avatar_url,
      };
      return { completo: cadastroCompleto(d), falta: faltaNoCadastro(d), itens: itensCadastro(d) };
    })(),
  };
}

/** Grava bio, idiomas e cidade do PRÓPRIO perfil. Bio e cidade sem contato (contact-guard). */
export async function salvarMeuPerfilPublico(input: { bio: string; idiomas: string[]; cidade: string }): Promise<Result> {
  const bio = validarBio(input.bio);
  if (!bio.ok) return { ok: false, error: bio.erro };
  const cidade = validarCidade(input.cidade);
  if (!cidade.ok) return { ok: false, error: cidade.erro };
  const idiomas = validarIdiomas(Array.isArray(input.idiomas) ? input.idiomas : []);
  const supabase = await createClient();
  if (!supabase) return { ok: true };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sessão expirada. Entre de novo." };
  const { error } = await supabase.from("profiles").update({ bio: bio.valor, idiomas, cidade: cidade.valor }).eq("id", user.id);
  if (error) {
    console.error("[salvarMeuPerfilPublico]", error.code, error.message);
    return { ok: false, error: "Não foi possível salvar agora. Tente de novo." };
  }
  revalidatePath("/dashboard/conta");
  return { ok: true };
}
