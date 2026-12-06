"use client";

import { useState } from "react";
import { removePropertyPhoto, uploadPropertyPhoto } from "@/lib/data/storage";
import { useAuthStore } from "@/lib/store";
import { enviarFotos } from "@/lib/fotos/enviar";
import { MAX_FOTOS_POR_ANUNCIO } from "@/lib/fotos/qualidade";
import { conferirFotos } from "@/lib/fotos/conferir-cliente";
import { confirmarConteudo } from "@/lib/fotos/conteudo";
import { comPrincipalBoa, type PhotoItem } from "@/components/photo-uploader";
import { erroDoEnvio, moverFoto, removerDaLista, usarComoCapa } from "@/lib/cadastro-v2/fotos";

/**
 * Cadastro v2 (E1328), etapa D — Passo 2: o envio de verdade por trás da FotosVista. O mesmo caminho do PhotoUploader
 * (prompt 20: enviarFotos trata EXIF/GPS, tamanho, exposição e avisos; E133: conferirFotos "é do imóvel?"; a 1ª foto boa
 * fica na capa), sem a galeria antiga: a tela é a do protótipo. O PhotoUploader segue igual no editor do anúncio.
 */
export function useEnvioFotos(p: { fotos: PhotoItem[]; aoMudar: (f: PhotoItem[]) => void; aoProgresso?: (x: { feitas: number; total: number } | null) => void }) {
  const ownerId = useAuthStore((s) => s.user?.id);
  const [progresso, setProgresso] = useState<{ feitas: number; total: number } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [conferindo, setConferindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(arquivos: FileList | File[] | null) {
    const lista = arquivos ? Array.from(arquivos) : [];
    if (lista.length === 0) return;
    setErro(null);
    setEnviando(true);
    try {
      const r = await enviarFotos(lista, {
        atuais: p.fotos,
        max: MAX_FOTOS_POR_ANUNCIO,
        ownerId,
        tratar: true,
        uploader: uploadPropertyPhoto,
        aoProgresso: (feitas, total) => {
          setProgresso({ feitas, total });
          p.aoProgresso?.({ feitas, total });
        },
      });
      let novas: PhotoItem[] = r.novas;
      if (novas.length) {
        setConferindo(true);
        const urls = novas.map((n) => (n.url && !n.url.startsWith("blob:") ? n.url : ""));
        const res = await conferirFotos(urls.filter(Boolean)).catch(() => []);
        let k = 0;
        novas = novas.map((n, i) => (urls[i] ? { ...n, conteudo: res[k++] ?? null } : n));
        setConferindo(false);
      }
      p.aoMudar(comPrincipalBoa([...p.fotos, ...novas]));
      setErro(erroDoEnvio(r.erro));
    } finally {
      setEnviando(false);
      setConferindo(false);
      setProgresso(null);
      p.aoProgresso?.(null);
    }
  }

  async function remover(id: string) {
    const foto = p.fotos.find((x) => x.id === id);
    p.aoMudar(removerDaLista(p.fotos, id));
    if (foto) await removePropertyPhoto(foto.path);
  }

  /** E133: o dono confirma expressamente que a foto sinalizada é do imóvel (data gravada no rascunho). */
  function confirmar(id: string) {
    p.aoMudar(p.fotos.map((x) => (x.id === id && x.conteudo ? { ...x, conteudo: confirmarConteudo(x.conteudo) } : x)));
  }

  /** O texto do botão durante o envio (o mesmo do PhotoUploader); fora do envio, o do protótipo. */
  const textoBotao = !enviando ? undefined : conferindo ? "Conferindo as fotos…" : progresso ? `Enviando ${Math.min(progresso.feitas + 1, progresso.total)} de ${progresso.total}…` : "Enviando...";

  return {
    enviando,
    erro,
    textoBotao,
    enviar,
    remover,
    confirmar,
    mover: (de: number, para: number) => p.aoMudar(moverFoto(p.fotos, de, para)),
    capa: (id: string) => p.aoMudar(usarComoCapa(p.fotos, id)),
  };
}
