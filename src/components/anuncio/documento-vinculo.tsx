"use client";

import { useRef, useState } from "react";
import { CheckCircle2, Clock, FileText, Loader2, ShieldCheck, Upload, XCircle } from "lucide-react";
import { DOCUMENTOS_ACEITOS_TEXTO, REGRAS_ENVIO_DOCUMENTO, type EstadoConferencia } from "@/lib/documento/conferencia";
import { validarArquivoDoc } from "@/lib/upload-limits";
import { MSG_SEM_CONEXAO, textoDoErro } from "@/lib/erro-de-rede";
import {
  enderecoParaDocumento,
  faltaEnderecoDocumento,
  TESTID_CAMPO_ENDERECO,
  textoFaltaEndereco,
  type CampoEnderecoDoc,
  type EnderecoDoc,
} from "@/lib/documento/endereco-documento";
import { MSG_MATRICULA } from "@/lib/documento/conferencia-matricula";
import { DICA_MATRICULA_ATUALIZADA, TEXTO_MATRICULA_OPCIONAL } from "@/lib/documento/matricula-titularidade";
import { MatriculaResultado, type InfoMatricula } from "./matricula-resultado";
import { resultadoNaTela, TEXTO_NOVO_EM_ANALISE, TEXTO_NOVO_RECUSADO, type NovoEnvio } from "@/lib/documento/vigente";

export type EstadoDocumentoTela = EstadoConferencia | "nenhum";

/** document_status do servidor → estado da tela. */
export function estadoDoStatus(s: "none" | "pending" | "approved" | "rejected"): EstadoDocumentoTela {
  return s === "approved" ? "aprovado" : s === "rejected" ? "corrija" : s === "pending" ? "revisao" : "nenhum";
}

/**
 * Documento de vínculo com o imóvel, na etapa 1 do cadastro (prompt 11). Envia pelo MESMO /api/upload/documento
 * (bucket privado, tipo real conferido no servidor) e pede a conferência automática na hora:
 *   ✓ Documentação conferida · ✕ Corrija (motivo + reenviar aqui mesmo) · ⏱ Em revisão (equipe, até 48 h).
 * O documento nunca aparece no anúncio; o CPF nunca volta para a tela.
 * Prompt 19: sendo MATRÍCULA, o resultado cruza com a CAF (conferido / provável / em revisão com o motivo) e o que
 * foi lido preenche o anúncio (`onMatricula`).
 * L1-1 (D-V3): o botão nunca trava em silêncio. O endereço vem do passo e, campo a campo, do já gravado no imóvel
 * (`enderecoSalvo`); faltando algo, o toque diz "Falta: número", leva ao 1º campo que falta e o marca (`onFalta`).
 */
export function DocumentoVinculo({
  imovelId,
  endereco,
  operacao,
  estado,
  motivos,
  novo = null,
  onResultado,
  onMatricula,
  enderecoSalvo,
  onFalta,
  enderecoOpcional = false,
}: {
  imovelId: string | null;
  endereco: { cep: string; rua: string; numero: string; bairro: string; cidade: string };
  /** L1-1: endereço já gravado do imóvel (rascunho retomado): completa o que o passo trouxe vazio. */
  enderecoSalvo?: EnderecoDoc | null;
  /** L1-1: campos que faltam no toque (a tela marca cada um com o erro). */
  onFalta?: (campos: CampoEnderecoDoc[]) => void;
  operacao: string;
  estado: EstadoDocumentoTela;
  motivos: string[];
  /** E587: envio novo À PARTE do aprovado vigente (em análise ou recusado). O aprovado segue valendo. */
  novo?: NovoEnvio | null;
  onResultado: (estado: EstadoDocumentoTela, motivos: string[], novo?: NovoEnvio | null) => void;
  onMatricula?: (m: InfoMatricula) => void;
  /**
   * E149-A: "Comece pela matrícula" (Passo 1). O endereço ainda não existe — é a matrícula que vai preenchê-lo —,
   * então o envio não espera CEP, rua e número. A mesma leitura e a mesma conferência do Passo 10.
   */
  enderecoOpcional?: boolean;
}) {
  const [enviando, setEnviando] = useState<"enviando" | "conferindo" | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [nome, setNome] = useState<string | null>(null);
  const [ultimoPath, setUltimoPath] = useState<string | null>(null);
  const [matricula, setMatricula] = useState<InfoMatricula | null>(null);
  const [falta, setFalta] = useState<CampoEnderecoDoc[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const resolvido = enderecoParaDocumento(endereco, enderecoSalvo);
  const faltamAgora = enderecoOpcional ? [] : faltaEnderecoDocumento(resolvido);
  // O aviso do toque some sozinho quando a pessoa completa o campo.
  const faltaVisivel = falta.filter((c) => faltamAgora.includes(c));

  /** Toque no botão: com o endereço completo abre o arquivo; faltando, diz o quê e leva ao 1º campo. */
  function tocarEnviar() {
    if (enviando) return;
    if (faltamAgora.length) {
      setFalta(faltamAgora);
      onFalta?.(faltamAgora);
      const campo = document.querySelector<HTMLInputElement>(`[data-testid="${TESTID_CAMPO_ENDERECO[faltamAgora[0]]}"]`);
      if (campo) {
        // Centro da tela: no celular o campo e o erro ficam acima do teclado que abre com o foco.
        campo.scrollIntoView({ block: "center", behavior: "smooth" });
        campo.focus({ preventScroll: true });
      }
      return;
    }
    setFalta([]);
    inputRef.current?.click();
  }

  async function conferir(path: string) {
    setEnviando("conferindo");
    const res = await fetch("/api/documentos/conferir", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path, imovelId, endereco: { ...endereco, ...resolvido }, operacao }),
    });
    const r = (await res.json().catch(() => ({}))) as { estado?: EstadoConferencia; motivos?: string[]; matricula?: InfoMatricula; vigenteAprovado?: boolean; error?: string };
    if (!res.ok || !r.estado) throw new Error(r.error ?? "Não foi possível conferir o documento agora.");
    setMatricula(r.matricula ?? null);
    // E587: com aprovado vigente, o veredito do envio novo nunca toma o lugar dele (fica à parte até o novo ser aprovado).
    const naTela = resultadoNaTela(r.vigenteAprovado === true, r.estado, r.motivos ?? []);
    onResultado(naTela.estado, naTela.motivos, naTela.novo);
    if (r.matricula) onMatricula?.(r.matricula);
  }

  /** Botão da CAF (prompt 19): confirma a identidade e confere a MESMA matrícula de novo. Devolve o erro, se houver. */
  async function confirmarIdentidade(): Promise<string | null> {
    // Sem conexão, o fetch rejeita: a tela do resultado recebe o texto em português, não a promessa rejeitada.
    const res = await fetch("/api/caf/verify", { method: "POST" }).catch(() => null);
    if (!res) return MSG_SEM_CONEXAO;
    const r = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) return r.error ?? "Não foi possível confirmar sua identidade agora.";
    if (!ultimoPath) return null;
    try {
      await conferir(ultimoPath);
      return null;
    } catch (e) {
      return textoDoErro(e, "Não foi possível conferir o documento agora.");
    } finally {
      setEnviando(null);
    }
  }

  async function enviar(file: File | undefined) {
    if (!file) return;
    setErro(null);
    // Mesma regra do toque: sem o endereço, não envia (e diz o que falta).
    if (faltamAgora.length) {
      setFalta(faltamAgora);
      onFalta?.(faltamAgora);
      return;
    }
    const invalido = validarArquivoDoc({ type: file.type, size: file.size });
    if (invalido) return setErro(invalido);
    setNome(file.name);
    setEnviando("enviando");
    try {
      const form = new FormData();
      form.append("file", file);
      const up = await fetch("/api/upload/documento", { method: "POST", body: form });
      const upJson = (await up.json().catch(() => ({}))) as { path?: string | null; demo?: boolean; error?: string };
      if (!up.ok) throw new Error(upJson.error ?? "Não foi possível enviar o documento agora.");
      if (!upJson.path) {
        // Demonstração (sem backend): nada a conferir.
        onResultado("revisao", ["Modo de demonstração: o documento não foi gravado."]);
        return;
      }
      setUltimoPath(upJson.path);
      await conferir(upJson.path);
    } catch (e) {
      setErro(textoDoErro(e, "Não foi possível enviar o documento agora."));
    } finally {
      setEnviando(null);
    }
  }

  return (
    <div className="rounded-xl border border-sage-200 p-4" data-testid="documento-vinculo">
      <p className="text-sm font-semibold text-ink">Documento do imóvel</p>
      <p className="mt-1 text-xs text-muted">
        Conferimos o documento na hora (o documento, não a propriedade). Ele fica em armazenamento privado e nunca
        aparece no anúncio.
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-ink" data-testid="documentos-aceitos">
        {DOCUMENTOS_ACEITOS_TEXTO.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <p className="mt-1 text-xs text-muted">No nome do proprietário e com o endereço do imóvel.</p>
      {/* E633: a matrícula atualizada é prova de titularidade OPCIONAL por enquanto (nunca bloqueia a publicação). */}
      <div className="mt-2 rounded-lg border border-sage-200 px-3 py-2 text-xs text-ink" data-testid="matricula-atualizada-dica">
        <p className="font-semibold">Matrícula atualizada (opcional)</p>
        <p className="mt-1 text-muted">{DICA_MATRICULA_ATUALIZADA}</p>
        <p className="mt-1 text-muted">{TEXTO_MATRICULA_OPCIONAL}</p>
      </div>
      {/* E558: as regras ANTES do envio (antes o dono as descobria por tentativa: duplicidade, tamanho, conferência). */}
      <div className="mt-2 rounded-lg bg-surface-2 px-3 py-2 text-xs text-ink" data-testid="documento-regras">
        <p className="font-semibold">Antes de enviar</p>
        <ul className="mt-1 list-disc space-y-1 pl-4">
          {REGRAS_ENVIO_DOCUMENTO.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </div>
      <p className="mt-1 text-xs text-ink" data-testid="matricula-aviso-upload">
        {MSG_MATRICULA.aviso_upload}
      </p>

      {estado === "aprovado" && (
        <p className="mt-3 flex items-center gap-2 rounded-lg bg-green-50 px-3 py-2 text-sm font-medium text-green-900" data-testid="documento-estado" data-estado="aprovado">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> Documentação conferida
        </p>
      )}
      {estado === "aprovado" && novo && (
        <div className="mt-2 rounded-lg bg-surface-2 px-3 py-2 text-sm text-ink" data-testid="documento-novo" data-estado={novo.estado}>
          <p className="font-semibold">{novo.estado === "revisao" ? TEXTO_NOVO_EM_ANALISE : TEXTO_NOVO_RECUSADO}</p>
          {novo.motivos.length > 0 && (
            <ul className="mt-1 list-disc space-y-1 pl-6 text-xs" data-testid="documento-novo-motivos">
              {novo.motivos.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {estado === "corrija" && (
        <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" data-testid="documento-estado" data-estado="corrija">
          <p className="flex items-center gap-2 font-semibold">
            <XCircle className="h-4 w-4 shrink-0" /> Corrija o documento
          </p>
          {motivos.length > 0 && (
            <ul className="mt-1 list-disc space-y-1 pl-6" data-testid="documento-motivos">
              {motivos.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          )}
          <p className="mt-1 text-xs">Envie outro documento aqui mesmo.</p>
        </div>
      )}
      {estado === "revisao" && !matricula && (
        <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900" data-testid="documento-estado" data-estado="revisao">
          <p className="flex items-center gap-2 font-semibold">
            <Clock className="h-4 w-4 shrink-0" /> Em revisão
          </p>
          {motivos.length > 0 && (
            <ul className="mt-1 list-disc space-y-1 pl-6 text-xs" data-testid="documento-motivos">
              {motivos.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          )}
          <p className="mt-1 text-xs">
            Nossa equipe confere em até 48 horas e avisa por e-mail. Você pode seguir o cadastro; a publicação libera depois
            da conferência.
          </p>
        </div>
      )}

      {matricula && (
        <MatriculaResultado
          key={matricula.id}
          info={matricula}
          onConfirmarIdentidade={confirmarIdentidade}
          onTentarDeNovo={
            ultimoPath
              ? () => {
                  setErro(null);
                  void conferir(ultimoPath)
                    .catch((e) => setErro(textoDoErro(e, "Não foi possível conferir o documento agora.")))
                    .finally(() => setEnviando(null));
                }
              : undefined
          }
        />
      )}

      <button
        type="button"
        onClick={tocarEnviar}
        disabled={!!enviando}
        aria-busy={!!enviando}
        aria-describedby={faltaVisivel.length ? "documento-falta" : undefined}
        className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-sage-200 px-4 py-3 text-sm font-medium text-forest hover:border-sage disabled:opacity-60"
        data-testid="documento-enviar"
      >
        {enviando ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" /> : estado === "nenhum" ? <Upload className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
        {enviando === "enviando"
          ? "Enviando…"
          : enviando === "conferindo"
            ? "Conferindo o documento…"
            : estado === "nenhum"
              ? "Enviar documento"
              : "Enviar outro documento"}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,image/jpeg,image/png"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          void enviar(e.target.files?.[0]);
          e.target.value = "";
        }}
        aria-label="Arquivo do documento do imóvel"
        data-testid="documento-arquivo"
      />
      {faltaVisivel.length > 0 ? (
        <p id="documento-falta" role="alert" className="mt-1 text-sm font-medium text-red-700" data-testid="documento-falta">
          {textoFaltaEndereco(faltaVisivel)}
        </p>
      ) : (
        faltamAgora.length > 0 && <p className="mt-1 text-xs text-muted">Para enviar, o endereço precisa ter CEP, rua e número.</p>
      )}
      {nome && !enviando && <p className="mt-1 truncate text-xs text-muted">Último envio: {nome}</p>}
      {erro && <p className="mt-1 text-sm text-red-600">{erro}</p>}
      <p className="mt-2 flex items-start gap-2 text-xs text-muted">
        <ShieldCheck className="mt-1 h-3.5 w-3.5 shrink-0 text-sage" />
        <span>Seu CPF aparece sempre mascarado. Só a equipe de verificação vê o arquivo, e só quando precisa conferir.</span>
      </p>
    </div>
  );
}
