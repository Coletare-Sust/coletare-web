import { brandColors } from "@/common/constants/brandColors";

const { aqua, aquaSoft, deep, mint, paper } = brandColors;
const PASSWORD_DOTS = [-60, -20, 20, 60];

/**
 * Cadeado inclinado: a chave entra por baixo, gira e a haste abre. Os movimentos estão em `globals.css`
 * (`login-lock-*`); sem eles, a cena fica parada com o cadeado aberto.
 */
export default function PasswordLockScene() {
  return (
    <svg
      aria-hidden="true"
      viewBox="230 -20 540 540"
      preserveAspectRatio="xMidYMid meet"
      className="h-full w-full overflow-visible"
    >
      <circle cx="500" cy="250" r="222" fill={mint} fillOpacity="0.45" />
      <circle
        cx="500"
        cy="250"
        r="265"
        fill="none"
        stroke={aqua}
        strokeOpacity="0.35"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray="2 16"
      />

      <g transform="translate(500 225) rotate(-16) scale(0.86)">
        <g className="login-lock-float">
          {/* chave: desenhada antes do corpo, que a esconde ao entrar */}
          <g className="login-lock-key">
            <g className="login-lock-turn">
              <rect x="-9" y="20" width="18" height="150" rx="6" fill={deep} />
              <path d="M9 96 h20 v14 h-10 v10 h14 v14 h-24 Z" fill={deep} />
              <circle
                cx="0"
                cy="205"
                r="34"
                fill={paper}
                stroke={deep}
                strokeWidth="18"
              />
            </g>
          </g>

          {/* haste */}
          <g className="login-lock-shackle">
            <path
              d="M-62 -20 V-92 A62 62 0 0 1 62 -92 V-20"
              fill="none"
              stroke={deep}
              strokeWidth="28"
              strokeLinecap="round"
            />
          </g>

          {/* corpo */}
          <rect x="-110" y="-70" width="220" height="160" rx="34" fill={aqua} />
          <rect
            x="-92"
            y="-54"
            width="184"
            height="14"
            rx="7"
            fill={paper}
            fillOpacity="0.28"
          />
          <rect
            x="-86"
            y="-16"
            width="172"
            height="56"
            rx="28"
            fill={aquaSoft}
          />
          {PASSWORD_DOTS.map((x) => (
            <circle key={x} cx={x} cy="12" r="9" fill={paper} />
          ))}
          <rect x="-24" y="80" width="48" height="16" rx="6" fill={deep} />
        </g>
      </g>
    </svg>
  );
}
