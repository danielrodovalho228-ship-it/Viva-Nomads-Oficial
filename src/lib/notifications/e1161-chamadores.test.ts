/*
  E1161 — as travas estáticas dos chamadores do notify() (ESPEC-E1161; julgamento do coordenador, ORDEM-DUET-1738).
   R13 nenhum ficheiro de produto decide o e-mail pelo interruptor (notif_email) fora do notify(). As exceções têm nome:
       a leitura e a gravação da preferência na tela (canais-actions, pedidos-actions: getter/setter, buscas-salvas: a
       frase "o alerta vai por e-mail") — só a coluna sozinha, nunca junto do e-mail de quem recebe;
   R10 (condição 2, prova estática) o E1161 não muda o destinatário de nenhuma chamada dos chamadores que passam a dar sino
       (linha (c) da recontagem): o userId de cada notify() é o mesmo da main de06c78ba;
   R12 (E1260) o pedido de encerramento sem efeito e o arquivado não avisam ninguém: a regra nova não cria aviso.
  Roda: node --test src/lib/notifications/e1161-chamadores.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (f: string) => readFileSync(join(RAIZ, f), "utf8");

function produto(dir = join(RAIZ, "src")): string[] {
  const out: string[] = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) {
      if (/harness/.test(n)) continue;
      out.push(...produto(p));
    } else if (/\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n)) out.push(relative(RAIZ, p));
  }
  return out;
}

/** As leituras da preferência para MOSTRAR na tela (não decidem envio nenhum). */
const EXCECOES: Record<string, string[]> = {
  "src/lib/data/pedidos-actions.ts": ["notificacaoLigada(data?.notif_email)"],
  "src/lib/data/buscas-salvas-actions.ts": ["notificacaoLigada(perfil?.notif_email as boolean | null | undefined)"],
};


test("R13. nenhum chamador decide o e-mail pelo interruptor (notif_email) fora do notify()", () => {
  const achados: string[] = [];
  for (const f of produto()) {
    if (f === "src/lib/notifications/index.ts") continue;
    const s = fonteSemComentarios(readFileSync(join(RAIZ, f), "utf8"));
    if (/notif_email\s*[!=]==\s*false/.test(s)) achados.push(`${f}: compara notif_email`);
    for (const m of s.matchAll(/notificacaoLigada\([^)]*notif_email[^)]*\)/g)) if (!(EXCECOES[f] ?? []).includes(m[0])) achados.push(`${f}: ${m[0]}`);
    if (/\brecebeAvisoComum\b/.test(s)) achados.push(`${f}: recebeAvisoComum`);
    // Ler o interruptor junto com o e-mail de quem recebe é o sinal de quem decide o envio.
    for (const m of s.matchAll(/(["'`])([^"'`\n]*\bnotif_email\b[^"'`\n]*)\1/g)) if (m[2].trim() !== "notif_email" && !/canais-actions\.ts$/.test(f)) achados.push(`${f}: lê "${m[2]}"`);
  }
  assert.deepEqual(achados, []);
});

/** Os userId de cada notify({...}) de um ficheiro, pela ordem (só o nível de topo do objeto). */
function destinatarios(src: string): (string | null)[] {
  const out: (string | null)[] = [];
  const re = /\bnotify\(\{/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    let i = m.index + m[0].length;
    let d = 1;
    while (i < src.length && d > 0) {
      const c = src[i];
      if (c === "{") d++;
      else if (c === "}") d--;
      i++;
    }
    const corpo = src.slice(m.index + "notify({".length, i);
    let topo = "";
    let dd = 0;
    for (const c of corpo) {
      if ("{([".includes(c)) dd++;
      if ("})]".includes(c)) dd--;
      topo += dd === 0 || c === "\n" ? c : " ";
    }
    const u = /(?:^|[\s,{])userId(?:\s*:\s*([^,\n}]+?))?\s*(?:,|\n|$)/m.exec(topo);
    out.push(u ? (u[1] ?? "userId").trim() : null);
  }
  return out;
}

/** Os chamadores da linha (c) da recontagem e os userId de cada chamada na main de06c78ba. */
const DA_MAIN: Record<string, (string | null)[]> = {
  "src/app/api/cron/automacoes/route.ts": ["a.usuarioId"],
  "src/lib/atendimento/viva-servidor.ts": ["lead.owner_id as string"],
  "src/lib/data/pedidos-actions.ts": ["r.id ?? undefined", "userId", "donoId"],
  "src/lib/data/pedidos-admin.ts": ["pedido.inquilino_id as string", "inqId"],
  "src/lib/data/pedidos-compat.ts": ["par.dono_id"],
  "src/lib/data/propostas-actions.ts": ["quem", "destino", "p.owner_id", "p.tenant_id"],
  "src/lib/data/visitas-video-actions.ts": ["para"],
  "src/lib/estadia/lembrete-bloco-servidor.ts": ["c.tenant_id"],
  "src/lib/notifications/proativos-servidor.ts": ["usuarioId"],
  "src/lib/notifications/resumo-semanal-servidor.ts": ["usuarioId"],
  "src/lib/visitas/avisos-servidor.ts": ["para", "de", "para", "para"],
};

test("R10. nenhum destinatário muda: o userId de cada chamada da linha (c) é o da main de06c78ba", () => {
  for (const [f, esperado] of Object.entries(DA_MAIN)) assert.deepEqual(destinatarios(ler(f)), esperado, f);
});

test("R10. a extração dos destinatários lê o que deve (o próprio teste)", () => {
  assert.deepEqual(destinatarios(`notify({ event: "x", userId: a.b, body: (n) => ({ userId: 9 }) }); notify({ userId, x: 1 }); notify({ event: "y" })`), ["a.b", "userId", null]);
});

test("a fila dos proativos e o resumo semanal: e-mail cortado pelo interruptor conta como entregue (o sino chegou; sem reenvio)", () => {
  for (const f of ["src/lib/notifications/proativos-servidor.ts", "src/lib/notifications/resumo-semanal-servidor.ts"]) {
    const s = fonteSemComentarios(ler(f));
    assert.match(s, /if \(!r\.email && !r\.emailCortado\) \{/, `${f}: só volta à fila quando o e-mail não saiu E não foi cortado`);
    assert.doesNotMatch(s, /if \(!r\.email\) \{/, `${f}: o "não saiu" antigo reenviaria para sempre quem desligou o e-mail`);
  }
});

test("R12 (E1260). o pedido sem efeito e o arquivado não avisam ninguém", () => {
  const acoes = ler("src/lib/data/estadia-actions.ts");
  const semEfeito = /if \(r === "sem_efeito"\) \{([\s\S]*?)\n    \}/.exec(acoes);
  assert.ok(semEfeito, "o ramo do sem efeito existe");
  assert.doesNotMatch(semEfeito![1], /notify|gravarAviso|avisar/i, "o sem efeito não avisa");
  const cron = ler("src/app/api/cron/atendimento/route.ts");
  const arquivar = /arquivar_pedidos_encerramento_parados[\s\S]*?\);/.exec(cron);
  assert.ok(arquivar, "o arquivamento existe");
  assert.doesNotMatch(arquivar![0], /notify|gravarAviso/, "o arquivamento não avisa");
  const enc = ler("src/lib/estadia/encerramento-servidor.ts");
  assert.equal((enc.match(/\bnotify\(/g) ?? []).length, 1, "encerramento-servidor só avisa o cancelamento pela equipe");
  const eventos = ler("src/lib/notifications/eventos-email.ts");
  assert.doesNotMatch(eventos, /encerramento_(sem_efeito|arquivado)/, "não há evento de aviso para o sem efeito nem o arquivado");
});
