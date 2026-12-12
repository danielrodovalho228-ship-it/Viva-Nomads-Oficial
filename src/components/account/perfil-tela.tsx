"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, CheckCircle2, CircleDashed, Loader2, Trash2 } from "lucide-react";
import { Button, EXTENSAO_TOQUE_COMPACTO } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { Panel } from "@/components/dashboard/primitives";
import { SOMBRA_SO_CELULAR, SOMBRA_SO_COMPUTADOR } from "@/lib/conta/visual-mockup";
import { cn } from "@/lib/utils";
import { BlocoOpcional } from "@/components/ui/bloco-opcional";
import { EspelhoPorPapel } from "@/components/account/espelho-papel";
import type { MeuPerfilPublico as PreviaDoPerfil } from "@/lib/data/papeis-actions";
import { PetsFicha } from "@/components/account/pets-ficha";
import { CategoriaProfissional } from "@/components/account/categoria-profissional";
import { PorQueNaCidade } from "@/components/account/por-que-na-cidade";
import { EspacoTrabalho } from "@/components/account/espaco-trabalho";
import { TituloSecaoLateral } from "@/components/account/casca-conta";
import { EnviarFoto, FOTO_ATUALIZADA, PERFIL_ATUALIZADO, avisarFotoAtualizada, useMinhaFoto } from "@/components/account/foto-perfil";
import { getMeuPerfilPublico, getPerfilInicial, salvarMeuPerfilPublico, salvarMeusDados, setMinhaCategoria, type MeuPerfilPublico } from "@/lib/data/perfil-actions";
import { clearMyAvatar } from "@/lib/data/avatar-actions";
import { AvisoFotoRemovida } from "@/components/account/aviso-foto-removida";
import { BIO_MAX, ESTADO_SALVAR, IDIOMAS, LINHA_PERFIL_COMPLETO, destinoDaFalta, medidorPerfil, rotuloCurto, progressoPerfil, validarBio } from "@/lib/perfil/perfil-publico";
import { perfilAlterado, retrato, retratoSemIdiomas } from "@/lib/perfil/retrato";
import { textosToggle, toggleInicial } from "@/lib/ui/bloco-opcional";
import { CATEGORIA_NAO_INFORMAR, categoriaLabel } from "@/config/categorias-profissionais";
import { useAuthStore } from "@/lib/store";
import { useViewMode } from "@/lib/roles";
import { nomeParaAvatar } from "@/lib/display-name";
import { semQuedaDeRede } from "@/lib/erro-de-rede";
import { linhaContato, TEXTO_FOTO_CONVITE, TEXTO_PERFIL_QUEM_VE } from "@/lib/conta/minha-conta";
import { escalaDaBarra } from "@/lib/estilo/barra-progresso";

export const SUBTITULO_PERFIL = "Gerencie suas informações pessoais e como os proprietários veem seu perfil.";
const CAMPO = "w-full rounded-lg border border-line bg-white px-4 py-3 text-base text-ink outline-none focus:border-forest";

/**
 * A1 — a tela Perfil da Conta (mockup perfil-01-topo-espelho, aprovado em 23/10):
 * cartão "Foto do perfil" (foto, Trocar foto) com Nome completo, Sobre você e Cidade e o "Salvar alterações"; à direita
 * no computador, o título e O ESPELHO; embaixo, os blocos opcionais no padrão toggle (Meus pets, Perfil profissional,
 * Idiomas) e o medidor "Complete seu perfil" (C1). No celular: título no topo, foto grande, cartão, espelho, blocos, o
 * medidor e o "Salvar alterações" logo depois do conteúdo (E61).
 */
export function PerfilTela({ inicial, previaInicial }: { inicial?: PerfilInicial | null; previaInicial?: PreviaDoPerfil | null } = {}) {
  const foto = useMinhaFoto();
  const { mode } = useViewMode();
  // E192 (reteste 26/10): o painel do morador (Perfil profissional + "Por que estou na cidade") vale para quem tem
  // cadastro de morador, EM QUALQUER MODO. Antes ele só existia no modo morador: a conta morador que também anuncia
  // (modo proprietário salvo) nunca via o cartão do #1413. O dono só LÊ esses campos depois do aceite (#1407).
  const cadastroMorador = useAuthStore((s) => s.user?.role === "tenant");
  const mostraPainelMorador = mode === "tenant" || cadastroMorador;
  // E55: o espelho segue o papel em uso (a mesma fonte da barra: o modo da conta).
  const papelEspelho = mode === "owner" ? "proprietario" : "morador";
  const usuarioPronto = useAuthStore((s) => !!s.user);
  // E789: com `inicial` (lido pela página de SERVIDOR antes da primeira pintura) a tela já nasce com os dados — nada de
  // esqueleto nem de ida e volta do navegador. Sem ele (leitura do servidor falhou), cai no caminho antigo: lê do navegador.
  const ini = inicial ? estadoInicial(inicial) : null;
  const temInicial = !!inicial;
  const [p, setP] = useState<MeuPerfilPublico | null | undefined>(ini ? ini.p : undefined);
  // Achado 70: leitura falhou → aviso com "Tentar de novo", nunca o formulário vazio (salvar apagaria o perfil).
  const [leituraFalhou, setLeituraFalhou] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const [nome, setNome] = useState(ini?.nome ?? "");
  const [bio, setBio] = useState(ini?.bio ?? "");
  const [cidade, setCidade] = useState(ini?.cidade ?? "");
  const [idiomas, setIdiomas] = useState<string[]>(ini?.idiomas ?? []);
  const [idiomasLigado, setIdiomasLigado] = useState(ini?.idiomasLigado ?? false);
  const [profLigado, setProfLigado] = useState(ini?.profLigado ?? false);
  const [salvando, setSalvando] = useState(false);
  const [removendo, setRemovendo] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  // Extra do E62: o retrato do que está gravado, para o botão mostrar "há alterações" × "tudo salvo".
  const [salvo, setSalvo] = useState<string | null>(ini?.salvo ?? null);
  // O aviso "Alterações salvas." fica junto do botão que a pessoa tocou: no cartão (computador) ou no fim (celular).
  const [largo, setLargo] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 1024px)");
    const ver = () => setLargo(m.matches);
    ver();
    m.addEventListener("change", ver);
    return () => m.removeEventListener("change", ver);
  }, []);

  useEffect(() => {
    let vivo = true;
    // E789: a primeira leitura já veio do servidor; o navegador só relê quando a pessoa pede "Tentar de novo".
    if (!(temInicial && tentativa === 0))
      getPerfilInicial()
        .then((lido) => {
          if (!vivo) return;
          const e = estadoInicial(lido);
          setP(e.p);
          if (e.p) {
            setBio(e.bio);
            setCidade(e.cidade);
            setIdiomas(e.idiomas);
            setIdiomasLigado(e.idiomasLigado);
            setProfLigado(e.profLigado);
          }
          setNome(e.nome);
          setSalvo(e.salvo);
        })
        .catch(() => {
          if (vivo) setLeituraFalhou(true);
        });
    // O medidor e o espelho andam: foto nova, profissão ou documento salvos em outra tela releem na hora.
    const reler = () =>
      getMeuPerfilPublico()
        .then((d) => vivo && d && setP((a) => (a ? { ...a, temFoto: d.temFoto, telefone: d.telefone, profissao: d.profissao, cadastro: d.cadastro, emailConfirmado: d.emailConfirmado } : d)))
        .catch(() => {});
    window.addEventListener(PERFIL_ATUALIZADO, reler);
    window.addEventListener(FOTO_ATUALIZADA, reler);
    return () => {
      vivo = false;
      window.removeEventListener(PERFIL_ATUALIZADO, reler);
      window.removeEventListener(FOTO_ATUALIZADA, reler);
    };
  }, [tentativa, temInicial]);

  if (leituraFalhou)
    return (
      <div className="rounded-xl border border-line p-4" role="alert" data-testid="perfil-leitura-falha">
        <p className="text-sm text-ink">Não foi possível abrir o seu perfil agora. Nada foi alterado.</p>
        <Button
          type="button"
          className="mt-3"
          onClick={() => {
            setLeituraFalhou(false);
            setP(undefined);
            setTentativa((t) => t + 1);
          }}
          data-testid="perfil-leitura-tentar"
        >
          Tentar de novo
        </Button>
      </div>
    );
  if (p === undefined) return <EsqueletoPerfil />;
  if (p === null) return null;

  const temFoto = !!foto.url;
  const alterado = perfilAlterado(salvo, retrato(nome, bio, cidade, idiomasLigado ? idiomas : []));
  const bioCheck = validarBio(bio);
  const barra = progressoPerfil(
    { foto: temFoto || p.temFoto, bio: bio.trim() || null, idiomas, cidade: cidade.trim() || null, profissao: p.profissao, motivo: null },
    { anuncia: p.anuncia, telefone: p.telefone },
  ).itens;
  const prog = medidorPerfil(
    barra,
    p.cadastro.itens.map((i) => (i.chave === "foto" ? { ...i, feito: temFoto || p.temFoto } : i.chave === "nome" ? { ...i, feito: !!nome.trim() } : i)),
  );

  async function salvar(): Promise<boolean> {
    setSalvando(true);
    setMsg(null);
    const [rDados, rPerfil] = await Promise.all([
      salvarMeusDados({ fullName: nome }).catch(() => ({ ok: false as const, error: "Sem conexão. Tente de novo.", dados: undefined })),
      salvarMeuPerfilPublico({ bio, idiomas: idiomasLigado ? idiomas : [], cidade }).catch(() => ({ ok: false as const, error: "Sem conexão. Tente de novo." })),
    ]);
    setSalvando(false);
    if (!rDados.ok || !rPerfil.ok) {
      setMsg({ ok: false, texto: (!rDados.ok ? rDados.error : rPerfil.error) ?? "Não foi possível salvar." });
      return false;
    }
    if (rDados.dados) {
      const atual = useAuthStore.getState().user;
      if (atual) useAuthStore.getState().setUser({ ...atual, name: rDados.dados.fullName, fullName: rDados.dados.fullName });
    }
    setMsg({ ok: true, texto: "Alterações salvas." });
    setSalvo(retrato(nome, bio, cidade, idiomasLigado ? idiomas : []));
    window.dispatchEvent(new Event(PERFIL_ATUALIZADO));
    return true;
  }

  async function removerFoto() {
    setRemovendo(true);
    try {
      const r = await clearMyAvatar();
      if (!r.ok) {
        setMsg({ ok: false, texto: "Não foi possível remover a foto agora. Tente de novo." });
        return;
      }
      avisarFotoAtualizada(null);
    } finally {
      setRemovendo(false);
    }
  }

  const tIdiomas = textosToggle("idiomas");
  const tProf = textosToggle("profissao");

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_18rem]" data-testid="perfil-tela">
      <div className="grid min-w-0 gap-6">
        <AvisoFotoRemovida />
        {/* Mockup perfil-01: no computador um cartão só (foto + campos); no celular a foto e "Trocar foto" ficam sobre o
            fundo e o cartão branco começa nos campos. */}
        <section className={cn("sm:rounded-xl sm:bg-white sm:p-6", SOMBRA_SO_COMPUTADOR)} aria-labelledby="perfil-foto-titulo" data-testid="perfil-cartao">
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-6" data-testid="topo-conta">
            <Avatar name={nomeParaAvatar(nome)} size={144} photoUrl={foto.url ?? undefined} />
            <div className="flex flex-col items-center gap-2 sm:items-start">
              <h2 id="perfil-foto-titulo" className="font-title text-xl font-semibold text-ink max-sm:sr-only">
                Foto do perfil
              </h2>
              {/* Minha conta F1 (tela 2): sem foto, um convite — nunca uma obrigação (nada trava por falta dela). */}
              {!temFoto && (
                <p className="max-w-xs text-center text-sm text-muted sm:text-left" data-testid="perfil-foto-convite">
                  {TEXTO_FOTO_CONVITE}
                </p>
              )}
              <EnviarFoto temFoto={temFoto} variante="botao" testId="topo-foto" />
              {temFoto && (
                <button
                  type="button"
                  onClick={removerFoto}
                  disabled={removendo}
                  className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-red-700 underline underline-offset-2 disabled:opacity-60"
                  data-testid="topo-foto-remover"
                >
                  <Trash2 className="h-4 w-4" aria-hidden /> Remover foto
                </button>
              )}
            </div>
          </div>

          <div className={cn("mt-6 grid gap-4 max-sm:rounded-xl max-sm:bg-white max-sm:p-4", SOMBRA_SO_CELULAR)}>
            <label className="block text-sm text-muted">
              Nome completo:
              <input className={`${CAMPO} mt-1`} value={nome} maxLength={80} autoComplete="name" onChange={(e) => setNome(e.target.value)} data-testid="perfil-nome" />
            </label>
            <div>
              <label htmlFor="perfil-bio" className="block text-sm text-muted">
                Sobre você
              </label>
              <textarea
                id="perfil-bio"
                data-testid="perfil-bio"
                value={bio}
                maxLength={BIO_MAX}
                rows={3}
                aria-describedby="perfil-bio-ajuda"
                aria-invalid={!bioCheck.ok}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Ex.: Médica em residência, organizada e tranquila. Gosto de cozinhar."
                className={`${CAMPO} mt-1`}
              />
              <p id="perfil-bio-ajuda" className="mt-1 flex justify-between text-xs text-muted">
                <span className={bioCheck.ok ? "" : "text-red-700"}>{bioCheck.ok ? "Sem telefone, e-mail, @ ou link: o contato fica protegido." : bioCheck.erro}</span>
                <span>
                  {bio.length}/{BIO_MAX}
                </span>
              </p>
            </div>
            <label className="block text-sm text-muted">
              Cidade onde você mora
              <input id="perfil-cidade" data-testid="perfil-cidade" className={`${CAMPO} mt-1`} value={cidade} maxLength={60} onChange={(e) => setCidade(e.target.value)} placeholder="Ex.: Uberlândia (MG)" />
            </label>
            {/* Minha conta F1 (tela 2): o e-mail e o telefone com o estado. Mudam em "Meus dados"; nunca aparecem a ninguém. */}
            <dl className="grid gap-3 text-sm" data-testid="perfil-contatos">
              <div>
                <dt className="text-muted">E-mail</dt>
                <dd className="break-words font-semibold text-ink" data-testid="perfil-email">
                  {linhaContato(p.email, p.emailConfirmado)}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Telefone</dt>
                <dd className="break-words font-semibold text-ink" data-testid="perfil-telefone">
                  {linhaContato(p.telefoneNumero, p.telefoneVerificado)}
                </dd>
              </div>
              <Link href="/dashboard/conta/dados" className="inline-flex min-h-11 items-center text-sm font-semibold text-forest underline underline-offset-2" data-testid="perfil-contatos-mudar">
                Mudar o e-mail ou o telefone
              </Link>
            </dl>
            <p className="text-xs text-muted" data-testid="perfil-quem-ve">
              {TEXTO_PERFIL_QUEM_VE}
            </p>
          </div>
          <Button type="button" className="mt-6 hidden w-full lg:inline-flex" onClick={salvar} disabled={salvando || !bioCheck.ok} data-testid="perfil-salvar">
            {salvando && <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden />} Salvar alterações
          </Button>
          {largo && <EstadoSalvar alterado={alterado} />}
          {largo && <MsgSalvar msg={msg} />}
        </section>

        <div className="xl:hidden">
          {/* E504 (c): o enquadramento só aparece com o papel JÁ conhecido (a conta carregada) — antes, o 1º quadro saía com o papel
            padrão (morador) e trocava para proprietário depois, e o rótulo lateral ficava fixo. Enquanto não há conta, o espaço é guardado. */}
        {usuarioPronto ? (
          <EspelhoPorPapel papel={papelEspelho} inicial={previaInicial} foto={foto.url} nome={nome} emailConfirmado={p.emailConfirmado} bio={bio} profissao={profLigado && p.profissao && p.profissao !== CATEGORIA_NAO_INFORMAR ? categoriaLabel(p.profissao) : null} idiomas={idiomasLigado ? idiomas : []} />
        ) : (
          <div aria-hidden className="min-h-[24rem]" data-testid="espelho-aguardando" />
        )}
        </div>

        <PetsFicha />

        {mostraPainelMorador && (
          <Panel data-testid="perfil-painel-morador">
            <BlocoOpcional
              titulo="Perfil profissional"
              pergunta={tProf.pergunta}
              ligado={profLigado}
              onLigado={setProfLigado}
              temDados={!!p.profissao && p.profissao !== CATEGORIA_NAO_INFORMAR}
              textoConfirmar={tProf.confirmar}
              onLimpar={async () => {
                const r = await semQuedaDeRede(setMinhaCategoria(CATEGORIA_NAO_INFORMAR));
                if (r.ok) window.dispatchEvent(new Event(PERFIL_ATUALIZADO));
                return r.ok;
              }}
              testId="profissao-toggle-bloco"
            >
              <CategoriaProfissional />
            </BlocoOpcional>
            <PorQueNaCidade />
          </Panel>
        )}

        <Panel>
          <BlocoOpcional
            titulo="Idiomas que você fala"
            pergunta={tIdiomas.pergunta}
            ligado={idiomasLigado}
            onLigado={setIdiomasLigado}
            temDados={p.idiomas.length > 0}
            textoConfirmar={tIdiomas.confirmar}
            onLimpar={async () => {
              const r = await salvarMeuPerfilPublico({ bio: p.bio, idiomas: [], cidade: p.cidade }).catch(() => ({ ok: false }));
              if (r.ok) {
                setIdiomas([]);
                setP({ ...p, idiomas: [] });
                // E750: os idiomas foram GRAVADOS (vazios) — o retrato do que está salvo acompanha, senão "Há alterações para salvar" ficava de pé.
                setSalvo((a) => retratoSemIdiomas(a));
              }
              return r.ok;
            }}
            testId="idiomas-toggle-bloco"
          >
            <div className="flex flex-wrap gap-2" role="group" aria-label="Idiomas">
              {IDIOMAS.map((i) => {
                const on = idiomas.includes(i);
                return (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setIdiomas(on ? idiomas.filter((x) => x !== i) : [...idiomas, i])}
                    className={
                      on
                        ? `inline-flex min-h-10 items-center gap-1 rounded-full bg-forest px-4 text-sm font-semibold text-white ${EXTENSAO_TOQUE_COMPACTO}`
                        : `inline-flex min-h-10 items-center rounded-full border border-line bg-white px-4 text-sm text-ink hover:border-forest ${EXTENSAO_TOQUE_COMPACTO}`
                    }
                  >
                    {on && <Check className="h-4 w-4" aria-hidden />} {i}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-muted">Os idiomas entram no perfil quando você toca em &quot;Salvar alterações&quot;.</p>
          </BlocoOpcional>
          <EspacoTrabalho />
        </Panel>

        <MedidorPerfil pct={prog.pct} falta={prog.falta} itens={prog.itens} cadastroCompleto={p.cadastro.completo} />

        {/* E61: no celular o "Salvar alterações" vem logo depois do conteúdo, na ordem da página (sem faixa presa e sem
            vão morto antes ou depois dele). */}
        <div className="lg:hidden" data-testid="perfil-salvar-celular-faixa">
          <Button type="button" className="w-full" disabled={salvando || !bioCheck.ok} onClick={salvar} data-testid="perfil-salvar-celular">
            {salvando && <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden />} Salvar alterações
          </Button>
          {!largo && <EstadoSalvar alterado={alterado} />}
          {!largo && <MsgSalvar msg={msg} />}
        </div>
      </div>

      <aside className="hidden min-w-0 gap-6 xl:grid" aria-label={papelEspelho === "proprietario" ? "Como o morador te vê" : "Como o proprietário te vê"}>
        <TituloSecaoLateral ativo="perfil" subtitulo={SUBTITULO_PERFIL} />
        <EspelhoPorPapel papel={papelEspelho} inicial={previaInicial} foto={foto.url} nome={nome} emailConfirmado={p.emailConfirmado} bio={bio} profissao={profLigado && p.profissao && p.profissao !== CATEGORIA_NAO_INFORMAR ? categoriaLabel(p.profissao) : null} idiomas={idiomasLigado ? idiomas : []} />
      </aside>
    </div>
  );
}

function MsgSalvar({ msg }: { msg: { ok: boolean; texto: string } | null }) {
  if (!msg) return null;
  return (
    <p role="status" className={msg.ok ? "mt-3 text-sm text-forest" : "mt-3 text-sm text-red-700"} data-testid="perfil-salvar-msg">
      {msg.texto}
    </p>
  );
}

/**
 * E62 — o medidor lista o que FALTA (desenho aprovado). A 100% vira um estado de sucesso curto: "Perfil completo" e uma
 * linha, sem porcentagem, barra nem a lista do que já foi feito.
 */
function MedidorPerfil(p: { pct: number; falta: string[]; itens: ReturnType<typeof medidorPerfil>["itens"]; cadastroCompleto: boolean }) {
  if (p.pct >= 100 && p.falta.length === 0)
    return (
      <Panel data-testid="complete-perfil" data-completo="sim" data-cadastro-completo={p.cadastroCompleto ? "sim" : "nao"}>
        <p className="flex items-center gap-3" data-testid="perfil-completo">
          <CheckCircle2 className="h-6 w-6 shrink-0 text-forest" aria-hidden />
          <span>
            <span className="block font-title text-lg font-semibold text-ink">Perfil completo</span>
            <span className="block text-sm text-muted">{LINHA_PERFIL_COMPLETO}</span>
          </span>
        </p>
      </Panel>
    );
  const faltam = p.itens.filter((i) => !i.feito);
  return (
    <Panel data-testid="complete-perfil" data-completo="nao" data-cadastro-completo={p.cadastroCompleto ? "sim" : "nao"}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-title text-lg font-semibold text-ink">Complete seu perfil</h2>
        <span className="text-sm font-semibold text-forest" data-testid="perfil-progresso">
          {p.pct}% completo
        </span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden>
        <div className="h-full w-full origin-left rounded-full bg-forest motion-safe:transition-transform" style={escalaDaBarra(p.pct)} />
      </div>
      <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2" data-testid="perfil-falta" data-faltam={faltam.length}>
        {/* Extra do E62 (aprovado 24/10): cada falta é tocável e leva direto ao campo (ou à tela de Dados). */}
        {faltam.map((i) => {
          const d = destinoDaFalta(i.chave);
          const conteudo = (
            <>
              <CircleDashed className="h-4 w-4 shrink-0 text-muted" aria-hidden /> <span className="underline underline-offset-2">{rotuloCurto(i)}</span>
            </>
          );
          const cls = "flex min-h-11 w-full items-center gap-2 text-left text-ink hover:text-forest";
          return (
            <li key={i.chave}>
              {d.tipo === "rota" ? (
                <Link href={d.href} className={cls} data-testid={`perfil-falta-${i.chave}`}>
                  {conteudo}
                </Link>
              ) : (
                <button type="button" className={cls} onClick={() => irParaCampo(d.alvo)} data-testid={`perfil-falta-${i.chave}`}>
                  {conteudo}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

/** Rola até o campo da falta e põe o foco nele (ou no primeiro controle do bloco). */
function irParaCampo(alvo: string) {
  const el = document.querySelector<HTMLElement>(`[data-testid="${alvo}"]`) ?? document.getElementById(alvo);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  const foco = el.matches("input, textarea, button, select") ? el : el.querySelector<HTMLElement>("input, textarea, button, select");
  foco?.focus({ preventScroll: true });
}

type PerfilInicial = Awaited<ReturnType<typeof getPerfilInicial>>;

/** E789: o estado da tela a partir da leitura (do servidor, na primeira pintura, ou do navegador, no "Tentar de novo"). */
function estadoInicial({ perfil: d, dados }: PerfilInicial) {
  const nome = dados?.fullName ?? d?.nome ?? "";
  return {
    p: d,
    nome,
    bio: d?.bio ?? "",
    cidade: d?.cidade ?? "",
    idiomas: d?.idiomas ?? [],
    idiomasLigado: d ? toggleInicial(d.idiomas.length > 0) : false,
    profLigado: d ? toggleInicial(!!d.profissao && d.profissao !== CATEGORIA_NAO_INFORMAR) : false,
    salvo: retrato(nome, d?.bio ?? "", d?.cidade ?? "", d && d.idiomas.length > 0 ? d.idiomas : []),
  };
}

function EsqueletoPerfil() {
  // E789: o esqueleto tem a FORMA da tela (título, campos, botão) com pulso, em vez de dois cartões brancos vazios:
  // enquanto os dados não chegam, lê-se "carregando", não "travou".
  const linha = (w: string) => <div className={`h-4 rounded-lg bg-surface-2 ${w}`} />;
  const campo = (
    <div className="space-y-2">
      {linha("w-24")}
      <div className="h-11 w-full rounded-lg bg-surface-2" />
    </div>
  );
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_18rem]" aria-busy="true" aria-live="polite" data-testid="perfil-carregando">
      <div className="animate-pulse space-y-4 rounded-xl border border-line bg-white p-4" data-testid="perfil-carregando-formulario">
        <span className="sr-only">Carregando o seu perfil…</span>
        {linha("w-40")}
        {campo}
        {campo}
        {campo}
        <div className="h-24 w-full rounded-lg bg-surface-2" />
        <div className="h-11 w-40 rounded-lg bg-surface-2" />
      </div>
      <div className="hidden animate-pulse space-y-3 rounded-xl border border-line bg-white p-4 xl:block" data-testid="perfil-carregando-espelho">
        <div className="mx-auto h-20 w-20 rounded-full bg-surface-2" />
        {linha("mx-auto w-32")}
        {linha("w-full")}
        {linha("w-3/4")}
      </div>
    </div>
  );
}

/** Extra do E62: o que o "Salvar alterações" grava, num texto só, para comparar com o que está no banco. */
function EstadoSalvar({ alterado }: { alterado: boolean }) {
  return (
    <p className={alterado ? "mt-2 text-sm font-semibold text-amber-800" : "mt-2 text-sm text-forest"} role="status" data-testid="perfil-salvar-estado" data-alterado={alterado ? "1" : "0"}>
      {alterado ? ESTADO_SALVAR.alterado : ESTADO_SALVAR.salvo}
    </p>
  );
}
