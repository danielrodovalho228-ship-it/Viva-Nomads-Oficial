"use client";

import { useState, useTransition } from "react";
import Link from "@/components/ui/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { ConfirmarNaPagina } from "@/components/ui/confirmar-na-pagina";
import { Panel } from "@/components/dashboard/primitives";
import { atualizarVinculo, convidarParceiroFixo, encerrarVinculo, type OpcaoParceiro, type ParceirosDoImovel, type VinculoNaTela } from "@/lib/automacao/acoes";
import { CATEGORIAS_CONVITE, CATEGORIAS_VINCULO, vinculoEditavel, type CategoriaVinculo, type ModoVinculo } from "@/lib/automacao/pedidos-do-evento";
import { semQuedaDeRede } from "@/lib/erro-de-rede";
import { hrefDaPorta } from "@/lib/parceiros/portas-servicos";

const TITULO: Record<CategoriaVinculo, string> = { limpeza: "Limpeza", manutencao: "Manutenção", lavanderia: "Lavanderia", fotografia: "Fotografia" };
const QUANDO: Record<CategoriaVinculo, string> = {
  limpeza: "Pedida 5 dias antes de cada saída, para depois que o morador sai.",
  lavanderia: "Vai junto com a limpeza da saída.",
  manutencao: "Pedida quando a vistoria de saída fecha com item marcado \"precisa de reparo\". Sempre com a sua confirmação.",
  fotografia: "Para pedir quando quiser, já com o parceiro escolhido.",
};
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const precoServico = (s: { precoBase: number | null; unidade: string | null }) => (s.precoBase == null ? "valor a combinar" : `a partir de ${brl(s.precoBase)}${s.unidade ? ` ${s.unidade}` : ""}`);

function EscolhaModo({ modo, onChange, categoria }: { modo: ModoVinculo; onChange: (m: ModoVinculo) => void; categoria: CategoriaVinculo }) {
  if (categoria === "manutencao") return <p className="text-sm text-muted">Modo: pedir minha confirmação (o custo varia).</p>;
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Como o pedido sai">
      <Chip ativo={modo === "confirmar"} onClick={() => onChange("confirmar")} data-testid={`modo-confirmar-${categoria}`}>
        Pedir minha confirmação
      </Chip>
      <Chip ativo={modo === "automatico"} onClick={() => onChange("automatico")} data-testid={`modo-automatico-${categoria}`}>
        Automático
      </Chip>
    </div>
  );
}

function Instrucoes({ valor, onChange, categoria }: { valor: string; onChange: (v: string) => void; categoria: CategoriaVinculo }) {
  return (
    <label className="block text-sm text-ink">
      Instruções para o parceiro (opcional)
      <textarea
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        maxLength={200}
        rows={2}
        placeholder="Ex.: trocar o enxoval; chave na portaria"
        className="mt-1 block w-full rounded-lg border border-line p-3 text-sm"
        data-testid={`instrucoes-${categoria}`}
      />
    </label>
  );
}

function Vinculado({ v }: { v: VinculoNaTela }) {
  const router = useRouter();
  const [modo, setModo] = useState<ModoVinculo>(v.modo);
  const [instrucoes, setInstrucoes] = useState(v.instrucoes ?? "");
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [pendente, iniciar] = useTransition();
  // E1368 (decisão 2188): sem a chave dos parceiros de serviços, o vínculo só se encerra.
  const editavel = vinculoEditavel(v.categoria);
  const salvar = () =>
    iniciar(async () => {
      const r = await semQuedaDeRede(atualizarVinculo(v.id, { modo, instrucoes }));
      setMsg(r.ok ? { ok: true, texto: "Salvo." } : { ok: false, texto: r.erro });
      if (r.ok) router.refresh();
    });
  // E1368 (portas internas): com a página do parceiro escondida pela flag, o nome fica sem link.
  const paginaDoParceiro = hrefDaPorta(`/parceiros/${v.parceiro.slug}`);
  return (
    <div className="space-y-3" data-testid={`vinculo-${v.categoria}`} data-status={v.status}>
      <p className="text-sm text-ink">
        {paginaDoParceiro ? (
          <Link href={paginaDoParceiro} className="font-semibold underline underline-offset-4">
            {v.parceiro.nome}
          </Link>
        ) : (
          <span className="font-semibold">{v.parceiro.nome}</span>
        )}
        {" · "}
        <span data-testid={`vinculo-${v.categoria}-estado`}>{v.status === "ativo" ? "Ativo" : "Aguardando o parceiro aceitar"}</span>
      </p>
      {v.servico && (
        <p className="text-sm text-muted">
          {v.servico.titulo}: {precoServico(v.servico)}
        </p>
      )}
      {editavel && (
        <>
          <EscolhaModo modo={modo} onChange={setModo} categoria={v.categoria} />
          <Instrucoes valor={instrucoes} onChange={setInstrucoes} categoria={v.categoria} />
        </>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {editavel && (
          <>
            <Button type="button" variant="secondary" size="sm" onClick={salvar} disabled={pendente} data-testid={`salvar-vinculo-${v.categoria}`}>
              Salvar
            </Button>
          </>
        )}
        <ConfirmarNaPagina
          aviso="Encerrar este parceiro fixo? Pedidos que esperam a sua confirmação são cancelados."
          confirmar="Encerrar"
          onConfirmar={() =>
            iniciar(async () => {
              const r = await semQuedaDeRede(encerrarVinculo(v.id));
              if (!r.ok) setMsg({ ok: false, texto: r.erro });
              router.refresh();
            })
          }
          disabled={pendente}
          variant="outline"
          size="sm"
          testid={`encerrar-vinculo-${v.categoria}`}
        >
          Encerrar
        </ConfirmarNaPagina>
        {msg && (
          <p role="status" className={msg.ok ? "text-sm text-forest" : "text-sm text-red-700"}>
            {msg.texto}
          </p>
        )}
      </div>
    </div>
  );
}

function Convidar({ propertyId, categoria, opcoes, cidade }: { propertyId: string; categoria: CategoriaVinculo; opcoes: OpcaoParceiro[]; cidade: string | null }) {
  const router = useRouter();
  const [parceiroId, setParceiroId] = useState(opcoes[0]?.id ?? "");
  const parceiro = opcoes.find((o) => o.id === parceiroId) ?? null;
  const [servicoId, setServicoId] = useState(parceiro?.servicos[0]?.id ?? "");
  const [modo, setModo] = useState<ModoVinculo>("confirmar");
  const [instrucoes, setInstrucoes] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  if (!opcoes.length) {
    // E1368 (portas internas): a busca escondida pela flag → a frase fica, sem "Ver parceiros".
    const busca = hrefDaPorta(`/parceiros/buscar?categoria=${categoria}`);
    return (
      <p className="text-sm text-muted" data-testid={`sem-opcoes-${categoria}`}>
        {`Nenhum parceiro de ${TITULO[categoria].toLowerCase()} atende ${cidade ?? "a cidade do imóvel"} ainda. `}
        {busca && (
          <Link href={busca} className="text-ink underline underline-offset-4">
            Ver parceiros
          </Link>
        )}
      </p>
    );
  }
  const convidar = () =>
    iniciar(async () => {
      setErro(null);
      const r = await semQuedaDeRede(convidarParceiroFixo({ propertyId, categoria, parceiroId, servicoId: servicoId || null, modo: categoria === "manutencao" ? "confirmar" : modo, instrucoes }));
      if (!r.ok) return setErro(r.erro);
      router.refresh();
    });
  return (
    <div className="space-y-3" data-testid={`convidar-${categoria}`}>
      <label className="block text-sm text-ink">
        Parceiro
        <select
          value={parceiroId}
          onChange={(e) => {
            setParceiroId(e.target.value);
            setServicoId(opcoes.find((o) => o.id === e.target.value)?.servicos[0]?.id ?? "");
          }}
          className="mt-1 block h-11 w-full rounded-lg border border-line bg-white px-3 text-sm"
          data-testid={`parceiro-${categoria}`}
        >
          {opcoes.map((o) => (
            <option key={o.id} value={o.id}>
              {o.nome}
            </option>
          ))}
        </select>
      </label>
      {parceiro && parceiro.servicos.length > 0 && (
        <label className="block text-sm text-ink">
          Serviço
          <select value={servicoId} onChange={(e) => setServicoId(e.target.value)} className="mt-1 block h-11 w-full rounded-lg border border-line bg-white px-3 text-sm" data-testid={`servico-${categoria}`}>
            {parceiro.servicos.map((s) => (
              <option key={s.id} value={s.id}>
                {s.titulo} · {precoServico(s)}
              </option>
            ))}
          </select>
        </label>
      )}
      <EscolhaModo modo={modo} onChange={setModo} categoria={categoria} />
      <Instrucoes valor={instrucoes} onChange={setInstrucoes} categoria={categoria} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" size="sm" onClick={convidar} disabled={pendente || !parceiroId} data-testid={`convidar-${categoria}-enviar`}>
          {pendente ? "Enviando…" : "Convidar"}
        </Button>
        {erro && (
          <p role="alert" className="text-sm text-red-700">
            {erro}
          </p>
        )}
      </div>
    </div>
  );
}

/** "Parceiros do imóvel" (Prompt 38): o parceiro fixo por categoria, o modo e as instruções. */
export function ParceirosDoImovelTela({ dados }: { dados: ParceirosDoImovel }) {
  // E1368 (Gerente, 09/12/2026): sem convite de parceiro de serviço. A categoria só aparece se já houver vínculo, para o dono o encerrar.
  const mostradas = CATEGORIAS_VINCULO.filter((c) => (CATEGORIAS_CONVITE as readonly string[]).includes(c) || dados.vinculos.some((x) => x.categoria === c));
  return (
    <div className="space-y-4" data-testid="parceiros-do-imovel">
      {mostradas.length === 0 && (
        <p className="rounded-xl border border-line bg-white p-4 text-sm text-ink" data-testid="parceiros-sem-vinculo">
          Este imóvel não tem parceiros vinculados.
        </p>
      )}
      {mostradas.map((c) => {
        const v = dados.vinculos.find((x) => x.categoria === c);
        return (
          <Panel key={c} title={TITULO[c]} data-testid={`categoria-${c}`}>
            <p className="mb-3 text-sm text-muted">{QUANDO[c]}</p>
            {v ? <Vinculado v={v} /> : <Convidar propertyId={dados.imovel.id} categoria={c} opcoes={dados.opcoes[c]} cidade={dados.imovel.cidade} />}
          </Panel>
        );
      })}
    </div>
  );
}
