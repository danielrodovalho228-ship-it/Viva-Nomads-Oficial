"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { estadoIdentidade } from "@/lib/identidade/estado-servidor";
import { situacaoDoInquilino } from "@/lib/data/pedidos-compat";
import { lerChaveSms } from "@/lib/data/chave-sms";
import { telefoneConfirmado } from "@/lib/pedidos/confirmacao";
import { fatosDaConta } from "@/lib/data/ativacao";
import { papeisDaConta } from "@/lib/onboarding/ativacao";
import { minhaChavePix } from "@/lib/data/recebimento-actions";
import { dadosFiscaisDaConta } from "@/lib/data/tela-dados-fiscais";
import { linhasDosDadosFiscais } from "@/lib/conta/tela-dados-fiscais";
import { passosDoPerfil, type FatosPassos, type PassosDoPerfil } from "@/lib/perfil/passos-do-perfil";

/*
  E1497 — os passos do perfil, por papel, lidos das MESMAS fontes das portas (decisão do coordenador, 15/12):
  e-mail e telefone pela leitura única do contacto (situacaoDoInquilino, a do pedido de moradia) com a regra
  telefoneConfirmado e a chave SMS_ATIVO (lerChaveSms); a identidade pela fonte única (estadoIdentidade); o papel pelo
  mesmo cálculo da tela Papéis (papeisDaConta); a chave Pix e os dados fiscais pelas leituras das suas telas
  (minhaChavePix, dadosFiscaisDaConta + linhasDosDadosFiscais). Uma leitura que falha LANÇA (achado 61): a peça avisa
  com "Tentar de novo" em vez de mostrar passos como "Falta".
*/
export async function meusPassosDoPerfil(): Promise<PassosDoPerfil[] | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase.from("profiles").select("avatar_url, phone, bio").eq("id", user.id).maybeSingle();
  if (error) throw new Error("Não foi possível ler seu perfil agora.");
  const p = (data ?? {}) as { avatar_url?: string | null; phone?: string | null; bio?: string | null };
  const admin = createAdminClient();
  // Pista 4 (PP-A, 15/12): sem o cliente de serviço não se lê a identidade; uma leitura falhada LANÇA (achado 61) e a
  // peça mostra o aviso com "Tentar de novo" — nunca um total menor em silêncio.
  if (!admin) throw new Error("Não foi possível ler seu perfil agora.");
  const [ident, contato, sms, fatos] = await Promise.all([
    estadoIdentidade(admin, user.id),
    situacaoDoInquilino(admin, user.id),
    lerChaveSms(),
    fatosDaConta(null),
  ]);
  const identidade: FatosPassos["identidade"] =
    ident?.estado === "confirmada" || ident?.estado === "conferida_equipe"
      ? { feita: true }
      : ident?.acao?.href
        ? { feita: false, href: ident.acao.href }
        : "fora";
  const base: FatosPassos = {
    emailConfirmado: !!(contato.emailConfirmadoEm ?? user.email_confirmed_at),
    temTelefone: !!p.phone?.trim(),
    temFoto: !!p.avatar_url,
    temApresentacao: !!p.bio?.trim(),
    telefoneVerificado: telefoneConfirmado(contato),
    smsLigada: sms.ligada,
    identidade,
  };
  const r: PassosDoPerfil[] = [passosDoPerfil("morador", base)];
  const papeis = fatos ? papeisDaConta(fatos) : [];
  const ativo = (papel: string) => papeis.some((x) => x.papel === papel && x.ativo);
  const dono = ativo("proprietario");
  if (dono) {
    const [pix, fiscais] = await Promise.all([minhaChavePix(), dadosFiscaisDaConta()]);
    if (!fiscais || fiscais.falhou) throw new Error("Não foi possível ler os seus dados fiscais agora.");
    r.push(
      passosDoPerfil("proprietario", {
        ...base,
        chavePix: !!pix,
        dadosFiscaisOk: !linhasDosDadosFiscais(fiscais.perfil).some((l) => l.tom === "atencao"),
      }),
    );
  }
  // Avaliador = parceria aprovada (o mesmo critério do menu, parceiroAprovado): só os passos comuns.
  if (ativo("parceiro")) r.push(passosDoPerfil("avaliador", base));
  return r;
}
