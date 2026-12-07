import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Camera,
  Image as ImageIcon,
  X,
  Store,
  MapPin,
  Navigation,
  User,
  Phone,
  Lock,
  Eye,
  EyeOff,
  Check,
  Bell,
  MessageCircle,
  Map as MapIcon,
  ShieldAlert,
  Calendar,
  LogIn,
} from 'lucide-react';
import { apiRequest, readImageFileAsDataUrl, setAuthToken } from '../lib/api.ts';
import type { CidadeDestino, CityInfo, Paragem, Profile } from '../types.ts';
import { type PublicRoute } from './LandingView.tsx';
import {
  GuineGoBusEmblem,
  GuineGoFlagRibbonBottom,
  GuineGoSkylineFooter,
} from './GuineGoBrand.tsx';
import { LanguageFlagSelector } from './LanguageSelector.tsx';
import { useI18n } from '../lib/i18n.tsx';
import heroImg from '../assets/images/hero_guine_go_transport_1796577153457.jpg';

interface RegisterParagemViewProps {
  onNavigate: (route: PublicRoute) => void;
  onAuthenticated?: (profile: Profile, paragem: Paragem) => void;
}

const DEFAULT_CIDADES: CidadeDestino[] = ['Bissau', 'Gabú', 'Bafatá'];

export function RegisterParagemView({ onNavigate, onAuthenticated }: RegisterParagemViewProps) {
  const { t } = useI18n();
  const [cidades, setCidades] = useState<CidadeDestino[]>(DEFAULT_CIDADES);

  useEffect(() => {
    const loadCities = () => {
      apiRequest<{ cities: CityInfo[] }>('/api/cities', { cache: 'no-store' })
        .then((res) => {
          if (res.cities && res.cities.length > 0) {
            setCidades(res.cities.map((c) => c.name));
          }
        })
        .catch(() => {
          // Fallback to default cities
        });
    };
    loadCities();
    window.addEventListener('focus', loadCities);
    return () => window.removeEventListener('focus', loadCities);
  }, []);

  // Exact 8 fields requested by the user
  const [nome, setNome] = useState('');
  const [cidadeOrigem, setCidadeOrigem] = useState<CidadeDestino | ''>('');
  const [cidadeDestino, setCidadeDestino] = useState<CidadeDestino | ''>('');
  const [responsavelNome, setResponsavelNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fotoUrl, setFotoUrl] = useState<string | null>(null);

  const [showPassword, setShowPassword] = useState(false);
  const [whatsappEnabled, setWhatsappEnabled] = useState(true);
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [termsOpen, setTermsOpen] = useState(false);
  const [bellInfo, setBellInfo] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationData, setConfirmationData] = useState<{
    token?: string;
    profile?: Profile;
    paragem: Paragem;
    message: string;
    whatsappActive: boolean;
  } | null>(null);

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      setFotoUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar fotografia.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (nome.trim().length < 3) {
      setError('Indique o Nome da Paragem (mínimo 3 caracteres).');
      return;
    }
    if (!cidadeOrigem) {
      setError('Selecione a Cidade de Localização.');
      return;
    }
    if (!cidadeDestino) {
      setError('Selecione a Cidade de Destino.');
      return;
    }
    if (cidadeOrigem === cidadeDestino) {
      setError('A Cidade de Destino deve ser diferente da Cidade de Localização.');
      return;
    }
    if (responsavelNome.trim().length < 3) {
      setError('Indique o Nome do Responsável (mínimo 3 caracteres).');
      return;
    }
    if (!/^\+?\d{7,15}$/.test(telefone.replace(/[\s\-().]/g, '').trim())) {
      setError('Indique um Contacto telefónico válido (7 a 15 dígitos).');
      return;
    }
    if (password.length < 6) {
      setError('A palavra-passe deve ter pelo menos 6 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setError('A confirmação da palavra-passe não coincide.');
      return;
    }
    if (!acceptedTerms) {
      setError('Aceite os termos e condições do Guiné-Go para continuar.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await apiRequest<{
        token?: string;
        profile?: Profile;
        paragem?: Paragem;
        paragemId: string;
        message: string;
      }>('/api/auth/register-paragem', {
        method: 'POST',
        body: JSON.stringify({
          nome: nome.trim(),
          cidadeOrigem,
          cidadeDestino,
          responsavelNome: responsavelNome.trim(),
          telefone: telefone.trim(),
          password,
          confirmPassword,
          fotoUrl,
        }),
      });
      if (result.token) {
        setAuthToken(result.token);
      }
      const createdParagem: Paragem = result.paragem ?? {
        id: result.paragemId,
        gestorId: result.profile?.id ?? '',
        nome: nome.trim(),
        cidadeOrigem,
        cidadeDestino,
        responsavelNome: responsavelNome.trim(),
        telefone: telefone.trim(),
        fotoUrl,
        status: 'PENDING',
        statusMotivo: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setConfirmationData({
        token: result.token,
        profile: result.profile,
        paragem: createdParagem,
        message: result.message,
        whatsappActive: whatsappEnabled,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao enviar registo.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F6F4] flex flex-col justify-between overflow-x-hidden">
      {/* Cabeçalho Curvo Verde + Banner Panorâmico idêntico à imagem de referência */}
      <header className="relative bg-white">
        {/* Camada decorativa superior com fundo verde curvo e cenário de Bissau */}
        <div className="relative bg-gradient-to-b from-[#E5F2FB] via-[#F2F8FD] to-white">
          {/* Topo curvo verde */}
          <div className="relative bg-gradient-to-r from-[#045E28] via-[#0B7A37] to-[#118C42] text-white">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-3.5 pb-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => onNavigate('landing')}
                className="w-10 h-10 flex items-center justify-center rounded-full bg-white text-[#064E23] shadow-sm hover:bg-emerald-50 transition-colors cursor-pointer"
                aria-label={t.backBtn}
              >
                <ChevronLeft className="w-6 h-6" />
              </button>

              <span className="text-xl sm:text-2xl font-black italic tracking-tight">
                Guiné-Go
              </span>

              <div className="flex items-center gap-2">
                <LanguageFlagSelector lightPill={false} />
                <button
                  type="button"
                  onClick={() => setBellInfo((prev) => !prev)}
                  className="relative w-10 h-10 flex items-center justify-center rounded-full hover:bg-white/15 transition-colors cursor-pointer"
                  aria-label="Aviso"
                >
                  <Bell className="w-5 h-5 text-white" />
                  <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#CE1126] text-white text-[9px] font-bold flex items-center justify-center">
                    1
                  </span>
                </button>
              </div>
            </div>

            {/* Onda curva inferior do cabeçalho verde */}
            <svg
              viewBox="0 0 1440 44"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="w-full h-6 sm:h-8 block -mb-px pointer-events-none"
              preserveAspectRatio="none"
            >
              <path
                d="M0 32 C380 4, 880 48, 1440 12 L1440 44 L0 44 Z"
                fill="#EAF4FB"
              />
            </svg>
          </div>

          {/* Faixa visual com o logotipo oficial fixo à esquerda e monumento de Bissau à direita */}
          <div className="relative max-w-4xl mx-auto px-4 sm:px-6 py-4 grid grid-cols-12 items-center gap-3">
            <div className="col-span-7 sm:col-span-6 flex items-center gap-3 z-10">
              <GuineGoBusEmblem className="w-16 h-16 sm:w-20 sm:h-20 ring-2 ring-white shadow-md" />
              <div>
                <div className="text-2xl sm:text-3xl font-black italic tracking-tight leading-none">
                  <span className="text-[#066A2E]">Guiné-</span>
                  <span className="text-[#0F1F18]">Go</span>
                </div>
                <p className="text-[11px] sm:text-xs font-bold text-gray-700 mt-1">
                  {t.tagline}
                </p>
                <svg viewBox="0 0 150 8" className="w-28 h-2 mt-0.5" aria-hidden="true">
                  <path d="M2 6 Q70 0 148 5" stroke="#CE1126" strokeWidth="2.5" fill="none" />
                  <path d="M35 7 Q95 2 148 5" stroke="#FCD116" strokeWidth="2" fill="none" />
                </svg>
              </div>
            </div>

            <div className="col-span-5 sm:col-span-6 relative h-24 sm:h-32 rounded-2xl overflow-hidden shadow-xs border border-white/70">
              <img
                src={heroImg}
                alt="Bissau — Guiné-Go"
                className="w-full h-full object-cover"
              />
              <svg
                viewBox="0 0 400 32"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="absolute bottom-0 inset-x-0 w-full h-6 pointer-events-none"
                preserveAspectRatio="none"
              >
                <path d="M0 24 C120 4, 260 28, 400 6 L400 32 L0 32 Z" fill="#FCD116" />
                <path d="M0 28 C130 10, 270 30, 400 12 L400 32 L0 32 Z" fill="#066A2E" />
              </svg>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center px-4 py-4">
        {bellInfo && (
          <div className="w-full max-w-xl mb-3 bg-emerald-50 border border-emerald-200 text-[#064E23] text-xs rounded-2xl px-4 py-3">
            {t.verificationNotice}
          </div>
        )}

        {confirmationData ? (
          /* Cartão Oficial de Confirmação de Cadastro Guiné-Go */
          <div className="w-full max-w-2xl bg-white border border-emerald-200 rounded-3xl shadow-lg overflow-hidden my-2">
            {/* Cabeçalho do Cartão com Emblema Guiné-Go */}
            <div className="bg-gradient-to-r from-[#045E28] via-[#0B7A37] to-[#118C42] text-white px-6 py-5 relative overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-4 relative z-10">
                <div className="flex items-center gap-3.5">
                  <GuineGoBusEmblem className="w-16 h-16 ring-2 ring-white shadow-md shrink-0" />
                  <div>
                    <p className="text-[11px] uppercase tracking-wider font-bold text-[#FCD116]">
                      Comprovativo Oficial de Registo
                    </p>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight">
                      Cartão de Confirmação Guiné-Go
                    </h1>
                    <p className="text-xs text-emerald-100 mt-0.5 font-mono">
                      Código: <span className="font-bold text-white">{confirmationData.paragem.id}</span>
                    </p>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-400 text-gray-950 text-xs font-extrabold shadow-xs">
                  <Clock className="w-3.5 h-3.5" />
                  <span>ESTADO: {confirmationData.paragem.status}</span>
                </span>
              </div>
            </div>

            <div className="p-6 space-y-5">
              {/* Aviso Obrigatório de Bloqueio até Aprovação */}
              <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div className="space-y-1 text-left">
                  <p className="text-sm font-extrabold text-amber-950">
                    Você não pode lançar nenhuma atividade até à aprovação do Administrador Master.
                  </p>
                  <p className="text-xs text-amber-900 leading-relaxed">
                    O seu cadastro foi gravado na base de dados permanente e não se perderá. Já pode
                    aceder ao seu painel com a sua palavra-passe para acompanhar o estado, mas todas
                    as operações (veículos, viagens e edições) ficam congeladas até à aprovação final.
                  </p>
                </div>
              </div>

              {/* Fotografia Carregada no Cadastro (se existir) */}
              {confirmationData.paragem.fotoUrl ? (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                    <Camera className="w-4 h-4 text-[#0B7A37]" />
                    <span>Fotografia da Paragem Carregada</span>
                  </p>
                  <div className="relative h-52 w-full rounded-2xl overflow-hidden border border-emerald-200 shadow-xs">
                    <img
                      src={confirmationData.paragem.fotoUrl}
                      alt={confirmationData.paragem.nome}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-gray-200 bg-[#F8FAF9] px-4 py-3 text-xs text-gray-500 flex items-center gap-2">
                  <Camera className="w-4 h-4 text-gray-400 shrink-0" />
                  <span>Nenhuma fotografia foi carregada no momento do cadastro.</span>
                </div>
              )}

              {/* Todas as Informações Submetidas */}
              <div className="bg-[#F8FAF9] border border-gray-200 rounded-2xl p-4 sm:p-5 grid sm:grid-cols-2 gap-3.5 text-sm">
                <div>
                  <p className="text-[11px] font-semibold text-gray-500 uppercase">Nome da Paragem</p>
                  <p className="font-bold text-gray-900 flex items-center gap-1.5 mt-0.5">
                    <Store className="w-4 h-4 text-[#0B7A37] shrink-0" />
                    <span>{confirmationData.paragem.nome}</span>
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-semibold text-gray-500 uppercase">Código do Registo</p>
                  <p className="font-mono font-bold text-[#064E23] mt-0.5">
                    {confirmationData.paragem.id}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-semibold text-gray-500 uppercase">Cidade de Localização</p>
                  <p className="font-semibold text-gray-900 flex items-center gap-1.5 mt-0.5">
                    <MapPin className="w-4 h-4 text-[#0B7A37] shrink-0" />
                    <span>{confirmationData.paragem.cidadeOrigem}</span>
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-semibold text-gray-500 uppercase">Cidade de Destino</p>
                  <p className="font-semibold text-gray-900 flex items-center gap-1.5 mt-0.5">
                    <Navigation className="w-4 h-4 text-[#0B7A37] shrink-0" />
                    <span>{confirmationData.paragem.cidadeDestino}</span>
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-semibold text-gray-500 uppercase">Responsável</p>
                  <p className="font-semibold text-gray-900 flex items-center gap-1.5 mt-0.5">
                    <User className="w-4 h-4 text-[#0B7A37] shrink-0" />
                    <span>{confirmationData.paragem.responsavelNome}</span>
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-semibold text-gray-500 uppercase">Contacto Telefónico</p>
                  <p className="font-mono font-bold text-gray-900 flex items-center gap-1.5 mt-0.5">
                    <Phone className="w-4 h-4 text-[#0B7A37] shrink-0" />
                    <span>{confirmationData.paragem.telefone}</span>
                    {confirmationData.whatsappActive && (
                      <span className="ml-1 px-2 py-0.5 rounded-full bg-emerald-100 text-[#064E23] text-[10px] font-sans font-bold">
                        WhatsApp
                      </span>
                    )}
                  </p>
                </div>

                <div className="sm:col-span-2 pt-2 border-t border-gray-200 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#0B7A37]" />
                    <span>
                      Registado em:{' '}
                      <strong className="font-mono">
                        {new Date(confirmationData.paragem.createdAt).toLocaleString('pt-PT')}
                      </strong>
                    </span>
                  </span>
                  <span className="font-semibold text-[#064E23]">
                    A aguardar validação e aprovação Master
                  </span>
                </div>
              </div>

              {/* Ações */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
                {onAuthenticated && confirmationData.profile ? (
                  <button
                    type="button"
                    onClick={() =>
                      onAuthenticated(confirmationData.profile!, confirmationData.paragem)
                    }
                    className="px-6 py-3 rounded-full bg-gradient-to-r from-[#045E28] to-[#118C42] text-white text-sm font-bold shadow-md hover:brightness-105 inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Entrar no Meu Painel (Modo Congelado)</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate('login-paragem')}
                    className="px-6 py-3 rounded-full bg-gradient-to-r from-[#045E28] to-[#118C42] text-white text-sm font-bold cursor-pointer"
                  >
                    {t.goToLoginBtn}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onNavigate('login-paragem')}
                  className="px-5 py-3 rounded-full bg-emerald-50 border border-emerald-300 text-[#064E23] text-sm font-semibold hover:bg-emerald-100 cursor-pointer"
                >
                  Ir para Login
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('landing')}
                  className="px-5 py-3 rounded-full bg-white border border-gray-300 text-gray-700 text-sm font-semibold hover:bg-gray-50 cursor-pointer"
                >
                  {t.goHomeBtn}
                </button>
              </div>
            </div>

            <GuineGoFlagRibbonBottom />
          </div>
        ) : (
          /* Cartão único exatamente como no modelo da imagem anexada */
          <div className="w-full max-w-xl bg-white rounded-3xl shadow-sm border border-gray-100 p-5 sm:p-7 space-y-4">
            {/* Cabeçalho do cartão com ícone circular verde + título e subtítulo */}
            <div className="flex flex-col items-center text-center space-y-1.5 pb-1">
              <div className="flex items-center justify-center gap-3">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#0B7A37] to-[#16A34A] text-white flex items-center justify-center shadow-sm shrink-0">
                  <Store className="w-6 h-6" />
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F1F18] tracking-tight">
                  {t.registerTitle}
                </h1>
              </div>
              <p className="text-xs sm:text-sm text-gray-600">
                {t.registerSubtitleSimple}
              </p>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-800 text-sm rounded-2xl p-3.5">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              {/* 1. Nome da Paragem */}
              <div className="relative flex items-center bg-[#F8FAF9] border border-gray-200 rounded-2xl px-3.5 py-1 focus-within:ring-2 focus-within:ring-[#0B7A37] focus-within:bg-white transition-all">
                <Store className="w-5 h-5 text-[#0B7A37] shrink-0" />
                <input
                  type="text"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder={`${t.stopNameLabel} *`}
                  aria-label={t.stopNameLabel}
                  className="w-full px-3 py-2.5 text-sm bg-transparent focus:outline-none text-gray-900 placeholder:text-gray-500"
                  required
                />
              </div>

              {/* 2. Cidade de Localização */}
              <div className="relative flex items-center bg-[#F8FAF9] border border-gray-200 rounded-2xl px-3.5 py-1 focus-within:ring-2 focus-within:ring-[#0B7A37] focus-within:bg-white transition-all">
                <MapPin className="w-5 h-5 text-[#0B7A37] shrink-0" />
                <select
                  value={cidadeOrigem}
                  onChange={(e) => {
                    const val = e.target.value as CidadeDestino | '';
                    setCidadeOrigem(val);
                    if (val && val === cidadeDestino) {
                      setCidadeDestino('');
                    }
                  }}
                  aria-label={t.originCityLabel}
                  className="w-full px-3 py-2.5 text-sm bg-transparent focus:outline-none text-gray-800 cursor-pointer"
                  required
                >
                  <option value="">{`${t.originCityLabel} *`}</option>
                  {cidades.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <MapIcon className="w-4 h-4 text-[#0B7A37] shrink-0 pointer-events-none mr-1" />
              </div>

              {/* 3. Cidade de Destino */}
              <div className="relative flex items-center bg-[#F8FAF9] border border-gray-200 rounded-2xl px-3.5 py-1 focus-within:ring-2 focus-within:ring-[#0B7A37] focus-within:bg-white transition-all">
                <Navigation className="w-5 h-5 text-[#0B7A37] shrink-0" />
                <select
                  value={cidadeDestino}
                  onChange={(e) => setCidadeDestino(e.target.value as CidadeDestino | '')}
                  aria-label={t.destCityLabel}
                  className="w-full px-3 py-2.5 text-sm bg-transparent focus:outline-none text-gray-800 cursor-pointer"
                  required
                >
                  <option value="">{`${t.destCityLabel} *`}</option>
                  {cidades.filter((c) => c !== cidadeOrigem).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {/* 4. Nome do Responsável */}
              <div className="relative flex items-center bg-[#F8FAF9] border border-gray-200 rounded-2xl px-3.5 py-1 focus-within:ring-2 focus-within:ring-[#0B7A37] focus-within:bg-white transition-all">
                <User className="w-5 h-5 text-[#0B7A37] shrink-0" />
                <input
                  type="text"
                  value={responsavelNome}
                  onChange={(e) => setResponsavelNome(e.target.value)}
                  placeholder={`${t.managerNameLabel} *`}
                  aria-label={t.managerNameLabel}
                  className="w-full px-3 py-2.5 text-sm bg-transparent focus:outline-none text-gray-900 placeholder:text-gray-500"
                  required
                />
              </div>

              {/* 5. Contacto telefónico + badge WhatsApp exatamente como na imagem */}
              <div className="flex items-stretch gap-2">
                <div className="flex-1 flex items-center bg-[#F8FAF9] border border-gray-200 rounded-2xl px-3.5 py-1 focus-within:ring-2 focus-within:ring-[#0B7A37] focus-within:bg-white transition-all min-w-0">
                  <Phone className="w-5 h-5 text-[#0B7A37] shrink-0" />
                  <input
                    type="tel"
                    value={telefone}
                    onChange={(e) => setTelefone(e.target.value)}
                    placeholder={`${t.phoneContactLabel} * (+245...)`}
                    aria-label={t.phoneContactLabel}
                    className="w-full px-3 py-2.5 text-sm font-mono bg-transparent focus:outline-none text-gray-900 placeholder:font-sans placeholder:text-gray-500"
                    required
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setWhatsappEnabled((prev) => !prev)}
                  className={`px-3.5 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 transition-all shrink-0 cursor-pointer ${
                    whatsappEnabled
                      ? 'bg-[#0B8A3E] text-white shadow-xs'
                      : 'bg-gray-100 text-gray-600 border border-gray-200'
                  }`}
                  title="WhatsApp disponível neste número"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp</span>
                </button>
              </div>

              {/* 6. Palavra-passe & 7. Confirmar palavra-passe */}
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="relative flex items-center bg-[#F8FAF9] border border-gray-200 rounded-2xl px-3.5 py-1 focus-within:ring-2 focus-within:ring-[#0B7A37] focus-within:bg-white transition-all">
                  <Lock className="w-5 h-5 text-[#0B7A37] shrink-0" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={`${t.passwordPlaceholder} *`}
                    aria-label={t.passwordPlaceholder}
                    className="w-full pl-3 pr-8 py-2.5 text-sm bg-transparent focus:outline-none text-gray-900 placeholder:text-gray-500"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="text-gray-500 hover:text-gray-800 cursor-pointer shrink-0"
                    aria-label="Mostrar palavra-passe"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <div className="relative flex items-center bg-[#F8FAF9] border border-gray-200 rounded-2xl px-3.5 py-1 focus-within:ring-2 focus-within:ring-[#0B7A37] focus-within:bg-white transition-all">
                  <Lock className="w-5 h-5 text-[#0B7A37] shrink-0" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={`${t.confirmPasswordLabel} *`}
                    aria-label={t.confirmPasswordLabel}
                    className="w-full px-3 py-2.5 text-sm bg-transparent focus:outline-none text-gray-900 placeholder:text-gray-500"
                    required
                  />
                </div>
              </div>

              {/* 8. Fotografia da paragem (opcional) estilo split da imagem */}
              {fotoUrl ? (
                <div className="relative w-full h-36 rounded-2xl overflow-hidden border border-emerald-200">
                  <img
                    src={fotoUrl}
                    alt={t.photoOptionalLabel}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setFotoUrl(null)}
                    className="absolute top-2 right-2 p-1.5 bg-white/95 text-gray-800 rounded-full shadow-xs cursor-pointer"
                    aria-label="Remover"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-12 gap-2 items-stretch">
                  <div className="col-span-7 flex items-center gap-2.5 bg-[#F8FAF9] border border-gray-200 rounded-2xl px-3.5 py-3 text-xs sm:text-sm text-gray-600">
                    <Camera className="w-5 h-5 text-[#0B7A37] shrink-0" />
                    <span className="truncate">{t.photoOptionalLabel}</span>
                  </div>
                  <label className="col-span-5 flex items-center justify-center gap-1.5 border border-dashed border-[#0B7A37] bg-emerald-50/40 rounded-2xl px-3 py-3 text-xs sm:text-sm font-bold text-[#064E23] hover:bg-emerald-50 transition-colors cursor-pointer">
                    <ImageIcon className="w-4 h-4 text-[#0B7A37] shrink-0" />
                    <span className="truncate">{t.choosePhotoBtn}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />
                  </label>
                </div>
              )}

              {/* Botão Submeter Pedido exatamente como na imagem */}
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[54px] px-5 py-3 rounded-full bg-gradient-to-r from-[#045E28] via-[#0B7A37] to-[#118C42] text-white text-base sm:text-lg font-bold shadow-lg shadow-emerald-900/20 hover:brightness-105 disabled:opacity-60 transition-all flex items-center justify-between cursor-pointer mt-1"
              >
                <span className="w-7 h-7 rounded-full bg-white text-[#0B7A37] flex items-center justify-center shrink-0">
                  <Check className="w-4 h-4 stroke-[3]" />
                </span>
                <span>{submitting ? '...' : t.submitOrderBtn}</span>
                <ChevronRight className="w-5 h-5 shrink-0" />
              </button>

              {/* Aceito os termos e condições do Guiné-Go */}
              <div className="flex items-center justify-center gap-2 pt-1 text-xs text-gray-700">
                <input
                  type="checkbox"
                  id="accept-terms"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#0B7A37] cursor-pointer"
                />
                <label htmlFor="accept-terms" className="cursor-pointer select-none">
                  {t.acceptTermsPrefix}{' '}
                  <button
                    type="button"
                    onClick={() => setTermsOpen(true)}
                    className="font-bold text-[#0B7A37] hover:underline cursor-pointer"
                  >
                    {t.acceptTermsLink}
                  </button>{' '}
                  {t.acceptTermsSuffix}
                </label>
              </div>
            </form>
          </div>
        )}

        <p className="text-sm text-center text-gray-700 mt-4">
          {t.alreadyHaveAccount}{' '}
          <button
            type="button"
            onClick={() => onNavigate('login-paragem')}
            className="font-bold text-[#0B7A37] hover:underline cursor-pointer"
          >
            {t.enterHere}
          </button>
        </p>
      </main>

      <footer className="pointer-events-none">
        <div className="opacity-45">
          <GuineGoSkylineFooter />
        </div>
        <div className="-mt-10 sm:-mt-14 relative z-10">
          <GuineGoFlagRibbonBottom />
        </div>
      </footer>

      {termsOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#064E23]">{t.termsModalTitle}</h3>
              <button
                type="button"
                onClick={() => setTermsOpen(false)}
                className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-gray-600 leading-relaxed">{t.termsModalBody}</p>
            <button
              type="button"
              onClick={() => {
                setAcceptedTerms(true);
                setTermsOpen(false);
              }}
              className="w-full py-2.5 rounded-full bg-[#0B7A37] text-white text-sm font-semibold cursor-pointer"
            >
              {t.closeBtn}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
