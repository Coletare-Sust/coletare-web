import { cn } from "@/utils";

type ScreenMessageProps = {
  title: string;
  description: string;
  /** Linha de apoio, menor, abaixo da descrição. */
  note?: string;
  illustration?: React.ReactNode;
  action?: React.ReactNode;
};

/** Aviso centralizado que ocupa o lugar do conteúdo da tela. */
export default function ScreenMessage({
  title,
  description,
  note,
  illustration,
  action
}: ScreenMessageProps) {
  return (
    <section
      className={cn(
        "flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center",
        // Com figura, centraliza na altura livre entre o cabeçalho e o rodapé.
        Boolean(illustration) && "min-h-[calc(100dvh-12rem)]"
      )}
    >
      {illustration && (
        <div className="mb-2 w-[200px] sm:w-[280px]">{illustration}</div>
      )}
      <h1
        className={cn(
          "text-2xl font-semibold text-foreground",
          Boolean(illustration) && "font-display text-heading sm:text-[30px]"
        )}
      >
        {title}
      </h1>
      <p
        className={cn(
          "max-w-md text-sm text-muted-foreground",
          Boolean(illustration) && "text-base leading-relaxed"
        )}
      >
        {description}
      </p>
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
      {action && <div className="mt-3">{action}</div>}
    </section>
  );
}
