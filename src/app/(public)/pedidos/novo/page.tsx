"use client";

import { urlEntrada } from "@/lib/auth/entrada";
import { rolarParaVer } from "@/lib/rolar-para-ver";
import { Suspense, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, Info, Loader2, Minus, Plus, Check, PawPrint, Baby, X } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { AvisoAntigolpe } from "@/components/seguranca/aviso-antigolpe";
import { CampoData } from "@/components/ui/campo-data";
import { CampoReais } from "@/components/ui/campo-reais";
import { MOTIVOS, isMotivo, contemContato, CONTATO_AVISO, MAX_PEDIDOS_ATIVOS, PRAZO_MAX_MESES } from "@/lib/pedidos/pedidos";
import { ESCOLHA_VAZIA, MOTIVOS_POR_PEDIDO, MOTIVO_SAUDE, PREFIRO_NAO_DIZER, alternarMotivo, escolhaCheia, pedeAutorizacaoDeSaude, textoMotivosNaRevisao, type EscolhaMotivos } from "@/lib/pedidos/motivos-pedido";
import { TEXTO_AVISOS_PUBLICADO, TEXTO_O_QUE_ACONTECE, resumoDoPedido } from "@/lib/pedidos/vida-pedido";
import { PASSO_COMECO, PASSO_REVER, TOTAL_PASSOS, ativasPrimeiro, avisoSemTravar, cidadeComEstado, erroDoPasso, periodoCurto, quemVaiTexto, rotuloSaida, NOTA_O_QUE_VEEM } from "@/lib/pedidos/passos-pedido";
import { listarCidadesAtivas } from "@/lib/cidades-liberadas/actions";
import { BAIRROS_MAX, NECESSIDADES, PORTES_PET_PEDIDO, QUALQUER_BAIRRO, QUARTOS_OPCOES, dataPedidoBR, expiraEmPedido, limparBairro, TEXTO_TOLERANCIA_TETO } from "@/lib/pedidos/campos";
import { CHAVE_ULTIMA_BUSCA, CHAVE_ULTIMO_MOTIVO, ultimaBuscaParaPedido } from "@/lib/marcas/regra";
import { MUNICIPIOS } from "@/lib/municipios";
import { ConviteCidade } from "@/components/cidades/convite-cidade";
import {
  APRESENTACAO_MAX,
  buscarCidades,
  fraseContador,
  lerCidadeUf,
  rotuloCidade,
  soDigitos,
} from "@/lib/pedidos/formulario";
import { chaveSmsLigada, criarPedido, editarPedido, getMeuPedido } from "@/lib/data/pedidos-actions";
import { contarImoveisQueCombinam } from "@/lib/data/pedido-contador-actions";
import { avisoConfirmacao, ROTA_CONFIRMAR_CONTATO, tituloFaltaConfirmar } from "@/lib/pedidos/confirmacao";
import type { ResultadoContador } from "@/lib/pedidos/contador";
import type { ImovelCompativel } from "@/lib/pedidos/compatibilidade";
import { registrarEvento } from "@/lib/eventos/registrar";
import { useAuthStore } from "@/lib/store";
import { cn, formatBRL, hojeBR } from "@/lib/utils";
import { CampoDestino, type DestinoChip } from "@/components/busca/campo-destino";
import { CHIPS_INTERNET } from "@/lib/busca/filtro-internet";
import type { EstadoDestino } from "@/lib/busca/destino-busca";
import type { ModoRota } from "@/lib/rotas/tempo";
import { semQuedaDeRede } from "@/lib/erro-de-rede";
import { PRE_LANCAMENTO } from "@/lib/flags";
import { avisoPedidoPreLancamento } from "@/lib/pedidos/pre-lancamento";
import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";

/** I4: em pré-lançamento, o pedido avisa que ainda há poucos proprietários (a chave é a mesma do aviso do site). */
const avisoPreLancamento = avisoPedidoPreLancamento(PRE_LANCAMENTO);

/** Um só estilo para todos os campos do formulário: 48 px de altura (prompt 12). */
const CAMPO =
  "h-12 w-full rounded-xl border border-line bg-white px-4 text-sm text-ink outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15";

/** E1418 conformidade (mockup, .field): o campo é um cartão com o rótulo dentro, em maiúsculas pequenas. Pela regra da
 * casa (Prompt 45) o 700/800 do mockup fica 600 e a caixa alta não leva espaçamento. */
const CARTAO_CAMPO =
  "relative block rounded-xl border border-line bg-white px-3 py-3 transition focus-within:border-forest focus-within:ring-2 focus-within:ring-forest/15";
const ROTULO_NO_CARTAO = "block text-[11.5px] font-semibold uppercase text-muted";
/** O controlo dentro do cartão: sem borda própria, o valor em destaque (.fv). */
const VALOR_NO_CARTAO =
  "mt-1 block h-7 w-full min-w-0 appearance-none border-0 bg-transparent p-0 text-[15.5px] font-semibold text-ink outline-none placeholder:font-medium placeholder:text-muted";

/** E1418 F1, o começo (mockup pedido-moradia, tela 1). */
const COMECO: [string, string][] = [
  ["Diga", "Cidade, datas e até quanto pode pagar."],
  ["Publique", "O pedido entra no mural dos proprietários."],
  ["Receba", "As respostas chegam em Pedidos e Mensagens."],
];

/**
 * /pedidos/novo — o inquilino publica o que precisa (housing request reverso).
 * Prompt 12: imagem fixa à esquerda (45%) com título, texto e os 3 passos; formulário à direita (55%), em fundo
 * branco, alinhado ao topo, sem cartão flutuante. No celular, uma faixa de 200 px com o título e o formulário logo
 * abaixo.
 */
export default function NovoPedidoPage() {
  return (
    <Suspense fallback={<CascaPedido />}>
      <CascaComBusca />
    </Suspense>
  );
}

/** E1418 F2: "10/12 a 10/04 · 4 meses" (a mesma regra de "O meu pedido"). */
function periodoNoAr(dataInicio: string, prazoMeses: number): string {
  return dataInicio ? resumoDoPedido({ cidade: "", data_inicio: dataInicio, prazo_meses: prazoMeses, orcamento_mensal: 0, qtd_ocupantes: 1 }).periodo : "";
}

/** E1391 D11: a edição (?editar=) não repete o herói de marketing — a casca lê a query. */
function CascaComBusca() {
  return <CascaPedido />;
}

/**
 * E1418 conformidade (mockup pedido-moradia, telas 1 a 5, 12/12/2026): sem herói. A faixa verde com foto e os 3 passos
 * ao lado saem; a página abre no «← Voltar» e no título do passo, numa coluna só.
 */
function CascaPedido() {
  return (
    <div className="bg-white">
      <div className="min-w-0 px-4 pb-12 pt-4 sm:px-8 lg:pb-16 lg:pt-8">
        <div className="mx-auto w-full max-w-[600px] lg:max-w-[1048px]">
          <Suspense fallback={<div className="min-h-[40rem]" aria-busy="true" />}>
            <PedidoForm />
          </Suspense>

          <footer className="mt-12 border-t border-line pt-4 text-xs text-muted" data-testid="pedido-rodape-legal">
            <p className="flex items-start gap-2">
              <ShieldCheck className="mt-1 h-4 w-4 shrink-0 text-sage" aria-hidden />
              <span>
                Toda a conversa acontece pela plataforma — é o que fica registrado. A Viva Nomads conecta e documenta; não
                é locadora, fiadora nem intermediária de pagamento.{" "}
                <Link href="/como-funciona" className="font-medium text-forest underline underline-offset-2">
                  Como a Viva funciona
                </Link>
              </span>
            </p>
          </footer>
        </div>
      </div>
    </div>
  );
}

/** Título pequeno de cada grupo do formulário (ONDE E QUANDO, QUEM VAI MORAR, O IMÓVEL, VALOR E MOTIVO). */

/** Pedido salvo guarda o id do destino; os chips usam o slug. */
function slugDoDestinoEstado(slugOuId: string, destinos: { id: string; slug: string }[]): string {
  return slugOuId.startsWith("id:") ? (destinos.find((d) => d.id === slugOuId.slice(3))?.slug ?? slugOuId) : slugOuId;
}

function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0 space-y-4">
      <legend className="mb-3 text-xs font-semibold text-muted">{titulo}</legend>
      {children}
    </fieldset>
  );
}

function CartaoCampo({ rotulo, htmlFor, children }: { rotulo: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className={CARTAO_CAMPO} data-cartao-campo>
      <label htmlFor={htmlFor} className={ROTULO_NO_CARTAO}>
        {rotulo}
      </label>
      {children}
    </div>
  );
}

function Rotulo({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-2 block text-sm font-medium text-ink">
      {children}
    </label>
  );
}

/** Rótulo inicial do campo de cidade a partir da URL (?cidade=…&uf=…). */
function textoInicialCidade(cidade: string, uf: string): string {
  if (!cidade) return "";
  const r = lerCidadeUf(MUNICIPIOS, uf ? `${cidade} – ${uf}` : cidade);
  return r ? rotuloCidade(r.cidade, r.uf) : cidade;
}

function PedidoForm() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  // Pré-preenche com os parâmetros vindos da busca (Fase 4 — zero resultado →
  // pedido de moradia). URL como fonte da verdade; sem effect (evita re-render).
  const sp = useSearchParams();
  const inicioQ = sp.get("inicio") ?? "";
  const mesesQ = Number(sp.get("meses"));
  const ocupQ = Number(sp.get("adultos") || 0) + Number(sp.get("criancas") || 0);
  const orcQ = sp.get("orcamento") ?? "";

  // Cidade: um campo só, com sugestões de todo o Brasil; escolher grava cidade + UF.
  const [textoCidade, setTextoCidade] = useState(() =>
    textoInicialCidade(sp.get("cidade") ?? "", (sp.get("uf") ?? "").toUpperCase().slice(0, 2)),
  );
  const [cidadeUf, setCidadeUf] = useState(() => lerCidadeUf(MUNICIPIOS, textoCidade));
  const cidade = cidadeUf?.cidade ?? "";
  const uf = cidadeUf?.uf ?? "";
  const [dataInicio, setDataInicio] = useState(/^\d{4}-\d{2}-\d{2}$/.test(inicioQ) ? inicioQ : "");
  const [prazoMeses, setPrazoMeses] = useState(mesesQ >= 1 && mesesQ <= PRAZO_MAX_MESES ? mesesQ : PRAZO_MAX_MESES);
  const [orcamento, setOrcamento] = useState(/^\d+$/.test(orcQ) ? soDigitos(orcQ) : "");
  const [ocupantes, setOcupantes] = useState(ocupQ >= 1 ? ocupQ : 1);
  // E1418 F1: até 3 motivos, pela ordem de importância; partilha desligada; saúde só com autorização expressa.
  const [escolha, setEscolha] = useState<EscolhaMotivos>(ESCOLHA_VAZIA);
  const [partilhar, setPartilhar] = useState(false);
  const [autorizoSaude, setAutorizoSaude] = useState(false);
  const [apresentacao, setApresentacao] = useState("");
  const [pets, setPets] = useState(false);
  const [criancas, setCriancas] = useState(Number(sp.get("criancas") || 0) > 0);
  // Prompt 37: onde vai trabalhar ou estudar (padrão: ?destino= da busca, senão o local de trabalho salvo na conta).
  const destinoQ = sp.get("destino");
  const [destinoEstado, setDestinoEstado] = useState<EstadoDestino>({
    destino: destinoQ && /^[a-z0-9-]{2,60}$/.test(destinoQ) ? { slug: destinoQ } : null,
    modo: "carro",
    ate: 0,
  });
  const [destinosChips, setDestinosChips] = useState<(DestinoChip & { id: string })[]>([]);
  const [modosRota, setModosRota] = useState<ModoRota[]>(["carro", "a_pe", "bicicleta"]);
  // Prompt 30: bairros (até 3; nenhum = qualquer bairro), quartos mínimos, faixa de valor, necessidades e porte do pet.
  const [bairros, setBairros] = useState<string[]>([]);
  const [textoBairro, setTextoBairro] = useState("");
  const [quartosMin, setQuartosMin] = useState<number | null>(null);
  // Prompt 57 fase 2: "internet medida a partir de" (padrão: ?internet= da busca).
  const [internetMin, setInternetMin] = useState<number | null>(() => {
    const v = Number(sp.get("internet"));
    return (CHIPS_INTERNET as readonly number[]).includes(v) ? v : null;
  });
  const [orcamentoMin, setOrcamentoMin] = useState("");
  const [necessidades, setNecessidades] = useState<string[]>([]);
  const [portePet, setPortePet] = useState<string>("");
  // Editar (Prompt 30, item 4): /pedidos/novo?editar=<id> carrega o pedido e salva com editarPedido.
  const editarId = sp.get("editar");
  // E1418 F2: "Pedir de novo" (?de=<id>) abre um pedido NOVO com os dados de um pedido meu (o expirado); com rever=1 vai
  // direto à revisão, sem rever=1 começa nas datas. Publica com criarPedido (o pedido de origem não muda).
  const deId = editarId ? null : sp.get("de");
  const fonteId = editarId ?? deId;
  // E1418 F1: o formulário em passos (o começo, onde e quando, quanto e quem vai, os motivos, rever). A edição começa no passo 1.
  const [passo, setPasso] = useState(editarId ? 1 : deId ? (sp.get("rever") === "1" ? PASSO_REVER : 1) : PASSO_COMECO);
  const [maisDetalhesAberto, setMaisDetalhesAberto] = useState(Boolean(fonteId));
  const [ativas, setAtivas] = useState<{ cidade: string; uf: string }[]>([]);
  const tituloPasso = useRef<HTMLHeadingElement>(null);
  const passoMudou = useRef(false);
  useEffect(() => {
    // O foco vai para o título do passo novo (o leitor de tela anuncia); na primeira pintura, não.
    if (!passoMudou.current) return;
    if (!tituloPasso.current) return;
    tituloPasso.current.focus({ preventScroll: true });
    rolarParaVer(tituloPasso.current);
  }, [passo]);
  useEffect(() => {
    let vivo = true;
    listarCidadesAtivas()
      .then((l) => vivo && setAtivas(l))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, []);
  const [carregando, setCarregando] = useState(Boolean(fonteId));
  // Os textos acompanham a chave SMS_ATIVO (desligada: nunca pedimos o telefone para os donos verem).
  const [smsLigado, setSmsLigado] = useState(false);
  // Depois de publicar: quantos imóveis combinam AGORA (regra do banco).
  const [resultado, setResultado] = useState<{
    /** E1418 F2: o pedido publicado (o "Ver o meu pedido"). */
    id?: string | null;
    compativeis: number;
    sugestao: string | null;
    imoveis: ImovelCompativel[];
    chegaAosDonos: boolean;
    falta: ("e-mail" | "telefone")[];
  } | null>(null);
  // E1391 (D3): ao publicar, o formulário longo dá lugar à confirmação curta — a vista vai para ela (antes ficava no
  // rodapé) e o foco vai para o título, para o leitor de tela o anunciar.
  const confirmacao = useRef<HTMLDivElement>(null);
  const tituloConfirmacao = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!resultado || !confirmacao.current) return;
    rolarParaVer(confirmacao.current);
    tituloConfirmacao.current?.focus({ preventScroll: true });
  }, [resultado]);
  // Contador ao vivo (ordem 8dca1437): a resposta guarda a chave dos campos que a geraram,
  // então só vale enquanto os campos não mudam (sem precisar zerar estado dentro do effect).
  const [contagem, setContagem] = useState<{ chave: string; r: ResultadoContador } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  // Achado 71: a leitura do pedido em edição falhou — nada de formulário vazio que salvaria por cima.
  const [leituraFalhou, setLeituraFalhou] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const [enviando, setEnviando] = useState(false);

  // Pré-preenchimento (ordem 8302024d): o que a última busca e o último pedido deixaram no aparelho.
  // Só entra no que a pessoa ainda não preencheu e que a URL não trouxe; tudo segue editável.
  useEffect(() => {
    try {
      const b = ultimaBuscaParaPedido(window.localStorage.getItem(CHAVE_ULTIMA_BUSCA), hojeBR());
      /* eslint-disable react-hooks/set-state-in-effect -- lê o localStorage só no navegador (SSR não tem) */
      if (b.pessoas && !ocupQ) setOcupantes(b.pessoas);
      // E1454 fatia 3 (adenda): o motivo não vem marcado de outro pedido — só vai se a pessoa o escolher NESTE pedido.
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {
      /* localStorage bloqueado: segue sem pré-preencher */
    }
  }, [ocupQ]);

  useEffect(() => {
    let vivo = true;
    chaveSmsLigada()
      .then((l) => {
        if (vivo) setSmsLigado(l);
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    if (!fonteId) return;
    let vivo = true;
    getMeuPedido(fonteId)
      .then((p) => {
        if (!vivo) return;
        setCarregando(false);
        if (!p) {
          setErro(editarId ? "Este pedido não pode mais ser editado." : "Não foi possível abrir o pedido anterior. Preencha um pedido novo.");
          return;
        }
        const c = String(p.cidade ?? "");
        const u = String(p.uf ?? "");
        setTextoCidade(rotuloCidade(c, u));
        setCidadeUf(c && u ? { cidade: c, uf: u } : null);
        setDataInicio(String(p.data_inicio ?? ""));
        setPrazoMeses(Number(p.prazo_meses) || 1);
        setOrcamento(soDigitos(String(Math.round(Number(p.orcamento_mensal) || 0))));
        setOrcamentoMin(p.orcamento_min == null ? "" : soDigitos(String(Math.round(Number(p.orcamento_min)))));
        setOcupantes(Number(p.qtd_ocupantes) || 1);
        setEscolha({ motivos: ((p.motivos as string[] | null) ?? []).filter(isMotivo).slice(0, MOTIVOS_POR_PEDIDO), prefiroNaoDizer: false });
        setPartilhar(p.motivos_partilhados === true);
        setAutorizoSaude(Boolean(p.saude_autorizada_em));
        setApresentacao(String(p.apresentacao ?? ""));
        setPets(p.pets === true);
        setCriancas(p.criancas === true);
        setPortePet(String(p.porte_pet ?? ""));
        setBairros(((p.bairros as string[] | null) ?? []).slice(0, BAIRROS_MAX));
        setQuartosMin(p.quartos_min == null ? null : Number(p.quartos_min));
        setInternetMin(p.internet_min_mbps == null ? null : Number(p.internet_min_mbps));
        setNecessidades((p.necessidades as string[] | null) ?? []);
        const d = p.destino as { destino_id?: string; rotulo: string; lat: number; lng: number; modo_preferido?: ModoRota; ate?: number } | null;
        if (d) setDestinoEstado({ destino: d.destino_id ? { slug: `id:${d.destino_id}` } : { lat: d.lat, lng: d.lng, rot: d.rotulo }, modo: d.modo_preferido ?? "carro", ate: d.ate ?? 0 });
      })
      .catch(() => {
        if (!vivo) return;
        setCarregando(false);
        setLeituraFalhou(true);
      });
    return () => {
      vivo = false;
    };
  }, [fonteId, editarId, tentativa]);

  useEffect(() => {
    let vivo = true;
    fetch("/api/destinos")
      .then((r) => r.json())
      .then((j: { destinos?: (DestinoChip & { id: string })[]; modos?: ModoRota[] }) => {
        if (!vivo) return;
        setDestinosChips(j.destinos ?? []);
        if (j.modos?.length) setModosRota(j.modos);
      })
      .catch(() => undefined);
    if (!editarId && !destinoQ)
      fetch("/api/conta/local-trabalho")
        .then((r) => (r.status === 200 ? r.json() : null))
        .then((j: { estado?: EstadoDestino | null } | null) => {
          if (vivo && j?.estado?.destino) setDestinoEstado(j.estado);
        })
        .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [editarId, destinoQ]);

  function adicionarBairro() {
    const b = limparBairro(textoBairro);
    if (!b) return;
    setBairros((atual) => (atual.length >= BAIRROS_MAX || atual.some((x) => x.toLowerCase() === b.toLowerCase()) ? atual : [...atual, b]));
    setTextoBairro("");
  }

  // E1454 fatia 3 (adenda): o motivo do perfil já não pré-preenche o pedido. O motivo só viaja para o proprietário se a
  // pessoa o escolher neste pedido (o campo começa em "Selecione").

  const orcamentoNum = Number(orcamento) || 0;
  const chaveContagem = [cidade, uf, dataInicio, prazoMeses, orcamentoNum, ocupantes, pets, criancas].join("|");
  const contagemPronta = Boolean(cidade && uf && dataInicio && orcamentoNum > 0);
  useEffect(() => {
    if (!contagemPronta) return;
    let vivo = true;
    const t = setTimeout(() => {
      contarImoveisQueCombinam({
        cidade,
        uf,
        dataInicio,
        prazoMeses,
        orcamentoMensal: orcamentoNum,
        qtdOcupantes: ocupantes,
        pets,
        criancas,
      })
        .then((r) => {
          if (vivo && r) setContagem({ chave: chaveContagem, r });
        })
        .catch(() => {});
    }, 600);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [contagemPronta, chaveContagem, cidade, uf, dataInicio, prazoMeses, orcamentoNum, ocupantes, pets, criancas]);
  const contagemAtual = contagem && contagem.chave === chaveContagem ? contagem.r : null;

  // Eco do filtro anti-contato no cliente (o servidor é a fonte da verdade).
  const contatoNoTexto = apresentacao.length > 0 && contemContato(apresentacao);

  function irPara(p: number) {
    setErro(null);
    passoMudou.current = true;
    setPasso(p);
  }

  /** "Continuar": o passo só avança com o que é obrigatório nele (cidade e data; orçamento). */
  function continuar() {
    const falta = erroDoPasso(passo, camposObrigatorios);
    if (falta) {
      setErro(falta);
      return;
    }
    if (passo === 2 && contatoNoTexto) {
      setErro(CONTATO_AVISO);
      return;
    }
    irPara(passo + 1);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    // Enter num campo dos passos de preencher = Continuar (só a revisão publica).
    if (passo !== PASSO_REVER) {
      if (passo !== PASSO_COMECO && passo !== 3) continuar();
      return;
    }
    setErro(null);
    const falta = erroDoPasso(PASSO_REVER, camposObrigatorios);
    if (falta) {
      setErro(falta);
      return;
    }
    if (contatoNoTexto) {
      setErro(CONTATO_AVISO);
      return;
    }
    if (!cidade || !uf) {
      setErro("Escolha a cidade na lista de sugestões.");
      return;
    }
    // Deslogado: entra com o código por e-mail e volta para cá com o que já preencheu.
    if (!user) {
      const volta = `/pedidos/novo?${new URLSearchParams({
        cidade,
        uf,
        ...(dataInicio ? { inicio: dataInicio } : {}),
        meses: String(prazoMeses),
        ...(orcamento ? { orcamento } : {}),
        adultos: String(ocupantes),
      }).toString()}`;
      router.push(urlEntrada("pedido", volta));
      return;
    }
    const dados = {
      cidade,
      uf: uf || undefined,
      dataInicio,
      prazoMeses,
      orcamentoMensal: Number(orcamento) || 0,
      orcamentoMin: Number(orcamentoMin) || null,
      qtdOcupantes: ocupantes,
      motivos: escolha.motivos,
      partilharMotivos: partilhar,
      autorizoSaude: pedeAutorizacaoDeSaude(escolha.motivos, partilhar) && autorizoSaude,
      apresentacao: apresentacao || undefined,
      pets,
      criancas,
      portePet: pets && portePet ? portePet : null,
      bairros: [...bairros, ...(limparBairro(textoBairro) && bairros.length < BAIRROS_MAX ? [limparBairro(textoBairro)] : [])],
      quartosMin,
      necessidades,
      internetMinMbps: internetMin,
      destino: !destinoEstado.destino
        ? null
        : "slug" in destinoEstado.destino
          ? { destinoSlug: slugDoDestinoEstado(destinoEstado.destino.slug, destinosChips), modo: destinoEstado.modo, ate: destinoEstado.ate || undefined }
          : { lat: destinoEstado.destino.lat, lng: destinoEstado.destino.lng, rotulo: destinoEstado.destino.rot, modo: destinoEstado.modo, ate: destinoEstado.ate || undefined },
    };
    setEnviando(true);
    if (editarId) {
      const r = await semQuedaDeRede(editarPedido(editarId, dados));
      setEnviando(false);
      if (r.ok) router.push("/dashboard/pedidos?editado=1");
      else setErro(r.error ?? "Não foi possível salvar o pedido.");
      return;
    }
    const res = await semQuedaDeRede(criarPedido(dados));
    setEnviando(false);
    if (res.ok) {
      registrarEvento("publicar_pedido", { cidade });
      try {
        if (escolha.motivos[0]) window.localStorage.setItem(CHAVE_ULTIMO_MOTIVO, escolha.motivos[0]);
      } catch {
        /* localStorage bloqueado: segue sem guardar */
      }
      setResultado({
        id: res.id ?? null,
        compativeis: res.compativeis ?? 0,
        sugestao: res.sugestao ?? null,
        imoveis: res.imoveis ?? [],
        chegaAosDonos: res.chegaAosDonos ?? false,
        falta: res.falta ?? [],
      });
      if (typeof res.smsLigado === "boolean") setSmsLigado(res.smsLigado);
    } else {
      setErro(res.error ?? "Não foi possível publicar o pedido.");
    }
  }

  if (resultado) {
    const n = resultado.compativeis;
    return (
      <div role="status" aria-live="polite" ref={confirmacao} data-testid="pedido-confirmacao">
        {/* E1374 fornada 2: o desenho da família (o envelope com o visto). */}
        <IlustracaoViva nome="confirmado" className="h-24 w-32" />
        <h2 ref={tituloConfirmacao} tabIndex={-1} className="mt-4 font-title text-2xl font-semibold text-ink outline-none">
          Pedido no ar
        </h2>
        {/* E1418 F2 (mockup, tela 6): o resumo, o estado no mural e o modelo de avisos E1415 (não se redecide). */}
        <p className="mt-1 text-sm text-muted" data-testid="pedido-no-ar-resumo">
          {cidade} · {periodoNoAr(dataInicio, prazoMeses)} · até {formatBRL(orcamentoNum)}.
        </p>
        <p className="mt-3 inline-flex rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-ink" data-testid="pedido-no-ar-estado">
          Ativo · no mural dos proprietários
        </p>
        {resultado.chegaAosDonos && (
          <p className="mt-3 text-sm text-ink" data-testid="pedido-no-ar-avisos">
            {TEXTO_AVISOS_PUBLICADO}
          </p>
        )}
        {!resultado.chegaAosDonos && (
          <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900" data-testid="pedido-falta-confirmar">
            <strong>{tituloFaltaConfirmar(resultado.falta.length ? resultado.falta : ["e-mail"])}</strong> {avisoConfirmacao(smsLigado)}{" "}
            <Link href={ROTA_CONFIRMAR_CONTATO} className="font-medium underline">
              Confirmar agora
            </Link>
          </p>
        )}
        {n > 0 ? (
          <p className="mt-3 rounded-xl bg-sage-100 px-4 py-3 text-sm text-forest">
            <strong>
              {n} {n === 1 ? "imóvel compatível" : "imóveis compatíveis"} agora
            </strong>{" "}
            {resultado.chegaAosDonos
              ? `— ${n === 1 ? "o proprietário foi avisado" : "os proprietários foram avisados"}. Quando alguém responder, você recebe um aviso; a conversa é pela plataforma.`
              : `— os proprietários só são avisados depois que você confirmar ${smsLigado ? "e-mail e telefone" : "o seu e-mail"}.`}
          </p>
        ) : (
          <div className="mt-3 space-y-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <p>
              <strong>Nenhum imóvel combina com tudo agora.</strong> Avisaremos você quando surgir um.
            </p>
            {resultado.sugestao && <p>{resultado.sugestao}</p>}
            <p>
              Para ajustar o valor, a data ou o prazo, edite o pedido em{" "}
              <Link href="/dashboard/pedidos" className="font-medium underline">
                Meus pedidos
              </Link>
              .
            </p>
          </div>
        )}
        {resultado.imoveis.length > 0 && (
          <ul className="mt-4 divide-y divide-line rounded-xl border border-line" data-testid="pedido-compativeis">
            {resultado.imoveis.map((i) => (
              <li key={i.id}>
                <Link
                  href={`/imoveis/${i.id}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-surface-2"
                >
                  <span className="min-w-0 truncate font-medium text-ink">{i.titulo}</span>
                  <span className="shrink-0 text-muted">{formatBRL(i.total)}/mês</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 rounded-xl border border-line bg-white px-4 py-3" data-testid="pedido-no-ar-depois">
          <p className="text-sm font-semibold text-ink">O que acontece agora</p>
          <p className="mt-1 text-sm text-ink">{TEXTO_O_QUE_ACONTECE}</p>
        </div>
        {/* E1418 conformidade, peça 3 (tela 6): o primário a toda a largura, depois o de contorno. */}
        <div className="mt-4 flex flex-col gap-3">
          <Button
            onClick={() => router.push(resultado.id ? `/dashboard/pedidos/${resultado.id}` : "/dashboard/pedidos")}
            className="w-full"
            data-testid="pedido-ver-o-meu"
          >
            Ver o meu pedido
          </Button>
          <ButtonLink
            href={`/buscar?${new URLSearchParams({ local: cidade }).toString()}`}
            variant="secondary"
            className="w-full"
            data-testid="pedido-ver-mapa"
          >
            Procurar casas enquanto espera
          </ButtonLink>
        </div>
      </div>
    );
  }

  if (fonteId && leituraFalhou) {
    return (
      <div className="rounded-xl border border-line p-4" role="alert" data-testid="pedido-leitura-falha">
        <p className="text-sm text-ink">Não foi possível abrir o seu pedido agora. Nada foi alterado.</p>
        <Button
          type="button"
          className="mt-3"
          onClick={() => {
            setLeituraFalhou(false);
            setCarregando(true);
            setTentativa((t) => t + 1);
          }}
          data-testid="pedido-leitura-tentar"
        >
          Tentar de novo
        </Button>
      </div>
    );
  }

  const camposObrigatorios = { cidadeEscolhida: Boolean(cidade && uf), dataInicio, orcamento: orcamentoNum };
  const primeiroPasso = fonteId ? 1 : PASSO_COMECO;
  const aviso = avisoSemTravar(contagemAtual ? contagemAtual.combinam : null, cidade);
  const pedeSaude = pedeAutorizacaoDeSaude(escolha.motivos, partilhar);
  const temSaude = escolha.motivos.includes(MOTIVO_SAUDE);
  const quartosRotulo = QUARTOS_OPCOES.find((q) => q.valor === quartosMin)?.rotulo ?? "Qualquer";
  const titulos: Record<number, { titulo: string; sub: string }> = {
    [PASSO_COMECO]: { titulo: "Pedir uma moradia", sub: "Diga o que procura. Os proprietários com casas que combinam recebem o seu pedido." },
    1: { titulo: "Onde e quando", sub: `Passo 1 de ${TOTAL_PASSOS}. A cidade, a entrada e a saída são obrigatórias.` },
    2: { titulo: "Quanto e quem vai", sub: `Passo 2 de ${TOTAL_PASSOS}.` },
    3: {
      titulo: "Os motivos da mudança",
      sub: `Passo 3 de ${TOTAL_PASSOS}. Escolha até ${MOTIVOS_POR_PEDIDO}, pela ordem de importância. É opcional e ajuda o proprietário a preparar a casa e a mostrar o que há perto de si.`,
    },
    [PASSO_REVER]: { titulo: "Rever o pedido", sub: "É isto que os proprietários vão ver." },
  };
  const t = titulos[passo];
  // E1418 conformidade (mockup …-desktop.html, d1): as linhas que o proprietário lê, as mesmas da revisão.
  const linhasQueVeem: [string, string][] = [
    ["Cidade", cidadeComEstado(cidade, uf)],
    ["Período", periodoCurto(dataInicio, prazoMeses)],
    ["Até quanto", orcamentoNum > 0 ? `${formatBRL(orcamentoNum)} por mês` : ""],
    ["Quem vai", quemVaiTexto({ ocupantes, criancas, pets, portePet })],
    ["Motivos", textoMotivosNaRevisao({ motivos: escolha.motivos, partilhar, prefiroNaoDizer: escolha.prefiroNaoDizer })],
  ];

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-12">
    <div className="min-w-0" data-testid="pedido-formulario" data-passo={passo}>
      {passo > primeiroPasso && (
        <button
          type="button"
          onClick={() => irPara(passo - 1)}
          className="area-de-toque-44 mb-3 text-sm font-medium text-forest underline-offset-2 hover:underline"
          data-testid="pedido-voltar"
        >
          ← Voltar
        </button>
      )}
      {/* E1418 conformidade (mockup, tela 1): o começo também abre no «← Voltar» (volta para onde a pessoa estava). */}
      {passo === PASSO_COMECO && (
        <button
          type="button"
          onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
          className="area-de-toque-44 mb-3 text-sm font-medium text-forest underline-offset-2 hover:underline"
          data-testid="pedido-voltar-comeco"
        >
          ← Voltar
        </button>
      )}
      {editarId && <p className="text-xs font-semibold text-muted">Editar seu pedido</p>}
      {/* Conformidade fina (01/11, mockup morador-pedir): o título do formulário em verde. */}
      <h2 ref={tituloPasso} tabIndex={-1} className="font-title text-2xl font-semibold text-forest outline-none md:text-[1.75rem]" data-testid="pedido-titulo-passo">
        {t.titulo}
      </h2>
      <p className="mt-1 text-sm text-muted">{t.sub}</p>
      {/* I4: o aviso de pré-lançamento fica na coluna do formulário, visível em todas as larguras (o painel lateral esconde o texto no celular). */}
      {/* E1391 D11: na edição o aviso de pré-lançamento não se repete (a pessoa já publicou e já o leu). */}
      {avisoPreLancamento && !editarId && (
        <p className="mt-3 flex gap-2 rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm text-ink" data-testid="pedido-aviso-pre-lancamento">
          <Info className="mt-1 h-4 w-4 shrink-0 text-forest" aria-hidden />
          <span>{avisoPreLancamento}</span>
        </p>
      )}
      {carregando && <p className="mt-4 text-sm text-muted" aria-busy="true">Carregando o pedido…</p>}

      <form onSubmit={submit} className="mt-6 space-y-8" noValidate>
        {passo === PASSO_COMECO && (
          <div className="space-y-6" data-testid="pedido-comeco">
            <ol className="space-y-3" data-testid="pedido-passos-comeco">
              {COMECO.map(([n, texto], i) => (
                <li key={n} className="flex items-start gap-3 text-sm text-ink">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-champagne text-xs font-semibold text-night">{i + 1}</span>
                  <span>
                    <strong>{n}</strong> {texto}
                  </span>
                </li>
              ))}
            </ol>
            <div className="rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm text-ink" data-testid="pedido-quem-ve">
              <p className="font-semibold">Quem vê o seu pedido</p>
              <p className="mt-1 text-muted">
                Os proprietários {cidade ? `de ${cidade}` : "da cidade"} com casas que combinam com o que pediu. Eles veem a cidade, as datas, o
                orçamento, quem vai e os detalhes que acrescentar. Não veem o seu telefone nem o seu e-mail.
              </p>
            </div>
            <div>
              <Button type="button" size="lg" className="h-[52px] w-full" onClick={() => irPara(1)} data-testid="pedido-comecar">
                Começar o pedido
              </Button>
              <p className="mt-2 text-[13px] text-muted">Leva dois minutos. Pode editar, pausar ou encerrar quando quiser, sem custo.</p>
            </div>
          </div>
        )}

        {passo === 1 && (
          <Grupo titulo="Onde e quando">
            <CampoCidade
              texto={textoCidade}
              ativas={ativas}
              onTexto={(tx) => {
                setTextoCidade(tx);
                setCidadeUf(lerCidadeUf(MUNICIPIOS, tx));
              }}
              onEscolher={(c) => {
                setTextoCidade(c.rotulo);
                setCidadeUf({ cidade: c.cidade, uf: c.uf });
              }}
              escolhida={Boolean(cidadeUf)}
            />
            <p className="text-[13px] text-muted" data-testid="pedido-homonimas">
              Se houver duas cidades com o mesmo nome, a Viva mostra a lista para escolher. Nunca adivinha o estado.
            </p>
            <ConviteCidade texto={textoCidade} />
            <CartaoCampo rotulo="Entrada" htmlFor="pedido-data">
              {/* Um seletor só, o calendário nativo, com o conserto do iPhone (Q3/Q8). */}
              <CampoData
                id="pedido-data"
                required
                value={dataInicio}
                min={hojeBR()}
                onChange={(e) => setDataInicio(e.target.value)}
                className={VALOR_NO_CARTAO}
                data-testid="pedido-data"
              />
            </CartaoCampo>
            {/* E1418 conformidade (mockup, tela 2): a duração escolhe-se na Saída, «10 de abril de 2027 · 4 meses». O pedido
                continua a guardar os meses (prazo_meses); a data é a conta da entrada. */}
            <CartaoCampo rotulo="Saída" htmlFor="pedido-prazo">
              <select id="pedido-prazo" value={prazoMeses} onChange={(e) => setPrazoMeses(Number(e.target.value))} className={VALOR_NO_CARTAO} data-testid="pedido-prazo">
                {Array.from({ length: PRAZO_MAX_MESES }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    {rotuloSaida(dataInicio, m)}
                  </option>
                ))}
              </select>
            </CartaoCampo>
            {/* E370: a regra de validade aparece desde o início; com a data de entrada, ganha o cálculo (a data em que expira). */}
            <p className="text-[13px] text-muted" data-testid="pedido-validade" data-calculada={dataInicio ? "1" : "0"}>
              {dataInicio ? (
                <>
                  Seu pedido fica no ar até <strong className="text-ink">{dataPedidoBR(expiraEmPedido(dataInicio, new Date().toISOString()))}</strong>{" "}
                  (30 dias depois de publicar e nunca antes da data de entrada). Você renova com um clique.
                </>
              ) : (
                <>
                  Seu pedido fica no ar por <strong className="text-ink">30 dias</strong> depois de publicar (e nunca antes da data de entrada). Você renova com um
                  clique. Ao escolher a entrada, mostramos a data exata.
                </>
              )}
            </p>
          </Grupo>
        )}

        {passo === 2 && (
          <>
            <Grupo titulo="Quanto">
              <div>
                <CartaoCampo rotulo="Até quanto por mês, tudo incluído" htmlFor="pedido-orcamento">
                  <span className="mt-1 flex items-center gap-1">
                    <span className="text-[15.5px] font-semibold text-ink" aria-hidden>
                      R$
                    </span>
                    <span className="min-w-0 flex-1">
                      <CampoReais
                        semPrefixo
                        id="pedido-orcamento"
                        value={orcamento === "" ? null : Number(orcamento)}
                        onChange={(v) => setOrcamento(v == null ? "" : String(Math.round(v)))}
                        placeholder="3.500"
                        className={cn(VALOR_NO_CARTAO, "mt-0")}
                        testid="pedido-orcamento"
                      />
                    </span>
                  </span>
                </CartaoCampo>
                <span className="mt-1 block text-[13px] text-muted">É o total do mês: aluguel, condomínio e contas fixas. Os proprietários só veem o total.</span>
                {/* E317: a tolerância do casamento, dita a quem publica. */}
                <span className="mt-1 block text-[13px] text-muted" data-testid="pedido-tolerancia-teto">
                  {TEXTO_TOLERANCIA_TETO}
                </span>
              </div>
            </Grupo>

            <Grupo titulo="Quem vai morar">
              <div>
                <Rotulo htmlFor="pedido-pessoas">Pessoas</Rotulo>
                <div className="flex h-12 w-full max-w-[220px] items-stretch overflow-hidden rounded-xl border border-line bg-white" data-testid="pedido-pessoas">
                  <button
                    type="button"
                    onClick={() => setOcupantes((n) => Math.max(1, n - 1))}
                    disabled={ocupantes <= 1}
                    aria-label="Menos uma pessoa"
                    className="grid w-12 shrink-0 place-items-center text-forest transition hover:bg-surface-2 disabled:text-muted disabled:opacity-50"
                  >
                    <Minus className="h-4 w-4" aria-hidden />
                  </button>
                  <input
                    id="pedido-pessoas"
                    type="number"
                    min={1}
                    inputMode="numeric"
                    value={ocupantes}
                    onChange={(e) => setOcupantes(Math.max(1, Math.min(20, Math.round(Number(e.target.value) || 1))))}
                    className="h-12 w-full min-w-0 border-x border-line bg-white text-center text-sm font-semibold text-ink outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                    aria-label="Quantas pessoas vão morar"
                  />
                  <button
                    type="button"
                    onClick={() => setOcupantes((n) => Math.min(20, n + 1))}
                    aria-label="Mais uma pessoa"
                    className="grid w-12 shrink-0 place-items-center text-forest transition hover:bg-surface-2"
                  >
                    <Plus className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              </div>
              {/* Só imóveis que aceitam entram como compatíveis. */}
              <div className="grid grid-cols-2 gap-3">
                <BotaoMarca ativo={pets} onClick={() => setPets((v) => !v)} icone={PawPrint} testid="pedido-pet">
                  Vou com pet
                </BotaoMarca>
                <BotaoMarca ativo={criancas} onClick={() => setCriancas((v) => !v)} icone={Baby} testid="pedido-criancas">
                  Vou com crianças
                </BotaoMarca>
              </div>
              {pets && (
                <div>
                  <Rotulo htmlFor="pedido-porte-pet">Porte do pet</Rotulo>
                  <select id="pedido-porte-pet" value={portePet} onChange={(e) => setPortePet(e.target.value)} className={cn(CAMPO, !portePet && "text-muted")} data-testid="pedido-porte-pet">
                    <option value="">Selecione</option>
                    {PORTES_PET_PEDIDO.map((p) => (
                      <option key={p.valor} value={p.valor}>
                        {p.rotulo}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <span className="mb-2 block text-sm font-medium text-ink" id="pedido-quartos-rotulo">Quartos (no mínimo)</span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-labelledby="pedido-quartos-rotulo" data-testid="pedido-quartos">
                  {QUARTOS_OPCOES.map((q) => (
                    <BotaoMarca key={q.valor} ativo={quartosMin === q.valor} onClick={() => setQuartosMin((a) => (a === q.valor ? null : q.valor))} icone={Plus} testid={`pedido-quartos-${q.valor}`}>
                      {q.rotulo}
                    </BotaoMarca>
                  ))}
                </div>
              </div>
            </Grupo>

            {/* E1418 F1: o que já existia e o mockup não mostra fica aqui, opcional e fechado por omissão. */}
            <details className="group rounded-xl border border-line px-4 py-3" data-testid="pedido-mais-detalhes" open={maisDetalhesAberto}>
              <summary
                className="area-de-toque-44 cursor-pointer text-sm font-medium text-ink"
                onClick={(e) => {
                  e.preventDefault();
                  setMaisDetalhesAberto((a) => !a);
                }}
              >
                Mais detalhes (opcional)
              </summary>
              <div className="mt-4 space-y-6">
                {/* E1418 conformidade: os bairros saem do passo 1 (o mockup não os mostra) e ficam aqui, opcionais. */}
              <div>
                <Rotulo htmlFor="pedido-bairro">Bairros preferidos (até {BAIRROS_MAX})</Rotulo>
                <div className="flex gap-2">
                  <input
                    id="pedido-bairro"
                    value={textoBairro}
                    onChange={(e) => setTextoBairro(e.target.value.slice(0, 60))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        adicionarBairro();
                      }
                    }}
                    placeholder={bairros.length >= BAIRROS_MAX ? "Limite de 3 bairros" : "Ex.: Santa Mônica"}
                    disabled={bairros.length >= BAIRROS_MAX}
                    className={cn(CAMPO, "min-w-0 flex-1")}
                    data-testid="pedido-bairro"
                  />
                  <Button type="button" variant="ghost" className="h-12 shrink-0" onClick={adicionarBairro} disabled={!textoBairro.trim() || bairros.length >= BAIRROS_MAX} data-testid="pedido-bairro-adicionar">
                    Adicionar
                  </Button>
                </div>
                <ul className="mt-2 flex flex-wrap gap-2" data-testid="pedido-bairros">
                  {bairros.length === 0 ? (
                    <li className="rounded-full bg-surface-2 px-3 py-1 text-xs text-muted">{QUALQUER_BAIRRO}</li>
                  ) : (
                    bairros.map((b) => (
                      <li key={b} className="inline-flex items-center gap-1 rounded-full bg-sage-100 px-3 py-1 text-xs font-medium text-forest">
                        {b}
                        <button type="button" aria-label={`Tirar ${b}`} onClick={() => setBairros((a) => a.filter((x) => x !== b))} className="rounded-full p-1 hover:bg-white">
                          <X className="h-3 w-3" aria-hidden />
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              </div>
                <div>
                  <Rotulo htmlFor="pedido-orcamento-min">Valor mensal mínimo (opcional)</Rotulo>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-muted" aria-hidden>
                      R$
                    </span>
                    <CampoReais
                      semPrefixo
                      id="pedido-orcamento-min"
                      value={orcamentoMin === "" ? null : Number(orcamentoMin)}
                      onChange={(v) => setOrcamentoMin(v == null ? "" : String(Math.round(v)))}
                      placeholder="2.000"
                      className={cn(CAMPO, "pl-12")}
                      testid="pedido-orcamento-min"
                    />
                  </div>
                </div>
                <div>
                  <span className="mb-2 block text-sm font-medium text-ink">Precisa de</span>
                  {/* Varredura 01/11: grade par — com número ímpar, a última opção ocupa a linha inteira. */}
                  <div className="grid grid-cols-2 gap-2" data-testid="pedido-necessidades">
                    {NECESSIDADES.map((n) => (
                      <BotaoMarca
                        key={n.valor}
                        ativo={necessidades.includes(n.valor)}
                        onClick={() => setNecessidades((a) => (a.includes(n.valor) ? a.filter((x) => x !== n.valor) : [...a, n.valor]))}
                        icone={Plus}
                        testid={`pedido-nec-${n.valor}`}
                        className="odd:last:col-span-2"
                      >
                        {n.rotulo}
                      </BotaoMarca>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="mb-2 block text-sm font-medium text-ink" id="pedido-internet-rotulo">Internet medida a partir de (opcional)</span>
                  <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-labelledby="pedido-internet-rotulo" data-testid="pedido-internet">
                    {CHIPS_INTERNET.map((v) => (
                      <BotaoMarca key={v} ativo={internetMin === v} onClick={() => setInternetMin((a) => (a === v ? null : v))} icone={Plus} testid={`pedido-internet-${v}`}>
                        {v} Mbps
                      </BotaoMarca>
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-muted">Só entram imóveis com a velocidade medida no local pelo proprietário.</p>
                </div>
                <div>
                  <span className="mb-2 block text-sm font-medium text-ink">Trabalho ou estudo</span>
                  <CampoDestino
                    destinos={destinosChips.filter((d) => !cidade || d.cidade.toLowerCase() === cidade.toLowerCase())}
                    modos={modosRota}
                    valor={{ ...destinoEstado, destino: destinoEstado.destino && "slug" in destinoEstado.destino ? { slug: slugDoDestinoEstado(destinoEstado.destino.slug, destinosChips) } : destinoEstado.destino }}
                    onChange={setDestinoEstado}
                  />
                  <p className="mt-2 text-xs text-muted">Opcional. O proprietário vê só “perto do …” e quantos minutos o imóvel dele fica — nunca o endereço que você digitar.</p>
                </div>
                <div>
                  <Rotulo htmlFor="pedido-apresentacao">Apresentação (opcional)</Rotulo>
                  <textarea
                    id="pedido-apresentacao"
                    rows={4}
                    maxLength={APRESENTACAO_MAX}
                    value={apresentacao}
                    onChange={(e) => setApresentacao(e.target.value.slice(0, APRESENTACAO_MAX))}
                    placeholder="Conte um pouco do seu perfil e do que procura. Não inclua telefone, e-mail ou apps de mensagem."
                    className={cn(
                      "w-full rounded-xl border bg-white px-4 py-3 text-sm text-ink outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/15",
                      contatoNoTexto ? "border-red-300" : "border-line",
                    )}
                  />
                  <div className="mt-1 flex items-start justify-between gap-3 text-[13px]">
                    <span className="min-w-0 text-red-600">
                      {contatoNoTexto && (
                        <span className="flex items-start gap-2">
                          <Info className="mt-1 h-3.5 w-3.5 shrink-0" aria-hidden /> {CONTATO_AVISO}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 tabular-nums text-muted" data-testid="pedido-apresentacao-contador">
                      {apresentacao.length}/{APRESENTACAO_MAX}
                    </span>
                  </div>
                </div>
              </div>
            </details>
          </>
        )}

        {passo === 3 && (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Motivos da mudança" data-testid="pedido-motivos">
              {MOTIVOS.map((m) => {
                const ordem = escolha.motivos.indexOf(m.key);
                const ativo = ordem >= 0;
                return (
                  <button
                    key={m.key}
                    type="button"
                    aria-pressed={ativo}
                    disabled={!ativo && escolhaCheia(escolha)}
                    onClick={() => setEscolha((e) => alternarMotivo(e, m.key))}
                    data-testid={`pedido-motivo-${m.key}`}
                    data-ordem={ativo ? ordem + 1 : undefined}
                    className={cn(
                      "inline-flex h-12 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors disabled:opacity-50",
                      ativo ? "border-forest bg-sage-100 text-forest" : "border-line bg-white text-ink hover:border-sage",
                    )}
                  >
                    {m.label}
                    {ativo && (
                      <span className="grid h-5 w-5 place-items-center rounded-full bg-forest text-xs font-semibold text-white" aria-label={`importância ${ordem + 1}`}>
                        {ordem + 1}
                      </span>
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                aria-pressed={escolha.prefiroNaoDizer}
                onClick={() => setEscolha((e) => alternarMotivo(e, PREFIRO_NAO_DIZER))}
                data-testid="pedido-motivo-prefiro-nao-dizer"
                className={cn(
                  "inline-flex h-12 items-center rounded-full border px-4 text-sm font-medium transition-colors",
                  escolha.prefiroNaoDizer ? "border-forest bg-sage-100 text-forest" : "border-line bg-white text-ink hover:border-sage",
                )}
              >
                Prefiro não dizer
              </button>
            </div>
            {escolhaCheia(escolha) && (
              <p className="text-[13px] text-muted" role="status" data-testid="pedido-motivos-cheio">
                Já tem {MOTIVOS_POR_PEDIDO}. Para trocar, tire um primeiro. O &quot;Prefiro não dizer&quot; conta como a sua resposta e não se mistura com os outros.
              </p>
            )}
            <div className="flex items-start justify-between gap-4 rounded-xl border border-line px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink" id="pedido-partilhar-rotulo">
                  Partilhar os motivos com os proprietários
                </p>
                <p className="mt-1 text-[13px] text-muted">Vem desligado. Se deixar desligado, eles não veem motivo nenhum.</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={partilhar}
                aria-labelledby="pedido-partilhar-rotulo"
                onClick={() => setPartilhar((p) => !p)}
                className="area-de-toque-44 shrink-0"
                data-testid="pedido-partilhar"
              >
                <span className={cn("flex h-6 w-11 items-center rounded-full p-1 transition-colors", partilhar ? "bg-forest" : "bg-line")}>
                  <span className={cn("h-4 w-4 rounded-full bg-white motion-safe:transition-transform", partilhar && "translate-x-5")} />
                </span>
              </button>
            </div>
            {temSaude && (
              <div className="rounded-xl bg-surface-2 px-4 py-3 text-[13px] text-ink" data-testid="pedido-saude">
                <p>Motivos de saúde pedem uma confirmação extra antes de serem partilhados, e só com a sua autorização expressa.</p>
                {pedeSaude && (
                  <label className="mt-2 flex items-start gap-2">
                    <input
                      type="checkbox"
                      checked={autorizoSaude}
                      onChange={(e) => setAutorizoSaude(e.target.checked)}
                      className="mt-1 h-4 w-4 shrink-0 accent-forest"
                      data-testid="pedido-autorizo-saude"
                    />
                    <span>Autorizo partilhar o motivo de saúde com os proprietários. Eles veem só “Saúde”, nunca um diagnóstico.</span>
                  </label>
                )}
              </div>
            )}
            <div className="flex flex-col gap-3">
              <Button type="button" size="lg" className="h-[52px] w-full" onClick={() => irPara(PASSO_REVER)} data-testid="pedido-rever">
                Rever o pedido
              </Button>
              <Button
                type="button"
                variant="tertiary"
                onClick={() => {
                  setEscolha(ESCOLHA_VAZIA);
                  setPartilhar(false);
                  setAutorizoSaude(false);
                  irPara(PASSO_REVER);
                }}
                data-testid="pedido-saltar"
              >
                Saltar este passo
              </Button>
            </div>
          </div>
        )}

        {passo === PASSO_REVER && (
          <dl className="divide-y divide-line rounded-xl border border-line" data-testid="pedido-revisao">
            {[...linhasQueVeem.slice(0, 4), ["Quartos", quartosRotulo], linhasQueVeem[4]].map(([rotulo, valor]) => (
              // E1418 conformidade (mockup, tela 5): a revisão é só a leitura; volta-se aos passos pelo «← Voltar».
              <div key={String(rotulo)} className="flex items-baseline justify-between gap-3 px-4 py-3 text-sm">
                <dt className="shrink-0 text-muted">{rotulo}</dt>
                <dd className="min-w-0 text-right font-semibold text-ink">{valor || "—"}</dd>
              </div>
            ))}
          </dl>
        )}

        {passo !== PASSO_COMECO && (
          <div className="space-y-3">
            <p
              role="status"
              aria-live="polite"
              data-testid="pedido-contador"
              data-combinam={contagemAtual ? contagemAtual.combinam : undefined}
              className={cn("min-h-5 text-sm", contagemAtual && contagemAtual.combinam > 0 ? "text-forest" : "text-muted")}
            >
              {contagemAtual ? fraseContador(contagemAtual.combinam) : null}
            </p>

            {passo === PASSO_REVER && aviso && (
              <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900" data-testid="pedido-aviso-sem-travar">
                {aviso}
              </p>
            )}

            {erro && (
              <p className="text-[13px] text-red-600" role="alert" data-testid="pedido-erro">
                {erro}{" "}
                {erro.startsWith("Entre") && (
                  <Link href="/auth" className="font-medium underline">
                    Entrar
                  </Link>
                )}
              </p>
            )}

            {(passo === 1 || passo === 2) && (
              <Button type="submit" size="lg" className="h-[52px] w-full" data-testid="pedido-continuar">
                Continuar
              </Button>
            )}

            {passo === PASSO_REVER && (
              <>
                <Button type="submit" variant="gold" size="lg" className="h-[52px] w-full" disabled={enviando || contatoNoTexto} data-testid="pedido-publicar">
                  {enviando ? (
                    <>
                      <Loader2 className="h-4 w-4 motion-safe:animate-spin" /> {editarId ? "Salvando…" : "Publicando…"}
                    </>
                  ) : editarId ? (
                    "Salvar alterações"
                  ) : (
                    "Publicar o pedido"
                  )}
                </Button>
                {!editarId && (
                  <p className="text-[13px] text-muted" data-testid="pedido-ao-publicar">
                    Ao publicar, os proprietários com casas que combinam são avisados no sino e no e-mail das 9h. Pode ter até {MAX_PEDIDOS_ATIVOS} pedidos
                    ativos.
                  </p>
                )}
                <p className="text-[13px] text-muted" data-testid="pedido-aviso-confirmacao">
                  {avisoConfirmacao(smsLigado)}
                </p>
                <AvisoAntigolpe variante="linha" antes={user ? null : "Ao publicar, você entra com um código enviado por e-mail."} />
              </>
            )}
            {user && (
              <p className="text-[13px]">
                <Link href="/dashboard/pedidos" className="area-de-toque-44 text-muted underline-offset-2 hover:text-ink hover:underline">
                  Ver meus pedidos
                </Link>
              </p>
            )}
          </div>
        )}
      </form>
    </div>
    {/* E1418 conformidade (mockup …-desktop.html, d1): no computador, a revisão vive ao lado do formulário. */}
    <aside className="hidden lg:block" aria-label="É isto que os proprietários veem">
      <div className="rounded-xl border border-line bg-white p-4" data-testid="pedido-o-que-veem">
        <h2 className="text-[15px] font-semibold text-ink">É isto que os proprietários veem</h2>
        <dl className="mt-2 divide-y divide-line">
          {linhasQueVeem.map(([rotulo, valor]) => (
            <div key={rotulo} className="flex items-baseline justify-between gap-3 py-2 text-sm">
              <dt className="shrink-0 text-muted">{rotulo}</dt>
              <dd className="min-w-0 text-right font-semibold text-ink">{valor || "—"}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-[12.5px] text-muted">{NOTA_O_QUE_VEEM}</p>
      </div>
    </aside>
    </div>
  );
}

/** Botão liga/desliga (pet, crianças) com a mesma altura dos campos. */
function BotaoMarca({
  ativo,
  onClick,
  icone: Icone,
  testid,
  children,
  className,
}: {
  ativo: boolean;
  onClick: () => void;
  icone: React.ComponentType<{ className?: string }>;
  testid: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      onClick={onClick}
      data-testid={testid}
      className={cn(
        "flex h-12 min-w-0 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors",
        ativo ? "border-forest bg-sage-100 text-forest" : "border-line bg-white text-ink hover:border-sage",
        className,
      )}
    >
      {ativo ? <Check className="h-4 w-4 shrink-0" aria-hidden /> : <Icone className="h-4 w-4 shrink-0 text-muted" />}
      <span className="line-clamp-2 min-w-0 text-center leading-tight">{children}</span>
    </button>
  );
}

/**
 * Cidade com autocomplete (prompt 12): um campo só, sugestões "Cidade – UF" de todo o Brasil (lista do IBGE).
 * Escolher na lista grava cidade + UF; o servidor confere de novo.
 */
function CampoCidade({
  texto,
  ativas,
  onTexto,
  onEscolher,
  escolhida,
}: {
  texto: string;
  ativas: readonly { cidade: string; uf: string }[];
  onTexto: (t: string) => void;
  onEscolher: (c: { cidade: string; uf: string; rotulo: string }) => void;
  escolhida: boolean;
}) {
  const id = useId();
  const listaId = `${id}-lista`;
  const [aberto, setAberto] = useState(false);
  const [ativo, setAtivo] = useState(0);
  // E1418 (cerca 4): as cidades activas da Viva primeiro e marcadas; as outras seguem (o convite cuida delas).
  const sugestoes = aberto && !escolhida ? ativasPrimeiro(buscarCidades(MUNICIPIOS, texto, 40), ativas, 8) : [];
  const mostrar = sugestoes.length > 0;

  function escolher(i: number) {
    const c = sugestoes[i];
    if (!c) return;
    onEscolher(c);
    setAberto(false);
  }

  return (
    <div className="relative">
      <CartaoCampo rotulo="Cidade" htmlFor={`${id}-campo`}>
      <input
        id={`${id}-campo`}
        role="combobox"
        aria-expanded={mostrar}
        aria-controls={listaId}
        aria-autocomplete="list"
        aria-activedescendant={mostrar ? `${id}-op-${ativo}` : undefined}
        autoComplete="off"
        required
        value={texto}
        placeholder="Comece a digitar a cidade"
        onChange={(e) => {
          onTexto(e.target.value);
          setAberto(true);
          setAtivo(0);
        }}
        onFocus={() => setAberto(true)}
        onBlur={() => setAberto(false)}
        onKeyDown={(e) => {
          if (!mostrar) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setAtivo((a) => Math.min(sugestoes.length - 1, a + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setAtivo((a) => Math.max(0, a - 1));
          } else if (e.key === "Enter") {
            e.preventDefault();
            escolher(ativo);
          } else if (e.key === "Escape") {
            setAberto(false);
          }
        }}
        className={cn(VALOR_NO_CARTAO, escolhida && "pr-8")}
        data-testid="pedido-cidade"
        data-cidade-escolhida={escolhida ? "1" : undefined}
      />
      {escolhida && <Check className="pointer-events-none absolute bottom-4 right-3.5 h-4 w-4 text-forest" aria-hidden />}
      </CartaoCampo>
      {mostrar && (
        <ul
          id={listaId}
          role="listbox"
          aria-label="Cidades"
          className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-xl border border-line bg-white py-1 shadow-flutuante"
        >
          {sugestoes.map((c, i) => (
            <li
              key={`${c.uf}-${c.cidade}`}
              id={`${id}-op-${i}`}
              role="option"
              aria-selected={i === ativo}
              // mousedown antes do blur do campo: a escolha não se perde.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => escolher(i)}
              onMouseEnter={() => setAtivo(i)}
              className={cn("cursor-pointer px-4 py-3 text-sm text-ink", i === ativo && "bg-sage-100")}
            >
              {c.cidade} <span className="text-muted">– {c.uf}</span>
              {c.ativa && <span className="ml-2 rounded-full bg-sage-100 px-2 py-1 text-xs font-medium text-forest">Na Viva</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
