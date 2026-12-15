/*
  As portas da publicação que só o servidor conhece e que o editor do anúncio não muda na própria tela. O editor julga
  os fatos que vê (fotos, título, preço…) ao vivo; estas vêm de fatosDosImoveis (prontidao-servidor.ts), as mesmas que a
  barreira do Publicar lê. Sem elas, o editor dizia "100% · Pronto para publicar" e só depois do clique o servidor dizia
  o que faltava (item da Pista 3 no #4692, classe do Z-080: a superfície conta a porta antes do clique).
   - matrícula atualizada (E633), só com a chave MATRICULA_OBRIGATORIA ligada; enviada ou não;
   - foto repetida à espera da conferência da equipe (E640 b);
   - devolução de caução em atraso do dono (E637, atrás de CAUCAO_PRAZOS_ATIVA).
  O padrão mínimo (confortoFaltam) fica de fora por ora: confirma-se na página à parte /dashboard/imoveis/[id]/conforto,
  não no editor; se entra aqui é decisão do Gerente, pendente desde a ronda de 15/12.
  Ausente no servidor = ausente aqui (o publicado não tem o item). PURO.
*/
import type { FatosAnuncio } from "./prontidao.ts";

export type PortasDoServidor = Pick<FatosAnuncio, "matriculaObrigatoria" | "matriculaEnviada" | "fotoRepetidaAberta" | "caucaoDevolucaoPendente">;

export function portasDoServidor(fatos: FatosAnuncio | null | undefined): PortasDoServidor {
  if (!fatos) return {};
  const p: PortasDoServidor = {};
  // A matrícula só entra quando é porta (chave MATRICULA_OBRIGATORIA ligada). Com a chave desligada o servidor também a
  // manda como item opcional, que o editor nunca mostrou: fica de fora, para nada mudar em produção.
  if (fatos.matriculaObrigatoria === true) {
    p.matriculaObrigatoria = true;
    if (fatos.matriculaEnviada !== undefined) p.matriculaEnviada = fatos.matriculaEnviada;
  }
  if (fatos.fotoRepetidaAberta !== undefined) p.fotoRepetidaAberta = fatos.fotoRepetidaAberta;
  if (fatos.caucaoDevolucaoPendente !== undefined) p.caucaoDevolucaoPendente = fatos.caucaoDevolucaoPendente;
  return p;
}
