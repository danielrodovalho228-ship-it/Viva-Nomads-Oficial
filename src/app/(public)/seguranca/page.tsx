import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/json-ld";
import { trilha } from "@/lib/seo/estruturados";
import { SITE_URL } from "@/lib/site";
import { ShieldCheck, AlertTriangle, MessageSquareLock, Wallet, FileSearch } from "lucide-react";
import { BannerTopo } from "@/components/institucional/banner-topo";
import { ButtonLink } from "@/components/ui/button";
import { HREF_FALE_COM_A_VIVA } from "@/lib/ajuda/rotas";
import { LinhaEmergencia } from "@/components/institucional/linha-emergencia";
import { TEXTO_ENDERECO_EXATO } from "@/lib/visitas/endereco-visita";
import { HREF_NUNCA_PEDE_CODIGO, RESUMO_NUNCA_PEDE_CODIGO, TITULO_NUNCA_PEDE_CODIGO } from "@/lib/seguranca/nunca-pede-codigo";

export const metadata: Metadata = {
  alternates: { canonical: "/seguranca" },
  title: "Sua segurança",
  description:
    "Como a Viva Nomads protege proprietários e moradores de golpes: conversa na plataforma, dinheiro direto ao proprietário e dossiê do morador.",
};

const GOLPES = [
  {
    golpe: "“Faça um PIX para segurar o imóvel antes de visitar.”",
    protecao:
      "A plataforma nunca pede pagamento para segurar o imóvel e nunca movimenta o valor mensal — o dinheiro vai direto do morador para a conta do proprietário, já no fechamento oficial.",
    icon: Wallet,
  },
  {
    golpe: "“Vamos combinar por fora, no WhatsApp.”",
    protecao:
      "A conversa fica registrada na plataforma; telefone e e-mail são protegidos no chat. Tirar a negociação daqui é o primeiro passo de quase todo golpe.",
    icon: MessageSquareLock,
  },
  {
    golpe: "Perfil falso / morador sem histórico.",
    protecao:
      "A identidade só é revelada após o aceite — nome e foto, nunca contato. A verificação de identidade do morador chega em breve.",
    icon: FileSearch,
  },
  {
    golpe: "Anúncio de imóvel que não existe.",
    protecao:
      // A21 (texto fechado pelo coordenador, 16/12): a regra do endereço é a constante única.
      `A documentação do imóvel passa por conferência antes da publicação (selo “Documentação conferida”). ${TEXTO_ENDERECO_EXATO}`,
    icon: ShieldCheck,
  },
];

function Faq({ q, children }: { q: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-sage-200 bg-white p-6">
      <h3 className="font-title text-lg font-semibold text-ink">{q}</h3>
      <div className="mt-2 space-y-2 text-sm text-muted">{children}</div>
    </div>
  );
}

export default function SegurancaPage() {
  return (
    <>
      <JsonLd dados={trilha(SITE_URL, [{ nome: "Sua segurança", caminho: "/seguranca" }])} />
      {/* Conformidade (mockup publico-seguranca): o topo no padrão das institucionais (BannerTopo com foto do acervo),
          como /precos, /para-proprietarios, /parceiros e /empresas. Textos mantidos. */}
      <BannerTopo
        foto="/images/home/home-hero-chegada.webp"
        alt="Morador chegando ao imóvel mobiliado, com mala e notebook"
        eyebrow="Sua segurança"
        titulo="Morar com segurança na Viva Nomads"
        testid="topo-seguranca"
        subtitulo={
          <p>
            Golpistas agem quase sempre com pressa e pedido de dinheiro fora do contrato. Veja os golpes mais comuns e como a
            plataforma foi desenhada para proteger os dois lados.
          </p>
        }
      />
    <div className="container-page max-w-3xl py-12 md:py-16">
      {/* E853: a linha de emergência volta em destaque, antes dos golpes. A Viva não é canal de emergência. */}
      <section role="note" className="mb-8 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4" data-testid="seguranca-emergencia">
        <AlertTriangle className="mt-1 h-5 w-5 shrink-0 text-red-700" aria-hidden />
        <LinhaEmergencia />
      </section>
      <section className="grid gap-4">
        {GOLPES.map((g) => {
          const Icon = g.icon;
          return (
            <div key={g.golpe} className="rounded-xl border border-sage-200 bg-white p-6">
              <p className="flex items-start gap-2 font-medium text-ink">
                <AlertTriangle className="mt-1 h-4 w-4 shrink-0 text-amber-600" /> {g.golpe}
              </p>
              <p className="mt-2 flex items-start gap-2 text-sm text-muted">
                <Icon className="mt-1 h-4 w-4 shrink-0 text-forest" /> {g.protecao}
              </p>
            </div>
          );
        })}
      </section>

      {/* C10 (mockup publico-seguranca): depois de ler os golpes, a pessoa sabe o que fazer — avisar a Viva. */}
      <section className="mt-8 flex flex-col gap-4 rounded-xl border border-sage-200 bg-white p-6 sm:flex-row sm:items-center sm:justify-between" data-testid="seguranca-avise" aria-labelledby="seguranca-avise-titulo">
        <div>
          <h2 id="seguranca-avise-titulo" className="font-title text-xl font-semibold text-ink">
            Desconfie de quem pede pagamento fora do contrato ou fora da conversa da Viva
          </h2>
          <p className="mt-1 text-sm text-muted">Recebeu um pedido assim? Conte para a gente: a equipe da Viva olha o caso.</p>
        </div>
        <ButtonLink href={HREF_FALE_COM_A_VIVA} size="lg" className="w-full sm:w-auto" data-testid="seguranca-fale-com-a-viva">
          Fale com a Viva
        </ButtonLink>
      </section>

      {/* Segurança F3c: o caminho para "A Viva nunca pede o seu código". */}
      <section className="mt-4 rounded-xl border border-sage-200 bg-white p-6" aria-labelledby="seguranca-codigo-titulo">
        <h2 id="seguranca-codigo-titulo" className="font-title text-xl font-semibold text-ink">{TITULO_NUNCA_PEDE_CODIGO}</h2>
        <p className="mt-1 text-sm text-muted">{RESUMO_NUNCA_PEDE_CODIGO}</p>
        <a href={HREF_NUNCA_PEDE_CODIGO} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-forest underline" data-testid="seguranca-nunca-pede-codigo">
          O que fazer se alguém pediu
        </a>
      </section>

      <section className="mt-12">
        <h2 className="font-title text-2xl font-semibold text-ink">Perguntas frequentes</h2>
        <div className="mt-4 grid gap-4">
          <Faq q="Como a Viva Nomads protege meu dinheiro?">
            <p>
              A plataforma <strong className="text-ink">nunca movimenta o valor mensal</strong>: ele vai
              direto do morador para a conta do proprietário. A taxa de serviço da Viva é cobrada
              separadamente do proprietário, uma vez por contrato e por renovação, transparente no fechamento.
            </p>
          </Faq>
          <Faq q="Por que a conversa fica na plataforma?">
            <p>
              Para haver trilha em caso de disputa e para proteger telefone e e-mail até o momento
              certo. O contato direto não é trocado — a negociação segue toda por aqui.
            </p>
          </Faq>
          <Faq q="Vai haver verificação do morador?">
            <p>
              Em breve — ainda não está disponível. Hoje, a identidade completa só aparece após o
              aceite, e nunca o contato direto.
            </p>
          </Faq>
        </div>
      </section>
    </div>
    </>
  );
}
