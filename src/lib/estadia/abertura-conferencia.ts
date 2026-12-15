/*
  Check-in, tela 2 (ordem do Gerente de 12/12/2026): a abertura da vistoria de entrada no padrão F1 (o protótipo
  aprovado em src/components/vistoria-guiada-prototipo, tela 1), sobre os dados que já existem e no modelo actual,
  Option B: os dois lados registram; cada um confirma ou contesta o registro do outro, uma vez. PURO.
  Fica de fora o que não tem fonte real: o raio do endereço, a contagem de itens do inventário e o tempo estimado.
  O nome do proprietário não está na leitura da estadia: aparece o papel, nunca um nome inventado.
*/
import { JANELA_ENTRADA_HORAS, JANELA_SAIDA_HORAS, ROTULO_ESTADO_CONFERENCIA, estadoConferenciaLista, ladoQueCaptura, textoPrazoConferencia, type ParteConferencia, type RegimeConferencia, type RespostaConferencia, type TipoConferencia } from "../conferencia.ts";
import type { FichaDentro } from "../ficha-dentro/ficha-dentro.ts";
import { HREF_ESTADIA, type PapelEstadia } from "./estadia.ts";

/** A abertura de cada conferência: /dashboard/estadia/<id>/conferencia/<entrada|saida>. */
export const HREF_ABERTURA_CONFERENCIA = (contratoId: string, tipo: TipoConferencia) => `${HREF_ESTADIA(contratoId)}/conferencia/${tipo}`;

export const TEXTO_ANTES_DE_COMECAR = {
  titulo: "Antes de começar",
  texto: "Acenda as luzes e abra as cortinas. Pessoas e documentos não podem aparecer nas fotos: tire do quadro antes de fotografar.",
} as const;

export const TEXTO_REGRA_OPCAO_B = "Cada lado confirma ou contesta o registro do outro uma vez. Depois disso, nada muda.";

/** Check-in, tela 5 (0421): a regra da vistoria respondida item a item (um lado captura, o outro confere cada item). */
export const TEXTO_REGRA_ITEM_A_ITEM = "Quem confere responde a cada item uma vez: aceita ou contesta, com o motivo. Depois disso, o item não muda.";

export interface EntradaAbertura {
  tipo: TipoConferencia;
  papel: PapelEstadia;
  status: string;
  assinadoPorAmbos: boolean;
  contratoId: string;
  imovel: { titulo: string; cidade: string | null };
  morador: string;
  ficha: FichaDentro | null;
  banheiros: number | null;
  conferencia: { respostas: RespostaConferencia[]; itens: { parte: ParteConferencia }[] } | null;
  prazoEm: string | null;
  janelaEncerrada: boolean;
  /** Check-in, tela 5: o regime da conferência (a que ainda não existe nasce item a item). Sem ele, a Option B. */
  regime?: RegimeConferencia;
}

export interface PessoaAbertura {
  rotulo: "Morador" | "Proprietário";
  nome: string | null;
  texto: string;
  voce: boolean;
}

export interface AberturaConferencia {
  titulo: string;
  subtitulo: string;
  estado: string;
  momento: { rotulo: string; texto: string | null };
  quem: PessoaAbertura[];
  numeros: { rotulo: string; valor: string }[];
  antes: typeof TEXTO_ANTES_DE_COMECAR;
  regra: string;
  botao: { rotulo: string; href: string };
}

/** Item a item: quem captura regista; quem confere aceita ou contesta cada item do outro (o texto do mockup). */
const TEXTO_QUEM_ITEM_A_ITEM = (capturaEste: boolean, outro: string) =>
  capturaEste ? "Faz a captura: registra o que vê, cômodo por cômodo." : `Confere cada item do ${outro}: aceita ou contesta, com o motivo.`;

/** Os mesmos estados em que o servidor aceita itens (conferencia-actions: STATUS_ENTRADA e STATUS_SAIDA). */
export const STATUS_ABERTURA_ENTRADA: readonly string[] = ["ativo"];
export const STATUS_ABERTURA_SAIDA: readonly string[] = ["ativo", "concluido", "encerrado_sem_renovacao"];

const prazoValido = (iso: string | null) => (iso && Number.isFinite(new Date(iso).getTime()) ? iso : null);

/**
 * Zeus, item 4: a página da estadia liga cada etapa da vistoria (na linha do tempo) à sua abertura, só nos estados em
 * que aberturaDaConferencia abre — as duas assinaturas; a entrada no contrato ativo; a saída também depois do fim.
 */
export function hrefsDaVistoriaNaEstadia(p: { contratoId: string; assinadoPorAmbos: boolean; status: string }): { conferencia?: string; conferencia_saida?: string } {
  if (!p.assinadoPorAmbos) return {};
  return {
    ...(STATUS_ABERTURA_ENTRADA.includes(p.status) ? { conferencia: HREF_ABERTURA_CONFERENCIA(p.contratoId, "entrada") } : {}),
    ...(STATUS_ABERTURA_SAIDA.includes(p.status) ? { conferencia_saida: HREF_ABERTURA_CONFERENCIA(p.contratoId, "saida") } : {}),
  };
}

export function aberturaDaConferencia(p: EntradaAbertura): AberturaConferencia | null {
  // Como a conferência de sempre: as duas assinaturas; a entrada só no contrato ativo; a saída (tela 4) também depois
  // do fim do contrato (STATUS_SAIDA do servidor).
  if (!p.assinadoPorAmbos || !(p.tipo === "entrada" ? STATUS_ABERTURA_ENTRADA : STATUS_ABERTURA_SAIDA).includes(p.status)) return null;
  const saida = p.tipo === "saida";
  const horas = saida ? JANELA_SAIDA_HORAS : JANELA_ENTRADA_HORAS;
  const respostas = p.conferencia?.respostas ?? [];
  const itens = p.conferencia?.itens ?? [];
  const estado = estadoConferenciaLista(!!p.conferencia, respostas);
  const meus = itens.filter((i) => i.parte === p.papel).length;
  const prazo = prazoValido(p.prazoEm);
  const itemAItem = p.regime === "item_a_item";
  const captura = ladoQueCaptura(p.tipo);

  const numeros: { rotulo: string; valor: string }[] = [];
  const quartos = p.ficha?.quartos.length ?? 0;
  if (quartos > 0) numeros.push({ rotulo: "Quartos", valor: String(quartos) });
  if (p.banheiros != null && p.banheiros > 0) numeros.push({ rotulo: "Banheiros", valor: String(p.banheiros) });
  numeros.push({ rotulo: "Registrados por você", valor: String(meus) });
  numeros.push({ rotulo: "Registrados pela outra parte", valor: String(itens.length - meus) });

  return {
    titulo: saida ? "Vistoria de saída" : "Vistoria de entrada",
    subtitulo: p.imovel.cidade ? `${p.imovel.titulo} · ${p.imovel.cidade}` : p.imovel.titulo,
    estado: ROTULO_ESTADO_CONFERENCIA[estado],
    momento: {
      rotulo: saida ? "Saída" : "Entrada",
      texto: !prazo
        ? null
        : p.janelaEncerrada
          ? `O prazo de ${horas} horas para registrar já terminou.`
          : `Você tem ${horas} horas depois da ${saida ? "saída" : "entrada"} para registrar: ${textoPrazoConferencia(prazo)}.`,
    },
    quem: itemAItem
      ? [
          { rotulo: "Morador", nome: p.morador, texto: TEXTO_QUEM_ITEM_A_ITEM(captura === "inquilino", "proprietário"), voce: p.papel === "inquilino" },
          { rotulo: "Proprietário", nome: null, texto: TEXTO_QUEM_ITEM_A_ITEM(captura === "proprietario", "morador"), voce: p.papel === "proprietario" },
        ]
      : [
          { rotulo: "Morador", nome: p.morador, texto: "Registra o que vê, cômodo por cômodo, e confirma ou contesta o registro do proprietário.", voce: p.papel === "inquilino" },
          { rotulo: "Proprietário", nome: null, texto: "Registra o que vê, cômodo por cômodo, e confirma ou contesta o registro do morador.", voce: p.papel === "proprietario" },
        ],
    numeros,
    antes: TEXTO_ANTES_DE_COMECAR,
    regra: itemAItem ? TEXTO_REGRA_ITEM_A_ITEM : TEXTO_REGRA_OPCAO_B,
    botao:
      itemAItem && p.papel !== captura
        ? // Tela 5: quem confere vai à lista dos itens (Confere / Contesta com foto).
          { rotulo: "Conferir os itens", href: `${HREF_ABERTURA_CONFERENCIA(p.contratoId, p.tipo)}/conferir` }
        : {
            rotulo: estado === "confirmada" ? "Ver a vistoria" : meus > 0 ? "Continuar a vistoria" : "Começar a vistoria",
            // Tela 3: o roteiro por cômodo (que, no fim, leva à resposta de sempre, dentro do contrato).
            href: `${HREF_ABERTURA_CONFERENCIA(p.contratoId, p.tipo)}/roteiro`,
          },
  };
}
