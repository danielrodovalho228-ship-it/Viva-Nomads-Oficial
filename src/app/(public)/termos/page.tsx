import type { Metadata } from "next";
import { PlatformLegalNotice } from "@/components/legal-notice";
import { PaginaLegal } from "@/components/legal/pagina-legal";
import { ancoraDaSecao } from "@/lib/ajuda/indice-legal";
import { FRASE_ESCADA_TAXAS, GARANTIA_DISPONIVEL_HOJE, SELO_DOCUMENTO_CONFERIDO_PELA_VIVA } from "@/config/textos-regulados";
import { TAXA_COMISSAO_PADRAO, pctTexto } from "@/lib/cobranca/regra";
import { valorComissao } from "@/lib/comissao";
import { formatBRL } from "@/lib/utils";

export const metadata: Metadata = {
  alternates: { canonical: "/termos" },
  title: "Termos de Uso",
  description:
    "Termos de Uso do Viva Nomads. A plataforma conecta proprietários e moradores e não é parte do contrato de locação.",
};

/*
  L1 (ordem do coordenador, 17/12): o exemplo da seção 8 sai das constantes e da função (src/lib/comissao.ts), nunca
  escrito à mão. Contrato de 3 meses, aluguel de R$ 3.000 por mês, na faixa mais alta da escada (1–2 imóveis).
*/
const EXEMPLO_TAXA = { meses: 3, aluguelMensal: 3000, taxa: TAXA_COMISSAO_PADRAO } as const;
const TEXTO_EXEMPLO_TAXA = `Exemplo: contrato de ${EXEMPLO_TAXA.meses} meses com aluguel de ${formatBRL(EXEMPLO_TAXA.aluguelMensal)} por mês, na faixa de ${pctTexto(EXEMPLO_TAXA.taxa)}: taxa de serviço de ${formatBRL(valorComissao(EXEMPLO_TAXA.aluguelMensal, EXEMPLO_TAXA.meses, EXEMPLO_TAXA.taxa))}.`;

export default function TermsPage() {
  return (
    // E84: página própria na moldura dos mockups (índice + "Ficou alguma dúvida?"); o texto é o mesmo de antes.
    <PaginaLegal titulo="Termos de Uso" linhaData="Última atualização: 17 de dezembro de 2026">
      <PlatformLegalNotice />

      <div className="mt-8 space-y-8">
        <Section title="1. O que é o Viva Nomads">
          O Viva Nomads é uma plataforma que conecta proprietários de imóveis mobiliados a
          moradores interessados em locações de média duração (30 a 180 dias). Não é hospedagem turística nem serviço de
          hotelaria.
        </Section>

        <Section title="2. Posição da plataforma (conectador)">
          O Viva Nomads <strong>não é locador, fiador, garantidor nem parte do contrato</strong>{" "}
          de locação. Atua exclusivamente conectando as partes e oferecendo geração de contrato
          (ZapSign); a verificação de identidade e a cotação de garantia locatícia com parceiros
          estão em preparação. A relação locatícia é firmada diretamente entre proprietário e
          morador.
        </Section>

        <Section title="3. Pagamento do aluguel">
          O pagamento do aluguel é feito <strong>diretamente ao proprietário</strong>. A
          plataforma não intermedeia a transação financeira do aluguel e não é responsável
          transacional por ela. A plataforma cobra do proprietário a taxa de serviço (seção 8) e, quando contratados, serviços opcionais.
        </Section>

        <Section title="4. Verificação de moradores (em breve)">
          A verificação de identidade ainda não está disponível. Quando estiver, a análise será{" "}
          <strong>informativa</strong>. A plataforma não aprova
          nem reprova moradores: a decisão de alugar é exclusivamente do proprietário.
        </Section>

        <Section title="5. Garantia locatícia">
          O contrato exige <strong>uma única</strong> garantia (seguro-fiança ou caução), nos
          termos da lei.{" "}
          {GARANTIA_DISPONIVEL_HOJE}
        </Section>

        <Section title="6. Qualificação do imóvel">
          O proprietário declara, no checklist de qualificação, que o imóvel atende aos
          requisitos para estadias de 30 a 180 dias. As informações prestadas são de
          responsabilidade do proprietário. {SELO_DOCUMENTO_CONFERIDO_PELA_VIVA}
        </Section>

        <Section title="7. Simulador tributário">
          O simulador tributário (PF × PJ) é uma ferramenta <strong>educativa</strong>, baseada
          na Reforma Tributária / LC 214/2025, e <strong>não constitui aconselhamento fiscal</strong>.
          Consulte um contador antes de decidir a forma de tributação dos seus aluguéis.
        </Section>

        <Section title="8. Taxa de serviço e indicações">
          {/* L1: a regra única (TEXTO_REGRA_UNICA) fica de fora enquanto diz "uma vez por renovação": a cobrança na
              renovação não entra nas páginas públicas antes do parecer jurídico (src/config/textos-regulados.ts). */}
          {FRASE_ESCADA_TAXAS} O morador não paga taxa de serviço. {TEXTO_EXEMPLO_TAXA} As recompensas do programa de
          indicação são liberadas apenas após o evento qualificador real (primeira reserva ou locação).
        </Section>
      </div>
    </PaginaLegal>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 id={ancoraDaSecao(title)} className="scroll-mt-24 font-title text-xl font-semibold text-ink">{title}</h2>
      <p className="mt-2 leading-relaxed text-muted">{children}</p>
    </section>
  );
}
