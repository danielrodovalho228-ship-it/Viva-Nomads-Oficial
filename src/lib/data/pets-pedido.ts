"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { BUCKET_FOTOS_PET, caminhoFotoPetValido } from "@/lib/anuncio/ficha-pet-fotos";
import { ROTULO_ESPECIE, type EspeciePet, type PortePet } from "@/lib/anuncio/pets-regras";
import { PORTE_CURTO, PRAZO_LINK_FICHA_PET_S } from "@/lib/anuncio/ficha-pet-dono";
import { estadoVacinacao, linhaDoPet, type EstadoVacinacao } from "@/lib/anuncio/ficha-pet-vacina";
import { petsDoPedidoNaOrdem } from "@/lib/pedidos/pets-do-pedido";
import { hojeEmBrasilia } from "@/lib/datas-brasilia";

/*
  Minha conta F4c (E1464) — a ficha dos pets escolhidos no pedido, para o DONO, antes de decidir. O RLS de
  pets_inquilino é só da própria pessoa: a leitura é pelo servidor (admin), depois de conferir que o pedido está no
  mural do dono logado (a mesma regra de visibilidade do mural, pedidos_mural). Só os pets do próprio inquilino daquele
  pedido; fotos e carteira em links assinados de 10 minutos; nunca o id nem o contato do inquilino.
*/

export interface FichaPetDoPedido {
  nome: string;
  especie: string;
  porte: string;
  linha: string;
  raca: string;
  observacoes: string;
  fotos: string[];
  carteira: string | null;
  vacinacao: EstadoVacinacao;
}

type LinhaPet = {
  id: string;
  nome: string;
  especie: EspeciePet;
  porte: PortePet;
  raca: string | null;
  observacoes: string | null;
  fotos: string[] | null;
  carteira_vacina: string | null;
  peso_kg: number | string | null;
  vacinas_em_dia: boolean | null;
  carteira_valida_ate: string | null;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function fichaPetsDoPedido(pedidoId: string): Promise<{ pets: FichaPetDoPedido[] }> {
  const vazio = { pets: [] as FichaPetDoPedido[] };
  if (typeof pedidoId !== "string" || !UUID_RE.test(pedidoId)) return vazio;
  const sessao = await createClient();
  const admin = createAdminClient();
  if (!sessao || !admin) return vazio;
  const {
    data: { user },
  } = await sessao.auth.getUser();
  if (!user) return vazio;
  // Só pedido que o dono logado vê no mural (a regra de visibilidade é a do banco, pela sessão).
  const { data: mural, error: erroMural } = await sessao.rpc("pedidos_mural");
  if (erroMural || !((mural ?? []) as { id: string }[]).some((p) => String(p.id) === pedidoId)) return vazio;
  const { data: ped } = await admin.from("pedidos_moradia").select("inquilino_id, pets, pets_ids").eq("id", pedidoId).maybeSingle();
  if (!ped || ped.pets !== true) return vazio;
  const petsIds = ((ped.pets_ids as string[] | null) ?? []).filter((id) => UUID_RE.test(id));
  if (petsIds.length === 0) return vazio;
  const { data } = await admin
    .from("pets_inquilino")
    .select("id, nome, especie, porte, raca, observacoes, fotos, carteira_vacina, peso_kg, vacinas_em_dia, carteira_valida_ate")
    .eq("user_id", ped.inquilino_id)
    .in("id", petsIds);
  const linhas = petsDoPedidoNaOrdem(petsIds, (data ?? []) as LinhaPet[]);
  if (linhas.length === 0) return vazio;
  // Só caminhos da pasta do PRÓPRIO inquilino deste pedido.
  const caminhos = linhas.flatMap((l) => [...(l.fotos ?? []), ...(l.carteira_vacina ? [l.carteira_vacina] : [])]).filter((c) => caminhoFotoPetValido(c, ped.inquilino_id));
  const urls = new Map<string, string>();
  if (caminhos.length) {
    const { data: assinadas } = await admin.storage.from(BUCKET_FOTOS_PET).createSignedUrls(caminhos, PRAZO_LINK_FICHA_PET_S);
    for (const a of assinadas ?? []) if (a.path && a.signedUrl) urls.set(a.path, a.signedUrl);
  }
  const hoje = hojeEmBrasilia();
  return {
    pets: linhas.map((l) => {
      const carteira = l.carteira_vacina ? (urls.get(l.carteira_vacina) ?? null) : null;
      return {
        nome: l.nome,
        especie: ROTULO_ESPECIE[l.especie],
        porte: PORTE_CURTO[l.porte],
        linha: linhaDoPet({ especie: l.especie, porte: l.porte, pesoKg: l.peso_kg == null ? null : Number(l.peso_kg) }),
        raca: (l.raca ?? "").trim(),
        observacoes: (l.observacoes ?? "").trim(),
        fotos: (l.fotos ?? []).map((c) => urls.get(c)).filter((u): u is string => !!u),
        carteira,
        vacinacao: estadoVacinacao({ vacinasEmDia: l.vacinas_em_dia === true, temCarteira: !!carteira, validaAte: l.carteira_valida_ate ?? null, hoje }),
      };
    }),
  };
}
