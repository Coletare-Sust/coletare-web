/**
 * Caminhão de coleta estacionado, com o selo de pausa. Usa as cores por função para valer nos dois
 * temas. Os movimentos estão em `globals.css` (`paused-*`); sem eles, a cena fica parada.
 */
export default function PausedTruckScene() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 300"
      className="h-full w-full overflow-visible"
    >
      <circle cx="180" cy="150" r="124" className="fill-accent" opacity="0.5" />
      <circle
        cx="180"
        cy="150"
        r="146"
        fill="none"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="1 12"
        className="stroke-brand-aqua"
        opacity="0.5"
      />

      {/* rua */}
      <path
        d="M20 236 H340"
        strokeWidth="6"
        strokeLinecap="round"
        className="stroke-input"
      />
      <path
        d="M56 254 H304"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray="1 14"
        className="stroke-brand-aqua"
      />

      <g className="paused-truck">
        {/* chassi */}
        <rect
          x="66"
          y="196"
          width="226"
          height="14"
          rx="7"
          className="fill-brand-strong"
        />
        {/* caçamba */}
        <path
          d="M84 106 H196 Q208 106 208 118 V200 H72 Q60 200 61 188 L70 118 Q72 106 84 106 Z"
          className="fill-brand-aqua"
        />
        <rect
          x="86"
          y="118"
          width="108"
          height="8"
          rx="4"
          className="fill-brand-paper"
          opacity="0.35"
        />
        <path
          d="M140 140 V174 M124 160 L140 176 L156 160"
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-brand-paper"
        />
        {/* cabine */}
        <path
          d="M216 134 H256 Q266 134 271 143 L286 170 Q292 174 292 182 V200 H216 Z"
          className="fill-heading"
        />
        <path
          d="M230 146 H253 Q258 146 260 150 L270 169 H230 Z"
          className="fill-accent"
        />
        <rect
          x="282"
          y="180"
          width="12"
          height="10"
          rx="4"
          className="paused-headlight fill-brand-aqua"
        />
      </g>

      {/* rodas: ficam no chão enquanto a carroceria balança */}
      {[108, 252].map((x) => (
        <g key={x}>
          <circle cx={x} cy="211" r="23" className="fill-brand-strong" />
          <circle cx={x} cy="211" r="10" className="fill-brand-mint" />
        </g>
      ))}

      {/* selo de pausa */}
      <g className="paused-badge">
        <circle
          cx="262"
          cy="76"
          r="38"
          strokeWidth="7"
          className="fill-primary stroke-background"
        />
        <path
          d="M251 62 V90 M273 62 V90"
          strokeWidth="10"
          strokeLinecap="round"
          className="stroke-primary-foreground"
        />
      </g>
    </svg>
  );
}
