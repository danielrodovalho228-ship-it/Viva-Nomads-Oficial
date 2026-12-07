/*
  E1328 (Cadastro v2, etapa D) — o Passo 5 (Comodidades) em três partes no assistente real, como no protótipo aprovado
  (E1325). PURO. As vistas são as do protótipo (src/components/cadastro-v2/etapa-comodidades.tsx); daqui saem a navegação
  entre as partes, as camas de cada quarto (a ficha "o que tem dentro", E660) e o erro de cada parte.
  Roda: node --test src/lib/cadastro-v2/e1328-etapa-d-passo5.test.ts
*/
import { TIPOS_CAMA, type FichaDentro, type TipoCama } from "../ficha-dentro/ficha-dentro.ts";
import { ERRO_DA_ETAPA, ERRO_GUARDAR } from "../prototipos/cadastro/textos.ts";

export type ParteComodidades = 1 | 2 | 3;

const QTD_MAX = 10;

/** "Continuar"/"Voltar" dentro do Passo 5: a parte seguinte, ou `sai` quando o rodapé deixa o passo. */
export function parteDepois(parte: ParteComodidades, acao: "continuar" | "voltar"): { parte: ParteComodidades; sai: boolean } {
  if (acao === "continuar") return parte < 3 ? { parte: (parte + 1) as ParteComodidades, sai: false } : { parte, sai: true };
  return parte > 1 ? { parte: (parte - 1) as ParteComodidades, sai: false } : { parte, sai: true };
}

/** A parte em que o Passo 5 abre: a pedida (o "Voltar" do Passo 6 pede a última); senão, a primeira. */
export const parteAoEntrar = (pedida?: ParteComodidades): ParteComodidades => pedida ?? 1;

/** 5.1: as camas de cada quarto declarado (um item por quarto da ficha). */
export const camasDaFicha = (f: FichaDentro) => f.quartos.map((q) => q.camas.map((c) => ({ tipo: c.tipo, qtd: c.qtd })));

const comCamas = (f: FichaDentro, quarto: number, camas: (q: FichaDentro["quartos"][number]) => FichaDentro["quartos"][number]["camas"]): FichaDentro => ({
  ...f,
  quartos: f.quartos.map((q, i) => (i === quarto ? { ...q, camas: camas(q) } : q)),
});

/** 5.1: o contador de uma cama. Em zero, a cama sai (a ficha guarda só as camas que existem); no máximo 10. */
export function mudarCama(f: FichaDentro, quarto: number, cama: number, qtd: number): FichaDentro {
  const n = Math.max(0, Math.min(QTD_MAX, Math.floor(qtd) || 0));
  return comCamas(f, quarto, (q) => (n === 0 ? q.camas.filter((_, j) => j !== cama) : q.camas.map((c, j) => (j === cama ? { ...c, qtd: n } : c))));
}

const ehTipo = (t: unknown): t is TipoCama => TIPOS_CAMA.some((x) => x.valor === t);

/**
 * 5.1: "Adicionar outra cama" acrescenta o tipo que o dono ESCOLHEU (coordenador, 06/12: o sistema não escolhe — um tipo
 * automático seria um padrão silencioso, família W-3). Sem tipo válido, nada muda. O mesmo tipo soma na linha dele.
 */
export function adicionarCama(f: FichaDentro, quarto: number, tipo: TipoCama): FichaDentro {
  const q = f.quartos[quarto];
  if (!q || !ehTipo(tipo)) return f;
  const i = q.camas.findIndex((c) => c.tipo === tipo);
  if (i >= 0) return mudarCama(f, quarto, i, q.camas[i].qtd + 1);
  return comCamas(f, quarto, (x) => [...x.camas, { tipo, qtd: 1 }]);
}

/** 5.1: a cama muda de tipo na própria linha; se o quarto já tem esse tipo, as quantidades juntam-se. */
export function mudarTipoCama(f: FichaDentro, quarto: number, cama: number, tipo: TipoCama): FichaDentro {
  const q = f.quartos[quarto];
  if (!q || !q.camas[cama] || !ehTipo(tipo)) return f;
  const outra = q.camas.findIndex((c, j) => j !== cama && c.tipo === tipo);
  if (outra < 0) return comCamas(f, quarto, (x) => x.camas.map((c, j) => (j === cama ? { ...c, tipo } : c)));
  const soma = Math.min(QTD_MAX, q.camas[outra].qtd + q.camas[cama].qtd);
  return comCamas(f, quarto, (x) => x.camas.flatMap((c, j) => (j === cama ? [] : j === outra ? [{ ...c, qtd: soma }] : [c])));
}

/**
 * A ficha que falta (recusada no Publicar ou no "Resolver"): falta cama num quarto → as camas (5.1); senão, o resto da
 * ficha, que é obrigatório para publicar e mora na 5.2, aberto, ao lado do padrão mínimo (coordenador, decisão do #4425).
 */
export const parteDaFichaRecusada = (f: FichaDentro): ParteComodidades => (f.quartos.some((q) => q.camas.length === 0) ? 1 : 2);

/**
 * W-3 (coordenador, decisão do #4425): o que a leitura das fotos sugere fica POR MARCAR — só o toque do proprietário
 * marca. Devolve as chaves a mostrar: as que valem para o tipo do imóvel e ainda não estão marcadas, sem repetir.
 */
export function porMarcar(chaves: readonly string[], marcado: (k: string) => boolean, vale: (k: string) => boolean): string[] {
  return [...new Set(chaves)].filter((k) => vale(k) && !marcado(k));
}

/**
 * O erro de cada parte (os do protótipo): 5.1, a cama que falta — só depois de o Publicar ter recusado a ficha (avançar é
 * livre, W-2); 5.2, a gravação do padrão mínimo; 5.3, a gravação do rascunho.
 */
export function erroDaParte(parte: ParteComodidades, s: { faltasFicha: boolean; falhaConforto: boolean; falhaRascunho: boolean }): string | null {
  if (parte === 1) return s.faltasFicha ? ERRO_DA_ETAPA[5].mensagem : null;
  if (parte === 2) return s.falhaConforto ? ERRO_GUARDAR : null;
  return s.falhaRascunho ? ERRO_GUARDAR : null;
}

/**
 * O "Resolver" da revisão leva à parte certa do Passo 5 (regra W-1, coordenador 06/12): os obrigatórios para publicar
 * (padrão mínimo, internet, privacidade) moram na 5.2; os opcionais (nível e as fotos a refazer, o que há perto) na 5.3,
 * em grupos fechados; o resto, às camas (5.1).
 */
export function parteDoItem(chave: string): ParteComodidades {
  if (chave === "conforto" || chave === "internet" || chave === "privacidade") return 2;
  if (chave.startsWith("refazer_foto_") || chave === "proximidades_endereco") return 3;
  return 1;
}
