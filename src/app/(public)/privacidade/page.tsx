import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { PaginaLegal } from "@/components/legal/pagina-legal";
import { ancoraDaSecao } from "@/lib/ajuda/indice-legal";
import { TEXTO_EXCLUSAO_CONTA } from "@/lib/conta/apagar-conta";
import { CONTATO_NUNCA_TROCADO } from "@/config/textos-regulados";
import { VEZES_DA_TAXA_TEXTO } from "@/lib/cobranca/regra";
import { TEXTO_ENDERECO_EXATO } from "@/lib/visitas/endereco-visita";

export const metadata: Metadata = {
  alternates: { canonical: "/privacidade" },
  title: "Política de Privacidade",
  description:
    "Como o Viva Nomads coleta, usa e protege os dados pessoais de proprietários e moradores, em conformidade com a LGPD (Lei 13.709/2018).",
};

/*
  ⚠️ PONTOS PARA REVISÃO JURÍDICA (não renderizados — guia para o advogado):
  - [ ] Lista completa de suboperadores: avaliar incluir infraestrutura que
        armazena/processa dado pessoal (Supabase, Vercel), e-mail transacional e
        mapas/endereço (Mapbox, Google Places) se capturarem dado de pessoa.
  - [ ] Transferência internacional: algum parceiro processa/armazena fora do
        Brasil? Declarar a transferência e a salvaguarda (art. 33 da LGPD).
  - [ ] CAF/biometria: se houver dado biométrico (sensível), revisar base legal
        e necessidade de consentimento específico e destacado.
  - [ ] Encarregado (DPO): incluir contato e como exercer os direitos do titular.
  - [ ] Retenção: alinhar prazos de guarda e finalidade ao restante da política.
  - [ ] Seção 11 (eventos anônimos de uso, 0067): conferir base legal
        (legítimo interesse, art. 7º IX) e se o vínculo ao usuário logado
        (usuario_id) exige menção específica.
  - [ ] Coerência com os Termos de Uso (que citam Asaas/ZapSign) e o disclaimer
        "conecta, documenta e registra — não é locador, fiador,
        garantidor nem executora".
  - [ ] Provedor de verificação de identidade: entra na tabela só quando contratado pela LTDA (transferência internacional: pauta da Dra. Beatriz).
*/

/** Suboperadores (LGPD) — fonte ÚNICA dos parceiros que tratam dados em nosso
 *  nome. Atualizar aqui quando um fornecedor entra/sai (não espalhar nomes). */
const SUBPROCESSORS = [
  {
    name: "Asaas",
    purpose:
      `Cobrança da taxa de serviço do proprietário, ${VEZES_DA_TAXA_TEXTO}; o aluguel é pago pelo morador direto ao proprietário, fora da plataforma`,
    data: "Nome, CPF/CNPJ, dados de contato e dados da transação",
  },
  {
    name: "ZapSign",
    purpose: "Geração e assinatura eletrônica do contrato de locação",
    data: "Nome, CPF, e-mail e dados do contrato",
  },
] as const;

export default function PrivacyPage() {
  return (
    // E84: página própria na moldura dos mockups (índice + "Ficou alguma dúvida?"); o texto é o mesmo de antes.
    <PaginaLegal titulo="Política de Privacidade" linhaData="Última atualização: 17 de dezembro de 2026 · LGPD (Lei 13.709/2018)">
      <div className="space-y-8">
        <Section title="1. Quem somos">
          O Viva Nomads é uma plataforma que conecta proprietários e moradores para locação
          de média duração (30 a 180 dias). Esta política explica como tratamos os dados
          pessoais coletados no uso da plataforma.
        </Section>

        <Section title="2. Dados que coletamos">
          Dados de cadastro (nome, e-mail, telefone), perfil (proprietário/morador, tipo PF/PJ),
          dados de imóveis e anúncios, mensagens trocadas na plataforma e, quando você opta pela
          verificação (quando disponível), o resultado da análise. Pagamentos são processados
          por parceiros (ver <strong>Suboperadores</strong>, abaixo) — não armazenamos dados
          completos de cartão.
        </Section>

        <Section title="3. Como usamos">
          Para operar a plataforma: criar e exibir anúncios, conectar as partes, gerar contrato, cobrar a taxa de serviço e os serviços opcionais e enviar
          notificações (e-mail/WhatsApp) sobre sua conta e negociações.
        </Section>

        <Section title="4. Compartilhamento">
          Compartilhamos apenas o necessário com nossos suboperadores (relacionados na seção
          abaixo) e entre as partes de uma negociação — de forma assimétrica e controlada. O
          proprietário não vê dados sensíveis do morador antes do aceite. Após o aceite, aparece a identidade (nome e foto);{" "}
          {CONTATO_NUNCA_TROCADO}, e a conversa segue toda pela plataforma. {TEXTO_ENDERECO_EXATO}
        </Section>

        {/* 5. Suboperadores — tabela única (com quem compartilhamos) */}
        <section>
          <h2 id={ancoraDaSecao("5.")} className="scroll-mt-24 font-title text-xl font-semibold text-ink">
            5. Suboperadores (com quem compartilhamos seus dados)
          </h2>
          <p className="mt-2 leading-relaxed text-muted">
            Para operar a plataforma, o Viva Nomads conta com empresas parceiras que tratam dados
            pessoais <strong>em nosso nome e sob nossas instruções</strong> (suboperadores),
            conforme a LGPD (Lei nº 13.709/2018). Compartilhamos apenas os dados estritamente
            necessários a cada finalidade.
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-sage-200">
                  <th className="py-2 pr-4 font-semibold text-ink">Parceiro</th>
                  <th className="py-2 pr-4 font-semibold text-ink">Para que usamos</th>
                  <th className="py-2 font-semibold text-ink">Dados compartilhados</th>
                </tr>
              </thead>
              <tbody>
                {SUBPROCESSORS.map((s) => (
                  <tr key={s.name} className="border-b border-sage-100 align-top">
                    <td className="py-3 pr-4 font-medium text-ink">{s.name}</td>
                    <td className="py-3 pr-4 text-muted">{s.purpose}</td>
                    <td className="py-3 text-muted">{s.data}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-muted">
            Esta lista é atualizada sempre que um parceiro entra ou sai da operação; a versão
            vigente está sempre disponível nesta página.
          </p>
        </section>

        <Section title="6. Geração de texto por IA">
          Ao usar o gerador opcional de título e descrição do anúncio, enviamos a um provedor de
          inteligência artificial apenas os <strong>dados do imóvel</strong> (tipo, região,
          cômodos, área e comodidades) para redigir o texto. <strong>Não enviamos seu contato, o
          endereço exato nem dados pessoais.</strong> O texto sugerido pode ser editado e é de
          responsabilidade do proprietário revisá-lo antes de publicar.
        </Section>

        <Section title="7. Verificação de identidade do morador (em breve)">
          A verificação de identidade <strong>ainda não está disponível</strong>. Quando estiver,
          tratará identidade, documento e prova de vida, com o resultado apresentado ao
          proprietário como análise informativa; os dados brutos sensíveis ficarão restritos e não
          serão expostos a terceiros sem necessidade. Esta seção será atualizada antes do início.
        </Section>

        <Section title="8. Seus direitos (LGPD)">
          Você pode solicitar acesso, correção, portabilidade, anonimização ou exclusão dos seus
          dados, além de revogar consentimentos. Para exercer, fale conosco pelos canais
          oficiais da plataforma.{" "}
          {/* A24 (texto fechado pelo coordenador, 16/12): o que a exclusão apaga e o que a lei obriga a guardar. */}
          {TEXTO_EXCLUSAO_CONTA} Para excluir, use a página{" "}
          <Link href="/excluir-conta" className="font-medium text-forest underline">
            Excluir conta
          </Link>
          .
        </Section>

        <Section title="9. Segurança e retenção">
          Adotamos medidas técnicas e organizacionais para proteger seus dados, que são retidos
          pelo tempo necessário às finalidades acima e às obrigações legais.
        </Section>

        <Section title="10. Cookies">
          Usamos cookies essenciais para autenticação e funcionamento, e cookies de análise para
          melhorar o produto. Você pode gerenciá-los no seu navegador.
        </Section>

        <Section title="11. Dados de uso da navegação">
          Para melhorar o serviço, registramos de forma <strong>anônima</strong> algumas ações no
          site e no app — por exemplo, uma busca, a abertura de um anúncio, um favorito ou o envio
          de uma candidatura — com a cidade, o imóvel envolvido, a origem da visita (como um link
          do Instagram ou do Google, guardada por 30 dias em um cookie) e se o acesso foi pelo
          site ou pelo app. <strong>Não guardamos seu IP, e-mail, nome nem o que você digita.</strong>{" "}
          Quem não está logado é contado por um código que muda todo dia e não identifica a pessoa.
          Esses registros só aparecem para a equipe em números agregados e são apagados após 18
          meses.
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
