import Link from "@/components/ui/link";
import { buttonClasses } from "@/components/ui/button";
import { LISTAS, PRAZOS, TEXTO_EXCLUSAO_CONTA, textosQueImpedem } from "@/lib/conta/apagar-conta";

/*
  A22 (auditoria pública 03, 16/12): a explicação pública de apagar a conta, sem sessão. Mostrada em /excluir-conta (o
  endereço que as lojas e o rodapé publicam) e em /privacidade/apagar-conta. Diz o que apagamos, o que fica (a frase e a
  lista do A24, da constante única) e o que impede a exclusão (as pendências, com os mesmos textos da tela da conta).
  O botão "Apagar minha conta" pede a entrada e volta à página de apagar do painel.
*/
const ENTRADA = `/auth?redirect=${encodeURIComponent("/dashboard/conta/apagar")}`;

export function ExplicacaoApagarConta({ titulo }: { titulo: string }) {
  return (
    <article className="mx-auto grid max-w-3xl gap-6 text-base text-ink">
      <h1 className="font-title text-[28px] font-semibold text-ink">{titulo}</h1>
      {/* A24: a mesma frase da Privacidade §8, com a lista da constante única. */}
      <p data-testid="apagar-conta-texto-a24">{TEXTO_EXCLUSAO_CONTA}</p>
      <p>
        Para apagar, no site ou no app, vá a <strong>Conta › Privacidade › Apagar minha conta</strong>. Para confirmar,
        escreva APAGAR e o código novo que enviamos para seu e-mail.
      </p>
      <section className="grid gap-2">
        <h2 className="text-lg font-semibold">O que apagamos já</h2>
        <ul className="list-disc space-y-1 pl-4">
          {LISTAS.apaga.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>
      <section className="grid gap-2">
        <h2 className="text-lg font-semibold">O que fica, sem o seu nome</h2>
        <ul className="list-disc space-y-1 pl-4">
          {LISTAS.fica.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>
      <section className="grid gap-2">
        <h2 className="text-lg font-semibold">O que guardamos pelo prazo da lei, só com acesso da equipe</h2>
        <ul className="list-disc space-y-1 pl-4">
          {LISTAS.guardado.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <p>
          Guardamos por {PRAZOS.anosDepoisDoContrato} anos depois do fim de cada contrato; os registros de acesso, por{" "}
          {PRAZOS.mesesDosAcessos} meses.
        </p>
      </section>
      <section className="grid gap-2" data-testid="apagar-conta-impede">
        <h2 className="text-lg font-semibold">O que impede a exclusão</h2>
        <p>Enquanto houver alguma destas pendências, a conta não pode ser apagada. A tela da conta mostra o que falta fechar primeiro.</p>
        <ul className="list-disc space-y-1 pl-4">
          {textosQueImpedem().map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>
      <div>
        <Link href={ENTRADA} className={buttonClasses({ variant: "primary", size: "lg" })} data-testid="apagar-conta-entrar">
          Apagar minha conta
        </Link>
      </div>
    </article>
  );
}
