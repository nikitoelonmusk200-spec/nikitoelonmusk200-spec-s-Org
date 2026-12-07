import { Suspense, lazy, useState } from 'react';
import { apiRequest, getAuthToken, setAuthToken } from './lib/api.ts';
import { LanguageProvider } from './lib/i18n.tsx';
import type { Paragem, Profile } from './types.ts';
import { LandingView, type PublicRoute } from './components/LandingView.tsx';

const RegisterParagemView = lazy(() =>
  import('./components/RegisterParagemView.tsx').then((m) => ({
    default: m.RegisterParagemView,
  })),
);
const LoginParagemView = lazy(() =>
  import('./components/AuthViews.tsx').then((m) => ({
    default: m.LoginParagemView,
  })),
);
const LoginAdminView = lazy(() =>
  import('./components/AuthViews.tsx').then((m) => ({
    default: m.LoginAdminView,
  })),
);
const ParagemDashboard = lazy(() =>
  import('./components/ParagemDashboard.tsx').then((m) => ({
    default: m.ParagemDashboard,
  })),
);
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard.tsx').then((m) => ({
    default: m.AdminDashboard,
  })),
);

function RouteLoadingFallback() {
  return (
    <div className="min-h-screen bg-[#F6F8F7] flex flex-col items-center justify-center px-4">
      <div className="w-10 h-10 rounded-full border-3 border-[#0B7A37] border-t-transparent animate-spin" />
      <p className="mt-3 text-sm font-semibold text-[#064E23]">A abrir...</p>
    </div>
  );
}

function getInitialPublicRoute(): PublicRoute {
  if (typeof window === 'undefined') return 'landing';
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  if (path === '/admin') return 'login-admin';
  if (path === '/entrar') return 'login-paragem';
  if (path === '/registar') return 'register';
  return 'landing';
}

function GuineGoRouter() {
  const [publicRoute, setPublicRoute] = useState<PublicRoute>(getInitialPublicRoute);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [paragem, setParagem] = useState<Paragem | null>(null);

  const navigatePublic = (route: PublicRoute) => {
    setPublicRoute(route);
    if (typeof window !== 'undefined') {
      const targetPath =
        route === 'login-admin'
          ? '/admin'
          : route === 'login-paragem'
            ? '/entrar'
            : route === 'register'
              ? '/registar'
              : '/';
      if (window.location.pathname !== targetPath) {
        window.history.replaceState(null, '', targetPath);
      }
    }
  };

  const handleLogout = () => {
    const wasAdmin = profile?.role === 'ADMIN_MASTER';
    if (getAuthToken()) {
      void apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => {});
    }
    if (wasAdmin) {
      void Promise.all([import('firebase/auth'), import('./lib/firebase.ts')])
        .then(([{ signOut }, { auth }]) => signOut(auth))
        .catch(() => {});
    }
    setAuthToken(null);
    setProfile(null);
    setParagem(null);
    navigatePublic('landing');
  };

  if (profile?.role === 'ADMIN_MASTER') {
    return (
      <Suspense fallback={<RouteLoadingFallback />}>
        <AdminDashboard profile={profile} onLogout={handleLogout} />
      </Suspense>
    );
  }

  if (profile?.role === 'GESTOR_PARAGEM' && paragem) {
    return (
      <Suspense fallback={<RouteLoadingFallback />}>
        <ParagemDashboard
          profile={profile}
          paragem={paragem}
          onProfileUpdate={setProfile}
          onParagemUpdate={setParagem}
          onLogout={handleLogout}
        />
      </Suspense>
    );
  }

  if (publicRoute === 'register') {
    return (
      <Suspense fallback={<RouteLoadingFallback />}>
        <RegisterParagemView
          onNavigate={navigatePublic}
          onAuthenticated={(p, prg) => {
            setProfile(p);
            setParagem(prg);
          }}
        />
      </Suspense>
    );
  }

  if (publicRoute === 'login-paragem') {
    return (
      <Suspense fallback={<RouteLoadingFallback />}>
        <LoginParagemView
          onNavigate={navigatePublic}
          onAuthenticated={(p, prg) => {
            setProfile(p);
            setParagem(prg);
          }}
        />
      </Suspense>
    );
  }

  if (publicRoute === 'login-admin') {
    return (
      <Suspense fallback={<RouteLoadingFallback />}>
        <LoginAdminView
          onNavigate={navigatePublic}
          onAuthenticated={(p) => {
            setProfile(p);
            setParagem(null);
          }}
        />
      </Suspense>
    );
  }

  return <LandingView onNavigate={navigatePublic} />;
}

export default function App() {
  return (
    <LanguageProvider>
      <GuineGoRouter />
    </LanguageProvider>
  );
}
