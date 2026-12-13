/*
  E1454 fatia 1 — o mapa da ZONA na Localização (mockup aprovado): um desenho de ruas com o círculo tracejado da zona
  aproximada e a legenda "O círculo é a zona aproximada. O ponto exato nunca aparece." Não depende de base de mapa:
  aparece também quando os blocos do mapa não carregam (o laboratório e a rede fraca mostravam só o aviso de erro).
  Nenhuma coordenada entra no desenho: o círculo está sempre ao centro, a zona é só o bairro.
*/
export const LEGENDA_ZONA = "O círculo é a zona aproximada. O ponto exato nunca aparece.";

export function MapaZona({ bairro }: { bairro?: string | null }) {
  return (
    <figure className="mt-4" data-testid="mapa-zona">
      <svg
        viewBox="0 0 320 120"
        className="block w-full rounded-xl bg-[#eef4f2]"
        role="img"
        aria-label={bairro ? `Zona aproximada de ${bairro}` : "Zona aproximada do imóvel"}
      >
        <g stroke="#c9d8d4" strokeWidth={5}>
          <path d="M0 30 H320 M0 65 H320 M0 100 H320 M40 0 V120 M110 0 V120 M185 0 V120 M255 0 V120" />
        </g>
        <circle cx="160" cy="60" r="34" fill="rgba(14,124,134,.18)" stroke="#0e7c86" strokeWidth={2} strokeDasharray="6 5" />
      </svg>
      <figcaption className="mt-2 text-xs text-muted" data-testid="mapa-zona-legenda">
        {LEGENDA_ZONA}
      </figcaption>
    </figure>
  );
}
