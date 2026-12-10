/* eslint-disable @next/next/no-img-element */
/*
  F1 (vistoria guiada) — as 8 telas do protótipo, com os componentes e os tokens da casa e as medidas dos mockups
  aprovados do avaliador (visita e laudo: lib/conta/visual-mockup). Nível visual aprovado pelo Daniel em 10/12 e desenho
  aprovado pelo coordenador, com as 5 correcções (C1 a C5; ver lib/prototipos/vistoria-guiada/textos.ts). É a referência
  que o Code 4 usa para construir a F1 (trava de fidelidade, 0,5%).
*/
import {
  AlertTriangle, Camera, Check, ChevronRight, Clock, Download, FileText, Flashlight, Focus, Lock, MapPin, MessageSquare, Play, RotateCcw, ScanLine, Sun, Users, Video,
} from "lucide-react";
import { PageTitle } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";
import {
  BOTAO_CONTINUAR_VISITA, CAIXA_ROTEIRO_VISITA, CAPA_VISITA, CARTAO_ROTEIRO_SOBRE_A_CAPA, CARTAO_ROTEIRO_VISITA, MINIATURA_VISITA, SOMBRA_CARTAO_AVALIADORES, TITULO_ROTEIRO_VISITA, VAGA_FOTO_VISITA,
} from "@/lib/conta/visual-mockup";
import {
  ACHADOS, ACHADOS_FINAIS, COMODOS, CONFERENCIA, CONTRATO, FOTO, ITENS, OBRIGATORIAS, RESUMO_FINAL, SUGESTOES, TOTAL_ITENS,
} from "@/lib/prototipos/vistoria-guiada/fixtures";
import { ANALISE_DA_VIVA, LEITURA_AUTOMATICA, MOMENTO, PRAZO_CONFERENCIA } from "@/lib/prototipos/vistoria-guiada/textos";
import { cn } from "@/lib/utils";

const CARTAO = `rounded-xl bg-white p-4 sm:p-6 ${SOMBRA_CARTAO_AVALIADORES}`;
const LISTA = `min-w-0 overflow-hidden rounded-xl bg-white ${SOMBRA_CARTAO_AVALIADORES}`;
const ROTULO = "text-sm font-semibold text-ink";

type TipoEstado = "feita" | "curso" | "fazer" | "alerta" | "dano" | "rascunho";
const COR_ESTADO: Record<TipoEstado, string> = {
  feita: "bg-sage-100 text-forest",
  curso: "bg-ink text-white",
  fazer: "border border-line bg-white text-muted",
  alerta: "bg-amber-50 text-amber-800",
  dano: "bg-red-50 text-red-700",
  rascunho: "border border-dashed border-ink/40 bg-white text-ink",
};

function Estado({ tipo, children }: { tipo: TipoEstado; children: React.ReactNode }) {
  return <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold", COR_ESTADO[tipo])}>{children}</span>;
}

/** A foto do anúncio de exemplo; `recorte` (ampliação + origem, em classes) mostra só o detalhe de um item. */
function Foto({ src, recorte, className }: { src: string; recorte?: string; className?: string }) {
  return <img src={src} alt="" className={cn("h-full w-full object-cover", recorte, className)} />;
}

/* ───────────── 1. Abertura ───────────── */
export function Tela1() {
  return (
    <>
      <PageTitle title="Vistoria de entrada" subtitle="Casa 3 quartos para famílias em transição · Tibery, Uberlândia" action={<Estado tipo="rascunho">Rascunho até a aceitação</Estado>} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.1fr_1fr] lg:items-start">
        <div className="min-w-0">
          <div className={CAPA_VISITA}><Foto src={FOTO.fachada} /></div>
          <div className={`${CARTAO_ROTEIRO_VISITA} ${CARTAO_ROTEIRO_SOBRE_A_CAPA}`}>
            <p className={ROTULO}>{MOMENTO.rotulo}</p>
            {/* C3: o momento é só indicador (sem botões); vem do contrato. */}
            <div className="mt-2 flex flex-wrap items-center gap-2" data-testid="vg-momento">
              <Estado tipo="curso">{CONTRATO.momento}</Estado>
            </div>
            <p className="mt-3 text-sm text-muted">{MOMENTO.origem(CONTRATO)}</p>
          </div>
        </div>
        <div className="grid min-w-0 gap-4">
          <section className={CARTAO}>
            <h2 className="font-title text-lg font-semibold text-ink">Quem faz o quê</h2>
            <ul className="mt-3 divide-y divide-divisor">
              <li className="flex items-center gap-3 py-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-forest text-sm font-semibold text-white">MC</span>
                <div className="min-w-0 flex-1"><p className="font-semibold text-ink">Marina Costa</p><p className="text-sm text-muted">Moradora · faz a captura, cômodo por cômodo</p></div>
                <Camera className="h-5 w-5 text-sage" aria-hidden />
              </li>
              <li className="flex items-center gap-3 py-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sage text-sm font-semibold text-white">PM</span>
                <div className="min-w-0 flex-1"><p className="font-semibold text-ink">Paulo Mendes</p><p className="text-sm text-muted">Proprietário · confere e aceita ou contesta cada item</p></div>
                <Users className="h-5 w-5 text-sage" aria-hidden />
              </li>
            </ul>
          </section>
          <section className={CARTAO}>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div><dt className="text-sm text-apoio">Cômodos</dt><dd className="mt-1 text-base font-semibold text-ink">8</dd></div>
              <div><dt className="text-sm text-apoio">Tempo estimado</dt><dd className="mt-1 text-base font-semibold text-ink">cerca de 35 min</dd></div>
              <div><dt className="text-sm text-apoio">Itens do inventário</dt><dd className="mt-1 text-base font-semibold text-ink">{TOTAL_ITENS}</dd></div>
              <div><dt className="text-sm text-apoio">Dentro do raio do endereço</dt><dd className="mt-1 flex items-center gap-1 text-base font-semibold text-forest"><MapPin className="h-4 w-4" aria-hidden />Sim</dd></div>
            </dl>
          </section>
          <section className="flex gap-4 rounded-xl border border-line bg-white p-4">
            <IlustracaoViva nome="checklist" className="h-16 w-20 shrink-0" />
            <div className="text-sm text-muted">
              <p className="font-semibold text-ink">Antes de começar</p>
              <p className="mt-1">Acenda as luzes e abra as cortinas. Pessoas e documentos não podem aparecer nas fotos: tire do quadro antes de fotografar.</p>
            </div>
          </section>
          <a href="#" className={BOTAO_CONTINUAR_VISITA}>Começar pela fachada</a>
          <p className="text-center text-xs text-apoio">Até o Paulo aceitar, isto é um rascunho e não vale como registro.</p>
        </div>
      </div>
    </>
  );
}

/* ───────────── 2. Roteiro por cômodo ───────────── */
export function Tela2() {
  return (
    <>
      <PageTitle title="Roteiro da vistoria" subtitle="Check-in · Casa 3 quartos, Tibery" action={<Estado tipo="rascunho">Rascunho até a aceitação</Estado>} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
        <section className={LISTA}>
          <ul className="divide-y divide-divisor">
            {COMODOS.map((c) => (
              <li key={c.nome} className={cn("flex items-center gap-3 px-4 py-3 sm:px-6", c.estado === "curso" && "bg-sage-100/60")}>
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg"><Foto src={c.foto} className={c.estado === "fazer" ? "opacity-70 grayscale-[40%]" : undefined} /></div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink">{c.nome}</p>
                  <p className="mt-1 flex items-center gap-1 text-sm text-muted"><Clock className="h-3.5 w-3.5" aria-hidden />{c.min} min · {c.itens}</p>
                </div>
                {c.estado === "feita" ? <Estado tipo="feita"><Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />Feita</Estado> : c.estado === "curso" ? <Estado tipo="curso">Em curso</Estado> : <Estado tipo="fazer">Por fazer</Estado>}
                <ChevronRight className="hidden h-5 w-5 text-muted sm:block" aria-hidden />
              </li>
            ))}
          </ul>
        </section>
        <aside className="grid gap-4">
          <section className={CARTAO}>
            <p className={ROTULO}>Progresso</p>
            <p className="mt-1 font-title text-2xl font-semibold text-ink">2 de 8 cômodos</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-divisor"><div className="h-full w-[31%] rounded-full bg-forest" /></div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-sm text-apoio">Fotos</dt><dd className="font-semibold text-ink">17 de 52</dd></div>
              <div><dt className="text-sm text-apoio">Faltam</dt><dd className="font-semibold text-ink">cerca de 24 min</dd></div>
              <div><dt className="text-sm text-apoio">Vídeo do percurso</dt><dd className="font-semibold text-ink">4 min 12 s</dd></div>
              <div><dt className="text-sm text-apoio">Itens marcados</dt><dd className="font-semibold text-ink">17 de {TOTAL_ITENS}</dd></div>
            </dl>
          </section>
          <p className="flex items-start gap-2 rounded-xl bg-white px-4 py-3 text-sm text-muted"><Lock className="mt-1 h-4 w-4 shrink-0 text-sage" aria-hidden />O progresso fica guardado neste aparelho e na sua conta. Pode parar e voltar depois.</p>
          <a href="#" className={BOTAO_CONTINUAR_VISITA}>Continuar na cozinha</a>
        </aside>
      </div>
    </>
  );
}

/* ───────────── 3. Captura do cômodo ───────────── */
export function Tela3() {
  return (
    <>
      <PageTitle title="Cozinha" subtitle="Cômodo 3 de 8 · fotos obrigatórias e vídeo do percurso" action={<Estado tipo="curso">Em curso</Estado>} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_1fr] lg:items-start">
        <div className="min-w-0">
          <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-forest sm:aspect-[4/3]">
            <Foto src={FOTO.cozinha} recorte="scale-150 origin-[92%_45%]" className="brightness-[0.72]" />
            {/* moldura de enquadramento */}
            <div className="pointer-events-none absolute inset-x-8 inset-y-12 rounded-lg border-2 border-white/80 sm:inset-x-16" />
            <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-night/70 px-3 py-2 text-xs font-semibold text-white">
              <span className="h-2 w-2 rounded-full bg-red-500" />Gravando percurso · 1:48
            </div>
            <div className="absolute right-3 top-3 rounded-full bg-night/70 px-3 py-2 text-xs text-white">3 de 5 · Geladeira</div>
            <div className="absolute inset-x-3 bottom-3 grid gap-2">
              <div className="flex flex-wrap gap-2 text-xs font-semibold">
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-forest"><Focus className="h-3.5 w-3.5" aria-hidden />Nitidez boa</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-amber-800"><Sun className="h-3.5 w-3.5" aria-hidden />Pouca luz</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-forest"><ScanLine className="h-3.5 w-3.5" aria-hidden />Enquadramento bom</span>
              </div>
              <p className="rounded-lg bg-white/95 px-3 py-2 text-sm text-ink">A foto ficou escura. Acenda a luz da cozinha e tire de novo.</p>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-center gap-8">
            <button type="button" className="grid h-11 w-11 place-items-center rounded-full border border-line bg-white text-ink" aria-label="Lanterna"><Flashlight className="h-5 w-5" /></button>
            <button type="button" className="grid h-18 w-18 place-items-center rounded-full border-4 border-forest bg-white" aria-label="Tirar foto"><span className="h-14 w-14 rounded-full bg-forest" /></button>
            <button type="button" className="grid h-11 w-11 place-items-center rounded-full border border-line bg-white text-ink" aria-label="Refazer"><RotateCcw className="h-5 w-5" /></button>
          </div>
        </div>
        <div className="grid min-w-0 gap-4">
          <section className={CARTAO}>
            <h2 className={TITULO_ROTEIRO_VISITA.replace("text-2xl", "text-xl")}>Fotos obrigatórias</h2>
            <ul className="mt-3 grid grid-cols-3 gap-3">
              {OBRIGATORIAS.map((o) => (
                <li key={o.nome}>
                  <div className={cn("relative", MINIATURA_VISITA, !o.ok && "ring-2 ring-amber-500")}>
                    <Foto src={FOTO.cozinha} recorte={o.recorte} className={o.ok ? undefined : "brightness-50"} />
                    <span className={cn("absolute right-1 top-1", o.ok ? CAIXA_ROTEIRO_VISITA.feito : "grid h-6 w-6 place-items-center rounded-lg bg-amber-500 text-white")}>{o.ok ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden /> : <RotateCcw className="h-3.5 w-3.5" aria-hidden />}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted">{o.nome}{o.ok ? "" : " · refazer"}</p>
                </li>
              ))}
              {["Armários abertos", "Piso e rodapé"].map((n) => (
                <li key={n}><span className={VAGA_FOTO_VISITA}><Camera className="h-6 w-6" aria-hidden />{n}</span></li>
              ))}
            </ul>
          </section>
          <section className={CARTAO}>
            <div className="flex items-center gap-3">
              <Video className="h-5 w-5 shrink-0 text-sage" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">Vídeo do percurso</p>
                <p className="text-sm text-muted">Um vídeo contínuo da casa toda. Não pare entre cômodos.</p>
              </div>
              <span className="text-sm font-semibold tabular-nums text-ink">6:05</span>
            </div>
          </section>
          <section className="rounded-xl border border-line bg-white p-4 text-sm text-muted">
            <p className="flex items-center gap-2 font-semibold text-ink"><Camera className="h-4 w-4 text-sage" aria-hidden />Só a câmera do app</p>
            <p className="mt-1">Fotos da galeria e de outros aparelhos não entram. Cada foto leva a hora e a confirmação de que foi tirada dentro do raio do endereço.</p>
          </section>
        </div>
      </div>
    </>
  );
}

/* ───────────── 4. Itens do cômodo ───────────── */
export function Tela4() {
  return (
    <>
      <PageTitle title="Itens da cozinha" subtitle="4 de 11 marcados · um toque por item" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px] lg:items-start">
        <ul className="grid min-w-0 gap-3">
          {ITENS.map((it) => (
            <li key={it.nome} className={CARTAO}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{it.nome}</p>
                  <p className="mt-1 text-sm text-muted">{it.como}</p>
                </div>
                <span className={cn("shrink-0 rounded-lg px-2 py-1 text-xs font-semibold", it.modo === "Testado" ? "bg-sage-100 text-forest" : "bg-surface-3 text-muted")}>{it.modo}</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {ACHADOS.map((a) => (
                  <Chip key={a} ativo={it.achado === a} className="h-9 px-3">{a}</Chip>
                ))}
              </div>
              {it.video && <p className="mt-3 flex items-center gap-2 text-sm text-forest"><Play className="h-4 w-4" aria-hidden />Teste gravado no vídeo · 0:14</p>}
              {it.notaDaParte && (
                <div className="mt-3 flex gap-3 rounded-lg bg-surface-2 p-3">
                  {it.recorte && <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg"><Foto src={FOTO.cozinha} recorte={it.recorte} /></div>}
                  <p className="text-sm text-ink">{it.notaDaParte}</p>
                </div>
              )}
            </li>
          ))}
        </ul>
        <aside className="grid gap-4">
          <section className={CARTAO}>
            <div className="flex items-center gap-3">
              <Video className="h-5 w-5 shrink-0 text-sage" aria-hidden />
              <p className="font-semibold text-ink">Teste em vídeo</p>
            </div>
            <p className="mt-2 text-sm text-muted">Vazamento, chama do fogão e ralo entupido não aparecem numa foto. Para esses itens, o app pede um trecho curto de vídeo com o teste feito na hora.</p>
            <p className="mt-3 rounded-lg bg-surface-2 p-3 text-sm text-ink">Próximo: ligue o exaustor na velocidade 1 e depois na 2, com o celular apontado para ele.</p>
          </section>
          <section className={`${CARTAO} text-sm text-muted`}>
            <p className="font-semibold text-ink">Testado ou observado</p>
            <p className="mt-1">Testado: você ligou, abriu ou usou. Observado: só olhou. O Paulo vê essa diferença em cada item.</p>
          </section>
          <a href="#" className={BOTAO_CONTINUAR_VISITA}>Próximo item</a>
        </aside>
      </div>
    </>
  );
}

/* ───────────── 5. Leitura automática ───────────── */
export function Tela5() {
  return (
    <>
      <PageTitle title="Leitura da cozinha" subtitle="Sugestões tiradas das suas fotos e do vídeo · confira uma a uma" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px] lg:items-start">
        <div className="grid min-w-0 gap-3">
          {/* C4: a leitura descreve o que se vê, nunca a causa. */}
          <p className="flex items-start gap-3 rounded-xl border border-line bg-white p-4 text-sm text-ink"><ScanLine className="mt-1 h-5 w-5 shrink-0 text-sage" aria-hidden />{LEITURA_AUTOMATICA.aviso}</p>
          <ul className="grid gap-3">
            {SUGESTOES.map((s) => (
              <li key={s.item} className={CARTAO}>
                <div className="flex items-start gap-3">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg"><Foto src={FOTO.cozinha} recorte={s.recorte} /></div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink">{s.item}</p>
                    <p className={cn("mt-1 text-sm", s.status === "novo" ? "text-amber-800" : "text-muted")}>{s.leitura}</p>
                  </div>
                  {s.status === "confirmado" && <Estado tipo="feita"><Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />Confirmado</Estado>}
                  {s.status === "corrigido" && <Estado tipo="fazer">Corrigido por você</Estado>}
                </div>
                {s.correcaoDaParte && <p className="mt-3 rounded-lg bg-surface-2 p-3 text-sm text-ink">{s.correcaoDaParte}</p>}
                {(s.status === "aberto" || s.status === "novo") && (
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Button size="sm" variant="primary">{s.status === "novo" ? "Incluir no registro" : "Confirmar"}</Button>
                    <Button size="sm" variant="secondary">{s.status === "novo" ? "Não é da casa" : "Corrigir"}</Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
        <aside className="grid gap-4">
          <section className={CARTAO}>
            <p className={ROTULO}>Cozinha</p>
            <dl className="mt-2 grid gap-2 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Sugeridos</dt><dd className="font-semibold text-ink">14</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Confirmados</dt><dd className="font-semibold text-ink">9</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Corrigidos por você</dt><dd className="font-semibold text-ink">1</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Por conferir</dt><dd className="font-semibold text-ink">4</dd></div>
            </dl>
          </section>
          <a href="#" className={`${BOTAO_CONTINUAR_VISITA} opacity-50`}>Fechar a cozinha</a>
          <p className="text-center text-xs text-apoio">Libera quando as 4 sugestões abertas tiverem resposta.</p>
        </aside>
      </div>
    </>
  );
}

/* ───────────── 6. Conferência da outra parte ───────────── */
export function Tela6() {
  return (
    <>
      <PageTitle title="Conferir a vistoria de entrada" subtitle="Marina Costa enviou em 10/12 às 15:42 · Casa 3 quartos, Tibery" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px] lg:items-start">
        <div className="grid min-w-0 gap-4">
          <div className="flex flex-wrap gap-2">
            <Chip ativo>Todos os cômodos</Chip><Chip ativo={false}>Sala</Chip><Chip ativo={false}>Cozinha</Chip><Chip ativo={false}>Quartos</Chip><Chip ativo={false}>Banheiro</Chip>
          </div>
          <section className={LISTA}>
            <h2 className="flex items-center justify-between px-4 pt-4 font-title text-lg font-semibold text-ink sm:px-6">Cozinha<span className="text-sm font-normal text-muted">11 itens</span></h2>
            <ul className="mt-2 divide-y divide-divisor">
              {CONFERENCIA.map((c) => (
                <li key={c.item} className={cn("px-4 sm:px-6", c.estado === "aceito" ? "py-3" : "py-4", c.estado === "contestado" && "bg-surface-2/60")}>
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg"><Foto src={FOTO.cozinha} recorte={c.recorte} /></div>
                    <div className="min-w-0 flex-1"><p className="font-semibold text-ink">{c.item}</p><p className="text-sm text-muted">{c.leitura}</p></div>
                    {c.estado === "aceito" && <Estado tipo="feita"><Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />Aceito</Estado>}
                    {c.estado === "contestado" && <Estado tipo="dano">Contestado</Estado>}
                  </div>
                  {c.notaDaParte && (
                    <div className="mt-3 rounded-lg border border-line bg-white p-3">
                      <p className="text-sm text-ink">{c.notaDaParte}</p>
                      <div className="mt-3 flex items-center gap-3">
                        <div className="h-16 w-20 overflow-hidden rounded-lg"><Foto src={FOTO.cozinha} recorte="scale-[3.4] origin-[40%_94%]" className="saturate-50" /></div>
                        <div className="text-xs text-apoio"><p>Foto do Paulo, câmera do app</p><p>10/12 às 08:12</p><p>Dentro do raio do endereço: sim</p></div>
                      </div>
                    </div>
                  )}
                  {c.estado === "aberto" && (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <Button size="sm" variant="primary">Aceitar</Button>
                      <Button size="sm" variant="secondary">Contestar com foto</Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>
        <aside className="grid gap-4">
          <section className={CARTAO}>
            <p className={ROTULO}>Sua conferência</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-divisor"><div className="h-full w-[88%] rounded-full bg-forest" /></div>
            <dl className="mt-4 grid gap-2 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Aceitos</dt><dd className="font-semibold text-ink">41</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Contestados</dt><dd className="font-semibold text-ink">2</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Por conferir</dt><dd className="font-semibold text-ink">6</dd></div>
            </dl>
          </section>
          {/* C2: o prazo fica pendente da Dra. Beatriz (P2), marcado como pendente. */}
          <section className="rounded-xl border border-dashed border-amber-500 bg-amber-50 p-4 text-sm text-amber-900" data-testid="vg-prazo">
            <p className="flex items-center gap-2 font-semibold"><Clock className="h-4 w-4" aria-hidden />{PRAZO_CONFERENCIA.titulo}</p>
            <p className="mt-1">{PRAZO_CONFERENCIA.texto}</p>
          </section>
          <a href="#" className={BOTAO_CONTINUAR_VISITA}>Enviar conferência</a>
        </aside>
      </div>
    </>
  );
}

/* ───────────── 7. Divergência ───────────── */
const PASSOS_DIVERGENCIA = [
  { t: "Contestação enviada", d: ["Paulo, 10/12 às 09:20"], feito: true, atual: false },
  // C1: quem prepara (o assistente de IA) e quem decide (uma pessoa da equipe), sem nome inventado.
  { t: ANALISE_DA_VIVA.passo, d: [ANALISE_DA_VIVA.preparo, ANALISE_DA_VIVA.decisao], feito: false, atual: true },
  { t: "Avaliador no imóvel", d: ["Só se as fotos não bastarem. Visita de um avaliador credenciado."], feito: false, atual: false },
] as const;

export function Tela7() {
  const armario = CONFERENCIA.find((c) => c.item === "Armário sob a pia");
  return (
    <>
      <PageTitle title="Itens em divergência" subtitle={`2 de ${TOTAL_ITENS} itens · o resto do registro já está aceito`} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
        <div className="grid min-w-0 gap-4">
          <section className={CARTAO}>
            <div className="flex items-start justify-between gap-3">
              <div><p className="font-title text-lg font-semibold text-ink">Armário sob a pia</p><p className="text-sm text-muted">Cozinha</p></div>
              <Estado tipo="alerta">Com a equipe da Viva</Estado>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <figure>
                <div className="aspect-[4/3] overflow-hidden rounded-lg"><Foto src={FOTO.cozinha} recorte="scale-[2.6] origin-[36%_90%]" /></div>
                <figcaption className="mt-2 text-sm"><span className="font-semibold text-ink">Marina</span><span className="block text-muted">Dano: mancha de umidade, cerca de 20 cm</span></figcaption>
              </figure>
              <figure>
                <div className="aspect-[4/3] overflow-hidden rounded-lg"><Foto src={FOTO.cozinha} recorte="scale-[3.4] origin-[40%_94%]" className="saturate-50" /></div>
                <figcaption className="mt-2 text-sm"><span className="font-semibold text-ink">Paulo</span><span className="block text-muted">Mancha antiga e seca, sem vazamento</span></figcaption>
              </figure>
            </div>
            {armario && <p className="mt-3 text-sm text-muted">{LEITURA_AUTOMATICA.rotulo}: {armario.leitura}. As notas acima são de cada parte, com as palavras delas.</p>}
            <ol className="mt-6 grid gap-0">
              {PASSOS_DIVERGENCIA.map((p, i) => (
                <li key={p.t} className="relative flex gap-3 pb-4 last:pb-0">
                  {i < PASSOS_DIVERGENCIA.length - 1 && <span className="absolute left-3 top-7 h-[calc(100%-1.5rem)] w-px bg-line" aria-hidden />}
                  <span className={p.feito ? CAIXA_ROTEIRO_VISITA.feito.replace("rounded-lg", "rounded-full") : p.atual ? "grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 border-forest bg-white" : "h-6 w-6 shrink-0 rounded-full border-2 border-line bg-white"}>
                    {p.feito ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden /> : p.atual ? <span className="h-2.5 w-2.5 rounded-full bg-forest" /> : null}
                  </span>
                  <div>
                    <p className={cn("font-semibold", p.feito || p.atual ? "text-ink" : "text-muted")}>{p.t}</p>
                    {p.d.map((linha) => <p key={linha} className="text-sm text-muted">{linha}</p>)}
                  </div>
                </li>
              ))}
            </ol>
          </section>
          <section className={CARTAO}>
            <div className="flex items-start justify-between gap-3">
              <div><p className="font-title text-lg font-semibold text-ink">Box do banheiro</p><p className="text-sm text-muted">Banheiro social</p></div>
              <Estado tipo="alerta">Com a equipe da Viva</Estado>
            </div>
            <div className="mt-4 flex gap-3">
              <div className="h-16 w-20 shrink-0 overflow-hidden rounded-lg"><Foto src={FOTO.banheiro} recorte="scale-[2.6] origin-[50%_70%]" /></div>
              <p className="text-sm text-muted">Marina marcou &ldquo;Sujeira&rdquo; no rejunte. Paulo diz que é a cor do rejunte. Falta uma foto de perto, com luz: a equipe da Viva pediu à Marina.</p>
            </div>
          </section>
        </div>
        <aside className="grid gap-4">
          <section className="flex flex-col items-center rounded-xl border border-line bg-white p-6 text-center">
            <IlustracaoViva nome="conversa" className="h-20 w-28" />
            <p className="mt-3 font-semibold text-ink">A Viva registra, não decide quem paga</p>
            <p className="mt-1 text-sm text-muted">A equipe compara as fotos e diz qual é o estado do item. O acerto entre vocês segue o contrato.</p>
          </section>
          <a href="#" className={`${BOTAO_CONTINUAR_VISITA} gap-2`}><MessageSquare className="h-6 w-6" aria-hidden />{ANALISE_DA_VIVA.falar}</a>
        </aside>
      </div>
    </>
  );
}

/* ───────────── 8. Registro final ───────────── */
export function Tela8() {
  return (
    <>
      <PageTitle title="Registro de estado do imóvel" subtitle="Check-in de 10/12 · Casa 3 quartos para famílias em transição, Tibery" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
        <div className="grid min-w-0 gap-4">
          <section className={`${CARTAO} flex items-center gap-4`}>
            <IlustracaoViva nome="confirmado" className="h-16 w-20 shrink-0" />
            <div className="min-w-0">
              <p className="font-title text-lg font-semibold text-ink">Aceito pelos dois</p>
              <p className="text-sm text-muted">Marina em 10/12 às 15:42 · Paulo em 12/12 às 09:10</p>
              <p className="mt-1 text-xs text-apoio">RE-2612-0142 · versão 2, depois da divergência resolvida</p>
            </div>
          </section>
          <section className={CARTAO}>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {RESUMO_FINAL.map((r) => (<div key={r.k}><dt className="text-sm text-apoio">{r.k}</dt><dd className="font-title text-2xl font-semibold text-ink">{r.v}</dd></div>))}
            </dl>
            <div className="mt-6 border-t border-divisor pt-4">
              <p className={ROTULO}>Achados</p>
              <ul className="mt-2 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
                {ACHADOS_FINAIS.map((a) => (<li key={a.k} className="flex justify-between"><span className="text-muted">{a.k}</span><span className="font-semibold tabular-nums text-ink">{a.v}</span></li>))}
              </ul>
            </div>
          </section>
          <section className={LISTA}>
            <ul className="grid grid-cols-4 gap-1 overflow-hidden rounded-xl">
              {[FOTO.fachada, FOTO.sala, FOTO.cozinha, FOTO.q1, FOTO.q2, FOTO.q3, FOTO.banheiro, FOTO.quintal].map((f) => (<li key={f} className="aspect-square"><Foto src={f} /></li>))}
            </ul>
          </section>
          <p className="flex items-start gap-2 rounded-xl border border-line bg-white p-4 text-sm text-muted"><AlertTriangle className="mt-1 h-4 w-4 shrink-0 text-amber-700" aria-hidden />Este registro cobre o que foi capturado nas fotos e no vídeo. O que não aparece nele não está coberto.</p>
        </div>
        <aside className="grid gap-4">
          <section className={`${CARTAO} text-sm`}>
            <dl className="grid gap-2">
              <div className="flex justify-between gap-3"><dt className="text-muted">Momento</dt><dd className="font-semibold text-ink">{CONTRATO.momento}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Captura</dt><dd className="font-semibold text-ink">Marina Costa</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Conferência</dt><dd className="font-semibold text-ink">Paulo Mendes</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Dentro do raio do endereço</dt><dd className="font-semibold text-forest">Sim</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Origem das fotos</dt><dd className="font-semibold text-ink">Câmera do app</dd></div>
            </dl>
          </section>
          <a href="#" className={`${BOTAO_CONTINUAR_VISITA} gap-2`}><Download className="h-6 w-6" aria-hidden />Baixar PDF</a>
          <Button variant="secondary" className="w-full gap-2"><FileText className="h-4 w-4" aria-hidden />Ver por cômodo</Button>
          <p className="text-center text-xs text-apoio">Na saída, a vistoria de check-out é comparada com este registro, item por item.</p>
        </aside>
      </div>
    </>
  );
}

export const TELAS_DO_PROTOTIPO: Record<number, () => React.ReactNode> = { 1: Tela1, 2: Tela2, 3: Tela3, 4: Tela4, 5: Tela5, 6: Tela6, 7: Tela7, 8: Tela8 };
