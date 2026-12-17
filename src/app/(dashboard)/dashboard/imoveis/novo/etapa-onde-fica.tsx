"use client";

import type { NovoEnvio } from "@/lib/documento/vigente";
import { CartaoEscolha } from "@/components/anuncio/escolha-assistente";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { pediuAjudaNaUrl } from "@/lib/anuncio/pedir-ajuda";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { ImportarAnuncio } from "@/components/property/importar-anuncio";
import { AjudaPublicar } from "@/components/property/ajuda-publicar";
import type { AnuncioOrganizado } from "@/lib/anuncio/importar-anuncio";
import { DocumentoUploader } from "@/components/documento-uploader";
import { DocumentoVinculo, type EstadoDocumentoTela } from "@/components/anuncio/documento-vinculo";
import type { CampoEnderecoDoc, EnderecoDoc } from "@/lib/documento/endereco-documento";
import { EtapaIdentidade } from "@/components/anuncio/etapa-identidade";
import { IdentidadeOpcional } from "@/components/anuncio/identidade-opcional";
import type { PhotoItem } from "@/components/photo-uploader";
import { DOC_AUTORIZACAO, exigeAutorizacao, TIPOS_DOC_GESTAO, type Operacao } from "@/lib/anuncio/operacao";
import { LocationDatalist } from "@/lib/locations";
import { CITIES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { TEXTO_CEP_SEM_REDE, buscarPorEndereco, digitosCep, formatarCep, mensagemCep, type OpcaoEndereco, type ResultadoCep } from "@/lib/cep/buscar";
import { digitadoPelaPessoa, type CampoEndereco } from "@/lib/cep/aplicar";
import { Erro, Toggle } from "./campos";
import { BuscaEndereco } from "./busca-endereco";
import type { DeclaracoesPasso10 } from "@/lib/anuncio/requisitos-passo10";
import { EnderecoVista, MapaCarregando, VistaPublicaEndereco } from "@/components/cadastro-v2/etapa-endereco";
import { geocodeForSave } from "@/lib/integrations/geocoding";
import type { InfoMatricula } from "@/components/anuncio/matricula-resultado";
import type { PreenchimentoMatricula } from "@/lib/documento/conferencia-matricula";

/** A cidade está entre as liberadas? (comparação sem acento e sem maiúscula). */
function cidadeLiberada(cidade: string): boolean {
  const n = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
  return CITIES.some((c) => n(c.name) === n(cidade));
}

/** A cidade da busca pela rua quando o campo da cidade ainda está vazio (a cidade onde a Viva começou). */
const CIDADE_PADRAO = "Uberlândia";

/** Prompt 19: o valor que veio da matrícula (editável) leva a etiqueta, junto do campo. */
const VeioDaMatricula = () => (
  <span className="mt-2 inline-flex items-center rounded-full bg-sage-100 px-2 py-1 text-[11px] font-semibold text-forest" data-testid="veio-da-matricula">
    veio da matrícula
  </span>
);

/** "38408-100" ou "38408100", sem mais nada. */
const ehSoCep = (t: string) => /^\d{5}-?\d{3}$/.test(t.trim());

/** O mapa onde o dono arrasta o pino (o mesmo da chácara); só no navegador. */
// Pista 3 (#4843): enquanto o pedaço do Leaflet carrega, a caixa mantém o pino que já mostrava (sem janela vazia, t621).
const MapaMarcarPonto = dynamic(() => import("@/components/anuncio/mapa-marcar-ponto"), { ssr: false, loading: () => <MapaCarregando /> });

/**
 * Passo 3 — Endereço. E1328 (etapa D): o desenho aprovado é a EnderecoVista, a peça partilhada com o protótipo — a
 * busca pelo CEP ou pela rua, os seis campos e o mapa com o pino. O que só o real faz continua: o CEP preenche rua,
 * bairro e cidade (ViaCEP e, se não achar, BrasilAPI) e diz sempre o que achou; "buscar pelo endereço" quando o CEP não
 * serve; o conflito com a matrícula; o bairro do CEP; a cidade fora da área. Tudo isso fica junto do campo, só quando há o
 * que dizer (W-1). O pino é de verdade: arrastável, do endereço a que pertence (pino-endereco.ts).
 * Quem opera, identidade, documento do imóvel e importar/ajuda NÃO moram aqui (ver DocumentoDaOperacao e os atalhos).
 */
export function EtapaOndeFica(p: {
  cep: string;
  setCep: (v: string) => void;
  cepLoading: boolean;
  /** Resposta da busca do CEP (prompt 20): sempre vira mensagem na tela. */
  cepResultado: ResultadoCep | null;
  onEscolherEndereco: (o: OpcaoEndereco) => void;
  street: string;
  setStreet: (v: string) => void;
  /** Prompt 22: a pessoa digitou neste campo (o CEP não troca mais). O autofill do navegador não marca. */
  marcarDigitado: (c: CampoEndereco) => void;
  numero: string;
  setNumero: (v: string) => void;
  complemento: string;
  setComplemento: (v: string) => void;
  neighborhood: string;
  setNeighborhood: (v: string) => void;
  bairroDoCep: string | null;
  /** E429: aviso (não bloqueia) — bairro digitado diverge do CEP e tem nome de estado/sigla/país/cidade. */
  avisoBairro?: string | null;
  setBairroDoCep: (v: string | null) => void;
  /** E1432: o bairro do NÚMERO, quando o campo tem outra coisa — a página pergunta qual vale (null = nada a perguntar). */
  bairroDoNumero?: string | null;
  onBairroDoNumero?: (usar: boolean) => void;
  city: string;
  setCity: (v: string) => void;
  uf: string;
  /** E1432: o Estado é campo próprio (a sigla, duas letras). */
  setUf: (v: string) => void;
  daMatricula?: Set<string>;
  /** Endereço da matrícula quando é diferente do CEP: o dono escolhe qual vale. */
  enderecoMatricula?: PreenchimentoMatricula["endereco"] | null;
  onEnderecoMatricula?: (usar: boolean) => void;
  /** O pino que o dono arrastou, se for deste endereço (a página confere a chave). */
  pino: { lat: number; lng: number } | null;
  setPino: (pt: { lat: number; lng: number }) => void;
  erros: Record<string, string>;
}) {
  const foraDaArea = !!p.city.trim() && !cidadeLiberada(p.city);
  // Erro de formato do CEP só ao sair do campo (nunca enquanto a pessoa digita).
  const [cepSaiu, setCepSaiu] = useState(false);
  const [buscaAberta, setBuscaAberta] = useState(false);
  // A busca pelo CEP ou pela rua: null = mostra o endereço preenchido ("Rua …, 1200"); texto = o que a pessoa digita.
  const [busca, setBusca] = useState<string | null>(null);
  // As opções da última rua buscada (só aparecem enquanto a busca ainda diz essa rua).
  const [achadas, setAchadas] = useState<{ para: string; lista: OpcaoEndereco[]; semRede: boolean } | null>(null);
  const ruaDaBusca = busca !== null && !ehSoCep(busca) && busca.trim().length >= 3 ? busca : null;
  const opcoes = ruaDaBusca !== null && achadas?.para === ruaDaBusca ? achadas : null;
  const digitosDoCep = p.cep.replace(/\D/g, "").length;
  const r = p.cepResultado;
  const podeBuscarPeloEndereco = r?.tipo === "nao_encontrado" || r?.tipo === "cidade" || r?.tipo === "faixa";

  // A rua digitada na busca procura as opções do ViaCEP na cidade (um instante depois da última tecla).
  useEffect(() => {
    if (ruaDaBusca === null) return;
    let vivo = true;
    const t = setTimeout(() => {
      void buscarPorEndereco(p.uf || "MG", p.city || CIDADE_PADRAO, ruaDaBusca.split(",")[0], (url) => fetch(url)).then((res) => {
        if (vivo) setAchadas({ para: ruaDaBusca, lista: res.opcoes, semRede: res.semRede });
      });
    }, 500);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [ruaDaBusca, p.uf, p.city]);

  // O ponto do endereço (para onde o pino vai antes de o dono o arrastar).
  const temRuaECidade = !!p.street.trim() && !!p.city.trim();
  const [pontoDoEndereco, setPontoDoEndereco] = useState<{ lat: number; lng: number } | null>(null);
  useEffect(() => {
    if (!temRuaECidade) return;
    let vivo = true;
    const t = setTimeout(() => {
      void geocodeForSave({ street: [p.street, p.numero].map((s) => s.trim()).filter(Boolean).join(", "), neighborhood: p.neighborhood, city: p.city }).then((c) => {
        if (vivo) setPontoDoEndereco({ lat: c.lat, lng: c.lng });
      });
    }, 600);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [temRuaECidade, p.street, p.numero, p.neighborhood, p.city]);
  const pontoDoPino = p.pino ?? pontoDoEndereco;

  const textoDaBusca = busca ?? (p.street.trim() ? [p.street.trim(), p.numero.trim()].filter(Boolean).join(", ") : "");
  const linkBuscar = (
    <button type="button" className="font-semibold underline" onClick={() => setBuscaAberta(true)} data-testid="cep-buscar-endereco">
      buscar pelo endereço
    </button>
  );

  return (
    <div data-testid="etapa-onde-fica">
      <EnderecoVista
        valores={{
          busca: textoDaBusca,
          cep: p.cep,
          rua: p.street,
          numero: p.numero,
          complemento: p.complemento,
          bairro: p.neighborhood,
          cidade: p.city,
          estado: p.uf,
        }}
        aoMudar={(campo, valor, ev) => {
          if (campo === "busca") {
            const texto = valor;
            setBusca(texto);
            // Um CEP (e só um CEP) vai ao campo do CEP, que busca rua, bairro e cidade; o resto é o nome da rua.
            const cepDigitado = ehSoCep(texto) ? digitosCep(texto) : null;
            if (cepDigitado) p.setCep(formatarCep(cepDigitado));
          } else if (campo === "cep") {
            const d = valor.replace(/\D/g, "").slice(0, 8);
            p.setCep(d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d);
          } else if (campo === "rua") {
            if (digitadoPelaPessoa(ev.nativeEvent)) p.marcarDigitado("rua");
            p.setStreet(valor);
          } else if (campo === "numero") p.setNumero(valor.slice(0, 20));
          else if (campo === "complemento") p.setComplemento(valor.slice(0, 60));
          else if (campo === "bairro") {
            if (digitadoPelaPessoa(ev.nativeEvent)) p.marcarDigitado("bairro");
            p.setNeighborhood(valor);
          } else if (campo === "cidade") {
            if (digitadoPelaPessoa(ev.nativeEvent)) p.marcarDigitado("cidade");
            p.setCity(valor);
          } else if (campo === "estado") p.setUf(valor.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase());
        }}
        erros={{ cep: p.erros.cep, rua: p.erros.rua, numero: p.erros.numero, bairro: p.erros.bairro, cidade: p.erros.cidade }}
        atributos={{
          busca: { "data-testid": "cadastro-busca-endereco", name: "vn-cadastro-a0", autoComplete: "off", onBlur: () => setBusca((b) => (b !== null && !b.trim() ? null : b)) },
          // Prompt 22: sem autofill no endereço — o Chrome preenchia o endereço SALVO (outra cidade) antes do ViaCEP.
          cep: { "data-testid": "cadastro-cep", name: "vn-cadastro-a1", id: "vn-cadastro-a1", autoComplete: "off", inputMode: "numeric", maxLength: 9, autoFocus: true, onBlur: () => setCepSaiu(true), onFocus: () => setCepSaiu(false) },
          rua: { "data-testid": "cadastro-rua", name: "vn-cadastro-a2", autoComplete: "off" },
          numero: { "data-testid": "cadastro-numero", name: "vn-cadastro-a3", autoComplete: "off", inputMode: "text" },
          complemento: { "data-testid": "cadastro-complemento", name: "vn-cadastro-a4", autoComplete: "off" },
          bairro: { "data-testid": "cadastro-bairro", name: "vn-cadastro-a5", autoComplete: "off", list: "novo-bairros" },
          cidade: { "data-testid": "cadastro-cidade", name: "vn-cadastro-a6", autoComplete: "off" },
          estado: { "data-testid": "cadastro-estado", name: "vn-cadastro-a7", autoComplete: "off" },
        }}
        junto={{
          busca: opcoes ? (
            <div className="mt-2" role="status" data-testid="busca-opcoes">
              {opcoes.lista.length === 0 ? (
                <p className="text-sm text-muted" data-testid="busca-endereco-vazio">
                  {opcoes.semRede ? TEXTO_CEP_SEM_REDE : "Nada encontrado. Tente só o começo do nome da rua."}
                </p>
              ) : (
                <ul className="divide-y divide-line rounded-lg border border-line bg-white">
                  {opcoes.lista.map((o) => (
                    <li key={`${o.cep}-${o.rua}`}>
                      <button
                        type="button"
                        onClick={() => {
                          p.onEscolherEndereco(o);
                          setBusca(null);
                        }}
                        className="flex w-full flex-col items-start px-3 py-2 text-left text-sm hover:bg-surface-2"
                        data-testid="busca-endereco-opcao"
                      >
                        <span className="font-semibold text-ink">{o.rua}</span>
                        <span className="text-muted">{[o.bairro, `${o.cidade}/${o.uf}`].filter(Boolean).join(" · ")} · CEP {o.cep}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null,
          cep: (
            <>
              {p.cepLoading ? (
                <span className="mt-2 block text-sm text-muted" role="status">
                  buscando…
                </span>
              ) : r && digitosDoCep === 8 ? (
                <span role="status" data-testid="cep-resultado" data-tipo={r.tipo} className={cn("mt-2 flex items-start gap-2 text-sm", r.tipo === "rua" ? "text-forest" : "text-amber-900")}>
                  {r.tipo === "rua" ? <CheckCircle2 className="mt-px h-4 w-4 shrink-0" aria-hidden /> : <AlertTriangle className="mt-px h-4 w-4 shrink-0" aria-hidden />}
                  <span>
                    {r.tipo === "nao_encontrado" ? <>Não encontramos esse CEP. Tente {linkBuscar}.</> : mensagemCep(r)}
                    {(r.tipo === "cidade" || r.tipo === "faixa") && <> · {linkBuscar}</>}
                  </span>
                </span>
              ) : cepSaiu && digitosDoCep > 0 && digitosDoCep < 8 ? (
                <span className="mt-2 block text-sm text-red-700" role="alert" data-testid="cep-incompleto">
                  O CEP tem 8 números.
                </span>
              ) : null}
              {buscaAberta && podeBuscarPeloEndereco && (
                <div className="mt-2">
                  <BuscaEndereco
                    ufInicial={p.uf}
                    cidadeInicial={r?.tipo === "cidade" ? r.cidade : p.city}
                    ruaInicial={p.street}
                    onEscolher={(o) => {
                      p.onEscolherEndereco(o);
                      setBuscaAberta(false);
                    }}
                  />
                </div>
              )}
            </>
          ),
          rua: (
            <>
              {p.daMatricula?.has("endereco") && <VeioDaMatricula />}
              {p.enderecoMatricula ? (
                <div className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900" role="status" data-testid="endereco-matricula-conflito">
                  <p className="font-semibold">O endereço da matrícula é diferente do CEP — confira.</p>
                  <p className="mt-1">
                    Na matrícula: {[p.enderecoMatricula.rua, p.enderecoMatricula.numero, p.enderecoMatricula.bairro, p.enderecoMatricula.cidade].filter(Boolean).join(", ")}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                    <button type="button" className="font-semibold underline" onClick={() => p.onEnderecoMatricula?.(true)} data-testid="endereco-matricula-usar">
                      Usar o endereço da matrícula
                    </button>
                    <button type="button" className="font-semibold underline" onClick={() => p.onEnderecoMatricula?.(false)} data-testid="endereco-matricula-manter">
                      Manter o do CEP
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          ),
          complemento: p.daMatricula?.has("complemento") ? <VeioDaMatricula /> : null,
          bairro: (
            <>
              <LocationDatalist id="novo-bairros" />
              {!p.bairroDoCep && p.avisoBairro && (
                <span className="mt-2 block text-sm text-amber-800" role="status" data-testid="aviso-bairro">
                  {p.avisoBairro}
                </span>
              )}
              {p.bairroDoNumero && p.bairroDoNumero !== p.neighborhood.trim() && (
                <span className="mt-2 block rounded-lg bg-amber-50 px-2 py-2 text-sm text-amber-900" role="status" data-testid="bairro-do-numero-pergunta">
                  Pelo número, o bairro é <strong>{p.bairroDoNumero}</strong>.{" "}
                  <button type="button" className="font-semibold underline" onClick={() => p.onBairroDoNumero?.(true)} data-testid="bairro-do-numero-usar">
                    Usar {p.bairroDoNumero}
                  </button>
                  {p.neighborhood.trim() ? (
                    <>
                      {" "}·{" "}
                      <button type="button" className="font-semibold underline" onClick={() => p.onBairroDoNumero?.(false)} data-testid="bairro-do-numero-manter">
                        Manter {p.neighborhood.trim()}
                      </button>
                    </>
                  ) : null}
                </span>
              )}
              {p.bairroDoCep && (
                <span className="mt-2 block rounded-lg bg-amber-50 px-2 py-2 text-sm text-amber-900" role="status">
                  O CEP indica <strong>{p.bairroDoCep}</strong> — confirmar?{" "}
                  <button
                    type="button"
                    className="font-semibold underline"
                    onClick={() => {
                      p.setNeighborhood(p.bairroDoCep!);
                      p.setBairroDoCep(null);
                    }}
                  >
                    Usar {p.bairroDoCep}
                  </button>{" "}
                  ·{" "}
                  <button type="button" className="font-semibold underline" onClick={() => p.setBairroDoCep(null)}>
                    Manter {p.neighborhood}
                  </button>
                </span>
              )}
            </>
          ),
          cidade: foraDaArea ? (
            <p className="mt-2 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900" role="status" data-testid="aviso-cidade-fora">
              <AlertTriangle className="mt-1 h-4 w-4 shrink-0" />
              <span>
                Por enquanto a Viva Nomads atende {CITIES.map((c) => c.name).join(", ")}. Você pode cadastrar e deixar o anúncio pronto: avisamos quando a sua cidade abrir.
              </span>
            </p>
          ) : null,
        }}
        mapa={temRuaECidade && pontoDoPino ? <MapaMarcarPonto ponto={pontoDoPino} centro={pontoDoPino} onMarcar={(pt) => p.setPino(pt)} className="z-0 h-full w-full bg-surface-3" testid="endereco-mapa" /> : null}
        comPino={!!p.street.trim()}
      />
      <VistaPublicaEndereco bairro={p.neighborhood} cidade={p.city} uf={p.uf} />
    </div>
  );
}

/**
 * E104: os atalhos de exceção (prompt 20) — começar pela matrícula (E149-A), importar o texto de um anúncio de outro site
 * ou pedir ajuda à equipe — no começo do cadastro (Passo 1). E1328 (etapa D, regra W-1): cada um no seu grupo fechado,
 * depois do bloco aprovado (antes, uma linha discreta logo abaixo dos tipos); os testids e o comportamento ficam.
 */
export function AtalhoMatricula({ onComecePelaMatricula }: { onComecePelaMatricula: () => void }) {
  return (
    <p className="pb-4 text-sm leading-relaxed text-muted" data-testid="atalho-matricula">
      Tem a matrícula à mão?{" "}
      <button type="button" className="font-semibold text-forest underline underline-offset-2" onClick={onComecePelaMatricula} data-testid="matricula-inicio-abrir">
        Comece por ela
      </button>
    </p>
  );
}

/** Atalho (t115): importar o texto do próprio anúncio leva direto à etapa 3, com tudo preenchido. */
export function AtalhoImportar({ aplicarImportado }: { aplicarImportado: (a: AnuncioOrganizado) => void }) {
  return (
    <div className="pb-4">
      <ImportarAnuncio onAplicar={aplicarImportado} abertoInicial />
    </div>
  );
}

/** P1: quem chega por "Pedir ajuda para publicar" (/para-proprietarios, ?etapa=tipo&ajuda=1) encontra o grupo aberto e a tela rola até ele. */
export function AtalhoAjuda() {
  const ajudaAberta = pediuAjudaNaUrl(useSearchParams().get("ajuda"));
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ajudaAberta) caixa.current?.scrollIntoView({ block: "center" });
  }, [ajudaAberta]);
  return (
    <div ref={caixa} className="pb-4">
      <AjudaPublicar abertoInicial />
    </div>
  );
}

/**
 * E104 → E1328: o que o Passo 3 carregava e não é endereço — quem opera (e o documento da sublocação/gestão), a
 * identidade (CAF) e o documento do imóvel (matrícula) — mora na Revisão (Passo 10), em peças que o EtapaRevisar põe no
 * desenho aprovado (antes, as seções do cartão "Antes de publicar"). As regras não mudam: a prontidão continua barrando a
 * publicação sem eles (itens "sublocacao" e "documento").
 */
type PropsAntes = {
  /** E1322: null = quem opera ainda não foi respondido (nada marcado; publicar exige a resposta). */
  ownershipType: Operacao | null;
  setOwnershipType: (v: Operacao) => void;
  subleaseAuthorized: boolean;
  setSubleaseAuthorized: (fn: (v: boolean) => boolean) => void;
  subleaseDoc: PhotoItem[];
  setSubleaseDoc: (d: PhotoItem[]) => void;
  docOperacaoAnexado: boolean;
  subleaseDocTipo: string;
  setSubleaseDocTipo: (t: string) => void;
  cep: string;
  street: string;
  numero: string;
  neighborhood: string;
  city: string;
  imovelId: string | null;
  docEstado: EstadoDocumentoTela;
  docMotivos: string[];
  /** E587: envio novo à parte do aprovado vigente. */
  docNovo?: NovoEnvio | null;
  onDocumento: (estado: EstadoDocumentoTela, motivos: string[], novo?: NovoEnvio | null) => void;
  /** Prompt 19: a matrícula conferida preenche o anúncio. */
  onMatricula?: (m: InfoMatricula) => void;
  /** O que ainda falta na operação (declaração, tipo do documento ou o anexo); "" = nada. */
  faltaOperacao: string;
  /** L1-1: endereço já gravado do imóvel (rascunho retomado) — o "Enviar documento" não trava se ele estiver completo. */
  enderecoSalvo?: EnderecoDoc | null;
  /** L1-1: o toque em "Enviar documento" sem CEP/rua/número marca os campos que faltam. */
  onFaltaDocumento?: (campos: CampoEnderecoDoc[]) => void;
  /** E149-A: o documento já foi enviado no começo do cadastro ("Documento enviado no início · em análise"). */
  linhaDocumentoInicio?: string | null;
  /** E132-A: as declarações de um toque (IPTU, água/luz/gás e, em condomínio, a convenção). */
  declaracoes: DeclaracoesPasso10;
  setDeclaracoes: (d: DeclaracoesPasso10) => void;
  emCondominio: boolean;
};

/**
 * E1328 (etapa D, Passo 10): o que a operação escolhida pede para publicar — a declaração e o documento da sublocação
 * ou da gestão. No assistente, fica junto de "Quem opera o imóvel?" (W-1: trava a publicação); nada quando é "É meu".
 */
export function DocumentoDaOperacao(p: Pick<PropsAntes, "ownershipType" | "subleaseAuthorized" | "setSubleaseAuthorized" | "subleaseDoc" | "setSubleaseDoc" | "docOperacaoAnexado" | "subleaseDocTipo" | "setSubleaseDocTipo" | "faltaOperacao">) {
  const doc = exigeAutorizacao(p.ownershipType) ? DOC_AUTORIZACAO[p.ownershipType as "subleased" | "managed"] : null;
  if (!doc) return null;
  return (
    <div className="space-y-3 rounded-xl border border-sage-200 p-4" data-testid="documento-operacao">
      <div className="rounded-lg bg-champagne/10 px-3 py-2 text-xs text-ink">{doc.aviso}</div>
      <Toggle
        checked={p.subleaseAuthorized}
        onChange={() => p.setSubleaseAuthorized((v) => !v)}
        label={doc.declaracao}
        hint="Declaração obrigatória. A equipe confere o documento antes de publicar."
      />
      {p.ownershipType === "managed" && (
        <fieldset className="space-y-2" data-testid="documento-operacao-tipo">
          <legend className="mb-1 text-sm font-medium text-ink">O que você vai anexar?</legend>
          {/* E193: escolha única no cartão da Qualificação (antes, botões redondos de rádio). */}
          <div className="grid grid-cols-1 gap-2" role="radiogroup" aria-label="O que você vai anexar?">
            {TIPOS_DOC_GESTAO.map((t) => (
              <CartaoEscolha key={t.valor} on={p.subleaseDocTipo === t.valor} onClick={() => p.setSubleaseDocTipo(t.valor)} rotulo={t.rotulo} testid={`tipo-doc-operacao-${t.valor}`} />
            ))}
          </div>
        </fieldset>
      )}
      <div>
        <span className="mb-2 block text-sm font-medium text-ink">
          {doc.titulo} <span className="font-normal text-muted">(obrigatório para publicar)</span>
        </span>
        {p.docOperacaoAnexado && p.subleaseDoc.length === 0 && (
          <p className="mb-2 text-xs text-forest" data-testid="documento-operacao-anexado">
            Documento já anexado. Envie outro só se quiser substituir.
          </p>
        )}
        <DocumentoUploader docs={p.subleaseDoc} onChange={p.setSubleaseDoc} rotulo="Anexar documento" />
      </div>
      <Erro msg={p.faltaOperacao || undefined} />
    </div>
  );
}

/** E1328 (etapa D, Passo 10): o documento do imóvel (matrícula), obrigatório para publicar — junto do bloco (W-1). */
export function DocumentoDoImovel(p: Pick<PropsAntes, "linhaDocumentoInicio" | "imovelId" | "cep" | "street" | "numero" | "neighborhood" | "city" | "ownershipType" | "docEstado" | "docMotivos" | "docNovo" | "onDocumento" | "onMatricula" | "enderecoSalvo" | "onFaltaDocumento">) {
  return (
    <div className="space-y-3" data-testid="revisao-documento">
      {p.linhaDocumentoInicio && (
        <p className="text-sm font-medium text-ink" data-testid="documento-do-inicio">
          {p.linhaDocumentoInicio}
        </p>
      )}
      <DocumentoVinculo
        imovelId={p.imovelId}
        endereco={{ cep: p.cep, rua: p.street, numero: p.numero, bairro: p.neighborhood, cidade: p.city }}
        operacao={p.ownershipType ?? "own"}
        estado={p.docEstado}
        motivos={p.docMotivos}
        novo={p.docNovo}
        onResultado={p.onDocumento}
        onMatricula={p.onMatricula}
        enderecoSalvo={p.enderecoSalvo}
        onFalta={p.onFaltaDocumento}
      />
    </div>
  );
}

/** E1328 (etapa D, Passo 10): verificar a identidade — opcional, num grupo fechado (a situação fica no bloco). */
export function VerificarIdentidade({ onConfirmada }: { onConfirmada: () => void }) {
  return (
    <div className="space-y-3">
      <IdentidadeOpcional />
      <EtapaIdentidade onConfirmada={onConfirmada} />
    </div>
  );
}
