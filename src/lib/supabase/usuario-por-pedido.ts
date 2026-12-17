/*
  §28 (desempenho do morador) — a confirmação da sessão (GET /auth/v1/user) UMA vez por pedido ao servidor.

  Cada leitura do servidor cria o seu cliente e confirma a sessão por conta própria (supabase.auth.getUser). Na montagem
  de uma página o Next partilha os GETs iguais; nas ações do servidor e nas rotas, não: medido no laboratório (17/12),
  uma ação pagava de 2 a 4 idas ao Auth e /api/painel/contadores pagava 7, todas com o MESMO token, no MESMO pedido.

  A regra: dentro de um pedido (a chave é o cookieStore dele, um objeto por pedido no Next), o GET /auth/v1/user com o
  mesmo token tem uma resposta só — a primeira, partilhada também por quem pergunta em paralelo.
    • Só a resposta 200 fica guardada. Falha (rede, 429, 5xx) ou sessão recusada (401/403) não ficam: a nova tentativa
      do E1093 (usuario-da-leitura.ts) volta ao Auth.
    • Qualquer outra ida ao Auth que não seja ler o usuário (renovar o token, sair, mudar o usuário) esquece o que o
      pedido guardou: a leitura seguinte pergunta de novo.
  Não muda quem pode ver o quê: é a mesma resposta do Auth, reaproveitada enquanto o pedido dura.
*/

interface Guardada {
  status: number;
  statusText: string;
  headers: [string, string][];
  corpo: string;
}

const porPedido = new WeakMap<object, Map<string, Promise<Guardada>>>();

function urlDe(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

function caminhoDe(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
}

function metodoDe(input: RequestInfo | URL, init?: RequestInit): string {
  return (init?.method ?? (typeof input === "object" && "method" in input ? input.method : "GET")).toUpperCase();
}

function tokenDe(input: RequestInfo | URL, init?: RequestInit): string | null {
  const h = new Headers(init?.headers ?? (typeof input === "object" && "headers" in input ? input.headers : undefined));
  return h.get("authorization");
}

const comoResposta = (g: Guardada) => new Response(g.corpo, { status: g.status, statusText: g.statusText, headers: g.headers });

/** O fetch do cliente do servidor, com o GET /auth/v1/user partilhado dentro do `pedido`. */
export function fetchComUsuarioPorPedido(base: typeof fetch, pedido: object): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const caminho = caminhoDe(urlDe(input));
    if (!caminho.includes("/auth/v1/")) return base(input, init);
    const lerUsuario = /\/auth\/v1\/user$/.test(caminho) && metodoDe(input, init) === "GET";
    const token = lerUsuario ? tokenDe(input, init) : null;
    if (!lerUsuario || !token) {
      if (!lerUsuario) porPedido.delete(pedido);
      return base(input, init);
    }

    let doPedido = porPedido.get(pedido);
    if (!doPedido) porPedido.set(pedido, (doPedido = new Map()));
    const guardada = doPedido.get(token);
    if (guardada) return comoResposta(await guardada);

    const mapa = doPedido;
    const esquecer = () => {
      if (mapa.get(token) === promessa) mapa.delete(token);
    };
    const promessa: Promise<Guardada> = Promise.resolve(base(input, init)).then(
      async (r) => {
        const g: Guardada = { status: r.status, statusText: r.statusText, headers: [...r.headers.entries()], corpo: await r.text() };
        if (r.status !== 200) esquecer();
        return g;
      },
      (erro) => {
        esquecer();
        throw erro;
      },
    );
    mapa.set(token, promessa);
    return comoResposta(await promessa);
  }) as typeof fetch;
}
