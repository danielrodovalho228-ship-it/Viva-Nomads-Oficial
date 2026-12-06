// js-yaml entra como dependência transitiva (içada no package-lock) e não traz tipos: só o que a trava F-Y usa.
declare module "js-yaml" {
  const yaml: { load(texto: string): unknown };
  export default yaml;
}
