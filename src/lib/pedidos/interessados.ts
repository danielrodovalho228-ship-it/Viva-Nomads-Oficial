/*
  E1418 F3 — a cidade sem anúncios e a lista de interessados (regra PURA, sem efeito colateral).
  - A pessoa deixa o e-mail para UM aviso: quando a primeira casa da cidade entrar. O e-mail não serve para mais nada:
    sai o aviso e a linha é apagada (interessados-servidor.ts). Sair antes é um toque no próprio e-mail (link assinado e
    List-Unsubscribe de um clique).
  - A cidade é sempre um município do IBGE COM o estado. Entre homónimas (Bom Jesus/PI, Bom Jesus/RS) o estado vem da
    pessoa; nunca se escolhe por ela.
*/
import { chaveCidade } from "../cidades.ts";

export const TEXTO_LISTA_TITULO = "Entre na lista de interessados";
export const TEXTO_LISTA_PARA_ISTO =
  "É só para isto: o seu e-mail não é usado para mais nada, e pode sair da lista quando quiser, com um toque no próprio e-mail.";
export const TEXTO_LISTA_DENTRO =
  "Pronto. Quando a primeira casa entrar, avisamos por e-mail.";
export const TEXTO_LISTA_ENQUANTO =
  "Pode publicar o pedido na mesma. Ele fica guardado e, quando a cidade abrir, os primeiros proprietários veem os pedidos que já existem.";
/** PROPOSTA DE TEXTO (coordenador, §38, 18/12/2026): o prazo dito no formulário. Texto novo: o Daniel aprova. */
export const TEXTO_LISTA_PRAZO =
  "Avisamos uma vez, quando a primeira casa da cidade entrar. Se em 12 meses não houver nenhuma, apagamos o seu e-mail.";

/** Retenção (§38): o e-mail espera o aviso no máximo 12 meses; passado isso, sem aviso, a linha sai na rotina diária. */
export const PRAZO_INTERESSADO_DIAS = 365;
const DIA_MS = 86_400_000;

/** O instante antes do qual a inscrição já passou do prazo (apaga-se o que é mais antigo do que isto). */
export function corteDoPrazoDeInteressado(agora: Date): string {
  return new Date(agora.getTime() - PRAZO_INTERESSADO_DIAS * DIA_MS).toISOString();
}

/** Passou do prazo? Só quando passaram MAIS de 365 dias desde a inscrição. */
export function interessadoVencido(criadoEm: string | Date, agora: Date): boolean {
  const t = new Date(criadoEm).getTime();
  if (Number.isNaN(t)) return false;
  return agora.getTime() - t > PRAZO_INTERESSADO_DIAS * DIA_MS;
}

export const TEXTO_SEM_CONTATOS =
  "Sem telefone, sem e-mail e sem redes sociais. A conversa abre dentro da Viva, protegida para os dois lados.";

/** "Uberlândia · MG" — a cidade aparece sempre com o estado (sem estado conhecido, só o nome). */
export function cidadeComUf(
  cidade: string,
  uf: string | null | undefined,
): string {
  const u = (uf ?? "").trim().toUpperCase();
  return u ? `${cidade} · ${u}` : cidade;
}

export function textoAvisoDaCidade(cidade: string): string {
  return `Quando a primeira casa de ${cidade} entrar, avisamos por e-mail.`;
}

export type Interesse = { email: string; cidade: string; uf: string };

const EMAIL = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/;

/** Confere o pedido de entrada na lista. A cidade precisa existir no IBGE com AQUELE estado; homónima sem estado não passa. */
export function validarInteresse(
  input: { email?: unknown; cidade?: unknown; uf?: unknown },
  municipios: Record<string, readonly string[]>,
): { ok: true; v: Interesse } | { ok: false; erro: string } {
  const email = String(input.email ?? "")
    .trim()
    .toLowerCase();
  if (email.length > 254 || !EMAIL.test(email))
    return { ok: false, erro: "Escreva um e-mail válido." };
  const cidade = String(input.cidade ?? "")
    .replace(/\s+/g, " ")
    .trim();
  const uf = String(input.uf ?? "")
    .trim()
    .toUpperCase();
  const chave = chaveCidade(cidade);
  const ufsDaCidade = Object.entries(municipios)
    .filter(([, nomes]) => nomes.some((n) => chaveCidade(n) === chave))
    .map(([u]) => u);
  if (!cidade || ufsDaCidade.length === 0)
    return { ok: false, erro: "Não encontramos esta cidade." };
  if (!uf) return { ok: false, erro: "Escolha o estado da cidade." };
  if (!ufsDaCidade.includes(uf))
    return { ok: false, erro: "Esta cidade não existe neste estado." };
  const oficial = municipios[uf].find((n) => chaveCidade(n) === chave)!;
  return { ok: true, v: { email, cidade: oficial, uf } };
}

/** Quem avisar: a cidade (com o MESMO estado) já tem anúncio ativo. Anúncio sem estado não conta — não se adivinha. */
export function interessadosParaAvisar<
  T extends { cidade: string; uf: string },
>(
  lista: readonly T[],
  ativos: readonly { city: string | null; state: string | null }[],
): T[] {
  const abertas = new Set(
    ativos
      .filter((a) => (a.state ?? "").trim() && (a.city ?? "").trim())
      .map(
        (a) => `${(a.state ?? "").trim().toUpperCase()}|${chaveCidade(a.city)}`,
      ),
  );
  return lista.filter((x) =>
    abertas.has(`${x.uf.toUpperCase()}|${chaveCidade(x.cidade)}`),
  );
}

const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** O e-mail do aviso (o único que este endereço recebe). */
export function emailDoAvisoDaCidade(p: {
  cidade: string;
  uf: string;
  linkCidade: string;
  linkSair: string;
}): {
  subject: string;
  html: string;
  text: string;
} {
  const lugar = cidadeComUf(p.cidade, p.uf);
  const subject = `A primeira casa de ${p.cidade} chegou à Viva`;
  const frase = `A primeira casa de ${lugar} entrou na Viva. Veja o que já existe na cidade.`;
  const rodape =
    "Este e-mail é só para este aviso: depois dele, o seu endereço sai da lista e não é usado para mais nada.";
  const html =
    `<p>${esc(frase)}</p>` +
    `<p><a href="${esc(p.linkCidade)}">Ver as casas de ${esc(p.cidade)}</a></p>` +
    `<p style="font-size:12px;color:#5b6b63">${esc(rodape)} <a href="${esc(p.linkSair)}">Sair da lista</a></p>`;
  const text = `${frase}\n\nVer as casas de ${p.cidade}: ${p.linkCidade}\n\n${rodape}\nSair da lista: ${p.linkSair}`;
  return { subject, html, text };
}
