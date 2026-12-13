"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, Info, Loader2, RotateCcw, ShieldCheck, Sparkles } from "lucide-react";
import { GuiaFotos } from "@/components/fotos/guia-fotos";
import type { PhotoItem } from "@/components/photo-uploader";
import { VideoUploader } from "@/components/video-uploader";
import { FotosVista } from "@/components/cadastro-v2/etapa-fotos";
import { GruposFechados } from "@/components/cadastro-v2/etapa-comodidades";
import { useEnvioFotos } from "@/components/cadastro-v2/use-envio-fotos";
import { ConfirmarNaPagina } from "@/components/ui/confirmar-na-pagina";
import { MIN_PHOTOS, SUGGESTED_ROOMS } from "@/lib/listing";
import { mensagemFaltamFotosIa, iaFotosLiberada } from "@/lib/ai/fotos-prompt";
import { FOTOS } from "@/lib/prototipos/cadastro/textos";
import { cn } from "@/lib/utils";
import { ANCORA_VIDEO_ASSISTENTE } from "@/lib/anuncio/prontidao";
import type { EstadoIaFotos, FalhaIaFotos } from "./tipos";
import { AVISO_NAO_IMOVEL, ROTULO_MOTIVO, conteudoPendente, podeSerPrincipal, type ConteudoFoto, type EstadoPassoFotos } from "@/lib/fotos/conteudo";
import { avisoDaContagem } from "@/lib/fotos/contagem-passo";
import { hrefDaPorta } from "@/lib/parceiros/portas-servicos";
import { AvisoCoerencia } from "@/components/fotos/aviso-coerencia";
import { textoAnaliseFotos } from "@/lib/anuncio/cadastro-e1436";
import { conferirCoerenciaFotos, confirmarFotosDoMesmoImovel } from "@/lib/data/coerencia-actions";
import type { ResultadoCoerencia } from "@/lib/fotos/coerencia-fluxo";

/** Mockup cadastro-imovel-02: a dica embaixo da galeria. */
export const DICA_FOTOS = "Dica: use fotos com boa iluminação e ambiente organizado.";

/** Mockup cadastro-imovel-02: a frase embaixo do "Continuar" neste passo. */
export const FOTOS_REORGANIZAR = "Você pode reorganizar as fotos depois de enviar.";

/** Busca de fotógrafos da cidade do imóvel; com o rascunho salvo, o imóvel vai junto até o "Solicitar orçamento". */
function linkFotografos(cep: string, imovelId?: string | null): string {
  const q = new URLSearchParams();
  if (cep) q.set("cep", cep);
  if (imovelId) {
    q.set("imovel", imovelId);
    q.set("cadastro", "1");
  }
  const s = q.toString();
  return `/parceiros/fotografos${s ? `?${s}` : ""}`;
}

/**
 * Etapa 2 — Fotos. E1328 (etapa D): o passo é o do protótipo (E1325), com a mesma peça (FotosVista) e o envio de verdade
 * por trás (useEnvioFotos: tratamento, conferência "é do imóvel?", a 1ª foto boa na capa). Regra W-1 (coordenador,
 * 06/12): o que é obrigatório para publicar fica junto da grelha — a foto sinalizada a resolver e o que trava o
 * "Continuar". E1436 (fatia central, mockup e1436 Etapa 3): o vídeo (opcional) e a análise das fotos (com o progresso
 * "N de M lidas") ficam abertos; o resto (o que achamos nas fotos, avisos, dicas, fotógrafo) vai em grupos fechados.
 * Ao terminar o envio, com o mínimo de fotos, a IA analisa SOZINHA (uma vez por rascunho) e as sugestões aparecem nos passos seguintes.
 */
export function EtapaFotos({
  photos,
  setPhotos,
  cep,
  videoUrl,
  setVideoUrl,
  videoArquivo,
  setVideoArquivo,
  videoConteudo,
  setVideoConteudo,
  passoFotos,
  iaEstado,
  iaFalha,
  onTentarDeNovo,
  erroFotos,
  imovelId,
  sugestoes,
  sugestoesAbertas,
  abrirVideo: abrirVideoPedido,
  iaLidas = 0,
}: {
  /** E1436 (fatia central): quantas das fotos atuais a análise já leu (o progresso "N de M lidas"). */
  iaLidas?: number;
  /** Rascunho já salvo: o pedido ao fotógrafo nasce ligado a este imóvel (Prompt 31b). */
  imovelId?: string | null;
  photos: PhotoItem[];
  setPhotos: (p: PhotoItem[]) => void;
  cep: string;
  videoUrl: string;
  setVideoUrl: (v: string) => void;
  /** Vídeo enviado como arquivo (ordem 8681ae95): caminho no bucket anuncio-videos, "" = sem vídeo. */
  videoArquivo: string;
  setVideoArquivo: (v: string) => void;
  /** E133 (c): triagem do vídeo enviado e a confirmação do dono. */
  videoConteudo?: ConteudoFoto | null;
  setVideoConteudo?: (c: ConteudoFoto | null) => void;
  /** E133: o que trava o "Continuar" deste passo (contagem, foto ou vídeo sinalizado). */
  passoFotos?: EstadoPassoFotos;
  iaEstado: EstadoIaFotos;
  iaFalha?: FalhaIaFotos | null;
  onTentarDeNovo?: () => void;
  erroFotos?: string;
  /** W-1: as sugestões das fotos (Detecção-A) moram neste passo; o assistente passa o bloco já ligado ao rascunho. */
  sugestoes?: ReactNode;
  /** Há sugestões à espera: o grupo abre sozinho (sem elas, fica fechado; a análise corre na mesma). */
  sugestoesAbertas?: boolean;
  /** E1357: o "Resolver" do vídeo no Passo 10 pede o grupo do vídeo aberto (a âncora #bloco-video só vale na chegada). */
  abrirVideo?: boolean;
}) {
  // E1368 (portas internas): null com a página dos fotógrafos escondida pela flag (o grupo "fotógrafo" sai).
  const fotografos = hrefDaPorta(linkFotografos(cep, imovelId));
  // 65-B: "Para melhorar: Vídeo do imóvel" chega com #bloco-video (ou pelo "Resolver", E1357): a tela vai até o vídeo.
  // E1436 (fatia central): o vídeo está sempre aberto no passo, como no mockup; resta rolar até ele.
  useEffect(() => {
    if (!abrirVideoPedido && window.location.hash !== `#${ANCORA_VIDEO_ASSISTENTE}`) return;
    const t = setTimeout(() => document.getElementById(ANCORA_VIDEO_ASSISTENTE)?.scrollIntoView({ block: "start" }), 50);
    return () => clearTimeout(t);
  }, [abrirVideoPedido]);
  // E259 (3): durante o envio, a contagem soma as fotos já concluídas (antes ficava em 0 até a última terminar).
  const [enviadas, setEnviadas] = useState(0);
  const envio = useEnvioFotos({ fotos: photos, aoMudar: setPhotos, aoProgresso: (x) => setEnviadas(x?.feitas ?? 0) });
  const inputRef = useRef<HTMLInputElement>(null);
  const [selecionada, setSelecionada] = useState<string | null>(null);
  const foto = photos.find((x) => x.id === selecionada) ?? null;
  // E417 (D8): o aviso sai da MESMA conta do contador. "Faltam N fotos" já está em "Para publicar, falta:" (moldura);
  // aqui fica só o que trava o "Continuar" (foto/vídeo sinalizado, envio a terminar).
  const aviso = avisoDaContagem(passoFotos, photos.length + enviadas, MIN_PHOTOS);
  const pendentes = photos.filter((x) => conteudoPendente(x.conteudo));
  // Avisos de qualidade (repetida, escura…) e a foto clareada: ajuda, não trava — grupo próprio, aberto quando existe.
  // E133: a foto que o dono confirmou "é do imóvel" diz isso aqui também (o aviso vermelho já saiu de junto da grelha).
  const confirmada = (x: PhotoItem) => !!(x.conteudo?.naoImovel && x.conteudo.confirmadaEm);
  const comAviso = photos.filter((x) => (x.avisos?.length ?? 0) > 0 || (x.melhorada && envio.temOriginal(x.id)) || confirmada(x));
  // E1436: a coerência do conjunto. Com o envio terminado e o mínimo de fotos, o servidor julga se as fotos parecem do
  // mesmo imóvel; o resultado só vale para o conjunto julgado (outra foto, outra ordem: espera a nova conferência).
  const chaveFotos = photos.map((x) => x.url).join("\n");
  const prontasParaCoerencia = !!imovelId && !envio.enviando && iaFotosLiberada(photos.length);
  const [coerencia, setCoerencia] = useState<{ chave: string; r: ResultadoCoerencia } | null>(null);
  const [erroCoerencia, setErroCoerencia] = useState<string | null>(null);
  useEffect(() => {
    if (!prontasParaCoerencia || !imovelId) return;
    let viva = true;
    const t = setTimeout(() => {
      conferirCoerenciaFotos(imovelId, chaveFotos.split("\n")).then(
        (r) => viva && setCoerencia({ chave: chaveFotos, r }),
        () => undefined,
      );
    }, 1500);
    return () => {
      viva = false;
      clearTimeout(t);
    };
  }, [imovelId, chaveFotos, prontasParaCoerencia]);
  const coerenciaAtual = coerencia?.chave === chaveFotos && coerencia.r.estado === "feita" ? coerencia.r : null;
  async function confirmarCoerencia() {
    if (!imovelId) return;
    let r: Awaited<ReturnType<typeof confirmarFotosDoMesmoImovel>>;
    try {
      r = await confirmarFotosDoMesmoImovel(imovelId, chaveFotos.split("\n"));
    } catch {
      return setErroCoerencia("Sem conexão: a confirmação não foi registrada. Tente novamente.");
    }
    if (!r.ok) return setErroCoerencia(r.erro);
    setErroCoerencia(null);
    setCoerencia((c) => (c && c.chave === chaveFotos && c.r.estado === "feita" ? { chave: c.chave, r: { ...c.r, confirmadoEm: new Date().toISOString() } } : c));
  }
  return (
    <div data-testid="etapa-fotos">
      <FotosVista
        fotos={photos.map((x) => ({ id: x.id, url: x.url, naoImovel: conteudoPendente(x.conteudo) }))}
        concluidasNoEnvio={enviadas}
        erro={envio.erro ?? erroFotos ?? null}
        selecionada={foto ? foto.id : null}
        aoSelecionar={setSelecionada}
        aoAdicionar={() => inputRef.current?.click()}
        aoMover={envio.mover}
        aoSoltarArquivos={(a) => void envio.enviar(a)}
        textoBotao={envio.textoBotao}
        ocupado={envio.enviando}
        acoes={
          foto && (
            <div className="flex flex-wrap items-center gap-3 text-sm" data-testid="foto-acoes">
              {photos[0]?.id !== foto.id && podeSerPrincipal(foto.conteudo) && (
                <button type="button" className="min-h-11 font-semibold text-forest underline underline-offset-4" onClick={() => { envio.capa(foto.id); setSelecionada(null); }} data-testid="foto-usar-como-capa">
                  {FOTOS.usarComoCapa}
                </button>
              )}
              <button type="button" className="min-h-11 font-semibold text-red-700 underline underline-offset-4" onClick={() => { void envio.remover(foto.id); setSelecionada(null); }} data-testid="foto-remover">
                {FOTOS.remover}
              </button>
              <button type="button" className="min-h-11 font-semibold text-ink underline underline-offset-4" onClick={() => setSelecionada(null)} data-testid="foto-fechar">
                {FOTOS.fechar}
              </button>
            </div>
          )
        }
      />
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="hidden"
        data-testid="fotos-input"
        onChange={(e) => {
          void envio.enviar(e.target.files).finally(() => {
            // Escolher o MESMO arquivo de novo também dispara.
            if (inputRef.current) inputRef.current.value = "";
          });
        }}
      />

      {/* W-1 — obrigatório, junto da grelha: a foto sinalizada "não é do imóvel" não deixa publicar até trocar ou confirmar. */}
      {pendentes.map((p) => (
        <div key={p.id} role="alert" className="mt-3 flex gap-3 rounded-lg border border-red-600 bg-red-50 p-3 text-sm text-red-800" data-testid="aviso-foto-nao-imovel">
          {/* eslint-disable-next-line @next/next/no-img-element -- a miniatura da foto sinalizada */}
          <img src={p.url} alt={`Foto ${photos.indexOf(p) + 1}`} className="h-12 w-16 shrink-0 rounded-lg object-cover" />
          <div>
            <p>
              <strong>{AVISO_NAO_IMOVEL}.</strong> {p.conteudo?.motivo ? ROTULO_MOTIVO[p.conteudo.motivo] : ""} Ela não entra como foto principal nem deixa publicar até você trocar ou confirmar.
            </p>
            <span className="mt-2 flex flex-wrap items-start gap-2">
              <button type="button" onClick={() => void envio.remover(p.id)} className="min-h-11 font-semibold text-red-700 underline underline-offset-4" data-testid="foto-nao-imovel-remover">
                Remover foto
              </button>
              <ConfirmarNaPagina aviso="Confirmo que esta foto mostra o imóvel anunciado." confirmar="Confirmo, é do imóvel" onConfirmar={() => envio.confirmar(p.id)} size="sm" variant="ghost" testid="foto-nao-imovel-confirmar">
                É deste imóvel
              </ConfirmarNaPagina>
            </span>
          </div>
        </div>
      ))}

      {/* E1436 (fatia central, mockup e1436 Etapa 3): o vídeo (opcional) aberto no passo, com o porquê. 65-B: nunca
          bloqueia avançar; E133 (c): o vídeo sinalizado mostra o aviso aqui mesmo. */}
      <section id={ANCORA_VIDEO_ASSISTENTE} className="mt-6" data-testid="bloco-video">
        <h2 className="text-base font-semibold text-ink">
          Vídeo do imóvel <span className="font-normal text-muted">(opcional)</span>
        </h2>
        <p className="mt-1 text-sm text-muted">Um vídeo curto, até 1 minuto, a percorrer o imóvel, filmado no imóvel. Aparece no anúncio depois das fotos e ajuda o morador a confiar no que vê.</p>
        <div className="mt-3">
          <VideoUploader path={videoArquivo} onChange={setVideoArquivo} videoUrl={videoUrl} onVideoUrlChange={setVideoUrl} conteudo={videoConteudo} onConteudo={setVideoConteudo} />
        </div>
      </section>

      {/* E1436 (fatia central): a análise das fotos à vista — mostra o progresso, nunca prende e deixa continuar (E1431). */}
      <section className="mt-6 space-y-2 text-sm" data-testid="fotos-analise">
        <p className="font-semibold text-ink">Análise das fotos.</p>
        <div data-testid="ia-fotos" data-estado={iaEstado}>
          {!iaFotosLiberada(photos.length) ? (
            <p className="text-forest" data-testid="ia-faltam-fotos">
              <Sparkles className="mr-1 inline h-4 w-4" aria-hidden />
              {mensagemFaltamFotosIa(photos.length)}
            </p>
          ) : iaEstado === "analisando" ? (
            <p className="flex items-start gap-2 text-ink" role="status" data-testid="ia-fotos-progresso">
              <Loader2 className="mt-1 h-4 w-4 shrink-0 motion-safe:animate-spin text-forest" aria-hidden />
              <span>{textoAnaliseFotos(iaLidas, photos.length)}</span>
            </p>
          ) : iaEstado === "feita" ? (
            <p className="text-forest">
              <Sparkles className="mr-1 inline h-4 w-4" aria-hidden />
              Pronto: preenchemos o que dá para ver nas fotos. Confira nos próximos passos: tudo é editável.
            </p>
          ) : iaEstado === "erro" && iaFalha ? (
            <FalhaIa falha={iaFalha} onTentarDeNovo={onTentarDeNovo} />
          ) : iaEstado === "sem_sugestoes" ? (
            <p className="text-muted">A IA não encontrou o que sugerir nestas fotos. Você preenche nos próximos passos.</p>
          ) : (
            <p className="text-muted">Ao terminar o envio, a IA lê as fotos e sugere o cadastro.</p>
          )}
          <p className="mt-2 text-xs text-muted">
            A IA pode errar e só sugere: nada vai ao anúncio sem você confirmar. Mandamos as fotos em tamanho reduzido, sem endereço nem contato.
          </p>
        </div>
        {/* Q7: uma frase só, numa coluna. */}
        <p className="text-xs text-muted" data-testid="aviso-metadados">
          <ShieldCheck className="mr-1 inline h-3.5 w-3.5 align-[-2px] text-sage" aria-hidden />
          Removemos os metadados das fotos ao enviar, <strong className="text-ink">inclusive a localização (GPS)</strong>, para o endereço exato nunca sair na imagem.
        </p>
      </section>

      {/* E1436 — obrigatório para publicar, junto da grelha: o conjunto que parece de mais de um imóvel. */}
      <AvisoCoerencia veredito={coerenciaAtual?.veredito} confirmadoEm={coerenciaAtual?.confirmadoEm} onConfirmar={confirmarCoerencia} erro={erroCoerencia} />
      {aviso.mensagem && aviso.trava !== "faltam" && (
        <p className={cn("mt-3 text-sm font-semibold", aviso.trava === "enviando" ? "text-ink" : "text-red-700")} role={aviso.trava === "enviando" ? "status" : undefined} data-testid="fotos-trava" data-trava={aviso.trava ?? undefined}>
          {aviso.mensagem}
        </p>
      )}
      <p className="mt-3 text-sm text-muted" data-testid="fotos-arraste">
        Arraste para ordenar. A primeira foto é a capa do anúncio.
      </p>

      {/* W-1 — opcionais, em grupos fechados (o mesmo desenho dos grupos do Passo 5). */}
      <GruposFechados
        grupos={[
          ...(sugestoes ? [{ id: "sugestoes", titulo: FOTOS.grupos.sugestoes, aberto: !!sugestoesAbertas, conteudo: <div className="pb-4">{sugestoes}</div> }] : []),
          ...(comAviso.length
            ? [
                {
                  id: "avisos",
                  titulo: FOTOS.grupos.avisos,
                  aberto: true,
                  conteudo: (
                    <ul className="space-y-3 pb-4 text-sm">
                      {comAviso.map((x) => {
                        const parecida = photos.find((y) => y.id === x.avisos?.find((a) => a.codigo === "repetida")?.parecidaCom);
                        return (
                          <li key={x.id} className="flex gap-3" data-testid="foto-aviso">
                            {/* eslint-disable-next-line @next/next/no-img-element -- a miniatura da foto com aviso */}
                            <img src={x.url} alt={`Foto ${photos.indexOf(x) + 1}`} className="h-12 w-16 shrink-0 rounded-lg object-cover" />
                            <div className="space-y-1">
                              {x.avisos?.map((a) => (
                                <p key={a.codigo} className="flex items-start gap-1 text-amber-800" data-testid={a.codigo === "repetida" ? "aviso-foto-repetida" : `aviso-foto-${a.codigo}`}>
                                  <AlertTriangle className="mt-1 h-3 w-3 shrink-0" aria-hidden />
                                  <span>
                                    <strong>{a.mensagem}</strong> {a.codigo === "repetida" && parecida ? `Quase igual à foto ${photos.indexOf(parecida) + 1}.` : a.dica}
                                  </span>
                                </p>
                              ))}
                              {confirmada(x) && (
                                <p className="text-muted" data-testid="foto-conteudo-confirmada">
                                  Você confirmou que esta foto é do imóvel.
                                </p>
                              )}
                              {x.melhorada && envio.temOriginal(x.id) && (
                                <button type="button" onClick={() => void envio.usarOriginal(x.id)} className="min-h-11 font-medium text-forest underline" data-testid="foto-usar-original">
                                  Clareamos um pouco esta foto. Usar original
                                </button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  ),
                },
              ]
            : []),
          {
            id: "dicas",
            titulo: FOTOS.grupos.dicas,
            conteudo: (
              <div className="space-y-3 pb-4">
                <p className="flex items-start gap-2 text-sm text-muted" data-testid="fotos-dica">
                  <Info className="mt-1 h-4 w-4 shrink-0 text-muted" aria-hidden />
                  {DICA_FOTOS}
                </p>
                <p className="text-sm text-muted" data-testid="fotos-reorganizar">
                  {FOTOS_REORGANIZAR}
                </p>
                <p className="text-xs text-muted" data-testid="fotos-niveis">
                  8–11 padrão · 12–19 <strong>Anúncio completo</strong> · 20+ <strong>Anúncio premium</strong> (mais prioridade na busca).
                </p>
                <p className="text-sm text-muted">Ambientes que valem uma foto:</p>
                <div className="flex flex-wrap gap-2" data-testid="fotos-ambientes">
                  {SUGGESTED_ROOMS.map((r) => (
                    <span key={r} className="rounded-full bg-surface-2 px-3 py-1 text-xs text-muted">
                      {r}
                    </span>
                  ))}
                </div>
                <GuiaFotos comCta={false} nivelTitulo={3} />
              </div>
            ),
          },
          // E1368 (portas internas): a página dos fotógrafos escondida pela flag → o grupo não entra.
          ...(fotografos
            ? [
                {
                  id: "fotografo",
                  titulo: FOTOS.grupos.fotografo,
                  conteudo: (
                    // Prompt 31a: porta para os fotógrafos parceiros da cidade do imóvel (o CEP do cadastro vira a cidade).
                    <div className="pb-4 text-sm" data-testid="porta-fotografo">
                      <p className="text-muted">Veja os fotógrafos parceiros que atendem a cidade deste imóvel. As fotos vão direto para o anúncio.</p>
                      <a href={fotografos} target="_blank" rel="noopener" className="alvo-toque mt-1 inline-block font-medium text-forest underline" data-testid="porta-fotografo-link">
                        Ver fotógrafos na cidade do imóvel
                      </a>
                    </div>
                  ),
                },
              ]
            : []),
        ]}
      />
    </div>
  );
}

/**
 * Prompt 22: a falha da IA das fotos com o motivo real e "Tentar de novo" (desligada não tem o que tentar: o texto
 * diz que o dono preenche na próxima etapa). Compartilhada com o cartão do passo 1.
 */
export function FalhaIa({ falha, onTentarDeNovo }: { falha: FalhaIaFotos; onTentarDeNovo?: () => void }) {
  return (
    <div className="text-amber-900" role="status" data-testid="ia-fotos-falha" data-motivo={falha.motivo}>
      <p className="flex items-start gap-2">
        <AlertTriangle className="mt-1 h-4 w-4 shrink-0" aria-hidden />
        <span>{falha.texto}</span>
      </p>
      {falha.motivo !== "desligada" && falha.motivo !== "limite" && onTentarDeNovo && (
        <button
          type="button"
          onClick={onTentarDeNovo}
          className="mt-2 inline-flex items-center gap-2 rounded-lg border border-forest px-3 py-2 text-sm font-semibold text-forest hover:bg-sage-100"
          data-testid="ia-fotos-tentar-de-novo"
        >
          <RotateCcw className="h-4 w-4" aria-hidden /> Tentar de novo
        </button>
      )}
    </div>
  );
}
