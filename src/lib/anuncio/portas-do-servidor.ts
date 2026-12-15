/*
  As portas da publicação que só o servidor conhece e que o editor do anúncio não muda na própria tela. O editor julga
  os fatos que vê (fotos, título, preço…) ao vivo; estas vêm de fatosDosImoveis (prontidao-servidor.ts), as mesmas que a
  barreira do Publicar lê. Sem elas, o editor dizia "100% · Pronto para publicar" e só depois do clique o servidor dizia
  o que faltava (item da Pista 3 no #4692, classe do Z-080: a superfície conta a porta antes do clique).
   - matrícula atualizada (E633): porta com a chave MATRICULA_OBRIGATORIA ligada, melhoria com ela desligada;
   - foto repetida à espera da conferência da equipe (E640 b);
   - devolução de caução em atraso do dono (E637, atrás de CAUCAO_PRAZOS_ATIVA).
  O padrão mínimo (confortoFaltam) fica de fora: o editor o confirma na própria tela e o valor do servidor ficaria velho.
  Ausente no servidor = ausente aqui (o publicado não tem o item). PURO.
*/
import type { FatosAnuncio } from "./prontidao.ts";

export type PortasDoServidor = Pick<FatosAnuncio, "matriculaObrigatoria" | "matriculaEnviada" | "fotoRepetidaAberta" | "caucaoDevolucaoPendente">;

export function portasDoServidor(fatos: FatosAnuncio | null | undefined): PortasDoServidor {
  if (!fatos) return {};
  const p: PortasDoServidor = {};
  // Defeito 1 da prova ao vivo (Gerente, 15/12): a matrícula entra como o servidor a conta — porta com a chave
  // MATRICULA_OBRIGATORIA ligada, melhoria com ela desligada (contrato E633). Antes só entrava com a chave ligada, e ao
  // vivo (chave desligada) o editor não a mostrava em lado nenhum.
  // Só quando o servidor a leu para este anúncio (o publicado não tem matriculaEnviada → nenhum item).
  if (fatos.matriculaEnviada !== undefined) {
    p.matriculaObrigatoria = fatos.matriculaObrigatoria === true;
    p.matriculaEnviada = fatos.matriculaEnviada;
  }
  if (fatos.fotoRepetidaAberta !== undefined) p.fotoRepetidaAberta = fatos.fotoRepetidaAberta;
  if (fatos.caucaoDevolucaoPendente !== undefined) p.caucaoDevolucaoPendente = fatos.caucaoDevolucaoPendente;
  return p;
}
