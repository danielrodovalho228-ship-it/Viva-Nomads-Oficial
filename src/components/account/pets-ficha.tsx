"use client";

import { useEffect, useState } from "react";
import { Camera, PawPrint, Trash2, X } from "lucide-react";
import { Panel } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { BlocoOpcional } from "@/components/ui/bloco-opcional";
import { CampoData } from "@/components/ui/campo-data";
import { textosToggle, toggleInicial } from "@/lib/ui/bloco-opcional";
import { ROTULO_ESPECIE, ROTULO_PORTE, ESPECIES_PET, PORTES_PET, MAX_PETS } from "@/lib/anuncio/pets-regras";
import { MAX_FOTOS_PET, podeAdicionarFotoPet, type TipoFotoPet } from "@/lib/anuncio/ficha-pet-fotos";
import { cortarObservacoes, TEXTO_MAX_FOTOS_PET } from "@/lib/anuncio/ficha-pet-dono";
import { linhaDoPet, TEXTO_PETS_VAZIO } from "@/lib/anuncio/ficha-pet-vacina";
import { enviarImagemPet, removerImagemPet, removerPet, meusPets, salvarPet, salvarValidadeCarteira, type PetSalvo } from "@/lib/data/pets-ficha-actions";

const VAZIO = { nome: "", especie: "cao", porte: "P", idadeAnos: "0", raca: "", castrado: "nao", vacinasEmDia: "sim", observacoes: "", pesoKg: "" };
const CAMPO = "w-full rounded-xl border border-sage-200 bg-white px-4 py-3 text-sm outline-none focus:border-sage";

/**
 * Ficha do pet do morador (até 3): aparece na Conta; a candidatura usa a mesma ficha.
 * C9/E56: atrás do toggle "Você tem pet?" — desligado, nenhum campo; com pets salvos nasce ligado; desligar com pets
 * pede confirmação e só então remove todos.
 */
export function PetsFicha() {
  const [pets, setPets] = useState<PetSalvo[] | null | undefined>(undefined);
  const [f, setF] = useState(VAZIO);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [enviando, setEnviando] = useState<string | null>(null);
  const [verMais, setVerMais] = useState<Set<string>>(new Set());
  const [ligado, setLigado] = useState(false);
  // Achado 51: falhou a leitura → aviso com "Tentar de novo", nunca a ficha vazia (o morador recadastraria os pets).
  const [falhou, setFalhou] = useState(false);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let vivo = true;
    meusPets()
      .then((p) => {
        if (!vivo) return;
        setFalhou(false);
        setPets(p);
        setLigado(toggleInicial((p ?? []).length > 0));
      })
      .catch(() => vivo && setFalhou(true));
    return () => {
      vivo = false;
    };
  }, [tentativa]);

  if (falhou)
    return (
      <p role="alert" className="text-sm text-red-700" data-testid="pets-falha">
        Não foi possível carregar seus pets agora.{" "}
        <button type="button" className="font-semibold text-forest underline underline-offset-2" onClick={() => setTentativa((n) => n + 1)} data-testid="pets-tentar">
          Tentar de novo
        </button>
      </p>
    );
  if (!pets && pets !== undefined) return null; // sem sessão ou demonstração
  if (pets === undefined) return null;

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setSalvando(true);
    const r = await salvarPet({
      ...f,
      idadeAnos: Number(f.idadeAnos),
      castrado: f.castrado === "sim",
      vacinasEmDia: f.vacinasEmDia === "sim",
      // E1464: o peso vai como foi digitado ("4,5"); o servidor valida (validarPesoPet).
      pesoKg: f.pesoKg,
    }).catch(() => ({ ok: false as const, error: "Sem conexão. Tente de novo." }));
    setSalvando(false);
    if (!r.ok) return setErro(r.error);
    setPets(r.pets);
    setF(VAZIO);
  }

  async function tirar(id: string) {
    const r = await removerPet(id).catch(() => ({ ok: false }));
    if (r.ok) setPets((p) => (p ?? []).filter((x) => x.id !== id));
  }

  async function enviar(petId: string, tipo: TipoFotoPet, arquivo: File | undefined) {
    if (!arquivo) return;
    setErro(null);
    setEnviando(petId);
    const form = new FormData();
    form.set("petId", petId);
    form.set("tipo", tipo);
    form.set("file", arquivo);
    const r = await enviarImagemPet(form).catch(() => ({ ok: false as const, error: "Sem conexão. Tente de novo." }));
    setEnviando(null);
    if (!r.ok) return setErro(r.error);
    setPets(r.pets);
  }

  async function tirarImagem(petId: string, caminho: string) {
    setErro(null);
    const r = await removerImagemPet(petId, caminho).catch(() => ({ ok: false as const, error: "Sem conexão. Tente de novo." }));
    if (!r.ok) return setErro(r.error);
    setPets(r.pets);
  }

  // E1464: a validade da carteira grava na hora (o servidor confere a data e o dono); o estado volta já recalculado.
  async function gravarValidade(petId: string, valor: string) {
    setErro(null);
    const r = await salvarValidadeCarteira(petId, valor).catch(() => ({ ok: false as const, error: "Sem conexão. Tente de novo." }));
    if (!r.ok) return setErro(r.error);
    setPets(r.pets);
  }

  async function tirarTodos(): Promise<boolean> {
    const atuais = pets ?? [];
    const r = await Promise.all(atuais.map((p) => removerPet(p.id).catch(() => ({ ok: false }))));
    const ok = r.every((x) => x.ok);
    if (ok) {
      setPets([]);
      setF(VAZIO);
    }
    return ok;
  }

  const lista = pets ?? [];
  const t = textosToggle("pets");
  return (
    <section id="pets" className="scroll-mt-24">
      <Panel className="mt-6">
        <BlocoOpcional titulo="Meus pets" pergunta={t.pergunta} ligado={ligado} onLigado={setLigado} temDados={lista.length > 0} textoConfirmar={t.confirmar} onLimpar={tirarTodos} testId="pets-toggle-bloco">
        <p className="text-sm text-muted">
          Cadastre até {MAX_PETS} pets. Quem anuncia vê a ficha na sua candidatura e confere se o imóvel aceita.
        </p>
        {lista.length === 0 && <p className="mt-2 text-sm text-muted" data-testid="pets-vazio">{TEXTO_PETS_VAZIO}</p>}
        {lista.length > 0 && (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2" data-testid="pets-lista">
            {lista.map((p) => (
              <li key={p.id} className="flex items-start justify-between gap-3 rounded-xl border border-sage-200 p-3 text-sm">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-medium text-ink">
                    <PawPrint className="h-4 w-4 text-forest" /> {p.nome}
                  </p>
                  <p className="text-muted" data-testid={`pet-linha-${p.nome}`}>
                    {linhaDoPet(p)} · {p.idadeAnos} {p.idadeAnos === 1 ? "ano" : "anos"}
                  </p>
                  <p className="text-muted">{p.castrado ? "Castrado" : "Não castrado"}</p>
                  {/* E1464: o estado da vacina vem do servidor (carteira, validade e o dia de Brasília). */}
                  <p data-testid={`pet-vacinacao-${p.nome}`} data-estado={p.vacinacao.chave}>
                    <span className={p.vacinacao.ok ? "font-medium text-forest" : "font-medium text-ink"}>{p.vacinacao.rotulo}</span>
                    <span className="text-muted"> · {p.vacinacao.detalhe}</span>
                  </p>
                  {p.vacinacao.aviso && (
                    <p className="text-xs font-medium text-amber-800" data-testid={`pet-vacinacao-aviso-${p.nome}`}>{p.vacinacao.aviso}</p>
                  )}
                  {p.raca && (
                    <p className="text-muted" data-testid={`pet-raca-${p.nome}`}>
                      Raça: <span className="text-ink">{p.raca}</span>
                    </p>
                  )}
                  {p.observacoes && (() => {
                    const o = cortarObservacoes(p.observacoes);
                    const inteiro = verMais.has(p.id);
                    return (
                      <p className="break-words text-muted" data-testid={`pet-observacoes-${p.nome}`}>
                        Observações: <span className="text-ink">{inteiro || !o.cortado ? p.observacoes : o.curto}</span>
                        {o.cortado && (
                          <button
                            type="button"
                            className="ml-1 font-medium text-forest underline"
                            onClick={() => setVerMais((v) => { const n = new Set(v); if (n.has(p.id)) n.delete(p.id); else n.add(p.id); return n; })}
                            data-testid={`pet-ver-mais-${p.nome}`}
                          >
                            {inteiro ? "ver menos" : "ver mais"}
                          </button>
                        )}
                      </p>
                    );
                  })()}
                  <div className="mt-2 flex flex-wrap items-center gap-2" data-testid={`pet-imagens-${p.nome}`}>
                    {p.fotos.map((f, i) => (
                      <span key={f.caminho} className="relative">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={f.url} alt={`Foto ${i + 1} de ${p.nome}`} className="h-14 w-14 rounded-lg object-cover" />
                        <button type="button" onClick={() => tirarImagem(p.id, f.caminho)} aria-label={`Remover foto ${i + 1} de ${p.nome}`} className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-white ring-1 ring-sage-200">
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                    {!podeAdicionarFotoPet("foto", p.fotos.length) && (
                      <span className="text-xs text-muted" data-testid={`pet-max-fotos-${p.nome}`}>{TEXTO_MAX_FOTOS_PET}</span>
                    )}
                    {podeAdicionarFotoPet("foto", p.fotos.length) && (
                      <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-sage-200 px-3 text-xs font-medium text-ink hover:bg-sage-100">
                        <Camera className="h-4 w-4" /> {enviando === p.id ? "Enviando…" : `Foto (${p.fotos.length}/${MAX_FOTOS_PET})`}
                        <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label={`Enviar foto de ${p.nome}`} disabled={enviando === p.id} onChange={(e) => { void enviar(p.id, "foto", e.target.files?.[0]); e.target.value = ""; }} />
                      </label>
                    )}
                  </div>
                  <div className="mt-2 text-xs text-muted">
                    {p.carteira ? (
                      <span className="inline-flex items-center gap-2">
                        <a href={p.carteira.url} target="_blank" rel="noopener noreferrer" className="font-medium text-forest underline">Carteira de vacina enviada</a>
                        <button type="button" onClick={() => tirarImagem(p.id, p.carteira!.caminho)} aria-label={`Remover carteira de vacina de ${p.nome}`} className="rounded-lg p-1 hover:bg-sage-100"><X className="h-3 w-3" /></button>
                      </span>
                    ) : (
                      <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-sage-200 px-3 font-medium text-ink hover:bg-sage-100">
                        {enviando === p.id ? "Enviando…" : "Enviar foto da carteira de vacina"}
                        <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label={`Enviar carteira de vacina de ${p.nome}`} disabled={enviando === p.id} onChange={(e) => { void enviar(p.id, "carteira", e.target.files?.[0]); e.target.value = ""; }} />
                      </label>
                    )}
                    {p.carteira && (
                      <label className="mt-2 flex flex-wrap items-center gap-2">
                        <span className="font-medium text-ink">Válida até</span>
                        <ValidadeCarteira pet={p} aoGravar={(v) => gravarValidade(p.id, v)} />
                      </label>
                    )}
                  </div>
                </div>
                <button type="button" onClick={() => tirar(p.id)} aria-label={`Remover ${p.nome}`} className="rounded-lg p-2 text-muted hover:bg-sage-100">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {erro && lista.length >= MAX_PETS && <p role="alert" className="mt-3 text-sm text-red-700">{erro}</p>}
        {lista.length < MAX_PETS && (
          <form onSubmit={salvar} className="mt-4 grid gap-3 sm:grid-cols-2" data-testid="pets-form">
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink">Nome</span>
              <input className={CAMPO} value={f.nome} maxLength={40} required onChange={(e) => setF({ ...f, nome: e.target.value })} />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink">Espécie</span>
              <select className={CAMPO} value={f.especie} onChange={(e) => setF({ ...f, especie: e.target.value })}>
                {ESPECIES_PET.map((e) => (
                  <option key={e} value={e}>{ROTULO_ESPECIE[e]}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink">Porte</span>
              <select className={CAMPO} value={f.porte} onChange={(e) => setF({ ...f, porte: e.target.value })}>
                {PORTES_PET.map((p) => (
                  <option key={p} value={p}>{ROTULO_PORTE[p]}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink">Idade (anos)</span>
              <input className={CAMPO} type="number" min={0} max={40} value={f.idadeAnos} onChange={(e) => setF({ ...f, idadeAnos: e.target.value })} />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink">Peso em kg (opcional)</span>
              <input className={CAMPO} inputMode="decimal" value={f.pesoKg} maxLength={6} placeholder="Ex.: 6 ou 4,5" onChange={(e) => setF({ ...f, pesoKg: e.target.value })} data-testid="pets-peso" />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink">Raça (opcional)</span>
              <input className={CAMPO} value={f.raca} maxLength={40} onChange={(e) => setF({ ...f, raca: e.target.value })} />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink">Castrado?</span>
              <select className={CAMPO} value={f.castrado} onChange={(e) => setF({ ...f, castrado: e.target.value })}>
                <option value="sim">Sim</option>
                <option value="nao">Não</option>
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink">Vacinas em dia?</span>
              <select className={CAMPO} value={f.vacinasEmDia} onChange={(e) => setF({ ...f, vacinasEmDia: e.target.value })}>
                <option value="sim">Sim</option>
                <option value="nao">Não</option>
              </select>
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="mb-1 block font-medium text-ink">Observações (opcional)</span>
              <input className={CAMPO} value={f.observacoes} maxLength={200} onChange={(e) => setF({ ...f, observacoes: e.target.value })} />
            </label>
            {erro && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{erro}</p>}
            <div className="sm:col-span-2">
              <Button type="submit" variant="secondary" disabled={salvando}>{salvando ? "Salvando…" : lista.length > 0 ? "Adicionar outro pet" : "Adicionar pet"}</Button>
            </div>
          </form>
        )}
        </BlocoOpcional>
      </Panel>
    </section>
  );
}

/**
 * E1464: a validade da carteira, no campo de data da casa (calendário em pt-BR, E136). O texto fica no campo enquanto se
 * digita; só a data completa grava (o campo manda "" a cada dígito incompleto — gravar isso apagaria a validade).
 */
function ValidadeCarteira({ pet, aoGravar }: { pet: PetSalvo; aoGravar: (iso: string) => Promise<void> }) {
  const [valor, setValor] = useState(pet.validaAte ?? "");
  return (
    <span className="block w-40">
      <CampoData
        value={valor}
        onChange={(e) => {
          setValor(e.target.value);
          if (e.target.value) void aoGravar(e.target.value);
        }}
        aria-label={`Validade da carteira de vacina de ${pet.nome}`}
        data-testid={`pet-validade-${pet.nome}`}
        className="rounded-lg border border-sage-200 px-2 py-1 text-xs text-ink"
      />
    </span>
  );
}
