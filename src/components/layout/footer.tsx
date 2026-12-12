import Link from "next/link";
import { PROMESSA_ESTADIA } from "@/config/textos-regulados";
import { Logo } from "@/components/ui/logo";
import { CITIES } from "@/lib/constants";
import { SUPORTE_EMAIL } from "@/lib/site";
import { RedesOficiais } from "@/components/layout/redes-oficiais";
import { PRECOS_VISIVEL } from "@/config/precos-visivel";
import { EntrarNoRodape } from "@/components/layout/entrar-no-rodape";
import { HREF_FALE_COM_A_VIVA } from "@/lib/ajuda/rotas";
import { RODAPE_ASSISTENTE } from "@/config/atendimento";
import { prefetchDoLink } from "@/lib/auth/pedido-novo-no-painel";

export function Footer() {
  return (
    <footer className="mt-auto bg-night vn-rodape text-white/70">
      <div className="container-page grid gap-12 py-16 md:grid-cols-4">
        <div className="md:col-span-1">
          <Logo href="/" light />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/60">
            Imóveis mobiliados para profissionais em transição. {PROMESSA_ESTADIA}.
            Contrato de verdade, conversa registrada e custos organizados.
          </p>
          {/* E994: a 1280 px a coluna tem ~264 px e a frase ~261 px — cabia por 3 px e quebrava em duas no navegador do
              GitHub. A partir de xl ela não quebra (sobra o vão de 48 px da grade); abaixo, a coluna é estreita e quebra. */}
          <p className="mt-4 text-sm text-white/60 xl:whitespace-nowrap">
            Suporte:{" "}
            <a href={`mailto:${SUPORTE_EMAIL}`} className="font-semibold text-white/80 hover:text-white">
              {SUPORTE_EMAIL}
            </a>
          </p>
          {/* E990 (coordenador, 10/12, ORDEM-DUET-2253): a linha da assistente volta, só "Assistente Viva" (sem prazo em horas). */}
          <p className="mt-1 text-xs text-white/50" data-testid="rodape-assistente">
            {RODAPE_ASSISTENTE}
          </p>
          {/* Redes oficiais (src/config/redes.ts — Prompt 35A, item 4). */}
          <RedesOficiais className="mt-4" linkClassName="text-white/70 transition-colors hover:text-white" />
        </div>

        <FooterCol title="Plataforma">
          <FooterLink href="/buscar">Buscar imóveis</FooterLink>
          {/* MS-1/PUBLICO-A: o que saiu do topo público (Publicar pedido, Como funciona, Preços) mora aqui. */}
          <FooterLink href="/pedidos/novo">Publicar pedido</FooterLink>
          <FooterLink href="/como-funciona">Como funciona</FooterLink>
          <FooterLink href="/para-proprietarios">Para proprietários</FooterLink>
          <FooterLink href="/empresas">Para empresas</FooterLink>
          {/* E1368 (Daniel, 09/12): os parceiros de serviços saem do site público; fica a entrada do avaliador. */}
          <FooterLink href="/parceiros/avaliadores">Ser avaliador</FooterLink>
          {/* E555: o rodapé leva a /planos (a página de planos e taxas). */}
          {PRECOS_VISIVEL && <FooterLink href="/planos">Preços</FooterLink>}
          <FooterLink href="/seguranca">Sua segurança</FooterLink>
          <FooterLink href="/ajuda">Central de Ajuda</FooterLink>
          {/* E851: o contato vigente e a página institucional. */}
          <FooterLink href={HREF_FALE_COM_A_VIVA}>Fale com a Viva</FooterLink>
          <FooterLink href="/sobre">Sobre a Viva</FooterLink>
          <FooterLink href="/guias">Guias</FooterLink>
        </FooterCol>

        <FooterCol title="Cidades">
          {CITIES.map((c) => (
            <FooterLink key={c.slug} href={`/cidades/${c.slug}`}>
              {`Imóveis em ${c.name}`}
            </FooterLink>
          ))}
        </FooterCol>

        {/* L-074: "Documentos" (Termos e Privacidade, como na /ajuda) fica na mesma coluna, abaixo de "Conta". */}
        <div className="grid content-start gap-12 md:gap-8">
          <FooterCol title="Conta">
            {/* E467: "Entrar ou cadastrar" só para quem não está logado (lê a sessão no navegador). */}
            <EntrarNoRodape />
            {/* L-072: "Anunciar meu imóvel" leva sempre ao cadastro (sem login, a entrada explica o motivo). */}
            <FooterLink href="/dashboard/imoveis/novo">Anunciar meu imóvel</FooterLink>
            <FooterLink href="/dashboard">Meu painel</FooterLink>
            <FooterLink href="/excluir-conta">Excluir conta</FooterLink>
          </FooterCol>
          <FooterCol title="Documentos">
            <FooterLink href="/termos">Termos de Uso</FooterLink>
            <FooterLink href="/privacidade">Privacidade</FooterLink>
          </FooterCol>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-page flex flex-col items-center justify-between gap-2 py-6 text-xs text-white/50 md:flex-row">
          {/* E369 (02/11): cada frase é UM texto só — em nós separados, leitores de texto liam "emUberlândia" e "©2026Viva". */}
          <p>{`© ${new Date().getFullYear()} Viva Nomads · Estadias de 30 a 180 dias`}</p>
          <p>A plataforma conecta proprietários e moradores — não é parte do contrato.</p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      {/* QA do Prompt 40: título de coluna 14/600, capitalização normal, sem caixa alta nem tracking largo.
          A cor é a tinta do rodapé (branco): o #222 some sobre o fundo #0A0A0A (contraste ~1,2:1). */}
      <h2 className="mb-4 text-sm font-semibold text-white">
        {title}
      </h2>
      {/* Passada de celular (31/10): no celular cada link é um alvo de toque de 44 px (antes 17 px, a 10 px um do outro);
          no computador fica como era. */}
      <ul className="text-sm md:space-y-3">{children}</ul>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      {/* Pedido pendurado (Pista 3): o destino que o proxy redireciona com sessão (/pedidos/novo, E1391 D4) não pré-carrega. */}
      <Link href={href} prefetch={prefetchDoLink(href)} className="inline-flex min-h-11 items-center text-white/60 transition-colors hover:text-white md:inline md:min-h-0">
        {children}
      </Link>
    </li>
  );
}
