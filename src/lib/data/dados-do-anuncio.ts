import "server-only";
import { listProperties } from "@/lib/data/properties";
import { isExemplo } from "@/lib/demo-listing";
import { donoEhContaTeste } from "@/lib/data/dono-conta-teste";
import { haImovelReal } from "@/lib/busca/exemplos-e-pedido";
import { documentoDoImovelParaSelo, getPerfilProprietario } from "@/lib/data/perfil-proprietario";
import { quantosDestaques } from "@/lib/home-imagens";
import { outrosImoveis } from "@/lib/anuncio/outros-imoveis";
import { exibicao59DoImovel } from "@/lib/data/exibicao-59";
import { exibicaoDoExemplo } from "@/lib/niveis/nivel-exemplo";
import { estruturaPublicaDoImovel } from "@/lib/data/estrutura-publica";
import { autoresDasAvaliacoes } from "@/lib/data/avaliacoes-autores";
import { linkDeVideoAprovado } from "@/lib/data/video-link";
import type { Property } from "@/lib/types";

/*
  Os dados da página do anúncio, numa função só, lida pela página de hoje (/imoveis/[id]) e pela página nova
  (/anuncio-novo/[id], ordem do coordenador de 17/12, fatia 3). A leitura veio da page.tsx de hoje, tal e qual.
  SEM SESSÃO: todas as funções lidas usam o cliente anónimo ou o de serviço, por isso a rota nova, estática e em cache,
  pode chamá-la (pagina-nova.test.ts e pagina-nova-fatia3.test.ts prendem isto).
  Como hoje, acerta o anúncio recebido: tira o vídeo cujo link a equipe ainda não aprovou e junta às avaliações a cidade
  e o "na Viva desde" de quem avaliou.
*/
export async function dadosDoAnuncio(property: Property) {
  const [similares, proprietario, exibicao59, autores, linkAprovado, estrutura, donoTeste, documentoImovel] = await Promise.all([
    listProperties(),
    // Exemplo nunca busca perfil (continua "Proprietário (exemplo)", sem números).
    isExemplo(property) ? Promise.resolve(null) : getPerfilProprietario(property.ownerId),
    // Prompt 59-A: padrão mínimo e taxa de manutenção — exemplo nunca mostra (nada disso existe para ele).
    // E620: o exemplo mostra o MESMO nível do cartão (graduado pelo motor em properties.ts), sem dado de banco.
    isExemplo(property) ? Promise.resolve(exibicaoDoExemplo(property)) : exibicao59DoImovel(property.id, property.ownerId),
    // Prompt 61-A: cidade e "na Viva desde" de quem avaliou (só avaliações reais publicadas).
    isExemplo(property) || !property.reviews?.length ? Promise.resolve(new Map()) : autoresDasAvaliacoes(property.id),
    // E133 (d): link do YouTube/Vimeo só aparece como tour depois que a equipe aprovou ESTE link.
    isExemplo(property) || !property.videoUrl ? Promise.resolve(true) : linkDeVideoAprovado(property.id, property.videoUrl),
    // E225-A: a estrutura informada pelo proprietário (leitura pública só de anúncio ativo).
    isExemplo(property) ? Promise.resolve(null) : estruturaPublicaDoImovel(property.id),
    // E786: anúncio de CONTA DE TESTE (sem a marca no título) também leva a faixa de teste (regra do E131).
    isExemplo(property) ? Promise.resolve(false) : donoEhContaTeste(property.ownerId),
    // E1499: o documento vigente aprovado deste imóvel (tipo lido e data) para a frase do selo; exemplo nunca.
    isExemplo(property) ? Promise.resolve(null) : documentoDoImovelParaSelo(property.id),
  ]);
  if (!linkAprovado) property.videoUrl = undefined;
  if (autores.size && property.reviews) property.reviews = property.reviews.map((r) => (r.id && autores.has(r.id) ? { ...r, ...autores.get(r.id) } : r));
  // E1294: há imóvel real publicado (o próprio anúncio conta)? Sem nenhum, o exemplo não oferece "Ver imóveis reais".
  const haReal = haImovelReal(similares, (p) => isExemplo(p.id));
  // E1454 fatia 1: "Outros imóveis em {cidade}" — os da mesma cidade primeiro; sem nenhum, os outros da Viva.
  // Imóveis parecidos em grade par (Prompt 40): 4, ou 2 (a mesma conta dos destaques da home).
  const { titulo: tituloOutros, imoveis: outros } = outrosImoveis(similares, property);
  const similar = outros.slice(0, quantosDestaques(outros.length));
  return { similar, tituloOutros, proprietario, exibicao59, estrutura, donoTeste, documentoImovel, haReal };
}

export type DadosDoAnuncio = Awaited<ReturnType<typeof dadosDoAnuncio>>;
