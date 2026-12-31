import Image from "next/image";

import LoginRouteMap from "@organisms/LoginRouteMap";

type AuthShellProps = {
  title: string;
  description: string;
  /** Desenho ao lado do formulário, só no desktop. Sem ela, o caminhão coletando. */
  illustration?: React.ReactNode;
  children: React.ReactNode;
};

/** Moldura das telas de fora do painel: apresentação à esquerda e formulário sobre a onda. */
export default function AuthShell({
  title,
  description,
  illustration,
  children
}: AuthShellProps) {
  return (
    <main className="flex min-h-[100dvh] w-full flex-col overflow-x-hidden bg-brand-paper text-black lg:flex-row">
      {/* Área clara: logo, mensagem e a gota que cai na onda */}
      <section className="relative flex flex-col px-6 pt-8 lg:flex-1 lg:overflow-hidden lg:px-14 lg:pt-12 xl:px-20">
        <Image
          src="/coletare-logo.png"
          width={1200}
          height={320}
          priority
          alt="Coletapp"
          className="login-rise-lg relative z-10 h-auto w-52 lg:w-64"
        />

        <div className="relative z-10 mt-8 flex-1 pb-10 lg:mt-14 lg:flex-none lg:pb-0">
          <h1
            className="login-rise-lg max-w-[20ch] font-unbounded text-2xl font-semibold leading-[1.2] text-brand-ink sm:text-3xl lg:max-w-[22ch] lg:text-4xl lg:leading-[1.15] xl:text-5xl"
            style={{ animationDelay: "0.15s" }}
          >
            {title}
          </h1>
          <p
            className="login-rise-lg mt-3 max-w-[30ch] text-base leading-relaxed text-brand-ink/80 lg:mt-5 lg:max-w-[40ch] lg:text-lg"
            style={{ animationDelay: "0.3s" }}
          >
            {description}
          </p>

          <span
            aria-hidden="true"
            className="login-drop absolute left-[80%] top-0 -z-10 h-5 w-5 -translate-x-1/2 rounded-full bg-brand-aqua lg:hidden"
          />
        </div>

        {illustration ? (
          // Centralizado no espaço livre: abaixo do texto e à esquerda da onda, que cobre 4rem da direita.
          <div
            aria-hidden="true"
            className="pointer-events-none relative my-8 hidden min-h-0 flex-1 -translate-x-8 lg:block"
          >
            <div className="absolute inset-0">{illustration}</div>
          </div>
        ) : (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 top-[48%] hidden lg:block"
          >
            <LoginRouteMap />
          </div>
        )}
      </section>

      {/* Onda (apenas mobile) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 400 64"
        preserveAspectRatio="none"
        className="relative z-10 -mb-px block h-16 w-full lg:hidden"
      >
        <path
          d="M0 20 C 80 44, 150 40, 210 22 S 330 -2, 400 18 V64 H0 Z"
          fill="#00ADB4"
        />
        <path
          d="M0 34 C 50 8, 120 8, 180 30 S 260 52, 320 36 S 380 14, 400 24 V64 H0 Z"
          fill="#004A55"
        />
        <ellipse
          className="login-ripple"
          cx="320"
          cy="36"
          rx="34"
          ry="5"
          fill="none"
          stroke="#C4E7E8"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
        <ellipse
          className="login-ripple login-ripple-late"
          cx="320"
          cy="36"
          rx="34"
          ry="5"
          fill="none"
          stroke="#C4E7E8"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {/* Painel do formulário */}
      <section className="login-panel-in relative flex flex-1 flex-col justify-start bg-brand-deep px-6 pb-10 pt-2 lg:min-w-[480px] lg:max-w-[640px] lg:flex-none lg:basis-[42%] lg:items-center lg:justify-center lg:px-16 lg:py-16">
        {/* borda ondulada (desktop) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 64 900"
          preserveAspectRatio="none"
          className="absolute inset-y-0 right-full hidden h-full w-16 lg:block"
        >
          <path
            d="M64 0 H38 C 6 130, 52 230, 24 360 S 2 580, 34 720 S 22 850, 30 900 H64 Z"
            fill="#00ADB4"
          />
          <path
            d="M64 0 H52 C 26 150, 58 250, 38 390 S 22 600, 46 740 S 40 860, 44 900 H64 Z"
            fill="#004A55"
          />
        </svg>

        {/* marca d'água: o balde da logo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden overflow-hidden lg:block"
        >
          <svg
            viewBox="0 0 160 150"
            className="login-bin absolute -bottom-16 -right-20 w-[420px] rotate-[8deg]"
          >
            <path
              d="M14 8 H146 L124 142 H36 Z"
              fill="#FAF7FA"
              fillOpacity="0.07"
              stroke="#FAF7FA"
              strokeOpacity="0.07"
              strokeWidth="12"
              strokeLinejoin="round"
            />
            <path
              d="M80 30 V78 M62 62 L80 80 L98 62"
              fill="none"
              stroke="#004A55"
              strokeWidth="9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="80" cy="112" r="11" fill="#004A55" />
          </svg>
        </div>

        <div className="login-form-in relative mx-auto flex w-full max-w-md flex-col gap-5 lg:max-w-sm xl:max-w-md">
          {children}
        </div>
      </section>
    </main>
  );
}
