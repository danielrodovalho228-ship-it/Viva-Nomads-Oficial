/*
  E1427 fatia B, d17 Guardar (decisão do Gerente): "vale o mockup, activo e ligado à gravação real". O que a tela de
  Configurações deixa escolher é o idioma do aplicativo; a escolha fica na conta (user_metadata.idioma_app). Só um idioma
  disponível se grava: o inglês segue "em breve" (config/idiomas.ts). PURO.
*/
import { IDIOMAS, IDIOMA_PADRAO, type Idioma } from "../../config/idiomas.ts";

/** CC-4 (cura da casca da Conta): o nome da tela 17, o mesmo na folha do menu único, no título da tela e na faixa. */
export const TITULO_CONFIGURACOES = "Configurações";

export type CodigoIdioma = Idioma["codigo"];

/** O código a gravar, ou null se não é um idioma disponível. */
export function idiomaParaGravar(bruto: unknown): CodigoIdioma | null {
  const i = IDIOMAS.find((x) => x.codigo === bruto);
  return i && i.disponivel ? i.codigo : null;
}

/** O idioma guardado na conta, lido com folga: o que não é disponível volta ao padrão. */
export function normalizarIdiomaApp(bruto: unknown): CodigoIdioma {
  return idiomaParaGravar(bruto) ?? IDIOMA_PADRAO.codigo;
}
