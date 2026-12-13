import type { Property } from "../types.ts";
import { linhaPetsPublica } from "./pets-regras.ts";
import { linhaLimpezaEstadia } from "./limpeza-estadia.ts";
import { linhasRegrasCasa } from "./regras-casa.ts";
import { linhasDetalhes, type ChaveGrupoDetalhe } from "./detalhes-anuncio.ts";
import { FORMA_PAGAMENTO_DONO_ATIVA } from "../flags.ts";
import { linhaFormaPagamento, normalizarEscolha } from "../pagamento-forma/regras.ts";

/*
  E1454 fatia 1 — "Regras da estadia" num bloco ÚNICO e COMPLETO (mockup aprovado: "melhoria: bloco único e completo").
  Tudo o que o dono declarou sobre a estadia mora aqui, uma vez só: duração, pets, crianças, as regras da casa
  (silêncio, fumo, festas, visitas, outras), entrada e saída, limpeza, os detalhes e a forma de pagamento. O "Bom saber"
  já não repete as regras (acaba o "Sem regras informadas ainda"). Rótulo curto à esquerda, valor à direita, como no
  mockup ("Pets: Aceita", "Silêncio: Das 22h às 7h"). Linha sem dado não aparece; a duração aparece sempre.
*/

export type ChaveRegraEstadia =
  | "duracao"
  | "mobilia"
  | "pets"
  | "criancas"
  | "silencio"
  | "fumo"
  | "festas"
  | "visitas"
  | "outras"
  | "entrada"
  | "saida"
  | "limpeza"
  | "pagamento"
  | "chacara"
  | ChaveGrupoDetalhe;

export interface RegraEstadia {
  chave: ChaveRegraEstadia;
  rotulo: string;
  valor: string;
}

const ROTULO_CASA = { silencio: "Silêncio", fumo: "Fumo", festas: "Festas", visitas: "Visitas", outras: "Outras regras" } as const;

const maiuscula = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

export function regrasDaEstadia(p: Property): RegraEstadia[] {
  const r: RegraEstadia[] = [{ chave: "duracao", rotulo: "Duração", valor: `De ${p.minPeriodDays} a 180 dias` }];
  // Mobiliado já está no "Tem" (repetição tirada); só o "Sem mobília" é informação que não está em outro lugar.
  if (p.furnished === false) r.push({ chave: "mobilia", rotulo: "Mobília", valor: "Sem mobília" });
  if (p.petsAllowed !== undefined)
    r.push({ chave: "pets", rotulo: "Pets", valor: p.petsAllowed ? linhaPetsPublica(true, p.petsRegras).replace(/^Aceita pets/, "Aceita") : "Não aceita" });
  if (p.childrenAllowed !== undefined) r.push({ chave: "criancas", rotulo: "Crianças", valor: p.childrenAllowed ? "Aceita" : "Não aceita" });
  const casa = linhasRegrasCasa(p.regrasCasa);
  for (const l of casa) {
    const valor = l.chave === "silencio" ? maiuscula(l.texto.replace(/^Silêncio\s+/, "")) : l.texto;
    r.push({ chave: l.chave, rotulo: ROTULO_CASA[l.chave], valor });
  }
  // CAMPOS-1: o fumo estruturado tem precedência sobre o sim/não antigo.
  if (!casa.some((l) => l.chave === "fumo") && p.smokingAllowed !== undefined)
    r.push({ chave: "fumo", rotulo: "Fumo", valor: p.smokingAllowed ? "Permitido fumar" : "Não é permitido fumar" });
  const detalhes = linhasDetalhes(p.detalhesAnuncio, {
    tipo: p.propertyType,
    cidade: p.city,
    custos: { utilitiesMode: p.utilitiesMode, utilitiesEstimate: p.utilitiesEstimate, condoFee: p.condoFee },
  });
  // CAMPOS-2: a janela de entrada/saída (quando ligada) tem precedência sobre os horários antigos.
  if (!detalhes.some((d) => d.chave === "janela")) {
    if (p.checkinAfter) r.push({ chave: "entrada", rotulo: "Entrada", valor: `A partir das ${p.checkinAfter}` });
    if (p.checkoutBefore) r.push({ chave: "saida", rotulo: "Saída", valor: `Até as ${p.checkoutBefore}` });
  }
  if (p.limpezaEstadia) r.push({ chave: "limpeza", rotulo: "Limpeza", valor: linhaLimpezaEstadia(p.limpezaEstadia) });
  for (const d of detalhes) r.push({ chave: d.chave, rotulo: d.rotulo, valor: d.texto });
  const forma = FORMA_PAGAMENTO_DONO_ATIVA ? normalizarEscolha(p.detalhesAnuncio?.pagamento) : null;
  if (forma) r.push({ chave: "pagamento", rotulo: "Forma de pagamento", valor: linhaFormaPagamento(forma) ?? "" });
  return r;
}
