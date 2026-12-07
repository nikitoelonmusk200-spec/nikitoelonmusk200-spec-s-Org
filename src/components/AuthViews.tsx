import { useEffect, useState, type FormEvent } from 'react';
import {
  ChevronLeft,
  Bell,
  Mail,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  KeyRound,
  Shield,
  User,
  Clock,
  Fingerprint,
  Store,
} from 'lucide-react';
import type { PublicKeyCredentialRequestOptionsJSON } from '@simplewebauthn/browser';
import { ApiError, apiRequest, setAuthToken } from '../lib/api.ts';
import { formatWebAuthnError, isRunningInsideIframe } from '../lib/webauthn.ts';
import type { Paragem, Profile } from '../types.ts';
import { type PublicRoute } from './LandingView.tsx';
import {
  GuineGoHorizontalLogo,
  GuineGoSkylineFooter,
} from './GuineGoBrand.tsx';
import { LanguageFlagSelector } from './LanguageSelector.tsx';
import { useI18n } from '../lib/i18n.tsx';
import { StatusTag } from './StatusTag.tsx';

function CurvedGreenHeader({
  onBack,
  onBellClick,
  title = 'Guiné-Go',
}: {
  onBack: () => void;
  onBellClick?: () => void;
  title?: string;
}) {
  return (
    <div className="relative bg-gradient-to-b from-[#045E28] to-[#0D843D] text-white">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-white/10 transition-colors cursor-pointer"
          aria-label="Voltar"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>

        <span className="text-lg font-bold tracking-tight">{title}</span>

        <div className="flex items-center gap-1.5">
          {onBellClick && (
            <button
              type="button"
              onClick={onBellClick}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Aviso de validação"
            >
              <Bell className="w-5 h-5" />
            </button>
          )}
          <LanguageFlagSelector lightPill={false} />
        </div>
      </div>

      {/* Curved white bottom wave */}
      <svg
        viewBox="0 0 1440 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-5 sm:h-7 block"
        preserveAspectRatio="none"
      >
        <path
          d="M0 32 C420 -8, 1020 -8, 1440 32 L1440 36 L0 36 Z"
          fill="#F4F7F5"
        />
      </svg>
    </div>
  );
}

interface LoginParagemViewProps {
  onNavigate: (route: PublicRoute) => void;
  onAuthenticated: (profile: Profile, paragem: Paragem) => void;
}

export function LoginParagemView({ onNavigate, onAuthenticated }: LoginParagemViewProps) {
  const { t } = useI18n();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoTip, setInfoTip] = useState<string | null>(null);
  const [blockedInfo, setBlockedInfo] = useState<{
    status: string;
    nome: string;
    motivo: string | null;
  } | null>(null);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [recoveryIdentifier, setRecoveryIdentifier] = useState('');
  const [recoveryMessage, setRecoveryMessage] = useState<string | null>(null);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBlockedInfo(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; profile: Profile; paragem: Paragem }>(
        '/api/auth/login-paragem',
        {
          method: 'POST',
          body: JSON.stringify({ identifier: identifier.trim(), password }),
        },
      );
      setAuthToken(res.token);
      onAuthenticated(res.profile, res.paragem);
    } catch (err) {
      if (err instanceof ApiError && typeof err.data.paragemStatus === 'string') {
        setBlockedInfo({
          status: err.data.paragemStatus,
          nome: String(err.data.paragemNome ?? 'Paragem'),
          motivo: typeof err.data.statusMotivo === 'string' ? err.data.statusMotivo : null,
        });
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Erro ao iniciar sessão.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRecover = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setRecoveryMessage(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/recover-password', {
        method: 'POST',
        body: JSON.stringify({ identifier: recoveryIdentifier.trim() }),
      });
      setRecoveryMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao solicitar recuperação.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7F5] flex flex-col">
      <CurvedGreenHeader
        onBack={() => onNavigate('landing')}
        onBellClick={() =>
          setInfoTip(
            'As paragens já registadas podem entrar com a sua senha em modo congelado. As atividades só são desbloqueadas após aprovação do Administrador Master.',
          )
        }
      />

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-4 sm:py-8">
        <div className="mb-5 text-center">
          <GuineGoHorizontalLogo />
        </div>

        <div className="w-full max-w-md bg-white rounded-3xl shadow-sm border border-gray-100 p-6 sm:p-8 space-y-5">
          <div className="text-center space-y-1">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-emerald-50 text-[#0B7A37] mx-auto">
              <Store className="w-5 h-5" />
            </div>
            <h1 className="text-2xl font-bold text-[#111827]">
              {recoveryMode ? t.forgotPassword : t.loginTitle}
            </h1>
            <p className="text-sm text-gray-500">
              {recoveryMode
                ? t.identifierPlaceholder
                : t.loginSubtitle}
            </p>
          </div>

          {infoTip && (
            <div className="bg-emerald-50 border border-emerald-200 text-[#064E23] text-xs rounded-2xl p-3.5">
              {infoTip}
            </div>
          )}

          {blockedInfo?.status === 'PENDING' ? (
            /* D. Página de registo pendente */
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                <Clock className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-mono font-semibold text-amber-800">
                  ESTADO: PENDING · {blockedInfo.nome}
                </p>
                <h2 className="text-lg font-bold text-[#064E23]">
                  Registo Pendente de Aprovação
                </h2>
              </div>
              <p className="text-sm text-gray-700 leading-relaxed">
                O seu pedido de registo foi recebido e aguarda validação telefónica e aprovação do Administrador Master.
              </p>
              <button
                type="button"
                onClick={() => {
                  setBlockedInfo(null);
                  setError(null);
                }}
                className="w-full py-2.5 rounded-full bg-white border border-amber-300 text-amber-900 text-xs font-semibold hover:bg-amber-100/60 cursor-pointer"
              >
                Tentar outra conta
              </button>
            </div>
          ) : (
            error && (
              <div className="bg-red-50 border border-red-200 rounded-2xl p-4 space-y-2">
                {blockedInfo && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-gray-900">{blockedInfo.nome}</span>
                    <StatusTag value={blockedInfo.status} />
                  </div>
                )}
                <p className="text-sm text-red-800">{error}</p>
                {blockedInfo?.motivo && (
                  <p className="text-xs text-red-700">Motivo: {blockedInfo.motivo}</p>
                )}
              </div>
            )
          )}

          {recoveryMessage && (
            <div className="bg-emerald-50 border border-emerald-200 text-[#064E23] text-sm rounded-2xl p-4">
              {recoveryMessage}
            </div>
          )}

          {recoveryMode ? (
            <form onSubmit={handleRecover} className="space-y-4">
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={recoveryIdentifier}
                  onChange={(e) => setRecoveryIdentifier(e.target.value)}
                  placeholder="Email ou Telefone"
                  className="w-full pl-11 pr-4 py-3.5 text-sm bg-[#F8FAF9] border border-gray-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0B7A37]"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[48px] py-3 rounded-full bg-gradient-to-r from-[#045E28] to-[#118C42] text-white text-sm font-semibold shadow-sm hover:brightness-105 disabled:opacity-60 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                <span>{loading ? 'A enviar...' : 'Solicitar Recuperação'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRecoveryMode(false);
                  setError(null);
                  setRecoveryMessage(null);
                }}
                className="w-full text-sm font-medium text-[#0B7A37] hover:underline cursor-pointer"
              >
                Voltar para Iniciar Sessão
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={t.identifierPlaceholder}
                  className="w-full pl-11 pr-4 py-3.5 text-sm bg-[#F8FAF9] border border-gray-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0B7A37]"
                  required
                />
              </div>

              <div className="relative">
                <Lock className="w-4 h-4 text-gray-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.passwordPlaceholder}
                  className="w-full pl-11 pr-11 py-3.5 text-sm bg-[#F8FAF9] border border-gray-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0B7A37]"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-gray-500 hover:text-gray-800 cursor-pointer"
                  aria-label="Mostrar ou ocultar palavra-passe"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <div className="flex items-center justify-between text-xs pt-0.5">
                <label className="inline-flex items-center gap-2 text-gray-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-gray-300 accent-[#0B7A37]"
                  />
                  <span>{t.rememberMe}</span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setRecoveryMode(true);
                    setError(null);
                  }}
                  className="font-semibold text-[#0B7A37] hover:underline cursor-pointer"
                >
                  {t.forgotPassword}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[50px] py-3 rounded-full bg-gradient-to-r from-[#045E28] to-[#118C42] text-white text-base font-semibold shadow-md shadow-emerald-900/15 hover:brightness-105 disabled:opacity-60 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{loading ? '...' : t.enterBtn}</span>
              </button>
            </form>
          )}
        </div>

        <p className="text-sm text-gray-700 mt-6">
          {t.noAccount}{' '}
          <button
            type="button"
            onClick={() => onNavigate('register')}
            className="font-bold text-[#0B7A37] hover:underline cursor-pointer"
          >
            {t.registerHere}
          </button>
        </p>
      </main>

      <GuineGoSkylineFooter />
    </div>
  );
}

interface LoginAdminViewProps {
  onNavigate: (route: PublicRoute) => void;
  onAuthenticated: (profile: Profile) => void;
}

type AdminLoginApiResponse =
  | { token: string; profile: Profile; requiresBiometric?: false }
  | {
      requiresBiometric: true;
      challengeId: string;
      options: PublicKeyCredentialRequestOptionsJSON;
      profilePreview?: { full_name: string; email: string | null };
    };

export function LoginAdminView({ onNavigate, onAuthenticated }: LoginAdminViewProps) {
  const { t } = useI18n();
  const [needsBootstrap, setNeedsBootstrap] = useState<boolean | null>(null);
  const [fullName, setFullName] = useState('Administrador Master');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingBiometric, setPendingBiometric] = useState<{
    challengeId: string;
    options: PublicKeyCredentialRequestOptionsJSON;
    label: string;
  } | null>(null);
  const insideIframe = isRunningInsideIframe();

  useEffect(() => {
    apiRequest<{ needsBootstrap: boolean }>('/api/admin/setup-status')
      .then((res) => setNeedsBootstrap(res.needsBootstrap))
      .catch(() => setNeedsBootstrap(false));
  }, []);

  const completeBiometricChallenge = async (
    challengeId: string,
    options: PublicKeyCredentialRequestOptionsJSON,
  ) => {
    try {
      const { startAuthentication } = await import('@simplewebauthn/browser');
      const response = await startAuthentication({ optionsJSON: options });
      const finishRes = await apiRequest<{ token: string; profile: Profile }>(
        '/api/auth/login-admin-biometric/finish',
        {
          method: 'POST',
          body: JSON.stringify({ challengeId, response }),
        },
      );
      setAuthToken(finishRes.token);
      setPendingBiometric(null);
      onAuthenticated(finishRes.profile);
    } catch (err) {
      throw new Error(formatWebAuthnError(err));
    }
  };

  const handleBootstrap = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; profile: Profile }>('/api/admin/bootstrap', {
        method: 'POST',
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          confirmPassword,
        }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao configurar Administrador Master.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<AdminLoginApiResponse>('/api/auth/login-admin', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      if (res.requiresBiometric) {
        const label = res.profilePreview?.email ?? email.trim();
        setPendingBiometric({
          challengeId: res.challengeId,
          options: res.options,
          label,
        });
        await completeBiometricChallenge(res.challengeId, res.options);
        return;
      }
      setAuthToken(res.token);
      onAuthenticated(res.profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Credenciais inválidas.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAdminSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      const [{ signInWithPopup }, { auth, googleAuthProvider }] = await Promise.all([
        import('firebase/auth'),
        import('../lib/firebase.ts'),
      ]);
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await cred.user.getIdToken();
      const res = await apiRequest<AdminLoginApiResponse>(
        '/api/auth/login-admin-google',
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${idToken}` },
          body: JSON.stringify({ idToken }),
        },
      );
      if (res.requiresBiometric) {
        const label = res.profilePreview?.email ?? cred.user.email ?? 'Administrador Master';
        setPendingBiometric({
          challengeId: res.challengeId,
          options: res.options,
          label,
        });
        await completeBiometricChallenge(res.challengeId, res.options);
        return;
      }
      setAuthToken(res.token);
      onAuthenticated(res.profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível entrar com a conta Google.');
    } finally {
      setLoading(false);
    }
  };

  const handleDirectBiometricSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      const startRes = await apiRequest<{
        challengeId: string;
        options: PublicKeyCredentialRequestOptionsJSON;
      }>('/api/auth/login-admin-biometric/start', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() || undefined }),
      });
      await completeBiometricChallenge(startRes.challengeId, startRes.options);
    } catch (err) {
      setError(err instanceof Error ? err.message : formatWebAuthnError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRetryPendingBiometric = async () => {
    if (!pendingBiometric) return;
    setError(null);
    setLoading(true);
    try {
      // Request fresh challenge for this admin email so expired challenges are replaced automatically
      const startRes = await apiRequest<{
        challengeId: string;
        options: PublicKeyCredentialRequestOptionsJSON;
      }>('/api/auth/login-admin-biometric/start', {
        method: 'POST',
        body: JSON.stringify({ email: pendingBiometric.label }),
      });
      setPendingBiometric((prev) =>
        prev
          ? {
              ...prev,
              challengeId: startRes.challengeId,
              options: startRes.options,
            }
          : null,
      );
      await completeBiometricChallenge(startRes.challengeId, startRes.options);
    } catch (err) {
      setError(err instanceof Error ? err.message : formatWebAuthnError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7F5] flex flex-col">
      <CurvedGreenHeader onBack={() => onNavigate('landing')} />

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-4 sm:py-8">
        <div className="mb-5 text-center">
          <GuineGoHorizontalLogo />
        </div>

        <div className="w-full max-w-md bg-white rounded-3xl shadow-sm border border-gray-100 p-6 sm:p-8 space-y-5">
          <div className="text-center space-y-1">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-emerald-50 text-[#0B7A37] mx-auto">
              <Shield className="w-5 h-5" />
            </div>
            <h1 className="text-2xl font-bold text-[#111827]">
              {needsBootstrap ? 'Ativar Administrador Master' : t.adminLoginTitle}
            </h1>
            <p className="text-sm text-gray-500">
              {needsBootstrap
                ? 'Crie a conta principal do Administrador Master para gerir a plataforma'
                : t.adminLoginSubtitle}
            </p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-800 text-sm rounded-2xl p-3.5">
              {error}
            </div>
          )}

          {needsBootstrap === null ? (
            <div className="py-6 text-center text-sm text-gray-500">
              A verificar estado da administração...
            </div>
          ) : pendingBiometric ? (
            <div className="space-y-4 bg-[#F8FAF9] border border-emerald-200 rounded-2xl p-5 text-center">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-[#0B7A37] flex items-center justify-center mx-auto">
                <Fingerprint className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[#064E23]">
                  Confirme com a Impressão Digital
                </h2>
                <p className="text-xs text-gray-600">
                  A sua conta ({pendingBiometric.label}) exige confirmação biométrica do telemóvel
                  para concluir a entrada.
                </p>
              </div>
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleRetryPendingBiometric}
                  className="w-full min-h-[48px] py-2.5 px-4 rounded-full bg-gradient-to-r from-[#045E28] to-[#118C42] text-white text-sm font-semibold shadow-sm flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  <Fingerprint className="w-4 h-4" />
                  <span>{loading ? 'A aguardar sensor...' : 'Tocar no Sensor Agora'}</span>
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setPendingBiometric(null);
                    setError(null);
                  }}
                  className="w-full py-2 text-xs font-semibold text-gray-600 hover:text-gray-900 cursor-pointer"
                >
                  Voltar
                </button>
              </div>
            </div>
          ) : needsBootstrap ? (
            <form onSubmit={handleBootstrap} className="space-y-3.5">
              <div className="relative">
                <User className="w-4 h-4 text-gray-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nome completo"
                  className="w-full pl-11 pr-4 py-3 text-sm bg-[#F8FAF9] border border-gray-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0B7A37]"
                  required
                />
              </div>

              <div className="relative">
                <Mail className="w-4 h-4 text-gray-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email administrativo"
                  className="w-full pl-11 pr-4 py-3 text-sm bg-[#F8FAF9] border border-gray-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0B7A37]"
                  required
                />
              </div>

              <div className="relative">
                <Lock className="w-4 h-4 text-gray-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Palavra-passe (mín. 6 caracteres)"
                  className="w-full pl-11 pr-11 py-3 text-sm bg-[#F8FAF9] border border-gray-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0B7A37]"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-gray-500 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <div className="relative">
                <Lock className="w-4 h-4 text-gray-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirmar palavra-passe"
                  className="w-full pl-11 pr-4 py-3 text-sm bg-[#F8FAF9] border border-gray-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0B7A37]"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[50px] py-3 rounded-full bg-gradient-to-r from-[#045E28] to-[#118C42] text-white text-base font-semibold shadow-md shadow-emerald-900/15 hover:brightness-105 disabled:opacity-60 transition-all cursor-pointer"
              >
                {loading ? 'A ativar...' : 'Ativar Administrador Master'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email administrativo"
                  className="w-full pl-11 pr-4 py-3.5 text-sm bg-[#F8FAF9] border border-gray-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0B7A37]"
                  required
                />
              </div>

              <div className="relative">
                <Lock className="w-4 h-4 text-gray-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Palavra-passe"
                  className="w-full pl-11 pr-11 py-3.5 text-sm bg-[#F8FAF9] border border-gray-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0B7A37]"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-gray-500 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[50px] py-3 rounded-full bg-gradient-to-r from-[#045E28] to-[#118C42] text-white text-base font-semibold shadow-md shadow-emerald-900/15 hover:brightness-105 disabled:opacity-60 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{loading ? 'A entrar...' : 'Entrar'}</span>
              </button>
            </form>
          )}

          {needsBootstrap !== null && !pendingBiometric && (
            <div className="pt-2 space-y-3">
              <div className="relative flex items-center justify-center">
                <span className="h-px w-full bg-gray-200" />
                <span className="bg-white px-3 text-[11px] font-medium text-gray-400 uppercase tracking-wider shrink-0">
                  ou
                </span>
                <span className="h-px w-full bg-gray-200" />
              </div>

              {!needsBootstrap && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleDirectBiometricSignIn}
                  className="w-full min-h-[48px] py-2.5 px-4 rounded-full border-2 border-[#0B7A37] bg-emerald-50/70 hover:bg-emerald-100/80 text-[#064E23] text-sm font-bold transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  <Fingerprint className="w-4 h-4 text-[#0B7A37]" />
                  <span>Entrar com Impressão Digital</span>
                </button>
              )}

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleAdminSignIn}
                className="w-full min-h-[46px] py-2.5 px-4 rounded-full border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-sm font-semibold transition-colors flex items-center justify-center gap-2.5 disabled:opacity-60 cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>Entrar com conta Google</span>
              </button>

              {insideIframe && !needsBootstrap && (
                <p className="text-[11px] text-center text-gray-500 leading-relaxed">
                  Nota: A impressão digital funciona no app instalado no telefone ou no link direto
                  (fora da pré-visualização do editor).
                </p>
              )}
            </div>
          )}
        </div>
      </main>

      <GuineGoSkylineFooter />
    </div>
  );
}
