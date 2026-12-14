/*
  E147 → E429 (02/11) — bairro com nome de estado. O E147 recusava como bairro qualquer nome de estado (e a sigla,
  "Brasil" e a própria cidade). Falso positivo no uso real: "Minas Gerais" É um bairro oficial de Uberlândia (Zona Norte;
  CEP 38402-288, ViaCEP e BrasilAPI/Correios) — e há bairros São Paulo, Bahia, Paraná, Santa Catarina, Brasil… em
  várias cidades. Regra de agora, pura:
   - o bairro devolvido pela consulta do CEP é AUTORITATIVO: entra no campo como veio e nunca é tratado como erro;
   - nenhuma validação BLOQUEIA o bairro por ter nome de estado, de país ou da cidade (nem a tela, nem o servidor);
   - sobra só um AVISO, que não trava o avanço, quando o bairro DIGITADO diverge do que o CEP devolveu e tem nome de
     estado/sigla/país/cidade (provável engano de digitação ou de preenchimento automático).
  E1432 (12/12, rascunho 82eb65d7): o bairro do CEP deixa de ser autoritativo. Para a Av. Comendador Alexandrino Garcia,
  3441 o CEP 38402-288 devolve "Minas Gerais" e o certo é Cazeca: o CEP não sabe o número. O bairro do NÚMERO
  (bairro-do-numero.ts) vence; o do CEP é reserva. Quando só o CEP falou e o que ele disse é o nome do PRÓPRIO estado
  (o caso do defeito), sobra um AVISO, que continua sem travar o avanço.
*/
const ESTADOS: Record<string, string> = {
  AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia", CE: "Ceará", DF: "Distrito Federal",
  ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão", MT: "Mato Grosso", MS: "Mato Grosso do Sul", MG: "Minas Gerais",
  PA: "Pará", PB: "Paraíba", PR: "Paraná", PE: "Pernambuco", PI: "Piauí", RJ: "Rio de Janeiro", RN: "Rio Grande do Norte",
  RS: "Rio Grande do Sul", RO: "Rondônia", RR: "Roraima", SC: "Santa Catarina", SP: "São Paulo", SE: "Sergipe", TO: "Tocantins",
};

const chave = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const NOMES_DE_LUGAR = new Set([...Object.keys(ESTADOS), ...Object.values(ESTADOS), "Brasil", "Brazil"].map(chave));

/**
 * E429: aviso (NUNCA bloqueio) para o bairro digitado. Só existe quando o CEP devolveu um bairro, o digitado DIVERGE
 * dele e o digitado tem nome de estado, sigla, país ou da própria cidade. Sem bairro do CEP para comparar → null.
 * E1432: o bairro igual ao do CEP também avisa quando é o nome do próprio estado (UF) e o bairro do número não o
 * confirmou (a resposta ainda não veio, não achou o número ou disse outro).
 */
export function avisoDoBairro(
  bairro: string | null | undefined,
  opcoes: { bairroDoCep?: string | null; cidade?: string | null; uf?: string | null; bairroDoNumero?: string | null } = {},
): string | null {
  const b = chave(bairro ?? "");
  const doCep = chave(opcoes.bairroDoCep ?? "");
  if (!b || !doCep) return null;
  if (b === doCep) {
    const estado = ESTADOS[(opcoes.uf ?? "").trim().toUpperCase()];
    if (!estado || chave(estado) !== b || chave(opcoes.bairroDoNumero ?? "") === b) return null;
    return `Confira o bairro: “${(opcoes.bairroDoCep ?? "").trim()}” veio do CEP e também é o nome do estado. Se estiver certo, pode continuar.`;
  }
  const nomeDeLugar = NOMES_DE_LUGAR.has(b) || (!!opcoes.cidade && chave(opcoes.cidade) === b);
  if (!nomeDeLugar) return null;
  return `Confira o bairro: pelo CEP, é “${(opcoes.bairroDoCep ?? "").trim()}”. Se “${(bairro ?? "").trim()}” estiver certo, pode continuar.`;
}
