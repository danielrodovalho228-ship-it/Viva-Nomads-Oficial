"use server";

import { createClient } from "@/lib/supabase/server";
import { validarAvaliacao } from "@/lib/avaliacoes";
import { validarAvaliacaoCompleta, type ParAvaliacao } from "@/lib/avaliacoes-criterios";
import { erroBancoPT } from "@/lib/erros-banco";

type ActionResult = { ok: boolean; demo?: boolean; error?: string; moderacao?: boolean };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface AvaliacaoInput {
  contratoId: string;
  alvoId: string;
  papelAutor: "proprietario" | "inquilino";
  rating: number;
  comentario?: string;
  /** E679: nota de 1 a 5 em cada critério FIXO do par (chaves em src/lib/avaliacoes-criterios.ts). */
  criterios: Record<string, number>;
  etiquetas?: string[];
  recomendaria: boolean | null;
  /** Nota privada para a outra parte e nota privada para a Viva (até 500 caracteres; nunca públicas). */
  notaPrivadaParte?: string;
  notaPrivadaViva?: string;
}

/**
 * Registra a avaliação da OUTRA parte de um contrato ENCERRADO (0089). Grava
 * com o cliente da SESSÃO: a RLS e o gatilho do banco conferem que quem está
 * logado é parte do contrato, que o avaliado é a outra parte e que está dentro
 * de 14 dias do fim. Uma por contrato. Publicação às cegas: aparece quando as
 * duas partes enviam ou quando vence o prazo. Telefone/e-mail/rede ou ofensa
 * no comentário → vai para a moderação. Best-effort: no-op em demo/ids não-UUID.
 */
export async function avaliar(input: AvaliacaoInput): Promise<ActionResult> {
  const err = validarAvaliacao(input.rating, input.comentario);
  if (err) return { ok: false, error: err };
  const par: ParAvaliacao = input.papelAutor === "inquilino" ? "morador_avalia_dono" : "dono_avalia_morador";
  const v = validarAvaliacaoCompleta(par, {
    notaGeral: input.rating,
    criterios: input.criterios,
    etiquetas: input.etiquetas ?? [],
    recomendaria: input.recomendaria,
    comentarioPublico: input.comentario,
  });
  if (!v.ok) return { ok: false, error: v.erro };
  for (const t of [input.notaPrivadaParte, input.notaPrivadaViva]) {
    if ((t ?? "").trim().length > 500) return { ok: false, error: "A nota privada pode ter até 500 caracteres." };
  }

  const supabase = await createClient();
  if (!supabase) return { ok: true, demo: true };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Entre para avaliar." };
  if (!UUID_RE.test(input.contratoId) || !UUID_RE.test(input.alvoId))
    return { ok: true, demo: true };

  // O autor é SEMPRE quem está logado (o banco ignora qualquer outro).
  const { data, error } = await supabase
    .from("avaliacoes")
    .insert({
      contrato_id: input.contratoId,
      alvo_id: input.alvoId,
      papel_autor: input.papelAutor,
      nota_geral: Math.round(input.rating),
      comentario_publico: v.comentarioPublico,
      notas_categorias: v.criterios,
      etiquetas: v.etiquetas,
      recomendaria: v.recomendaria,
      nota_privada_parte: input.notaPrivadaParte?.trim() || null,
      nota_privada_viva: input.notaPrivadaViva?.trim() || null,
      status: "enviada",
    })
    .select("status")
    .single();
  if (error) {
    if (error.code === "23505") return { ok: false, error: "Você já avaliou esta pessoa." };
    // 42501 com RLS: não é parte, contrato não encerrado ou fora dos 14 dias.
    if (error.code === "42501") return { ok: false, error: "Só quem foi parte do contrato avalia, até 14 dias depois do fim." };
    // 23514: regra do banco (contrato não encerrado, prazo…) — já em pt-BR.
    return { ok: false, error: erroBancoPT(error, "Não foi possível registrar a avaliação.") };
  }
  return { ok: true, moderacao: data?.status === "em_moderacao" };
}

export interface Reputacao {
  media: number;
  n: number;
}

/**
 * Reputação (média + quantidade) de uma pessoa. {0,0} em demo/sem backend.
 * E1487-A (o trio): com `papel`, só as avaliações recebidas NESSE papel — como morador, as que os proprietários escreveram
 * (papel_autor "proprietario"); como proprietário, as dos moradores (papel_autor "inquilino"). A mesma conta da média.
 */
export async function getReputacao(userId: string, papel?: "morador" | "proprietario"): Promise<Reputacao> {
  const supabase = await createClient();
  if (!supabase || !UUID_RE.test(userId)) return { media: 0, n: 0 };
  // Só o que já foi PUBLICADO (às cegas) conta na reputação.
  let consulta = supabase.from("avaliacoes").select("nota_geral").eq("alvo_id", userId).eq("status", "publicada");
  if (papel) consulta = consulta.eq("papel_autor", papel === "morador" ? "proprietario" : "inquilino");
  const { data, error } = await consulta;
  // Estados vazios: a falha não vira "nota 0 com 0 avaliações" — quem chama decide (o cartão fica sem o selo).
  if (error) throw new Error("Não foi possível ler as avaliações agora.");
  const notas = (data ?? []).map((r) => Number(r.nota_geral));
  if (notas.length === 0) return { media: 0, n: 0 };
  const soma = notas.reduce((s, n) => s + n, 0);
  return { media: Math.round((soma / notas.length) * 10) / 10, n: notas.length };
}
