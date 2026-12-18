import { separarAdiadas } from "@/lib/mensagens-filtros";
import { pendenciasParaPublicar } from "@/lib/anuncio/pendencias-para-publicar";
import { listMyProperties } from "@/lib/data/properties";
import { createClient } from "@/lib/supabase/server";
import { usuarioExigido } from "@/lib/supabase/usuario-da-leitura";
import { contarInteressados } from "@/lib/painel/kpi-interessados";
import { listarPropostas } from "@/lib/data/propostas-actions";
import { listMinhasCandidaturas } from "@/lib/data/leads-actions";
import { estadiasDaHome } from "@/lib/data/estadia";
import { getLatestDraft } from "@/lib/data/actions";
import { nomeDoRascunho } from "@/lib/anuncio/cartao-rascunho";
import { dadosDasDecisoes, VAZIO as DECISOES_VAZIAS } from "@/lib/data/painel-decisoes";
import { decisoesDoMorador, decisoesDoProprietario, type EstadiaParaDecisao } from "@/lib/painel/decisoes";
import { checklistAnuncio, hrefRetomarRascunho } from "@/lib/anuncio/prontidao";
import { fatosDaConta } from "@/lib/data/ativacao";
import { checklistsDoInicio } from "@/lib/onboarding/ativacao";
import { ativacoesDaSessao } from "@/lib/data/ativacao";
import { VisaoGeral, type RascunhoPendente } from "./visao-geral-client";
import { ContaPausada } from "@/components/account/sair-da-viva";
import { AvisoStrikePainel } from "@/components/vistoria/aviso-strike-painel";
import { visualizacoesDoDono } from "@/lib/data/desempenho-anuncio";
import { listConversations } from "@/lib/data/messages";
import { alertaDoTopo, blocoPrincipalDono } from "@/lib/painel/inicio-dono";
import { createAdminClient } from "@/lib/supabase/admin";
import { capaDoDraftData, ehUrlDeImagem, soFotosExistentes } from "@/lib/fotos-anuncio";
import { arquivosDoDono } from "@/lib/minimizacao/fotos-anuncio";
import { carregarAgendaDoDono } from "@/lib/data/agenda-servidor";
import { cartoesDeHoje } from "@/lib/painel/hoje-dono";
import { hojeEmBrasilia } from "@/lib/checkin";
import { listarBuscasSalvas } from "@/lib/data/buscas-salvas-actions";
import { avisoInicioSemLeitura, linhaDoRegistoSemLeitura, motivoDaFalhaInicio, type FonteDoInicio } from "@/lib/painel/sem-leitura";
import { AvisoSemLeituraInicio } from "@/components/painel/reler-inicio";
import { minhaParceria } from "@/lib/parceiros/solicitacao-actions";
import { BOTAO_PARCERIA_APROVADA, HREF_ATIVAR_PARCERIA, TEXTO_PARCERIA_APROVADA, situacaoParceiro } from "@/lib/parceiros/situacao-conta";
import { ButtonLink } from "@/components/ui/button";
import { comLimite, LIMITE_LEITURA_INICIO_MS } from "@/lib/painel/com-limite";
import { lerCartaoDoDinheiro } from "@/lib/data/dinheiro-dono";
import type { CartaoDoDinheiro } from "@/lib/painel/dinheiro-dono";
import { lerProximos30Dias } from "@/lib/data/proximos-30-dias";
import type { ProximosDoDono } from "@/lib/painel/proximos-30-dias";
import { lerPendenciasDoDono } from "@/lib/data/pendencias-dono";
import type { PendenciasDoDono } from "@/lib/painel/pendencias-dono";

/**
 * Datas das candidaturas recebidas nos últimos 60 dias (30 atuais + 30 de
 * comparação). RLS: o dono só lê os próprios leads; sem sessão/erro → zero.
 */
async function interessadosDoDono(): Promise<{ atual: number; anterior: number }> {
  // Achado nº 24 (rodada 2): a falha de leitura lança — o Início avisa em vez de contar 0 interessados.
  const supabase = await createClient();
  if (!supabase) return { atual: 0, anterior: 0 };
  const user = await usuarioExigido(supabase);
  if (!user) return { atual: 0, anterior: 0 };
  const desde = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from("leads")
    .select("created_at")
    .eq("owner_id", user.id)
    .gte("created_at", desde);
  if (error) throw new Error("Não foi possível ler os interessados agora.");
  return contarInteressados((data ?? []).map((l: { created_at: string | null }) => l.created_at));
}

/** Cidade do perfil público (Prompt 31a: a seção "Serviços" abre a busca de parceiros já com ela). */
async function cidadeDoPerfil(): Promise<string | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("cidade").eq("id", user.id).maybeSingle();
  return ((data?.cidade as string | null) ?? "").trim() || null;
}

/** Prompt 51 F1: a conta está pausada? (a pessoa lê o próprio perfil). */
async function contaPausadaEm(): Promise<string | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const user = await usuarioExigido(supabase);
  if (!user) return null;
  // Achado 132: a falha LANÇA (entra no aviso do topo); nunca "conta ativa" por engano.
  const { data, error } = await supabase.from("profiles").select("pausada_em").eq("id", user.id).maybeSingle();
  if (error) throw new Error("Não foi possível ler o estado da conta agora.");
  return (data?.pausada_em as string | null) ?? null;
}

/**
 * PROP-6: a capa do rascunho (1ª foto, a capa do cadastro); sem foto, null (nenhuma imagem inventada).
 * E308 (devolução da noite de 01/11): as fotos do rascunho vivem no `draft_data` e só são copiadas para
 * `property_photos` por uma sincronização "best-effort" — rascunho antigo ou sincronização que falhou ficava sem linha
 * ali, e o "Continue seu anúncio" saía sem foto mesmo com fotos no rascunho. Sem linha em `property_photos`, vale a 1ª
 * foto do `draft_data` (só do bucket na pasta do próprio dono — `fotosDoDono`).
 */
async function capaDoRascunho(id: string | null, draftData: unknown): Promise<string | null> {
  if (!id) return null;
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  // E308 (causa raiz, 01/11): a 1ª foto cujo ARQUIVO EXISTE no bucket — antes, uma linha que apontava para um arquivo já
  // apagado virava imagem quebrada. Ordem: property_photos (sort_order) → draft_data; sem nenhuma, o placeholder.
  const [{ data }, existentes] = await Promise.all([
    supabase.from("property_photos").select("url").eq("property_id", id).order("sort_order", { ascending: true }).limit(40),
    arquivosDoDono(createAdminClient(), user.id, { soFotosReais: true }), // E787: a capa não pode ser um quadro de cor única
  ]);
  // E405 (02/11): só URL de imagem vira capa — "Foto QA Premium 1 - Sala" (nome de foto de teste) virava caixa cinza.
  const daTabela = soFotosExistentes(((data ?? []) as { url: string }[]).map((r) => r.url).filter(ehUrlDeImagem), existentes)[0];
  if (daTabela) return daTabela;
  return capaDoDraftData(draftData, user.id, existentes);
}

/** Rascunho mais recente → card "Anúncio em andamento" (antes lido no navegador por server action). */
function rascunhoDoDraft(d: Awaited<ReturnType<typeof getLatestDraft>>): RascunhoPendente | null {
  if (!d) return null;
  // Prontidão da fonte única (a mesma de Meus imóveis e do Publicar). E1331 / ORDEM-DUET-1903: percentagem e contagem
  // pela mesma função do Passo 10 e do cartão de Meus imóveis.
  const pend = d.prontidao ? pendenciasParaPublicar(d.prontidao) : null;
  return {
    id: d.id,
    pct: pend?.pct ?? 0,
    pronto: !!d.prontidao?.podePublicar,
    faltam: pend ? pend.etapas.flatMap((e) => e.faltam) : [],
    checklist: d.prontidao ? checklistAnuncio(d.prontidao, d.id) : null,
  };
}

/**
 * E797 (opção b do chat principal): as LEITURAS do Início, num bloco que chega pelo fluxo (Suspense em page.tsx, com o
 * próprio marcador). O topo e as partes fixas pintam no 1º quadro, sem o esqueleto de página inteira.
 *
 * Visão geral. Os imóveis do proprietário vêm do SERVIDOR pela MESMA consulta
 * de "Meus imóveis" (listMyProperties) — sem o vazio enquanto o navegador
 * buscava a lista, que fazia a tela dizer "ainda não publicou" com imóvel
 * ativo (F31).
 *
 * Prompt 42, item 1: a tela abre com "Hoje você tem N decisões". Os dados vêm de uma leitura só, em paralelo; as
 * regras são as de lib/painel/decisoes.ts (puras, testadas).
 */
export async function InicioDados() {
  const agora = new Date();
  // E1425: o tempo desde o início desta carga, para o registo de cada leitura falhada.
  const inicioDaCarga = agora.getTime();
  // Achado nº 24: cada lista lida com `exigir`; a que falha entra em `semLeitura` (aviso no topo, contador "—"), em vez
  // de virar lista vazia ("0 decisões", "0 mensagens") sem aviso.
  const semLeitura: FonteDoInicio[] = [];
  const ou = <T,>(fonte: FonteDoInicio, p: Promise<T>, vazio: T): Promise<T> =>
    comLimite(p, LIMITE_LEITURA_INICIO_MS).catch((e: unknown) => {
      semLeitura.push(fonte);
      // E1425: a falha deixa prova (fonte, motivo, tempo) — antes era silenciosa e a produção não guardava a causa.
      console.warn(linhaDoRegistoSemLeitura(fonte, motivoDaFalhaInicio(e), Date.now() - inicioDaCarga));
      return vazio;
    });
  const [imoveisDono, cidadePerfil, interessados, propostas, estadias, draft, dados, candidaturas, visualizacoes, conversas, buscasSalvas] = await Promise.all([
    ou("imoveis", listMyProperties({ exigir: true }), []),
    comLimite(cidadeDoPerfil(), LIMITE_LEITURA_INICIO_MS).catch(() => null),
    ou("interessados", interessadosDoDono(), { atual: 0, anterior: 0 }),
    ou("propostas", listarPropostas({ exigir: true }), []),
    // Prompt 32: estadias em vigor (topo, decisões e ações da folha do 41).
    ou("estadias", estadiasDaHome(agora, { exigir: true }), []),
    comLimite(getLatestDraft(), LIMITE_LEITURA_INICIO_MS).catch(() => null),
    ou("decisoes", dadosDasDecisoes({ exigir: true }), DECISOES_VAZIAS),
    // E72: o cartão "Candidaturas" conta a MESMA lista de /dashboard/candidaturas (um número, uma fonte).
    ou("candidaturas", listMinhasCandidaturas({ exigir: true }), null),
    // PROP-3 (E113): Visualizações e Mensagens da MESMA função das páginas de destino (Desempenho e Mensagens).
    comLimite(visualizacoesDoDono(agora), LIMITE_LEITURA_INICIO_MS).catch(() => null),
    ou("conversas", listConversations({ exigir: true }), null),
    // E181: "Buscas salvas" conta a MESMA lista de /dashboard/buscas (um número, uma fonte).
    ou("buscas", listarBuscasSalvas({ exigir: true }), null),
  ]);
  // E503: o que depende só do 1º lote sai num 2º lote, junto — antes eram quatro esperas em série (conta pausada e capa,
  // parceria, fatos da conta, agenda), e o esqueleto do painel ficava na tela a soma delas a cada volta ao Início.
  const [[pausadaEm, capaRascunho], parceriaLida, fatos, agendaHoje, dinheiro, proximos, pendencias] = await Promise.all([
    Promise.all([ou("conta", contaPausadaEm(), null), comLimite(capaDoRascunho(draft?.id ?? null, draft?.data ?? null), LIMITE_LEITURA_INICIO_MS).catch(() => null)]),
    // E576: parceria aprovada e página ainda não ativada → aviso no Início com o caminho para ativar.
    comLimite(minhaParceria(), LIMITE_LEITURA_INICIO_MS).catch(() => null),
    // Prompt 43: checklist de ativação de cada papel até a ativação (some sozinho).
    comLimite(fatosDaConta(draft), LIMITE_LEITURA_INICIO_MS).catch(() => null),
    // E190 (parte 2): quem entra e quem sai HOJE (a mesma leitura da Agenda), só para quem tem imóvel.
    imoveisDono.length ? comLimite(carregarAgendaDoDono(), LIMITE_LEITURA_INICIO_MS).catch(() => null) : Promise.resolve(null),
    // E1425 (fatia 1): o cartão do dinheiro, só para quem tem imóvel. A falha vira "sem leitura" ("—"), nunca "R$ 0".
    imoveisDono.length ? comLimite(lerCartaoDoDinheiro(agora), LIMITE_LEITURA_INICIO_MS).catch((): CartaoDoDinheiro => ({ estado: "sem_leitura" })) : Promise.resolve(null),
    // E1425 (fatia 2): os próximos 30 dias, só para quem tem imóvel. A falha vira "sem leitura", nunca "nada marcado".
    imoveisDono.length ? comLimite(lerProximos30Dias(agora), LIMITE_LEITURA_INICIO_MS).catch((): ProximosDoDono => ({ estado: "sem_leitura" })) : Promise.resolve(null),
    // E1425 (fatia 3): as pendências do dono (documento em análise, mensagens por responder, anúncio pausado), com as
    // conversas ATIVAS já lidas acima. A falha vira "sem leitura", nunca "nada pendente".
    imoveisDono.length ? comLimite(lerPendenciasDoDono(conversas ? separarAdiadas(conversas).ativas : null), LIMITE_LEITURA_INICIO_MS).catch((): PendenciasDoDono => ({ estado: "sem_leitura" })) : Promise.resolve(null),
  ]);
  const rascunho = rascunhoDoDraft(draft);
  const parceria = situacaoParceiro(parceriaLida);
  // Prompt 50: o checklist some na ativação do papel (data gravada em ativacoes; o que já aconteceu e falta gravar,
  // grava agora — rede de segurança dos pontos de gravação).
  const ativados = fatos ? await comLimite(ativacoesDaSessao(fatos), LIMITE_LEITURA_INICIO_MS).catch(() => ({})) : {};
  const checklists = fatos ? checklistsDoInicio(fatos, ativados) : [];
  const estadiasDe = (papel: "proprietario" | "inquilino"): EstadiaParaDecisao[] =>
    estadias.filter((e) => e.papel === papel).map((e) => ({ contratoId: e.contratoId, imovel: e.imovel, decisoes: e.decisoes }));

  const decisoesDono = decisoesDoProprietario(
    {
      propostas,
      contratos: dados.contratosDono,
      visitas: dados.visitasDono,
      manutencoes: dados.manutencoes,
      estadias: estadiasDe("proprietario"),
      candidaturas: dados.candidaturas,
      confortoPrazos: dados.confortoPrazos,
      pendenciasDono: dados.pendenciasDono,
      fotosNivelRecusadas: dados.fotosNivelRecusadas,
      quedasNivel: dados.quedasNivel,
      // E1391 (D1): o pedido compatível à espera do dono.
      pedidosCompativeis: dados.pedidosCompativeis,
      rascunho: draft ? { id: draft.id, titulo: nomeDoRascunho(draft.title, draft.criadoEm), prontidao: draft.prontidao } : null,
    },
    agora,
  );
  const decisoesMorador = decisoesDoMorador(
    {
      propostas,
      contratos: dados.contratosMorador,
      visitas: dados.visitasMorador,
      estadias: estadiasDe("inquilino"),
      pendenciasMorador: dados.pendenciasMorador,
      // E1391 (D2): a oferta recebida no pedido, à espera de aceite ou recusa.
      ofertasPedido: dados.ofertasPedido,
      portaDoPedido: dados.portaDoPedido,
    },
    agora,
  );

  // PROP-6: o Início do dono (modo dono) — faixa com a pendência mais urgente e o bloco principal, das mesmas regras.
  const capaAnuncio = imoveisDono.find((i) => i.photos?.[0])?.photos[0] ?? null;
  const hoje = agendaHoje ? cartoesDeHoje(agendaHoje.itens, hojeEmBrasilia(agora), agendaHoje.horarios) : [];
  const inicioDono = {
    alerta: alertaDoTopo(decisoesDono),
    bloco: blocoPrincipalDono({
      rascunho: rascunho
        ? {
            id: rascunho.id,
            pct: rascunho.pct,
            pronto: rascunho.pronto,
            itens: rascunho.checklist?.itens ?? [],
            foto: capaRascunho,
            // E507: o mesmo destino de retomada de Meus imóveis.
            retomar: hrefRetomarRascunho(draft?.prontidao, rascunho.id),
            // E567: o nome do rascunho junto do "% pronto" — o percentual é DESTE anúncio em andamento. E1425: o nome pela
            // regra única (sem título → "Rascunho sem título, criado em dd/mm/aaaa").
            nome: draft ? nomeDoRascunho(draft.title, draft.criadoEm) : null,
          }
        : null,
      decisoes: decisoesDono,
      temAnuncio: imoveisDono.length > 0,
      fotoAnuncio: capaAnuncio,
      // E218-A: o guia de ativação do dono (some na ativação, como sempre) — fonte única dos passos do bloco.
      checklist: checklists.find((c) => c.papel === "proprietario") ?? null,
      // E1093: o bloco não afirma o que não foi lido (as decisões do dono saem de propostas, estadias e pendências).
      naoLido: { imoveis: semLeitura.includes("imoveis"), decisoes: (["propostas", "estadias", "decisoes"] as const).some((f) => semLeitura.includes(f)) },
    }),
    hoje,
    dinheiro,
    proximos,
    pendencias,
  };

  return (
    <>
      {/* Prompt 51 F1: conta pausada → "Reativar minha conta" em um toque, no topo do painel. */}
      {pausadaEm && (
        <div className="mb-4">
          <ContaPausada />
        </div>
      )}
      {/* Prompt 62-A, Parte 2: 3º passo da escada → os anúncios fora da busca, no topo do painel. */}
      {imoveisDono.length > 0 && <AvisoStrikePainel />}
      {parceria === "aprovada_sem_pagina" && (
        <section className="mb-4 rounded-xl border border-sage-200 bg-sage-100 px-4 py-3" data-testid="inicio-parceria-aprovada">
          <p className="text-sm text-ink">{TEXTO_PARCERIA_APROVADA}</p>
          <ButtonLink href={HREF_ATIVAR_PARCERIA} size="sm" className="mt-2">
            {BOTAO_PARCERIA_APROVADA}
          </ButtonLink>
        </section>
      )}
      {/* E1093: com leitura falhada, o Início pede a si mesmo uma carga nova, uma vez (as secções voltam sozinhas).
          E1425: enquanto ela vai a caminho, a linha calma; a faixa de erro só se a falha continuar. Uma key por carga. */}
      {semLeitura.length > 0 && <AvisoSemLeituraInicio key={agora.getTime()} texto={avisoInicioSemLeitura(semLeitura) ?? ""} />}
      <VisaoGeral
      imoveisDono={imoveisDono}
      interessados={interessados}
      decisoesDono={decisoesDono}
      decisoesMorador={decisoesMorador}
      rascunho={rascunho}
      cidadePerfil={cidadePerfil}
      estadias={estadias}
      checklists={checklists}
      totalCandidaturas={candidaturas ? candidaturas.length : null}
      visualizacoes={visualizacoes}
      totalConversas={conversas ? separarAdiadas(conversas).ativas.length : null}
      totalBuscasSalvas={buscasSalvas ? buscasSalvas.length : null}
      inicioDono={inicioDono}
      candidaturas={candidaturas}
      conversas={conversas ? separarAdiadas(conversas).ativas : null}
      />
    </>
  );
}
