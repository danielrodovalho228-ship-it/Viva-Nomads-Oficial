"use server";

import { createClient } from "@/lib/supabase/server";
import { idiomaParaGravar, normalizarIdiomaApp, type CodigoIdioma } from "@/lib/menu-unico/configuracoes";

/*
  E1427 fatia B, d17 Guardar (decisão do Gerente: "activo e ligado à gravação real"): o idioma do aplicativo escolhido nas
  Configurações, em user_metadata.idioma_app (o mesmo regime da Privacidade e das Notificações, sem migração). Grava só a
  preferência: o site tem um idioma só, e o inglês segue "em breve" (config/idiomas.ts).
*/

export async function getIdiomaApp(): Promise<CodigoIdioma> {
  const supabase = await createClient();
  if (!supabase) return normalizarIdiomaApp(null);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return normalizarIdiomaApp((user?.user_metadata as { idioma_app?: unknown } | undefined)?.idioma_app);
}

export async function setIdiomaApp(bruto: unknown): Promise<{ ok: boolean; demo?: boolean; error?: string }> {
  const idioma = idiomaParaGravar(bruto);
  if (!idioma) return { ok: false, error: "Escolha um idioma disponível." };
  const supabase = await createClient();
  if (!supabase) return { ok: true, demo: true };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Entre para guardar as suas configurações." };
  const { error } = await supabase.auth.updateUser({ data: { idioma_app: idioma } });
  if (error) return { ok: false, error: "Não foi possível guardar agora. Tente de novo." };
  return { ok: true };
}
