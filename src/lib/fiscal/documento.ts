/*
  Documentos que a plataforma GERA para as partes (PURO, node --test):
  recibo de aluguel (do proprietário), comprovante de caução e termo de
  devolução da caução. NUNCA "nota fiscal": nota a Viva só emite do que ela
  vende (assinatura e comissão), e isso é outro fluxo.

  O conteúdo sai do RETRATO gravado na emissão (documentos_fiscais), nunca do
  perfil atual. Nenhum documento leva e-mail ou telefone.
*/

import { cnpjValido, cpfValido, formatarDocumento } from "../documento-pessoa.ts";
import { emitidoEmBrasilia, linhaConferir, type Marca } from "./prefixos.ts";
import { ROTULO_LIMPEZA } from "../pagamento-componentes.ts";
import { TITULO_ITENS_RETIDOS, linhasDosItensRetidos } from "../caucao/acerto-itens-e1248.ts";

export type TipoDocumento = "recibo_aluguel" | "comprovante_caucao" | "termo_devolucao_caucao";

export interface Parte {
  nome: string;
  /** CPF/CNPJ como cadastrado (pode faltar). */
  doc: string | null;
}

export interface DadosDocumento {
  tipo: TipoDocumento;
  numero: string;
  emitidoEm: string; // ISO
  locador: Parte;
  locatario: Parte;
  imovelEndereco: string;
  contratoRef: string;
  periodoInicio: string | null; // yyyy-mm-dd
  periodoFim: string | null;
  valor: number;
  encargos: { rotulo: string; valor: number }[];
  /** Recibo: o rótulo único do pagamento ("Bloco 1 (2 meses: 19/10 a 18/12) — R$ 6.400 (2 × R$ 3.200)"). */
  rotuloPagamento?: string | null;
  /** Recibo/comprovante: data e forma do pagamento declarado. */
  dataPagamento?: string | null;
  forma?: string | null;
  /** Termo: total da caução e data da confirmação do inquilino. */
  caucaoTotal?: number | null;
  confirmadoEm?: string | null;
  /** E1248 (M20): o que vem depois de "Confirmação:" no termo (linhaDeConfirmacao); null nos acertos anteriores. */
  confirmacao?: string | null;
  /** E1419: a data da entrega das chaves (conferência de saída), opcional; com ela, o termo mostra a linha. */
  chavesEntreguesEm?: string | null;
  /** E1261 PR 3 (lotes 30 e 31): o termo no regime dos itens. Ausente → o regime antigo, com o termo de hoje (D13). */
  termoDosItens?: TermoDosItens | null;
  /** §39(3): na máquina da E1248, os itens da vistoria de saída retidos nesta devolução (cômodo, descrição, valor). */
  itensRetidos?: { comodo: string; descricao: string; valor: number }[] | null;
  conferirUrl: string;
  /** Código de verificação (Prompt 56): vai no rodapé comum de toda página. */
  codigo?: string;
  /** Endereço do site (o rodapé mostra só o host: "vivanomads.com.br/conferir"). */
  siteUrl?: string;
}

/** E1419 (ORDEM-DUET-2386): sem descontos, o termo diz "Sem descontos" em vez de R$ 0,00. */
export const SEM_DESCONTOS = "Sem descontos";
export function valorDosDescontos(desc: number): string {
  return Math.round(desc * 100) > 0 ? brl(desc) : SEM_DESCONTOS;
}

/** E1419: a linha da entrega das chaves no termo — só quando a data foi registada na conferência de saída. */
export function linhaDasChaves(d: Pick<DadosDocumento, "chavesEntreguesEm">): [string, string][] {
  return d.chavesEntreguesEm ? [["Chaves entregues em", dataBR(d.chavesEntreguesEm)]] : [];
}

/** E1261 PR 3: de onde vêm os descontos do termo final (as quatro formas do lote 30). */
export type OrigemDosDescontos = "aceitos" | "acordo" | "vistoriador" | "juizado";

/** E1261 PR 3: o que o termo do regime dos itens precisa de saber, além da devolução. */
export interface TermoDosItens {
  /** O total já devolvido e confirmado ANTES desta devolução. */
  devolvidoAntes: number;
  /** O valor devido fixado (calculado, ou o do acordo ou do resultado); null com a disputa aberta. */
  valorDevido: number | null;
  /** A origem dos descontos, para a linha do termo final; null sem descontos. */
  origem: OrigemDosDescontos | null;
  /** Lote 31 (D22): o termo final sem devolução nova; a linha vem de linhaDoEncerramento. */
  encerramento?: { nDevolucoes: number; data: string; linha: string } | null;
}

const centavos = (n: number) => Math.round(n * 100);

/** E1261 PR 3: é final o termo cuja confirmação leva o total devolvido ao valor devido fixado; com a disputa aberta, parcial. */
export function formaDoTermoDosItens(p: { valorDevido: number | null; totalDevolvido: number }): "parcial" | "final" {
  return p.valorDevido != null && centavos(p.totalDevolvido) >= centavos(p.valorDevido) ? "final" : "parcial";
}

/** Leitura 38: "Em aberto" é a caução menos o total com a disputa aberta; com o valor fixado, o que falta devolver. */
export function emAbertoDoTermo(p: { caucao: number; valorDevido: number | null; totalDevolvido: number }): { valor: number; ajuda: string } {
  const topo = p.valorDevido ?? p.caucao;
  return { valor: Math.max(0, centavos(topo) - centavos(p.totalDevolvido)) / 100, ajuda: p.valorDevido == null ? "a definir pela disputa" : "a devolver" };
}

/** Lote 30: a linha abaixo de "Descontos", no termo final. */
export function linhaDaOrigemDosDescontos(o: OrigemDosDescontos): string {
  return {
    aceitos: "Descontos aceitos pelo locatário ou vencido o prazo de resposta.",
    acordo: "Descontos definidos por acordo entre as partes.",
    vistoriador: "Descontos definidos pelo resultado do vistoriador parceiro.",
    juizado: "Descontos definidos pelo resultado do Juizado Especial.",
  }[o];
}

/** Lote 31: o que vem depois de "Encerramento:" no termo final sem devolução nova. */
export function linhaDoEncerramento(p: { como: "acordo" | "vistoriador" | "juizado" | "prazo"; quem?: "dono" | "morador"; data: string }): string {
  const pelo = p.quem === "dono" ? "pelo proprietário" : "pelo locatário";
  if (p.como === "acordo") return `acordo aceito ${pelo} em ${dataBR(p.data)}`;
  if (p.como === "prazo") return `prazo de resposta do locatário encerrado em ${dataBR(p.data)}`;
  return `resultado ${p.como === "vistoriador" ? "do vistoriador parceiro" : "do Juizado Especial"} registrado ${pelo} em ${dataBR(p.data)}`;
}

/** Cabeçalho e rodapé comuns dos documentos registrados (Prompt 56). */
export interface CabecalhoDocumento {
  marca: Marca;
  /** Marca do emissor (D1-b): nome em destaque e a linha de identificação ("Locador — pessoa física"). */
  emissor?: { nome: string; linha: string };
  /** Número exibido, com a versão ("ORC-2026-0002 v2"). */
  numero: string;
  /** "Registro nº 000001" — só no legado (VN-CT, VN-SV). */
  registro?: string;
  /** "06/10/2026 às 11:03 (horário de Brasília)". */
  emitidoEm: string;
  /** "Confira em vivanomads.com.br/conferir com o código …" — em toda página. */
  conferir: string;
}

/** E1261 PR 3: um arquivo das partes, já preparado no servidor para o PDF (src/lib/caucao/dossie-fotos.ts). */
export type ArquivoDoDossie = { tipo: "imagem"; jpeg: Uint8Array } | { tipo: "pdf"; bytes: Uint8Array } | { tipo: "formato" };

/** Lote 28: a imagem que o PDF não abre vira esta linha; o dossiê nunca falha por causa de uma foto. */
export const LINHA_FOTO_FORMATO = "Foto num formato que o PDF não abre: veja-a no contrato";

/** E1261 PR 3: uma secção do dossiê — o título, as linhas, as fotos lado a lado, e o comprovante do item. */
export interface SecaoDoPdf {
  titulo?: string;
  /** O título riscado (o item retirado do dossiê, lote 25). */
  tituloRiscado?: boolean;
  linhas?: string[];
  /** As fotos lado a lado, cada uma com a legenda por baixo ("Entrada", "Saída"). */
  fotos?: { legenda: string; foto: ArquivoDoDossie }[];
  /** A imagem entra no item; o PDF junta-se como páginas no fim, com a referência no item. */
  comprovante?: { referencia: string; arquivo: ArquivoDoDossie } | null;
  /** Linhas depois das fotos (a resposta do morador, o motivo). */
  linhasDepois?: string[];
}

export interface ConteudoDocumento {
  /** Documentos registrados (Prompt 56): cabeçalho e rodapé comuns. */
  cabecalho?: CabecalhoDocumento;
  titulo: string;
  subtitulo: string;
  /** Pares rótulo → valor do quadro de dados. */
  quadro: [string, string][];
  /** Parágrafos do corpo. */
  corpo: string[];
  /** E1261 PR 3: secções com imagens (o dossiê), desenhadas depois do corpo. */
  secoes?: SecaoDoPdf[];
  rodape: string[];
}

export const ROTULO_TIPO: Record<TipoDocumento, string> = {
  recibo_aluguel: "Recibo de locação",
  comprovante_caucao: "Comprovante de Caução",
  termo_devolucao_caucao: "Termo de devolução da Caução",
};

const FORMA: Record<string, string> = { pix: "Pix", boleto: "boleto", transferencia: "transferência", dinheiro: "dinheiro", outro: "outra forma" };

export function brl(n: number): string {
  return `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** yyyy-mm-dd ou ISO → dd/mm/aaaa (sem fuso: a data é a declarada). */
export function dataBR(s: string | null | undefined): string {
  if (!s) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : s;
}

// CPF/CNPJ sempre por extenso e formatado (000.000.000-00), venha só com dígitos ou não (jornada de assinatura, 19/10).
const parte = (p: Parte) => {
  const doc = formatarDocumento(p.doc);
  return doc ? `${p.nome} (CPF/CNPJ ${doc})` : p.nome;
};

/** E1460 fatia 4: o que a declaração do recibo diz além do aluguel; a limpeza de preparação vai pelo nome. */
function referenteAosEncargos(outros: boolean, limpeza: boolean): string {
  if (outros && limpeza) return ", aos encargos e à limpeza de preparação";
  if (limpeza) return " e à limpeza de preparação";
  return outros ? " e encargos" : "";
}

export function totalComEncargos(d: Pick<DadosDocumento, "valor" | "encargos">): number {
  return Math.round((d.valor + d.encargos.reduce((s, e) => s + e.valor, 0)) * 100) / 100;
}

/** O texto do documento — o PDF só desenha isto. */
export function conteudoDocumento(d: DadosDocumento): ConteudoDocumento {
  const periodo = d.periodoInicio ? `${dataBR(d.periodoInicio)} a ${dataBR(d.periodoFim)}` : "—";
  const base: [string, string][] = [
    // Com o código (Prompt 56), número e emissão vão no cabeçalho comum.
    ...(d.codigo
      ? []
      : ([
          ["Número", d.numero],
          ["Emitido em", dataBR(d.emitidoEm)],
        ] as [string, string][])),
    ["Locador", parte(d.locador)],
    ["Locatário", parte(d.locatario)],
    ["Imóvel", d.imovelEndereco],
    ["Contrato", d.contratoRef],
  ];
  const rodape = [
    "Documento gerado pela plataforma Viva Nomads a partir do registro do locador e da confirmação do locatário. Não é nota fiscal.",
    "A Viva Nomads não recebe aluguel nem caução: os valores são pagos diretamente entre as partes.",
    // Com o código, a conferência vai no rodapé comum de toda página (Prompt 56).
    ...(d.codigo ? [] : [`Confira a autenticidade em ${d.conferirUrl}`]),
  ];
  // Documento do emissor gerado pela plataforma (D1-b): o locador em destaque, a Viva numa linha discreta.
  const digitos = (d.locador.doc ?? "").replace(/\D/g, "");
  const cabecalho: CabecalhoDocumento | undefined = d.codigo
    ? {
        marca: "emissor",
        emissor: { nome: d.locador.nome, linha: digitos.length === 14 ? "Locador — pessoa jurídica" : digitos.length === 11 ? "Locador — pessoa física" : "Locador" },
        numero: d.numero,
        emitidoEm: emitidoEmBrasilia(d.emitidoEm),
        conferir: linhaConferir(d.siteUrl ?? "https://vivanomads.com.br", d.codigo),
      }
    : undefined;

  if (d.tipo === "recibo_aluguel") {
    const total = totalComEncargos(d);
    const limpeza = Math.round(d.encargos.filter((e) => e.rotulo === ROTULO_LIMPEZA).reduce((s, e) => s + e.valor, 0) * 100) / 100;
    const outrosEncargos = d.encargos.filter((e) => e.rotulo !== ROTULO_LIMPEZA);
    return {
      cabecalho,
      titulo: ROTULO_TIPO.recibo_aluguel,
      subtitulo: `Período ${periodo}`,
      quadro: [
        ...base,
        ["Período", periodo],
        // O mesmo rótulo das telas ("Bloco 1 (2 meses: …) — R$ 6.400 (2 × R$ 3.200)"); sem ele, a linha antiga.
        ...(d.rotuloPagamento
          ? ([
              ["Referente a", d.rotuloPagamento],
              ["Valor", brl(d.valor)],
            ] as [string, string][])
          : ([["Aluguel", brl(d.valor)]] as [string, string][])),
        // E1460 fatia 4: a limpeza de preparação numa linha própria (uma só, a soma), depois dos outros encargos.
        ...outrosEncargos.map((e): [string, string] => [e.rotulo, brl(e.valor)]),
        ...(limpeza > 0 ? ([[ROTULO_LIMPEZA, brl(limpeza)]] as [string, string][]) : []),
        ["Total", brl(total)],
        ["Pago em", `${dataBR(d.dataPagamento)}${d.forma ? `, por ${FORMA[d.forma] ?? d.forma}` : ""}`],
      ],
      corpo: [
        `${d.locador.nome} declara ter recebido de ${d.locatario.nome} a quantia de ${brl(total)} referente ao aluguel${referenteAosEncargos(outrosEncargos.length > 0, limpeza > 0)} do imóvel acima, no período de ${periodo}, conforme o contrato ${d.contratoRef}.`,
        "O recebimento foi registrado pelo locador e confirmado pelo locatário na plataforma.",
      ],
      rodape,
    };
  }

  if (d.tipo === "comprovante_caucao") {
    return {
      cabecalho,
      titulo: ROTULO_TIPO.comprovante_caucao,
      subtitulo: `Contrato ${d.contratoRef}`,
      quadro: [...base, ["Caução", brl(d.valor)], ["Depositada em", `${dataBR(d.dataPagamento)}${d.forma ? `, por ${FORMA[d.forma] ?? d.forma}` : ""}`]],
      corpo: [
        // E1232 (texto do coordenador, ORDEM-DUET-1143): a forma é a do registro (pagamentos_bloco.forma); só emissões novas.
        `Caução de ${brl(d.valor)}, paga por ${d.locatario.nome} por ${d.forma ? (FORMA[d.forma] ?? d.forma) : "forma não informada"}, em ${dataBR(d.dataPagamento)}. Pela Lei 8.245/91 (art. 38, §2º), a caução em dinheiro deve ser depositada pelo proprietário em caderneta de poupança.`,
        "A caução é devolvida ao fim da locação, depois da vistoria de saída, com os eventuais descontos justificados.",
      ],
      rodape,
    };
  }

  if (d.termoDosItens) return termoDosItens(d, d.termoDosItens, base, cabecalho, rodape);

  const total = d.caucaoTotal ?? d.valor;
  const descontos = Math.max(0, Math.round((total - d.valor) * 100) / 100);
  // E1248 (M20): confirmada por falta de resposta ou pela Central — não foi o locatário quem confirmou.
  const pelaPlataforma = !!d.confirmacao && !d.confirmacao.startsWith("pelo morador");
  return {
    cabecalho,
    titulo: ROTULO_TIPO.termo_devolucao_caucao,
    subtitulo: `Contrato ${d.contratoRef}`,
    quadro: [
      ...base,
      ["Caução depositada", brl(total)],
      ["Descontos", valorDosDescontos(descontos)],
      ["Valor devolvido", brl(d.valor)],
      ["Devolvido em", `${dataBR(d.dataPagamento)}${d.forma ? `, por ${FORMA[d.forma] ?? d.forma}` : ""}`],
      // E1248: só a confirmação do morador diz que o locatário confirmou; as outras formas dizem só a data.
      [pelaPlataforma ? "Confirmada em" : "Confirmado pelo locatário em", dataBR(d.confirmadoEm)],
      ...linhaDasChaves(d),
    ],
    corpo: [
      `${d.locador.nome} declara ter devolvido a ${d.locatario.nome} o valor de ${brl(d.valor)} referente à caução do contrato ${d.contratoRef}${descontos > 0 ? `, com descontos de ${brl(descontos)}` : ", sem descontos"}.`,
      ...(d.itensRetidos?.length ? [TITULO_ITENS_RETIDOS, ...linhasDosItensRetidos(d.itensRetidos)] : []),
      ...(d.confirmacao ? [`Confirmação: ${d.confirmacao}`] : []),
      pelaPlataforma ? "Este termo encerra a caução deste contrato." : "O locatário confirmou o recebimento na plataforma. Este termo encerra a caução deste contrato.",
    ],
    rodape,
  };
}

/** E1261 PR 3 (lotes 30 e 31): o termo do regime dos itens — parcial, final, ou final sem devolução nova. */
function termoDosItens(d: DadosDocumento, t: TermoDosItens, base: [string, string][], cabecalho: CabecalhoDocumento | undefined, rodape: string[]): ConteudoDocumento {
  const caucao = d.caucaoTotal ?? d.valor;
  const fecho = "Este termo encerra a caução deste contrato.";
  const quando = `${dataBR(d.dataPagamento)}${d.forma ? `, por ${FORMA[d.forma] ?? d.forma}` : ""}`;
  const comum = { cabecalho, titulo: ROTULO_TIPO.termo_devolucao_caucao, subtitulo: `Contrato ${d.contratoRef}`, rodape };
  const origem = (desc: number) => (desc > 0 && t.origem ? [linhaDaOrigemDosDescontos(t.origem)] : []);

  if (t.encerramento && t.encerramento.nDevolucoes === 0) {
    // E1261 PR 4 (lote 36, 2; lote 38, A e B): o termo SEM devolução — o valor devido fixado em zero. Os descontos são a
    // caução inteira; o corpo diz quem fixou o zero: os descontos que valem, ou o acordo ou o resultado.
    const pelo = { acordo: "pelo acordo entre as partes", vistoriador: "pelo resultado do vistoriador parceiro", juizado: "pelo resultado do Juizado Especial" } as const;
    const fixou = t.origem && t.origem !== "aceitos" ? pelo[t.origem] : null;
    return {
      ...comum,
      quadro: [
        ...base,
        ["Caução depositada", brl(caucao)],
        ["Total devolvido", brl(0)],
        ["Descontos", brl(caucao)],
        ["Encerrada em", dataBR(t.encerramento.data)],
        ...linhaDasChaves(d),
      ],
      corpo: [
        ...origem(caucao),
        fixou
          ? `${d.locador.nome} declara que a caução do contrato ${d.contratoRef}, de ${brl(caucao)}, foi encerrada sem devolução, ${fixou}.`
          : `${d.locador.nome} declara que a caução do contrato ${d.contratoRef}, de ${brl(caucao)}, foi encerrada sem devolução: os descontos de ${brl(caucao)} cobrem a caução inteira.`,
        `Encerramento: ${t.encerramento.linha}`,
        fecho,
      ],
    };
  }

  if (t.encerramento) {
    // Lote 31 (D22): sem devolução nova — o total é o já devolvido.
    const total = t.devolvidoAntes;
    const desc = Math.max(0, centavos(caucao) - centavos(total)) / 100;
    const n = t.encerramento.nDevolucoes;
    return {
      ...comum,
      quadro: [
        ...base,
        ["Caução depositada", brl(caucao)],
        ["Total devolvido", `${brl(total)}, em ${n} ${n === 1 ? "devolução" : "devoluções"}`],
        ["Descontos", valorDosDescontos(desc)],
        ["Encerrada em", dataBR(t.encerramento.data)],
        ...linhaDasChaves(d),
      ],
      corpo: [
        ...origem(desc),
        `${d.locador.nome} declara ter devolvido a ${d.locatario.nome} o total de ${brl(total)} referente à caução do contrato ${d.contratoRef}, ${desc > 0 ? `com descontos de ${brl(desc)}` : "sem descontos"}, em devoluções já confirmadas. O encerramento não teve devolução nova.`,
        `Encerramento: ${t.encerramento.linha}`,
        fecho,
      ],
    };
  }

  const total = (centavos(t.devolvidoAntes) + centavos(d.valor)) / 100;
  const pelaPlataforma = !!d.confirmacao && !d.confirmacao.startsWith("pelo morador");
  const confirmado: [string, string] = [pelaPlataforma ? "Confirmada em" : "Confirmado pelo locatário em", dataBR(d.confirmadoEm)];
  const topo: [string, string][] = [
    ["Caução depositada", brl(caucao)],
    ["Já devolvido antes desta devolução", brl(t.devolvidoAntes)],
    ["Devolvido agora", brl(d.valor)],
    ["Total devolvido", brl(total)],
  ];
  const confirmacao = d.confirmacao ? [`Confirmação: ${d.confirmacao}`] : [];

  if (formaDoTermoDosItens({ valorDevido: t.valorDevido, totalDevolvido: total }) === "parcial") {
    const aberto = emAbertoDoTermo({ caucao, valorDevido: t.valorDevido, totalDevolvido: total });
    return {
      ...comum,
      quadro: [...base, ...topo, ["Em aberto", `${brl(aberto.valor)} (${aberto.ajuda})`], ["Devolvido em", quando], confirmado],
      corpo: [
        `${d.locador.nome} declara ter devolvido a ${d.locatario.nome} o valor de ${brl(d.valor)}, referente a parte da caução do contrato ${d.contratoRef}.`,
        ...confirmacao,
        "Este termo registra uma devolução parcial: a caução deste contrato continua em aberto.",
      ],
    };
  }

  // O final: o único que escreve "Descontos" (caução − total devolvido), com a origem; o fecho é o de hoje.
  const desc = Math.max(0, centavos(caucao) - centavos(total)) / 100;
  return {
    ...comum,
    quadro: [...base, ...topo, ["Descontos", valorDosDescontos(desc)], ["Devolvido em", quando], confirmado, ...linhaDasChaves(d)],
    corpo: [
      ...origem(desc),
      `${d.locador.nome} declara ter devolvido a ${d.locatario.nome} o total de ${brl(total)} referente à caução do contrato ${d.contratoRef}, ${desc > 0 ? `com descontos de ${brl(desc)}` : "sem descontos"}.`,
      ...confirmacao,
      pelaPlataforma ? fecho : `O locatário confirmou o recebimento na plataforma. ${fecho}`,
    ],
  };
}

/**
 * Endereço do imóvel no documento: exato + bairro + cidade/UF ("Rua X, 1.245, Apto 302, Santa Mônica, Uberlândia/MG").
 * O bairro vem de properties.address (o campo "bairro" do anúncio); sem nada, o título do anúncio.
 */
export function enderecoDoDocumento(p: { exact_address?: string | null; address?: string | null; city?: string | null; state?: string | null; title?: string | null }): string {
  const limpo = (x: string | null | undefined) => (x ?? "").replace(/\s+/g, " ").trim();
  const exato = limpo(p.exact_address);
  const bairro = limpo(p.address);
  const cidade = [limpo(p.city), limpo(p.state).toUpperCase()].filter(Boolean).join("/");
  const partes = [exato, bairro && !exato.toLowerCase().includes(bairro.toLowerCase()) ? bairro : "", cidade].filter(Boolean);
  return partes.join(", ") || limpo(p.title) || "Imóvel";
}

/** Todo o texto do documento numa string (para testes e para o hash do conteúdo). */
export function textoDocumento(c: ConteudoDocumento): string {
  const cab = c.cabecalho;
  const topo = cab ? [cab.emissor?.nome, cab.emissor?.linha, cab.numero, cab.registro, `Emitido em ${cab.emitidoEm}`].filter((x): x is string => !!x) : [];
  return [...topo, c.titulo, c.subtitulo, ...c.quadro.map(([a, b]) => `${a}: ${b}`), ...c.corpo, ...c.rodape, ...(cab ? [cab.conferir] : [])].join("\n");
}

/** Nenhum documento pode levar e-mail ou telefone. */
export function temContato(texto: string): boolean {
  // Primeiro sai o que a PRÓPRIA plataforma escreve e é sorteado ou sequencial: a URL de conferência (32 hex — um
  // código como "…12345678…" casava com o padrão de telefone e a emissão abortava ao acaso), o número do documento
  // (REC-2026-000004) e a referência do contrato (CT-1A2B3C4D). Assim a trava só depende do que veio das pessoas.
  texto = texto
    .replace(/(?:https?:\/\/[^\s]*)?\/conferir\/[0-9a-f]{32}/gi, "")
    .replace(/\/conferir com o código [0-9a-f]{32}/gi, "")
    .replace(/\b[A-Z]{3}-\d{4}-\d{6}\b/g, "")
    .replace(/\bCT-[0-9A-F]{8}\b/g, "");
  if (/[^\s@/]+@[^\s@]+\.[a-z]{2,}/i.test(texto)) return true;
  // Antes de procurar telefone, tira o que não é telefone: CPF/CNPJ (com OU sem máscara — um CPF de 11 dígitos
  // casava com o padrão de celular e o recibo nunca saía; jornada de assinatura, 19/10), valores, datas e números
  // de documento. Só sai a sequência de dígitos que é um CPF/CNPJ VÁLIDO: um celular de 11 dígitos continua pego.
  const semDocumentos = texto
    .replace(/\d{3}\.\d{3}\.\d{3}-\d{2}|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/g, "")
    .replace(/\b\d{11}\b|\b\d{14}\b/g, (m) => (cpfValido(m) || cnpjValido(m) ? "" : m));
  return /(?:\(?\d{2}\)?\s?)?9?\d{4}[-\s]?\d{4}\b/.test(
    semDocumentos.replace(/R\$\s?[\d.,]+|\d{2}\/\d{2}\/\d{4}|\d{4}-\d{2}-\d{2}|[A-Z]{3}-\d{4}-\d{6}/g, ""),
  );
}

/** Número provisório da checagem de contato: a trava roda ANTES de reservar o definitivo (falha não queima número). */
export const NUMERO_PROVISORIO = "XXX-0000-000000";

/** Código de conferência: 32 hex (128 bits). */
export const CODIGO_RE = /^[0-9a-f]{32}$/;
