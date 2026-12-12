/*
  Vistoria guiada — achado cruzado da Pista 3 (#4575 com o app #78): o site só mostra o pedido "abrir-vistoria" quando o
  APP PILOTO se anuncia como piloto. O app de produção ignora o pedido (nada abria: o botão era só cosmético).
  O app piloto anuncia-se em dois sítios (viva-nomads-app #78):
    • User-Agent: "VivaNomadsApp/<versão> (expo; piloto)" (produção: "VivaNomadsApp/<versão> (expo)");
    • window.VivaNomadsApp.variante === "piloto".
  Roda: node --test src/lib/vistoria-guiada/e2410-marca-piloto.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { appPiloto } from "./ponte-app.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const UA_PROD = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36 VivaNomadsApp/1.4.0 (expo)";
const UA_PILOTO = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36 VivaNomadsApp/1.4.0 (expo; piloto)";

test("M1 o app piloto é reconhecido por qualquer das duas apresentações", () => {
  assert.equal(appPiloto({ userAgent: UA_PILOTO, app: undefined }), true, "pelo User-Agent");
  assert.equal(appPiloto({ userAgent: UA_PROD, app: { shell: "expo", variante: "piloto" } }), true, "pelo objeto da página");
  assert.equal(appPiloto({ userAgent: UA_PILOTO, app: { shell: "expo", variante: "piloto" } }), true, "pelas duas");
});

test("M2 o app de produção e o navegador não são piloto", () => {
  assert.equal(appPiloto({ userAgent: UA_PROD, app: { shell: "expo" } }), false, "app de produção");
  assert.equal(appPiloto({ userAgent: UA_PROD, app: undefined }), false);
  assert.equal(appPiloto({ userAgent: "Mozilla/5.0 (iPhone) Safari/605.1.15", app: undefined }), false, "navegador");
  assert.equal(appPiloto({ userAgent: undefined, app: null }), false);
});

test("M3 só a marca EXATA conta", () => {
  for (const ua of [
    "Mozilla/5.0 piloto",
    "Mozilla/5.0 (piloto)",
    "Mozilla/5.0 VivaNomadsApp/1.4.0 (expo; pilotos)",
    "Mozilla/5.0 VivaNomadsApp/1.4.0 (expo; Piloto)",
    "Mozilla/5.0 VivaNomadsApp/1.4.0 (expo; piloto-x)",
    "Mozilla/5.0 Outro/1.0 (expo; piloto)",
  ])
    assert.equal(appPiloto({ userAgent: ua, app: undefined }), false, ua);
  for (const variante of ["Piloto", "piloto ", "producao", "", 1, true])
    assert.equal(appPiloto({ userAgent: UA_PROD, app: { variante } as never }), false, String(variante));
});

test("M4 o componente só desenha o pedido dentro do app PILOTO (a regra de M1–M3), além das condições de antes", () => {
  const fonte = fonteSemComentarios(readFileSync(new URL("../../components/estadia/abrir-vistoria-no-app.tsx", import.meta.url), "utf8"));
  assert.match(fonte, /import \{[^}]*\bappPiloto\b[^}]*\} from "@\/lib\/vistoria-guiada\/ponte-app";/);
  assert.match(fonte, /setPiloto\(appPiloto\(\{ userAgent: navigator\.userAgent, app: \(window as unknown as Casca\)\.VivaNomadsApp \}\)\);/);
  assert.match(fonte, /const \[piloto, setPiloto\] = useState\(false\);/, "nasce sem piloto");
  assert.match(fonte, /if \(!piloto\) return null;/);
  assert.ok(fonte.indexOf("if (!piloto) return null;") < fonte.indexOf("<PedidosDaVistoria"), "a guarda vem antes do desenho");
  assert.equal(fonte.split("setPiloto(").length, 2, "um só sítio liga a marca");
});
