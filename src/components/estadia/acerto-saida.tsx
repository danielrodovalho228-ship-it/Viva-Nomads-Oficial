import Link from "@/components/ui/link";
import { EST } from "@/lib/estadia/tela5-estilo";
import { E6 } from "@/lib/estadia/tela6-estilo";
import type { VistaDoAcerto } from "@/lib/estadia/acerto-de-saida";
import { TEXTOS_ACERTO } from "@/lib/estadia/acerto-de-saida";

/*
  Check-in, tela 6 (Acerto de saída), fiel ao mockup. Só mostra a vista pura (vistaDoAcerto): a conta da caução com cada
  desconto que tem as provas, o total a devolver da casa, a devolução como está gravada, o termo emitido e a avaliação.
  Nenhum botão mexe em dinheiro: a Viva só registra.
*/
/** No protótipo do laboratório as ligações não navegam (o mesmo desenho, sem destino). */
function Ligacao({ prototipo, href, className, children, testId }: { prototipo: boolean; href: string; className: string; children: React.ReactNode; testId: string }) {
  return prototipo ? (
    <span className={className} data-testid={testId}>
      {children}
    </span>
  ) : (
    <Link href={href} className={className} data-testid={testId}>
      {children}
    </Link>
  );
}

export function AcertoSaida({ vista, voltarHref, prototipo = false }: { vista: VistaDoAcerto; voltarHref: string; prototipo?: boolean }) {
  const aceita = vista.selo === "Vistoria de saída aceita pelos dois lados";
  return (
    <div className={EST.raiz} data-testid="acerto">
      <Ligacao prototipo={prototipo} href={voltarHref} className={EST.voltar} testId="acerto-voltar">
        ← Voltar
      </Ligacao>
      <h1 className={EST.titulo}>{vista.titulo}</h1>
      <p className={EST.contexto} data-testid="acerto-contexto">
        {vista.contexto}
      </p>
      {vista.selo && (
        <span className={aceita ? E6.seloAceito : E6.selo} data-testid="acerto-selo">
          {vista.selo}
        </span>
      )}
      <div className={E6.duas}>
        <section className={E6.cartao} data-testid="acerto-conta">
          <h2 className={EST.secao}>{TEXTOS_ACERTO.conta}</h2>
          {vista.conta ? (
            <>
              {vista.conta.linhas.map((l) => (
                <div key={l.rotulo} className={E6.linha}>
                  <b className={E6.forte}>{l.rotulo}</b>
                  <span>{l.valor}</span>
                </div>
              ))}
              {vista.conta.descontos.map((d, i) => (
                <div key={`${d.rotulo}-${i}`} className={E6.linha} data-testid="acerto-desconto">
                  <b className={E6.forte}>{d.rotulo}</b>
                  <span>{d.valor}</span>
                </div>
              ))}
              <p className={E6.nota}>{vista.conta.nota}</p>
              <div className={E6.linhaFinal} data-testid="acerto-total">
                <b className={E6.forte}>{vista.conta.total.rotulo}</b>
                <span>
                  <b className={E6.forte}>{vista.conta.total.valor}</b>
                </span>
              </div>
            </>
          ) : (
            <p className={EST.texto}>{TEXTOS_ACERTO.semConta}</p>
          )}
        </section>
        <section className={E6.cartao} data-testid="acerto-devolucao">
          <h2 className={EST.secao}>{vista.devolucao.titulo}</h2>
          <p className={EST.texto} data-testid="acerto-devolucao-texto">
            {vista.devolucao.texto}
          </p>
          <h2 className={`${EST.secao} ${E6.secaoSeguinte}`}>{vista.termo.titulo}</h2>
          <p className={EST.texto}>{vista.termo.texto}</p>
          {vista.termo.link &&
            (prototipo ? (
              <span className={E6.verTermo} data-testid="acerto-termo">
                {vista.termo.link.rotulo}
              </span>
            ) : (
              <a href={vista.termo.link.href} className={E6.verTermo} data-testid="acerto-termo">
                {vista.termo.link.rotulo}
              </a>
            ))}
        </section>
      </div>
      <Ligacao prototipo={prototipo} href={vista.avaliar.href} className={EST.enviar} testId="acerto-avaliar">
        {vista.avaliar.rotulo}
      </Ligacao>
      <p className={EST.rodape} data-testid="acerto-rodape">
        {vista.rodape}
      </p>
    </div>
  );
}
