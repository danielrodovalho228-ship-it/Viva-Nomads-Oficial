"use client";

import { useState } from "react";
import type { ModoDoMenu } from "@/config/menu-por-papel";
import { seletorDeModo, type ContaDoMenu } from "@/lib/menu-unico/menu-unico";
import { SeletorDeModoDoMenu } from "@/components/menu-unico/seletor-de-modo";
import type { AguardandoPorPapel } from "@/lib/perfil/reputacao-do-modo";

/** O seletor REAL num painel de 322 px (a largura do painel do mockup A). O toque troca o modo aqui mesmo (sem servidor). */
/** `aguardando` (laboratório): os números que o sino daria, para ver o ponto do papel inativo. */
/**
 * Item 31 (prova ao vivo de 18/12): `avaliador` dá a conta parceira (os três papéis, ou morador + avaliador sem imóvel) e
 * `largura` põe o painel na largura REAL da casca (308 no celular, 330 no computador — casca-estilo.ts), para a trava de
 * que a pílula cabe o nome inteiro de cada papel (t9625). Sem `largura`, os 322 px do mockup A (a trava t2512).
 */
export function PrototipoSeletorDeModo({
  modoInicial,
  dono,
  avaliador = false,
  largura = 322,
  aguardando,
}: {
  modoInicial: ModoDoMenu;
  dono: boolean;
  avaliador?: boolean;
  largura?: number;
  aguardando?: AguardandoPorPapel;
}) {
  const pode = (m: ModoDoMenu) => m === "morador" || (m === "proprietario" && dono) || (m === "parceiro" && avaliador);
  const [modo, setModo] = useState<ModoDoMenu>(pode(modoInicial) ? modoInicial : "morador");
  const conta: ContaDoMenu = { morador: true, proprietario: dono, avaliador, equipe: false, estadiaAtiva: false, imoveisAtivos: dono ? 4 : 0, indicacoes: false, modo };
  return (
    <div className="min-h-screen bg-white">
      <div className="bg-white pt-px" style={{ width: largura }} data-testid="prototipo-seletor-painel">
        <SeletorDeModoDoMenu seletor={seletorDeModo(conta, modo, aguardando)} trocar={setModo} />
      </div>
    </div>
  );
}
