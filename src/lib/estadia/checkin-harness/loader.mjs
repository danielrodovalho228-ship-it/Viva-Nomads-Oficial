// Harness das telas do check-in (telas 3 e 4): registra-se DEPOIS do harness do cadastro-v2 (que troca next/link e os
// ícones) e troca só o que um componente de cliente do roteiro puxa e o node não tem: o roteador do Next e as ações do
// servidor da conferência (dublês que nunca são chamados num render).
const STUBS = {
  "next/navigation": `export const useRouter = () => ({ refresh() {}, push() {}, replace() {} });`,
  "@/lib/data/conferencia-actions": `export const enviarFotoConferencia = async () => ({ ok: false, error: "dublê" }); export const registrarItemConferencia = async () => ({ ok: false, error: "dublê" });`,
};

export async function resolve(spec, ctx, next) {
  if (spec in STUBS) return { url: "checkin-harness:" + spec, shortCircuit: true };
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url.startsWith("checkin-harness:")) return { format: "module", source: STUBS[url.slice("checkin-harness:".length)], shortCircuit: true };
  return next(url, ctx);
}
