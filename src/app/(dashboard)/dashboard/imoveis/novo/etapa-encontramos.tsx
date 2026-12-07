"use client";

import { PetsRegrasCampos, type RegrasPetsForm } from "@/components/anuncio/pets-regras-campos";
import { CartaoEscolha } from "@/components/anuncio/escolha-assistente";
import { Baby, Cigarette, PawPrint, Sofa, Sparkles } from "lucide-react";
import type { Proximity } from "@/lib/types";
import type { LugarProximo } from "@/lib/proximidades/osm";
import { comodidadeValeParaTipo, comodidadesDoTipo, type GrupoDoTipo } from "@/lib/amenities";
import { ESSENCIAIS_TRABALHO, OPCIONAIS_TRABALHO } from "@/lib/anuncio/sugestoes-cadastro";
import { PrivacidadeCampos } from "@/components/anuncio/privacidade-campos";
import type { Privacidade } from "@/lib/anuncio/privacidade";
import { ProntoParaTrabalhar, ProximidadesAutomaticas } from "@/components/anuncio/blocos-cadastro";
import { iconeDaComodidade } from "@/lib/anuncio/comodidades-icones";
import { LinhaNumero, Toggle } from "./campos";
import type { CampoSugerido, EstadoIaFotos } from "./tipos";

/** Conformidade do cadastro (mockup cadastro-imovel-04, 01/11): título do cartão dos números e o lembrete do mockup. */
export const TITULO_CARACTERISTICAS = "Características do imóvel";
export const ESPACO_EDITAR_DEPOIS = "Você pode revisar e editar depois, a qualquer momento.";

const CHAVES_BLOCO_TRABALHO = new Set<string>([...ESSENCIAIS_TRABALHO, ...OPCIONAIS_TRABALHO].map((i) => i.chave));

/** Qual pedaço do cadastro esta tela mostra (assistente em 10 passos, mockups cadastro-imovel-01..10). */
export type ParteCadastro = "espaco" | "comodidades" | "regras";

/**
 * Campos do imóvel, com "Sugerido · confira" no que veio das fotos (prompt 10), divididos pelos passos do assistente:
 *   • espaco (passo 4, Detalhes): quartos, banheiros, pessoas (2 por quarto), área e vagas (o tipo é o passo 1);
 *   • comodidades (passo 5): bloco "Pronto para trabalhar de casa", grupos de comodidades (com "Segurança"), câmeras e
 *     acesso, proximidades;
 *   • regras (passo 6): mobiliado, pets, crianças e fumar;
 *   • descricao (passo 7): título e descrição.
 * Nenhuma imagem decorativa no meio do formulário.
 */
export function EtapaEncontramos(p: {
  parte: ParteCadastro;
  propertyType: string;
  setPropertyType: (v: string) => void;
  tipoSugerido: boolean;
  iaEstado: EstadoIaFotos;
  sugerido: (c: CampoSugerido) => boolean;
  tirarSugestao: (c: CampoSugerido) => void;
  bedrooms: string;
  setBedrooms: (v: string) => void;
  bathrooms: string;
  setBathrooms: (v: string) => void;
  maxGuests: string;
  setMaxGuests: (v: string) => void;
  areaM2: string;
  /** Campos preenchidos pela matrícula (prompt 19). */
  daMatricula?: Set<string>;
  setAreaM2: (v: string) => void;
  parkingSpots: string;
  setParkingSpots: (v: string) => void;
  amenityKeys: Record<string, boolean>;
  setAmenityKeys: (fn: (s: Record<string, boolean>) => Record<string, boolean>) => void;
  comodidadesSugeridas: string[];
  /** Detecção-A: comodidades achadas nas fotos e ainda não confirmadas — tracejadas, com "Confirme". */
  comodidadesDetectadas?: string[];
  /**
   * E1328 (etapa D, regra W-1): no Passo 5 os grupos de comodidades são os extras do protótipo (5.3), a internet e a
   * privacidade moram na 5.2 (ObrigatoriosVista); daqui sai só "o que há perto", num grupo fechado da 5.3.
   */
  soPerto?: boolean;
  internetMbps: string;
  setInternetMbps: (v: string) => void;
  /** E102-B: "Não tem internet" — o campo de velocidade não é pedido. */
  semInternet?: boolean;
  /** Id do rascunho já salvo (a medição da internet precisa do imóvel gravado). */
  imovelId?: string | null;
  proxOsm: LugarProximo[] | null;
  proxCarregando: boolean;
  proxBuscou: boolean;
  /** E145: de onde veio a última resposta da busca automática. */
  proxFonte?: string | null;
  tentarPerto?: () => void;
  /** E952: o endereço da lista ("Perto de: …"). */
  proxAlvo?: { cep: string; rua: string } | null;
  medirLugar: (endereco: string) => Promise<number | null>;
  reportarLugar: ((l: LugarProximo, motivo: string) => Promise<{ ok: boolean; erro?: string }>) | null;
  proxDesmarcados: string[];
  setProxDesmarcados: (fn: (s: string[]) => string[]) => void;
  manualProximities: Proximity[];
  setManualProximities: (p: Proximity[]) => void;
  neighborhood: string;
  /** E608: editando anúncio já publicado (os obrigatórios do anúncio novo — internet, câmeras — não se marcam). */
  editando?: boolean;
  /** E148-A: a sugestão de título e descrição do Passo 7. */
  sugestaoTexto?: {
    estado: "ocioso" | "carregando" | "ia" | "modelo";
    aviso: string | null;
    /** Os campos ainda mostram a sugestão (o rótulo discreto aparece). */
    ehSugestao: boolean;
    /** E613: a sugestão (IA ou modelo fixo) — mostrada no cartão, nunca gravada sozinha nos campos. */
    texto: { titulo: string; descricao: string } | null;
    /** E613: há campo vazio que a sugestão pode preencher. */
    podeUsar: boolean;
    /** E613: o clique do dono — põe a sugestão só nos campos vazios. */
    usar: () => void;
    /** Pede outra sugestão (troca só o cartão; o texto do dono nunca muda). */
    gerarDeNovo: () => void;
  };
  title: string;
  setTitle: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  furnished: boolean;
  setFurnished: (fn: (v: boolean) => boolean) => void;
  petsOk: boolean;
  setPetsOk: (fn: (v: boolean) => boolean) => void;
  /** E263-A: as condições de pets do dono (abrem com "Aceita pets" ligado). */
  petsRegras: RegrasPetsForm;
  setPetsRegras: (v: RegrasPetsForm) => void;
  childrenAllowed: boolean;
  setChildrenAllowed: (fn: (v: boolean) => boolean) => void;
  smokingAllowed: boolean;
  setSmokingAllowed: (fn: (v: boolean) => boolean) => void;
  privacidade: Privacidade;
  setPrivacidade: (v: Privacidade) => void;
  qualTHome: boolean;
  erros: Record<string, string>;
}) {
  // E603: "Mobiliado completo" é o mesmo fato do interruptor do Passo 6 (uma só fonte: furnished).
  const alternar = (k: string) => (k === "mobiliado" ? p.setFurnished((v) => !v) : p.setAmenityKeys((s) => ({ ...s, [k]: !s[k] })));
  const aviso = p.iaEstado === "feita" && (
        <p className="flex items-start gap-2 rounded-lg bg-champagne/15 px-3 py-2 text-sm text-forest" data-testid="ia-resumo">
          <Sparkles className="mt-1 h-4 w-4 shrink-0" aria-hidden />
          Preenchemos pelo que aparece nas fotos. Confira cada campo marcado “Sugerido · confira”: tudo é editável.
        </p>
  );

  if (p.parte === "regras") {
    return (
      <>
      <div className="grid gap-2 sm:grid-cols-2" data-testid="etapa-regras-casa">
        {/* E110: "Regras da casa" já é o título do passo (H1); não se repete aqui. E193 (30/10): os sim/não em grade de
            cartões grandes, como as outras escolhas do assistente. */}
        <Toggle
          checked={p.furnished}
          onChange={() => {
            p.setFurnished((v) => !v);
            p.tirarSugestao("mobiliado");
          }}
          label="Mobiliado e equipado"
          icone={Sofa}
          hint="Pré-requisito das estadias de 30 a 180 dias da Viva Nomads."
          sugerido={p.sugerido("mobiliado")}
        />
        <Toggle checked={p.petsOk} onChange={() => p.setPetsOk((v) => !v)} label="Aceita pets" hint="Amplia o público interessado." icone={PawPrint} />
        <Toggle checked={p.childrenAllowed} onChange={() => p.setChildrenAllowed((v) => !v)} label="Aceita crianças" hint="Famílias com filhos podem pedir." icone={Baby} />
        <Toggle checked={p.smokingAllowed} onChange={() => p.setSmokingAllowed((v) => !v)} label="Permite fumar" hint="Aparece nas regras da estadia, no anúncio." icone={Cigarette} />
      </div>
      {/* E263-A: ligado, "Aceita pets" abre as condições do dono — tudo opcional; desligado, nenhuma condição vai junto. */}
      {p.petsOk && <PetsRegrasCampos value={p.petsRegras} onChange={p.setPetsRegras} />}
      </>
    );
  }

  if (p.parte === "espaco") {
    return (
      <div className="space-y-4" data-testid="etapa-espaco">
        {/* E134: cartão de linhas iguais (mockup cadastro-imovel-04) — rótulo e dica à esquerda, contador à direita;
            nenhuma dica desloca a caixa e não sobra buraco de grade ímpar. */}
        {/* Conformidade do cadastro (mockup 04, 01/11): o cartão dos números tem o título do mockup. */}
        <h2 className="text-base font-semibold text-ink" id="caracteristicas-titulo">
          {TITULO_CARACTERISTICAS}
        </h2>
        <div className="divide-y divide-line rounded-xl border border-line bg-white px-4" data-testid="cartao-numeros" aria-labelledby="caracteristicas-titulo">
          <LinhaNumero label="Quartos" dica="Número de quartos" valor={p.bedrooms} onChange={(v) => { p.setBedrooms(v); p.tirarSugestao("quartos"); }} sugerido={p.sugerido("quartos")} testid="cadastro-quartos" />
          <LinhaNumero obrigatorio label="Banheiros" dica="Número de banheiros" valor={p.bathrooms} onChange={(v) => { p.setBathrooms(v); p.tirarSugestao("banheiros"); }} sugerido={p.sugerido("banheiros")} testid="cadastro-banheiros" erro={p.erros.banheiros} />
          <LinhaNumero obrigatorio label="Área" dica="Área total em m²" sufixo="m²" passo={5} valor={p.areaM2} onChange={p.setAreaM2} daMatricula={p.daMatricula?.has("area")} testid="cadastro-area" erro={p.erros.area} />
          <LinhaNumero obrigatorio label="Pessoas" dica="Quantas podem morar" min={1} placeholder="2" valor={p.maxGuests} onChange={(v) => { p.setMaxGuests(v); p.tirarSugestao("capacidade"); }} sugerido={p.sugerido("capacidade")} testid="cadastro-capacidade" erro={p.erros.capacidade} />
          <LinhaNumero label="Vagas" dica="Vagas de garagem" valor={p.parkingSpots} onChange={p.setParkingSpots} daMatricula={p.daMatricula?.has("vagas")} testid="cadastro-vagas" />
        </div>
        {/* Mockup 04: o lembrete de que nada é definitivo (o mesmo papel do "reorganizar depois" do Passo 2). */}
        <p className="text-sm text-muted" data-testid="espaco-editar-depois">
          {ESPACO_EDITAR_DEPOIS}
        </p>
      </div>
    );
  }

  // E111-A: os grupos e itens que o tipo do imóvel mostra (o marcado que o tipo não mostra fica salvo, só não aparece).
  const grupos = comodidadesDoTipo(p.propertyType);
  const sugeridas = p.comodidadesSugeridas.filter((k) => comodidadeValeParaTipo(k, p.propertyType));
  const perto = (
    <ProximidadesAutomaticas
      itens={p.proxOsm}
      alvo={p.proxAlvo ?? null}
      carregando={p.proxCarregando}
      buscou={p.proxBuscou}
      fonte={p.proxFonte ?? null}
      onTentarDeNovo={p.tentarPerto}
      medir={p.medirLugar}
      reportar={p.reportarLugar}
      desmarcados={p.proxDesmarcados}
      onAlternar={(k) => p.setProxDesmarcados((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]))}
      manuais={p.manualProximities}
      onManuais={p.setManualProximities}
    />
  );
  if (p.soPerto) return <div data-testid="etapa-encontramos" data-tipo-imovel={p.propertyType || undefined}>{perto}</div>;
  return (
    <div className="space-y-4" data-testid="etapa-encontramos" data-tipo-imovel={p.propertyType || undefined}>
      {aviso}
      <ProntoParaTrabalhar
        marcadas={p.amenityKeys}
        onAlternar={alternar}
        sugeridas={sugeridas}
        mbps={p.internetMbps}
        onMbps={p.setInternetMbps}
        imovelId={p.imovelId}
        semInternet={p.semInternet}
        mbpsObrigatorio={!p.editando}
      />
      {p.qualTHome && <p className="text-xs text-forest">Da qualificação: etiqueta “Para trabalhar de casa” ativa.</p>}

      {grupos.filter((g) => g.category !== "seguranca").map((g) => (
        <GrupoComodidades key={g.category} grupo={g} titulo={g.titulo} marcadas={p.amenityKeys} sugeridas={sugeridas} detectadas={p.comodidadesDetectadas} onAlternar={alternar} />
      ))}
      {(sugeridas.length > 0 || (p.comodidadesDetectadas ?? []).some((k) => !p.amenityKeys[k])) && (
        <p className="text-xs text-muted" data-testid="legenda-estrela">
          <Sparkles className="mr-1 inline h-3 w-3" aria-hidden />
          A estrela marca o que as fotos sugerem. Toque para marcar ou desmarcar.
        </p>
      )}

      <section className="space-y-3 border-t border-line pt-4" data-testid="seguranca-imovel">
        <h2 className="text-base font-semibold text-ink">Segurança e imóvel</h2>
        {grupos.filter((g) => g.category === "seguranca").map((g) => (
          <GrupoComodidades key={g.category} grupo={g} titulo={g.titulo} marcadas={p.amenityKeys} sugeridas={sugeridas} detectadas={p.comodidadesDetectadas} onAlternar={alternar} />
        ))}
        <PrivacidadeCampos valor={p.privacidade} onChange={p.setPrivacidade} obrigatorio={!p.editando} />
      </section>

      {perto}

    </div>
  );
}

function GrupoComodidades(p: {
  grupo: GrupoDoTipo;
  titulo: string;
  marcadas: Record<string, boolean>;
  sugeridas: string[];
  detectadas?: string[];
  onAlternar: (k: string) => void;
}) {
  const itens = p.grupo.items.filter((it) => !CHAVES_BLOCO_TRABALHO.has(it.key));
  if (itens.length === 0) return null;
  return (
    <div data-grupo={p.grupo.category}>
      <p className="text-sm font-semibold text-forest">{p.titulo}</p>
      {/* E193 (reteste de 30/10, ordem do Daniel de 25/10): várias escolhas = o cartão grande tocável da Qualificação,
          em grade (mockup cadastro-imovel-05), o mesmo de todo o assistente. */}
      <div className="grade-par mt-2 grid gap-2 sm:grid-cols-2">
        {itens.map((it) => {
          const on = !!p.marcadas[it.key];
          const sug = on && p.sugeridas.includes(it.key);
          // Detecção-A: achada numa foto e ainda não marcada; tocar marca (confirma). E257: o mesmo cartão da grade, só
          // com a estrela no lugar do ícone (a confirmação com "Confirmar"/"Não é isso" fica no cartão da detecção).
          const detectada = !on && !!p.detectadas?.includes(it.key);
          return (
            <CartaoEscolha
              key={it.key}
              papel="pressed"
              on={on}
              onClick={() => p.onAlternar(it.key)}
              icone={sug || detectada ? Sparkles : iconeDaComodidade(it.key)}
              data-sugerido={sug ? "1" : undefined}
              data-detectada={detectada ? "1" : undefined}
              data-comodidade={it.key}
              rotulo={
                <>
                  {it.label}
                  {sug && <span className="sr-only"> (sugerido · confira)</span>}
                  {detectada && <span className="sr-only"> (vista numa foto · toque para confirmar)</span>}
                </>
              }
            />
          );
        })}
      </div>
    </div>
  );
}
