"use client";

import { AVISO_CONTRATOS_INDISPONIVEIS } from "@/lib/atendimento/contratos-aviso";
import { ROTULO_QUEM_RESPONDEU } from "@/lib/atendimento/quem-respondeu";
import { estadoDoChamado, rotuloDoChamado } from "@/lib/atendimento/estado-chamado";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "@/components/ui/link";
import { AlertTriangle, ArrowLeft, CheckCircle2, ChevronDown, ChevronRight, LifeBuoy, MessageSquare, Search, Send, UserRound } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { cn, dataBR } from "@/lib/utils";
import { abertoEmBR } from "@/lib/atendimento/data-br";
import { frasePrazo } from "@/config/atendimento";
import { useAuthStore } from "@/lib/store";
import { FAQ, buscarFaq, respostaPara, type PerfilAjuda } from "@/lib/atendimento/faq";
import { TextoComRemissoes } from "@/components/ajuda/texto-com-remissoes";
import { avisoEmergencia, CATEGORIAS, detectarEmergencia } from "@/lib/atendimento/classificar";
import { CATEGORIA_CARTEIRA, MENSAGEM_CARTEIRA, categoriaDaUrl } from "@/config/plano-gestor-publico";
import { HREF_FALE_COM_A_VIVA } from "@/lib/ajuda/rotas";
import { ASSUNTO_CHAMADO_DO_CHAT, CHAVE_CONVERSA_CHAT, EVENTO_FALAR_COM_PESSOA, mensagemDoChamado, type MsgChat } from "@/lib/atendimento/viva-chat-texto";
import { esperaResposta, podeMarcarResolvido } from "@/lib/atendimento/acolhimento";
import { useCaptcha } from "@/components/seguranca/captcha";
import { MSG_CAPTCHA_PENDENTE, podeEnviar } from "@/lib/seguranca/captcha";
import { emailMascaradoDaConta } from "@/lib/atendimento/identificacao-chamado";
import { testIdDoLinkFaq } from "@/lib/ajuda/link-faq";
import {
  abrirChamado,
  chamadoDeOutraConta,
  meuChamado,
  meusChamados,
  marcarResolvido,
  meusContratosAtivos,
  pedirPessoa,
  pedirPessoaPorLink,
  responderMeuChamado,
  type ChamadoLista,
  type MensagemChamado,
} from "@/lib/data/atendimento-actions";
import { BuscaPropria } from "@/lib/busca-propria";

/**
 * ATENDIMENTO — E84: mora na página própria /ajuda/fale-com-a-viva (antes ficava tudo despejado na /ajuda). Aqui:
 * "Abrir chamado" (com contexto vindo do "Problema com isto?"), "Meus chamados" e o detalhe do chamado. As perguntas
 * frequentes ficam no hub (/ajuda), com os cartões de tema — `PerguntasDaCentral`, abaixo.
 */
const AUTOR: Record<string, string> = { usuario: "Você", admin: ROTULO_QUEM_RESPONDEU.equipe, ia: "Viva (assistente virtual) · Resposta automática da Viva Nomads", sistema: "Viva Nomads" };
const CONTEXTO_ROTULO: Record<string, string> = { pedido: "seu Pedido de Moradia", contrato: "seu contrato", anuncio: "este anúncio", parceiro: "este parceiro", perfil: "a foto desta pessoa" };

function lerParams(): URLSearchParams {
  return typeof window === "undefined" ? new URLSearchParams() : new URLSearchParams(window.location.search);
}

/** E449: a conversa do chat flutuante, guardada na sessão (a mesma chave do viva-chat), para anexar ao chamado. */
function conversaGuardadaDoChat(): MsgChat[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(CHAVE_CONVERSA_CHAT) ?? "[]");
    return Array.isArray(v) ? (v as MsgChat[]).slice(-40) : [];
  } catch {
    return [];
  }
}

export function CentralAjuda({ canal }: { canal: "site" | "app" }) {
  const user = useAuthStore((s) => s.user);
  const [aba, setAba] = useState<"inicio" | "novo" | "chamado">("inicio");
  const [numeroAberto, setNumeroAberto] = useState<string | null>(null);
  const [contexto, setContexto] = useState<{ tipo: string; id: string } | null>(null);
  // E539 (iii): a conversa entregue pelo "Falar com uma pessoa" do chat da página (um formulário de chamado só).
  const [conversa, setConversa] = useState<MsgChat[] | null>(null);
  // Ordem 521c5af7 (S3): "Algo deu errado? Fale com a Viva" chega com o código do pedido de serviço.
  const [codigoServico, setCodigoServico] = useState<string | null>(null);
  // E1375 (sensor das carteiras): a categoria que o link pediu (?categoria=carteira) — o chamado novo já abre nela.
  const [categoriaDoLink, setCategoriaDoLink] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [pessoaLink, setPessoaLink] = useState<{ c: string; s: string } | null>(null);
  const [lista, setLista] = useState<ChamadoLista[] | null>(null);
  // Achado nº 22: falha ao ler não vira "nenhum chamado" (a pessoa abriria outro igual).
  const [listaFalhou, setListaFalhou] = useState(false);
  const [contratos, setContratos] = useState<{ id: string; titulo: string }[]>([]);
  // Estados vazios: a leitura dos contratos falhou — avisa (e deixa tentar de novo) em vez de sumir com "Manutenção".
  const [contratosFalhou, setContratosFalhou] = useState(false);
  const carregarContratos = useCallback(() => {
    if (!user) return;
    meusContratosAtivos()
      .then((c) => {
        setContratosFalhou(false);
        setContratos(c);
      })
      .catch(() => setContratosFalhou(true));
  }, [user]);

  useEffect(() => {
    carregarContratos();
  }, [carregarContratos]);

  const recarregar = useCallback(() => {
    if (user)
      meusChamados({ exigir: true })
        .then((l) => {
          setListaFalhou(false);
          setLista(l);
        })
        .catch(() => setListaFalhou(true));
  }, [user]);

  useEffect(() => {
    const p = lerParams();
    const tipo = p.get("contexto");
    const id = p.get("id");
    // Lê a URL só no cliente (contexto do "Problema com isto?", chamado, nota).
    if (tipo && id && CONTEXTO_ROTULO[tipo]) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setContexto({ tipo, id });
      setAba("novo");
    }
    const servico = (p.get("servico") ?? "").toUpperCase();
    if (/^SV-[0-9A-F]{8}$/.test(servico)) {
      setCodigoServico(servico);
      setAba("novo");
    }
    const doLink = categoriaDaUrl(p.get("categoria"));
    if (doLink) {
      setCategoriaDoLink(doLink);
      setAba("novo");
    }
    const chamado = p.get("chamado");
    if (chamado) {
      setNumeroAberto(chamado.toUpperCase());
      setAba("chamado");
    }
    if (p.get("avaliado") === "1") setAviso("Obrigado pela sua nota! Ela ajuda a melhorar o atendimento.");
    if (p.get("avaliacao") === "invalida") setAviso("Esse link de avaliação não é válido.");
    if (p.get("novo") === "1") setAba("novo");
    // E449: o "Falar com uma pessoa" do chat flutuante chega aqui (rota única): o formulário da Central abre com a conversa.
    if (p.get("doChat") === "1") {
      setConversa(conversaGuardadaDoChat());
      setAba("novo");
      requestAnimationFrame(() => document.getElementById("abrir-chamado")?.scrollIntoView({ block: "start" }));
    }
    const pc = p.get("pessoa");
    const ps = p.get("s");
    if (pc && ps) setPessoaLink({ c: pc, s: ps });
  }, []);

  useEffect(() => {
    recarregar();
  }, [recarregar]);

  useEffect(() => {
    const aoPedirPessoa = (e: Event) => {
      const msgs = (e as CustomEvent<{ conversa?: MsgChat[] }>).detail?.conversa;
      setConversa(Array.isArray(msgs) ? msgs : []);
      setNumeroAberto(null);
      setAba("novo");
      requestAnimationFrame(() => document.getElementById("abrir-chamado")?.scrollIntoView({ block: "start", behavior: "smooth" }));
    };
    window.addEventListener(EVENTO_FALAR_COM_PESSOA, aoPedirPessoa);
    return () => window.removeEventListener(EVENTO_FALAR_COM_PESSOA, aoPedirPessoa);
  }, []);

  function abrir(numero: string) {
    setNumeroAberto(numero);
    setAba("chamado");
    if (typeof window !== "undefined") window.history.replaceState(null, "", `${window.location.pathname}?chamado=${numero}`);
  }
  function voltar() {
    setAba("inicio");
    setNumeroAberto(null);
    if (typeof window !== "undefined") window.history.replaceState(null, "", window.location.pathname);
    recarregar();
  }

  return (
    <div className="w-full min-w-0">
      {aviso && <p data-testid="central-aviso" className="mb-4 rounded-xl border border-sage-200 bg-sage-100 px-4 py-3 text-sm text-ink">{aviso}</p>}
      {pessoaLink && (
        <ConfirmarPessoa
          link={pessoaLink}
          onFeito={(msg) => {
            setPessoaLink(null);
            setAviso(msg);
            if (typeof window !== "undefined") window.history.replaceState(null, "", window.location.pathname);
          }}
        />
      )}

      {aba === "chamado" && numeroAberto ? (
        <DetalheChamado numero={numeroAberto} onVoltar={voltar} />
      ) : aba === "novo" ? (
        <NovoChamado
          canal={canal}
          contexto={contexto}
          conversa={conversa}
          codigoServico={codigoServico}
          categoriaDoLink={categoriaDoLink}
          logado={!!user}
          emailConta={user?.email ?? null}
          contratos={contratos}
          contratosFalhou={contratosFalhou}
          onTentarContratos={carregarContratos}
          onCancelar={() => {
            setContexto(null);
            setCategoriaDoLink(null);
            setConversa(null);
            setAba("inicio");
          }}
          onAberto={(n) => {
            setContexto(null);
            setCategoriaDoLink(null);
            if (conversa) {
              setConversa(null);
              try {
                sessionStorage.removeItem(CHAVE_CONVERSA_CHAT); // a conversa já foi anexada ao chamado
              } catch {
                /* ignore */
              }
            }
            recarregar();
            if (user) abrir(n);
            else {
              setAba("inicio");
              setAviso(`Chamado ${n} aberto. Enviamos a confirmação para o seu e-mail — a resposta chega por lá.`);
            }
          }}
        />
      ) : (
        <>
          {/* E84: a promessa de atendimento aparece uma vez só, no topo da página — não aqui de novo. */}
          <section className="rounded-xl border border-sage-200 bg-white p-4 sm:p-6" data-testid="atendimento-abrir">
            <h2 className="font-title text-lg font-semibold text-ink">Prefere escrever para a equipe?</h2>
            <p className="mt-1 text-sm text-muted">Abra um chamado: você recebe um número e acompanha tudo por aqui.</p>
            {/* Link de verdade: funciona mesmo se clicado antes do JavaScript carregar. */}
            <ButtonLink
              href="?novo=1"
              className="mt-4"
              onClick={(e) => {
                e.preventDefault();
                setAba("novo");
              }}
            >
              <LifeBuoy className="h-4 w-4" /> Abrir chamado
            </ButtonLink>
          </section>
          {user && (
            <section className="mt-6 rounded-xl border border-sage-200 bg-white p-4 sm:p-6">
              <h2 className="font-title text-lg font-semibold text-ink">Meus chamados</h2>
              {listaFalhou ? (
                <p role="alert" className="mt-2 text-sm text-red-600" data-testid="meus-chamados-erro">
                  Não foi possível carregar os seus chamados agora.{" "}
                  <button type="button" onClick={recarregar} className="font-medium underline">
                    Tentar de novo
                  </button>
                </p>
              ) : lista === null ? (
                <p className="mt-2 text-sm text-muted">Carregando…</p>
              ) : lista.length === 0 ? (
                <p className="mt-2 text-sm text-muted">Você ainda não abriu nenhum chamado.</p>
              ) : (
                <ul className="mt-3 divide-y divide-line">
                  {lista.map((c) => (
                    <li key={c.id}>
                      <button type="button" onClick={() => abrir(c.numero_publico)} className="flex w-full items-center justify-between gap-3 py-3 text-left">
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-ink">{c.assunto}</span>
                          <span className="block text-xs text-muted">
                            {c.numero_publico} · {dataBR(c.criado_em)}
                          </span>
                        </span>
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-3 py-1 text-xs font-medium",
                            c.status === "aguardando_usuario" ? "bg-amber-100 text-amber-800" : c.status === "resolvido" || c.status === "encerrado" ? "bg-surface-2 text-muted" : "bg-sage-100 text-forest"
                          )}
                        >
                          {/* Prompt 50: aberto · respondido · resolvido (e "aguardando você" quando a vez é da pessoa). */}
                          <span data-testid="chamado-estado" data-estado={estadoDoChamado({ status: c.status, primeiraRespostaEm: c.primeira_resposta_em ?? null })}>
                            {rotuloDoChamado({ status: c.status, primeiraRespostaEm: c.primeira_resposta_em ?? null })}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}

/**
 * E84 — as perguntas frequentes do hub (/ajuda): todas, ou só as do tema escolhido no cartão (lib/ajuda/temas.ts). A
 * resposta muda conforme quem lê (visitante, com ou sem contrato), como antes.
 */
export function PerguntasDaCentral({ ids, titulo }: { ids?: readonly string[]; titulo: string }) {
  const user = useAuthStore((s) => s.user);
  const [contratos, setContratos] = useState<{ id: string; titulo: string }[]>([]);
  useEffect(() => {
    if (user) meusContratosAtivos().then(setContratos).catch(() => setContratos([]));
  }, [user]);
  const perfil: PerfilAjuda = !user ? "visitante" : contratos.length > 0 ? "com_contrato" : "sem_contrato";
  return <Perguntas perfil={perfil} ids={ids} titulo={titulo} />;
}

function Perguntas({ perfil, ids, titulo }: { perfil: PerfilAjuda; ids?: readonly string[]; titulo: string }) {
  const [q, setQ] = useState("");
  const [aberta, setAberta] = useState<string | null>(null);
  const resultado = useMemo(() => {
    const achadas = buscarFaq(q);
    if (!ids) return achadas;
    return achadas.filter((p) => ids.includes(p.id)).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  }, [q, ids]);
  return (
    <section className="rounded-xl border border-sage-200 bg-white p-4 sm:p-6" data-testid="ajuda-perguntas">
      {/* E1489: a página tem busca própria — a faixa do topo fica sem a sua. */}
      <BuscaPropria />
      <h2 className="font-title text-lg font-semibold text-ink">{titulo}</h2>
      <label className="relative mt-3 block">
        <span className="sr-only">Buscar nas perguntas frequentes</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          aria-label="Buscar nas perguntas frequentes"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Ex.: caução, senha"
          className="w-full rounded-xl border border-line bg-white py-3 pl-12 pr-3 text-sm text-ink focus:border-forest focus:outline-none"
        />
      </label>
      {resultado.length === 0 ? (
        <p className="mt-3 text-sm text-muted">
          Nenhuma pergunta encontrada.{" "}
          <Link href={HREF_FALE_COM_A_VIVA} className="font-semibold text-forest underline">
            Fale com a Viva
          </Link>
          .
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {resultado.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                aria-expanded={aberta === p.id}
                onClick={() => setAberta((a) => (a === p.id ? null : p.id))}
                className="flex w-full items-center justify-between gap-3 py-3 text-left font-medium text-ink"
              >
                {p.pergunta}
                <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted motion-safe:transition-transform", aberta === p.id && "rotate-180")} />
              </button>
              {aberta === p.id && (
                <div className="pb-3">
                  <p className="text-sm leading-relaxed text-muted"><TextoComRemissoes texto={respostaPara(p, perfil)} nomeados /></p>
                  {p.links?.map((l, i) => (
                    <Link key={l.href} href={l.href} className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-forest underline underline-offset-2" data-testid={testIdDoLinkFaq(p.id, i)}>
                      {l.rotulo} <ChevronRight className="h-4 w-4" aria-hidden />
                    </Link>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-muted">{ids ? ids.length : FAQ.length} perguntas · respostas a partir das regras oficiais da plataforma.</p>
    </section>
  );
}

function NovoChamado({
  canal,
  contexto,
  conversa = null,
  codigoServico,
  categoriaDoLink = null,
  logado,
  emailConta,
  contratos,
  contratosFalhou = false,
  onTentarContratos,
  onCancelar,
  onAberto,
}: {
  canal: "site" | "app";
  contexto: { tipo: string; id: string } | null;
  conversa?: MsgChat[] | null;
  codigoServico: string | null;
  categoriaDoLink?: string | null;
  logado: boolean;
  emailConta?: string | null;
  contratos: { id: string; titulo: string }[];
  contratosFalhou?: boolean;
  onTentarContratos?: () => void;
  onCancelar: () => void;
  onAberto: (numero: string) => void;
}) {
  const [cat, setCat] = useState(contexto?.tipo === "contrato" ? "contrato" : contexto?.tipo === "anuncio" ? "anuncio" : contexto?.tipo === "parceiro" ? "nota_parceiro" : contexto?.tipo === "perfil" ? "foto_perfil" : (categoriaDoLink ?? "duvida"));
  const [mensagem, setMensagem] = useState(codigoServico ? `Sobre o pedido de serviço ${codigoServico}: ` : categoriaDoLink === CATEGORIA_CARTEIRA ? MENSAGEM_CARTEIRA : "");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [contratoId, setContratoId] = useState<string>(contexto?.tipo === "contrato" ? contexto.id : "");
  const [urgencia, setUrgencia] = useState<"urgente" | "media" | "baixa">("media");
  const [catManut, setCatManut] = useState("outros");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const categorias = CATEGORIAS.filter((c) => !c.interna && (!c.exigeContrato || contratos.length > 0) && (!c.soContexto || c.soContexto === contexto?.tipo) && (!c.soPorLink || c.key === categoriaDoLink));
  const manutencao = cat === "manutencao";
  const comConversa = !!conversa && conversa.length > 0;
  const camera = cat === "camera";
  const emailMascarado = emailMascaradoDaConta(emailConta);
  const captcha = useCaptcha();

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (!logado && !podeEnviar(captcha.ligado, captcha.token)) return setErro(MSG_CAPTCHA_PENDENTE);
    setEnviando(true);
    const r = await abrirChamado({
      categoria: cat,
      mensagem: mensagemDoChamado(conversa, mensagem),
      canal,
      assunto: conversa ? ASSUNTO_CHAMADO_DO_CHAT : undefined,
      pedePessoa: conversa ? true : undefined,
      contextoTipo: (contexto?.tipo as "pedido" | "contrato" | "anuncio" | "parceiro" | "perfil" | undefined) ?? null,
      contextoId: contexto?.id ?? null,
      contratoId: manutencao || camera ? contratoId || null : null,
      urgencia: manutencao ? urgencia : undefined,
      categoriaManutencao: manutencao ? catManut : undefined,
      visitanteNome: logado ? undefined : nome,
      visitanteEmail: logado ? undefined : email,
      visitanteTelefone: logado ? undefined : telefone,
      captchaToken: logado ? undefined : (captcha.token ?? undefined),
    }).catch(() => ({ ok: false as const, error: "Falha de conexão. Tente de novo." }));
    if (!logado) captcha.reset(); // o token vale uma vez só
    setEnviando(false);
    if (!r.ok) {
      setErro(r.error);
      return;
    }
    onAberto(r.numero);
  }

  const campo = "w-full rounded-xl border border-line bg-white px-3 py-3 text-sm text-ink focus:border-forest focus:outline-none";
  return (
    <form onSubmit={enviar} id="abrir-chamado" className="scroll-mt-24 rounded-xl border border-sage-200 bg-white p-4 sm:p-6">
      <button type="button" onClick={onCancelar} className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-forest">
        <ArrowLeft className="h-4 w-4" /> Voltar
      </button>
      <h2 className="font-title text-lg font-semibold text-ink">Abrir chamado</h2>
      {contexto && <p className="mt-1 text-sm text-muted">Sobre {CONTEXTO_ROTULO[contexto.tipo]} — a equipe já recebe o link.</p>}
      {comConversa && (
        <p className="mt-1 text-sm text-muted" data-testid="chamado-conversa-anexada">
          {/* E876: as 24 h são do canal de ATENDIMENTO (chamado), pela fonte do atendimento. */}
          A sua conversa com a Viva vai anexada. {frasePrazo("p3")}
        </p>
      )}

      <AvisoEmergencia texto={mensagem} />

      {contratosFalhou && (
        <p role="alert" data-testid="contratos-indisponiveis" className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {AVISO_CONTRATOS_INDISPONIVEIS}
          {onTentarContratos && (
            <button type="button" onClick={onTentarContratos} className="font-semibold underline">
              Tentar de novo
            </button>
          )}
        </p>
      )}

      <div className="mt-4 grid gap-4">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">Assunto</span>
          <select value={cat} onChange={(e) => setCat(e.target.value)} className={campo}>
            {categorias.map((c) => (
              <option key={c.key} value={c.key}>
                {c.rotulo}
              </option>
            ))}
          </select>
        </label>

        {camera && contratos.length > 0 && (
          <label className="block text-sm" data-testid="camera-contrato">
            <span className="mb-1 block font-medium text-ink">Em qual imóvel você está? (o anúncio sai da busca até a equipe analisar)</span>
            <select value={contratoId} onChange={(e) => setContratoId(e.target.value)} className={campo}>
              <option value="">Não informar agora</option>
              {contratos.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.titulo}
                </option>
              ))}
            </select>
          </label>
        )}

        {manutencao && (
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block text-sm sm:col-span-3">
              <span className="mb-1 block font-medium text-ink">Imóvel (contrato)</span>
              <select required value={contratoId} onChange={(e) => setContratoId(e.target.value)} className={campo}>
                <option value="">Escolha</option>
                {contratos.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.titulo}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink">Tipo</span>
              <select value={catManut} onChange={(e) => setCatManut(e.target.value)} className={campo}>
                <option value="hidraulica">Água / encanamento</option>
                <option value="eletrica">Elétrica</option>
                <option value="eletrodomesticos">Eletrodoméstico</option>
                <option value="estrutura">Estrutura (portas, janelas, teto)</option>
                <option value="internet">Internet</option>
                <option value="outros">Outro</option>
              </select>
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="mb-1 block font-medium text-ink">Urgência</span>
              <select value={urgencia} onChange={(e) => setUrgencia(e.target.value as typeof urgencia)} className={campo}>
                <option value="urgente">Urgente — sem água, sem luz, vazamento (4 h)</option>
                <option value="media">Média — atrapalha o dia a dia (24 h)</option>
                <option value="baixa">Baixa — pode esperar (72 h)</option>
              </select>
            </label>
          </div>
        )}

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">{comConversa ? "Quer acrescentar algo? (opcional)" : "O que aconteceu?"}</span>
          <textarea
            required={!comConversa}
            minLength={comConversa ? undefined : 5}
            maxLength={comConversa ? 600 : 4000}
            rows={5}
            value={mensagem}
            onChange={(e) => setMensagem(e.target.value)}
            placeholder="Conte com suas palavras. Não informe senha nem dados de cartão."
            className={campo}
          />
        </label>

        {!logado && (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink">Seu nome</span>
              <input required minLength={2} name="nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={60} autoComplete="name" className={campo} />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink">Seu e-mail (para a resposta)</span>
              <input type="email" required name="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={campo} />
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="mb-1 block font-medium text-ink">Telefone com DDD (opcional)</span>
              <input type="tel" inputMode="tel" name="telefone" autoComplete="tel" maxLength={20} value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="(34) 99999-1234" className={campo} />
            </label>
            {captcha.widget && <div className="sm:col-span-2">{captcha.widget}</div>}
            <p data-testid="chamado-aviso-dados" className="text-xs text-muted sm:col-span-2">
              Usamos esses dados só para responder este chamado. Tem conta? <Link href={`/auth?redirect=${HREF_FALE_COM_A_VIVA}`} className="font-medium text-forest underline">Entre</Link> para acompanhar o chamado aqui.
            </p>
          </div>
        )}
        {logado && emailMascarado && (
          <p data-testid="chamado-email-conta" className="text-sm text-muted">
            Vamos responder no e-mail da sua conta: <strong className="text-ink">{emailMascarado}</strong>.{" "}
            <Link href="/dashboard/conta" className="font-medium text-forest underline">Alterar em Conta</Link>
          </p>
        )}
      </div>

      {erro && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {erro}
        </p>
      )}
      <Button type="submit" className="mt-4" disabled={enviando}>
        <Send className="h-4 w-4" /> {enviando ? "Enviando…" : "Enviar chamado"}
      </Button>
      <p className="mt-3 text-xs text-muted">
        Telefone, e-mail e redes sociais escritos aqui aparecem como &quot;contato protegido&quot;. Em emergência, ligue 193 ou 190.
      </p>
    </form>
  );
}

/** 193 ou 190 antes de tudo, enquanto a pessoa ainda está digitando. */
function AvisoEmergencia({ texto }: { texto: string }) {
  const emergencia = detectarEmergencia(texto);
  if (!emergencia) return null;
  return (
    <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
      <AlertTriangle className="mt-1 h-4 w-4 shrink-0" /> {avisoEmergencia(emergencia)}
    </p>
  );
}

/** Link "Falar com uma pessoa" do e-mail: confirma antes (robôs de e-mail não clicam botões). */
function ConfirmarPessoa({ link, onFeito }: { link: { c: string; s: string }; onFeito: (msg: string) => void }) {
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  return (
    <section className="mb-4 rounded-xl border border-sage-200 bg-white p-4 sm:p-6">
      <h2 className="font-title text-lg font-semibold text-ink">Falar com uma pessoa da equipe?</h2>
      <p className="mt-1 text-sm text-muted">Passamos seu chamado para a equipe agora. A resposta chega por e-mail.</p>
      {erro && <p className="mt-2 text-sm text-red-700">{erro}</p>}
      <Button
        className="mt-4"
        disabled={enviando}
        onClick={async () => {
          setEnviando(true);
          const r = await pedirPessoaPorLink(link.c, link.s).catch(() => ({ ok: false as const, error: "Falha de conexão." }));
          setEnviando(false);
          if (r.ok) onFeito("Pronto! Seu chamado está com uma pessoa da equipe.");
          else setErro(r.error);
        }}
      >
        <UserRound className="h-4 w-4" /> {enviando ? "Passando…" : "Sim, falar com uma pessoa"}
      </Button>
    </section>
  );
}

function DetalheChamado({ numero, onVoltar }: { numero: string; onVoltar: () => void }) {
  const [dados, setDados] = useState<Awaited<ReturnType<typeof meuChamado>> | undefined>(undefined);
  // Chamado de OUTRA conta aberto por um admin (link do e-mail do cliente): só aviso, sem agir como a cliente.
  const [outraConta, setOutraConta] = useState<Awaited<ReturnType<typeof chamadoDeOutraConta>>>(null);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [voltas, setVoltas] = useState(0);
  // Resíduo da varredura: a leitura que falha não vira "Chamado não encontrado" (fica o que já estava na tela).
  const [falhaLeitura, setFalhaLeitura] = useState(false);

  const carregar = useCallback(() => {
    meuChamado(numero)
      .then((d) => {
        setFalhaLeitura(false);
        setDados(d);
        if (d === null) chamadoDeOutraConta(numero).then(setOutraConta).catch(() => {});
      })
      .catch(() => setFalhaLeitura(true));
  }, [numero]);
  useEffect(() => {
    carregar();
  }, [carregar]);

  // A Viva responde em segundos (no servidor, depois da mensagem): confere a
  // cada 2,5 s por até 1 minuto enquanto a última mensagem ainda é da pessoa.
  const comViva = dados?.chamado.responsavel_tipo === "ia";
  // E1012: confere também com a equipe (acolhimento automático do chamado sensível); o aviso fica só com a Viva.
  const { conferir, vivaEscrevendo } = dados
    ? esperaResposta({ mensagens: dados.mensagens, status: dados.chamado.status, voltas, responsavelTipo: dados.chamado.responsavel_tipo })
    : { conferir: false, vivaEscrevendo: false };
  useEffect(() => {
    if (!conferir) return;
    const t = setTimeout(() => {
      setVoltas((v) => v + 1);
      carregar();
    }, 2500);
    return () => clearTimeout(t);
  }, [conferir, voltas, carregar]);

  async function responder(e: React.FormEvent) {
    e.preventDefault();
    if (!dados) return;
    setEnviando(true);
    setErro(null);
    const r = await responderMeuChamado(dados.chamado.id, texto).catch(() => ({ ok: false as const, error: "Falha de conexão." }));
    setEnviando(false);
    if (!r.ok) setErro(r.error);
    else {
      setTexto("");
      setVoltas(0);
      carregar();
    }
  }

  async function acao(fn: (id: string) => Promise<{ ok: boolean; error?: string }>) {
    if (!dados) return;
    setEnviando(true);
    setErro(null);
    const r = await fn(dados.chamado.id).catch(() => ({ ok: false, error: "Falha de conexão." }));
    setEnviando(false);
    if (!r.ok) setErro(r.error ?? "Não foi possível agora.");
    else carregar();
  }

  const aberto = !!dados && dados.chamado.status !== "encerrado";
  const idUltimaViva = dados?.mensagens.filter((m) => m.autor === "ia").at(-1)?.id;

  return (
    <section className="rounded-xl border border-sage-200 bg-white p-4 sm:p-6">
      <button type="button" onClick={onVoltar} className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-forest">
        <ArrowLeft className="h-4 w-4" /> Meus chamados
      </button>
      {dados === undefined ? (
        falhaLeitura ? (
          <p className="text-sm text-red-700" role="alert" data-testid="chamado-sem-leitura">
            Não foi possível carregar o chamado agora. Recarregue a página em instantes.
          </p>
        ) : (
          <p className="text-sm text-muted">Carregando…</p>
        )
      ) : dados === null && outraConta ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" data-testid="chamado-outra-conta">
          <p className="font-semibold">Este chamado é de outra conta.</p>
          <p className="mt-1">
            Você está logado como <strong>{outraConta.logadoComo}</strong>. A equipe responde pelo Admin → Atendimento, nunca pela
            Central de Ajuda do cliente.
          </p>
          <ButtonLink href={outraConta.adminUrl} size="sm" className="mt-3">
            Abrir no Admin
          </ButtonLink>
        </div>
      ) : dados === null ? (
        <p className="text-sm text-muted">Chamado não encontrado. Entre com a conta que abriu o chamado.</p>
      ) : (
        <>
          <h2 className="font-title text-lg font-semibold text-ink">{dados.chamado.assunto}</h2>
          <p className="mt-1 text-sm text-muted">
            {/* E1267: o mesmo rótulo da lista (uma só derivação). */}
            {dados.chamado.numero_publico} · {rotuloDoChamado({ status: dados.chamado.status, primeiraRespostaEm: dados.chamado.primeira_resposta_em ?? null })}
            <span data-testid="chamado-aberto-em"> · {abertoEmBR(dados.chamado.criado_em)}</span>
            {comViva ? " · com a Viva (assistente virtual)" : ""}
          </p>
          <ol className="mt-4 space-y-3">
            {dados.mensagens.map((m: MensagemChamado) => (
              <li
                key={m.id}
                className={cn(
                  "rounded-xl px-4 py-3 text-sm",
                  m.autor === "usuario" ? "ml-6 bg-sage-100 text-ink" : m.autor === "sistema" ? "bg-surface-2 text-muted" : "mr-6 border border-line bg-white text-ink"
                )}
              >
                <span className="mb-1 flex items-center gap-2 text-xs font-semibold text-muted">
                  <MessageSquare className="h-3.5 w-3.5" /> {AUTOR[m.autor]} · {new Date(m.criado_em).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}
                </span>
                <span className="whitespace-pre-wrap">{m.corpo}</span>
                {m.autor === "ia" && aberto && (
                  <span className="mt-3 flex flex-wrap gap-2">
                    {comViva ? (
                      <button
                        type="button"
                        disabled={enviando}
                        onClick={() => acao(pedirPessoa)}
                        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-forest px-4 text-xs font-semibold text-forest hover:bg-sage-100 disabled:opacity-50"
                      >
                        <UserRound className="h-3.5 w-3.5" /> Falar com uma pessoa
                      </button>
                    ) : (
                      <span className="text-xs text-muted">Uma pessoa da equipe está cuidando do seu chamado.</span>
                    )}
                    {comViva && m.id === idUltimaViva && podeMarcarResolvido(dados.chamado.status, dados.chamado.responsavel_tipo) && (
                      <button
                        type="button"
                        disabled={enviando}
                        onClick={() => acao(marcarResolvido)}
                        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-xs font-semibold text-ink hover:bg-surface-2 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Sim, resolveu
                      </button>
                    )}
                  </span>
                )}
              </li>
            ))}
            {vivaEscrevendo && (
              <li className="mr-6 rounded-xl border border-dashed border-line px-4 py-3 text-sm text-muted" aria-live="polite">
                A Viva está escrevendo…
              </li>
            )}
          </ol>
          {aberto ? (
            <form onSubmit={responder} className="mt-4">
              <label className="block text-sm">
                <span className="sr-only">Sua resposta</span>
                <textarea
                  required
                  rows={3}
                  maxLength={4000}
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  placeholder={dados.chamado.status === "resolvido" ? "Algo ficou pendente? Responda para reabrir." : "Escreva sua mensagem"}
                  className="w-full rounded-xl border border-line bg-white px-3 py-3 text-sm text-ink focus:border-forest focus:outline-none"
                />
              </label>
              <AvisoEmergencia texto={texto} />
              {erro && <p className="mt-2 text-sm text-red-700">{erro}</p>}
              <Button type="submit" className="mt-3" disabled={enviando}>
                <Send className="h-4 w-4" /> {enviando ? "Enviando…" : "Enviar"}
              </Button>
            </form>
          ) : (
            <p className="mt-4 text-sm text-muted">Chamado encerrado. Se precisar, abra um novo.</p>
          )}
        </>
      )}
    </section>
  );
}
