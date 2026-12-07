import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';
import { APP_LANGUAGES, type AppLanguage, useI18n } from '../lib/i18n.tsx';

function CircularFlagIcon({ code }: { code: AppLanguage }) {
  if (code === 'pt') {
    return (
      <svg viewBox="0 0 36 36" className="w-7 h-7 rounded-full shrink-0 shadow-xs" aria-hidden="true">
        <clipPath id="gb-flag-clip">
          <circle cx="18" cy="18" r="18" />
        </clipPath>
        <g clipPath="url(#gb-flag-clip)">
          <rect x="0" y="0" width="13" height="36" fill="#CE1126" />
          <rect x="13" y="0" width="23" height="18" fill="#FCD116" />
          <rect x="13" y="18" width="23" height="18" fill="#009E49" />
          <polygon
            points="6.5,12.5 7.8,16.4 11.9,16.4 8.6,18.8 9.8,22.7 6.5,20.3 3.2,22.7 4.4,18.8 1.1,16.4 5.2,16.4"
            fill="#111827"
          />
        </g>
      </svg>
    );
  }

  if (code === 'fr') {
    return (
      <svg viewBox="0 0 36 36" className="w-7 h-7 rounded-full shrink-0 shadow-xs" aria-hidden="true">
        <clipPath id="fr-flag-clip">
          <circle cx="18" cy="18" r="18" />
        </clipPath>
        <g clipPath="url(#fr-flag-clip)">
          <rect x="0" y="0" width="12" height="36" fill="#0055A4" />
          <rect x="12" y="0" width="12" height="36" fill="#FFFFFF" />
          <rect x="24" y="0" width="12" height="36" fill="#EF4135" />
        </g>
      </svg>
    );
  }

  if (code === 'en') {
    return (
      <svg viewBox="0 0 36 36" className="w-7 h-7 rounded-full shrink-0 shadow-xs" aria-hidden="true">
        <clipPath id="en-flag-clip">
          <circle cx="18" cy="18" r="18" />
        </clipPath>
        <g clipPath="url(#en-flag-clip)">
          <rect width="36" height="36" fill="#012169" />
          <path d="M0 0 L36 36 M36 0 L0 36" stroke="#FFFFFF" strokeWidth="6" />
          <path d="M0 0 L36 36 M36 0 L0 36" stroke="#C8102E" strokeWidth="3" />
          <path d="M18 0 V36 M0 18 H36" stroke="#FFFFFF" strokeWidth="9" />
          <path d="M18 0 V36 M0 18 H36" stroke="#C8102E" strokeWidth="5" />
        </g>
      </svg>
    );
  }

  if (code === 'es') {
    return (
      <svg viewBox="0 0 36 36" className="w-7 h-7 rounded-full shrink-0 shadow-xs" aria-hidden="true">
        <clipPath id="es-flag-clip">
          <circle cx="18" cy="18" r="18" />
        </clipPath>
        <g clipPath="url(#es-flag-clip)">
          <rect x="0" y="0" width="36" height="9" fill="#AA151B" />
          <rect x="0" y="9" width="36" height="18" fill="#F1BF00" />
          <rect x="0" y="27" width="36" height="9" fill="#AA151B" />
        </g>
      </svg>
    );
  }

  if (code === 'zh') {
    return (
      <svg viewBox="0 0 36 36" className="w-7 h-7 rounded-full shrink-0 shadow-xs" aria-hidden="true">
        <clipPath id="zh-flag-clip">
          <circle cx="18" cy="18" r="18" />
        </clipPath>
        <g clipPath="url(#zh-flag-clip)">
          <rect width="36" height="36" fill="#DE2910" />
          <polygon
            points="9,6 10.4,10.2 14.8,10.2 11.2,12.8 12.6,17 9,14.4 5.4,17 6.8,12.8 3.2,10.2 7.6,10.2"
            fill="#FFDE00"
          />
          <circle cx="17" cy="6" r="1.3" fill="#FFDE00" />
          <circle cx="19.5" cy="9.5" r="1.3" fill="#FFDE00" />
          <circle cx="19" cy="14" r="1.3" fill="#FFDE00" />
          <circle cx="16.5" cy="17.5" r="1.3" fill="#FFDE00" />
        </g>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 36 36" className="w-7 h-7 rounded-full shrink-0 shadow-xs" aria-hidden="true">
      <clipPath id="ar-flag-clip">
        <circle cx="18" cy="18" r="18" />
      </clipPath>
      <g clipPath="url(#ar-flag-clip)">
        <rect width="36" height="36" fill="#006C35" />
        <rect x="9" y="16" width="18" height="3" rx="1.5" fill="#FFFFFF" />
        <rect x="11" y="21" width="14" height="2" rx="1" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

/**
 * Seletor circular de idioma renderizado com Portal no body para nunca ficar
 * cortado por containers com overflow-hidden (como cabeçalhos de formulário).
 */
export function LanguageFlagSelector({
  lightPill = true,
}: {
  lightPill?: boolean;
}) {
  const { language, setLanguage } = useI18n();
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({
    top: 56,
    left: 16,
  });

  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const updateMenuPosition = () => {
    const btn = buttonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const menuWidth = 232;
    const viewportWidth = window.innerWidth;
    const preferredLeft = rect.right - menuWidth;
    const clampedLeft = Math.max(
      12,
      Math.min(preferredLeft, viewportWidth - menuWidth - 12),
    );
    setMenuPos({
      top: rect.bottom + 8,
      left: clampedLeft,
    });
  };

  useEffect(() => {
    if (!open) return;
    updateMenuPosition();

    const handleReposition = () => updateMenuPosition();
    const onOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        buttonRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    document.addEventListener('mousedown', onOutsideClick);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
      document.removeEventListener('mousedown', onOutsideClick);
    };
  }, [open]);

  const current =
    APP_LANGUAGES.find((item) => item.code === language) ?? APP_LANGUAGES[0];

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          if (!open) updateMenuPosition();
          setOpen((prev) => !prev);
        }}
        className={`relative z-30 inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full border transition-all shadow-sm cursor-pointer ${
          lightPill
            ? 'bg-white/95 backdrop-blur-xs border-gray-200/80 text-gray-800 hover:bg-white'
            : 'bg-white/15 backdrop-blur-xs border-white/30 text-white hover:bg-white/25'
        }`}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={`Idioma: ${current.nativeName}`}
      >
        <CircularFlagIcon code={language} />
        <ChevronDown className="w-3.5 h-3.5 opacity-80" />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: 'fixed',
              top: `${menuPos.top}px`,
              left: `${menuPos.left}px`,
              width: '232px',
            }}
            className="bg-white rounded-2xl shadow-2xl border border-gray-200 py-1.5 z-[9999] overflow-hidden"
          >
            <div className="px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-400 border-b border-gray-100">
              Idioma / Language
            </div>
            {APP_LANGUAGES.map((opt) => {
              const active = opt.code === language;
              return (
                <button
                  key={opt.code}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    setLanguage(opt.code);
                    setOpen(false);
                  }}
                  className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left text-xs transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-50 text-[#064E23] font-bold'
                      : 'text-gray-700 hover:bg-gray-50 font-medium'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <CircularFlagIcon code={opt.code} />
                    <span className="truncate">{opt.nativeName}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 shrink-0">
                    <span className="text-[10px] font-mono text-gray-400">
                      {opt.shortCode}
                    </span>
                    {active && <Check className="w-3.5 h-3.5 text-[#0B7A37]" />}
                  </span>
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}
