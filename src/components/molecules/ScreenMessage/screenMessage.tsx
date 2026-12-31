type ScreenMessageProps = {
  title: string;
  description: string;
  action?: React.ReactNode;
};

/** Aviso centralizado que ocupa o lugar do conteúdo da tela. */
export default function ScreenMessage({
  title,
  description,
  action
}: ScreenMessageProps) {
  return (
    <section className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
      <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
      <p className="max-w-md text-sm text-muted-foreground">{description}</p>
      {action && <div className="mt-3">{action}</div>}
    </section>
  );
}
