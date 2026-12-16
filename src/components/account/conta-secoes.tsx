"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Lock, Check, BadgeCheck, LogOut } from "lucide-react";
import { useAuthStore } from "@/lib/store";
import { useDisplayUser } from "@/lib/demo/demo-mode";
import { Panel } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PasswordInput } from "@/components/ui/password-input";
import { createClient } from "@/lib/supabase/client";
import { nomeCompletoLimpo } from "@/lib/display-name";
import { friendlyAuthError, MIN_PASSWORD } from "@/lib/auth-errors";
import { elevarParaAal2 } from "@/lib/seguranca/elevar-aal2";
import { getMeusDados, salvarMeusDados, getMeuDocumento, salvarMeuDocumento, salvarMinhaNotaLocacao, type MeuDocumento } from "@/lib/data/perfil-actions";
import { AJUDA_NOTA_LOCACAO, PENDENCIA_NOTA_LOCACAO, PERGUNTA_NOTA_LOCACAO } from "@/lib/fiscal/nota-locacao";
import { textoPendenciaDadosFiscais } from "@/lib/fiscal/dados-fiscais";
import { useCaptcha } from "@/components/seguranca/captcha";
import { MSG_CAPTCHA_PENDENTE, comCaptcha, podeEnviar } from "@/lib/seguranca/captcha";
import { PERFIL_ATUALIZADO } from "@/components/account/foto-perfil";
import { getNascimento, salvarNascimento } from "@/lib/data/nascimento-actions";
import { AVISO_NASCIMENTO_FALHOU, mascararNascimento, validarNascimento } from "@/lib/conta/nascimento";
import { PILULA_EMAIL } from "@/lib/perfil/espelho";
import { ConfirmarNaPagina } from "@/components/ui/confirmar-na-pagina";
import { ConfirmarComCodigo } from "@/components/seguranca/confirmar-com-codigo";
import { enviarCodigoDeDinheiro } from "@/lib/data/confirmacao-dinheiro-actions";
import { validarDocumento } from "@/lib/documento-pessoa";
import { emiteNotaLocacaoParaGravar } from "@/lib/fiscal/nota-locacao";
import { removerPushTokensDosOutros, removerTodosPushTokens } from "@/lib/data/push-actions";
import { ESCOPO_SAIR_DE_TODOS, TEXTO_FECHAR_OUTRAS, TEXTO_SAIR_DE_TODOS } from "@/lib/sessao/escopo-saida";
import { fecharOutrasSessoes } from "@/lib/sessao/fechar-outras";


/*
 * Seções da página Conta — compartilhadas pela página completa (site) e pelas
 * subtelas do app (/dashboard/conta/[secao]).
 */

export function DadosPessoais() {
  const user = useDisplayUser();
  const setUser = useAuthStore((s) => s.setUser);
  const [nome, setNome] = useState(nomeCompletoLimpo(user?.fullName));
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState(user?.email ?? "");
  const [emailConfirmado, setEmailConfirmado] = useState(false);
  const [nascimento, setNascimento] = useState("");
  // Estados vazios: a data não carregou → o campo fica travado e salvar não mexe nela (vazio apagaria a gravada).
  const [nascFalhou, setNascFalhou] = useState(false);
  // E796: a data gravada ainda não chegou → o campo espera (senão a leitura atrasada apagava o que a pessoa digitou) e
  // salvar não mexe na data (vazio apagaria a gravada), como o telefone desde o E372.
  const [nascCarregado, setNascCarregado] = useState(false);
  const [documento, setDocumento] = useState<MeuDocumento | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [dadosFalharam, setDadosFalharam] = useState(false);
  // E372: enquanto os dados gravados não chegam, o telefone não é editável nem o formulário salva (vazio apagaria o telefone real).
  const [dadosCarregados, setDadosCarregados] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  // Carrega os dados GRAVADOS (antes o formulário só mostrava valores locais).
  useEffect(() => {
    let vivo = true;
    getMeusDados()
      .then((d) => {
        if (!vivo) return;
        setDadosCarregados(true);
        if (!d) return;
        setNome(nomeCompletoLimpo(d.fullName));
        setTelefone(d.phone);
        setEmail(d.email);
        setEmailConfirmado(d.emailConfirmado);
      })
      // Achado 66: falhou a leitura → avisa e trava o salvar (nome/telefone vazios apagariam o que está gravado).
      .catch(() => {
        if (!vivo) return;
        setDadosFalharam(true);
        setErro("Não foi possível carregar seus dados agora. Recarregue a página antes de salvar.");
      });
    getNascimento()
      .then((n) => {
        if (!vivo) return;
        setNascimento(n);
        setNascCarregado(true);
      })
      .catch(() => vivo && setNascFalhou(true));
    getMeuDocumento()
      .then((d) => vivo && setDocumento(d))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (dadosFalharam) return setErro("Não foi possível carregar seus dados agora. Recarregue a página antes de salvar.");
    if (!dadosCarregados) return; // E372: não salva por cima do telefone gravado antes de ele chegar.
    if (!nascCarregado && !nascFalhou) return; // E796: idem para a data de nascimento.
    setErro(null);
    setOk(false);
    const nasc = nascFalhou ? ({ ok: true } as const) : validarNascimento(nascimento);
    if (!nasc.ok) {
      setErro(nasc.erro);
      return;
    }
    setSalvando(true);
    const [r, rn] = await Promise.all([
      salvarMeusDados({
        fullName: nome,
        phone: telefone,
      }).catch(() => ({ ok: false as const, error: "Sem conexão. Tente de novo.", dados: undefined })),
      nascFalhou
        ? Promise.resolve({ ok: true, error: undefined })
        : salvarNascimento(nascimento).catch(() => ({ ok: false, error: "Sem conexão. Tente de novo." })),
    ]);
    setSalvando(false);
    if (!r.ok || !r.dados) {
      setErro(r.error ?? "Não foi possível salvar.");
      return;
    }
    if (!rn.ok) {
      setErro(rn.error ?? "Não foi possível salvar a data de nascimento.");
      return;
    }
    setNome(r.dados.fullName);
    setTelefone(r.dados.phone ?? "");
    // O nome novo aparece já no menu e no topo.
    const atual = useAuthStore.getState().user;
    if (atual) setUser({ ...atual, name: r.dados.fullName, fullName: r.dados.fullName });
    // CONTA-A, item 5: o topo, o espelho e o progresso do perfil releem na hora.
    window.dispatchEvent(new Event(PERFIL_ATUALIZADO));
    setOk(true);
  }

  const pj = documento?.tipo === "pj";
  const docMascarado = pj ? documento?.cnpj : documento?.cpf;

  // A4 — mockup perfil-04 ("Meus dados"): um cartão, campos um embaixo do outro, e-mail com a pílula e "Salvar".
  // E64 (QA 24/10): sem o endereço do LinkedIn (o selo é a conexão "Conectar LinkedIn") e sem o motivo da estadia
  // (perguntado no próprio pedido) — nenhum dos dois está no desenho; os valores já gravados ficam como estão.
  return (
    <section className="rounded-xl bg-white p-4 sm:p-6" aria-label="Meus dados" data-testid="meus-dados">
      <form onSubmit={salvar} className="grid gap-4">
        <CampoDados
          label="Nome completo"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Seu nome completo"
          autoComplete="name"
          required
        />
        <div>
          <CampoDados label={pj ? "CNPJ" : "CPF"} value={docMascarado ?? ""} readOnly placeholder="Ainda não informado" data-testid="dados-documento" />
          {/* E372: o documento é pedido UMA vez, no bloco "Documento" abaixo. Aqui o campo só MOSTRA o já informado; sem ele, um aviso
              com o caminho (antes o link dizia "Informar CPF", e a tela parecia pedir o CPF duas vezes). */}
          {documento && !docMascarado && (
            <p className="mt-1 text-sm text-muted" data-testid="dados-documento-aviso">
              Informe no{" "}
              <a href="#documento" className="inline-flex min-h-11 items-center font-semibold text-forest underline underline-offset-2">
                bloco Documento, abaixo
              </a>
              .
            </p>
          )}
        </div>
        <CampoDados
          label="Data de nascimento"
          value={nascimento}
          onChange={(e) => setNascimento(mascararNascimento(e.target.value))}
          placeholder={nascFalhou ? AVISO_NASCIMENTO_FALHOU : nascCarregado ? "dd/mm/aaaa" : "Carregando…"}
          disabled={nascFalhou || !nascCarregado}
          inputMode="numeric"
          autoComplete="bday"
          data-testid="dados-nascimento"
        />
        <CampoDados
          label="Telefone"
          value={telefone}
          onChange={(e) => setTelefone(e.target.value)}
          placeholder={dadosCarregados || dadosFalharam ? "(34) 99999-0000 ou +1 …" : "Carregando…"}
          disabled={!dadosCarregados}
          inputMode="tel"
          autoComplete="tel"
          data-testid="dados-telefone"
        />
        <label className="block">
          <span className="mb-1 block text-sm text-muted">E-mail:</span>
          <span className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface-2 px-4 py-2">
            <input
              value={email}
              type="email"
              readOnly
              title="Para trocar o e-mail, fale com a gente."
              className="min-w-0 flex-1 bg-transparent py-1 text-base text-ink outline-none"
            />
            {emailConfirmado && (
              <span className="inline-flex items-center gap-1 rounded-full bg-forest px-3 py-1 text-xs font-semibold text-white" data-testid="dados-email-confirmado">
                <BadgeCheck className="h-4 w-4" aria-hidden /> {PILULA_EMAIL}
              </span>
            )}
          </span>
        </label>
        <p className="text-xs text-muted">O telefone não aparece para outros usuários: é usado só para avisos da plataforma.</p>
        {erro && (
          <p role="alert" className="text-sm text-red-600">
            {erro}
          </p>
        )}
        {ok && (
          <p className="flex items-center gap-2 text-sm text-forest" role="status">
            <Check className="h-4 w-4" /> Dados salvos.
          </p>
        )}
        <Button type="submit" size="lg" variant="outline" className="w-full" disabled={salvando || !dadosCarregados || (!nascCarregado && !nascFalhou)} data-testid="dados-salvar">
          {salvando ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" /> : null}
          Salvar
        </Button>
      </form>
    </section>
  );
}

const CAMPO_DADOS = "w-full rounded-lg border border-line bg-white px-4 py-3 text-base text-ink outline-none focus:border-forest read-only:bg-surface-2";

function CampoDados({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-muted">{label}:</span>
      <input {...props} className={CAMPO_DADOS} />
    </label>
  );
}

/**
 * E574: a pergunta da nota fiscal da locação (só PJ/MEI), Sim/Não. No documento novo é obrigatória (o servidor recusa
 * sem resposta); com o documento já cadastrado, aparece como pendência quando falta, sem bloquear nada.
 */
function PerguntaNotaLocacao({ valor, onChange, pendente, desabilitado }: { valor: boolean | null; onChange: (v: boolean) => void; pendente?: boolean; desabilitado?: boolean }) {
  return (
    <fieldset className="mt-4 sm:col-span-2" data-testid="nota-locacao">
      <legend className="text-sm font-medium text-ink">{PERGUNTA_NOTA_LOCACAO}</legend>
      {pendente && (
        <p className="mt-1 text-sm text-amber-700" data-testid="nota-locacao-pendencia">
          {PENDENCIA_NOTA_LOCACAO}
        </p>
      )}
      <div className="mt-2 flex gap-6">
        {[
          { v: true, rotulo: "Sim" },
          { v: false, rotulo: "Não" },
        ].map((o) => (
          <label key={o.rotulo} className="flex min-h-11 items-center gap-2 text-ink">
            <input type="radio" name="nota-locacao" checked={valor === o.v} disabled={desabilitado} onChange={() => onChange(o.v)} className="h-5 w-5 accent-forest" data-testid={`nota-locacao-${o.v ? "sim" : "nao"}`} />
            {o.rotulo}
          </label>
        ))}
      </div>
      <p className="mt-1 text-[13px] text-muted">{AJUDA_NOTA_LOCACAO}</p>
    </fieldset>
  );
}

/**
 * Documento (CPF ou CNPJ) — Cadastro confiável. Vai no contrato, na cobrança e
 * na nota. Depois de salvo aparece só MASCARADO; para trocar, fala com o suporte.
 */
export function DocumentoPessoa() {
  const [doc, setDoc] = useState<MeuDocumento | null | undefined>(undefined);
  const [cpf, setCpf] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [razao, setRazao] = useState("");
  const [cpfRep, setCpfRep] = useState("");
  const [notaLoc, setNotaLoc] = useState<boolean | null>(null);
  const [salvandoNota, setSalvandoNota] = useState(false);
  // Segurança F2b: cadastrar o documento e mudar a resposta da nota pedem o código da confirmação extra.
  const [confirmandoDoc, setConfirmandoDoc] = useState(false);
  const [notaPendente, setNotaPendente] = useState<boolean | null>(null);
  const [erroNota, setErroNota] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  const [falhou, setFalhou] = useState(false);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let vivo = true;
    getMeuDocumento()
      .then((d) => {
        if (!vivo) return;
        // null = sessão ainda não resolvida: nunca esconde a seção, oferece tentar de novo.
        setFalhou(d === null);
        setDoc(d);
      })
      .catch(() => {
        if (!vivo) return;
        setFalhou(true);
        setDoc(null);
      });
    return () => {
      vivo = false;
    };
  }, [tentativa]);

  const entradaDoc = doc?.tipo === "pj" ? { cnpj, razaoSocial: razao, cpfRepresentante: cpfRep, emiteNotaLocacao: notaLoc } : { cpf };

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    // O documento inválido é dito antes de gastar um código.
    const tipo = doc?.tipo === "pj" ? "pj" : "pf";
    const v = validarDocumento({ ...entradaDoc, tipo });
    if (!v.ok) return setErro(v.erro);
    const nota = emiteNotaLocacaoParaGravar(tipo, notaLoc);
    if (!nota.ok) return setErro(nota.erro);
    setSalvando(true);
    const r = await enviarCodigoDeDinheiro().catch(() => ({ ok: false, erro: "Sem conexão. Tente de novo." }));
    setSalvando(false);
    if (!r.ok) return setErro(r.erro ?? "Não foi possível enviar o código agora.");
    setConfirmandoDoc(true);
  }

  async function confirmarDoc(codigo: string) {
    setErro(null);
    setSalvando(true);
    const r = await salvarMeuDocumento(entradaDoc, codigo).catch(() => ({
      ok: false as const,
      error: "Sem conexão. Tente de novo.",
      documento: undefined,
    }));
    setSalvando(false);
    if (!r.ok) return setErro(r.error ?? "Não foi possível salvar.");
    setConfirmandoDoc(false);
    if (r.documento) setDoc(r.documento);
    setOk(true);
  }

  async function salvarNota(v: boolean) {
    setErroNota(null);
    setSalvandoNota(true);
    const r = await enviarCodigoDeDinheiro().catch(() => ({ ok: false, erro: "Sem conexão. Tente de novo." }));
    setSalvandoNota(false);
    if (!r.ok) return setErroNota(r.erro ?? "Não foi possível enviar o código agora.");
    setNotaPendente(v);
  }

  async function confirmarNota(codigo: string) {
    if (notaPendente === null) return;
    setErroNota(null);
    setSalvandoNota(true);
    const r = await salvarMinhaNotaLocacao(notaPendente, codigo).catch(() => ({ ok: false as const, error: "Sem conexão. Tente de novo.", documento: undefined }));
    setSalvandoNota(false);
    if (!r.ok) return setErroNota(r.error ?? "Não foi possível salvar.");
    setNotaPendente(null);
    if (r.documento) setDoc(r.documento);
  }

  if (doc === undefined || doc === null) {
    // Nunca some da tela: esqueleto enquanto carrega; mensagem + "Tentar de novo" se falhar.
    return (
      <section id="documento" className="scroll-mt-24" data-testid="documento-secao">
        <Panel title="Documento (CPF)" className="mt-6">
          {doc === undefined ? (
            // Mesma altura do bloco carregado (texto + campo + confirmação): a tela não "pula" quando o CPF chega.
            <div role="status" aria-label="Carregando documento" data-testid="documento-carregando" className="space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="!mt-4 h-5 w-16" />
              <Skeleton className="h-11 w-full sm:w-1/2" />
              <Skeleton className="!mt-3 h-5 w-3/4" />
            </div>
          ) : (
            <div data-testid="documento-erro">
              <p role="alert" className="text-sm text-muted">
                {falhou ? "Não conseguimos carregar seu documento agora." : "Seu documento ainda não carregou."}
              </p>
              <div className="mt-4">
                <Button variant="secondary"
                  type="button"
                  onClick={() => {
                    setDoc(undefined);
                    setTentativa((n) => n + 1);
                  }}
                >
                  Tentar de novo
                </Button>
              </div>
            </div>
          )}
        </Panel>
      </section>
    );
  }
  const pj = doc.tipo === "pj";
  return (
    <section id="documento" className="scroll-mt-24" data-testid="documento-secao">
      <Panel title={pj ? "Documento da empresa (CNPJ)" : "Documento (CPF)"} className="mt-6">
        <p className="text-sm text-muted">
          Vai no contrato, na cobrança e na nota fiscal. Fica guardado com segurança: só você e a equipe da Viva Nomads
          veem, e aqui ele aparece mascarado. É pedido antes de aceitar uma candidatura, assinar um plano ou fechar contrato.
        </p>
        {textoPendenciaDadosFiscais(doc.recibosAEsperaDosDados) && (
          <p className="mt-3 text-sm text-amber-700" data-testid="dados-fiscais-pendencia">
            {textoPendenciaDadosFiscais(doc.recibosAEsperaDosDados)}
          </p>
        )}
        {doc.completo ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2" data-testid="documento-cadastrado">
            {pj ? (
              <>
                <Field label="CNPJ" value={doc.cnpj ?? ""} readOnly />
                <Field label="Razão social" value={doc.razaoSocial ?? ""} readOnly />
                <Field label="CPF do representante" value={doc.cpfRepresentante ?? ""} readOnly />
              </>
            ) : (
              <Field label="CPF" value={doc.cpf ?? ""} readOnly />
            )}
            <p className="flex items-center gap-2 text-sm text-forest sm:col-span-2">
              <Check className="h-4 w-4" /> Documento cadastrado. Para trocar, fale com o suporte.
            </p>
            {pj && (
              <>
                <PerguntaNotaLocacao valor={doc.emiteNotaLocacao} onChange={salvarNota} pendente={doc.faltaNotaLocacao} desabilitado={salvandoNota} />
                {notaPendente !== null && (
                  <ConfirmarComCodigo
                    prefixo="nota-locacao"
                    ocupado={salvandoNota}
                    onConfirmar={(c) => void confirmarNota(c)}
                    onOutroCodigo={() => void salvarNota(notaPendente)}
                    onCancelar={() => setNotaPendente(null)}
                  />
                )}
                {erroNota && (
                  <p role="alert" className="text-sm text-red-600 sm:col-span-2">
                    {erroNota}
                  </p>
                )}
              </>
            )}
          </div>
        ) : (
          <form onSubmit={salvar} className="mt-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {pj ? (
                <>
                  <Field label="CNPJ" value={cnpj} onChange={(e) => setCnpj(e.target.value)} placeholder="00.000.000/0000-00" inputMode="numeric" required />
                  <Field label="Razão social" value={razao} onChange={(e) => setRazao(e.target.value)} placeholder="Como está no cartão do CNPJ" required />
                  <Field label="CPF do representante" value={cpfRep} onChange={(e) => setCpfRep(e.target.value)} placeholder="000.000.000-00" inputMode="numeric" required />
                  <PerguntaNotaLocacao valor={notaLoc} onChange={setNotaLoc} />
                </>
              ) : (
                <Field label="CPF" value={cpf} onChange={(e) => setCpf(e.target.value)} placeholder="000.000.000-00" inputMode="numeric" autoComplete="off" required />
              )}
            </div>
            {erro && (
              <p role="alert" className="mt-3 text-sm text-red-600">
                {erro}
              </p>
            )}
            {confirmandoDoc && (
              <ConfirmarComCodigo
                prefixo="documento"
                ocupado={salvando}
                onConfirmar={(c) => void confirmarDoc(c)}
                onOutroCodigo={() => void enviarCodigoDeDinheiro().catch(() => undefined)}
                onCancelar={() => setConfirmandoDoc(false)}
              />
            )}
            {ok && <p className="mt-3 text-sm text-forest">Documento salvo.</p>}
            <div className="mt-4">
              <Button variant="secondary" type="submit" disabled={salvando}>
                {salvando ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" /> : null}
                Salvar documento
              </Button>
            </div>
          </form>
        )}
      </Panel>
    </section>
  );
}

export function AjudaContato() {
  return (
    <Panel title="Ajuda & contato" className="mt-6">
      <p className="text-sm text-muted">
        Dúvidas, problemas ou segurança: a Central de Ajuda tem respostas rápidas e abre um chamado com uma pessoa da
        equipe quando precisar.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link
          href="/ajuda"
          className="inline-flex items-center gap-2 rounded-xl border border-sage-200 px-4 py-3 text-sm font-medium text-forest hover:border-sage"
        >
          Central de Ajuda
        </Link>
        <Link
          href="/ajuda/fale-com-a-viva?novo=1"
          className="inline-flex items-center gap-2 rounded-xl border border-sage-200 px-4 py-3 text-sm font-medium text-forest hover:border-sage"
        >
          Abrir chamado
        </Link>
      </div>
    </Panel>
  );
}

/** Prompt 31a: "Quero ser parceiro" — abre o mesmo formulário do site, pré-preenchido pela conta (papel extra). */
export function QueroSerParceiro() {
  return (
    <Panel title="Quero ser parceiro" className="mt-6" data-testid="conta-quero-ser-parceiro">
      <p className="text-sm text-muted">
        Faz fotografia, mudança, limpeza, montagem ou manutenção? Peça a parceria com esta mesma conta: você continua
        alugando ou anunciando normalmente.
      </p>
      <a href="/dashboard/parceiro" className="mt-3 inline-flex items-center gap-2 rounded-xl border border-sage-200 px-4 py-3 text-sm font-medium text-forest hover:border-sage">
        Quero ser parceiro
      </a>
    </Panel>
  );
}

export function ChangePassword() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [pedirCodigo, setPedirCodigo] = useState(false); // 2FA ativo e sessão só com senha
  const [codigo, setCodigo] = useState("");
  const captcha = useCaptcha(); // reautenticação também passa pelo CAPTCHA do Supabase

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setOk(false);
    if (next.length < MIN_PASSWORD) {
      setError(`A nova senha deve ter pelo menos ${MIN_PASSWORD} caracteres.`);
      return;
    }
    if (next !== confirm) {
      setError("A nova senha e a confirmação não coincidem.");
      return;
    }
    if (!current) {
      setError("Informe a senha atual.");
      return;
    }
    if (next === current) {
      setError("A nova senha precisa ser diferente da atual.");
      return;
    }
    if (!podeEnviar(captcha.ligado, captcha.token)) {
      setError(MSG_CAPTCHA_PENDENTE);
      return;
    }
    const supabase = createClient();
    setLoading(true);
    try {
      if (supabase) {
        // Confere a senha ATUAL antes de trocar (antes era ignorada: qualquer
        // pessoa com o aparelho desbloqueado trocava a senha).
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user?.email) throw new Error("Sessão expirada. Entre de novo.");
        const { error: atualErro } = await supabase.auth.signInWithPassword({
          email: user.email,
          password: current,
          options: comCaptcha({}, captcha.token),
        });
        if (atualErro) {
          setError("Senha atual incorreta.");
          return;
        }
        // 2FA ativo + sessão aal1: o Supabase recusa a troca (401 insufficient_aal). Pede o código aqui mesmo.
        const elevacao = await elevarParaAal2(supabase, codigo);
        if (!elevacao.ok) {
          setPedirCodigo(elevacao.pedirCodigo);
          setError(elevacao.erro);
          return;
        }
        const { error } = await supabase.auth.updateUser({ password: next });
        if (error) throw error;
      }
      setOk(true);
      setPedirCodigo(false);
      setCodigo("");
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (err) {
      setError(friendlyAuthError(err instanceof Error ? err.message : ""));
    } finally {
      setLoading(false);
      captcha.reset();
    }
  }

  return (
    <Panel id="trocar-senha" title="Alterar senha" className="mt-6">
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <PwdField label="Senha atual" value={current} onChange={setCurrent} autoComplete="current-password" />
        <span className="hidden sm:block" />
        <PwdField label="Nova senha" value={next} onChange={setNext} />
        <PwdField label="Confirmar nova senha" value={confirm} onChange={setConfirm} />
        {pedirCodigo && (
          <label className="block sm:col-span-2">
            <span className="mb-2 block text-sm font-medium text-ink">Código de 6 dígitos do app autenticador</span>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.replace(/[^\d\s]/g, ""))}
              placeholder="000000"
              className="h-11 w-full rounded-xl border border-sage-200 bg-white px-4 text-sm tracking-[0.3em] focus:border-sage focus:outline-none sm:max-w-xs"
            />
          </label>
        )}
        <div className="sm:col-span-2">
          {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
          {ok && (
            <p className="mb-3 flex items-center gap-2 text-sm text-forest">
              <Check className="h-4 w-4" /> Senha atualizada com sucesso.
            </p>
          )}
          {captcha.widget && <div className="mb-3">{captcha.widget}</div>}
          <Button variant="secondary" type="submit" disabled={loading || !podeEnviar(captcha.ligado, captcha.token)}>
            {loading ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" /> : <Lock className="h-4 w-4" />}
            Salvar nova senha
          </Button>
        </div>
      </form>
    </Panel>
  );
}

function PwdField({
  label,
  value,
  onChange,
  autoComplete = "new-password",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-ink">{label}</span>
      <PasswordInput
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        className="rounded-xl border border-sage-200 bg-white px-4 focus-within:border-sage"
        inputClassName="text-base sm:text-sm"
      />
    </label>
  );
}

/**
 * E391 (1) — Conta → Segurança: "Sair de todos os aparelhos", SEPARADO do "Sair" comum (que agora é só deste aparelho).
 * Confirmação na página; apaga os avisos no celular de todos os aparelhos e encerra a sessão em todos (escopo global).
 */
export function SairDeTodosAparelhos() {
  const router = useRouter();
  const signOut = useAuthStore((s) => s.signOut);
  const [erro, setErro] = useState<string | null>(null);

  async function sairDeTodos() {
    setErro(null);
    const supabase = createClient();
    if (supabase) {
      // Ainda logado: apaga os tokens de push de todos os aparelhos ANTES de encerrar as sessões.
      await removerTodosPushTokens().catch(() => {});
      const { error } = await supabase.auth.signOut({ scope: ESCOPO_SAIR_DE_TODOS });
      if (error) {
        setErro(TEXTO_SAIR_DE_TODOS.erro);
        return;
      }
    }
    try {
      localStorage.removeItem("vn-push-token");
    } catch {
      /* segue */
    }
    signOut();
    router.replace("/app/boas-vindas");
  }

  return (
    <Panel title={TEXTO_SAIR_DE_TODOS.titulo} className="mt-6">
      <p className="text-sm text-muted">{TEXTO_SAIR_DE_TODOS.explicacao}</p>
      <ConfirmarNaPagina
        className="mt-4"
        aviso={TEXTO_SAIR_DE_TODOS.aviso}
        confirmar={TEXTO_SAIR_DE_TODOS.confirmar}
        onConfirmar={sairDeTodos}
        testid="sair-de-todos"
      >
        <LogOut className="h-4 w-4" /> {TEXTO_SAIR_DE_TODOS.titulo}
      </ConfirmarNaPagina>
      {erro && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {erro}
        </p>
      )}
    </Panel>
  );
}

/**
 * Segurança F1 — "Fechar as outras sessões": os outros aparelhos saem (signOut com scope "others") e deixam de receber
 * as notificações (os tokens deles saem antes, ainda com sessão); ESTE aparelho continua com a sessão aberta.
 */
export function FecharOutrasSessoes() {
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState(false);

  async function fecharOutras() {
    setErro(null);
    setFeito(false);
    const supabase = createClient();
    if (!supabase) return;
    // Cura da Pista 3 (#4714): o passo a passo e o resultado vêm de fecharOutrasSessoes (testada com dependências falsas).
    const r = await fecharOutrasSessoes({
      tokenDeste: () => localStorage.getItem("vn-push-token"),
      removerDosOutros: removerPushTokensDosOutros,
      signOut: (o) => supabase.auth.signOut(o),
    });
    if (r === "erro") {
      setErro(TEXTO_FECHAR_OUTRAS.erro);
      return;
    }
    setFeito(true);
  }

  return (
    <Panel title={TEXTO_FECHAR_OUTRAS.titulo} className="mt-6">
      <p className="text-sm text-muted">{TEXTO_FECHAR_OUTRAS.explicacao}</p>
      <ConfirmarNaPagina
        className="mt-4"
        aviso={TEXTO_FECHAR_OUTRAS.aviso}
        confirmar={TEXTO_FECHAR_OUTRAS.confirmar}
        onConfirmar={fecharOutras}
        testid="fechar-outras"
      >
        <LogOut className="h-4 w-4" /> {TEXTO_FECHAR_OUTRAS.titulo}
      </ConfirmarNaPagina>
      {feito && (
        <p role="status" className="mt-3 text-sm text-ink" data-testid="fechar-outras-feito">
          {TEXTO_FECHAR_OUTRAS.feito}
        </p>
      )}
      {erro && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {erro}
        </p>
      )}
    </Panel>
  );
}

function Field({
  label,
  ...props
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-ink">{label}</span>
      <input
        {...props}
        className="w-full rounded-xl border border-sage-200 bg-white px-4 py-3 text-sm outline-none focus:border-sage read-only:bg-surface-2 read-only:text-muted"
      />
    </label>
  );
}
