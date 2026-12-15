/*
  Pista 3, mordida do #4755 (14/12/2026). O mutante U13 tirava do AvisoSemLeituraInicio a escrita da hora da releitura
  (sessionStorage.setItem(CHAVE_RELEITURA_INICIO, …)) e nenhum teste caía. Sem essa marca, cada carga nova — e cada
  carga monta o aviso de novo (key por carga) — volta a ler "nunca releu", decide "relendo" e pede outro router.refresh:
  um ciclo de releituras a cada 1,5 s enquanto a leitura falhar, e a faixa de erro nunca aparece. A trava exige que a
  marca seja escrita, com a hora de agora, antes de a releitura ser agendada, e só no ramo "relendo".
  Roda: node --test src/lib/painel/e4755-releitura-marca-a-aba-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const fonte = () => fonteSemComentarios(readFileSync(new URL("../../components/painel/reler-inicio.tsx", import.meta.url), "utf8"));

test("a releitura marca a aba (hora de agora) antes de pedir a carga nova, só quando vai reler", () => {
  const s = fonte();
  const efeito = s.slice(s.indexOf("useEffect(() => {"), s.indexOf("}, [decisao, router]);"));
  assert.ok(efeito.length > 0, "o efeito existe");
  const guarda = efeito.indexOf('if (decisao !== "relendo") return;');
  const marca = efeito.indexOf("window.sessionStorage.setItem(CHAVE_RELEITURA_INICIO, String(Date.now()));");
  const agenda = efeito.indexOf("router.refresh()");
  assert.ok(guarda >= 0, "só relê no ramo 'relendo'");
  assert.ok(marca > guarda, "a marca é escrita depois da guarda");
  assert.ok(agenda > marca, "e antes de a releitura ser agendada");
});

/*
  Pista 3, segunda mordida do #4755 (@4490053d5a, 15/12/2026). O mutante M14 trocava `estado === "aviso"` por
  `estado !== "aviso"` no AvisoSemLeituraInicio — a faixa de ERRO a aparecer enquanto a releitura vai a caminho (o
  defeito que o E1425 cura) e a linha calma quando a falha continua — e nenhum teste caía (o t1745 só confere que as
  duas linhas faltam no Início são). A trava liga cada estado à sua linha: "aviso" → faixa role=alert, o resto → calma.
*/
test("o estado 'aviso' pinta a faixa de erro; qualquer outro, a linha calma", () => {
  const s = fonte();
  assert.match(
    s,
    /if \(estado === "aviso"\) \{\s*return \(\s*<p role="alert" data-testid="inicio-sem-leitura"[^]*?\}\s*return \(\s*<p role="status" data-testid="inicio-relendo"/,
    "o ramo 'aviso' devolve a faixa (role=alert) e o fim do componente devolve a linha calma (role=status)",
  );
  assert.equal(s.match(/data-testid="inicio-sem-leitura"/g)?.length, 1, "a faixa só tem um sítio");
  assert.equal(s.match(/data-testid="inicio-relendo"/g)?.length, 1, "a linha calma só tem um sítio");
});
