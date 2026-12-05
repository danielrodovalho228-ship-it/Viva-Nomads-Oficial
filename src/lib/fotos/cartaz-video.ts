/**
 * H25 (auditoria Hallmark, 05/12): o cartaz (poster) do vídeo enviado pelo dono é a capa do anúncio (a 1ª foto), no
 * endereço otimizado da foto — nunca a caixa preta antes do 1º quadro. Largura 540 (16:9): o candidato 2x do otimizador
 * sai a 1080 px, o bastante para a caixa (no máximo 768 px) sem baixar a foto inteira.
 * No erro (o otimizador recusa a foto, ou devolve vazio), o cartaz é a capa crua — nunca vazio (delta da mordida, V8).
 * O gerador entra por parâmetro (no componente, o getImageProps do next/image) para a trava provar o valor (V3).
 */
export type GerarPropsImagem = (opcoes: { src: string; alt: string; width: number; height: number }) => { props: { src?: string } };

export function cartazDoVideo(capa: string | undefined, gerar: GerarPropsImagem): string | undefined {
  if (!capa) return undefined;
  try {
    return gerar({ src: capa, alt: "", width: 540, height: 304 }).props.src || capa;
  } catch {
    return capa;
  }
}
