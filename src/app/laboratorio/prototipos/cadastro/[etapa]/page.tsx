import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { emProducaoVercel } from "@/lib/test-guard";
import { Moldura } from "@/components/cadastro-v2/moldura";
import { EtapaDetalhes, EtapaEndereco, EtapaFotos, EtapaTipo } from "@/components/cadastro-v2/etapas-1-4";
import { EtapaComodidades } from "@/components/cadastro-v2/etapa-comodidades";
import { EtapaDisponibilidade, EtapaPreco, EtapaRegras, EtapaRevisao, EtapaTitulo } from "@/components/cadastro-v2/etapas-6-10";
import { TOTAL_ETAPAS, estadoValido, rotaDoPrototipo, etapaValida, parteValida, pendenciasDoEnsaio, rascunhoDoEstado, totalDePendencias } from "@/lib/prototipos/cadastro/fixtures";
import { AJUDA, COMODIDADES, ERRO_DA_ETAPA, PERGUNTA, REVISAO } from "@/lib/prototipos/cadastro/textos";

// O protótipo nunca é indexado nem exposto por engano.
export const metadata: Metadata = { title: "Protótipo do cadastro", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * E1328 (Cadastro v2, etapa A) — o protótipo navegável das 10 etapas do assistente de cadastro, com os componentes e os
 * tokens da casa e os dados de ensaio (fixtures). As capturas dele são o mockup que o Daniel aprova; a tela real tem de
 * sair igual (trava de fidelidade, 0,5%). Só existe no laboratório e no ambiente de teste: em produção, 404.
 * Endereço: /laboratorio/prototipos/cadastro/[1..10]?estado=vazio|meio|pendencias|erro (Passo 5: &parte=1|2|3).
 */
export default async function PrototipoCadastro({
  params,
  searchParams,
}: {
  params: Promise<{ etapa: string }>;
  searchParams: Promise<{ estado?: string; parte?: string; escolha?: string }>;
}) {
  if (emProducaoVercel()) notFound();
  const [{ etapa }, sp] = await Promise.all([params, searchParams]);
  const n = etapaValida(etapa);
  if (!n) notFound();
  const estado = estadoValido(sp.estado);
  const parte = parteValida(sp.parte);
  const r = rascunhoDoEstado(estado);
  const pendencias = pendenciasDoEnsaio(r);
  const erroBase = estado === "erro" ? ERRO_DA_ETAPA[n].mensagem : null;
  const rota = (k: number, p?: number) => rotaDoPrototipo(k, estado, p);

  let continuar: string | null = n < TOTAL_ETAPAS ? rota(n + 1) : null;
  let voltar: string | null = n > 1 ? rota(n - 1) : null;
  if (n === 5) {
    continuar = parte < 3 ? rota(5, parte + 1) : rota(6);
    voltar = parte > 1 ? rota(5, parte - 1) : rota(4);
  }
  if (n === 6) voltar = rota(5, 3);

  const total = totalDePendencias(pendencias);
  const conteudo =
    n === 1 ? <EtapaTipo estado={estado} erro={erroBase} />
    : n === 2 ? <EtapaFotos estado={estado} erro={erroBase} />
    : n === 3 ? <EtapaEndereco estado={estado} erro={erroBase} />
    : n === 4 ? <EtapaDetalhes estado={estado} erro={erroBase} />
    : n === 5 ? <EtapaComodidades parte={parte} estado={estado} erro={erroBase} escolhaAberta={sp.escolha === "1"} />
    : n === 6 ? <EtapaRegras estado={estado} erro={erroBase} />
    : n === 7 ? <EtapaTitulo estado={estado} erro={erroBase} />
    : n === 8 ? <EtapaPreco estado={estado} erro={erroBase} />
    : n === 9 ? <EtapaDisponibilidade estado={estado} erro={erroBase} />
    : <EtapaRevisao estado={estado} erro={erroBase} pendencias={pendencias} />;

  return (
    <Moldura
      n={n}
      estado={estado}
      r={r}
      pendencias={pendencias}
      pergunta={PERGUNTA[n as keyof typeof PERGUNTA]}
      ajuda={AJUDA[n as keyof typeof AJUDA] ?? null}
      subtitulo={n === 5 ? COMODIDADES.parte(parte) : null}
      continuar={continuar}
      voltar={voltar}
      bloqueado={n === 3 && estado === "erro"}
      primarioFinal={n === 10 ? { rotulo: REVISAO.publicar, motivo: total > 0 ? REVISAO.publicarMotivo(total) : null } : null}
    >
      {conteudo}
    </Moldura>
  );
}
