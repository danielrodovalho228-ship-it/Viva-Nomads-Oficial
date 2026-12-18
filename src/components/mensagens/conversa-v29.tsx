"use client";

/*
  §29 Mensagens, fatia 2 — a conversa nova (telas 7, 9 e 14 do mockup mensagens-sequencia-completa-celular-17-12).
  Desenha o topo (Voltar, nome, imóvel, a pílula do estado e o pino da estadia), o fio (bolhas, linhas do dia e cartões)
  e o campo de escrever. As regras e os textos vêm de lib/mensagens/conversa-v29.ts; as medidas do mockup, de
  conversa-v29-estilo.ts. Atrás da chave MENSAGENS_V29 (lab: /laboratorio/prototipos/mensagens/7, 9 e 14).
*/
import Link from "next/link";
import { cn } from "@/lib/utils";
import { EST_CONVERSA as E } from "@/lib/mensagens/conversa-v29-estilo";
import { TEXTOS_CONVERSA_V29, type ItemDoFio, type PinoV29 } from "@/lib/mensagens/conversa-v29";

export type { AcaoV29, ItemDoFio, PinoV29 } from "@/lib/mensagens/conversa-v29";

export function ConversaV29({
  nome,
  contexto,
  pilula,
  pino,
  itens,
  compositor,
  aoVoltar,
  valor,
  aoMudar,
  aoEnviar,
}: {
  nome: string;
  contexto: string;
  pilula?: string | null;
  pino?: PinoV29 | null;
  itens: readonly ItemDoFio[];
  compositor: { placeholder: string; desligado: boolean; nota: string | null };
  aoVoltar?: () => void;
  valor?: string;
  aoMudar?: (v: string) => void;
  aoEnviar?: () => void;
}) {
  return (
    <div className={E.moldura} data-testid="conversa-v29">
      <div className={E.topo}>
        <p className={E.voltarCaixa}>
          <button type="button" onClick={aoVoltar} className={E.voltar} data-testid="conversa-v29-voltar">
            {TEXTOS_CONVERSA_V29.voltar}
          </button>
        </p>
        <h1 className={E.titulo} data-testid="conversa-v29-nome">{nome}</h1>
        <p className={E.contexto} data-testid="conversa-v29-contexto">{contexto}</p>
        {pilula && <span className={E.pilula} data-testid="conversa-v29-pilula">{pilula}</span>}
        {pino && (
          <div className={E.pino} data-testid="conversa-v29-pino">
            <p className={E.pinoRotulo}>{pino.rotulo}</p>
            <b className={E.pinoLinha}>{pino.linha}</b>
            <p className={E.pinoTexto}>{pino.texto}</p>
            <Link href={pino.acao.href} className={E.pinoAcao} data-testid="conversa-v29-pino-acao">
              {pino.acao.rotulo}
            </Link>
          </div>
        )}
      </div>
      <div className={E.fio} data-testid="conversa-v29-fio">
        {itens.map((it) =>
          it.tipo === "bolha" ? (
            <div key={it.id} className={cn(E.bolha, it.lado === "minha" ? E.bolhaMinha : E.bolhaDele)} data-testid="conversa-v29-bolha" data-lado={it.lado}>
              {it.texto}
              {it.hora && <span className={E.bolhaHora} suppressHydrationWarning>{it.hora}</span>}
            </div>
          ) : it.tipo === "linha" ? (
            <p key={it.id} className={E.linha} data-testid="conversa-v29-linha">
              <span className={E.linhaTexto}>{it.texto}</span>
            </p>
          ) : (
            <div key={it.id} className={E.cartao} data-testid="conversa-v29-cartao">
              <p className={E.cartaoTitulo}>{it.titulo}</p>
              <p className={E.cartaoTexto}>{it.texto}</p>
              <Link href={it.acao.href} className={E.acao}>{it.acao.rotulo}</Link>
              {it.acaoSecundaria && <Link href={it.acaoSecundaria.href} className={E.acaoSecundaria}>{it.acaoSecundaria.rotulo}</Link>}
            </div>
          ),
        )}
      </div>
      <form
        className={E.compositor}
        onSubmit={(ev) => {
          ev.preventDefault();
          if (!compositor.desligado) aoEnviar?.();
        }}
      >
        <div className={E.caixa}>
          <input
            value={valor ?? ""}
            onChange={(ev) => aoMudar?.(ev.target.value)}
            placeholder={compositor.placeholder}
            aria-label={compositor.placeholder}
            disabled={compositor.desligado}
            className={E.campo}
            data-testid="conversa-v29-caixa"
          />
        </div>
        <button type="submit" disabled={compositor.desligado} aria-label="Enviar" className={E.enviar} data-testid="conversa-v29-enviar">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="#fff" aria-hidden>
            <path d="M3 11l18-7-7 18-2.5-7.5L3 11z" />
          </svg>
        </button>
      </form>
      {compositor.nota && <p className={E.nota} data-testid="conversa-v29-nota">{compositor.nota}</p>}
    </div>
  );
}
