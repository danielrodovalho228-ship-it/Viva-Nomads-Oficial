/*
  FONTE ÚNICA: quais telas existem no APP. Tudo o que não está aqui é "só site".

  Daqui saem, sem cópia à mão:
    • o arquivo da Apple (/.well-known/apple-app-site-association) — iPhone;
    • o filtro de links do Android (android.intentFilters do app.json do Expo);
    • o aviso "Esta parte fica no site" dentro do app;
    • a faixa "Abrir no app" no site do celular.

  Regra de um link só: o e-mail manda https://vivanomads.com.br/<caminho exato>.
  Se o caminho é do app e o app está instalado, o sistema abre o app na tela
  certa; senão, abre o site. Confirmar e-mail e trocar senha (AUTH) SEMPRE
  ficam no navegador: o código de segurança desses links é do aparelho/navegador
  em que a pessoa se cadastrou.

  Puro (sem imports): roda no proxy, no cliente e no node --test.
*/

export type Destino = "app" | "site" | "auth";

interface Regra {
  caminho: string;
  /** true = o caminho e tudo abaixo dele; false = só o caminho exato. */
  abaixo: boolean;
}

const exato = (caminho: string): Regra => ({ caminho, abaixo: false });
const ramo = (caminho: string): Regra => ({ caminho, abaixo: true });

/**
 * Telas do app. Tudo fica no app, MENOS as páginas de marketing
 * (ferramentas, simuladores, assinatura e fechamento do proprietário entram no app).
 * /admin (Central dos agentes, documentos, atendimento) entra no app SÓ como rota:
 * quem decide o acesso é o servidor (proxy + layout de /admin: não-admin = 404). A lista é
 * explícita de propósito: uma tela nova só entra no app quando for colocada aqui.
 */
export const ROTAS_APP: Regra[] = [
  exato("/auth"), // entrar / criar conta
  exato("/auth/intencao"), // Prompt 49: 1 toque depois do 1º código da conta nova (sem trocar de navegador)
  ramo("/app"), // boas-vindas do app
  ramo("/buscar"),
  ramo("/imoveis"), // anúncio público
  ramo("/proprietario"), // perfil público de quem anuncia (aberto pelo anúncio)
  ramo("/pedidos"), // mural e "Publicar pedido"
  ramo("/ajuda"), // Central de Ajuda e chamados
  exato("/dashboard"), // painel
  ramo("/dashboard/mensagens"),
  exato("/favoritos"), // lista pública de favoritos (guardada no aparelho)
  ramo("/dashboard/favoritos"),
  ramo("/dashboard/candidaturas"),
  ramo("/dashboard/visitas"),
  ramo("/dashboard/agenda"),
  ramo("/dashboard/leads"), // interessados (proprietário)
  ramo("/dashboard/pedidos"),
  ramo("/dashboard/pedidos-cidade"),
  ramo("/dashboard/contratos"),
  ramo("/dashboard/recibos"), // Prompt 39-B1: Recibos e notas do proprietário (resumo do Carnê-Leão e informe)
  ramo("/dashboard/locacoes"),
  ramo("/dashboard/solicitacoes"), // manutenção
  ramo("/dashboard/servicos"), // serviços de parceiros para o morador
  ramo("/dashboard/parceiro"), // painel do parceiro: Pedidos, Agenda e Ganhos da barra do parceiro (Prompt 41)
  ramo("/dashboard/avaliacao-imovel"), // Prompt 62-B1: o morador concorda com a visita de avaliação (imóvel ocupado)
  ramo("/dashboard/buscas"), // buscas salvas
  ramo("/dashboard/imoveis"), // meus imóveis, criar e editar anúncio (fotos pelo celular)
  ramo("/qualificar"), // qualificação, que vem antes do anúncio
  ramo("/dashboard/verificacao"),
  ramo("/dashboard/carteira"),
  ramo("/dashboard/orcamentos"),
  ramo("/dashboard/reembolsos"),
  ramo("/dashboard/garantias"),
  ramo("/dashboard/comparar"),
  ramo("/dashboard/indicacoes"),
  // Hotfix 08/10: estas telas do proprietário abrem DENTRO do app (antes caíam no aviso "Esta parte fica no site").
  // TODO(bc09134e): só o checkout do pagamento sai para o navegador (janela por cima); hoje não há checkout ativo.
  ramo("/dashboard/ferramentas"),
  ramo("/dashboard/simulador"),
  ramo("/dashboard/mobilia"),
  ramo("/dashboard/comparar-casas"),
  ramo("/dashboard/roi-imovel"),
  ramo("/dashboard/tributacao"),
  ramo("/dashboard/assinatura"),
  ramo("/dashboard/fechamento"),
  ramo("/dashboard/conta"), // perfil
  // E1427 (ordem do Gerente, 14/12): as quatro telas do fim do menu único; dentro do app abriam o aviso "Esta parte fica no site".
  exato("/dashboard/fale-com-a-viva"),
  exato("/dashboard/avalie-o-aplicativo"),
  exato("/dashboard/configuracoes"),
  exato("/dashboard/sair"),
  ramo("/admin"), // Equipe (Central dos agentes): o servidor devolve 404 a quem não é admin
  exato("/excluir-conta"), // as lojas exigem excluir a conta DENTRO do app
  exato("/privacidade"),
  exato("/privacidade/apagar-conta"), // E1349: a página pública do apagar a conta (link do Google Play)
  exato("/termos"),
  exato("/seguranca"),
];

/** Autenticação: SEMPRE no navegador (nunca o app assume estes links). */
export const ROTAS_AUTH: Regra[] = [ramo("/auth/confirm"), ramo("/auth/callback"), ramo("/auth/reset"), ramo("/excluir-conta/confirmar"), ramo("/api")];

function casa(r: Regra, caminho: string): boolean {
  return caminho === r.caminho || (r.abaixo && caminho.startsWith(r.caminho + "/"));
}

/** Só o pathname, sem query/hash, sem barra final (exceto a raiz). */
export function soCaminho(url: string): string {
  const p = url.split(/[?#]/)[0] || "/";
  return p.length > 1 && p.endsWith("/") ? p.slice(0, -1) : p;
}

/** Para onde vai este caminho: app, site ou navegador obrigatório (auth). */
export function destinoDaRota(url: string): Destino {
  const p = soCaminho(url);
  if (ROTAS_AUTH.some((r) => casa(r, p))) return "auth";
  if (ROTAS_APP.some((r) => casa(r, p))) return "app";
  return "site";
}

/** Atalhos do esquema vivanomads:// (ex.: vivanomads://perfil no "Voltar para o app"). */
const ATALHOS: Record<string, string> = {
  perfil: "/dashboard/conta",
  conta: "/dashboard/conta",
  mensagens: "/dashboard/mensagens",
  contratos: "/dashboard/contratos",
  pedidos: "/dashboard/pedidos",
  candidaturas: "/dashboard/candidaturas",
  ajuda: "/ajuda",
  painel: "/dashboard",
  inicio: "/app/boas-vindas",
};

export const DOMINIO_APP = "vivanomads.com.br";

/**
 * Link recebido pelo app → caminho interno para abrir na WebView (ou null).
 * Aceita https://vivanomads.com.br/..., https://www.vivanomads.com.br/... e
 * vivanomads://caminho. Qualquer outro domínio/esquema é recusado.
 */
export function caminhoDoLink(link: string): string | null {
  let u: URL;
  try {
    u = new URL(link);
  } catch {
    return null;
  }
  let caminho: string;
  if (u.protocol === "vivanomads:") {
    // vivanomads://perfil → host "perfil"; vivanomads:///dashboard/conta → pathname.
    const bruto = `${u.host ? `/${u.host}` : ""}${u.pathname}`.replace(/\/{2,}/g, "/") || "/";
    const chave = bruto.replace(/^\//, "").split("/")[0];
    caminho = bruto === `/${chave}` && ATALHOS[chave] ? ATALHOS[chave] : bruto;
  } else if (u.protocol === "https:" && (u.hostname === DOMINIO_APP || u.hostname === `www.${DOMINIO_APP}`)) {
    caminho = u.pathname;
  } else {
    return null;
  }
  const completo = `${caminho}${u.search}${u.hash}`;
  // Mesmo critério do redirecionamento seguro: só caminho interno.
  if (!completo.startsWith("/") || completo.startsWith("//") || /[\u0000-\u001F\u007F\\]/.test(completo)) return null;
  return completo;
}

/** Só o caminho interno (mesmo domínio): evita abrir qualquer outro endereço na WebView. */
export function caminhoInterno(url: string): string {
  try {
    const u = new URL(url);
    return u.hostname === DOMINIO_APP || u.hostname === `www.${DOMINIO_APP}` ? `${u.pathname}${u.search}${u.hash}` : "/dashboard";
  } catch {
    return "/dashboard";
  }
}

// ── Arquivos de verificação de domínio ──────────────────────────────────────

/**
 * Ramos que o iPhone NUNCA entrega ao app (ficam fora do arquivo da Apple), embora continuem na lista do app:
 *  • /admin e /admin/*: o app sempre manda o admin para o navegador; com o caminho no arquivo, o link de admin
 *    tocado no iPhone abriria o app só para voltar ao navegador;
 *  • /auth e /auth/*: entrar é fluxo de navegador (o login com Google não funciona em visualização embutida) e o
 *    link de e-mail de login tem de abrir direto no navegador.
 * Só o arquivo da Apple muda: o Android (intentFilters), o aviso do app e a faixa "Abrir no app" seguem ROTAS_APP.
 */
export const FORA_DO_AASA = ["/admin", "/auth"] as const;

const foraDoAasa = (caminho: string) => FORA_DO_AASA.some((f) => caminho === f || caminho.startsWith(`${f}/`));

/** apple-app-site-association: inclui só as telas do app e exclui auth (e nada de FORA_DO_AASA). */
export function aasa(appIds: string[]): unknown {
  const exclusoes = ROTAS_AUTH.flatMap((r) => [{ "/": r.caminho, exclude: true }, { "/": `${r.caminho}/*`, exclude: true }]);
  const inclusoes = ROTAS_APP.filter((r) => !foraDoAasa(r.caminho)).flatMap((r) => (r.abaixo ? [{ "/": r.caminho }, { "/": `${r.caminho}/*` }] : [{ "/": r.caminho }]));
  return {
    applinks: { details: [{ appIDs: appIds, components: [...exclusoes, ...inclusoes] }] },
    webcredentials: { apps: appIds },
  };
}

/** assetlinks.json (Android App Links). */
/**
 * Impressão SHA-256 da chave de assinatura do Play (Play App Signing): é com ela que o Play assina o app que o
 * usuário instala. Fica fixa aqui (é pública); APP_ANDROID_SHA256 traz a de upload do EAS e outras, se houver.
 */
export const IMPRESSAO_PLAY_APP_SIGNING = "9C:54:64:53:98:96:35:68:86:59:04:4A:7D:6E:FC:AD:8A:A1:DD:7A:54:56:65:04:5D:07:0F:AE:56:40:FB:3C";

/** Impressões do assetlinks: as de APP_ANDROID_SHA256 (vírgula para várias) primeiro, depois a do Play; sem repetir. */
export function impressoesAndroid(variavel: string | undefined): string[] {
  const validas = (variavel ?? "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(s));
  return [...new Set([...validas, IMPRESSAO_PLAY_APP_SIGNING])];
}

export function assetlinks(pacote: string, fingerprints: string[]): unknown {
  return [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: { namespace: "android_app", package_name: pacote, sha256_cert_fingerprints: fingerprints },
    },
  ];
}

/**
 * android.intentFilters do app.json do Expo (App Links). Android não tem
 * exclusão: por isso a lista de inclusão é explícita e não cobre telas só do site.
 */
export function intentFiltersExpo(): unknown[] {
  const data = ROTAS_APP.flatMap((r) =>
    r.abaixo
      ? [
          { scheme: "https", host: DOMINIO_APP, path: r.caminho },
          { scheme: "https", host: DOMINIO_APP, pathPrefix: `${r.caminho}/` },
        ]
      : [{ scheme: "https", host: DOMINIO_APP, path: r.caminho }]
  );
  return [
    { action: "VIEW", autoVerify: true, data, category: ["BROWSABLE", "DEFAULT"] },
    { action: "VIEW", data: [{ scheme: "vivanomads" }], category: ["BROWSABLE", "DEFAULT"] },
  ];
}
