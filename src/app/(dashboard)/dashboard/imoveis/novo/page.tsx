"use client";

import { novoDoStatus, statusDepoisDoEnvio, type NovoEnvio } from "@/lib/documento/vigente";
import { documentoPermiteEnviar } from "@/lib/central/documento-revisao";
import { formDeRegras, type RegrasPetsForm } from "@/components/anuncio/pets-regras-campos";
import { fichaCompleta, fichaVazia, normalizarFicha, type FichaDentro } from "@/lib/ficha-dentro/ficha-dentro";
import { RegrasCasaCampos, formDeRegrasCasa, payloadDeRegrasCasa, type RegrasCasaForm } from "@/components/anuncio/regras-casa-campos";
import { AVISO_TEXTO_MUDOU, aceiteParaRascunho, aceiteRestaurado, impressaoDoTexto } from "@/lib/anuncio/aceite-ia-rascunho";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { linkQualificacao } from "@/lib/qualificar-link";
import {
  ClipboardCheck,
  ArrowRight,
  Check,
} from "lucide-react";
import {
  createProperty,
  updateProperty,
  loadPropertyForEdit,
  getMyDocumentStatus,
  carregarQualificacao,
  saveQualification,
  saveDraftData,
  abrirRascunho,
  enderecoGravadoDoImovel,
  fichaDentroDoImovel,
  getLatestDraft,
  carregarLimitesNegociacao,
  salvarLimitesNegociacao,
  type DocumentStatus,
} from "@/lib/data/actions";
import { precoDaRegiao } from "@/lib/data/cadastro-actions";
import Link from "@/components/ui/link";
import { TEXTO_RASCUNHO_FECHADO, type MotivoRascunhoFechado } from "@/lib/anuncio/rascunho-nao-encontrado";
import { autosaveSemNadaAGravar, cliqueEhEscolha, conteudoDoRascunho, copiaLocalCarimbada, decisaoAutosave, formularioVazioNaoEDoRascunho, rascunhoAbertoSemDados, salvoAsDoRascunho } from "@/lib/anuncio/salvo-fantasma";
import { ANCORA_VIDEO_ASSISTENTE, MIN_DESCRICAO, prontidaoAnuncio } from "@/lib/anuncio/prontidao";
import { fatosDoRascunho } from "@/lib/anuncio/fatos-do-rascunho";
import { ERRO_CAMPO_ENDERECO, TESTID_CAMPO_ENDERECO, type EnderecoDoc } from "@/lib/documento/endereco-documento";
import { itensFaltantes } from "@/lib/conforto/regras";
import { NivelNoCadastro } from "@/components/niveis/nivel-cadastro";
import { entradaNivelDoCadastro } from "@/lib/data/nivel-cadastro-actions";
import type { ProvasDoRascunho } from "@/lib/anuncio/qualificacao-nivel";
import { EstruturaAcessibilidade } from "@/components/anuncio/estrutura-acessibilidade";
import { SugestoesDasFotos } from "@/components/niveis/sugestoes-fotos";
import { listarSugestoesFotos } from "@/lib/data/deteccao-actions";
import { CamposChacara, type ValorChacara } from "@/components/anuncio/campos-chacara";
import { ehChacara, faltaChacara, normalizarChacara } from "@/lib/anuncio/chacara";
import { temInternet, tipoInternetDoAnuncio } from "@/lib/anuncio/internet-imovel";
import { TEMPO_MAX_SUGESTAO_MS, camposParaUsarSugestao, descricaoFicaDaIa, textoDoModelo, tituloParaUsar } from "@/lib/anuncio/texto-sugerido";
import { ITENS_CONFORTO, VERSAO_CONFORTO } from "@/config/conforto-minimo";
import { copiaDoRascunho, semCercasDaCopia, type CopiaDe } from "@/lib/anuncio/copiar-anuncio";
import { CopiaAvisoTitulo, CopiaPadraoAConfirmar } from "@/components/anuncio/copia-avisos";
import { useConfortoSalvo } from "@/components/conforto/use-conforto-salvo";
import { confirmarConforto } from "@/lib/data/conforto-actions";
import { COMODIDADES_DA_QUALIFICACAO, aplicarRespostas, estadoDoRascunho, type EstadoQualificacao, type Respostas } from "@/lib/anuncio/qualificacao-conforto";
import { Qualificacao } from "./qualificacao";
import { HREF_SAIR_ASSISTENTE } from "@/components/layout/moldura-assistente";
import { linhaEnderecoExato } from "@/lib/visitas/endereco-visita";
import { UBERLANDIA_CENTER, geocodeForSave } from "@/lib/integrations/geocoding";
import { Button } from "@/components/ui/button";
import { type PhotoItem } from "@/components/photo-uploader";
import { PRIVACIDADE_VAZIA, tipoAcessoDaEntrada, type Privacidade } from "@/lib/anuncio/privacidade";
import { DOC_AUTORIZACAO, operacaoValida, type Operacao, exigeAutorizacao, tipoDocValido } from "@/lib/anuncio/operacao";
import { FALTA_RESPOSTA_OPERACAO, respostasAoAbrirRascunho } from "@/lib/anuncio/nada-nasce-decidido";
import { MIN_PHOTOS } from "@/lib/listing";
import { erroJanelaDisponivel, errosComJanelaAtual, errosDoResumo } from "@/lib/anuncio/periodo-disponivel";
import { conferenciaAssistente, faltamNaConferencia } from "@/lib/anuncio/assistente-dez-etapas";
import { pendenciasParaPublicar } from "@/lib/anuncio/pendencias-para-publicar";
import { confirmadosAoContinuar, lerConfirmados, type CampoConfirmavel } from "@/lib/anuncio/confirmados";
import { NOTA_PENDENCIA_AO_SAIR, pendenciaAoSair, tituloPendenciaAoSair, type PendenciaAoSair } from "@/lib/anuncio/pendencia-ao-sair";
import { avisoDoBairro } from "@/lib/cep/bairro";
import { estadoPassoFotos, fotosBloqueiamAvanco, fotosDaPrevia, motivoAvancoFotos, type ConteudoFoto } from "@/lib/fotos/conteudo";
import { AMENITY_LABEL, PROPERTY_TYPES, propertyTypeLabel, amenityKeysFromLabels, comodidadeValeParaTipo, comodidadesDoTipo, tipoEmCondominio } from "@/lib/amenities";
import type { AnuncioOrganizado } from "@/lib/anuncio/importar-anuncio";
import type { CuratedPlace } from "@/components/property/places-picker";
import type { Property, Proximity } from "@/lib/types";
import { textosTotalMensal } from "@/lib/precos";
import { useAuthStore } from "@/lib/store";
import { isEligible } from "@/lib/qualification";
import { DECLARACOES_VAZIAS, QUALIDADE_INICIAL, declaracoesDoImovelOk, declaracoesDoRascunho, declaracoesRespondidas, elegibilidadeDoCadastro, type DeclaracoesPasso10 } from "@/lib/anuncio/requisitos-passo10";
import { draftKey, DRAFT_KEY_LEGADO } from "@/lib/local-keys";
import { registrarEvento, registrarEventoUmaVez } from "@/lib/eventos/registrar";
import { TERMO_IA_VERSAO, camposDaIa, precisaAceitarTermo } from "@/lib/anuncio/termo-ia";
import { meuAceiteTermoIa } from "@/lib/data/termo-ia-actions";
import { meuPerfilDonoCompleto } from "@/lib/data/perfil-dono-actions";
import { portasDoMeuRascunho } from "@/lib/data/portas-rascunho-actions";
import type { PortasDoServidor } from "@/lib/anuncio/portas-do-servidor";
import { miniaturaBase64 } from "@/lib/fotos/miniatura";
import {
  FOTOS_LADO_MAX_PX,
  FOTOS_MAX_MINIATURAS,
  iaFotosLiberada,
  type SugestaoFotos,
} from "@/lib/ai/fotos-prompt";
import { criarControleAnalise, type ControleAnalise, type ResultadoAnalise } from "@/lib/ai/analise-fotos-controle";
import {
  etapaDaUrl,
  etapaMaisAvancada,
  etapaDoRascunho,
  posMaxDoRascunho,
  ORDEM_ETAPAS,
  ULTIMA_ETAPA,
  VERSAO_ORDEM_ETAPAS,
} from "@/lib/etapas-anuncio";
import { ETAPA } from "@/lib/anuncio/etapas-ids";
import { urlComEtapa } from "@/lib/anuncio/etapa-na-url";
import { cadastroDireto, semNovoNaUrl } from "@/lib/anuncio/entrada-anunciar";
import { capacidadeSugerida, chaveDaRegiao, consumoSugerido, estadoSugestaoPreco, mbpsValido, type PrecoDaRegiao } from "@/lib/anuncio/sugestoes-cadastro";
import { NEGOCIACAO_PADRAO, normalizarNegociacao, type LimitesPrivados, type Negociacao } from "@/lib/anuncio/negociacao";
import { cepValido, chaveBuscaPerto, paraProximity, type LugarProximo } from "@/lib/proximidades/osm";
import { ESTADO_PERTO_INICIAL, aplicarRespostaPerto, iniciarBuscaPerto, invalidarPerto, type AlvoPerto, type EstadoPerto } from "@/lib/proximidades/estado-perto";
import { reportarProximidade } from "@/lib/data/proximidades-actions";
import { estadoDoStatus, type EstadoDocumentoTela } from "@/components/anuncio/documento-vinculo";
import type { InfoMatricula } from "@/components/anuncio/matricula-resultado";
import type { PreenchimentoMatricula } from "@/lib/documento/conferencia-matricula";
import { chaveLugar } from "@/components/anuncio/blocos-cadastro";
import type { CampoSugerido, EstadoIaFotos, FalhaIaFotos } from "./tipos";
import { ChegadaEPedidoCampos, formDeChegada, formDeRascunho, payloadDaChegada, type ChegadaEPedidoForm } from "@/components/anuncio/chegada-e-pedido-campos";
import type { ItemProntidao } from "@/lib/anuncio/prontidao";
import { motivoDoStatusFotos, type MotivoFalhaIa } from "@/lib/ai/falha-ia";
import { AtalhoAjuda, AtalhoImportar, AtalhoMatricula, DocumentoDaOperacao, DocumentoDoImovel, EtapaOndeFica } from "./etapa-onde-fica";
import { MatriculaNoInicio } from "./matricula-no-inicio";
import { TravasDePublicacao } from "./travas-de-publicacao";
import { camposDaMatriculaNoInicio, linhaDocumentoDoInicio, resumoDoPreenchimento } from "@/lib/documento/matricula-no-inicio";
import { buscarCep, formatarCep, type OpcaoEndereco, type ResultadoCep } from "@/lib/cep/buscar";
import { aplicarResultadoCep, type CampoEndereco } from "@/lib/cep/aplicar";
import { chaveBairroDoNumero, decidirBairroDoNumero, podeBuscarBairroDoNumero } from "@/lib/cep/bairro-do-numero";
import { EtapaFotos } from "./etapa-fotos";
import { EtapaEncontramos } from "./etapa-encontramos";
import { EtapaPreco } from "./etapa-preco";
import { EtapaRevisar } from "./etapa-revisar";
import { EtapaDocumentos } from "./etapa-documentos";
import { EtapaTipo } from "./etapa-tipo";
import { TopoPassos } from "@/components/cadastro-v2/topo-passos";
import { RodapeCadastro } from "@/components/cadastro-v2/rodape-cadastro";
import { ParaPublicarFalta } from "@/components/cadastro-v2/para-publicar-falta";
import { VerPrevia } from "@/components/cadastro-v2/ver-previa";
import { GuardadoHa } from "@/components/cadastro-v2/guardado-ha";
import { CabecalhoPasso } from "@/components/cadastro-v2/cabecalho-passo";
import { chavePinoEndereco, pinoDoRascunho, type PinoEndereco } from "@/lib/cadastro-v2/pino-endereco";
import { ExtrasVista, GruposFechados, ObrigatoriosVista, PadraoMinimoVista, QuartosECamasVista, SugeridasDaFotoVista, type EscolhaCama } from "@/components/cadastro-v2/etapa-comodidades";
import { ANCORA_NIVEL_CADASTRO } from "@/lib/niveis/destino-nivel";
import { adicionarCama, camasDaFicha, erroDaParte, mudarCama, mudarTipoCama, parteAoEntrar, parteDaFichaRecusada, parteDepois, parteDoItem, porMarcar, type ParteComodidades } from "@/lib/cadastro-v2/comodidades";
import { COMODIDADES, ERRO_DA_ETAPA, REGRAS_GRUPOS, TIPO, TITULO, TITULO_GRUPOS } from "@/lib/prototipos/cadastro/textos";
import { EtapaRegras } from "./etapa-regras";
import { EtapaTitulo, SugestaoDescricao } from "./etapa-titulo";
import { PetsRegrasCampos } from "@/components/anuncio/pets-regras-campos";
import { desligarRegra } from "@/lib/anuncio/regras-casa-form";
import { pediuAjudaNaUrl } from "@/lib/anuncio/pedir-ajuda";
import { ROTULOS_RODAPE } from "@/lib/cadastro-v2/moldura";
import { EtapaDetalhes } from "./etapa-detalhes";
import { indicePassos } from "@/lib/anuncio/indice-passos";
import { analiseFotosDoChip, chipDaEtapa } from "@/lib/anuncio/chip-etapa";
import { comodidadesComMobiliado } from "@/lib/anuncio/mobiliado-fonte-unica";
import { avisoTipoDasFotos, linhasDoImovel, sobeAoTopo, totalDeCamas } from "@/lib/anuncio/revisao-etapa10";
import { PreviaAnuncio } from "./previa-anuncio";
import { BotaoTamanhoReal } from "./previa-tamanho-real";
import { caucaoDoAnuncio, motivoPublicarTravado, secaoDoItem, type SecaoAntesDePublicar } from "@/lib/anuncio/passo10-colunas";
import { ETAPAS_E1436, GUARDADO_AUTOMATICAMENTE, SALVAR_E_SAIR, textoEtapaTopo, textoPilula } from "@/lib/anuncio/cadastro-e1436";
import { cn } from "@/lib/utils";

/** E1328: o bloco do Passo 10 que resolve cada seção (o "Resolver" e o motivo descem até ele). */
const BLOCO_PASSO10: Record<SecaoAntesDePublicar, string> = {
  operacao: "v2-revisao-operacao",
  identidade: "v2-identidade-revisao",
  documento: "revisao-documento",
  declaracoes: "v2-revisao-declaracoes",
};

/**
 * Anunciar em 6 passos (Prompt 43, sobre o cadastro de 5 etapas do prompt 10):
 *   1 Endereço e dados (CEP primeiro, quem opera, documento do imóvel) · 2 Tipo e quartos · 3 Fotos (a IA analisa ao
 *   terminar) · 4 Comodidades e segurança (com câmeras, título e descrição) · 5 Regras, valores e disponibilidade ·
 *   6 Revisar e publicar.
 * A IA só SUGERE: nada sugerido vai ao anúncio sem o proprietário confirmar (termo de aceite na revisão). Mantém
 * as regras que já funcionavam: rascunho salvo a cada passo, mínimo de 8 fotos, preço sugerido, importar anúncio,
 * faixas de prazo e o portão de publicação (documento aprovado — 0120). "Publicar com o que tem" quando os mínimos
 * existem, com a nota do que melhora.
 */


/** Tira o erro de um campo (o mesmo objeto quando ele não tem erro: não redesenha à toa). */
function semErro(e: Record<string, string>, campo: string): Record<string, string> {
  if (!(campo in e)) return e;
  const resto = { ...e };
  delete resto[campo];
  return resto;
}

/** E180: espera máxima por "guardar as respostas" antes de sair (a saída nunca fica presa numa gravação lenta). */
const LIMITE_SALVAR_AO_SAIR_MS = 4000;

/** A cópia local tem algo do dono (não é só o estado vazio de um anúncio novo)? */
function rascunhoLocalTemConteudo(d: Record<string, unknown>): boolean {
  const txt = (k: string) => typeof d[k] === "string" && (d[k] as string).trim() !== "";
  const fotos = Array.isArray(d.photos) && d.photos.length > 0;
  const q = d.qualificacaoConforto as { respostas?: Record<string, unknown> } | undefined;
  const respostas = !!q?.respostas && Object.keys(q.respostas).length > 0;
  return txt("title") || txt("description") || txt("street") || txt("neighborhood") || txt("cep") || txt("monthlyPrice") || fotos || respostas;
}

/** O imóvel como o servidor o devolve ao dono (o mesmo objeto da edição). */
type ImovelGravado = NonNullable<Awaited<ReturnType<typeof loadPropertyForEdit>>>;

/**
 * E1431: a análise de verdade das fotos (miniaturas + /api/ai/fotos), cancelável pelo sinal. O controlo
 * (criarControleAnalise) decide quando chamar, descarta respostas velhas e põe o tempo máximo.
 */
async function analisarFotosDaIa(fotosUrls: string[], sinal: AbortSignal): Promise<ResultadoAnalise<SugestaoFotos>> {
  const passo = Math.max(1, Math.floor(fotosUrls.length / FOTOS_MAX_MINIATURAS));
  const escolhidas = fotosUrls.filter((_, i) => i % passo === 0).slice(0, FOTOS_MAX_MINIATURAS);
  const minis = (await Promise.all(escolhidas.map((u) => miniaturaBase64(u, FOTOS_LADO_MAX_PX)))).filter((m): m is string => !!m);
  if (minis.length === 0) return { ok: false, motivo: "ilegivel", texto: "Não conseguimos preparar as fotos para a análise. Tente de novo." };
  const res = await fetch("/api/ai/fotos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ miniaturas: minis }),
    signal: sinal,
  });
  const data = (await res.json().catch(() => ({}))) as Partial<SugestaoFotos> & { error?: string; motivo?: MotivoFalhaIa };
  if (!res.ok) return { ok: false, motivo: data.motivo ?? motivoDoStatusFotos(res.status, false), texto: data.error };
  return { ok: true, sugestao: data as SugestaoFotos, escolhidas };
}

export default function NewPropertyPage() {
  // T1: o rascunho local é POR USUÁRIO — nunca abre o de outra conta.
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const [approved, setApproved] = useState<boolean | null>(null);
  // E132-A, Parte C: os requisitos legais viram declarações de um toque no "Antes de publicar" (Passo 10); o resto
  // da elegibilidade sai do próprio cadastro. Só BARRAM A PUBLICAÇÃO (rascunho sempre pode).
  const [declaracoes, setDeclaracoes] = useState<DeclaracoesPasso10>(DECLARACOES_VAZIAS);
  // As notas de qualidade da qualificação antiga do imóvel (se houver), para regravar sem perder nada.
  const qualidadeAnterior = useRef(QUALIDADE_INICIAL);
  // Documento do imóvel (prompt 11): conferido na etapa 1. Só "approved" libera Publicar (0120).
  const [docStatus, setDocStatus] = useState<DocumentStatus>("approved");
  const [docEstado, setDocEstado] = useState<EstadoDocumentoTela>("nenhum");
  // E-DOC-VIGENTE (Relay 47): já há documento APROVADO deste imóvel? Um envio novo não o rebaixa na tela.
  const [vigenteAprovado, setVigenteAprovado] = useState(false);
  const [docMotivos, setDocMotivos] = useState<string[]>([]);
  // E587: envio novo À PARTE do aprovado vigente (em análise ou recusado); o aprovado segue valendo na tela.
  const [docNovo, setDocNovo] = useState<NovoEnvio | null>(null);
  // Prompt 19: campos preenchidos pela matrícula (etiqueta "veio da matrícula") e o endereço dela, quando ≠ do CEP.
  const [daMatricula, setDaMatricula] = useState<Set<string>>(() => new Set());
  const [enderecoMatricula, setEnderecoMatricula] = useState<PreenchimentoMatricula["endereco"] | null>(null);
  // E149-A: "Comece pela matrícula" no Passo 1 (a folha) e se o documento já foi enviado lá (o Passo 10 não pede de novo).
  const [matriculaInicioAberta, setMatriculaInicioAberta] = useState(false);
  const [documentoNoInicio, setDocumentoNoInicio] = useState(false);
  // Estabilidade (02/11): um link que já diz o passo (`?etapa=`, ex.: "Continuar de onde parou", "Resolver") abre NELE
  // desde o 1º desenho. Antes a tela nascia no Passo 1 e só trocava depois de ler o rascunho — no celular, um salto de
  // layout de até 0,78 (e o Passo 1 aparecia por um instante). Edição (`?id=`) segue abrindo no Passo 1, como antes.
  const paramsIniciais = useSearchParams();
  const [step, setStep] = useState<number>(() => {
    const e = etapaDaUrl(paramsIniciais.get("etapa"));
    return e !== null && !paramsIniciais.get("id") ? e : ORDEM_ETAPAS[0];
  });
  const pos = step;
  // Etapa mais avançada já visitada (bug 13 da L2): guardada no rascunho.
  const [etapaMax, setEtapaMax] = useState(0);
  // E1328 (etapa D): o Passo 5 tem três partes (E1325) — "Comodidades · N de 3", cada uma com o seu "Continuar".
  const [parteComodidades, setParteComodidades] = useState<ParteComodidades>(1);
  // 5.1: a escolha do tipo aberta (coordenador, 06/12: "Adicionar outra cama" abre a escolha; o sistema não escolhe).
  const [escolhaCama, setEscolhaCama] = useState<EscolhaCama | null>(null);
  // 5.3: o link do nível no rascunho (destinoNivel: …&etapa=comodidades#nivel-cadastro) abre os opcionais com o nível.
  const [abrirNivel, setAbrirNivel] = useState(false);
  useEffect(() => {
    if (window.location.hash !== `#${ANCORA_NIVEL_CADASTRO}`) return;
    // O hash só existe no navegador: abrir a 5.3 e o nível depois de montar evita a diferença entre servidor e cliente.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setParteComodidades(3);
    setAbrirNivel(true);
  }, []);
  function irPara(i: number, parte?: ParteComodidades) {
    setEtapaMax((m) => etapaMaisAvancada(m, step, i));
    if (i === ETAPA.comodidades) setParteComodidades(parteAoEntrar(parte));
    setStep(i);
    // E1328 (etapa D, Passo 4), W-3: o "Pessoas" vazio já não vira a sugestão ao chegar ao passo (E259 6). O desenho
    // aprovado mostra o vazio como 0, em tinta, e o campo continua não preenchido até o dono escolher.
    // Etapa 10 (coordenador, 11/12): o "Resolver" de um item da própria revisão não sobe ao topo — desce até o bloco dele.
    if (typeof window !== "undefined" && sobeAoTopo(i, step)) window.scrollTo({ top: 0, behavior: "smooth" });
  }
  // IA das fotos (prompt 10): roda sozinha ao terminar o envio; uma vez por rascunho.
  const [iaEstado, setIaEstado] = useState<EstadoIaFotos>("parada");
  // Prompt 22: o motivo real quando a IA das fotos falha (nunca o silencioso "sem sugestões") e o "Tentar de novo".
  const [iaFalha, setIaFalha] = useState<FalhaIaFotos | null>(null);
  // A IA do cadastro está ligada neste servidor? (null = ainda não sabemos: a frase do topo espera.)
  const [iaLigada, setIaLigada] = useState<boolean | null>(null);
  const [iaAnalisadas, setIaAnalisadas] = useState<string[]>([]);
  const [sugeridos, setSugeridos] = useState<CampoSugerido[]>([]);
  // E614: preço sugerido, garantia e período padrão só contam no "N% pronto" depois de o dono confirmar (mexer no campo
  // ou "Continuar" no passo). null = rascunho anterior à regra (conta como antes).
  const [confirmados, setConfirmados] = useState<CampoConfirmavel[] | null>([]);
  // E614: toda confirmação marca a ref — na janela da base (E516) ela grava em silêncio em vez de ser engolida.
  const confirmar = (...c: CampoConfirmavel[]) => {
    confirmouRef.current = true;
    setConfirmados((s) => (s === null ? s : [...new Set([...s, ...c])]));
  };
  const [comodidadesSugeridas, setComodidadesSugeridas] = useState<string[]>([]);
  // Detecção-A (Entrega 3): comodidades achadas nas fotos e ainda não confirmadas.
  const [comodidadesDetectadas, setComodidadesDetectadas] = useState<string[]>([]);
  const [descricaoGeradaPorIa, setDescricaoGeradaPorIa] = useState(false);
  // E148-A: a sugestão de título e descrição do Passo 7 (IA, ou o modelo fixo quando a IA não responde).
  const [sugestaoTexto, setSugestaoTexto] = useState<{ titulo: string; descricao: string } | null>(null);
  const [estadoSugestao, setEstadoSugestao] = useState<"ocioso" | "carregando" | "ia" | "modelo">("ocioso");
  const [avisoSugestao, setAvisoSugestao] = useState<string | null>(null);
  const sugestaoPedidaPara = useRef<string | null>(null);
  const [aceitouIa, setAceitouIa] = useState(false);
  // L2-B item 23: aceite do termo gravado por dono no servidor (versão atual). Já aceitou: a caixa não aparece.
  const [termoJaAceito, setTermoJaAceito] = useState<{ aceitoEm: string } | null>(null);
  useEffect(() => {
    let vivo = true;
    meuAceiteTermoIa()
      .then((a) => {
        if (vivo && a && !precisaAceitarTermo(a)) setTermoJaAceito({ aceitoEm: a.aceitoEm });
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);
  // Revisão × porta do perfil (Gerente, 13/12): o perfil de proprietário (nome e telefone) segura o publicar no
  // servidor (F45). Lido ao abrir; null = não se sabe (não trava a tela; o servidor decide).
  const [perfilDonoOk, setPerfilDonoOk] = useState<boolean | null>(null);
  // Passo 10 × portas do servidor (Pista 3, 15/12): matrícula obrigatória, caução em atraso e foto repetida, dos mesmos
  // fatos da barreira do Publicar (o molde do editor, #4793). Lidas para o imóvel aberto, de novo a cada passo.
  const [portasServidor, setPortasServidor] = useState<PortasDoServidor>({});
  useEffect(() => {
    let vivo = true;
    meuPerfilDonoCompleto()
      .then((ok) => {
        if (vivo) setPerfilDonoOk(ok);
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);
  // 64-B: o aceite vale para o texto do momento em que foi dado (impressão do título + descrição); mudou → cai.
  const [aceiteTexto, setAceiteTexto] = useState<string | null>(null);
  const [avisoAceite, setAvisoAceite] = useState<string | null>(null);
  const [textoIaOriginal, setTextoIaOriginal] = useState<{ titulo: string; descricao: string } | null>(null);
  const [title, setTitle] = useState("");
  // A1: o rascunho que é cópia de outro anúncio (de onde veio, o padrão mínimo pré-marcado).
  const [copiaDe, setCopiaDe] = useState<CopiaDe | null>(null);
  // E1328 (etapa D, Passo 1, W-3 — nada nasce decidido): o cadastro novo começa sem tipo; o "Continuar" pede a escolha.
  const [propertyType, setPropertyType] = useState("");
  /** O tipo que a leitura das fotos viu (só para o aviso de "O seu imóvel"; nunca se aplica sozinho a um tipo escolhido). */
  const [tipoDasFotos, setTipoDasFotos] = useState<string | null>(null);
  // TIPO-CHACARA-B: acesso, tipo de internet e o ponto marcado pelo dono (só do tipo chácara/sítio).
  const [chacara, setChacara] = useState<ValorChacara>({});
  const [chacaraPontoGravado, setChacaraPontoGravado] = useState(false);
  const semInternet = !temInternet(tipoInternetDoAnuncio(propertyType, { chacara }));
  const [description, setDescription] = useState("");
  // Mudou o título ou a descrição depois do aceite: o aceite deixa de valer (caixa desmarcada) e o aviso aparece.
  const textoMudouDepoisDoAceite = aceitouIa && aceiteTexto !== null && impressaoDoTexto(title, description) !== aceiteTexto;
  const aceiteValido = !!termoJaAceito || (aceitouIa && !textoMudouDepoisDoAceite);
  const [bedrooms, setBedrooms] = useState("");
  const [bathrooms, setBathrooms] = useState("");
  const [areaM2, setAreaM2] = useState("");
  const [parkingSpots, setParkingSpots] = useState("");
  // Capacidade (quantas pessoas podem morar) — valida contra o nº de ocupantes no fechamento.
  const [maxGuests, setMaxGuests] = useState("");
  const [minPeriod, setMinPeriod] = useState("30");
  const [maxPeriod, setMaxPeriod] = useState("180");
  const [availableFrom, setAvailableFrom] = useState("");
  const [availableUntil, setAvailableUntil] = useState("");
  const [furnished, setFurnished] = useState(true);
  const [petsOk, setPetsOk] = useState(false);
  // E660: ficha "o que tem dentro" (camas/ar por quarto, enxoval, cozinha). Obrigatória para publicar anúncio novo.
  const [fichaDentro, setFichaDentro] = useState<FichaDentro>(() => fichaVazia(1));
  const [mostrarFaltasFicha, setMostrarFaltasFicha] = useState(false);
  // E1328 (etapa D, Passo 6): o publicar recusado sem o tipo de entrada mostra a frase aprovada junto das opções (como a
  // ficha do Passo 5). O "Continuar" do passo segue livre: a entrada é exigência para PUBLICAR, não para navegar.
  const [faltaEntradaAoPublicar, setFaltaEntradaAoPublicar] = useState(false);
  // O número de quartos do passo "Detalhes" manda: a ficha ganha/perde quartos, mantendo o que já foi respondido.
  useEffect(() => {
    const n = Math.max(1, Math.min(20, Math.floor(Number(bedrooms)) || 1));
    // Sincroniza a ficha com o nº de quartos (campo controlado acima); o setter funcional só muda o estado quando o nº difere.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFichaDentro((f) => (f.quartos.length === n ? f : { ...f, quartos: Array.from({ length: n }, (_, i) => f.quartos[i] ?? fichaVazia(n).quartos[i]) }));
  }, [bedrooms]);
  // E263-A: "Aceita pets" ligado abre as condições do dono (as mesmas do editor), todas opcionais.
  const [petsRegras, setPetsRegras] = useState<RegrasPetsForm>(() => formDeRegras());
  // Conformidade (mockup cadastro-imovel-06): silêncio, festas, visitas e "Outras regras" no próprio Passo 6.
  const [regrasCasa, setRegrasCasa] = useState<RegrasCasaForm>(() => formDeRegrasCasa());
  const [privacidade, setPrivacidade] = useState<Privacidade>(PRIVACIDADE_VAZIA);
  const [smokingAllowed, setSmokingAllowed] = useState(false);
  // E1328 (etapa D, Passo 6), W-3: "Aceita crianças" nasce desligado, como na captura aprovada "vazio" (antes nascia ligado).
  const [childrenAllowed, setChildrenAllowed] = useState(false);
  // 61-B: tipo de entrada (obrigatório para publicar anúncio novo), mensagem a quem pede e o que considerar.
  const [chegada, setChegada] = useState<ChegadaEPedidoForm>(() => formDeChegada());
  const [amenityKeysBase, setAmenityKeys] = useState<Record<string, boolean>>({});
  // E603: "Mobiliado" tem UMA fonte — o interruptor do Passo 6 (furnished). A comodidade "Mobiliado completo" do Passo 5, a prévia, o
  // rascunho e a publicação leem o mesmo valor (antes o chip aparecia com o Passo 5 vazio).
  const amenityKeys = comodidadesComMobiliado(amenityKeysBase, furnished);
  // DETECTA-B: itens de nível sugeridos pelas fotos (saem do "o que falta") e releitura do nível após confirmar.
  const [sugeridasFotos, setSugeridasFotos] = useState<string[]>([]);
  const [nivelVersao, setNivelVersao] = useState(0);
  const [internetMbps, setInternetMbps] = useState("");
  // E132-A: a Qualificação (5 telas do essencial) antes do Passo 1 do cadastro NOVO; o estado vai no rascunho.
  const [qualConf, setQualConf] = useState<EstadoQualificacao>({ status: "pendente", respostas: {} });
  const [telaQual, setTelaQual] = useState(0);
  const [abrindoCadastro, setAbrindoCadastro] = useState(false);
  // Proximidades: as do OSM (todas marcadas; o dono desmarca) + as manuais ("Adicionar outro").
  // E952: o "O que tem por perto" num estado só (src/lib/proximidades/estado-perto.ts): número da busca, endereço alvo,
  // lista e situação. Mudou o endereço → a lista some na hora; resposta velha ou de outro endereço é descartada; a
  // resposta aceita substitui a lista (vazia inclusive); erro → lista vazia com "Tentar de novo". Nunca a lista anterior.
  const proxEstadoRef = useRef<EstadoPerto>(ESTADO_PERTO_INICIAL);
  const [proxEstado, setProxEstadoTela] = useState<EstadoPerto>(ESTADO_PERTO_INICIAL);
  const mudarPerto = (f: (e: EstadoPerto) => EstadoPerto) => {
    const novo = f(proxEstadoRef.current);
    proxEstadoRef.current = novo;
    setProxEstadoTela(novo);
    return novo;
  };
  const proxOsm = proxEstado.itens;
  const proxCarregando = proxEstado.status === "carregando";
  // PERTO-B: a busca já rodou para o endereço atual (uma mensagem só na tela: lista, "não achamos" ou "complete o endereço").
  const proxBuscou = proxEstado.status === "pronto" || proxEstado.status === "erro";
  // E145: de onde veio a última resposta (osm, cache, sem_lugares, sem_ponto, limite, erro…) — o estado honesto da tela.
  const proxFonte = proxEstado.fonte;
  /** Lista restaurada (rascunho ou anúncio salvo): já pronta, para o endereço em que foi buscada. */
  const restaurarPerto = (itens: LugarProximo[], alvo: AlvoPerto | null) => mudarPerto((e) => ({ ...e, alvo, itens, status: "pronto", fonte: null }));
  const [proxDesmarcados, setProxDesmarcados] = useState<string[]>([]);
  const proxBuscadoRef = useRef<string | null>(null);
  const proxUltimaBuscaRef = useRef<Record<string, unknown> | null>(null);
  const [googlePlaces, setGooglePlaces] = useState<CuratedPlace[]>([]);
  const [manualProximities, setManualProximities] = useState<Proximity[]>([]);
  const [monthlyPrice, setMonthlyPrice] = useState("");
  const [airbnbMensal, setAirbnbMensal] = useState("");
  const [precoRegiao, setPrecoRegiao] = useState<PrecoDaRegiao | null>(null);
  const [condoFee, setCondoFee] = useState("");
  const [street, setStreet] = useState("");
  const [numero, setNumero] = useState("");
  const [complemento, setComplemento] = useState("");
  // E1328 (Passo 3): o pino arrastado até a entrada do prédio, com a chave do endereço a que pertence.
  const [pinoEndereco, setPinoEndereco] = useState<PinoEndereco | null>(null);
  // E1328 (etapa D, Passo 3 — W-3): o anúncio novo não nasce numa cidade; a cidade e a UF vêm do CEP, da busca ou do dono.
  const [uf, setUf] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [city, setCity] = useState("");
  const [cep, setCep] = useState("");
  // L1-1: endereço já gravado do imóvel (rascunho retomado), para o "Enviar documento" não travar.
  const [enderecoSalvo, setEnderecoSalvo] = useState<EnderecoDoc | null>(null);
  const [cepLoading, setCepLoading] = useState(false);
  // Prompt 20: toda busca de CEP vira uma mensagem (achou, só a cidade, não achou, sem rede).
  const [cepResultado, setCepResultado] = useState<ResultadoCep | null>(null);
  // Envio de fotos pelo cartão da IA (passo 1) e pela barra do celular — o mesmo envio da galeria do passo 2.
  const [bairroDoCep, setBairroDoCep] = useState<string | null>(null);
  // E1432: o bairro do NÚMERO (a localização do endereço completo), com a chave do endereço a que pertence. Vence o do CEP.
  const [bairroDoNumero, setBairroDoNumero] = useState<{ chave: string; bairro: string | null } | null>(null);
  // E1432: o bairro do número quando o campo tem outra coisa (digitada, de um rascunho reaberto, da matrícula): pergunta.
  const [perguntaBairroNumero, setPerguntaBairroNumero] = useState<string | null>(null);
  const bairroNumeroRecusadoRef = useRef<string | null>(null);
  // Prompt 22: campos de endereço que a PESSOA digitou (o autofill do navegador não entra aqui).
  const digitadosRef = useRef(new Set<CampoEndereco>());
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [videoUrl, setVideoUrl] = useState("");
  const [videoArquivo, setVideoArquivo] = useState("");
  // E133 (c): triagem do vídeo enviado (quadros início/meio/fim) e a confirmação do dono, se sinalizado.
  const [videoConteudo, setVideoConteudo] = useState<ConteudoFoto | null>(null);
  const [utilitiesMode, setUtilitiesMode] = useState<"fixed" | "real" | null>(null);
  const [utilitiesEstimate, setUtilitiesEstimate] = useState(0);
  const [issuesInvoice, setIssuesInvoice] = useState(false);
  const [faixas, setFaixas] = useState<Record<string, boolean>>({ temporada: true, media_estadia: true });
  // E1322: nenhuma garantia nasce marcada — a caução é a regra (o servidor grava caucao_avista) e o seguro-fiança é
  // escolha real só com a flag do garantidor.
  const [garantias, setGarantias] = useState<Record<string, boolean>>({ seguro_fianca: false });
  const [prepFee, setPrepFee] = useState(450);
  // E254-A: a limpeza de saída é configurada no editor; ao editar um anúncio, a prévia soma a que ele já tem.
  const [limpezaSaida, setLimpezaSaida] = useState<{ ativa: boolean; valor: number }>({ ativa: false, valor: 0 });
  const [negociacao, setNegociacao] = useState<Negociacao>(NEGOCIACAO_PADRAO);
  const [limites, setLimites] = useState<LimitesPrivados>({ valorMinimo: null, limpezasMax: null });
  // E1322: quem opera nasce sem resposta (null); publicar exige a resposta.
  const [ownershipType, setOwnershipType] = useState<Operacao | null>(null);
  // E1322 (regra 3): o valor que um rascunho antigo tinha como sugestão (preço ou consumo) volta como sugestão, não como resposta.
  const [precoSugestaoAntiga, setPrecoSugestaoAntiga] = useState<number | null>(null);
  const [consumoSugestaoAntiga, setConsumoSugestaoAntiga] = useState<number | null>(null);
  const [subleaseAuthorized, setSubleaseAuthorized] = useState(false);
  const [subleaseDoc, setSubleaseDoc] = useState<PhotoItem[]>([]);
  const [docOperacaoAnexado, setDocOperacaoAnexado] = useState(false);
  const [subleaseDocTipo, setSubleaseDocTipo] = useState("");
  const [qual, setQual] = useState({ baseBadge: false, tHome: false, tWork: false });
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  // 59-C1: a causa da recusa do servidor no autosave (null = falha de rede).
  const [saveErro, setSaveErro] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string>("");
  // E1328 (etapa C): o instante do último salvamento, para o "Guardado há 2 s" do rodapé.
  const [salvoEmMs, setSalvoEmMs] = useState<number | null>(null);
  // E516: o conteúdo (sem a navegação) do último estado salvo ou aberto, e se o rascunho acabou de ser aberto.
  const baseConteudoRef = useRef<string | null>(null);
  const aguardandoBaseRef = useRef(false);
  // E614: [passo, mais longe visitado] do rascunho aberto — trocar de passo antes de ele assentar grava em silêncio.
  const navegacaoBaseRef = useRef<string | null>(null);
  // E516 (t309): a pessoa digitou ou marcou algo desde que o rascunho foi aberto — a 1ª gravação é edição, não base.
  const editouRef = useRef(false);
  // E614: houve confirmação (Continuar ou botão do Passo 8) desde que o rascunho foi aberto.
  const confirmouRef = useRef(false);
  // E1024: mudar a lista de fotos no Passo 2 (escolher a principal, remover, reordenar, voltar ao original, confirmar a
  // foto) é clique ou arrasto — não dispara input/change. Marca a edição antes de mudar o estado: sem isto, a troca
  // feita nos primeiros segundos depois de abrir o rascunho (E516: a janela da base) virava a base e nunca era gravada,
  // e o cartão "Continue seu anúncio" do Início seguia com a foto antiga.
  const mudarFotos = (fotos: PhotoItem[]) => {
    editouRef.current = true;
    setPhotos(fotos);
  };
  const [draftServerId, setDraftServerId] = useState<string | null>(null);
  const [existingDraft, setExistingDraft] = useState<{ id: string; pct: number } | null>(null);
  // E180 (Daniel, uso real em 28/10): a cópia local do último rascunho NUNCA se aplica sozinha num anúncio novo — ela
  // entrava por cima, pulava a Qualificação e abria no passo onde o outro parou. Fica oferecida no aviso, para retomar.
  const [rascunhoLocal, setRascunhoLocal] = useState<Record<string, unknown> | null>(null);
  // Até saber se há rascunho a oferecer (servidor ou cópia local), o anúncio novo não grava a cópia local por cima.
  const [entradaVerificada, setEntradaVerificada] = useState(false);
  const [draftBannerDismissed, setDraftBannerDismissed] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [errosGravados, setErros] = useState<Record<string, string>>({});
  const [publishError, setPublishError] = useState<string | null>(null);
  const searchParams = useSearchParams();
  const editId = searchParams.get("id");
  const draftParam = searchParams.get("draft");
  // Prompt 59 / 59-C1: o padrão mínimo de conforto. Com id, cada item marcado grava na hora; sem id, grava assim que o
  // primeiro autosave criar o rascunho. Só depois de carregar o que já estava salvo (nunca desmarca por omissão).
  const conf = useConfortoSalvo(editId ?? draftParam ?? draftServerId);
  const conforto = conf.marcados;
  const etapaParam = etapaDaUrl(searchParams.get("etapa"));
  // Menu tela 14: "Começar o cadastro" da entrada do Anuncie (?novo=1) cai direto no passo 1, sem a Qualificação antes.
  // Lido UMA vez, ao abrir: o ?novo sai da URL logo a seguir (recarregar não recomeça um anúncio novo).
  const [novoDireto] = useState(() => cadastroDireto(searchParams));
  // E196: "Qualificação" do cartão do rascunho (Meus imóveis) reabre as 5 telas DAQUELE rascunho (?qualificacao=1).
  const [qualDoRascunho, setQualDoRascunho] = useState(() => searchParams.get("qualificacao") === "1");
  const [editingId, setEditingId] = useState<string | null>(null);
  const router = useRouter();

  const tirarSugestao = (c: CampoSugerido) => setSugeridos((s) => s.filter((x) => x !== c));
  const sugerido = (c: CampoSugerido) => sugeridos.includes(c);

  const docOperacaoOk = docOperacaoAnexado || subleaseDoc.some((d) => !!d.path && !d.demo);
  const subleaseBlocked = exigeAutorizacao(ownershipType) && (!subleaseAuthorized || !docOperacaoOk || !tipoDocValido(ownershipType, subleaseDocTipo));
  // E104: o que falta na operação, dito na hora no "Antes de publicar" da Revisão (antes, só ao tentar sair do Passo 3).
  const faltaOperacao = !exigeAutorizacao(ownershipType)
    ? ""
    : !subleaseAuthorized
      ? "Marque a declaração para publicar."
      : !tipoDocValido(ownershipType, subleaseDocTipo)
        ? "Escolha o que você está anexando: contrato de administração ou procuração."
        : !docOperacaoOk
          ? `Anexe: ${DOC_AUTORIZACAO[ownershipType as "subleased" | "managed"].titulo.toLowerCase()}.`
          : "";
  const elegibilidade = elegibilidadeDoCadastro({
    mobiliado: furnished,
    minimoDias: Number(minPeriod) || 30,
    operacaoDeclarada: !faltaOperacao,
    documentoEnviado: docStatus !== "none",
    emCondominio: tipoEmCondominio(propertyType),
    declaracoes,
  });
  const qualificado = isEligible(elegibilidade);
  const photosMissing = Math.max(0, MIN_PHOTOS - photos.length);
  const photoBlocked = photos.length < MIN_PHOTOS;
  // E133: o Passo 2 só segue com o mínimo de fotos e sem foto/vídeo "não parece imóvel" sem tratar.
  const passoFotos = estadoPassoFotos(photos, videoArquivo ? videoConteudo : null);
  const enderecoCompleto = [street.trim(), numero.trim()].filter(Boolean).join(", ");
  // O pino só vale para o endereço em que foi posto: mudou o CEP, a rua, o número ou a cidade, volta ao do endereço.
  const chaveDoPino = chavePinoEndereco({ cep, rua: street, numero, cidade: city });
  const pinoValido = pinoEndereco && pinoEndereco.chave === chaveDoPino ? pinoEndereco : null;

  // E556: a prontidão do rascunho tem UMA fonte — fatosDoRascunho, a mesma função que lê o draft_data no card de Meus
  // imóveis e no Início. O editor passa as MESMAS chaves que grava no draft_data; o que não mora no rascunho
  // (documento, sublocação, qualificação, padrão mínimo, chácara) vai como base, igual ao servidor.
  // W-3 (decisão do #4425): o que a foto sugeriu e o dono ainda não marcou — aparece por marcar na 5.3.
  const marcado = (k: string) => (k === "mobiliado" ? furnished : !!amenityKeys[k]);
  const sugeridasPorMarcar = porMarcar(comodidadesSugeridas, marcado, (k) => comodidadeValeParaTipo(k, propertyType));
  const prontidao = prontidaoAnuncio(
    fatosDoRascunho(
      {
        title, street, neighborhood, city, bathrooms, areaM2, minPeriod, monthlyPrice, garantias, privacidade, description, qual,
        videoUrl, videoArquivo, internetMbps, photos, manualProximities, fichaDentro,
        // E1322: as respostas explícitas (a mesma leitura que o servidor faz do draft_data).
        sugeridos, ownershipType, operacaoRespondida: ownershipType !== null, availableFrom, utilitiesMode, modoConsumoRespondido: utilitiesMode !== null, utilitiesEstimate,
        // E1435: o tipo entra no mesmo leitor do cartão — vazio (ou só sugerido), o Passo 1 fica pendente.
        propertyType,
        ...(confirmados ? { confirmados } : {}),
        ...(chegada.tipoEntrada ? { tipoEntrada: chegada.tipoEntrada } : {}),
      },
      {
        enderecoOk: false,
        detalhesOk: false,
        periodoOk: false,
        fotos: 0,
        titulo: "",
        preco: 0,
        garantiaOk: false,
        sublocacaoOk: !subleaseBlocked,
        privacidadeOk: false,
        operacao: ownershipType,
        documento: docStatus,
        // Central, fatia 1c: o anúncio novo vai à revisão com o documento em análise.
        documentoEmAnaliseBasta: editingId ? undefined : true,
        descricao: "",
        selo: false,
        video: false,
        // Prompt 22: a qualificação é item da MESMA lista, desde o passo 1 (no editor de anúncio publicado não se aplica).
        qualificacaoOk: editingId ? undefined : declaracoesDoImovelOk(elegibilidade),
        // E1328 (decisão de 06/12): o aceite do termo da IA entra na lista do que falta (Passo 10), da mesma fonte do
        // cartão (o draft_data grava aceiteIa pela mesma regra). O anúncio publicado não tem o item.
        aceiteIaOk: editingId ? undefined : aceiteValido,
        // 61-B / FILTROS-1: tipo de entrada e velocidade da internet só se exigem do anúncio NOVO (o draft_data decide).
        tipoEntradaOk: editingId ? undefined : false,
        internetOk: editingId ? undefined : false,
        // Prompt 59: publicar exige o padrão mínimo (anúncio já publicado segue o prazo de adequação, não trava a edição).
        confortoFaltam: editingId ? undefined : itensFaltantes(conforto.map((chave) => ({ chave, confirmado: true, versao_lista: VERSAO_CONFORTO }))).length,
        // TIPO-CHACARA-B: chácara/sítio só publica com acesso, tipo de internet e o ponto no mapa.
        chacaraFaltam: ehChacara(propertyType) ? faltaChacara({ acesso: chacara.acesso, internet: chacara.internet, pontoMarcado: !!chacara.ponto || chacaraPontoGravado }) : undefined,
        // E102-B: "Não tem internet" barra pelo padrão mínimo (e a velocidade nem é pedida).
        semInternet: semInternet || undefined,
        ...portasServidor,
      },
      { publicado: !!editingId },
    ),
  );
  /** E1357: o "Resolver" do vídeo pede o grupo do vídeo aberto no Passo 2. */
  const [abrirVideoNoPasso2, setAbrirVideoNoPasso2] = useState(false);
  /** "Resolver" de um item do portão: vai à etapa; a qualificação abre ali mesmo. */
  function resolverItem(item: ItemProntidao) {
    // A ficha (decisão do #4425): as camas na 5.1, o resto na 5.2 (aberto, ao lado do padrão mínimo).
    irPara(item.etapa, item.etapa === ETAPA.comodidades ? (item.key === "ficha" ? parteDaFichaRecusada(fichaDentro) : parteDoItem(item.key)) : undefined);
    // Etapa 10 (coordenador, 11/12): um "Resolver" por item — o aceite e quem opera também descem até o bloco deles.
    if (item.key === "aceite_ia" || item.key === "operacao")
      setTimeout(() => document.querySelector(`[data-testid="${item.key === "aceite_ia" ? "aceite-ia" : "v2-revisao-operacao"}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
    if (item.key === "conforto") setTimeout(() => document.querySelector('[data-testid="conforto-checklist"]')?.scrollIntoView({ block: "center" }), 50);
    // 65-B: "Para melhorar: Vídeo do imóvel" leva ao bloco de vídeo do passo Fotos.
    // E1357: e o grupo do vídeo abre (fechado, a rolagem chegava a um bloco escondido).
    if (item.key === "video") {
      setAbrirVideoNoPasso2(true);
      setTimeout(() => document.getElementById(ANCORA_VIDEO_ASSISTENTE)?.scrollIntoView({ block: "start" }), 400);
    }
    // E112 → E251 → E1328: documento, quem opera e declarações moram nesta mesma Revisão, sempre à vista (sem
    // acordeão) — "Resolver" e o motivo descem até o bloco.
    const secao = secaoDoItem(item.key);
    if (secao) irAoBlocoPasso10(secao);
  }
  function irAoBlocoPasso10(secao: SecaoAntesDePublicar) {
    setTimeout(() => document.querySelector(`[data-testid="${BLOCO_PASSO10[secao]}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }
  /** E260 (b) + E271: tocar no motivo leva à primeira pendência — a lista do que falta (o "Resolver" de cada passo
   *  leva a ele) ou, sem nada nos Passos 1 a 9, o bloco do Passo 10 que falta; depois, o aceite. */
  function irAoQueFalta() {
    if (conferencia.itens.some((i) => !i.ok)) return document.querySelector('[data-testid="v2-revisao-falta"]')?.scrollIntoView({ behavior: "smooth", block: "start" });
    const doPasso10 = completude.find((i) => !i.ok && secaoDoItem(i.key));
    if (doPasso10) return resolverItem(doPasso10);
    if (!qualificado) return irAoBlocoPasso10("declaracoes");
    if (!aceiteValido) document.querySelector('[data-testid="aceite-ia"]')?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  // "Importar anúncio" (t115): preenche o que veio do texto colado e leva direto à etapa 3, com tudo preenchido.
  function aplicarImportado(a: AnuncioOrganizado) {
    if (a.titulo) setTitle(a.titulo);
    if (a.descricao) setDescription(a.descricao);
    if (a.tipo && PROPERTY_TYPES.some((t) => t.value === a.tipo)) setPropertyType(a.tipo);
    if (a.quartos != null) setBedrooms(String(a.quartos));
    if (a.banheiros != null) setBathrooms(String(a.banheiros));
    if (a.areaM2 != null) setAreaM2(String(a.areaM2));
    if (a.vagas != null) setParkingSpots(String(a.vagas));
    if (a.comodidades.length) setAmenityKeys((s) => ({ ...s, ...Object.fromEntries(a.comodidades.map((k) => [k, true])) }));
    if (a.aceitaPet != null) setPetsOk(a.aceitaPet);
    if (a.permiteFumar != null) setSmokingAllowed(a.permiteFumar);
    irPara(ETAPA.detalhes);
  }

  const completude = prontidao.obrigatorios;
  const podePublicar = prontidao.podePublicar && qualificado && aceiteValido && perfilDonoOk !== false;
  // E251: o motivo do "Publicar anúncio" travado, em uma linha (as mesmas regras de sempre: prontidão, isEligible, aceite).
  // E260 (b): sem repetir os itens — conta o que a lista de conferência mostra e só nomeia o que fica fora dela.
  // E1323: o que falta para publicar, por etapa (a mesma lista do Passo 10, do índice e dos cartões).
  const pendencias = pendenciasParaPublicar(prontidao);
  const conferencia = conferenciaAssistente(prontidao);
  const faltamNaLista = faltamNaConferencia(conferencia);
  const motivoTravado = podePublicar
    ? null
    : motivoPublicarTravado({ faltamNaLista, aceitouIa: aceiteValido || completude.some((i) => i.key === "aceite_ia"), declaracoesForaDaLista: !qualificado && !completude.some((i) => i.key === "qualificacao"), perfilIncompleto: perfilDonoOk === false });

  /** Campos obrigatórios da etapa atual (chave → mensagem). Só barra o AVANÇO; a Revisão é o portão final. */
  function validarEtapa(s: number): Record<string, string> {
    const e: Record<string, string> = {};
    // E1328 (etapa D, Passo 1, W-3): sem tipo escolhido, o "Continuar" recusa com a frase aprovada (junto da lista).
    if (s === ETAPA.tipo && !propertyType) e.tipo = ERRO_DA_ETAPA[1].mensagem;
    if (s === ETAPA.endereco) {
      // E104: quem opera e o documento da operação ficaram na Revisão; a prontidão ("sublocacao") segura a publicação.
      if (!street.trim()) e.rua = "Informe a rua.";
      // E1328 (etapa D, Passo 3): a frase aprovada (o campo aceita "s/n" — é texto).
      if (!numero.trim()) e.numero = ERRO_DA_ETAPA[3].mensagem;
      // E429: o nome do bairro nunca barra o avanço ("Minas Gerais" é bairro de Uberlândia). Só o vazio barra; o aviso de
      // divergência com o CEP aparece no campo (avisoDoBairro) e não entra aqui.
      if (!neighborhood.trim()) e.bairro = "Informe o bairro.";
      if (!city.trim()) e.cidade = "Informe a cidade.";
    }
    // E602: a contagem mínima de fotos é exigência para PUBLICAR, não para navegar; só foto/vídeo sinalizado segura o avanço.
    if (s === ETAPA.fotos && fotosBloqueiamAvanco(passoFotos)) e.fotos = motivoAvancoFotos(passoFotos) ?? "Confira as fotos para continuar.";
    if (s === ETAPA.detalhes) {
      if ((Number(bathrooms) || 0) < 1) e.banheiros = "Informe ao menos 1 banheiro.";
      // E1328 (etapa D, Passo 4): a frase aprovada.
      if ((Number(areaM2) || 0) <= 0) e.area = ERRO_DA_ETAPA[4].mensagem;
      if ((Number(maxGuests) || 0) < 1) e.capacidade = "Informe quantas pessoas podem morar no imóvel.";
    }
    if (s === ETAPA.descricao && title.trim().length < 3) e.titulo = "Dê um título ao anúncio (mín. 3 caracteres).";
    // E135: a descrição também entra no que falta do Passo 7 (o mesmo mínimo que o publicar exige).
    if (s === ETAPA.descricao && description.trim().length < MIN_DESCRICAO)
      // E1328 (etapa D, Passo 7): a frase aprovada, junto do campo (o contador diz quantos caracteres há).
      e.descricao = ERRO_DA_ETAPA[7].mensagem;
    if (s === ETAPA.preco) {
      if (!(Number(monthlyPrice) > 0)) e.preco = "Informe o valor mensal.";
    }
    if (s === ETAPA.disponibilidade) {
      // E137: a janela de datas precisa caber a duração mínima do anúncio.
      const janela = erroJanelaDisponivel(availableFrom, availableUntil, minPeriod);
      if (janela) e.janela = janela;
    }
    return e;
  }

  const faltaNoPasso = Object.values(validarEtapa(step));

  // E137: corrigida a data, o erro da janela gravado pelo Continuar recusado acompanha (muda ou some).
  const erros = errosComJanelaAtual(errosGravados, erroJanelaDisponivel(availableFrom, availableUntil, minPeriod));

  // E612: o avanço é livre, mas sair de um passo com bloqueador de publicação mostra no passo seguinte o que ficou lá.
  const [pendenciaSaida, setPendenciaSaida] = useState<PendenciaAoSair | null>(null);
  function avancarEtapa() {
    const e = validarEtapa(step);
    setErros(e);
    if (step === ETAPA.comodidades && Object.keys(e).length === 0) {
      // E1328 (etapa D): o "Continuar" das partes 1 e 2 leva à parte seguinte; só o da 3.ª deixa o passo.
      const d = parteDepois(parteComodidades, "continuar");
      if (!d.sai) {
        setParteComodidades(d.parte);
        if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
    }
    if (Object.keys(e).length === 0) {
      confirmar(...confirmadosAoContinuar(step));
      setPendenciaSaida(pendenciaAoSair(conferencia.itens, step));
      irPara(Math.min(ULTIMA_ETAPA, step + 1));
      return;
    }
    // E135: recusado → leva o olho até a lista do que falta. E260 (a): se só a janela curta segura, até o aviso dela.
    // DECISÃO do Gerente (#4442): no Passo 7 não há caixa — o olho vai ao campo com o erro (a frase está junto dele).
    const alvo = step === ETAPA.descricao ? null : errosDoResumo(e).length > 0 ? "passo-erros" : "janela-curta";
    const seletor = alvo ? `[data-testid="${alvo}"]` : '[aria-invalid="true"]';
    setTimeout(() => document.querySelector(seletor)?.scrollIntoView({ block: "center", behavior: "smooth" }), 0);
  }

  function voltarEtapa() {
    setErros({});
    setPendenciaSaida(null);
    if (step === ETAPA.comodidades) {
      const d = parteDepois(parteComodidades, "voltar");
      if (!d.sai) {
        setParteComodidades(d.parte);
        if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
    }
    // Pelo "Voltar" do Passo 6, o Passo 5 abre na última parte (os extras); de qualquer outro lado, na primeira.
    irPara(Math.max(0, step - 1), step - 1 === ETAPA.comodidades ? 3 : undefined);
  }

  useEffect(() => {
    if (!editId) registrarEventoUmaVez("iniciar_anuncio");
  }, [editId]);

  const imovelId = editId ?? draftParam ?? draftServerId;
  // As portas do servidor mudam fora desta tela (a matrícula enviada no Passo 9, a caução regularizada): relidas a cada
  // passo, para o Passo 10 contar o estado de agora. Sem imóvel gravado ainda, nenhuma porta (o servidor decide).
  useEffect(() => {
    if (!imovelId) return;
    let vivo = true;
    portasDoMeuRascunho(imovelId)
      .then((portas) => {
        if (vivo) setPortasServidor(portas);
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [imovelId, step]);

  // E1328 (etapa D, Passo 2 — regra W-1): as sugestões das fotos moram no Passo 2 (é lá que analisam). No Passo 5, o
  // nível (itens com sugestão à espera) e as comodidades achadas vêm da lista gravada, sem análise nova.
  useEffect(() => {
    if (step !== ETAPA.comodidades || !imovelId) return;
    let vivo = true;
    listarSugestoesFotos(imovelId)
      .then((e) => {
        if (!vivo) return;
        setSugeridasFotos(e.ligada ? e.sugestoes.filter((x) => x.tipo === "nivel").map((x) => x.chave) : []);
        setComodidadesDetectadas(e.ligada ? e.sugestoes.filter((x) => x.tipo === "comodidade").map((x) => x.chave) : []);
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [step, imovelId]);

  // E148-A — título e descrição sugeridos no Passo 7. O texto atual mora num ref para a resposta (que chega depois)
  // nunca sobrescrever o que o dono digitou enquanto esperava.
  const textoAtual = useRef({ titulo: title, descricao: description });
  textoAtual.current = { titulo: title, descricao: description };
  async function pedirSugestao() {
    setEstadoSugestao("carregando");
    setAvisoSugestao(null);
    const comodidades = Object.keys(AMENITY_LABEL).filter((k) => amenityKeys[k]).map((k) => AMENITY_LABEL[k]);
    const dados = {
      tipo: propertyType,
      quartos: Number(bedrooms) || undefined,
      banheiros: Number(bathrooms) || undefined,
      areaM2: Number(areaM2) || undefined,
      bairro: neighborhood.trim() || undefined,
      cidade: city.trim() || undefined,
      internetMbps: Number(internetMbps) || undefined,
      semInternet,
      comodidades,
    };
    let texto: { titulo: string; descricao: string } | null = null;
    let origem: "ia" | "modelo" = "modelo";
    try {
      const r = await fetch("/api/ai/anuncio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // E618: sem resposta em TEMPO_MAX_SUGESTAO_MS, cai no texto pronto (o "a caminho" não fica pendurado).
        signal: AbortSignal.timeout(TEMPO_MAX_SUGESTAO_MS),
        body: JSON.stringify({
          ...dados,
          vagas: Number(parkingSpots) || undefined,
          mobiliado: furnished,
          aceitaPet: petsOk,
          internetTipo: tipoInternetDoAnuncio(propertyType, { chacara }) ?? undefined,
          imovelId: imovelId ?? undefined,
        }),
      });
      const j = (await r.json().catch(() => ({}))) as { titulo?: string; descricao?: string; error?: string };
      if (r.ok && j.titulo && j.descricao) {
        texto = { titulo: j.titulo, descricao: j.descricao };
        origem = "ia";
      } else if (r.status === 429) setAvisoSugestao("Você usou as sugestões de hoje. Usamos um texto pronto com os dados do cadastro.");
    } catch {
      /* sem rede: o modelo fixo abaixo */
    }
    // Sem IA (desligada, 503, limite ou erro), a sugestão nunca falta: o modelo fixo monta com o que já foi informado.
    if (!texto) texto = textoDoModelo(dados);
    // E613: a sugestão fica no cartão à parte — NUNCA entra sozinha nos campos (preenchida sem o dono, a Revisão marcava
    // "Título e descrição — feito" e o cartão do imóvel ganhava o título gerado). Só o "Usar esta sugestão" a aplica.
    setSugestaoTexto(texto);
    setEstadoSugestao(origem);
    if (origem === "ia") setTextoIaOriginal(texto);
  }
  /**
   * E613: o clique do dono — a sugestão só entra no campo que ele escolheu. "Editar e usar" (a Sugestão de título do
   * desenho, E1328) põe o título sugerido no campo para ele editar; "Usar esta sugestão" (o grupo da descrição) só
   * preenche a descrição ainda vazia (nunca por cima do texto dele).
   */
  function usarSugestao(qual: "titulo" | "descricao") {
    if (!sugestaoTexto) return;
    if (qual === "titulo") {
      setTitle(tituloParaUsar(sugestaoTexto.titulo, TITULO.maxTitulo));
      return;
    }
    const recebe = camposParaUsarSugestao(textoAtual.current);
    if (recebe.descricao) setDescription(sugestaoTexto.descricao);
    // A sugestão da IA conta para o aceite do texto gerado por IA (o modelo fixo não é IA).
    if (descricaoFicaDaIa(estadoSugestao, recebe.descricao)) setDescricaoGeradaPorIa(true);
  }
  useEffect(() => {
    // Como no protótipo, sem tipo não há Sugestão (o "vazio" das capturas); o efeito volta a correr quando o tipo chega.
    if (step !== ETAPA.descricao || editId || approved !== true || !propertyType) return;
    const chave = imovelId ?? "novo";
    // DECISÃO do Gerente (dúvida e, #4442): a Sugestão de título aparece também com os campos já escritos (as capturas
    // do meio, das pendências e do erro) — pede-se ao entrar, uma vez por rascunho; nada entra nos campos sem o clique.
    if (sugestaoPedidaPara.current === chave) return;
    sugestaoPedidaPara.current = chave;
    void pedirSugestao();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, editId, approved, imovelId, propertyType]);
  useEffect(() => {
    let alive = true;
    getMyDocumentStatus(imovelId)
      .then((r) => {
        if (!alive) return;
        setDocStatus(r.status);
        setVigenteAprovado(r.status === "approved");
        setDocEstado(estadoDoStatus(r.status));
        setDocMotivos(r.reason ? r.reason.split(" · ") : []);
        setDocNovo(novoDoStatus(r.novo, r.motivoNovo));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [imovelId]);

  useEffect(() => {
    if (!draftParam || editId) return;
    let alive = true;
    // E132-A: rascunho com a qualificação antiga respondida — as declarações abrem com o que já foi dito.
    carregarQualificacao(draftParam)
      .then((q) => {
        if (!alive || !q) return;
        qualidadeAnterior.current = { ...QUALIDADE_INICIAL, ...q.quality };
        setDeclaracoes((d) =>
          declaracoesRespondidas(d) ? d : { iptuOk: q.elig.iptuOk, habitavel: q.elig.habitable, convencao: q.elig.condoAllows }
        );
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [draftParam, editId]);


  // PERTO-B: os do OSM vão TODOS, com "não mostrar" (oculto) nos desmarcados; o servidor confere e calcula a distância.
  const proximidadesFinais: Proximity[] = [
    ...(proxOsm ?? []).map((l) => ({ ...paraProximity(l), oculto: proxDesmarcados.includes(chaveLugar(l)) })),
    ...manualProximities,
  ];

  // E164: a prévia (cartão, tamanho real e revisão) só mostra foto elegível — a sinalizada sem confirmação nunca é a
  // principal; sem nenhuma elegível, a prévia fica sem foto.
  const fotosPrevia = fotosDaPrevia(photos).map((p) => p.url);
  const previewProperty = {
    id: "preview",
    title: title.trim() || "Sem título ainda",
    propertyType: propertyTypeLabel(propertyType),
    city: city || "Uberlândia",
    state: uf || "MG",
    neighborhood: neighborhood || "Bairro",
    bedrooms: Number(bedrooms) || 0,
    bathrooms: Number(bathrooms) || 0,
    areaM2: Number(areaM2) || 0,
    monthlyPrice: Number(monthlyPrice) || 0,
    // Cadastro 10: o "R$ X/mês no total" da revisão é o mesmo total mensal do anúncio (calcularTotalMensal).
    condoFee: Number(condoFee) || 0,
    // E1322 (ORDEM-DUET-1866): sem modo escolhido, a prévia conta o consumo como fixo com a estimativa (vazia).
    utilitiesMode: utilitiesMode ?? "fixed",
    utilitiesEstimate,
    // E254-A: os pagamentos únicos entram no total da estadia mínima da prévia como no cartão e na página pública.
    prepFee,
    // E254-A: sem a duração mínima, a prévia mostrava sempre "Estadia mínima (1 mês)".
    minPeriodDays: Number(minPeriod) || 30,
    checkoutCleaningEnabled: limpezaSaida.ativa,
    checkoutCleaningFee: limpezaSaida.valor,
    photos: fotosPrevia,
    readyToLiveBadge: qual.baseBadge,
    tagHomeOffice: qual.tHome,
    tagWorkLocated: qual.tWork,
    tagCondoApproved: false,
    // E262 (b): o que os "Destaques do imóvel" leem — os mesmos dados que o anúncio publicado grava (comodidades
    // marcadas, internet, vaga e o que tem por perto), para a prévia mostrar os mesmos destaques da página pública.
    amenities: Object.keys(amenityKeys).filter((k) => amenityKeys[k] && AMENITY_LABEL[k]).map((k) => AMENITY_LABEL[k]),
    internetMbps: mbpsValido(internetMbps),
    parkingSpots: Number(parkingSpots) || 0,
    proximities: proximidadesFinais,
  } as Property;

  async function publish(asDraft = false, irParaQualificacao = false) {
    // Central, fatia 1c: com o documento em análise, o anúncio novo vai à revisão (a Central só o põe no ar aprovado).
    if (!asDraft && !editingId && !documentoPermiteEnviar(docStatus)) {
      setPublishError(
        docStatus === "rejected"
          ? "O documento precisa ser corrigido: envie outro na etapa Documentos e confiança (Passo 9)."
          : "Envie o documento do imóvel na etapa Documentos e confiança (Passo 9)."
      );
      return;
    }
    if (!asDraft && !editingId && !qualificado) {
      setPublishError("Faltam as declarações da etapa Documentos e confiança (Passo 9). Você pode salvar como rascunho e responder depois.");
      return;
    }
    // E132-A: a elegibilidade derivada do cadastro grava na qualificação do imóvel (sem imóvel ainda: fica à espera e
    // o createProperty liga ao imóvel criado). Sem documento aqui: ele já entrou na fila no envio.
    if (!asDraft && !editingId) await saveQualification(elegibilidade, qualidadeAnterior.current, null, null, imovelId).catch(() => null);
    if (!asDraft) {
      const falta = completude.find((c) => !c.ok);
      if (falta) {
        if (!chegada.tipoEntrada) setFaltaEntradaAoPublicar(true);
        setPublishError(`Falta para publicar: ${prontidao.faltam.join("; ")}.`);
        irPara(falta.etapa);
        return;
      }
    }
    // E660: a ficha "o que tem dentro" é obrigatória para publicar um anúncio novo (rascunho e edição de anúncio antigo seguem livres).
    // A ficha da tela pode ainda não ter chegado do servidor (rascunho retomado): antes de recusar, vale a já gravada no imóvel.
    let fichaParaPublicar = fichaDentro;
    if (!asDraft && !editingId && !fichaCompleta(fichaDentro) && draftIdRef.current) {
      const gravada = await fichaDentroDoImovel(draftIdRef.current).catch(() => null);
      if (gravada && fichaCompleta(gravada)) {
        fichaParaPublicar = gravada;
        setFichaDentro(gravada);
      }
    }
    if (!asDraft && !editingId && !fichaCompleta(fichaParaPublicar)) {
      setMostrarFaltasFicha(true);
      setPublishError("Falta a ficha “O que tem dentro”: camas e ar-condicionado por quarto, roupa de cama e banho e cozinha.");
      irPara(ETAPA.comodidades, parteDaFichaRecusada(fichaParaPublicar));
      return;
    }
    if (!asDraft && photoBlocked) {
      setPublishError(`Adicione pelo menos ${MIN_PHOTOS} fotos para publicar. Faltam ${photosMissing}.`);
      return;
    }
    if (!asDraft && !passoFotos.podeContinuar) {
      setPublishError(passoFotos.mensagem ?? "Confira as fotos para publicar.");
      irPara(ETAPA.fotos);
      return;
    }
    if (!asDraft && subleaseBlocked) {
      setPublishError(
        ownershipType === "managed"
          ? "Para publicar, anexe o contrato de administração ou a procuração e marque a declaração."
          : "Para publicar, anexe a autorização escrita do proprietário para sublocar e marque a declaração."
      );
      return;
    }
    const minDays = Number(minPeriod) || 30;
    const maxDays = Number(maxPeriod) || 0;
    const janela = erroJanelaDisponivel(availableFrom, availableUntil, minPeriod);
    if (!asDraft && janela) {
      setPublishError(janela);
      irPara(ETAPA.disponibilidade);
      return;
    }
    if (maxDays && maxDays < minDays) {
      setPublishError("A duração máxima não pode ser menor que a mínima. Ajuste os prazos.");
      return;
    }
    if (!asDraft && !aceiteValido) {
      setPublishError("Marque a confirmação de que você revisou o anúncio para publicar.");
      return;
    }
    setPublishing(true);
    setPublishError(null);
    let q = { score: 0, tHome: false, tWork: false, tCondo: false };
    try {
      const raw = sessionStorage.getItem("vivanomads-qualification");
      if (raw) q = { ...q, ...JSON.parse(raw) };
    } catch {}

    // Geocodifica para gravar lat/lng (o ponto exato nunca é público: vale o círculo do bairro).
    // E1328 (Passo 3): o pino que o dono arrastou até a entrada, se for deste endereço; sem ele, o endereço geocodificado.
    const coords = pinoValido ?? (await geocodeForSave({ street: enderecoCompleto, neighborhood, city }));

    const payload = {
      title: title || "Imóvel mobiliado",
      description,
      propertyType,
      city: city || "Uberlândia",
      neighborhood,
      // Rua, número e complemento vão para a coluna restrita (o rascunho é apagado ao publicar).
      enderecoExato: linhaEnderecoExato(street, numero, complemento),
      // PERTO-B: para o servidor calcular a distância dos lugares (e guardar o CEP para a busca da edição).
      enderecoProximidades: { cep, rua: street, numero, cidade: city, uf },
      bedrooms: Number(bedrooms) || 0,
      bathrooms: Number(bathrooms) || 0,
      areaM2: Number(areaM2) || 0,
      minPeriodDays: Number(minPeriod) || 30,
      monthlyPrice: Number(monthlyPrice) || 0,
      airbnbMonthlyPrice: Number(airbnbMensal) || 0,
      readyToLiveScore: q.score,
      tagHomeOffice: q.tHome,
      tagWorkLocated: q.tWork,
      tagCondoApproved: q.tCondo,
      ownershipType,
      subleaseAuthorized,
      subleaseDocUrl: subleaseDoc[0]?.path ?? subleaseDoc[0]?.url,
      subleaseDocTipo: subleaseDocTipo || undefined,
      condoFee: Number(condoFee) || 0,
      descricaoGeradaPorIa,
      // E1322 (ORDEM-DUET-1866): sem modo escolhido não vai modo — o servidor recusa publicar.
      utilitiesMode: utilitiesMode ?? undefined,
      utilitiesEstimate,
      issuesInvoice,
      acceptsInsurance: !!garantias.seguro_fianca,
      faixasAceitas: Object.keys(faixas).filter((k) => faixas[k]),
      garantiasAceitas: Object.keys(garantias).filter((k) => garantias[k]),
      prepFee,
      parkingSpots: Number(parkingSpots) || 0,
      maxGuests: Number(maxGuests) || undefined,
      availableFrom: availableFrom || undefined,
      availableUntil: availableUntil || undefined,
      maxPeriodDays: Number(maxPeriod) || undefined,
      furnished,
      petsAllowed: petsOk,
      petsRegras: petsOk ? petsRegras : undefined,
      fichaDentro: fichaParaPublicar,
      regrasCasa: payloadDeRegrasCasa(regrasCasa),
      semCamerasInterior: privacidade.semCamerasInterior,
      camerasExternas: privacidade.camerasExternas,
      // E259 (2): a coluna antiga sai da resposta do Passo 6 (sem ela, fica a que já estava gravada).
      tipoAcesso: chegada.tipoEntrada ? tipoAcessoDaEntrada(chegada.tipoEntrada) : privacidade.tipoAcesso,
      senhaTrocadaEstadia: privacidade.senhaTrocadaEstadia,
      smokingAllowed,
      childrenAllowed,
      ...payloadDaChegada(chegada),
      amenityKeys: Object.keys(amenityKeys).filter((k) => amenityKeys[k]),
      googlePlaces,
      proximities: proximidadesFinais,
      negociacao,
      limitesNegociacao: limites,
      internetMbps: mbpsValido(internetMbps),
      // TIPO-CHACARA-B: o servidor usa o ponto marcado no lugar da geocodificação e calcula a distância até a cidade.
      chacara: ehChacara(propertyType) ? { acesso: chacara.acesso, internet: chacara.internet, ponto: chacara.ponto ?? null } : undefined,
      lat: coords.lat,
      lng: coords.lng,
      photoUrls: photos.map((p) => p.url).filter((u) => u && !u.startsWith("blob:")),
      videoUrl: videoUrl.trim() || undefined,
      videoArquivo,
      asDraft,
      // 59-C1: a lista só vai quando o dono mexeu no checklist nesta sessão (já salva item a item); ausente = não mexe.
      ...(conf.mexido ? { confortoConfirmados: conforto, confortoMexido: true } : {}),
      aceiteIa: asDraft
        ? undefined
        : {
            versao: TERMO_IA_VERSAO,
            ...camposDaIa({ geradoPorIa: descricaoGeradaPorIa, titulo: title, descricao: description, original: textoIaOriginal ?? undefined }),
          },
    };

    const targetId = editingId || draftServerId;
    const res = targetId ? await updateProperty(targetId, payload) : await createProperty(payload);

    setPublishing(false);
    if (!res.ok) {
      setPublishError(res.error ?? "Não foi possível salvar.");
      return;
    }
    if (!asDraft && !editingId) registrarEvento("publicar_anuncio", { imovelId: targetId, cidade: city });
    if (!editingId) {
      try {
        localStorage.removeItem(DRAFT_KEY_LEGADO);
        if (userId) localStorage.removeItem(draftKey(userId));
      } catch {}
    }
    const destinoQual = irParaQualificacao ? linkQualificacao(res.id ?? targetId) : null;
    router.push(destinoQual ?? "/dashboard/imoveis");
  }

  // Aplica um snapshot de rascunho (localStorage OU servidor) ao formulário — fonte única da restauração.
  function aplicarDraft(d: Record<string, unknown>) {
    // E516: o estado que sai deste rascunho aberto é o ponto de partida do autosave — abrir não é editar.
    aguardandoBaseRef.current = true;
    editouRef.current = false;
    confirmouRef.current = false;
    const s = (v: unknown) => (typeof v === "string" ? v : undefined);
    if (s(d.title)) setTitle(d.title as string);
    setCopiaDe(copiaDoRascunho(d));
    if (s(d.propertyType)) setPropertyType(d.propertyType as string);
    if (s(d.description)) setDescription(d.description as string);
    // 64-B: o aceite do termo de IA volta com o rascunho (só com a versão atual e o mesmo texto).
    const aceite = aceiteRestaurado(d.aceiteIa, s(d.title) ?? "", s(d.description) ?? "");
    setAceitouIa(aceite.marcado);
    setAceiteTexto(aceite.marcado ? impressaoDoTexto(s(d.title) ?? "", s(d.description) ?? "") : null);
    setAvisoAceite(aceite.aviso);
    if (s(d.bedrooms)) setBedrooms(d.bedrooms as string);
    if (s(d.bathrooms)) setBathrooms(d.bathrooms as string);
    if (s(d.areaM2)) setAreaM2(d.areaM2 as string);
    if (s(d.parkingSpots)) setParkingSpots(d.parkingSpots as string);
    if (s(d.maxGuests)) setMaxGuests(d.maxGuests as string);
    if (s(d.minPeriod)) setMinPeriod(d.minPeriod as string);
    if (s(d.maxPeriod)) setMaxPeriod(d.maxPeriod as string);
    if (s(d.availableFrom)) setAvailableFrom(d.availableFrom as string);
    if (s(d.availableUntil)) setAvailableUntil(d.availableUntil as string);
    if (s(d.monthlyPrice)) setMonthlyPrice(d.monthlyPrice as string);
    if (s(d.airbnbMensal)) setAirbnbMensal(d.airbnbMensal as string);
    if (s(d.condoFee)) setCondoFee(d.condoFee as string);
    if (typeof d.descricaoGeradaPorIa === "boolean") setDescricaoGeradaPorIa(d.descricaoGeradaPorIa);
    if (s(d.street)) setStreet(d.street as string);
    if (s(d.numero)) setNumero(d.numero as string);
    if (s(d.complemento)) setComplemento(d.complemento as string);
    setPinoEndereco(pinoDoRascunho(d.pinoEndereco));
    if (s(d.uf)) setUf(d.uf as string);
    if (s(d.neighborhood)) setNeighborhood(d.neighborhood as string);
    if (s(d.city)) setCity(d.city as string);
    if (s(d.cep)) setCep(d.cep as string);
    if (s(d.videoUrl)) setVideoUrl(d.videoUrl as string);
    if (s(d.videoArquivo)) setVideoArquivo(d.videoArquivo as string);
    if (d.videoConteudo && typeof d.videoConteudo === "object") setVideoConteudo(d.videoConteudo as ConteudoFoto);
    if (s(d.internetMbps)) setInternetMbps(d.internetMbps as string);
    if (d.chacara && typeof d.chacara === "object") setChacara(d.chacara as ValorChacara);
    if (typeof d.furnished === "boolean") setFurnished(d.furnished);
    if (typeof d.petsOk === "boolean") setPetsOk(d.petsOk);
    { const f = normalizarFicha(d.fichaDentro); if (f) setFichaDentro(f); }
    if (d.petsRegras && typeof d.petsRegras === "object") setPetsRegras({ ...formDeRegras(), ...(d.petsRegras as Partial<RegrasPetsForm>) });
    if (d.regrasCasa && typeof d.regrasCasa === "object") {
      const base = formDeRegrasCasa();
      const r = d.regrasCasa as Partial<RegrasCasaForm>;
      setRegrasCasa({ ...base, ...r, ligados: { ...base.ligados, ...(r.ligados ?? {}) } });
    }
    if (d.privacidade && typeof d.privacidade === "object") setPrivacidade({ ...PRIVACIDADE_VAZIA, ...(d.privacidade as Partial<Privacidade>) });
    if (typeof d.smokingAllowed === "boolean") setSmokingAllowed(d.smokingAllowed);
    if (typeof d.childrenAllowed === "boolean") setChildrenAllowed(d.childrenAllowed);
    setChegada((atual) => formDeRascunho(d, atual));
    if (typeof d.issuesInvoice === "boolean") setIssuesInvoice(d.issuesInvoice);
    if (d.amenityKeys && typeof d.amenityKeys === "object") setAmenityKeys(d.amenityKeys as Record<string, boolean>);
    if (Array.isArray(d.googlePlaces)) setGooglePlaces(d.googlePlaces as CuratedPlace[]);
    if (Array.isArray(d.manualProximities)) setManualProximities(d.manualProximities as Proximity[]);
    // E145: só a lista com lugares conta como "já buscou"; uma lista vazia guardada (busca que falhou) roda de novo ao entrar.
    if (Array.isArray(d.proxOsm) && d.proxOsm.length > 0) {
      // E952: só volta a lista do MESMO endereço do rascunho (proxChave); a de outro endereço (ou sem chave, de antes do
      // E952) não volta — a busca roda de novo para o endereço atual.
      const chaveRascunho = chaveBuscaPerto(d.cep, d.street, d.numero);
      const cepRascunho = cepValido(d.cep);
      if (d.proxChave === chaveRascunho && cepRascunho) {
        restaurarPerto(d.proxOsm as LugarProximo[], { cep: cepRascunho, rua: String(d.street ?? "").trim() });
        proxBuscadoRef.current = chaveRascunho;
      }
    }
    if (Array.isArray(d.proxDesmarcados)) setProxDesmarcados((d.proxDesmarcados as unknown[]).filter((x): x is string => typeof x === "string"));
    if (Array.isArray(d.iaAnalisadas)) setIaAnalisadas((d.iaAnalisadas as unknown[]).filter((x): x is string => typeof x === "string"));
    setConfirmados(lerConfirmados(d.confirmados));
    if (Array.isArray(d.comodidadesSugeridas)) setComodidadesSugeridas(d.comodidadesSugeridas as string[]);
    if (typeof d.utilitiesEstimate === "number") setUtilitiesEstimate(d.utilitiesEstimate);
    if (d.faixas && typeof d.faixas === "object") setFaixas(d.faixas as Record<string, boolean>);
    if (d.garantias && typeof d.garantias === "object") setGarantias(d.garantias as Record<string, boolean>);
    if (typeof d.prepFee === "number") setPrepFee(d.prepFee);
    if (d.negociacao && typeof d.negociacao === "object") setNegociacao(normalizarNegociacao(d.negociacao));
    // E1322 (regra 3 da ORDEM-DUET-1865): no rascunho, valor por defeito ou sugestão sem confirmação conta como não
    // respondido — o preço e o consumo "sugeridos" voltam vazios, com o valor antigo como sugestão; a posse "own" que
    // nunca foi perguntada volta sem resposta; o modo do consumo volta pela resposta (ORDEM-DUET-1866).
    const respostas = respostasAoAbrirRascunho(d);
    setOwnershipType(respostas.operacao);
    setUtilitiesMode(respostas.modoConsumo);
    if (respostas.limparPreco) setMonthlyPrice("");
    setPrecoSugestaoAntiga(respostas.sugestaoPreco);
    if (respostas.limparConsumo) setUtilitiesEstimate(0);
    setConsumoSugestaoAntiga(respostas.sugestaoConsumo);
    setSugeridos(respostas.sugeridos as CampoSugerido[]);
    // E1435: o tipo gravado só como sugestão da análise (a regra antiga) volta vazio: o dono escolhe-o no Passo 1.
    if (respostas.limparTipo) setPropertyType("");
    if (typeof d.subleaseAuthorized === "boolean") setSubleaseAuthorized(d.subleaseAuthorized);
    if (Array.isArray(d.photos)) setPhotos(d.photos as PhotoItem[]);
    if (Array.isArray(d.subleaseDoc)) setSubleaseDoc(d.subleaseDoc as PhotoItem[]);
    if (typeof d.subleaseDocTipo === "string") setSubleaseDocTipo(d.subleaseDocTipo);
    if (d.qual && typeof d.qual === "object") {
      const q = d.qual as Record<string, unknown>;
      setQual({ baseBadge: !!q.baseBadge, tHome: !!q.tHome, tWork: !!q.tWork });
    }
    // E132-A: rascunho sem o registro da Qualificação (anterior a ela) não volta para as 5 telas.
    setQualConf(estadoDoRascunho(d.qualificacaoConforto) ?? { status: "pulada", respostas: {} });
    // Rascunho sem declaração respondida (anterior ao E132-A ou ainda em branco): não apaga o que veio da qualificação
    // antiga do servidor (as duas leituras chegam em qualquer ordem).
    {
      const salvas = declaracoesDoRascunho(d.declaracoesPasso10);
      if (declaracoesRespondidas(salvas)) setDeclaracoes(salvas);
    }
    // E149-A: o documento enviado no começo do cadastro continua "enviado no início" no Passo 10 depois de recarregar.
    if (d.documentoNoInicio === true) setDocumentoNoInicio(true);
    // Rascunho das ordens antigas (7 etapas) abre na primeira etapa ainda incompleta.
    setStep(etapaDoRascunho(d));
    setEtapaMax(posMaxDoRascunho(d));
    // E614: a navegação do rascunho aberto (para saber se o dono trocou de passo antes de o estado assentar).
    navegacaoBaseRef.current = JSON.stringify([etapaDoRascunho(d), posMaxDoRascunho(d)]);
    // E614 (DUET-1719): retomado, o topo mostra a hora da última gravação — sem edição e em qualquer passo.
    const salvoAs = salvoAsDoRascunho(d);
    if (salvoAs) {
      setSavedAt(salvoAs);
      setSalvoEmMs(Date.parse(d.salvoEm as string));
      setSaveStatus("saved");
    }
  }

  const draftIdRef = useRef<string | null>(null);
  // E1034: o rascunho aberto veio sem o estado do editor (draft_data nulo: a linha só tem as colunas e as fotos). O
  // formulário vazio não é o conteúdo dele: o autosave não grava por cima enquanto nada for preenchido.
  const abertoSemDadosRef = useRef(false);
  // E420: rascunho da URL que não existe ou é de outra conta — avisa, em vez de abrir um cadastro novo em silêncio.
  const [fechado, setFechado] = useState<{ id: string; motivo: MotivoRascunhoFechado } | null>(null);
  // Vale só para o ?draft= atual: "Começar um anúncio novo" (mesma rota, sem ?draft=) já não mostra o aviso.
  const rascunhoFechado = fechado && fechado.id === draftParam ? fechado.motivo : null;
  // P0 (30/10): depois do "Começar outro", a 1ª gravação cria um rascunho NOVO (o servidor não reaproveita o inacabado).
  const comecouOutroRef = useRef(false);
  useEffect(() => {
    if (!draftParam || draftParam === draftIdRef.current) return;
    let alive = true;
    (async () => {
      const r = await abrirRascunho(draftParam).catch(() => ({ ok: false as const, motivo: "indisponivel" as const }));
      if (!alive) return;
      if (!r.ok) {
        // Sem adotar o id nem liberar o formulário: nada é gravado por cima, nenhum rascunho novo nasce daqui.
        setFechado({ id: draftParam, motivo: r.motivo });
        return;
      }
      const d = r.draft;
      // E1035: rascunho sem draft_data — o formulário recebe o que a linha tem gravado (colunas e fotos). Sem conseguir
      // carregar, o rascunho não abre: um formulário vazio gravaria por cima do conteúdo dele na primeira edição.
      let gravado: ImovelGravado | null = null;
      if (rascunhoAbertoSemDados(d)) {
        gravado = await loadPropertyForEdit(draftParam).catch(() => null);
        if (!alive) return;
        if (!gravado) {
          setFechado({ id: draftParam, motivo: "indisponivel" });
          return;
        }
      }
      // A1: rascunho nascido de "Copiar como novo anúncio" e ainda vazio — o conteúdo vem do original (o mesmo leitor da
      // edição, só do dono). Sem conseguir ler o original, não abre (como no E1035). Aplica UMA vez: a primeira gravação
      // já leva a marca "aplicada".
      const copia = copiaDoRascunho(d);
      let origemDaCopia: ImovelGravado | null = null;
      if (copia && !copia.aplicada) {
        origemDaCopia = await loadPropertyForEdit(copia.id).catch(() => null);
        if (!alive) return;
        if (!origemDaCopia) {
          setFechado({ id: draftParam, motivo: "indisponivel" });
          return;
        }
      }
      draftIdRef.current = draftParam;
      abertoSemDadosRef.current = rascunhoAbertoSemDados(d);
      setDraftServerId(draftParam);
      setApproved(true);
      if (d && typeof d === "object") aplicarDraft(d as Record<string, unknown>);
      else if (gravado) aplicarImovelComoBase(gravado);
      if (copia && origemDaCopia) {
        // Sem o que é da casa de lá (fotos, vídeo, documento, endereço exato); quem opera responde-se de novo.
        aplicarImovel(semCercasDaCopia(origemDaCopia));
        setOwnershipType(null);
        setCopiaDe({ ...copia, aplicada: true });
        // A cópia é conteúdo novo deste rascunho: grava já (não é "abrir sem editar").
        aguardandoBaseRef.current = false;
        editouRef.current = true;
      }
      // E660: sem ficha no rascunho, vale a já gravada no imóvel (nunca sobrescreve uma ficha já completa na tela).
      fichaDentroDoImovel(draftParam).then((f) => alive && f && setFichaDentro((atual) => (fichaCompleta(atual) ? atual : f))).catch(() => {});
      enderecoGravadoDoImovel(draftParam).then((e) => alive && setEnderecoSalvo(e)).catch(() => {});
      carregarLimitesNegociacao(draftParam).then((l) => alive && setLimites(l)).catch(() => {});
      if (etapaParam !== null) {
        setStep(etapaParam);
        setEtapaMax((m) => Math.max(m, etapaParam));
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftParam]);

  useEffect(() => {
    if (editId || draftParam) return;
    const raw = sessionStorage.getItem("vivanomads-qualification");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setApproved(true);
    try {
      if (raw) {
        const q = JSON.parse(raw);
        setQual({ baseBadge: !!q.baseBadge, tHome: !!q.tHome, tWork: !!q.tWork });
      }
      localStorage.removeItem(DRAFT_KEY_LEGADO);
    } catch {}
    // Bug 12 (L2): com rascunho no servidor, oferece retomar (banner); sem, usa a cópia local.
    let alive = true;
    const local = (() => {
      try {
        return userId ? localStorage.getItem(draftKey(userId)) : null;
      } catch {
        return null;
      }
    })();
    const aplicarLocal = () => {
      if (!alive) return;
      setEntradaVerificada(true);
      // Cadastro direto (?novo=1): o passo 1 de um anúncio novo; a cópia local vira só a oferta "Continuar de onde parei".
      if (novoDireto) {
        setStep(ORDEM_ETAPAS[0]);
        try {
          const d = local ? (JSON.parse(local) as Record<string, unknown>) : null;
          if (d && rascunhoLocalTemConteudo(d)) setRascunhoLocal(d);
        } catch {}
        return;
      }
      // Um link que já diz o passo (`?etapa=`) é retomada explícita: aplica a cópia local e vai ao passo pedido.
      if (etapaParam !== null) {
        try {
          if (local) aplicarDraft(JSON.parse(local));
        } catch {}
        setStep(etapaParam);
        setEtapaMax((m) => Math.max(m, etapaParam));
        return;
      }
      // "Anunciar imóvel" / "Novo anúncio": sempre a Qualificação; a cópia local vira a oferta "Continuar de onde parei".
      try {
        const d = local ? (JSON.parse(local) as Record<string, unknown>) : null;
        if (d && rascunhoLocalTemConteudo(d)) setRascunhoLocal(d);
      } catch {}
    };
    getLatestDraft()
      .then((d) => {
        if (!alive) return;
        if (d) {
          setExistingDraft({ id: d.id, pct: d.prontidao?.pct ?? 0 });
          setEntradaVerificada(true);
          // Com outro rascunho no servidor (e sem `?draft=`), o caminho de sempre: Passo 1 com a oferta de retomar.
          if (etapaParam !== null) setStep(ORDEM_ETAPAS[0]);
        } else aplicarLocal();
      })
      .catch(aplicarLocal);
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId, draftParam, userId]);

  // Edição: carrega o imóvel do dono e preenche o formulário.
  /**
   * O formulário recebe o que o imóvel tem GRAVADO: as colunas, as tabelas-filhas e as fotos. É a carga da edição e,
   * desde o E1035, a do rascunho que abre sem `draft_data`.
   */
  function aplicarImovel(p: ImovelGravado) {
    setTitle(p.title || "");
    setPropertyType(p.propertyType || "");
    setDescription(p.description || "");
    setBedrooms(p.bedrooms ? String(p.bedrooms) : "");
    setBathrooms(p.bathrooms ? String(p.bathrooms) : "");
    setAreaM2(p.areaM2 ? String(p.areaM2) : "");
    setParkingSpots(p.parkingSpots ? String(p.parkingSpots) : "");
    setMaxGuests(p.maxGuests ? String(p.maxGuests) : "");
    setMinPeriod(String(p.minPeriodDays || 30));
    setMaxPeriod(p.maxPeriodDays ? String(p.maxPeriodDays) : "180");
    setAvailableFrom(p.availableFrom ? p.availableFrom.slice(0, 10) : "");
    setAvailableUntil(p.availableUntil ? p.availableUntil.slice(0, 10) : "");
    setMonthlyPrice(p.monthlyPrice ? String(p.monthlyPrice) : "");
    setAirbnbMensal(p.airbnbMonthlyPrice ? String(p.airbnbMonthlyPrice) : "");
    setNeighborhood(p.neighborhood || "");
    setCity(p.city || "Uberlândia");
    setFurnished(p.furnished ?? true);
    setPetsOk(p.petsAllowed ?? false);
    setPetsRegras(formDeRegras(p.petsRegras));
    if (p.fichaDentro) setFichaDentro(p.fichaDentro);
    setRegrasCasa(formDeRegrasCasa(p.regrasCasa));
    setSmokingAllowed(p.smokingAllowed ?? false);
    setChildrenAllowed(p.childrenAllowed ?? true);
    setChegada(formDeChegada(p.chegadaEPedido));
    {
      const ch = normalizarChacara((p.detalhesAnuncio as { chacara?: unknown } | null | undefined)?.chacara);
      if (ch) setChacara({ acesso: ch.acesso, internet: ch.internet });
      setChacaraPontoGravado(!!ch?.pontoMarcado);
    }
    if (p.privacidade) setPrivacidade(p.privacidade);
    setUtilitiesMode(p.utilitiesMode === "real" ? "real" : "fixed");
    setUtilitiesEstimate(p.utilitiesEstimate ?? 200);
    setCondoFee(p.condoFee ? String(p.condoFee) : "");
    setDescricaoGeradaPorIa(!!p.descricaoGeradaPorIa);
    setIssuesInvoice(!!p.issuesInvoice);
    setPrepFee(p.prepFee ?? 450);
    setLimpezaSaida({ ativa: !!p.checkoutCleaningEnabled, valor: Number(p.checkoutCleaningFee) || 0 });
    setOwnershipType(operacaoValida(p.ownershipType) ? p.ownershipType : "own");
    setSubleaseAuthorized(!!p.subleaseAuthorized);
    setDocOperacaoAnexado(!!p.autorizacaoAnexada);
    setSubleaseDocTipo(p.subleaseDocTipo ?? "");
    setVideoUrl(p.videoUrl || "");
    setVideoArquivo(p.videoArquivo || "");
    setInternetMbps(p.internetMbps ? String(p.internetMbps) : "");
    if (p.negociacao) setNegociacao(p.negociacao);
    setAmenityKeys(Object.fromEntries(amenityKeysFromLabels(p.amenities || []).map((k) => [k, true])));
    setGooglePlaces((p.googlePlaces || []).map((g) => ({ placeId: g.placeId, categoria: g.categoria, rotulo: g.rotulo })));
    // PERTO-B: os do OSM salvos voltam como lista (com "não mostrar" nos ocultos) até a busca nova chegar; manuais à parte.
    const salvas = p.proximities || [];
    const doOsm = salvas.filter((x) => x.origem === "osm");
    setManualProximities(salvas.filter((x) => x.origem !== "osm"));
    if (doOsm.length) {
      restaurarPerto(doOsm.map((x) => ({ tipo: (x.tipo ?? "onibus") as LugarProximo["tipo"], categoria: x.category, nome: x.name, distanciaM: x.distanciaM ?? 0 })), null);
      setProxDesmarcados(doOsm.filter((x) => x.oculto).map((x) => chaveLugar({ tipo: x.tipo, nome: x.name })));
    }
    if (p.faixasAceitas?.length) setFaixas(Object.fromEntries(p.faixasAceitas.map((k) => [k, true])));
    if (p.garantiasAceitas?.length) setGarantias(Object.fromEntries(p.garantiasAceitas.map((k) => [k, true])));
    setPhotos((p.photos || []).map((url, i) => ({ id: `edit-${i}`, url, name: "", path: null, demo: false })));
    // Edição: as fotos atuais já foram "analisadas" (não chama a IA só por abrir).
    setIaAnalisadas(p.photos || []);
  }

  /**
   * E1035 (ORDEM-DUET-179): o rascunho sem `draft_data` abre com o que a linha tem. Como no rascunho comum (E516), abrir
   * não é editar: o estado carregado é o ponto de partida do autosave, e nada é gravado até o dono mexer em algo.
   */
  function aplicarImovelComoBase(p: ImovelGravado) {
    aguardandoBaseRef.current = true;
    editouRef.current = false;
    confirmouRef.current = false;
    navegacaoBaseRef.current = null;
    aplicarImovel(p);
    // E1322: o rascunho sem draft_data nunca respondeu quem opera — a coluna "own" é o padrão do banco, não resposta.
    setOwnershipType(null);
  }

  useEffect(() => {
    if (!editId) return;
    let alive = true;
    (async () => {
      const p = await loadPropertyForEdit(editId);
      if (!alive) return;
      if (!p) {
        setPublishError("Não foi possível carregar este imóvel para edição. Tente novamente.");
        setApproved(true);
        return;
      }
      setEditingId(editId);
      setApproved(true);
      enderecoGravadoDoImovel(editId).then((e) => alive && setEnderecoSalvo(e)).catch(() => {});
      aplicarImovel(p);
      carregarLimitesNegociacao(editId).then((l) => alive && setLimites(l)).catch(() => {});
    })();
    return () => {
      alive = false;
    };
  }, [editId]);

  // 64-B: marcar/desmarcar o aceite guarda a impressão do texto daquele momento.
  function marcarAceite(v: boolean) {
    setAceitouIa(v);
    setAceiteTexto(v ? impressaoDoTexto(title, description) : null);
    setAvisoAceite(null);
  }

  // Auto-save do rascunho + "Salvo ✓". Os limites PRIVADOS da negociação NÃO vão no JSON (salvos à parte).
  const draftJson = JSON.stringify({
    title, propertyType, description, bedrooms, bathrooms, areaM2, parkingSpots, maxGuests,
    minPeriod, maxPeriod, availableFrom, availableUntil, monthlyPrice, airbnbMensal,
    street, numero, complemento, uf, neighborhood, city, cep, videoUrl, videoArquivo, videoConteudo, internetMbps,
    pinoEndereco: pinoValido,
    privacidade, furnished, petsOk, petsRegras, regrasCasa, smokingAllowed, fichaDentro, childrenAllowed, issuesInvoice, ...payloadDaChegada(chegada),
    amenityKeys, googlePlaces, manualProximities, proxOsm, proxChave: proxEstado.alvo && proxEstado.status === "pronto" ? chaveBuscaPerto(proxEstado.alvo.cep, proxEstado.alvo.rua, numero) : null, proxDesmarcados, chacara,
    condoFee, descricaoGeradaPorIa, utilitiesMode, utilitiesEstimate, faixas, garantias, prepFee, negociacao,
    ownershipType, operacaoRespondida: ownershipType !== null, modoConsumoRespondido: utilitiesMode !== null, subleaseAuthorized, step, ordemEtapas: VERSAO_ORDEM_ETAPAS, etapaMax: Math.max(etapaMax, pos),
    iaAnalisadas, sugeridos, comodidadesSugeridas, ...(confirmados ? { confirmados } : {}),
    qual,
    qualificacaoConforto: qualConf,
    declaracoesPasso10: declaracoes,
    copiaDe: copiaDe ? { ...copiaDe, aplicada: true } : undefined,
    documentoNoInicio,
    aceiteIa: aceiteParaRascunho(aceiteValido, title, description),
    photos: photos.filter((p) => p.url && !p.url.startsWith("blob:")),
    subleaseDoc: subleaseDoc.filter((p) => p.url && !p.url.startsWith("blob:")),
    subleaseDocTipo,
  });
  // E700: o salvamento pendente de uma EDIÇÃO real (aguardando os 2 s do debounce). Quem sai da página nesse intervalo
  // não perde a mudança: a saída grava o que estava pendente (antes, a limpeza do efeito cancelava e a declaração sumia).
  const gravacaoPendenteRef = useRef<(() => Parameters<typeof saveDraftData>[0]) | null>(null);
  useEffect(() => () => {
    const montar = gravacaoPendenteRef.current;
    if (!montar) return;
    gravacaoPendenteRef.current = null;
    void saveDraftData(montar()).catch(() => {});
  }, []);
  // E1436 (fatia 1): o "Salvar e sair" do rodapé grava o que estiver por gravar (sem segurar a pessoa mais que
  // LIMITE_SALVAR_AO_SAIR_MS, como no E180) e volta a Meus imóveis, onde o rascunho aparece.
  const [saindo, setSaindo] = useState(false);
  async function salvarESair() {
    setSaindo(true);
    const montar = gravacaoPendenteRef.current;
    gravacaoPendenteRef.current = null;
    try {
      if (montar) await Promise.race([saveDraftData(montar()), new Promise((r) => setTimeout(r, LIMITE_SALVAR_AO_SAIR_MS))]);
    } catch {
      /* a saída acontece de qualquer jeito */
    } finally {
      router.push(HREF_SAIR_ASSISTENTE);
    }
  }
  useEffect(() => {
    gravacaoPendenteRef.current = null; // a execução anterior vale só até esta (o novo conteúdo a substitui)
    if (approved !== true || editId) return;
    // E180: o anúncio novo (vazio) não apaga a cópia local antes de a entrada ser verificada, nem enquanto a retomada
    // dela está oferecida.
    if (!draftParam && !entradaVerificada) return;
    if (rascunhoLocal && !draftBannerDismissed && !draftServerId) return;
    try {
      // E614 (ORDEM-DUET-139): a cópia do navegador também leva a hora da gravação (a retoma por ela mostra "Salvo às").
      if (userId) localStorage.setItem(draftKey(userId), copiaLocalCarimbada(draftJson, localStorage.getItem(draftKey(userId)), new Date()));
    } catch {
      /* cota do navegador cheia — o rascunho ainda tenta o servidor */
    }
    const vazio =
      !title.trim() && !description.trim() && !street.trim() && !neighborhood.trim() && !cep.trim() &&
      photos.length === 0 && !(Number(monthlyPrice) > 0) && !bedrooms && !bathrooms && !areaM2;
    // E1034 (ORDEM-DUET-174): rascunho aberto sem draft_data e nada preenchido — o formulário vazio não é o conteúdo dele;
    // gravar aqui regravava a linha (título, preço, endereço, detalhes) e apagava as fotos só por abrir o assistente.
    if (formularioVazioNaoEDoRascunho({ vazio, abertoSemDados: abertoSemDadosRef.current })) return;
    // E614 (ORDEM-DUET-137): o anúncio vazio não nasce no servidor por aqui; o rascunho que já existe lá grava mesmo sem
    // conteúdo (o passo em que o dono está). Antes, o rascunho só com o tipo nunca gravava o passo.
    if (autosaveSemNadaAGravar({ vazio, rascunhoNoServidor: !!draftIdRef.current })) return;

    let on = true;
    // E516: abrir o rascunho não é edição (vira a base); navegar entre passos grava em silêncio; só mudar o conteúdo
    // mostra "Salvando…" e carimba "Salvo às …".
    const conteudo = conteudoDoRascunho(draftJson);
    let decisao = decisaoAutosave({ aguardandoBase: aguardandoBaseRef.current, editou: editouRef.current, confirmou: confirmouRef.current, base: baseConteudoRef.current, conteudo });
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (decisao === "edicao") setSaveStatus("saving");
    const montarGravacao = () => ({
      id: draftIdRef.current,
      novo: !draftIdRef.current && comecouOutroRef.current,
      title,
      city,
      monthlyPrice: Number(monthlyPrice) || 0,
      neighborhood,
      bedrooms: Number(bedrooms) || 0,
      bathrooms: Number(bathrooms) || 0,
      areaM2: Number(areaM2) || 0,
      description,
      // E614 (DUET-1719): toda gravação (edição ou navegação) carimba a hora; o rascunho retomado mostra "Salvo às".
      data: { ...JSON.parse(draftJson), salvoEm: new Date().toISOString() },
    });
    gravacaoPendenteRef.current = decisao === "edicao" ? montarGravacao : null;
    const t = setTimeout(async () => {
      gravacaoPendenteRef.current = null;
      if (!on) return;
      if (aguardandoBaseRef.current) {
        aguardandoBaseRef.current = false;
        if (!editouRef.current) {
          // O estado do rascunho aberto assentou (o debounce juntou as mudanças da carga): é a base, nada a gravar.
          baseConteudoRef.current = conteudoDoRascunho(draftJson);
          // E614: se nesse meio-tempo o dono confirmou um valor (Continuar) ou trocou de passo, grava em silêncio
          // (sem isto, o passo retomado não persistia: o Continuar antes dos 2 s virava base).
          const navegou = navegacaoBaseRef.current !== null && navegacaoBaseRef.current !== JSON.stringify([step, Math.max(etapaMax, pos)]);
          if (decisaoAutosave({ aguardandoBase: true, confirmou: confirmouRef.current, navegou, base: null, conteudo }) !== "silencioso") return;
          decisao = "silencioso";
        } else {
          // Já houve edição real nesse meio-tempo: grava e carimba como edição.
          decisao = "edicao";
          setSaveStatus("saving");
        }
      }
      // 59-C1: rede (o fetch nem chegou) ≠ recusa do servidor (chegou e o banco disse não, com a causa).
      let res: Awaited<ReturnType<typeof saveDraftData>>;
      try {
        res = await saveDraftData(montarGravacao());
      } catch {
        if (on) {
          setSaveErro(null);
          setSaveStatus("error");
        }
        return;
      }
      if (!on) return;
      if (res.ok) {
        abertoSemDadosRef.current = false; // E1034: esta gravação já deixou o estado do editor no servidor
        if (res.id) {
          const novo = draftIdRef.current !== res.id;
          draftIdRef.current = res.id;
          comecouOutroRef.current = false;
          setDraftServerId(res.id);
          if (novo && !editId) window.history.replaceState(null, "", `/dashboard/imoveis/novo?draft=${res.id}`);
        }
        baseConteudoRef.current = conteudo;
        if (decisao === "edicao") {
          setSaveStatus("saved");
          setSavedAt(new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }));
          setSalvoEmMs(Date.now());
        }
      } else {
        setSaveErro(res.error ?? "o servidor recusou a gravação.");
        setSaveStatus(res.demo ? "saved" : "error");
      }
    }, 2000);
    return () => {
      on = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [approved, draftJson, editId, userId, entradaVerificada, rascunhoLocal, draftBannerDismissed]);

  // Limites privados do rascunho: gravados à parte (tabela só do dono), nunca no JSON do rascunho.
  const limitesJson = JSON.stringify(limites);
  useEffect(() => {
    const id = editingId ?? draftServerId;
    if (!id || editingId) return;
    const t = setTimeout(() => void salvarLimitesNegociacao(id, JSON.parse(limitesJson)).catch(() => {}), 1500);
    return () => clearTimeout(t);
  }, [limitesJson, draftServerId, editingId]);

  // E1432 (rascunho 82eb65d7): o CEP não sabe o número — 38402-288 diz "Minas Gerais" para a Av. Comendador Alexandrino
  // Garcia, 3441, que é no Cazeca. Com rua, número, cidade e UF, o servidor pergunta o bairro DAQUELE número.
  const enderecoDoNumero = { rua: street, numero, cidade: city, uf, cep };
  const chaveDoNumero = chaveBairroDoNumero(enderecoDoNumero);
  const bairroDoNumeroAtual = bairroDoNumero && bairroDoNumero.chave === chaveDoNumero ? bairroDoNumero.bairro : null;
  const podeBuscarNumero = step === ETAPA.endereco && podeBuscarBairroDoNumero(enderecoDoNumero);
  useEffect(() => {
    if (!podeBuscarNumero) return;
    let vivo = true;
    const pedido = { rua: street, numero, cidade: city, uf, cep };
    const chave = chaveBairroDoNumero(pedido);
    const t = setTimeout(() => {
      void fetch("/api/endereco/bairro", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(pedido) })
        .then((r) => (r.ok ? (r.json() as Promise<{ bairro?: unknown }>) : { bairro: null }))
        .catch(() => ({ bairro: null }))
        .then((j) => {
          if (vivo) setBairroDoNumero({ chave, bairro: typeof j.bairro === "string" && j.bairro.trim() ? j.bairro.trim() : null });
        });
    }, 700);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
    // O CEP entra no pedido, mas só rua, número, cidade e UF mudam a resposta (a chave).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [podeBuscarNumero, chaveDoNumero]);
  // Quando chega, e de novo depois de cada resultado do CEP (que põe o dele, de reserva): troca sozinho o bairro do CEP, o
  // vazio e o nome do estado; o resto pergunta. O que a pessoa DIGITOU no Bairro nunca é trocado sozinho (prompt 22).
  useEffect(() => {
    const d = decidirBairroDoNumero({
      doNumero: bairroDoNumeroAtual,
      atual: neighborhood,
      doCep: cepResultado?.tipo === "rua" ? cepResultado.bairro : null,
      uf,
      digitado: digitadosRef.current.has("bairro"),
    });
    if (d === "trocar" && bairroDoNumeroAtual) {
      setNeighborhood(bairroDoNumeroAtual);
      setPerguntaBairroNumero(null);
    } else if (d === "perguntar" && bairroNumeroRecusadoRef.current !== `${chaveDoNumero}|${bairroDoNumeroAtual}`) setPerguntaBairroNumero(bairroDoNumeroAtual);
    else setPerguntaBairroNumero(null);
    // Decide quando chega uma resposta (do número ou do CEP), não a cada tecla no Bairro.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bairroDoNumeroAtual, cepResultado]);

  const unsavedRef = useRef(false);
  useEffect(() => {
    unsavedRef.current = !editId && (saveStatus === "saving" || saveStatus === "error");
  }, [editId, saveStatus]);
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (!unsavedRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  // CEP primeiro (prompt 10) que sempre responde (prompt 20): ViaCEP → BrasilAPI, e cada resultado vira mensagem.
  async function lookupCep(value: string) {
    if (value.replace(/\D/g, "").length !== 8) return;
    setCepLoading(true);
    setCepResultado(null);
    const r = await buscarCep(value, (url) => fetch(url));
    // Prompt 22: o CEP substitui o que a pessoa NÃO digitou (autofill do navegador e valor antigo não contam).
    aplicarNoFormulario(aplicarResultadoCep(r, { rua: street, bairro: neighborhood, cidade: city }, digitadosRef.current));
    setCepResultado(r);
    setCepLoading(false);
    // Achou a rua: o próximo campo é o Número.
    if (r.tipo === "rua") setTimeout(() => document.querySelector<HTMLInputElement>('[data-testid="cadastro-numero"]')?.focus(), 0);
  }

  function aplicarNoFormulario(a: ReturnType<typeof aplicarResultadoCep>) {
    if (a.rua !== undefined) setStreet(a.rua);
    // E429: o bairro do CEP é AUTORITATIVO — entra como veio (antes "Minas Gerais", bairro oficial de Uberlândia, era apagado).
    if (a.bairro !== undefined) setNeighborhood(a.bairro.trim());
    if (a.cidade !== undefined) setCity(a.cidade);
    if (a.uf) setUf(a.uf);
    if (a.perguntarBairro) setBairroDoCep(a.perguntarBairro);
  }

  /** "Buscar pelo endereço" (prompt 20): a opção escolhida preenche o CEP certo (e substitui o que não foi digitado). */
  function escolherEndereco(o: OpcaoEndereco) {
    setCep(formatarCep(o.cep));
    const r: ResultadoCep = { tipo: "rua", rua: o.rua, bairro: o.bairro, cidade: o.cidade, uf: o.uf };
    aplicarNoFormulario(aplicarResultadoCep(r, { rua: street, bairro: neighborhood, cidade: city }, digitadosRef.current));
    setCepResultado(r);
    setTimeout(() => document.querySelector<HTMLInputElement>('[data-testid="cadastro-numero"]')?.focus(), 0);
  }

  /**
   * Matrícula conferida (prompt 19): preenche o que estiver vazio — unidade (complemento), área e vagas — com a
   * etiqueta "veio da matrícula" (tudo editável). Endereço diferente do CEP: só avisa e deixa o dono escolher.
   */
  function aplicarMatricula(m: InfoMatricula) {
    const p = m.preenchimento;
    if (!p) return;
    const marcados = new Set(daMatricula);
    if (p.unidade && !complemento.trim()) {
      setComplemento(p.unidade.slice(0, 60));
      marcados.add("complemento");
    }
    if (p.areaM2 && !((Number(areaM2) || 0) > 0)) {
      setAreaM2(String(p.areaM2));
      marcados.add("area");
    }
    if (p.vagas != null && !parkingSpots) {
      setParkingSpots(String(p.vagas));
      marcados.add("vagas");
    }
    setDaMatricula(marcados);
    setEnderecoMatricula(m.avisos.some((a) => a.codigo === "endereco_diferente") ? p.endereco : null);
  }

  /**
   * E149-A: a matrícula lida no início preenche o endereço (Passo 3) e área, vagas e unidade (Passo 4), com a etiqueta
   * "veio da matrícula", só nos campos ainda vazios. Devolve o resumo para a folha.
   */
  function aplicarMatriculaNoInicio(m: InfoMatricula): string {
    const p = m.preenchimento;
    if (!p) return "";
    const campos = camposDaMatriculaNoInicio(p, { cep, rua: street, numero, bairro: neighborhood, areaM2, vagas: parkingSpots, complemento });
    const marcados = new Set(daMatricula);
    if (campos.includes("endereco")) {
      const e = p.endereco;
      if (e.cep) setCep(formatarCep(e.cep));
      if (e.rua) setStreet(e.rua);
      if (e.numero) setNumero(e.numero.slice(0, 20));
      if (e.bairro?.trim()) setNeighborhood(e.bairro.trim());
      if (e.cidade) setCity(e.cidade);
      if (e.uf) setUf(e.uf.slice(0, 2));
      marcados.add("endereco");
    }
    if (campos.includes("area") && p.areaM2) {
      setAreaM2(String(p.areaM2));
      marcados.add("area");
    }
    if (campos.includes("vagas") && p.vagas != null) {
      setParkingSpots(String(p.vagas));
      marcados.add("vagas");
    }
    if (campos.includes("complemento") && p.unidade) {
      setComplemento(p.unidade.slice(0, 60));
      marcados.add("complemento");
    }
    setDaMatricula(marcados);
    return resumoDoPreenchimento(campos);
  }

  function usarEnderecoMatricula(usar: boolean) {
    const e = enderecoMatricula;
    setEnderecoMatricula(null);
    if (!usar || !e) return;
    if (e.cep) setCep(formatarCep(e.cep));
    if (e.rua) setStreet(e.rua);
    if (e.numero) setNumero(e.numero.slice(0, 20));
    if (e.bairro?.trim()) setNeighborhood(e.bairro.trim());
    if (e.cidade) setCity(e.cidade);
    if (e.uf) setUf(e.uf.slice(0, 2));
    setDaMatricula((atual) => new Set(atual).add("endereco"));
  }

  // PERTO-B: a busca do "O que tem por perto" roda no cadastro novo E na edição, e de novo sempre que o endereço muda
  // (CEP, rua ou número). O servidor usa o cache por CEP; "não mostrar" (desmarcados) é mantido entre buscas.
  async function buscarPerto(corpo: Record<string, unknown>, seq: number = proxEstadoRef.current.seq) {
    proxUltimaBuscaRef.current = corpo;
    let resposta: Parameters<typeof aplicarRespostaPerto>[1];
    try {
      const res = await fetch("/api/proximidades", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
      const data = (await res.json().catch(() => ({}))) as { itens?: LugarProximo[]; fonte?: string; referencia?: { cep: string | null; rua: string | null } };
      resposta = res.ok ? { seq, referencia: data.referencia ?? null, itens: data.itens ?? [], fonte: data.fonte ?? null } : { seq, erro: true };
    } catch {
      resposta = { seq, erro: true };
    }
    const antes = proxEstadoRef.current;
    const depois = mudarPerto((e) => aplicarRespostaPerto(e, resposta));
    // E952: lista nova aceita → os lugares adicionados à mão têm a distância recalculada para o endereço novo.
    if (depois !== antes && depois.status === "pronto") void remedirManuais(depois.seq);
  }
  /** Mudou o endereço: número novo e lista vazia NA HORA (antes do intervalo da busca). */
  function novaBuscaPerto(alvo: AlvoPerto | null) {
    return mudarPerto((e) => iniciarBuscaPerto(e, alvo)).seq;
  }
  async function remedirManuais(seq: number) {
    const comEndereco = manualProximities.filter((m) => (m.endereco ?? "").trim().length >= 3);
    if (!comEndereco.length) return;
    const medidas = await Promise.all(comEndereco.map((m) => medirLugar(m.endereco as string).catch(() => null)));
    if (proxEstadoRef.current.seq !== seq) return; // o endereço mudou de novo no meio
    const porEndereco = new Map(comEndereco.map((m, i) => [m.endereco as string, medidas[i]]));
    setManualProximities((lista) => lista.map((m) => (m.endereco && porEndereco.has(m.endereco) ? { ...m, distanciaM: porEndereco.get(m.endereco) ?? null } : m)));
  }
  useEffect(() => {
    const c = cepValido(cep);
    const chave = chaveBuscaPerto(cep, street, numero);
    if (proxBuscadoRef.current === chave) return;
    // Edição do anúncio salvo sem CEP no formulário: a lista é a do endereço guardado no servidor (busca por propertyId).
    if (proxBuscadoRef.current?.startsWith("anuncio:") && !cep.replace(/\D/g, "")) return;
    // E952: o endereço da lista na tela mudou → ela some NA HORA, mesmo com o endereço novo ainda incompleto.
    if (!c || !street.trim()) {
      if (proxBuscadoRef.current !== null || proxEstadoRef.current.itens !== null) {
        proxBuscadoRef.current = null;
        mudarPerto(invalidarPerto);
      }
      return;
    }
    const seq = novaBuscaPerto({ cep: c, rua: street.trim() });
    proxBuscadoRef.current = null;
    const t = setTimeout(() => {
      proxBuscadoRef.current = chave;
      // E259: o anúncio já salvo leva o id — o servidor só usa o ponto público dele se o endereço for o MESMO (E952).
      void buscarPerto({ cep: c, rua: street, numero, bairro: neighborhood, cidade: city, uf, imovelId: editingId ?? draftServerId ?? draftParam ?? undefined }, seq);
    }, 800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cep, street, numero, neighborhood, city, uf]);
  // Edição (rascunho ou publicado sem o endereço no formulário): ao abrir, busca pelo endereço guardado no servidor.
  useEffect(() => {
    if (!editingId || cepValido(cep) || proxBuscadoRef.current) return;
    proxBuscadoRef.current = `anuncio:${editingId}`;
    const seq = proxEstadoRef.current.itens ? proxEstadoRef.current.seq : novaBuscaPerto(null);
    void buscarPerto({ propertyId: editingId }, seq);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingId, cep]);

  /** Distância do endereço de um lugar adicionado à mão até o do anúncio (calculada no servidor). */
  async function medirLugar(endereco: string): Promise<number | null> {
    const c = cepValido(cep);
    const corpo = c ? { acao: "lugar", endereco, cep: c, rua: street, numero, cidade: city, uf } : editingId ? { acao: "lugar", endereco, propertyId: editingId } : null;
    if (!corpo) return null;
    const res = await fetch("/api/proximidades", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
    const data = (await res.json().catch(() => ({}))) as { distanciaM?: number | null };
    return typeof data.distanciaM === "number" ? data.distanciaM : null;
  }

  // Preço sugerido para imóveis parecidos na região (mediana de anúncios reais; sem dados, nada). Pede nos Detalhes e
  // de novo no Preço: quem avança antes de a resposta chegar não perde a sugestão (corrida vista no laboratório do E104).
  useEffect(() => {
    if ((step !== ETAPA.detalhes && step !== ETAPA.preco) || !city.trim()) return;
    let alive = true;
    precoDaRegiao({ cidade: city, bairro: neighborhood, quartos: Number(bedrooms) || 0 })
      .then((r) => {
        if (!alive) return;
        // E1322: a sugestão fica ao lado do campo; o preço só se grava digitado ou pelo botão "Usar a sugestão".
        setPrecoRegiao(r);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, city, neighborhood, bedrooms]);


  function comecarOutro() {
    setDraftBannerDismissed(true);
    setQualConf({ status: "pendente", respostas: {} });
    setDeclaracoes(DECLARACOES_VAZIAS);
    setTelaQual(0);
    try {
      localStorage.removeItem(DRAFT_KEY_LEGADO);
      if (userId) localStorage.removeItem(draftKey(userId));
    } catch {}
    draftIdRef.current = null;
    comecouOutroRef.current = true;
    abertoSemDadosRef.current = false; // E1034: o rascunho aberto ficou para trás; a marca sai com ele
    setDraftServerId(null);
    setSaveStatus("idle");
    setStep(ORDEM_ETAPAS[0]);
    setEtapaMax(0);
    setTitle("");
    setDescription("");
    setPropertyType("");
    setBedrooms("");
    setBathrooms("");
    setAreaM2("");
    setParkingSpots("");
    setMaxGuests("");
    setMonthlyPrice("");
    setStreet("");
    setNumero("");
    setComplemento("");
    setNeighborhood("");
    setCep("");
    digitadosRef.current.clear();
    setVideoUrl("");
    setPhotos([]);
    setSubleaseDoc([]);
    setAmenityKeys({});
    setGooglePlaces([]);
    setManualProximities([]);
    mudarPerto(invalidarPerto);
    setProxDesmarcados([]);
    proxBuscadoRef.current = null;
    setIaAnalisadas([]);
    setSugeridos([]);
    setConfirmados([]);
    setComodidadesSugeridas([]);
    // E1322: o anúncio novo também nasce sem respostas nos cinco campos.
    setOwnershipType(null);
    setAvailableFrom("");
    setUtilitiesMode(null);
    setUtilitiesEstimate(0);
    setGarantias({ seguro_fianca: false });
    setPrecoSugestaoAntiga(null);
    setConsumoSugestaoAntiga(null);
    // O botão "Começar outro" some com o aviso: o foco volta para o CEP, primeiro campo da etapa 1.
    setTimeout(() => document.querySelector<HTMLInputElement>('[data-testid="cadastro-cep"]')?.focus(), 0);
  }

  // E1435 (classe B): a análise nunca escreve o tipo — ele só nasce da escolha do dono no Passo 1 (ou da correcção).
  function aplicarSugestao(d: SugestaoFotos, analisadas: string[]) {
    const marcados: CampoSugerido[] = [];
    if (d.quartos !== undefined && !bedrooms) {
      setBedrooms(String(d.quartos));
      marcados.push("quartos");
      if (!maxGuests) {
        setMaxGuests(String(capacidadeSugerida(d.quartos)));
        marcados.push("capacidade");
      }
    }
    if (d.banheiros !== undefined && !bathrooms) {
      setBathrooms(String(d.banheiros));
      marcados.push("banheiros");
    }
    // W-3 (coordenador, decisão do #4425): nada fica marcado por causa da foto. As comodidades e o mobiliado que a
    // leitura vê viram sugestões POR MARCAR na 5.3 ("Pela sua foto, parece que o imóvel tem isto…"); só o toque marca.
    // E111-A: a IA não sugere comodidade que o tipo do imóvel não mostra (ex.: elevador numa chácara).
    const tipoEfetivo = propertyType;
    const daFoto = [...(d.comodidades ?? []), ...(d.mobiliado === true ? ["mobiliado"] : [])];
    if (daFoto.length) setComodidadesSugeridas((s) => porMarcar([...s, ...daFoto], marcado, (k) => comodidadeValeParaTipo(k, tipoEfetivo)));
    if (d.titulo && !title.trim()) {
      setTitle(d.titulo);
      marcados.push("titulo");
    }
    if (d.descricao && !description.trim()) {
      setDescription(d.descricao);
      setDescricaoGeradaPorIa(true);
      marcados.push("descricao");
    }
    if (d.titulo || d.descricao) setTextoIaOriginal({ titulo: d.titulo ?? "", descricao: d.descricao ?? "" });
    // Capa sugerida (a sala ou a foto mais clara) vai para a 1ª posição, se o dono ainda não escolheu outra.
    if (typeof d.capa === "number" && analisadas[d.capa]) {
      const url = analisadas[d.capa];
      setPhotos((ps) => {
        const i = ps.findIndex((p) => p.url === url);
        if (i <= 0) return ps;
        const next = [...ps];
        const [capa] = next.splice(i, 1);
        return [capa, ...next];
      });
    }
    setSugeridos((s) => [...new Set([...s, ...marcados])]);
  }

  /*
    Análise das fotos pela IA (prompt 10): roda SOZINHA quando o envio termina e há o mínimo de fotos. Uma chamada
    por rascunho; refaz só se o dono trocar mais de 3 fotos. Falhou ou desligada (prompt 22): a tela diz o motivo e
    oferece "Tentar de novo"; com a IA desligada no servidor, nem chama a rota.
    Nunca sobrescreve o que o dono já escreveu: só campos vazios, e cada sugestão fica marcada "Sugerido · confira".
  */
  const fotosUrls = photos.map((p) => p.url).filter((u) => u && !u.startsWith("blob:"));
  const fotosKey = fotosUrls.join("|");
  // E1431: o controlo da análise (src/lib/ai/analise-fotos-controle.ts) garante que "Analisando" termina sempre — em
  // "feita", em erro com "Tentar de novo" (também por tempo máximo) ou, abaixo do mínimo de fotos, parada. Fotos que
  // mudam a meio: até 3 trocas a análise em curso termina; mais do que isso, recomeça com o conjunto atual.
  const controleIa = useRef<ControleAnalise | null>(null);
  const iaAnalisadasRef = useRef(iaAnalisadas);
  iaAnalisadasRef.current = iaAnalisadas;
  const aplicarSugestaoRef = useRef<(d: SugestaoFotos, escolhidas: string[]) => void>(() => {});
  useEffect(() => {
    aplicarSugestaoRef.current = aplicarSugestao;
  });
  useEffect(() => {
    const c = criarControleAnalise<SugestaoFotos>({
      analisar: analisarFotosDaIa,
      lerAnalisadas: () => iaAnalisadasRef.current,
      aoAnalisadas: setIaAnalisadas,
      aoSugestao: (d, escolhidas) => {
        // Etapa 10 (coordenador, 11/12): o tipo que as fotos viram fica guardado só para o aviso da revisão; não muda
        // nada. Fora do aplicarSugestao (E1435: a análise nunca escreve nem lê o tipo ao aplicar — ele só nasce do dono).
        setTipoDasFotos(d.tipo ?? null);
        aplicarSugestaoRef.current(d, escolhidas);
      },
      aoEstado: (estado, falha) => {
        setIaFalha(falha);
        setIaEstado(estado);
      },
    });
    controleIa.current = c;
    return () => c.desligar();
  }, []);
  useEffect(() => {
    if (editingId) return;
    const t = setTimeout(() => controleIa.current?.pedir(fotosUrls, { liberada: iaFotosLiberada(fotosUrls.length), ligada: iaLigada }), 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fotosKey, editingId, iaLigada]);

  /** "Tentar de novo" (prompt 22): chama a IA outra vez com as fotos de agora. */
  function tentarIaDeNovo() {
    controleIa.current?.tentarDeNovo(fotosUrls, { liberada: iaFotosLiberada(fotosUrls.length), ligada: iaLigada });
  }

  // A frase "A IA preenche o resto pelas fotos" só aparece com a IA ligada (prompt 22).
  useEffect(() => {
    let alive = true;
    fetch("/api/ai/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { fotos?: boolean } | null) => alive && setIaLigada(j?.fotos === true))
      .catch(() => alive && setIaLigada(false));
    return () => {
      alive = false;
    };
  }, []);

  // E132-A — a Qualificação: só no cadastro NOVO (nunca na edição nem num rascunho já aberto), antes do Passo 1. Um
  // link que já diz o passo (?etapa=, ex.: "Resolver" de uma pendência) vai direto a ele.
  // E180 (decisão do Daniel: qualificação primeiro): "Novo anúncio" abre nela MESMO com outro anúncio em andamento — o
  // aviso de retomar fica dentro da Qualificação, em vez de pular para o Passo 1 e esconder a Qualificação.
  const mostrarQualificacao =
    !novoDireto &&
    ((approved === true && !editId && !draftParam && !draftServerId && etapaParam === null && qualConf.status === "pendente") ||
      (approved === true && !editId && qualDoRascunho && !!draftParam && draftServerId === draftParam));
  useEffect(() => {
    if (novoDireto) window.history.replaceState(window.history.state, "", semNovoNaUrl(window.location.pathname, window.location.search));
  }, [novoDireto]);
  // E615: a URL acompanha o passo — `?etapa=` ficava no valor com que a página abriu (etapa=4 nos Passos 5 a 10), e
  // atualizar ou abrir o link devolvia ao passo errado. Regrava a cada troca de passo (e quando o rascunho ganha id,
  // que reescreve a URL com `?draft=`). Fora da Qualificação (senão o recarregar pularia a Qualificação) e da edição
  // (`?id=` abre sempre no Passo 1).
  useEffect(() => {
    if (approved !== true || editId || mostrarQualificacao) return;
    const busca = urlComEtapa(window.location.search, step);
    if (busca !== window.location.search) window.history.replaceState(window.history.state, "", `${window.location.pathname}${busca}`);
  }, [step, approved, editId, mostrarQualificacao, draftServerId]);
  // E415: com rascunho salvo, o resultado da Qualificação credita as provas já feitas (foto na hora, internet medida,
  // ruído) — antes calculava só pelas respostas e o item fotografado seguia como "falta".
  const [provasQual, setProvasQual] = useState<{ id: string; provas: ProvasDoRascunho | null } | null>(null);
  const idProvasQual = mostrarQualificacao ? imovelId : null;
  useEffect(() => {
    if (!idProvasQual) return;
    let vivo = true;
    entradaNivelDoCadastro(idProvasQual)
      .then((e) => vivo && setProvasQual({ id: idProvasQual, provas: e }))
      .catch(() => vivo && setProvasQual({ id: idProvasQual, provas: null }));
    return () => {
      vivo = false;
    };
  }, [idProvasQual, telaQual]);
  const provasDaQualificacao = provasQual && provasQual.id === idProvasQual ? provasQual.provas : null;

  /** Responder: as MESMAS confirmações de conforto e comodidades do Passo 5 (fonte única), e a velocidade da internet. */
  function responderQualificacao(id: string, valor: string | boolean) {
    const respostas: Respostas = { ...qualConf.respostas, [id]: valor };
    setQualConf((q) => ({ ...q, respostas }));
    const r = aplicarRespostas(respostas);
    conf.alterar(r.conforto);
    setAmenityKeys((atual) => {
      const novo = { ...atual };
      for (const k of COMODIDADES_DA_QUALIFICACAO) delete novo[k];
      for (const k of r.comodidades) novo[k] = true;
      return novo;
    });
    if (id === "internet") setInternetMbps(r.internetMbps ?? "");
  }

  /**
   * Decisão do Muse (25/10): "Salvar e sair" / "Começar o cadastro" antes de existir rascunho criam o rascunho NA HORA,
   * só com as respostas (Meus imóveis mostra "Rascunho de anúncio"). Nada se perde.
   */
  async function rascunhoDaQualificacao(status: EstadoQualificacao["status"]): Promise<string | null> {
    const estado: EstadoQualificacao = { status, respostas: qualConf.respostas };
    setQualConf(estado);
    const { conforto } = aplicarRespostas(qualConf.respostas);
    // O rascunho pode já existir (o autosave o criou durante as respostas): as confirmações vão para ele do mesmo jeito.
    if (draftIdRef.current) {
      if (conforto.length) await confirmarConforto(draftIdRef.current, conforto).catch(() => {});
      return draftIdRef.current;
    }
    const dados = { ...JSON.parse(draftJson), qualificacaoConforto: estado };
    try {
      const res = await saveDraftData({ id: null, novo: comecouOutroRef.current, title, city, monthlyPrice: 0, neighborhood, bathrooms: 0, areaM2: 0, description, data: dados });
      if (!res.ok || !res.id) return null;
      draftIdRef.current = res.id;
      comecouOutroRef.current = false;
      // As confirmações gravam ANTES de a tela sair da Qualificação: quem abre o Passo 5 em seguida já as encontra.
      if (conforto.length) await confirmarConforto(res.id, conforto).catch(() => {});
      setDraftServerId(res.id);
      window.history.replaceState(null, "", `/dashboard/imoveis/novo?draft=${res.id}`);
      return res.id;
    } catch {
      return null;
    }
  }

  async function comecarCadastro(etapa: number) {
    setAbrindoCadastro(true);
    await rascunhoDaQualificacao("respondida");
    setAbrindoCadastro(false);
    if (etapa === ETAPA.comodidades) setParteComodidades(2);
    setStep(etapa);
    setEtapaMax((m) => Math.max(m, etapa));
    if (etapa === ETAPA.comodidades) setTimeout(() => document.querySelector('[data-testid="conforto-checklist"]')?.scrollIntoView({ block: "center" }), 300);
    else window.scrollTo({ top: 0 });
  }

  // Bug 12 (L2) + E180: o aviso "anúncio em andamento" — dentro da Qualificação de um anúncio novo e no Passo 1.
  const retomavel = existingDraft ?? (rascunhoLocal ? { id: null, pct: 0 } : null);
  /** "Continuar de onde parei": o rascunho do servidor pela URL; a cópia local, aplicada aqui (retomada explícita). */
  function continuarDeOndeParei() {
    setDraftBannerDismissed(true);
    if (existingDraft) {
      router.push(`/dashboard/imoveis/novo?draft=${existingDraft.id}`);
      return;
    }
    if (rascunhoLocal) {
      aplicarDraft(rascunhoLocal);
      setRascunhoLocal(null);
    }
  }
  const avisoRascunho =
    !editingId && !draftParam && retomavel && !draftServerId && !draftBannerDismissed ? (
      // E195/E166: cartão clean (branco, borda fina), como os do assistente — sem o fundo tingido.
      <div data-testid="rascunho-aviso" className="mb-4 flex flex-col gap-3 rounded-xl border border-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface-2 text-forest">
            <ClipboardCheck className="h-5 w-5" />
          </span>
          <div>
            <p className="font-title text-sm font-semibold text-ink">
              Você tem um anúncio em andamento
              {retomavel.pct > 0 ? ` (${retomavel.pct}% completo)` : ""}
            </p>
            <p className="text-xs text-muted">
              {mostrarQualificacao ? "Este é um anúncio novo e começa pela qualificação." : "Retome de onde parou — seus dados foram salvos automaticamente."}
            </p>
          </div>
        </div>
        {/* E180: no celular os dois botões quebram a linha em vez de passar da borda do cartão. */}
        <div className="flex min-w-0 flex-wrap gap-2 sm:shrink-0">
          <Button variant="outline" size="sm" onClick={comecarOutro}>
            Começar outro
          </Button>
          <Button variant="secondary" size="sm" data-testid="rascunho-continuar" onClick={continuarDeOndeParei}>
            Continuar de onde parei <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    ) : null;

  // E420 / L-88 (t943): o aviso vem ANTES da espera do "approved". Rascunho que não abre não libera o formulário
  // (approved segue null, nada é gravado), e antes disso o return null deixava a página em branco.
  if (rascunhoFechado) {
    const t = TEXTO_RASCUNHO_FECHADO[rascunhoFechado];
    return (
      <div className="w-full rounded-xl border border-line bg-white p-6" role="alert" data-testid="rascunho-fechado" data-motivo={rascunhoFechado}>
        <h2 className="font-title text-xl font-semibold text-ink">{t.titulo}</h2>
        <p className="mt-2 text-sm text-ink">{t.texto}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/dashboard/imoveis" className="font-semibold text-forest underline underline-offset-2" data-testid="rascunho-fechado-meus">
            Ver meus imóveis
          </Link>
          <Link href="/dashboard/imoveis/novo" className="font-semibold text-forest underline underline-offset-2" data-testid="rascunho-fechado-novo">
            Começar um anúncio novo
          </Link>
        </div>
      </div>
    );
  }

  if (approved === null) return null;

  if (mostrarQualificacao) {
    return (
      <Qualificacao
        aviso={avisoRascunho}
        travas={<TravasDePublicacao documento={docEstado} />}
        tela={telaQual}
        respostas={qualConf.respostas}
        provas={provasDaQualificacao}
        confirmados={conf.marcados}
        progressoRascunho={prontidao.pct}
        onResponder={responderQualificacao}
        onTela={(t) => {
          setTelaQual(t);
          window.scrollTo({ top: 0 });
        }}
        onResponderDepois={() => {
          // "Responder depois" leva direto ao Passo 1; as respostas dadas ficam (e vão com o rascunho).
          // E208: a escolha "Começar outro × Continuar de onde parei" mora só na entrada; dentro do anúncio novo, só o estado dele.
          setDraftBannerDismissed(true);
          setQualDoRascunho(false);
          setQualConf((q) => ({ ...q, status: "pulada" }));
          setStep(ETAPA.tipo);
          window.scrollTo({ top: 0 });
        }}
        onComecar={() => {
          setDraftBannerDismissed(true);
          setQualDoRascunho(false);
          void comecarCadastro(ETAPA.tipo);
        }}
        onVerNoCadastro={() => {
          setDraftBannerDismissed(true);
          setQualDoRascunho(false);
          void comecarCadastro(ETAPA.comodidades);
        }}
        onSalvarESair={async () => {
          // E180: UMA saída só — sempre para Meus imóveis. Guardar as respostas é tentado, mas nunca segura a pessoa na
          // tela (antes, uma gravação lenta ou recusada deixava só o ?draft= na barra e a tela parada).
          try {
            if (Object.keys(qualConf.respostas).length)
              await Promise.race([rascunhoDaQualificacao("pendente"), new Promise((r) => setTimeout(r, LIMITE_SALVAR_AO_SAIR_MS))]);
          } catch {
            /* a saída acontece de qualquer jeito */
          } finally {
            router.push(HREF_SAIR_ASSISTENTE);
          }
        }}
        ocupado={abrindoCadastro}
      />
    );
  }

  // Campos do imóvel, repartidos pelos passos 2, 4 e 5 (Prompt 43).
  const camposImovel = {
    propertyType,
    setPropertyType: (v: string) => {
      setPropertyType(v);
      tirarSugestao("tipo");
    },
    tipoSugerido: sugerido("tipo"),
    neighborhood,
    iaEstado,
    sugerido,
    tirarSugestao,
    bedrooms,
    setBedrooms,
    bathrooms,
    setBathrooms,
    maxGuests,
    setMaxGuests,
    areaM2,
    daMatricula,
    setAreaM2,
    parkingSpots,
    setParkingSpots,
    amenityKeys,
    setAmenityKeys,
    comodidadesSugeridas,
    internetMbps,
    setInternetMbps,
    semInternet,
    imovelId: draftServerId ?? editingId,
    proxOsm,
    proxCarregando,
    proxBuscou,
    proxFonte,
    tentarPerto: () => {
      if (proxUltimaBuscaRef.current) void buscarPerto(proxUltimaBuscaRef.current, novaBuscaPerto(proxEstadoRef.current.alvo));
    },
    proxAlvo: proxEstado.alvo,
    medirLugar,
    reportarLugar: imovelId ? (l: LugarProximo, motivo: string) => reportarProximidade(imovelId, l.nome, l.tipo, motivo) : null,
    proxDesmarcados,
    setProxDesmarcados,
    manualProximities,
    setManualProximities,
    editando: !!editingId,
    sugestaoTexto: {
      estado: estadoSugestao,
      aviso: avisoSugestao,
      ehSugestao: !!sugestaoTexto && (title === sugestaoTexto.titulo || description === sugestaoTexto.descricao),
      texto: sugestaoTexto,
      // E613: o cartão oferece a sugestão enquanto houver campo vazio que ela possa preencher.
      podeUsar: !!sugestaoTexto && (camposParaUsarSugestao({ titulo: title, descricao: description }).titulo || camposParaUsarSugestao({ titulo: title, descricao: description }).descricao),
      usar: () => usarSugestao("descricao"),
      gerarDeNovo: () => void pedirSugestao(),
    },
    title,
    setTitle,
    description,
    setDescription: (v: string) => {
      setDescription(v);
      setDescricaoGeradaPorIa(false);
    },
    furnished,
    setFurnished,
    petsOk,
    setPetsOk,
    petsRegras,
    setPetsRegras,
    childrenAllowed,
    setChildrenAllowed,
    smokingAllowed,
    setSmokingAllowed,
    privacidade,
    setPrivacidade,
    qualTHome: qual.tHome,
    erros,
  };
  // E1328 (etapa D, Passo 1): escolher um tipo apaga o erro dele na hora (como o protótipo e como os campos do endereço).
  const escolherTipo = (v: string) => {
    camposImovel.setPropertyType(v);
    setErros((e) => semErro(e, "tipo"));
  };
  // E1328 (etapa C): a prévia ao vivo é uma só — na coluna fixa (computador) e na folha do "Ver prévia" (telemóvel).
  const previa = (
    <PreviaAnuncio
      foto={fotosPrevia[0] ?? null}
      titulo={title}
      tipo={propertyType}
      quartos={Number(bedrooms) || 0}
      areaM2={Number(areaM2) || 0}
      mobiliado={furnished}
      pets={petsOk}
      bairro={neighborhood}
      cidade={city}
      uf={uf}
      publicado={!!editingId}
      tamanhoReal={<BotaoTamanhoReal imovel={previewProperty} className="mt-2" />}
      pronto={editingId ? null : { total: pendencias.total, pct: pendencias.pct }}
      total={Number(monthlyPrice) > 0 ? textosTotalMensal(previewProperty).destaque : null}
    />
  );
  // W-2 (E1323): o que falta para publicar nesta etapa (a mesma conta da revisão).
  const faltaAqui = pendencias.etapas[pos]?.faltam ?? [];
  // O estado do salvamento, no rodapé: "Guardado há 2 s" (a contar), "Salvando…" ou a falha; nada no anúncio ainda vazio.
  const textoDoSalvamento =
    saveStatus === "saved" && salvoEmMs != null ? (
      <GuardadoHa key={salvoEmMs} desde={salvoEmMs} hora={savedAt || null} />
    ) : saveStatus === "saving" ? (
      "Salvando…"
    ) : saveStatus === "error" ? (
      saveErro ? `Não foi possível salvar: ${saveErro}` : "Sem conexão — não salvo"
    ) : null;
  // E1346: o Passo 8 — o número com o botão, a linha honesta (chave posta e <3 parecidos) ou nada (sem chave).
  const estadoPreco = estadoSugestaoPreco({ antiga: precoSugestaoAntiga, regiao: precoRegiao, chavePosta: chaveDaRegiao(city, bedrooms) });

  return (
    <div
      className="w-full"
      // E516 (t309): digitar ou marcar algo é edição — mesmo nos primeiros segundos depois de abrir o rascunho.
      onInputCapture={() => {
        editouRef.current = true;
      }}
      onChangeCapture={() => {
        editouRef.current = true;
      }}
      // E985: escolher um cartão (botão com role radio/checkbox/switch ou aria-pressed) também é edição.
      onClickCapture={(e) => {
        if (cliqueEhEscolha(e.target as Element)) editouRef.current = true;
      }}
    >
      {avisoRascunho}

      {/* E1328 (Cadastro v2, etapa C) — a MOLDURA das telas novas, a mesma do protótipo aprovado (src/components/cadastro-v2):
          no topo, a barra "N de 10 · Nome" com os 10 passos (âmbar onde falta algo para publicar, W-2), na largura da tela;
          no computador, o formulário à esquerda e a prévia ao vivo, fixa, à direita; no telemóvel, "Ver prévia" abre a
          prévia numa folha; no fundo, o rodapé fixo com "Voltar", "Guardado há 2 s" e "Continuar". */}
      <div data-testid="v2-topo-faixa" className="-mx-4 -mt-6 sm:-mx-8">
        <TopoPassos
          n={pos + 1}
          // E1436 (fatia 1): "Etapa N de 10 · Nome" e, no computador, as pílulas com o nome curto.
          texto={textoEtapaTopo(pos)}
          pilula={(n, feita) => textoPilula(n - 1, feita)}
          passos={indicePassos(conferencia, step, etapaMax).map((p) => ({ n: p.n, nome: ETAPAS_E1436[p.n - 1].nome, estado: p.estado, faltam: p.faltam }))}
          // Divergência 5 do #4699: o chip do celular, com o estado real das etapas e da análise das fotos.
          chip={chipDaEtapa({
            atual: pos,
            passos: indicePassos(conferencia, step, etapaMax),
            analiseFotos: analiseFotosDoChip({ iaEstado, analisadas: iaAnalisadas, fotos: fotosUrls, editando: !!editingId }),
          })}
          onIr={(n) => {
            setErros({});
            setPendenciaSaida(null);
            irPara(n - 1);
          }}
        />
      </div>

      {/* A régua das capturas aprovadas: max-w-6xl com 2 rem de margem de cada lado (68 rem de conteúdo), dentro da
          moldura do assistente, que já dá as margens de 16/32 px. */}
      <div
        // Passo 10: o cartão do anúncio e o "Publicar" moram na revisão (E251); a prévia lateral sai e a coluna é uma só.
        className="mx-auto max-w-[68rem] py-8 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12"
        data-testid="novo-duas-colunas"
      >
        {/* E1328 (etapa D, Passo 3): sem o cartão branco do E104 — o desenho aprovado põe o passo direto sobre o fundo. */}
        <div className="min-w-0" data-testid="novo-coluna-form">
          {/* E1328 (etapa C): sem o selo acima do título (as capturas aprovadas abrem no título); o estado do salvamento
              mora no rodapé ("Guardado há 2 s"). */}
          {/* E1436 (fatia 1): o cabeçalho de cada etapa é o do mockup — o título e a linha do porquê. Na etapa 4, as
              comodidades seguem com as suas três partes ("Comodidades · N de 3"), por baixo dos detalhes. */}
          <CabecalhoPasso
            subtitulo={step === ETAPA.detalhes ? COMODIDADES.parte(parteComodidades) : null}
            pergunta={ETAPAS_E1436[pos].titulo}
            ajuda={ETAPAS_E1436[pos].porque}
            testidPergunta="passo-titulo"
          />
          {/* E608: os passos com campo obrigatório (2 a 4) dizem o que o asterisco quer dizer, onde se preenche. O Passo 5
              (etapa D) segue o protótipo aprovado: sem asterisco, a frase "Estes itens são exigidos para publicar." diz. */}
          {/* E1328 (etapa D, Passos 3 e 4): os desenhos aprovados não têm asterisco nem legenda. */}
          {/* E135: "Continuar" recusado SEMPRE diz no próprio passo o que falta (nunca um clique mudo). */}
          {/* E260 (a): a janela curta não entra aqui — o aviso dela, junto das datas, já diz tudo (uma vez só). */}
          {/* DECISÃO do Gerente (#4442): o erro do Passo 7 segue a captura, sem esta caixa — a frase fica junto do campo, e
              a lista do que falta vive no Passo 10 e na Revisão. */}
          {step !== ETAPA.descricao && errosDoResumo(erros).length > 0 && (
            <div role="alert" className="mt-4 rounded-xl border border-red-300 bg-white p-3 text-sm text-red-700" data-testid="passo-erros">
              <p className="font-semibold">Para continuar, falta:</p>
              <ul className="mt-1 list-disc pl-4">
                {errosDoResumo(erros).map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
          )}
          {pendenciaSaida && (
            <div role="status" className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900" data-testid="pendencia-ao-sair">
              <p className="font-semibold">{tituloPendenciaAoSair(pendenciaSaida)}</p>
              <ul className="mt-1 list-disc pl-4">
                {pendenciaSaida.faltam.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
              <p className="mt-1">{NOTA_PENDENCIA_AO_SAIR}</p>
              <button
                type="button"
                onClick={() => {
                  const destino = pendenciaSaida.passo - 1;
                  setPendenciaSaida(null);
                  irPara(destino);
                }}
                className="mt-2 inline-flex min-h-11 items-center font-semibold text-forest underline underline-offset-4"
                data-testid="pendencia-ao-sair-voltar"
              >
                Voltar ao Passo {pendenciaSaida.passo}
              </button>
            </div>
          )}
          <div className="mt-6">
            {step === ETAPA.tipo && (
              <div data-testid="v2-conteudo">
                {/* E1328 (etapa D, Passo 1): o desenho aprovado (TipoVista) — os nove tipos e a linha da identidade; os
                    opcionais em grupos fechados, depois do bloco (W-1): o que a publicação vai pedir (antes, o cartão
                    acima dos tipos, E699) e os atalhos do começo (antes, a linha abaixo dos tipos, E104/E149-A/P1). */}
                <EtapaTipo tipo={propertyType} onTipo={escolherTipo} sugerido={camposImovel.tipoSugerido} erro={erros.tipo ?? null} />
                <GruposFechados
                  grupos={[
                    { id: "documento", titulo: TIPO.grupos.documento, conteudo: <TravasDePublicacao documento={docEstado} noGrupo /> },
                    ...(editingId
                      ? []
                      : [
                          {
                            id: "matricula",
                            titulo: TIPO.grupos.matricula,
                            aberto: matriculaInicioAberta,
                            conteudo: (
                              <>
                                <AtalhoMatricula onComecePelaMatricula={() => setMatriculaInicioAberta(true)} />
                                {matriculaInicioAberta && (
                                  <div className="pb-4">
                                    <MatriculaNoInicio
                                      imovelId={imovelId}
                                      estado={docEstado}
                                      motivos={docMotivos}
                                      novo={docNovo}
                                      onResultado={(e, m, novo) => {
                                        setDocEstado(e);
                                        setDocMotivos(m);
                                        setDocNovo(novo ?? null);
                                        setDocStatus(statusDepoisDoEnvio(vigenteAprovado, e === "aprovado" ? "approved" : e === "corrija" ? "rejected" : e === "revisao" ? "pending" : "none"));
                                        if (e !== "nenhum") setDocumentoNoInicio(true);
                                      }}
                                      onMatricula={aplicarMatriculaNoInicio}
                                      operacao={ownershipType}
                                      onOperacao={setOwnershipType}
                                      onFechar={() => setMatriculaInicioAberta(false)}
                                    />
                                  </div>
                                )}
                              </>
                            ),
                          },
                          { id: "importar", titulo: TIPO.grupos.importar, conteudo: <AtalhoImportar aplicarImportado={aplicarImportado} /> },
                          { id: "ajuda", titulo: TIPO.grupos.ajuda, aberto: pediuAjudaNaUrl(searchParams.get("ajuda")), conteudo: <AtalhoAjuda /> },
                        ]),
                  ]}
                />
              </div>
            )}

            {step === ETAPA.endereco && (
              <div data-testid="v2-conteudo">
              {/* Dúvida 10 do #4587 (Gerente, 14/12, opção (a)): o cabeçalho é o porquê do E1436 e a regra do endereço exato
                  é a do aviso que abre a etapa (E1432); a frase provisória do topo do bloco saiu. */}
              <EtapaOndeFica
                cepResultado={cepResultado}
                avisoBairro={avisoDoBairro(neighborhood, { bairroDoCep: cepResultado?.tipo === "rua" ? cepResultado.bairro : null, cidade: city, uf, bairroDoNumero: bairroDoNumeroAtual })}
                onEscolherEndereco={escolherEndereco}
                cep={cep}
                setCep={(v) => {
                  setCep(v);
                  setErros((e) => semErro(e, "cep"));
                  if (v.replace(/\D/g, "").length === 8) void lookupCep(v);
                  else setCepResultado(null);
                }}
                cepLoading={cepLoading}
                street={street}
                setStreet={(v) => {
                  setStreet(v);
                  setErros((e) => semErro(e, "rua"));
                }}
                marcarDigitado={(c) => digitadosRef.current.add(c)}
                numero={numero}
                setNumero={(v) => {
                  setNumero(v);
                  setErros((e) => semErro(e, "numero"));
                }}
                complemento={complemento}
                setComplemento={setComplemento}
                neighborhood={neighborhood}
                setNeighborhood={setNeighborhood}
                bairroDoCep={bairroDoCep}
                setBairroDoCep={setBairroDoCep}
                bairroDoNumero={perguntaBairroNumero}
                onBairroDoNumero={(usar) => {
                  if (usar && perguntaBairroNumero) setNeighborhood(perguntaBairroNumero);
                  else bairroNumeroRecusadoRef.current = `${chaveDoNumero}|${perguntaBairroNumero}`;
                  setPerguntaBairroNumero(null);
                }}
                city={city}
                setCity={setCity}
                uf={uf}
                setUf={setUf}
                daMatricula={daMatricula}
                enderecoMatricula={enderecoMatricula}
                onEnderecoMatricula={usarEnderecoMatricula}
                pino={pinoValido}
                setPino={(pt) => setPinoEndereco({ ...pt, chave: chaveDoPino })}
                erros={erros}
              />
              </div>
            )}

            {step === ETAPA.fotos && (
              // E1328 (etapa D) — o Passo 2 inteiro é o do protótipo (E1325), com as mesmas peças; a t2296 compara-o todo.
              <div data-testid="v2-conteudo">
                <EtapaFotos
                  photos={photos} setPhotos={mudarFotos} cep={cep} videoUrl={videoUrl} setVideoUrl={setVideoUrl} videoArquivo={videoArquivo} setVideoArquivo={setVideoArquivo} videoConteudo={videoConteudo} setVideoConteudo={setVideoConteudo} passoFotos={passoFotos} iaEstado={iaEstado} iaFalha={iaFalha} onTentarDeNovo={tentarIaDeNovo} erroFotos={erros.fotos}
                  imovelId={editingId ?? draftServerId}
                  abrirVideo={abrirVideoNoPasso2}
                  sugestoesAbertas={sugeridasFotos.length > 0 || comodidadesDetectadas.length > 0 || sugeridasPorMarcar.length > 0}
                  sugestoes={
                    // E142 / W-1: as sugestões das fotos — no Passo 2, num grupo que abre sozinho com sugestões. W-3 (decisão
                    // do #4425): "Pela sua foto, parece que o imóvel tem isto…": o que a leitura viu, POR MARCAR (só o toque
                    // do dono marca), por cima do bloco da detecção, com a frase uma vez só.
                    <>
                    <SugeridasDaFotoVista
                      itens={sugeridasPorMarcar.map((k) => ({ chave: k, rotulo: AMENITY_LABEL[k] ?? k }))}
                      aoMarcar={(k) => {
                        editouRef.current = true;
                        if (k === "mobiliado") setFurnished(true);
                        else setAmenityKeys((a) => ({ ...a, [k]: true }));
                      }}
                      aoDescartar={(k) => {
                        editouRef.current = true;
                        setComodidadesSugeridas((l) => l.filter((x) => x !== k));
                      }}
                    />
                    <SugestoesDasFotos
                      semTitulo={sugeridasPorMarcar.length > 0}
                      propertyId={imovelId}
                      comodidadesMarcadas={Object.keys(amenityKeys).filter((k) => amenityKeys[k])}
                      tipoImovel={propertyType}
                      onComodidade={(k) => {
                        // t389: confirmar a sugestão é um clique (não dispara input/change), mas marca a comodidade — é edição.
                        editouRef.current = true;
                        if (k === "mobiliado") setFurnished(true);
                        else setAmenityKeys((a) => ({ ...a, [k]: true }));
                      }}
                      onSugeridas={setSugeridasFotos}
                      onComodidadesSugeridas={setComodidadesDetectadas}
                      onNivelMudou={() => setNivelVersao((v) => v + 1)}
                    />
                    </>
                  }
                />
              </div>
            )}

            {step === ETAPA.detalhes && parteComodidades === 1 && (
              // E1328 (etapa D, Passo 4): o bloco do protótipo aprovado (DetalhesVista). E1436 (fatia 1): detalhes e
              // comodidades são uma etapa só — os detalhes abrem a primeira parte, com as comodidades por baixo.
              <div className="mb-8 space-y-6" data-testid="v2-bloco-detalhes">
                <EtapaDetalhes
                  bedrooms={bedrooms}
                  setBedrooms={setBedrooms}
                  bathrooms={bathrooms}
                  setBathrooms={setBathrooms}
                  areaM2={areaM2}
                  setAreaM2={setAreaM2}
                  maxGuests={maxGuests}
                  setMaxGuests={setMaxGuests}
                  parkingSpots={parkingSpots}
                  setParkingSpots={setParkingSpots}
                  sugerido={sugerido}
                  tirarSugestao={tirarSugestao}
                  daMatricula={daMatricula}
                  erros={{ banheiros: erros.banheiros, area: erros.area, pessoas: erros.capacidade }}
                />
                {/* TIPO-CHACARA-B: acesso, tipo de internet e o ponto no mapa (obrigatórios para publicar este tipo). */}
                {ehChacara(propertyType) && (
                  <CamposChacara valor={chacara} onChange={setChacara} centro={UBERLANDIA_CENTER} pontoGravado={chacaraPontoGravado} />
                )}
              </div>
            )}

            {step === ETAPA.comodidades && (
              // E1328 (etapa D) — o Passo 5 inteiro é o do protótipo (E1325), com as mesmas peças, e a t2295 compara-o
              // todo com as capturas. Regra W-1 (coordenador, 06/12): os obrigatórios para publicar (padrão mínimo,
              // internet, privacidade) na 5.2; os opcionais na 5.3, em grupos fechados; nada fica de fora da comparação.
              <div data-testid="v2-conteudo" data-parte={parteComodidades}>
                {parteComodidades === 1 && (
                  <QuartosECamasVista
                    quartos={camasDaFicha(fichaDentro)}
                    erro={erroDaParte(1, { faltasFicha: mostrarFaltasFicha, falhaConforto: false, falhaRascunho: false })}
                    escolha={escolhaCama}
                    aoEscolha={setEscolhaCama}
                    aoMudar={(q, k, n) => {
                      editouRef.current = true;
                      setFichaDentro((f) => mudarCama(f, q, k, n));
                    }}
                    aoAdicionar={(q, t) => {
                      editouRef.current = true;
                      setFichaDentro((f) => adicionarCama(f, q, t));
                    }}
                    aoMudarTipo={(q, k, t) => {
                      editouRef.current = true;
                      setFichaDentro((f) => mudarTipoCama(f, q, k, t));
                    }}
                  />
                )}
                {parteComodidades === 2 && (
                  <>
                    {/* Prompt 59-A: o padrão mínimo da Viva é confirmado junto das comodidades; grava sozinho (59-C1). */}
                    <div data-testid="conforto-checklist" data-faltam={ITENS_CONFORTO.filter((i) => !conforto.includes(i.chave)).length}>
                      <PadraoMinimoVista
                        marcados={new Set(conforto)}
                        desabilitado={publishing || !conf.carregado}
                        erro={erroDaParte(2, { faltasFicha: false, falhaConforto: conf.salvamento?.estado === "erro", falhaRascunho: false })}
                        aoAlternar={(k) => conf.alterar(conforto.includes(k) ? conforto.filter((x) => x !== k) : [...conforto, k])}
                      />
                      <CopiaPadraoAConfirmar
                        copia={copiaDe}
                        confirmados={conforto}
                        carregado={conf.carregado}
                        desabilitado={publishing}
                        aoConfirmar={(escolhidos) => {
                          conf.alterar([...new Set([...conforto, ...escolhidos])]);
                          setCopiaDe((c) => (c ? { ...c, padraoMinimo: [] } : c));
                        }}
                      />
                      {conf.salvamento && (
                        <div className="mt-3 flex flex-wrap items-center gap-3" data-testid="conforto-salvamento" data-estado={conf.salvamento.estado} role={conf.salvamento.estado === "erro" ? "alert" : "status"}>
                          <p className={conf.salvamento.estado === "erro" ? "text-sm text-red-700" : "text-sm text-ink"}>
                            {conf.salvamento.estado === "salvando" ? "Salvando…" : conf.salvamento.estado === "salvo" ? "Confirmação salva" : conf.salvamento.erro}
                          </p>
                          {conf.salvamento.estado === "erro" && (
                            <Button type="button" variant="outline" size="sm" onClick={conf.tentarDeNovo} data-testid="conforto-tentar-de-novo">
                              Tentar de novo
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                    {/* W-1: a internet (Mbps), a privacidade e a ficha (E660; decisão do #4425), obrigatórias para publicar,
                        abertas ao lado do padrão mínimo. */}
                    <ObrigatoriosVista
                      mbps={internetMbps}
                      aoMbps={(v) => {
                        editouRef.current = true;
                        setInternetMbps(v);
                      }}
                      semInternet={semInternet}
                      privacidade={privacidade}
                      aoPrivacidade={(v) => {
                        editouRef.current = true;
                        setPrivacidade(v);
                      }}
                      ficha={fichaDentro}
                      aoFicha={(f) => {
                        editouRef.current = true;
                        setFichaDentro(f);
                      }}
                      mostrarFaltasFicha={mostrarFaltasFicha}
                    />
                  </>
                )}
                {parteComodidades === 3 && (
                  <>
                    <ExtrasVista
                      grupos={comodidadesDoTipo(propertyType)}
                      escolhidos={new Set(Object.keys(amenityKeys).filter((k) => amenityKeys[k]))}
                      erro={erroDaParte(3, { faltasFicha: false, falhaConforto: false, falhaRascunho: saveStatus === "error" })}
                      aoAlternar={(k) => {
                        editouRef.current = true;
                        // E603: "Mobiliado completo" é o interruptor de mobiliado (uma fonte só), como nos grupos de antes.
                        if (k === "mobiliado") setFurnished((v) => !v);
                        else setAmenityKeys((a) => ({ ...a, [k]: !a[k] }));
                      }}
                    />
                    {/* W-1: só os opcionais em grupos fechados (o nível abre pelo link do nível, #nivel-cadastro). */}
                    <GruposFechados
                      grupos={[
                        {
                          id: "nivel",
                          titulo: COMODIDADES.grupos.nivel,
                          aberto: abrirNivel,
                          conteudo: (
                            // Adendo 59.1: o nível que o imóvel atinge agora e o que falta para o próximo, item a item, com foto.
                            <div className="pb-4">
                              <NivelNoCadastro propertyId={imovelId} conforto={conforto} sugeridas={sugeridasFotos} recarregar={nivelVersao} />
                            </div>
                          ),
                        },
                        {
                          id: "perto",
                          titulo: COMODIDADES.grupos.perto,
                          conteudo: (
                            <div className="pb-4">
                              <EtapaEncontramos parte="comodidades" {...camposImovel} comodidadesDetectadas={comodidadesDetectadas} soPerto />
                            </div>
                          ),
                        },
                        {
                          id: "acessibilidade",
                          titulo: COMODIDADES.grupos.acessibilidade,
                          conteudo: (
                            // E225-A: a estrutura de acessibilidade (opcional; vira lista no anúncio, sem selo).
                            <div className="pb-4">{imovelId && <EstruturaAcessibilidade propertyId={imovelId} />}</div>
                          ),
                        },
                      ]}
                    />
                  </>
                )}
              </div>
            )}

            {step === ETAPA.regras && (
              // E1328 (etapa D, Passo 6): o passo do protótipo aprovado (RegrasVista); o "Mobiliado" mora só no Passo 5
              // ("Mobiliado completo", E603). W-1: os opcionais do real em grupos fechados, depois do conteúdo.
              <>
                <div data-testid="v2-conteudo">
                  <EtapaRegras
                    valores={{ pets: petsOk, criancas: childrenAllowed, fumar: smokingAllowed, festas: regrasCasa.festas === "permitido" }}
                    aoMudar={(c, v) => {
                      if (c === "pets") setPetsOk(v);
                      else if (c === "criancas") setChildrenAllowed(v);
                      else if (c === "fumar") setSmokingAllowed(v);
                      // As festas são a regra de convivência: ligado = permitidas; desligado = não definida (não aparece).
                      else setRegrasCasa((r) => (v ? { ...r, ligados: { ...r.ligados, festas: true }, festas: "permitido" } : desligarRegra(r, "festas")));
                    }}
                    tipoEntrada={chegada.tipoEntrada}
                    aoTipoEntrada={(t) => setChegada((c) => ({ ...c, tipoEntrada: t }))}
                    senhaTrocada={!!privacidade.senhaTrocadaEstadia}
                    aoSenhaTrocada={(v) => setPrivacidade((p) => ({ ...p, senhaTrocadaEstadia: v }))}
                    erro={faltaEntradaAoPublicar && !chegada.tipoEntrada ? ERRO_DA_ETAPA[6].mensagem : null}
                  />
                </div>
                <GruposFechados
                  grupos={[
                    // E263-A: as condições do dono só com "Aceita pets" ligado; desligado, nenhuma vai junto.
                    ...(petsOk
                      ? [{ id: "pets", titulo: REGRAS_GRUPOS.pets, conteudo: <div className="pb-4"><PetsRegrasCampos value={petsRegras} onChange={setPetsRegras} /></div> }]
                      : []),
                    {
                      id: "convivencia",
                      titulo: REGRAS_GRUPOS.convivencia,
                      conteudo: (
                        // Silêncio, visitas e "Outras regras"; o fumo e as festas são interruptores do desenho, acima.
                        <div className="pb-4" data-testid="cadastro-regras-casa">
                          <RegrasCasaCampos value={regrasCasa} onChange={setRegrasCasa} omitir={["fumo", "festas"]} />
                        </div>
                      ),
                    },
                    {
                      id: "pedido",
                      titulo: REGRAS_GRUPOS.pedido,
                      conteudo: (
                        <div className="pb-4">
                          <ChegadaEPedidoCampos value={chegada} onChange={setChegada} semTipoEntrada />
                        </div>
                      ),
                    },
                  ]}
                />
              </>
            )}

            {step === ETAPA.descricao && (
              // E1328 (etapa D, Passo 7): o passo do protótipo aprovado (TituloVista). A Sugestão do desenho é a de título;
              // a de descrição (com o "a caminho" e o aviso do limite) mora num grupo fechado, depois do conteúdo (W-1).
              <>
                <div data-testid="v2-conteudo">
                  <EtapaTitulo
                    title={title}
                    setTitle={(v) => {
                      setTitle(v);
                      tirarSugestao("titulo");
                    }}
                    description={description}
                    setDescription={(v) => {
                      camposImovel.setDescription(v);
                      tirarSugestao("descricao");
                    }}
                    sugeridoTitulo={sugerido("titulo")}
                    sugeridoDescricao={sugerido("descricao")}
                    // A sugestão de título só se mostra pronta e diferente do que está no campo.
                    sugestaoTitulo={estadoSugestao !== "carregando" && sugestaoTexto && sugestaoTexto.titulo.slice(0, TITULO.maxTitulo) !== title ? sugestaoTexto.titulo : null}
                    aoUsarSugestao={() => usarSugestao("titulo")}
                    erros={erros}
                    bairro={neighborhood}
                    tipo={propertyType}
                    quartos={bedrooms}
                  />
                </div>
                <GruposFechados
                  grupos={[
                    // Só quando há o que dizer: a sugestão a caminho, o aviso do limite, ou a sugestão com a descrição vazia.
                    ...(estadoSugestao === "carregando" || avisoSugestao || (sugestaoTexto && !description.trim())
                      ? [
                          {
                            id: "sugestao-descricao",
                            titulo: TITULO_GRUPOS.sugestaoDescricao,
                            conteudo: (
                              <SugestaoDescricao
                                estado={estadoSugestao}
                                aviso={avisoSugestao}
                                descricao={sugestaoTexto && !description.trim() ? sugestaoTexto.descricao : null}
                                usar={() => usarSugestao("descricao")}
                                gerarDeNovo={() => void pedirSugestao()}
                              />
                            ),
                          },
                        ]
                      : []),
                  ]}
                />
                {/* A1: a cópia publica só com um título diferente do original (o servidor também recusa). */}
                <CopiaAvisoTitulo titulo={title} copia={copiaDe} />
              </>
            )}

            {(step === ETAPA.preco || step === ETAPA.disponibilidade) && (
              // E1328 (etapa D, Passo 9): a Disponibilidade inteira é a do protótipo, com as mesmas peças; a t2297 compara-a toda.
              // ORDEM-DUET-2330 (Passo 8): o Preço também mora no contentor do v2 (PrecoVista, a vista do protótipo).
              <div data-testid="v2-conteudo">
              <EtapaPreco
                parte={step === ETAPA.preco ? "preco" : "disponibilidade"}
                imovelId={imovelId}
                sugerido={sugerido}
                tirarSugestao={tirarSugestao}
                monthlyPrice={monthlyPrice}
                setMonthlyPrice={(v) => {
                  setMonthlyPrice(v);
                  confirmar("preco");
                }}
                sugestaoPreco={estadoPreco.tipo === "numero" ? estadoPreco.valor : null}
                semParecidos={estadoPreco.tipo === "poucos"}
                sugestaoConsumo={consumoSugestaoAntiga ?? consumoSugerido(Number(bedrooms) || 1)}
                bedrooms={bedrooms}
                condoFee={condoFee}
                setCondoFee={setCondoFee}
                utilitiesMode={utilitiesMode}
                setUtilitiesMode={setUtilitiesMode}
                utilitiesEstimate={utilitiesEstimate}
                setUtilitiesEstimate={setUtilitiesEstimate}
                availableFrom={availableFrom}
                setAvailableFrom={setAvailableFrom}
                availableUntil={availableUntil}
                setAvailableUntil={setAvailableUntil}
                minPeriod={minPeriod}
                setMinPeriod={(v) => {
                  setMinPeriod(v);
                  confirmar("periodo");
                }}
                maxPeriod={maxPeriod}
                setMaxPeriod={setMaxPeriod}
                faixas={faixas}
                setFaixas={setFaixas}
                garantias={garantias}
                setGarantias={(fn) => {
                  setGarantias(fn);
                  confirmar("garantia");
                }}
                prepFee={prepFee}
                setPrepFee={setPrepFee}
                negociacao={negociacao}
                setNegociacao={setNegociacao}
                limites={limites}
                setLimites={setLimites}
                erros={erros}
              />
              </div>
            )}

            {step === ETAPA.documentos && (
              // E1436 (fatia 1): a etapa 9, "Documentos e confiança" — o documento do imóvel, a identidade, quem opera e as
              // declarações, que antes moravam na revisão (as peças e as regras são as mesmas).
              <div data-testid="v2-conteudo">
                <EtapaDocumentos
                  operacao={ownershipType}
                  setOperacao={setOwnershipType}
                  documentoOperacao={
                    <DocumentoDaOperacao
                      ownershipType={ownershipType}
                      subleaseAuthorized={subleaseAuthorized}
                      setSubleaseAuthorized={setSubleaseAuthorized}
                      subleaseDoc={subleaseDoc}
                      setSubleaseDoc={(d) => {
                        setSubleaseDoc(d);
                        if (d.length) setErros(({ sublocacao: _resolvido, ...resto }) => resto);
                      }}
                      docOperacaoAnexado={docOperacaoAnexado}
                      subleaseDocTipo={subleaseDocTipo}
                      setSubleaseDocTipo={(t) => {
                        setSubleaseDocTipo(t);
                        setErros(({ sublocacao: _resolvido, ...resto }) => resto);
                      }}
                      faltaOperacao={ownershipType === null ? FALTA_RESPOSTA_OPERACAO : faltaOperacao}
                    />
                  }
                  declaracoes={declaracoes}
                  setDeclaracoes={setDeclaracoes}
                  emCondominio={tipoEmCondominio(propertyType)}
                  documentoImovel={
                    <DocumentoDoImovel
                      imovelId={imovelId}
                      docEstado={docEstado}
                      docMotivos={docMotivos}
                      docNovo={docNovo}
                      onDocumento={(e, m, novo) => {
                        setDocEstado(e);
                        setDocMotivos(m);
                        setDocNovo(novo ?? null);
                        setDocStatus(statusDepoisDoEnvio(vigenteAprovado, e === "aprovado" ? "approved" : e === "corrija" ? "rejected" : e === "revisao" ? "pending" : "none"));
                      }}
                      onMatricula={aplicarMatricula}
                      enderecoSalvo={enderecoSalvo}
                      linhaDocumentoInicio={documentoNoInicio ? linhaDocumentoDoInicio(docEstado) : null}
                      onFaltaDocumento={(campos) => {
                        setErros((e) => ({ ...e, ...Object.fromEntries(campos.map((c) => [c, ERRO_CAMPO_ENDERECO[c]])) }));
                        // E104: os campos do endereço moram no Passo 3 — leva até lá e põe o foco no primeiro que falta.
                        if (!campos.length) return;
                        irPara(ETAPA.endereco);
                        setTimeout(() => {
                          const campo = document.querySelector<HTMLInputElement>(`[data-testid="${TESTID_CAMPO_ENDERECO[campos[0]]}"]`);
                          campo?.scrollIntoView({ block: "center" });
                          campo?.focus({ preventScroll: true });
                        }, 400);
                      }}
                      cep={cep}
                      street={street}
                      numero={numero}
                      neighborhood={neighborhood}
                      city={city}
                      ownershipType={ownershipType}
                    />
                  }
                />
              </div>
            )}

            {step === ETAPA.revisao && (
              // E1328 (etapa D, Passo 10): a Revisão do protótipo (RevisaoVista), com os dados do rascunho.
              <div data-testid="v2-conteudo">
                <EtapaRevisar
                  pendencias={pendencias}
                  onResolver={resolverItem}
                  tipo={propertyType}
                  onTipo={escolherTipo}
                  avisoTipo={avisoTipoDasFotos(propertyType, tipoDasFotos)}
                  dados={linhasDoImovel({ bairro: neighborhood, cidade: city, quartos: bedrooms, camas: totalDeCamas(fichaDentro), banheiros: bathrooms, pessoas: maxGuests, mobiliado: furnished })}
                  onAlterar={(l) => irPara(l.etapa, l.parte)}
                  convencaoNaoSei={tipoEmCondominio(propertyType) && declaracoes.convencao === "unknown"}
                  caucao={caucaoDoAnuncio(Number(monthlyPrice) || 0, Number(minPeriod) || 30)}
                  editingId={editingId}
                  publishing={publishing}
                  publish={publish}
                  aceitouIa={aceiteValido}
                  setAceitouIa={marcarAceite}
                  avisoAceite={termoJaAceito ? null : textoMudouDepoisDoAceite ? AVISO_TEXTO_MUDOU : avisoAceite}
                  termoJaAceito={termoJaAceito}
                  publishError={publishError}
                  motivoTravado={motivoTravado}
                  onMotivo={irAoQueFalta}
                  chacara={ehChacara(propertyType) ? { acesso: chacara.acesso, internet: chacara.internet, pontoMarcado: !!chacara.ponto || chacaraPontoGravado } : null}
                />
              </div>
            )}

          </div>
          {/* W-2 (E1323): o que falta PARA PUBLICAR nesta etapa, perto do Continuar; avançar segue livre. A revisão tem a sua lista. */}
          {faltaAqui.length > 0 && step !== ETAPA.revisao && <ParaPublicarFalta itens={faltaAqui} />}
          {/* No telemóvel, sem a prévia lateral, "Ver prévia" abre-a numa folha (com o "Ver no tamanho real", E242), em
              todos os passos (E1328, etapa D: também na revisão, como no protótipo). */}
          <div className="mt-6 lg:hidden" data-testid="previa-ver-passo">
            <VerPrevia>{previa}</VerPrevia>
          </div>
        </div>

        {/* E1328 (etapa D, Passo 10): a prévia lateral fica também na revisão, como nas capturas aprovadas a 1440. */}
        <aside className="hidden lg:block" aria-label="Prévia do anúncio ao vivo" data-testid="novo-resumo">
          <div className="sticky top-24">{previa}</div>
        </aside>
      </div>

      {/* E107: a faixa fixa "Fotos: N de 8" do celular saiu. As fotos moram só no Passo 2, com o contador e o envio da
          própria página (antes a faixa vazava para os outros passos e, no Passo 2, repetia o contador). */}
      {/* CADASTRO-MOLDURA: o rodapé do fluxo, igual nos passos 1 a 10 — "Passo N de 10" com a barra, "Voltar" (passos
          2–10) e um só primário: "Continuar"; no Passo 10, "Publicar anúncio" (o mesmo publish da revisão). */}
      <RodapeCadastro
        n={pos + 1}
        total={ORDEM_ETAPAS.length}
        // E1436 (fatia 1): como no mockup, a revisão não tem "Voltar" (as pílulas do topo levam a qualquer etapa).
        voltar={pos > 0 && pos < ULTIMA_ETAPA ? { onClick: voltarEtapa } : null}
        // E1436 (fatia 1): o "Salvar e sair" (do mockup). Na edição de um anúncio publicado não há gravação automática:
        // lá guarda-se pelo "Salvar e sair" da revisão (etapa 10, 11/12: um só botão de guardar).
        secundario={
          editId ? null : (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => void salvarESair()}
              disabled={saindo}
              className="inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-forest"
              data-testid="cadastro-salvar-sair"
            >
              {SALVAR_E_SAIR}
            </button>
          )
        }
        // E1436 (fatia 1): a faixa "✓ Guardado automaticamente", sempre visível; se a gravação falhar, a faixa diz isso.
        faixa={
          <p
            className={cn("border-b border-line px-4 py-1 text-center text-xs font-semibold", saveStatus === "error" ? "bg-red-50 text-red-700" : "bg-sage-100 text-forest")}
            data-testid="faixa-guardado"
            data-estado={saveStatus === "error" ? "erro" : "ok"}
          >
            {saveStatus === "error" ? (
              textoDoSalvamento
            ) : (
              <span className="inline-flex items-center gap-1">
                <Check className="h-3 w-3" aria-hidden /> {GUARDADO_AUTOMATICAMENTE}
              </span>
            )}
          </p>
        }
        guardado={textoDoSalvamento}
        guardadoErro={saveStatus === "error"}
        // No computador, o motivo do "Publicar anúncio" travado fica ao lado dele (no telemóvel, no fim do passo).
        motivo={pos === ULTIMA_ETAPA && !publishing ? motivoTravado : null}
        ids={{ rodape: "assistente-rodape", voltar: "cadastro-voltar", guardado: "estado-salvamento" }}
        estadoGuardado={saveStatus}
        primario={
          pos < ULTIMA_ETAPA ? (
            <Button
              size="lg"
              // E135: com o teclado aberto (celular), o 1º toque só tirava o foco do campo e o clique se perdia.
              onMouseDown={(e) => e.preventDefault()}
              onClick={avancarEtapa}
              // E133/E602: no Passo 2, desabilitado de verdade só com foto sinalizada (a contagem segura só o Publicar).
              disabled={step === ETAPA.fotos && fotosBloqueiamAvanco(passoFotos)}
              // E135: o botão diz o que falta no title; o clique mostra no passo.
              title={step === ETAPA.fotos && fotosBloqueiamAvanco(passoFotos) ? (motivoAvancoFotos(passoFotos) ?? undefined) : faltaNoPasso.length ? `Falta: ${faltaNoPasso.join(" ")}` : undefined}
              data-pendente={faltaNoPasso.length > 0 ? "1" : undefined}
              className="shrink-0 sm:min-w-40"
              data-testid="cadastro-continuar"
            >
              {ROTULOS_RODAPE.continuar} <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
          ) : (
            // E1328 (etapa D, Passo 10): o "Publicar anúncio" mora no rodapé em todas as larguras, como no protótipo.
            <Button size="lg" onMouseDown={(e) => e.preventDefault()} onClick={() => publish(false)} disabled={publishing || !podePublicar} title={motivoTravado ?? undefined} className="shrink-0" data-testid="publicar-anuncio">
              {/* Etapa 10 (coordenador, 11/12): um só botão de guardar ("Salvar e sair", na revisão); o principal é "Publicar anúncio". */}
              {publishing ? "Salvando..." : "Publicar anúncio"}
            </Button>
          )
        }
      />
    </div>
  );
}
