import * as flags from "@/lib/flags";
import { createAdminClient } from "@/lib/supabase/admin";
import { PageTitle, Panel } from "@/components/dashboard/primitives";
import { ChaveSmsPainel } from "@/components/admin/chave-sms";
import { ParceiroGeralForm } from "@/components/admin/parceiro-geral-form";
import { PainelIaCadastro } from "@/components/admin/painel-ia-cadastro";
import { ContadorDeteccao } from "@/components/admin/contador-deteccao";
import { CartaoBackup } from "@/components/admin/cartao-backup";
import { ResumoBackup } from "@/components/admin/resumo-backup";
import { CartaoEntradaEmail } from "@/components/admin/cartao-entrada-email";
import { CartaoMapas } from "@/components/admin/cartao-mapas";
import { CartaoPush } from "@/components/admin/cartao-push";
import { lerParceiroGeral } from "@/lib/parceiros/regras";
import { dataHoraBRT } from "@/lib/datas-brasilia";
import { CHAVES_AMBIENTE, ONDE_MUDA_AMBIENTE } from "@/config/chaves-ambiente";
import { rotuloDoAdmin, tituloDoAdmin } from "@/config/menu-admin";
import { PortaQaPainel } from "@/components/admin/porta-qa";
import { createClient } from "@/lib/supabase/server";
import { ehObservadorQa, MSG_OBSERVADOR } from "@/lib/qa/observador";
import { TEXTO_SAUDE_CONTEXTO } from "@/lib/central/alertas-central";
import { lerAlertasAbertos, type AlertaAberto } from "@/lib/central/alertas-servidor";
import { esperaHa } from "@/lib/central/revisao-anuncio";
import { AlertasCentral } from "./alertas-central";

export const metadata = { title: tituloDoAdmin("/admin/sistema"), robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type LinhaChave = { chave: string; ligada: boolean; ligada_em: string | null; alterada_em: string | null; alterada_por: string | null; valor: unknown };

/**
 * ADMIN-3 — Admin → Sistema ("Chaves e integrações"). Três blocos:
 *  (a) chaves da PLATAFORMA (chaves_plataforma: SMS_ATIVO e PARCEIRO_GERAL_FALLBACK) — mudam aqui, com confirmação na
 *      página, pelas ações que já existiam; mostra quando e quem mudou;
 *  (b) chaves de AMBIENTE (src/lib/flags.ts) — só leitura, com rótulo e "Muda na Vercel (Daniel)"; nenhum botão e
 *      nunca o valor de um segredo (só ligada/desligada);
 *  (c) saúde: IA, Detecção, Backup, E-mail, Mapas e Push (saíram da inicial do /admin, sem mudar a lógica).
 * O layout de /admin exige admin.
 */
export default async function AdminSistemaPage() {
  const admin = createAdminClient();
  const { data, error } = admin ? await admin.from("chaves_plataforma").select("chave, ligada, ligada_em, alterada_em, alterada_por, valor").in("chave", ["SMS_ATIVO", "PARCEIRO_GERAL_FALLBACK"]) : { data: null, error: null };
  // Achado 40: sem a leitura, a tela mostraria "desligada" e abriria o formulário do parceiro geral VAZIO — salvar ali
  // apagaria a configuração real. A falha sobe para o aviso do admin ("Tentar de novo").
  if (error) throw new Error(`Falha ao ler as chaves da plataforma: ${error.message}`);
  const linhas = (data ?? []) as LinhaChave[];
  const ids = [...new Set(linhas.map((l) => l.alterada_por).filter((x): x is string => !!x))];
  const { data: perfis } = admin && ids.length ? await admin.from("profiles").select("id, full_name").in("id", ids) : { data: null };
  const nome = new Map(((perfis ?? []) as { id: string; full_name: string | null }[]).map((p) => [p.id, p.full_name?.trim() || "alguém da equipe"]));
  const linha = (chave: string) => linhas.find((l) => l.chave === chave) ?? null;
  const sms = linha("SMS_ATIVO");
  const geral = linha("PARCEIRO_GERAL_FALLBACK");
  const quem = (l: LinhaChave | null) => (l?.alterada_por ? (nome.get(l.alterada_por) ?? "alguém da equipe") : null);
  const valores = flags as unknown as Record<string, boolean>;
  // QA-LOGIN-B v2: o admin observador da QA vê o estado das chaves, mas sem os botões, e não vê o cartão de backup.
  const supabase = await createClient();
  const observador = await ehObservadorQa(supabase ? (await supabase.auth.getUser()).data.user?.id : null);
  // Central, fatia 4a: os alertas abertos (0403). Sem a leitura, a secção diz que não deu para ler (não "nenhum alerta").
  const alertas: AlertaAberto[] | null = admin ? await lerAlertasAbertos(admin).catch(() => null) : [];
  const agora = new Date();

  return (
    <div data-testid="admin-sistema">
      <PageTitle title={rotuloDoAdmin("/admin/sistema")} subtitle="Chaves da plataforma, chaves de ambiente e a saúde das integrações." />

      {/* Central da equipe, fatia 4a (mockup, tela 8 "Saúde e alertas"): os alertas abertos ficam aqui até fechar. */}
      <section id="alertas" className="mb-8 scroll-mt-24" data-testid="saude-alertas" aria-labelledby="saude-alertas-titulo">
        <h2 id="saude-alertas-titulo" className="font-title text-lg font-semibold text-ink">
          Saúde e alertas
        </h2>
        <p data-testid="saude-contexto" className="mb-3 text-sm text-muted">
          {TEXTO_SAUDE_CONTEXTO}
        </p>
        {alertas ? (
          <AlertasCentral alertas={alertas.map((a) => ({ id: a.id, titulo: a.titulo, detalhe: a.detalhe, abertoHa: esperaHa(a.aberto_em, agora) }))} podeFechar={!observador} />
        ) : (
          <p data-testid="saude-alertas-sem-leitura" className="text-sm text-ink">Não foi possível ler os alertas agora. Recarregue a página daqui a pouco.</p>
        )}
      </section>

      <section id="chaves" className="scroll-mt-24" aria-labelledby="sistema-chaves-titulo">
        <h2 id="sistema-chaves-titulo" className="mb-3 font-title text-lg font-semibold text-ink">
          Chaves da plataforma
        </h2>
        {observador ? (
          <p className="mb-3 text-sm text-muted" data-testid="chaves-observador">
            SMS: {sms?.ligada ? "ligada" : "desligada"}. {MSG_OBSERVADOR}
          </p>
        ) : (
          <ChaveSmsPainel ligada={sms?.ligada === true} ligadaEm={sms?.ligada_em ?? null} quem={quem(sms)} />
        )}
        <Panel title="Cartão do parceiro geral na busca vazia (chave PARCEIRO_GERAL_FALLBACK)" className="mb-6" data-testid="chave-parceiro-geral">
          <p className="mb-3 text-sm text-ink" data-testid="chave-parceiro-geral-estado">
            {geral?.ligada ? `Ligada${geral.ligada_em ? ` desde ${dataHoraBRT(geral.ligada_em)}` : ""}` : "Desligada"}
            {quem(geral) ? ` · mudada por ${quem(geral)}` : ""}
          </p>
          {observador ? null : <ParceiroGeralForm inicial={lerParceiroGeral(geral?.valor, geral?.ligada === true)} />}
        </Panel>
      </section>

      <PortaQaPainel />

      <Panel title="Chaves de ambiente" className="mb-6" data-testid="chaves-ambiente">
        <p className="mb-3 text-sm text-muted">Só leitura. Cada uma liga ou desliga na Vercel; esta tela não muda nenhuma.</p>
        <ul className="divide-y divide-line text-sm">
          {CHAVES_AMBIENTE.map((c) => (
            <li key={c.nome} className="flex flex-wrap items-center justify-between gap-2 py-2" data-testid="chave-ambiente" data-nome={c.nome}>
              <span className="min-w-0">
                <span className="block font-semibold text-ink">{c.rotulo}</span>
                <span className="block break-all text-xs text-muted">
                  {c.variavel} · {ONDE_MUDA_AMBIENTE}
                </span>
              </span>
              <span className="rounded-full border border-line bg-white px-2 py-1 text-xs font-semibold text-ink" data-ligada={valores[c.nome] ? "1" : "0"}>
                {valores[c.nome] ? "Ligada" : "Desligada"}
              </span>
            </li>
          ))}
        </ul>
      </Panel>

      <section aria-labelledby="sistema-saude-titulo">
        <h2 id="sistema-saude-titulo" className="mb-3 font-title text-lg font-semibold text-ink">
          Saúde das integrações
        </h2>
        <div id="ia" className="scroll-mt-24">
          <PainelIaCadastro />
        </div>
        <div id="deteccao" className="mt-6 scroll-mt-24">
          <ContadorDeteccao />
        </div>
        <div id="backup" className="mt-6 scroll-mt-24">
          {/* E766 (reprova de 11/11): o observador da QA vê o resumo do estado (só leitura); o cartão completo segue só do admin. */}
          {observador ? <ResumoBackup semDetalhe /> : null}
          {observador ? null : <CartaoBackup />}
        </div>
        <div id="entrada-email" className="mt-6 scroll-mt-24">
          <CartaoEntradaEmail />
        </div>
        <div id="mapas" className="mt-6 scroll-mt-24">
          <CartaoMapas />
        </div>
        <div id="push" className="mt-6 scroll-mt-24">
          <CartaoPush />
        </div>
      </section>
    </div>
  );
}
