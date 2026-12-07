const OFFICIAL_LOGO_SRC = '/logo-guine-go.webp';

/**
 * Logotipo oficial fixo Guiné-Go (emblema circular com mapa da Guiné-Bissau,
 * autocarro, monumento e pin).
 */
export function GuineGoBusEmblem({
  className = 'w-20 h-20',
}: {
  className?: string;
  showModelBadge?: boolean;
}) {
  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-full bg-white shadow-md ring-2 ring-emerald-900/10 overflow-hidden shrink-0 ${className}`}
    >
      <img
        src={OFFICIAL_LOGO_SRC}
        alt="Guiné-Go"
        decoding="async"
        className="w-full h-full object-cover"
      />
    </div>
  );
}

export function GuineGoLogo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0">
      <GuineGoBusEmblem className="w-10 h-10" />
      <span
        className={`text-lg font-extrabold tracking-tight ${
          light ? 'text-white' : 'text-[#064E23]'
        }`}
      >
        Guiné<span className={light ? 'text-[#FCD116]' : 'text-[#CE1126]'}>-Go</span>
      </span>
    </span>
  );
}

export function GuineGoHorizontalLogo() {
  return (
    <div className="inline-flex items-center gap-3">
      <GuineGoBusEmblem className="w-16 h-16" />
      <div className="text-left">
        <div className="text-2xl font-extrabold tracking-tight leading-none">
          <span className="text-[#064E23]">Guiné</span>
          <span className="text-[#CE1126]">-Go</span>
        </div>
        <div className="text-[11px] font-medium text-gray-600 mt-0.5">
          Viajar é mais fácil na Guiné-Bissau
        </div>
      </div>
    </div>
  );
}

export function GuineGoFlagRibbonBottom() {
  return (
    <div className="w-full overflow-hidden leading-none pointer-events-none select-none">
      <svg
        viewBox="0 0 1440 130"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-16 sm:h-24 block"
        preserveAspectRatio="none"
      >
        {/* Faixa superior Vermelha da bandeira da Guiné-Bissau */}
        <path
          d="M0 18 C380 58, 920 6, 1440 24 L1440 130 L0 130 Z"
          fill="#CE1126"
        />
        {/* Faixa central Amarela */}
        <path
          d="M0 54 C380 86, 940 34, 1440 54 L1440 130 L0 130 Z"
          fill="#FCD116"
        />
        {/* Faixa inferior Verde */}
        <path
          d="M0 86 C420 112, 960 66, 1440 84 L1440 130 L0 130 Z"
          fill="#009E49"
        />
        {/* Secção esquerda Vermelha com a Estrela Negra da Guiné-Bissau */}
        <path d="M0 18 C115 30, 185 38, 230 42 L230 130 L0 130 Z" fill="#CE1126" />
        <polygon
          points="115,52 121,69 139,69 124,79 130,96 115,86 100,96 106,79 91,69 109,69"
          fill="#111827"
        />
      </svg>
    </div>
  );
}

export function GuineGoSkylineFooter() {
  return (
    <div className="w-full overflow-hidden pointer-events-none select-none mt-auto">
      <svg
        viewBox="0 0 800 90"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-16 sm:h-20 block"
        preserveAspectRatio="none"
      >
        <rect x="0" y="68" width="800" height="22" fill="#0E853E" fillOpacity="0.16" />
        <rect x="30" y="34" width="38" height="44" rx="2" fill="#0E853E" fillOpacity="0.14" />
        <rect x="76" y="20" width="44" height="58" rx="2" fill="#0E853E" fillOpacity="0.18" />
        <rect x="130" y="42" width="32" height="36" rx="2" fill="#0E853E" fillOpacity="0.12" />
        <rect x="520" y="28" width="48" height="50" rx="2" fill="#0E853E" fillOpacity="0.16" />
        <rect x="578" y="38" width="36" height="40" rx="2" fill="#0E853E" fillOpacity="0.12" />
        <rect x="626" y="22" width="44" height="56" rx="2" fill="#0E853E" fillOpacity="0.18" />
        {/* Palm Trees */}
        <path d="M220 75 L220 44" stroke="#0E853E" strokeOpacity="0.25" strokeWidth="3" />
        <path
          d="M220 44 C210 38, 200 42, 198 48 M220 44 C230 38, 240 42, 242 48 M220 44 C214 32, 226 32, 220 44"
          stroke="#0E853E"
          strokeOpacity="0.25"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        {/* Monument silhouette */}
        <path d="M392 74 L400 22 L408 74 Z" fill="#065F2A" fillOpacity="0.25" />
        <path
          d="M0 78 C240 94, 560 94, 800 76 L800 90 L0 90 Z"
          fill="#0E853E"
          fillOpacity="0.25"
        />
      </svg>
    </div>
  );
}
