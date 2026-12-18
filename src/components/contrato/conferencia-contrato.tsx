"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, FileCheck2, FileUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  anexarLaudoConferencia,
  retirarLaudoConferencia,
  enviarFotoConferencia,
  registrarEntregaDasChaves,
  registrarItemConferencia,
  responderConferencia,
  type ConferenciaView,
  type ConferenciasContrato,
} from "@/lib/data/conferencia-actions";
import {
  ladoQueCaptura,
  ladoQueConfirma,
  ajudaConfirmar,
  ERRO_ANTES_DA_OUTRA_PARTE,
  erroTamanhoLaudo,
  estadoConferencia,
  mesclarItens,
  mesclarLaudo,
  mesclarRespostas,
  podeResponder,
  ROTULO_ESTADO_CONFERENCIA as ROTULO_ESTADO,
  rotuloConfirmar,
  textoConferenciaVazia,
  textoPrazoConferencia,
  type ItemTela,
  type LaudoTela,
  type RespostaTela,
  type TipoConferencia,
} from "@/lib/conferencia";
import { dataHoraBRT } from "@/lib/datas-brasilia";
import { MedirInternet } from "@/components/anuncio/medir-internet";
import { SecaoConfortoEntrada } from "@/components/conforto/secao-conforto-entrada";
import { semQuedaDeRede } from "@/lib/erro-de-rede";
import { rotuloEstadoItem } from "@/lib/estadia/roteiro-conferencia";
import { HREF_ABERTURA_CONFERENCIA } from "@/lib/estadia/abertura-conferencia";
import Link from "@/components/ui/link";
import { TEXTO_FOTOS_PROTEGIDAS } from "@/lib/protecao/visualizacao";
import { TEXTO_FOTO_ENTRADA, TEXTO_FOTO_SAIDA, TEXTO_ITEM_SEM_FOTO } from "@/lib/caucao/parecer";
import { AJUDA_CHAVES, ROTULO_CHAVES } from "@/lib/estadia/chaves";
import { CampoData } from "@/components/ui/campo-data";

const ROTULO_TIPO: Record<TipoConferencia, string> = { entrada: "Vistoria de entrada", saida: "Vistoria de saída" };
const ROTULO_PARTE = { proprietario: "Proprietário", inquilino: "Inquilino" } as const;

/** Data e hora sempre no horário de Brasília, qualquer que seja o fuso do navegador. */
const fmt = (iso: string) => dataHoraBRT(iso, { semEtiqueta: true });

/**
 * Conferência de entrada e de saída, nos dois painéis (ordens 404cd213 e d3c60126).
 * Fotos e itens por cômodo; cada parte confirma ou contesta uma vez; depois disso nada muda.
 * O laudo independente (PDF) prevalece sobre as fotos quando existe.
 */
/** E247: o seletor de arquivo do site — botão de contorno em português; o input nativo fica escondido (sr-only). */
const SELETOR_ARQUIVO =
  "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-sage-200 bg-white px-4 text-sm font-medium text-ink hover:bg-sage-100 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-forest";

export function ConferenciaContrato({ contratoId, statusContrato, dados }: { contratoId: string; statusContrato: string; dados: ConferenciasContrato }) {
  const tipos: TipoConferencia[] = statusContrato === "ativo" ? ["entrada", "saida"] : ["saida"];
  return (
    <div className="space-y-4" data-testid="conferencia">
      {tipos.map((t) => (
        <Bloco key={t} contratoId={contratoId} tipo={t} dados={dados} conf={dados.conferencias.find((c) => c.tipo === t) ?? null} />
      ))}
    </div>
  );
}

function Bloco({ contratoId, tipo, dados, conf }: { contratoId: string; tipo: TipoConferencia; dados: ConferenciasContrato; conf: ConferenciaView | null }) {
  const router = useRouter();
  const [comodo, setComodo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [reparo, setReparo] = useState(false);
  const [foto, setFoto] = useState<File | null>(null);
  // F3: o campo de arquivo não é controlado; trocar a chave depois de adicionar recria o campo vazio.
  const [chaveFoto, setChaveFoto] = useState(0);
  const [motivo, setMotivo] = useState("");
  const [contestando, setContestando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [locais, setLocais] = useState<ItemTela[]>([]);
  const [respostasLocais, setRespostasLocais] = useState<RespostaTela[]>([]);
  const [laudoLocal, setLaudoLocal] = useState<LaudoTela | null>(null);
  // E669: depois de remover, o laudo some na hora (o servidor confirma no refresh).
  const [laudoRetirado, setLaudoRetirado] = useState(false);
  const [confirmandoRetirada, setConfirmandoRetirada] = useState(false);

  const parte = dados.minhaParte;
  const respostas = mesclarRespostas(conf?.respostas ?? [], respostasLocais);
  const respondeu = respostas.some((r) => r.parte === parte);
  // cada parte registra até responder; com as duas respostas tudo congela
  const travada = respondeu || new Set(respostas.map((r) => r.parte)).size >= 2;
  const estado = conf ? estadoConferencia(respostas) : "em_andamento";
  const itens = mesclarItens(conf?.itens ?? [], locais);
  const laudo = laudoRetirado ? null : mesclarLaudo(conf?.laudo ?? null, laudoLocal);
  const itensPorParte = { proprietario: itens.filter((i) => i.parte === "proprietario").length, inquilino: itens.filter((i) => i.parte === "inquilino").length };
  // F1 (Opção B): responde ao registro da OUTRA parte; os próprios itens são opcionais. Com o prazo (entrada ou saída) encerrado, libera.
  const encerrada = tipo === "entrada" ? dados.janelaEntradaEncerrada : dados.janelaSaidaEncerrada;
  // Prompt 38: na saída, o dono marca o que precisa de reparo (vira o pedido de manutenção quando a conferência fecha).
  const podeReparo = tipo === "saida" && parte === "proprietario";
  const liberado = parte ? podeResponder({ parte, itensPorParte, respostas, janelaEncerrada: encerrada }) : false;
  // Check-in, tela 5 (0421): na conferência item a item (e na que ainda vai nascer) não há resposta ao registo inteiro.
  const itemAItem = conf ? conf.regime === "item_a_item" : true;

  async function rodar(fn: () => Promise<{ ok: boolean; error?: string; item?: ItemTela; resposta?: RespostaTela; laudo?: LaudoTela }>) {
    setErro(null);
    setOcupado(true);
    try {
      const r = await fn();
      if (!r.ok) return setErro(r.error ?? "Não foi possível concluir.");
      if (r.item) setLocais((l) => [...l, r.item!]);
      if (r.resposta) setRespostasLocais((l) => [...l, r.resposta!]);
      if (r.laudo) {
        setLaudoLocal(r.laudo);
        setLaudoRetirado(false);
      }
      setComodo("");
      setDescricao("");
      setReparo(false);
      setFoto(null);
      setChaveFoto((k) => k + 1);
      setMotivo("");
      setContestando(false);
      router.refresh();
    } catch {
      setErro("Não foi possível enviar o arquivo. Confira o tamanho e tente de novo.");
    } finally {
      setOcupado(false);
    }
  }

  const adicionar = (e: React.FormEvent) => {
    e.preventDefault();
    rodar(async () => {
      let fotoPath: string | null = null;
      if (foto) {
        const fd = new FormData();
        fd.set("contratoId", contratoId);
        fd.set("arquivo", foto);
        const up = await semQuedaDeRede(enviarFotoConferencia(fd));
        if (!up.ok) return up;
        fotoPath = up.path ?? null;
      }
      return registrarItemConferencia({ contratoId, tipo, comodo, descricao, fotoPath, precisaReparo: podeReparo && reparo });
    });
  };

  const anexarLaudo = (arquivo: File | undefined) => {
    if (!arquivo) return;
    const grande = erroTamanhoLaudo(arquivo.size);
    if (grande) return setErro(grande);
    rodar(() => {
      const fd = new FormData();
      fd.set("contratoId", contratoId);
      fd.set("tipo", tipo);
      fd.set("arquivo", arquivo);
      return anexarLaudoConferencia(fd);
    });
  };

  // E669: o laudo novo entra no lugar do antigo (o servidor valida e sobe o arquivo ANTES de retirar o anterior).
  const trocarLaudo = (arquivo: File | undefined) => {
    if (!arquivo) return;
    const recusa = erroTamanhoLaudo(arquivo.size);
    if (recusa) return setErro(recusa);
    rodar(() => {
      const fd = new FormData();
      fd.set("contratoId", contratoId);
      fd.set("tipo", tipo);
      fd.set("arquivo", arquivo);
      fd.set("substituir", "1");
      return anexarLaudoConferencia(fd);
    });
  };

  const removerLaudo = () =>
    rodar(async () => {
      const r = await semQuedaDeRede(retirarLaudoConferencia({ contratoId, tipo }));
      if (r.ok) {
        setLaudoRetirado(true);
        setLaudoLocal(null);
        setConfirmandoRetirada(false);
      }
      return r;
    });

  return (
    <section className="rounded-xl border border-line p-4" data-testid={`conferencia-${tipo}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-title text-base font-semibold text-ink">{ROTULO_TIPO[tipo]}</h3>
        <span className="rounded-full bg-sage-100 px-3 py-1 text-xs font-medium text-forest" data-testid={`conferencia-${tipo}-estado`}>
          {ROTULO_ESTADO[estado]}
        </span>
      </div>
      {/* E640 (c): o que a proteção faz de verdade (privadas entre as duas partes, sem download, com identificação de quem vê). */}
      <p className="mt-1 text-xs text-muted" data-testid="conferencia-fotos-protegidas">
        {TEXTO_FOTOS_PROTEGIDAS}
      </p>
      {/* Check-in, telas 2 a 4: a mesma conferência, pelo roteiro (cômodo a cômodo, com o estado de cada item). */}
      {parte && !travada && !encerrada && (
        <Link href={HREF_ABERTURA_CONFERENCIA(contratoId, tipo)} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-forest hover:underline" data-testid={`conferencia-${tipo}-roteiro`}>
          Fazer pelo roteiro, cômodo a cômodo
        </Link>
      )}
      {/* E1261 PR 1 (ORDEM-DUET 1332): o aviso da foto na entrada, às duas partes; e, na saída, a linha do dono (lote 23). */}
      {tipo === "entrada" && dados.avisoFoto?.entrada && (
        <p className="mt-2 rounded-lg bg-sage-100 p-3 text-sm text-ink" data-testid="conferencia-aviso-foto">
          {TEXTO_FOTO_ENTRADA}
        </p>
      )}
      {tipo === "saida" && dados.avisoFoto?.saida && (
        <p className="mt-2 rounded-lg bg-sage-100 p-3 text-sm text-ink" data-testid="conferencia-aviso-foto-saida">
          {TEXTO_FOTO_SAIDA}
        </p>
      )}
      {tipo === "entrada" && dados.prazoEntradaEm && (
        <p className="mt-1 text-xs text-muted" data-testid="conferencia-prazo" data-prazo={dados.prazoEntradaEm}>
          Registre fotos e itens por cômodo {textoPrazoConferencia(dados.prazoEntradaEm)} (48 h depois da entrada).
        </p>
      )}
      {/* Prompt 57: o morador pode medir a internet na entrada (nunca público; abaixo de 50% vira aviso ao dono). */}
      {tipo === "entrada" && parte === "inquilino" && !travada && dados.propertyId && (
        <MedirInternet imovelId={dados.propertyId} origem="conferencia_entrada" />
      )}
      {tipo === "saida" && dados.prazoSaidaEm && (
        <p className="mt-1 text-xs text-muted" data-testid="conferencia-prazo-saida" data-prazo={dados.prazoSaidaEm}>
          Registre fotos e itens por cômodo {textoPrazoConferencia(dados.prazoSaidaEm)} (48 h depois da saída).
        </p>
      )}
      {/* E1419 (ORDEM-DUET-2386): a data da entrega das chaves — opcional, na conferência de saída já aberta; aparece no termo; não é condição de concluir. */}
      {tipo === "saida" && parte && conf && (
        <DataDasChaves contratoId={contratoId} valor={conf?.chavesEntreguesEm ?? null} travada={travada} />
      )}

      {/* Prompt 59: seção "Padrão mínimo" (o morador confere cada item na entrada; entra no hash de fechamento). */}
      {tipo === "entrada" && <SecaoConfortoEntrada contratoId={contratoId} parte={parte} travada={travada} respondidas={conf?.conforto ?? []} adicionais={dados.confortoAdicionais ?? []} />}

      {laudo && (
        <p className="mt-3 flex items-center gap-2 rounded-lg bg-sage-100 p-3 text-sm text-ink" data-testid="conferencia-laudo">
          <FileCheck2 className="h-4 w-4 shrink-0 text-forest" />
          <span>
            <strong>Laudo independente</strong> anexado em {fmt(laudo.criadoEm)} — prevalece sobre as fotos.{" "}
            {laudo.url && (
              <a href={laudo.url} target="_blank" rel="noopener noreferrer" className="font-medium text-forest underline">
                Abrir PDF
              </a>
            )}
          </span>
        </p>
      )}
      {/* E669: quem anexou o laudo pode remover ou trocar enquanto a conferência está aberta; o ato fica registrado. */}
      {laudo && parte && laudo.parte === parte && !travada && (
        <div className="mt-2 flex flex-wrap items-center gap-2" data-testid={`conferencia-${tipo}-laudo-acoes`}>
          {confirmandoRetirada ? (
            <>
              <span className="text-xs text-ink">Remover o laudo? As fotos voltam a valer. O ato fica registrado.</span>
              <Button type="button" variant="secondary" disabled={ocupado} onClick={removerLaudo} data-testid={`conferencia-${tipo}-laudo-remover`}>
                Sim, remover laudo
              </Button>
              <Button type="button" variant="outline" disabled={ocupado} onClick={() => setConfirmandoRetirada(false)}>
                Voltar
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="outline" disabled={ocupado} onClick={() => setConfirmandoRetirada(true)} data-testid={`conferencia-${tipo}-laudo-remover`}>
                Remover laudo
              </Button>
              <label className={SELETOR_ARQUIVO} data-testid={`conferencia-${tipo}-laudo-trocar`}>
                <FileUp className="h-4 w-4" aria-hidden /> Trocar laudo
                <input type="file" accept="application/pdf" disabled={ocupado} onChange={(e) => trocarLaudo(e.target.files?.[0])} aria-label="Trocar o laudo independente (PDF, até 15 MB)" className="sr-only" />
              </label>
            </>
          )}
        </div>
      )}

      {itens.length > 0 ? (
        <ul className="mt-3 divide-y divide-line text-sm" data-testid={`conferencia-${tipo}-itens`}>
          {itens.map((i) => (
            <li key={i.id} className="flex items-start gap-3 py-2">
              {i.fotoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={i.fotoUrl}
                  alt={`Foto: ${i.comodo}`}
                  draggable={false}
                  onContextMenu={(e) => e.preventDefault()}
                  onDragStart={(e) => e.preventDefault()}
                  className="h-16 w-16 shrink-0 select-none rounded-lg object-cover"
                />
              )}
              <div className="min-w-0">
                <p className="font-medium text-ink">{i.comodo}</p>
                <p className="break-words text-muted">{i.descricao}</p>
                <p className="text-xs text-muted">
                  {ROTULO_PARTE[i.parte]} · {fmt(i.criadoEm)}
                  {/* Check-in, tela 3: o estado registrado no roteiro (nulo nos itens antigos e nos do formulário de sempre). */}
                  {rotuloEstadoItem(i.estado) && <span data-testid="item-estado"> · {rotuloEstadoItem(i.estado)}</span>}
                  {i.precisaReparo && (
                    <span className="font-medium text-ink" data-testid="item-precisa-reparo">
                      {" "}
                      · Precisa de reparo
                    </span>
                  )}
                </p>
                {tipo === "saida" && dados.avisoFoto?.saida && i.parte === "proprietario" && !i.fotoUrl && (
                  <p className="text-xs text-muted" data-testid="item-sem-foto">
                    {TEXTO_ITEM_SEM_FOTO}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted" data-testid={`conferencia-${tipo}-vazia`}>
          {textoConferenciaVazia({ tipo, parte, travada })}
        </p>
      )}

      {conf && respostas.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm text-ink" data-testid={`conferencia-${tipo}-respostas`}>
          {respostas.map((r) => (
            <li key={r.parte}>
              {ROTULO_PARTE[r.parte]} {r.decisao === "confirmou" ? "confirmou" : "contestou"} em {fmt(r.decididoEm)}
              {r.motivo ? ` — ${r.motivo}` : ""}
            </li>
          ))}
        </ul>
      )}

      {parte && !travada && (!itemAItem || parte === ladoQueCaptura(tipo)) && (
        <form onSubmit={adicionar} className="mt-4 grid grid-cols-1 gap-2" data-testid={`conferencia-${tipo}-form`}>
          <input value={comodo} onChange={(e) => setComodo(e.target.value)} maxLength={60} placeholder="Cômodo (ex.: Sala)" aria-label="Cômodo" className="h-11 rounded-lg border border-line px-3 text-sm" />
          <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={300} rows={2} placeholder="Itens e estado do cômodo" aria-label="Itens e estado do cômodo" className="rounded-lg border border-line p-3 text-sm" />
          {/* E247: o seletor do site (botão em português), não o nativo cru do navegador ("Choose File / No file chosen"). */}
          <div className="flex flex-wrap items-center gap-3">
            <label className={SELETOR_ARQUIVO} data-testid={`conferencia-${tipo}-foto-botao`}>
              <Camera className="h-4 w-4" aria-hidden /> {foto ? "Trocar foto" : "Escolher foto do cômodo"}
              <input type="file" key={chaveFoto} accept="image/jpeg,image/png,image/webp" onChange={(e) => setFoto(e.target.files?.[0] ?? null)} aria-label="Foto do cômodo" className="sr-only" data-testid={`conferencia-${tipo}-foto`} />
            </label>
            {foto ? (
              <p className="min-w-0 break-all text-xs text-muted" data-testid={`conferencia-${tipo}-foto-escolhida`}>
                Foto escolhida: {foto.name}
              </p>
            ) : (
              <p className="text-xs text-muted">Nenhuma foto escolhida (opcional)</p>
            )}
          </div>
          {podeReparo && (
            <label className="flex items-start gap-2 text-sm text-ink">
              <input type="checkbox" checked={reparo} onChange={(e) => setReparo(e.target.checked)} className="mt-1" data-testid="conferencia-saida-reparo" />
              <span>Precisa de reparo. Com manutenção fixa no imóvel, o pedido sai quando a vistoria fechar.</span>
            </label>
          )}
          <Button type="submit" variant="outline" disabled={ocupado || !comodo.trim() || !descricao.trim()}>
            {ocupado && <Loader2 className="h-4 w-4 motion-safe:animate-spin" />} Adicionar item
          </Button>
        </form>
      )}

      {parte && !laudo && (
        <div className="mt-3">
          <label className={SELETOR_ARQUIVO} data-testid={`conferencia-${tipo}-laudo-botao`}>
            <FileUp className="h-4 w-4" aria-hidden /> Anexar laudo independente
            <input type="file" accept="application/pdf" disabled={ocupado} onChange={(e) => anexarLaudo(e.target.files?.[0])} aria-label="Anexar laudo independente (PDF, até 15 MB)" className="sr-only" data-testid={`conferencia-${tipo}-laudo-input`} />
          </label>
          <p className="mt-1 text-xs text-muted">PDF completo do laudo, de 1 KB a 15 MB.</p>
        </div>
      )}

      {parte && itemAItem && (
        <p className="mt-4 text-sm text-ink" data-testid={`conferencia-${tipo}-item-a-item`}>
          <Link href={`${HREF_ABERTURA_CONFERENCIA(contratoId, tipo)}/conferir`} className="font-semibold text-forest underline">
            {parte === ladoQueConfirma(tipo) ? "Conferir os itens, um a um" : "Ver as respostas aos itens"}
          </Link>
        </p>
      )}

      {parte && !itemAItem && !respondeu && !travada && !liberado && (
        <p className="mt-4 text-xs text-muted" data-testid={`conferencia-${tipo}-aguardando-registro`}>
          {ERRO_ANTES_DA_OUTRA_PARTE}
        </p>
      )}

      {parte && !itemAItem && !respondeu && !travada && liberado && (
        <div className="mt-4 space-y-2">
          {contestando ? (
            <>
              <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={1000} rows={3} placeholder="Conte o motivo da contestação" aria-label="Motivo da contestação" className="w-full rounded-lg border border-line p-3 text-sm" />
              <div className="flex gap-2">
                <Button variant="secondary" disabled={ocupado || !motivo.trim()} onClick={() => rodar(() => responderConferencia({ contratoId, tipo, decisao: "contestou", motivo }))}>
                  Enviar contestação
                </Button>
                <Button variant="outline" onClick={() => setContestando(false)}>
                  Voltar
                </Button>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button disabled={ocupado} onClick={() => rodar(() => responderConferencia({ contratoId, tipo, decisao: "confirmou" }))} data-testid={`conferencia-${tipo}-confirmar`}>
                {rotuloConfirmar(parte)}
              </Button>
              <Button variant="outline" disabled={ocupado} onClick={() => setContestando(true)}>
                Contestar
              </Button>
              <p className="w-full text-xs text-muted" data-testid={`conferencia-${tipo}-ajuda`}>
                {ajudaConfirmar(parte)} Depois de confirmar ou contestar, a vistoria não pode mais ser alterada.
              </p>
            </div>
          )}
        </div>
      )}
      {erro && (
        <p role="alert" className="mt-3 text-sm text-red-700" data-testid="conferencia-erro">
          {erro}
        </p>
      )}
    </section>
  );
}

/** E1419: o campo da data da entrega das chaves (saída). Fechada a conferência, só mostra a data. */
export function DataDasChaves({ contratoId, valor, travada }: { contratoId: string; valor: string | null; travada: boolean }) {
  const router = useRouter();
  const [data, setData] = useState(valor ?? "");
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  if (travada) {
    return valor ? (
      <p className="mt-3 text-sm text-ink" data-testid="conferencia-chaves-data">
        {ROTULO_CHAVES}: {valor.split("-").reverse().join("/")}
      </p>
    ) : null;
  }
  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    setOcupado(true);
    setMsg(null);
    try {
      const r = await semQuedaDeRede(registrarEntregaDasChaves({ contratoId, data: data || null }));
      setMsg(r.ok ? { ok: true, texto: "Data salva." } : { ok: false, texto: r.error });
      if (r.ok) router.refresh();
    } catch {
      setMsg({ ok: false, texto: "Não foi possível salvar a data agora. Tente de novo." });
    } finally {
      setOcupado(false);
    }
  };
  return (
    <form onSubmit={salvar} className="mt-3 flex flex-wrap items-end gap-2" data-testid="conferencia-chaves">
      <label className="flex flex-col gap-1 text-sm text-ink">
        {ROTULO_CHAVES}
        <CampoData value={data} onChange={(e) => setData(e.target.value)} aria-label={ROTULO_CHAVES} className="rounded-lg border border-line p-2 text-sm" data-testid="conferencia-chaves-input" />
      </label>
      <Button type="submit" variant="outline" disabled={ocupado} data-testid="conferencia-chaves-salvar">
        Salvar data
      </Button>
      <p className="w-full text-xs text-muted">{AJUDA_CHAVES}</p>
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`w-full text-sm ${msg.ok ? "text-forest" : "text-red-700"}`} data-testid="conferencia-chaves-msg">
          {msg.texto}
        </p>
      )}
    </form>
  );
}
