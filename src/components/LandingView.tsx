import { useState } from 'react';
import {
  ChevronRight,
  Store,
  Info,
  ShieldCheck,
  X,
  MapPin,
  PhoneCall,
  LogIn,
  Lock,
} from 'lucide-react';
import {
  GuineGoBusEmblem,
  GuineGoFlagRibbonBottom,
  GuineGoLogo,
  GuineGoSkylineFooter,
} from './GuineGoBrand.tsx';
export { GuineGoLogo };
import { LanguageFlagSelector } from './LanguageSelector.tsx';
import { MobileAccessQRCard } from './MobileAccessQRCard.tsx';
import { useI18n } from '../lib/i18n.tsx';
import heroImg from '../assets/images/hero_guine_go_transport_1796577153457.jpg';
import aboutImg from '../assets/images/about_guine_go_route_1796577153796.jpg';

export type PublicRoute =
  | 'landing'
  | 'register'
  | 'login-paragem'
  | 'login-admin';

interface LandingViewProps {
  onNavigate: (route: PublicRoute) => void;
}

export function LandingView({ onNavigate }: LandingViewProps) {
  const [aboutOpen, setAboutOpen] = useState(false);
  const { t } = useI18n();

  return (
    <div className="min-h-screen bg-white text-[#111827] flex flex-col justify-between overflow-x-hidden">
      {/* Secção Superior Panorâmica fiel ao anexo: Céu + Logo + Bandeira/Idioma no canto + Monumento */}
      <section className="relative w-full bg-gradient-to-b from-[#94C9FA] via-[#CBE6FD] to-[#E9F5FD] overflow-hidden">
        {/* Fotografia panorâmica de Bissau integrada suavemente no fundo */}
        <div className="absolute inset-x-0 bottom-0 h-[72%] sm:h-[78%] pointer-events-none">
          <img
            src={heroImg}
            alt="Bissau — Guiné-Go"
            decoding="async"
            fetchPriority="high"
            className="w-full h-full object-cover object-center opacity-95"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#CBE6FD] via-[#CBE6FD]/35 to-transparent" />
        </div>

        {/* Barra superior com Bandeira da Guiné-Bissau / Idioma no canto direito */}
        <div className="relative z-20 max-w-6xl mx-auto px-4 sm:px-6 pt-4 flex items-center justify-end">
          <LanguageFlagSelector lightPill />
        </div>

        {/* Logotipo oficial fixo Guiné-Go + Título */}
        <div className="relative z-10 max-w-4xl mx-auto px-4 pt-3 pb-24 sm:pb-32 flex flex-col items-center text-center">
          <GuineGoBusEmblem className="w-36 h-36 sm:w-44 sm:h-44 ring-4 ring-white/90 shadow-xl" />

          <div className="mt-2 inline-flex flex-col items-center">
            <h1 className="text-5xl sm:text-6xl font-black italic tracking-tight leading-none drop-shadow-[0_2px_8px_rgba(255,255,255,0.9)]">
              <span className="text-[#066A2E]">Guiné-</span>
              <span className="text-[#0F1F18]">Go</span>
            </h1>
            {/* Traço amarelo curvo abaixo de Guiné-Go */}
            <svg viewBox="0 0 220 12" className="w-44 h-2.5 mt-1" aria-hidden="true">
              <path
                d="M6 10 Q110 0 214 8"
                stroke="#FCD116"
                strokeWidth="4.5"
                strokeLinecap="round"
                fill="none"
              />
            </svg>
          </div>

          <p className="mt-1.5 text-sm sm:text-base font-bold italic text-[#0F1F18] drop-shadow-[0_1px_4px_rgba(255,255,255,0.95)]">
            {t.tagline}
          </p>
          <svg viewBox="0 0 180 8" className="w-36 h-2 mt-0.5" aria-hidden="true">
            <path
              d="M8 6 Q90 1 172 5"
              stroke="#0B7A37"
              strokeWidth="2.5"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        </div>

        {/* Onda curva Amarela e Verde exatamente como no modelo */}
        <svg
          viewBox="0 0 1440 125"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="relative z-10 w-full h-16 sm:h-24 block -mb-px pointer-events-none"
          preserveAspectRatio="none"
        >
          <path
            d="M0 78 C360 18, 860 112, 1440 8 L1440 125 L0 125 Z"
            fill="#FCD116"
          />
          <path
            d="M0 90 C380 28, 880 118, 1440 20 L1440 125 L0 125 Z"
            fill="#066A2E"
          />
          <path
            d="M0 108 C420 50, 920 124, 1440 36 L1440 125 L0 125 Z"
            fill="#FFFFFF"
          />
        </svg>
      </section>

      {/* Secção Branca Inferior: Frase principal + Botões pílula idênticos à imagem */}
      <main className="flex-1 flex flex-col items-center justify-center px-5 pt-2 pb-6 text-center bg-white">
        <div className="max-w-md w-full space-y-6">
          <div className="inline-flex flex-col items-center">
            <h2 className="text-2xl sm:text-3xl font-extrabold italic text-[#0F1F18] leading-snug text-balance">
              {t.heroTitle}
            </h2>
            <svg viewBox="0 0 180 8" className="w-36 h-2 mt-1.5" aria-hidden="true">
              <path
                d="M10 6 Q90 1 170 5"
                stroke="#0B7A37"
                strokeWidth="2.5"
                strokeLinecap="round"
                fill="none"
              />
            </svg>
          </div>

          <div className="space-y-3.5 max-w-xs mx-auto w-full">
            <button
              type="button"
              onClick={() => onNavigate('login-paragem')}
              className="w-full min-h-[54px] px-6 py-3 rounded-full bg-gradient-to-r from-[#045E28] via-[#0B7A37] to-[#118C42] text-white font-bold text-lg shadow-lg shadow-emerald-900/20 hover:brightness-105 active:scale-[0.99] transition-all flex items-center justify-between cursor-pointer"
            >
              <LogIn className="w-5 h-5 shrink-0 opacity-95" />
              <span>{t.enterBtn}</span>
              <ChevronRight className="w-5 h-5 shrink-0 opacity-95" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="w-full min-h-[54px] px-6 py-3 rounded-full bg-white text-[#0F1F18] border-2 border-[#0B7A37] font-bold text-base shadow-xs hover:bg-emerald-50 active:scale-[0.99] transition-all flex items-center justify-between cursor-pointer"
            >
              <Store className="w-5 h-5 text-[#064E23] shrink-0" />
              <span>{t.registerStopBtn}</span>
              <ChevronRight className="w-5 h-5 text-[#064E23] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 text-sm font-semibold text-gray-800 hover:text-[#064E23] transition-colors cursor-pointer pt-1"
            >
              <Info className="w-4 h-4 text-gray-700" />
              <span>{t.aboutBtn}</span>
            </button>
          </div>

          <div className="pt-2 flex justify-center w-full">
            <MobileAccessQRCard />
          </div>
        </div>
      </main>

      {/* Rodapé com faixa das cores da bandeira da Guiné-Bissau + porta discreta da Administração */}
      <footer className="relative mt-4">
        <div className="opacity-35 -mb-4 pointer-events-none">
          <GuineGoSkylineFooter />
        </div>
        <div className="relative z-10 pointer-events-none">
          <GuineGoFlagRibbonBottom />
        </div>
        <button
          type="button"
          onClick={() => onNavigate('login-admin')}
          title={t.adminAccess}
          aria-label={t.adminAccess}
          className="absolute bottom-2.5 right-3.5 z-20 w-9 h-9 rounded-full bg-white/85 hover:bg-white text-[#064E23] border border-emerald-900/15 shadow-sm flex items-center justify-center transition-all hover:scale-105 cursor-pointer"
        >
          <Lock className="w-4 h-4" />
        </button>
      </footer>

      {/* Modal Sobre o Guiné-Go */}
      {aboutOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <GuineGoLogo />
              <button
                type="button"
                onClick={() => setAboutOpen(false)}
                className="p-2 text-gray-500 hover:bg-gray-100 rounded-full cursor-pointer"
                aria-label={t.closeBtn}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden border border-gray-200">
              <img
                src={aboutImg}
                alt="Guiné-Go"
                loading="lazy"
                decoding="async"
                className="w-full h-44 object-cover"
              />
            </div>

            <div className="space-y-2">
              <h3 className="text-xl font-bold text-[#064E23]">{t.aboutBtn}</h3>
              <p className="text-sm text-gray-600 leading-relaxed">{t.aboutDesc}</p>
            </div>

            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <div className="bg-[#F6F8F7] rounded-2xl p-3.5 space-y-1.5">
                <MapPin className="w-4 h-4 text-[#0E853E]" />
                <p className="font-semibold text-gray-900">{t.stopAreaTitle}</p>
                <p className="text-gray-600">{t.stopAreaDesc}</p>
              </div>
              <div className="bg-[#F6F8F7] rounded-2xl p-3.5 space-y-1.5">
                <PhoneCall className="w-4 h-4 text-[#0E853E]" />
                <p className="font-semibold text-gray-900">{t.phoneValidationTitle}</p>
                <p className="text-gray-600">{t.phoneValidationDesc}</p>
              </div>
              <div className="bg-[#F6F8F7] rounded-2xl p-3.5 space-y-1.5">
                <ShieldCheck className="w-4 h-4 text-[#0E853E]" />
                <p className="font-semibold text-gray-900">{t.masterAdminTitle}</p>
                <p className="text-gray-600">{t.masterAdminDesc}</p>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setAboutOpen(false);
                  onNavigate('register');
                }}
                className="px-5 py-2.5 rounded-full bg-[#0B7A37] text-white text-sm font-semibold cursor-pointer"
              >
                {t.registerStopBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
