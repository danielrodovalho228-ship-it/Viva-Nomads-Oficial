"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "@/components/ui/link";
import Image from "next/image";
import { fotoDaCategoria } from "@/config/fotos-categorias-parceiro";
import { Loader2 } from "lucide-react";
import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";
import { Button, ButtonLink } from "@/components/ui/button";
import { CATEGORIAS_CATALOGO, PRAZO_RESPOSTA_PARCERIA, TEXTO_PRAZO_PARCERIA, CIDADES_MAX, EXIGENCIA_DA_CATEGORIA, DESCRICAO_MAX, MSG_SO_CNPJ, categoriasComDaUrl, rotuloCategoria, validarDocumentoParceiro, validarSolicitacao, type CampoSolicitacao } from "@/lib/parceiros/regras";
import { enviarSolicitacao, type MinhaParceria } from "@/lib/parceiros/solicitacao-actions";
import { TEXTO_DIVISAO_NA_ORIGEM } from "@/config/taxa-servico-parceiros";
import { CONVITE_SEJA_PARCEIRO, HREF_PASSOS_CREDENCIAMENTO } from "@/lib/parceiros/convite-avaliacao";
import { ERRO_SESSAO_NAO_CONFIRMADA, pessoaLogada, rotuloEnvioParceria } from "@/lib/parceiros/sessao-rotulo";
import { useAuthStore } from "@/lib/store";
import { PERGUNTA_NOTA, TEXTO_NOTA_DO_SERVICO } from "@/lib/parceiros/fiscal";
import { AtivarNoPainel } from "@/app/(dashboard)/dashboard/parceiro/ativar-no-painel";
import { NO_CELULAR } from "@/lib/fotos/sizes-no-celular";

/**
 * "Seja parceiro" (Prompt 31a, item 2). Exige conta com e-mail confirmado: quem não entrou preenche, vai criar a
 * conta (ou entrar) e volta com o formulário preenchido (rascunho só neste navegador). O e-mail é o da conta e o
 * telefone é opcional e nunca aparece em público.
 */
const RASCUNHO = "vn-parceria-rascunho";
const VOLTA = "/parceiros?seja=1#quero-ser-parceiro";

const STATUS_TEXTO: Record<string, string> = {
  aguardando_email: "A equipe começou um pedido em seu nome. Confira os dados abaixo e confirme o envio.",
  pendente: `Aguardando aprovação da Viva. Resposta em até ${PRAZO_RESPOSTA_PARCERIA}, por e-mail.`,
  aprovada: "Sua parceria foi aprovada. Ative a sua página aqui ou pelo link do e-mail.",
};

interface Campos {
  nome: string;
  tipoPessoa: "pf" | "pj";
  documento: string;
  categorias: string[];
  cidades: string;
  portfolioUrl: string;
  descricao: string;
  telefone: string;
  empresa: string;
  veiculo: string;
  /** FISCAL-PARCEIRO-B: só na trilha PJ; "" = ainda não respondeu (o envio não conclui). */
  emiteNota: "" | "sim" | "nao";
  aceite: boolean;
}

const input = "mt-1 w-full rounded-lg border border-sage-200 bg-white px-3 py-2 text-base text-ink";
// E818: o campo com erro fica em vermelho, com a mensagem junto dele, e recebe o foco (a página rola até ele).
const VERMELHO = " border-red-600 ring-1 ring-red-600";
const ALVO_DO_CAMPO: Record<CampoSolicitacao, string> = {
  nome: "sp-nome",
  documento: "sp-doc",
  categorias: "sp-categorias",
  cidades: "sp-cidades",
  portfolioUrl: "sp-portfolio",
  empresa: "sp-empresa",
  veiculo: "sp-veiculo",
  descricao: "sp-descricao",
  telefone: "sp-telefone",
  emiteNota: "sp-emite-nota",
  aceite: "sp-aceite",
};

export function SejaParceiroForm({ estado, origem = "site", categoriaInicial }: { estado: MinhaParceria; origem?: "site" | "conta"; categoriaInicial?: string }) {
  const sol = estado.solicitacao;
  const [c, setC] = useState<Campos>(() => ({
    nome: sol?.nome ?? estado.nome ?? "",
    tipoPessoa: "pj", // E648: só empresa (CNPJ); CPF não é aceito em nenhuma categoria
    documento: "",
    categorias: sol?.categorias?.length ? sol.categorias : categoriaInicial ? [categoriaInicial] : [],
    cidades: sol?.cidades?.join(", ") ?? "",
    portfolioUrl: sol?.portfolioUrl ?? "",
    descricao: sol?.descricao ?? "",
    telefone: "",
    empresa: "",
    veiculo: "",
    emiteNota: sol?.emiteNota === true ? "sim" : sol?.emiteNota === false ? "nao" : "",
    aceite: false,
  }));
  // E447: os botões "Sou fotógrafo", "Quero atender"… ficam na MESMA página (/parceiros?categoria=…): a navegação não
  // recria o formulário, então a categoria da URL entra marcada também quando muda com a página aberta.
  // (Ajuste durante a renderização quando a prop muda — o padrão do React para "estado que deriva de uma prop".)
  const [categoriaDaUrl, setCategoriaDaUrl] = useState(categoriaInicial);
  if (categoriaDaUrl !== categoriaInicial) {
    setCategoriaDaUrl(categoriaInicial);
    if (!sol?.categorias?.length) setC((x) => ({ ...x, categorias: categoriasComDaUrl(x.categorias, categoriaInicial) }));
  }
  const [armadilha, setArmadilha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  // E818: qual campo causou o erro (o formulário nunca é limpo; só o campo é apontado).
  const [campoErro, setCampoErro] = useState<CampoSolicitacao | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const [enviado, setEnviado] = useState(false);
  const [pendente, iniciar] = useTransition();

  // Volta do login/cadastro: recupera o que a pessoa já tinha digitado (inclusive o CNPJ, E728). Depois da hidratação,
  // para o HTML do servidor e o do navegador começarem iguais.
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const r = sessionStorage.getItem(RASCUNHO);
        if (!r) return;
        const salvo = JSON.parse(r) as Partial<Campos>;
        // E728: o CNPJ volta como os outros campos (é o documento da empresa, só aceito CNPJ; fica só neste navegador e
        // sai do armazenamento assim que a pessoa volta logada).
        setC((x) => ({ ...x, ...salvo, documento: typeof salvo.documento === "string" && salvo.documento ? salvo.documento : x.documento, aceite: false }));
        if (estado.logado) sessionStorage.removeItem(RASCUNHO);
      } catch {
        /* sem armazenamento: segue em branco */
      }
    }, 0);
    return () => clearTimeout(t);
  }, [estado.logado]);

  const set = <K extends keyof Campos>(k: K, v: Campos[K]) => setC((x) => ({ ...x, [k]: v }));

  function falhar(mensagem: string, campo?: CampoSolicitacao) {
    setErro(mensagem);
    setCampoErro(campo ?? null);
    setTentativa((n) => n + 1);
  }
  // E818: rola até o 1º campo com erro e põe o foco nele (a cada tentativa, mesmo que o campo seja o mesmo).
  useEffect(() => {
    if (!campoErro) return;
    const alvo = document.getElementById(ALVO_DO_CAMPO[campoErro]);
    if (!alvo) return;
    const foco = alvo.matches("input, textarea, select") ? alvo : alvo.querySelector<HTMLElement>("input, textarea, select");
    alvo.scrollIntoView({ block: "center" });
    foco?.focus({ preventScroll: true });
  }, [campoErro, tentativa]);
  const marca = (k: CampoSolicitacao) => (campoErro === k ? ({ "aria-invalid": true, "aria-describedby": "sp-erro-campo" } as const) : {});
  const vermelho = (k: CampoSolicitacao) => (campoErro === k ? VERMELHO : "");
  const msgDoCampo = (k: CampoSolicitacao) =>
    campoErro === k && erro ? (
      <p id="sp-erro-campo" className="mt-1 text-sm font-semibold text-red-700" data-testid={`sp-erro-${k}`}>
        {erro}
      </p>
    ) : null;
  // E731: o rótulo segue a sessão que a pessoa vê (servidor OU navegador), não só a do servidor.
  const logadoNoNavegador = !!useAuthStore((st) => st.user);
  const logadaParaORotulo = pessoaLogada(estado.logado, logadoNoNavegador);
  const temCategoria = (v: string) => c.categorias.includes(v);
  const outras = c.categorias.some((x) => x !== "fotografia" && x !== "mudanca");

  if (estado.parceiro) {
    return (
      <div data-testid="seja-parceiro-ja-parceiro">
        <p className="font-semibold text-ink">Esta conta já é parceira da Viva.</p>
        <ButtonLink href="/dashboard/parceiro" className="mt-3">
          Abrir o meu painel de parceiro
        </ButtonLink>
      </div>
    );
  }
  if (enviado || (sol && sol.status !== "aguardando_email" && ["pendente", "aprovada"].includes(sol.status))) {
    return (
      <div className="flex gap-3" role="status" data-testid="seja-parceiro-recebido">
        {/* E1374 fornada 2: o desenho da família (o envelope com o visto), no lugar do visto de linha. */}
        <IlustracaoViva nome="confirmado" className="h-15 w-20 shrink-0" />
        <div>
          <p className="font-semibold text-ink">{enviado ? STATUS_TEXTO.pendente : STATUS_TEXTO[sol!.status]}</p>
          {/* E430 (D-V12): o e-mail da conta é uma "palavra" longa sem espaço — a 390 px alargava o cartão e a página rolava
              para o lado. overflow-wrap: anywhere deixa o e-mail quebrar (e reduz a largura mínima da coluna). */}
          <p className="mt-1 text-sm text-muted [overflow-wrap:anywhere]" data-testid="seja-parceiro-confirmacao">Mandamos a confirmação para {estado.email}. Você acompanha pela sua conta.</p>
          <p className="mt-2 text-sm text-ink" data-testid="seja-parceiro-regra">{TEXTO_DIVISAO_NA_ORIGEM}</p>
          {/* E425 (resíduo): em /parceiros, o aprovado também ativa aqui — mesmo botão e mesmo núcleo do painel. */}
          {!enviado && sol?.status === "aprovada" && <AtivarNoPainel />}
        </div>
      </div>
    );
  }

  function irParaConta() {
    try {
      // E728: o CNPJ (conferido acima: só CNPJ chega aqui) vai junto no rascunho; só o aceite não é guardado.
      const { aceite: _a, ...resto } = c;
      void _a;
      sessionStorage.setItem(RASCUNHO, JSON.stringify(resto));
    } catch {
      /* segue sem rascunho */
    }
    window.location.href = `/auth?cadastro=1&redirect=${encodeURIComponent(VOLTA)}`;
  }

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setCampoErro(null);
    // E651: o documento é conferido AQUI, antes de mandar a pessoa para criar a conta — um CPF não avança em silêncio.
    const erroDoc = validarDocumentoParceiro(c.documento);
    if (erroDoc) return falhar(erroDoc, "documento");
    if (!estado.logado) {
      // E731: logada no navegador, mas o servidor não confirmou: não manda criar conta — pede para entrar de novo.
      if (logadoNoNavegador) return falhar(ERRO_SESSAO_NAO_CONFIRMADA);
      return irParaConta();
    }
    const entrada = {
      ...c,
      cidades: c.cidades.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean),
      emiteNota: c.tipoPessoa === "pj" && c.emiteNota ? c.emiteNota === "sim" : undefined,
    };
    const v = validarSolicitacao(entrada);
    if (!v.ok) return falhar(v.erro, v.campo);
    iniciar(async () => {
      const r = await enviarSolicitacao({ ...entrada, armadilha, origem }).catch(() => ({ ok: false as const, erro: "Sem conexão. Tente de novo." }));
      if (r.ok) setEnviado(true);
      else falhar(r.erro, "campo" in r ? r.campo : undefined);
    });
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-4" data-testid="seja-parceiro-form">
      {sol?.status === "recusada" && sol.motivoRecusa && (
        <p className="rounded-xl border border-line bg-surface-2 p-3 text-sm text-ink" data-testid="seja-parceiro-recusa">
          O pedido anterior não foi aprovado: {sol.motivoRecusa} Você pode enviar um novo pedido.
        </p>
      )}
      {sol?.status === "aguardando_email" && <p className="rounded-xl border border-line bg-surface-2 p-3 text-sm text-ink">{STATUS_TEXTO.aguardando_email}</p>}
      {!logadaParaORotulo && (
        <p className="rounded-xl border border-sage-200 bg-sage-100 p-3 text-sm text-ink" data-testid="seja-parceiro-precisa-conta">
          Para pedir a parceria, você precisa de uma conta com e-mail confirmado. Preencha e toque em continuar: você cria a conta (ou entra) e volta com tudo preenchido.
        </p>
      )}
      {estado.logado && !estado.emailConfirmado && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-ink [overflow-wrap:anywhere]" role="alert" data-testid="seja-parceiro-confirmar-email">
          Confirme o seu e-mail ({estado.email}) pelo link que enviamos e depois volte aqui para enviar o pedido.
        </p>
      )}

      <div>
        <label htmlFor="sp-nome" className="block text-sm font-medium text-ink">Nome (ou nome da empresa)</label>
        <input id="sp-nome" autoComplete="name" value={c.nome} onChange={(e) => set("nome", e.target.value)} className={input + vermelho("nome")} {...marca("nome")} />
        {msgDoCampo("nome")}
      </div>
      {estado.logado && (
        <div>
          <label htmlFor="sp-email" className="block text-sm font-medium text-ink">E-mail (o da sua conta)</label>
          <input id="sp-email" value={estado.email ?? ""} readOnly className={`${input} bg-surface-2`} />
        </div>
      )}

      {/* E648: CNPJ para todos os parceiros, em qualquer categoria (MEI onde a atividade permite); CPF não é aceito.
          E1150 (ORDEM-DUET-642): a nota esconde-se só quando a recusa do documento é a própria regra (o CPF) — aí a recusa
          junto do campo é a única instância. Outro erro do documento tem frase própria, e a nota fica. */}
      {!(campoErro === "documento" && erro === MSG_SO_CNPJ) && (
        <p className="rounded-lg bg-sage-100/60 px-3 py-2 text-sm text-ink" data-testid="sp-so-cnpj">
          {MSG_SO_CNPJ}
        </p>
      )}
      <div>
        <label htmlFor="sp-doc" className="block text-sm font-medium text-ink">CNPJ</label>
        <input id="sp-doc" inputMode="numeric" autoComplete="off" value={c.documento} onChange={(e) => set("documento", e.target.value)} placeholder="00.000.000/0000-00" className={input + vermelho("documento")} {...marca("documento")} />
        {msgDoCampo("documento")}
        <p className="mt-1 text-xs text-muted">Usado só pela equipe para conferir a parceria. Nunca aparece na sua página.</p>
      </div>
      {(
        <fieldset id="sp-emite-nota" data-testid="sp-emite-nota" className={vermelho("emiteNota") ? "rounded-lg p-2" + vermelho("emiteNota") : undefined} {...marca("emiteNota")}>
          <legend className="text-sm font-medium text-ink">{PERGUNTA_NOTA}</legend>
          <div className="mt-1 grid grid-cols-2 gap-2">
            {(["sim", "nao"] as const).map((v) => (
              <label key={v} className={`flex h-11 cursor-pointer items-center justify-center rounded-lg border text-sm font-semibold ${c.emiteNota === v ? "border-forest bg-sage-100 text-forest" : "border-sage-200 bg-white text-ink"}`}>
                <input type="radio" name="sp-emite-nota" value={v} checked={c.emiteNota === v} onChange={() => set("emiteNota", v)} className="sr-only" data-testid={`sp-emite-nota-${v}`} />
                {v === "sim" ? "Sim" : "Não"}
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted">{TEXTO_NOTA_DO_SERVICO}</p>
          {msgDoCampo("emiteNota")}
        </fieldset>
      )}

      <fieldset className={vermelho("categorias") ? "rounded-lg p-2" + vermelho("categorias") : undefined} {...marca("categorias")}>
        <legend className="text-sm font-medium text-ink">Categorias</legend>
        {msgDoCampo("categorias")}
        {/* Conformidade parceiro-cadastro (01/11): as categorias com foto viram cartões com foto, como no mockup (2 no
            celular, 3 no computador — grade par com as 6 fotos); a que não tem foto ("Outro serviço") fica numa linha
            inteira embaixo, sem foto inventada. A caixa de marcar continua no canto do cartão. */}
        <div id="sp-categorias" className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3" data-testid="sp-categorias">
          {CATEGORIAS_CATALOGO.filter((k) => fotoDaCategoria(k.valor)).map((k) => {
            const foto = fotoDaCategoria(k.valor)!;
            return (
              <label
                key={k.valor}
                className="relative flex cursor-pointer flex-col overflow-hidden rounded-lg border-2 border-sage-200 bg-white text-sm text-ink has-checked:border-forest"
                data-testid={`sp-cat-cartao-${k.valor}`}
              >
                <span className="relative block aspect-[4/3] bg-surface-2">
                  <Image src={foto.src} alt="" fill sizes={`(min-width: 640px) 200px, ${NO_CELULAR.categoriaDeParceiro}`} className="object-cover" />
                </span>
                <input
                  type="checkbox"
                  checked={temCategoria(k.valor)}
                  onChange={(e) => set("categorias", e.target.checked ? [...c.categorias, k.valor] : c.categorias.filter((x) => x !== k.valor))}
                  className="absolute right-2 top-2 h-5 w-5 accent-forest"
                  data-testid={`sp-cat-${k.valor}`}
                />
                <span className="px-3 py-2 text-center font-semibold">
                  {k.rotulo}
                  {EXIGENCIA_DA_CATEGORIA[k.valor] && (
                    <span className="block text-xs font-normal text-muted" data-testid={`sp-cat-exigencia-${k.valor}`}>{EXIGENCIA_DA_CATEGORIA[k.valor]}</span>
                  )}
                </span>
              </label>
            );
          })}
        </div>
        {CATEGORIAS_CATALOGO.filter((k) => !fotoDaCategoria(k.valor)).map((k) => (
          <label key={k.valor} className="mt-3 flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border-2 border-sage-200 bg-white px-3 text-sm font-semibold text-ink has-checked:border-forest">
            <input
              type="checkbox"
              checked={temCategoria(k.valor)}
              onChange={(e) => set("categorias", e.target.checked ? [...c.categorias, k.valor] : c.categorias.filter((x) => x !== k.valor))}
              className="h-5 w-5 accent-forest"
              data-testid={`sp-cat-${k.valor}`}
            />
            {k.rotulo}
          </label>
        ))}
        {/* Prompt 62-A, item 1: avaliação de imóveis é credenciamento à parte (nunca categoria do catálogo). */}
        <div className="mt-2 rounded-lg border border-sage-200 bg-white p-3 text-sm" data-testid="sp-convite-avaliacao">
          <p className="font-semibold text-ink">{CONVITE_SEJA_PARCEIRO.titulo}</p>
          <p className="mt-1 text-muted">{CONVITE_SEJA_PARCEIRO.texto}</p>
          {/* E902: os passos do credenciamento estão na página pública de recrutamento (antes: o painel logado do avaliador). */}
          <Link href={HREF_PASSOS_CREDENCIAMENTO} className="area-de-toque-44 mt-1 inline-block font-semibold text-forest underline underline-offset-2">
            {CONVITE_SEJA_PARCEIRO.link}
          </Link>
        </div>
      </fieldset>

      <div>
        <label htmlFor="sp-cidades" className="block text-sm font-medium text-ink">Cidades atendidas</label>
        <input id="sp-cidades" value={c.cidades} onChange={(e) => set("cidades", e.target.value)} placeholder="Uberlândia, Araguari" className={input + vermelho("cidades")} {...marca("cidades")} />
        {msgDoCampo("cidades")}
        <p className="mt-1 text-xs text-muted">Separe por vírgula (até {CIDADES_MAX}).</p>
      </div>

      {temCategoria("fotografia") && (
        <div>
          <label htmlFor="sp-portfolio" className="block text-sm font-medium text-ink">Link do portfólio (obrigatório para fotografia)</label>
          <input id="sp-portfolio" type="url" inputMode="url" value={c.portfolioUrl} onChange={(e) => set("portfolioUrl", e.target.value)} placeholder="https://" className={input + vermelho("portfolioUrl")} {...marca("portfolioUrl")} />
          {msgDoCampo("portfolioUrl")}
        </div>
      )}
      {temCategoria("mudanca") && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="sp-empresa" className="block text-sm font-medium text-ink">Empresa de mudança</label>
            <input id="sp-empresa" value={c.empresa} onChange={(e) => set("empresa", e.target.value)} className={input + vermelho("empresa")} {...marca("empresa")} />
            {msgDoCampo("empresa")}
          </div>
          <div>
            <label htmlFor="sp-veiculo" className="block text-sm font-medium text-ink">Veículo (tipo e capacidade)</label>
            <input id="sp-veiculo" value={c.veiculo} onChange={(e) => set("veiculo", e.target.value)} placeholder="Caminhão baú 3/4" className={input + vermelho("veiculo")} {...marca("veiculo")} />
            {msgDoCampo("veiculo")}
          </div>
        </div>
      )}
      <div>
        <label htmlFor="sp-descricao" className="block text-sm font-medium text-ink">
          Descrição do serviço{outras ? "" : " (opcional)"}
        </label>
        <textarea id="sp-descricao" rows={4} maxLength={DESCRICAO_MAX} value={c.descricao} onChange={(e) => set("descricao", e.target.value)} className={input + vermelho("descricao")} {...marca("descricao")} />
        {msgDoCampo("descricao")}
      </div>
      <div>
        <label htmlFor="sp-telefone" className="block text-sm font-medium text-ink">Telefone (opcional)</label>
        <input id="sp-telefone" type="tel" inputMode="tel" autoComplete="tel" value={c.telefone} onChange={(e) => set("telefone", e.target.value)} placeholder="(34) 99999-0000" className={input + vermelho("telefone")} {...marca("telefone")} />
        {msgDoCampo("telefone")}
        <p className="mt-1 text-xs text-muted">Só para a equipe falar com você sobre o pedido. Nunca aparece em público; com clientes, a conversa é pelas mensagens da Viva.</p>
      </div>

      {/* Armadilha para robôs: invisível para pessoas. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="sp-site-empresa">Não preencha</label>
        <input id="sp-site-empresa" tabIndex={-1} autoComplete="off" value={armadilha} onChange={(e) => setArmadilha(e.target.value)} />
      </div>

      {estado.logado && (
        <div>
          <label className={"flex items-start gap-2 text-sm text-ink" + (vermelho("aceite") ? " rounded-lg p-2" + vermelho("aceite") : "")}>
            <input id="sp-aceite" type="checkbox" checked={c.aceite} onChange={(e) => set("aceite", e.target.checked)} className="mt-1" data-testid="sp-aceite" {...marca("aceite")} />
            <span>Confirmo os dados e autorizo a Viva a usá-los para analisar a parceria.</span>
          </label>
          {msgDoCampo("aceite")}
        </div>
      )}

      <p className="text-sm text-ink" data-testid="seja-parceiro-regra-90-10">
        {TEXTO_DIVISAO_NA_ORIGEM}
      </p>
      {/* E1145: o erro com campo já aparece junto do campo (msgDoCampo); aqui fica só o erro sem campo (sessão, envio). */}
      {erro && !campoErro && (
        <p className="text-sm text-red-700" role="alert" data-testid="seja-parceiro-erro">
          {erro}
        </p>
      )}
      {/* E878: antes de enviar, o prazo do canal parceiro (fonte única, o mesmo de /parceiros) e o passo seguinte. */}
      <p className="text-sm text-ink" data-testid="seja-parceiro-prazo">
        {TEXTO_PRAZO_PARCERIA} Aprovado, o e-mail traz o link para ativar a sua página.
      </p>
      <Button type="submit" className="w-full sm:w-auto" disabled={pendente || (estado.logado && !estado.emailConfirmado)} data-testid="seja-parceiro-enviar">
        {pendente && <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden />}
        {rotuloEnvioParceria(estado.logado, logadoNoNavegador)}
      </Button>
      {c.categorias.length > 0 && <p className="text-xs text-muted">Categorias: {c.categorias.map(rotuloCategoria).join(", ")}.</p>}
    </form>
  );
}
