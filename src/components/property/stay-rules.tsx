import { seloSeguroVisivel } from "@/lib/anuncio/nada-nasce-decidido";
import {
  Baby,
  CalendarRange,
  PawPrint,
  Cigarette,
  LogIn,
  LogOut,
  Sofa,
  ShieldCheck,
  Landmark,
  FileCheck,
  HandCoins,
  Sparkles,
  Receipt,
  Building2,
  Layers,
  Clock,
  Car, Trees } from "lucide-react";
import type { Property } from "@/lib/types";
import { linhaPetsPublica } from "@/lib/anuncio/pets-regras";
import { linhaLimpezaEstadia } from "@/lib/anuncio/limpeza-estadia";
import { linhasRegrasCasa } from "@/lib/anuncio/regras-casa";
import { linhasDetalhes, type ChaveGrupoDetalhe } from "@/lib/anuncio/detalhes-anuncio";
import { FORMA_PAGAMENTO_DONO_ATIVA } from "@/lib/flags";
import { linhaFormaPagamento, normalizarEscolha } from "@/lib/pagamento-forma/regras";

const ICONE_DETALHE: Record<ChaveGrupoDetalhe | "chacara", React.ComponentType<{ className?: string }>> = {
  chacara: Trees,
  incluidoNoPreco: Receipt,
  areasCondominio: Building2,
  andar: Layers,
  janela: Clock,
  vaga: Car,
};

/**
 * Regras da estadia: duração, mobília, animais, fumante, hóspedes, check-in/out
 * e garantias aceitas. Cada linha só aparece quando o dado existe — a duração
 * (30–180 dias) é sempre exibida por ser do modelo.
 */
export function StayRules({ property }: { property: Property }) {
  const rows: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }[] = [
    {
      icon: CalendarRange,
      label: "Duração",
      value: `De ${property.minPeriodDays} a 180 dias`,
    },
  ];

  if (property.furnished !== undefined)
    rows.push({ icon: Sofa, label: "Mobília", value: property.furnished ? "Mobiliado e equipado" : "Sem mobília" });
  if (property.petsAllowed !== undefined)
    rows.push({
      icon: PawPrint,
      label: "Animais",
      // E263-A: "Aceita pets" e as condições do dono numa linha só (sem condições, só "Aceita pets").
      value: property.petsAllowed ? linhaPetsPublica(true, property.petsRegras) : "Não aceita animais",
    });
  // E259 (9): o "Aceita crianças" do Passo 6 também aparece nas regras da estadia.
  if (property.childrenAllowed !== undefined)
    rows.push({ icon: Baby, label: "Crianças", value: property.childrenAllowed ? "Aceita crianças" : "Não aceita crianças" });
  // E1378: a linha da limpeza começa "Limpeza durante a estadia, feita pelo proprietário — " (o rótulo curto não a repete).
  if (property.limpezaEstadia)
    rows.push({ icon: Sparkles, label: "Limpeza", value: linhaLimpezaEstadia(property.limpezaEstadia) });
  // CAMPOS-1: o fumo estruturado (com "só na área externa") tem precedência sobre o sim/não antigo.
  const fumo = linhasRegrasCasa(property.regrasCasa).find((l) => l.chave === "fumo");
  if (fumo) rows.push({ icon: Cigarette, label: "Fumante", value: fumo.texto });
  else if (property.smokingAllowed !== undefined)
    rows.push({ icon: Cigarette, label: "Fumante", value: property.smokingAllowed ? "Permitido fumar" : "Não é permitido fumar" });
  // Superfície 4 / H16: a capacidade ("Até N pessoas") fica só na linha-síntese do topo da página — aqui não se repete.
  // CAMPOS-2: a janela de entrada/saída (quando ligada) tem precedência sobre os horários antigos.
  // E815: o "Incluído no preço" não contradiz a composição do mês (os custos cobrados à parte saem da lista).
  const detalhes = linhasDetalhes(property.detalhesAnuncio, {
    tipo: property.propertyType,
    cidade: property.city,
    custos: { utilitiesMode: property.utilitiesMode, utilitiesEstimate: property.utilitiesEstimate, condoFee: property.condoFee },
  });
  if (!detalhes.some((d) => d.chave === "janela")) {
    if (property.checkinAfter)
      rows.push({ icon: LogIn, label: "Entrada", value: `A partir das ${property.checkinAfter}` });
    if (property.checkoutBefore)
      rows.push({ icon: LogOut, label: "Saída", value: `Até as ${property.checkoutBefore}` });
  }
  for (const d of detalhes) rows.push({ icon: ICONE_DETALHE[d.chave], label: d.rotulo, value: d.texto });
  // E647: a forma de pagamento que o dono aceita, clara para o morador antes da proposta (só com a chave ligada e depois do dono escolher).
  const formaPagamento = FORMA_PAGAMENTO_DONO_ATIVA ? normalizarEscolha(property.detalhesAnuncio?.pagamento) : null;
  if (formaPagamento) rows.push({ icon: HandCoins, label: "Forma de pagamento", value: linhaFormaPagamento(formaPagamento) ?? "" });

  return (
    <section id="regras-da-estadia" aria-labelledby="regras-title">
      <h2 id="regras-title" className="font-title text-2xl font-semibold text-ink">
        Regras da estadia
      </h2>

      {/* H15 (julgamento do Gerente, 05/12): lista aberta com ícone, como "O que está incluído" — sem caixa por regra. A caixa
          fica para o aviso (caução e pagamento, abaixo). */}
      <ul className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2">
        {rows.map((r) => (
          <li key={r.label} className="flex items-start gap-3 sm:odd:last:col-span-2">
            <r.icon className="mt-1 h-5 w-5 shrink-0 text-sage" />
            <span>
              <span className="block text-xs text-muted">{r.label}</span>
              <span className="block text-sm font-medium text-ink">{r.value}</span>
            </span>
          </li>
        ))}
      </ul>

      {/* Caução e pagamento (diferencial brasileiro) */}
      <div className="mt-4 rounded-xl bg-sage-100/60 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-forest">
          <ShieldCheck className="h-4 w-4 text-sage" /> Caução e pagamento
        </h3>
        <ul className="mt-3 space-y-3 text-sm text-ink" data-testid="caucao-lista">
          <li className="flex items-start gap-3">
            <Landmark className="mt-1 h-5 w-5 shrink-0 text-sage" strokeWidth={1.75} aria-hidden />
            Caução conforme contrato, paga dentro da Viva, que a guarda durante toda a estadia e a devolve no fim, depois da conferência de saída.
          </li>
          {seloSeguroVisivel(property.acceptsInsurance) && (
            <li className="flex items-start gap-3">
              <FileCheck className="mt-1 h-5 w-5 shrink-0 text-sage" strokeWidth={1.75} aria-hidden />
              Aceita Seguro-Fiança.
            </li>
          )}
          <li className="flex items-start gap-3 text-muted">
            <HandCoins className="mt-1 h-5 w-5 shrink-0 text-sage" strokeWidth={1.75} aria-hidden />
            <span>O pagamento do valor mensal é feito direto ao proprietário — a plataforma conecta,
            confere a documentação do imóvel e registra a negociação, mas nunca recebe o valor mensal.</span>
          </li>
        </ul>
      </div>
    </section>
  );
}
