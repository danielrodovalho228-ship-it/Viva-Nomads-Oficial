/*
  E1455, cerca 2 (adenda do coordenador): o texto da PERGUNTA que o proprietário lê sai com os contactos por fora TAPADOS
  — não só os que o filtro do chat já apanha (guardContactInfo: telefone, e-mail, links, redes, @handle, documentos),
  mas também os disfarces que lhe escapavam (sonda de 12/12):
    • e-mail por extenso ou entre marcas: "fulano arroba gmail ponto com", "fulano [at] gmail [dot] com",
      "fulano(arroba)gmail.com", "fulano @ gmail . com";
    • rede + nome de utilizador: "meu insta é fulano.silva", "me chama no telegram fulano_silva", "instagram: fulano";
    • número por extenso, ou misturado com algarismos: "trinta e quatro nove oito oito …", "34 nove 8888 sete …".
  Camada SÓ da pergunta, por cima do filtro de sempre: o resto do chat não muda (ver Dúvidas do PR). Pura e client-safe.
*/
import { guardContactInfo } from "../messages/contact-guard.ts";

const TAPADO = "[contato protegido]";

// ── E-mail disfarçado: nome <arroba> domínio (<ponto> parte)+ ──────────────────────────────────────────────────────
const ARROBA = String.raw`(?:\s*@\s*|\s*[(\[{]\s*(?:at|arroba)\s*[)\]}]\s*|\s+(?:at|arroba)\s+)`;
const PONTO = String.raw`(?:\s*\.\s*|\s*[(\[{]\s*(?:dot|ponto)\s*[)\]}]\s*|\s+(?:dot|ponto)\s+)`;
const PARTE = String.raw`[a-z0-9][a-z0-9_-]*`;
const EMAIL_DISFARCADO_RE = new RegExp(String.raw`[a-z0-9][a-z0-9._+-]*${ARROBA}${PARTE}(?:${PONTO}${PARTE})+`, "giu");

// ── Rede + nome de utilizador ──────────────────────────────────────────────────────────────────────────────────────
const REDES = String.raw`insta(?:gram)?|telegram|telegrama|zap|zapzap|whats(?:app|ap)?|wpp|facebook|face|tiktok|twitter|linkedin|signal|skype|discord|snap(?:chat)?|threads|kwai`;
// Ligações entre a rede e o nome: "é", ":", "=", "-", "no/na", "o/a", "meu/minha", "user/usuário/perfil", "@".
const LIGA = String.raw`(?:\s*(?:[:=\-–>]|é|eh|e|é o|é a|o|a|no|na|do|da|meu|minha|user|usuário|usuario|perfil|arroba|@)\s*)`;
const REDE_E_NOME_RE = new RegExp(String.raw`\b(${REDES})\b(${LIGA}*\s*)@?([\p{L}\p{N}][\p{L}\p{N}._]{2,})`, "giu");
// Palavras que podem vir depois do nome da rede sem serem um nome de utilizador.
const NAO_E_NOME = new Set(
  "do da dos das de no na nos nas em para pra por com sem que se mas ou e é o a os as um uma mostra mostram tem tinha está esta funciona aqui ali lá dele dela deles delas prédio imóvel anúncio apartamento casa fotos foto".split(" "),
);

// ── Números por extenso (ou misturados com algarismos) ─────────────────────────────────────────────────────────────
const NUM_PALAVRAS = [
  "zero", "um", "uma", "dois", "duas", "tres", "três", "quatro", "cinco", "seis", "meia", "sete", "oito", "nove", "dez", "onze",
  "doze", "treze", "catorze", "quatorze", "quinze", "dezesseis", "dezasseis", "dezessete", "dezassete", "dezoito", "dezenove",
  "dezanove", "vinte", "trinta", "quarenta", "cinquenta", "cinqüenta", "sessenta", "setenta", "oitenta", "noventa", "cem", "cento",
  "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos",
];
const NUM = String.raw`(?:${NUM_PALAVRAS.join("|")}|\d+)`;
// Uma sequência de números (palavras ou algarismos) ligados por espaço, vírgula, ponto, hífen, barra ou "e".
const SEQ_NUM_RE = new RegExp(String.raw`(?<![\p{L}\p{N}])${NUM}(?:(?:\s*[,.\-/]\s*|\s+e\s+|\s+)${NUM})+(?![\p{L}\p{N}])`, "giu");
/** Dígitos que a sequência representa (aprox.): cada palavra conta 1; cada grupo de algarismos, o seu comprimento. */
function digitosDaSequencia(seq: string): { digitos: number; palavras: number } {
  let digitos = 0;
  let palavras = 0;
  for (const t of seq.toLowerCase().split(/[\s,.\-/]+/)) {
    if (!t || t === "e") continue;
    if (/^\d+$/.test(t)) digitos += t.length;
    else {
      digitos += 1;
      palavras += 1;
    }
  }
  return { digitos, palavras };
}

/** Tapa os contactos (os de sempre e os disfarçados) no texto de uma pergunta. */
export function taparContactosDaPergunta(texto: string): string {
  let t = texto.replace(EMAIL_DISFARCADO_RE, (m) => (/\s|[(\[{]/.test(m) || !/@/.test(m) ? TAPADO : m));
  t = t.replace(REDE_E_NOME_RE, (m, rede: string, liga: string, nome: string) => {
    const handleLike = /[._\d]/.test(nome);
    const ligacaoExplicita = /[:=\-–>@]|\bé\b|\beh\b|\barroba\b|\buser\b|\busu[aá]rio\b|\bperfil\b/i.test(liga);
    if (NAO_E_NOME.has(nome.toLowerCase())) return m;
    if (!handleLike && !ligacaoExplicita) return m;
    return `${rede}${liga}${TAPADO}`;
  });
  // Uma sequência com 8 dígitos ou mais e pelo menos uma palavra (a só de algarismos fica para o filtro de sempre).
  t = t.replace(SEQ_NUM_RE, (m) => {
    const { digitos, palavras } = digitosDaSequencia(m);
    return palavras > 0 && digitos >= 8 ? TAPADO : m;
  });
  return guardContactInfo(t).text;
}
