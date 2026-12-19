/**
 * Item 55: a 404 da área logada fora de /dashboard (a área da equipe: /admin e as suas telas com id). Renderiza DENTRO
 * da casca do painel; sem este arquivo, o notFound() dessas telas (e o do layout de /admin, para quem não é da equipe)
 * caía no not-found da raiz, que traz cabeçalho e rodapé próprios, e a casca saía duas vezes. O conteúdo é a mesma 404
 * do painel.
 */
export { default, metadata } from "./dashboard/not-found";
