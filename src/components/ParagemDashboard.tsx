import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  LayoutDashboard,
  MapPin,
  Bus,
  Route,
  CalendarClock,
  Bell,
  User,
  LogOut,
  Plus,
  History,
  Ban,
  Edit3,
  Menu,
  X,
  Upload,
  Home,
  Settings,
  ShieldAlert,
  RefreshCw,
  Lock,
  Camera,
  Store,
  Phone,
  Navigation,
  Calendar,
} from 'lucide-react';
import { ApiError, apiRequest, readImageFileAsDataUrl } from '../lib/api.ts';
import type {
  ActivityLog,
  CidadeDestino,
  CityInfo,
  NotificationItem,
  Paragem,
  Profile,
  Vehicle,
  VehicleState,
  VehicleType,
  Voyage,
  VoyageState,
} from '../types.ts';
import { GuineGoBusEmblem, GuineGoLogo } from './GuineGoBrand.tsx';
import { LanguageFlagSelector } from './LanguageSelector.tsx';
import { useI18n } from '../lib/i18n.tsx';
import { StatusTag } from './StatusTag.tsx';

type ParagemTab =
  | 'inicio'
  | 'paragem'
  | 'veiculos'
  | 'viagens'
  | 'horarios'
  | 'notificacoes'
  | 'perfil';

interface ParagemDashboardProps {
  profile: Profile;
  paragem: Paragem;
  onProfileUpdate: (profile: Profile) => void;
  onParagemUpdate: (paragem: Paragem) => void;
  onLogout: () => void;
}

const DEFAULT_CIDADES: CidadeDestino[] = ['Bissau', 'Gabú', 'Bafatá'];
const VEHICLE_TYPES: VehicleType[] = ['Autocarro', 'Mini-autocarro', 'Hiace', 'Carrinha', 'Outro'];
const VEHICLE_STATES: VehicleState[] = ['Ativo', 'Inativo', 'Em manutenção'];
const VOYAGE_STATES: VoyageState[] = [
  'Programada',
  'Ativa',
  'Em andamento',
  'Concluída',
  'Cancelada',
];

export function ParagemDashboard({
  profile,
  paragem,
  onProfileUpdate,
  onParagemUpdate,
  onLogout,
}: ParagemDashboardProps) {
  const { t } = useI18n();
  const [tab, setTab] = useState<ParagemTab>('inicio');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cidades, setCidades] = useState<CidadeDestino[]>(DEFAULT_CIDADES);

  const [metrics, setMetrics] = useState({
    totalVehicles: 0,
    activeVehicles: 0,
    scheduledVoyages: 0,
    activeVoyages: 0,
    unreadNotifications: 0,
  });
  const [upcomingDepartures, setUpcomingDepartures] = useState<Voyage[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [voyages, setVoyages] = useState<Voyage[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Vehicle modal/form state
  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [vMatricula, setVMatricula] = useState('');
  const [vMarca, setVMarca] = useState('');
  const [vModelo, setVModelo] = useState('');
  const [vTipo, setVTipo] = useState<VehicleType>('Hiace');
  const [vCapacidade, setVCapacidade] = useState('15');
  const [vEstado, setVEstado] = useState<VehicleState>('Ativo');
  const [vFotoUrl, setVFotoUrl] = useState<string | null>(null);

  // Vehicle history modal
  const [vehicleHistory, setVehicleHistory] = useState<{
    vehicle: Vehicle;
    voyages: Voyage[];
    logs: ActivityLog[];
  } | null>(null);

  // Voyage modal/form state
  const [voyageModalOpen, setVoyageModalOpen] = useState(false);
  const [editingVoyage, setEditingVoyage] = useState<Voyage | null>(null);
  const [yVehicleId, setYVehicleId] = useState('');
  const [yDestino, setYDestino] = useState<CidadeDestino>(paragem.cidadeDestino);
  const [yData, setYData] = useState(() => new Date().toISOString().slice(0, 10));
  const [yHora, setYHora] = useState('08:00');
  const [yCapacidade, setYCapacidade] = useState('15');
  const [yLugares, setYLugares] = useState('15');
  const [yObs, setYObs] = useState('');
  const [yEstado, setYEstado] = useState<VoyageState>('Programada');

  // Minha Paragem form state
  const [pNome, setPNome] = useState(paragem.nome);
  const [pCidadeOrigem, setPCidadeOrigem] = useState<CidadeDestino>(paragem.cidadeOrigem ?? 'Bissau');
  const [pCidade, setPCidade] = useState<CidadeDestino>(paragem.cidadeDestino);
  const [pResp, setPResp] = useState(paragem.responsavelNome);
  const [pFoto, setPFoto] = useState<string | null>(paragem.fotoUrl);

  // Meu Perfil form state
  const [profName, setProfName] = useState(profile.fullName);
  const [profEmail, setProfEmail] = useState(profile.email ?? '');
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');

  const isApproved = paragem.status === 'APPROVED';
  const [refreshingStatus, setRefreshingStatus] = useState(false);

  const handleActionError = (err: unknown, fallback: string) => {
    if (err instanceof ApiError && err.status === 401) {
      onLogout();
      return;
    }
    setErrorBanner(err instanceof Error ? err.message : fallback);
  };

  const loadAll = async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setErrorBanner(null);
    }
    try {
      const [dash, vehRes, voyRes, ntfRes, cityRes] = await Promise.all([
        apiRequest<{
          paragem: Paragem;
          metrics: typeof metrics;
          upcomingDepartures: Voyage[];
        }>('/api/paragem/dashboard'),
        apiRequest<{ vehicles: Vehicle[] }>('/api/paragem/vehicles'),
        apiRequest<{ voyages: Voyage[] }>('/api/paragem/voyages'),
        apiRequest<{ notifications: NotificationItem[] }>('/api/paragem/notifications'),
        apiRequest<{ cities: CityInfo[] }>('/api/cities', { cache: 'no-store' }).catch(() => ({
          cities: [],
        })),
      ]);
      onParagemUpdate(dash.paragem);
      if (!silent) {
        setPNome(dash.paragem.nome);
        setPCidadeOrigem(dash.paragem.cidadeOrigem ?? 'Bissau');
        setPCidade(dash.paragem.cidadeDestino);
        setPResp(dash.paragem.responsavelNome);
        setPFoto(dash.paragem.fotoUrl);
      }
      setMetrics(dash.metrics);
      setUpcomingDepartures(dash.upcomingDepartures);
      setVehicles(vehRes.vehicles);
      setVoyages(voyRes.voyages);
      setNotifications(ntfRes.notifications);
      if (cityRes.cities.length > 0) {
        setCidades(cityRes.cities.map((c) => c.name));
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onLogout();
        return;
      }
      if (!silent) {
        setErrorBanner(err instanceof Error ? err.message : 'Erro ao carregar dados da paragem.');
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  };

  const handleRefreshStatus = async () => {
    setRefreshingStatus(true);
    setErrorBanner(null);
    try {
      const me = await apiRequest<{ profile: Profile; paragem: Paragem | null }>('/api/auth/me');
      onProfileUpdate(me.profile);
      if (me.paragem) {
        onParagemUpdate(me.paragem);
        if (me.paragem.status === 'APPROVED' && paragem.status !== 'APPROVED') {
          flashSuccess('A sua paragem foi aprovada! Todas as funcionalidades estão agora ativas.');
        }
      }
      await loadAll();
    } catch (err) {
      handleActionError(err, 'Erro ao atualizar estado.');
    } finally {
      setRefreshingStatus(false);
    }
  };

  useEffect(() => {
    void loadAll(false);
    const intervalId = window.setInterval(() => {
      void loadAll(true);
    }, 20000);
    const onFocus = () => {
      void loadAll(true);
    };
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flashSuccess = (msg: string) => {
    setSuccessBanner(msg);
    window.setTimeout(() => setSuccessBanner(null), 4000);
  };

  const frozenErrorMsg = 'Não pode lançar nenhuma atividade até à aprovação do Administrador Master.';
  const adminVehicleLockMsg =
    'Este veículo foi bloqueado pelo Administrador Master e não pode ser editado ou desativado.';

  const openNewVehicle = () => {
    if (!isApproved) {
      setErrorBanner(frozenErrorMsg);
      return;
    }
    setEditingVehicle(null);
    setVMatricula('');
    setVMarca('');
    setVModelo('');
    setVTipo('Hiace');
    setVCapacidade('15');
    setVEstado('Ativo');
    setVFotoUrl(null);
    setVehicleModalOpen(true);
  };

  const openEditVehicle = (v: Vehicle) => {
    if (!isApproved) {
      setErrorBanner(frozenErrorMsg);
      return;
    }
    if (v.estado === 'Bloqueado') {
      setErrorBanner(adminVehicleLockMsg);
      return;
    }
    setEditingVehicle(v);
    setVMatricula(v.matricula);
    setVMarca(v.marca);
    setVModelo(v.modelo);
    setVTipo(v.tipo);
    setVCapacidade(String(v.capacidade));
    setVEstado(v.estado);
    setVFotoUrl(v.foto_url);
    setVehicleModalOpen(true);
  };

  const handleVehiclePhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      setVFotoUrl(dataUrl);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao carregar fotografia.');
    }
  };

  const handleSaveVehicle = async (e: FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);
    try {
      const body = JSON.stringify({
        matricula: vMatricula.trim().toUpperCase(),
        marca: vMarca.trim(),
        modelo: vModelo.trim(),
        tipo: vTipo,
        capacidade: Number(vCapacidade),
        estado: vEstado,
        fotoUrl: vFotoUrl,
      });

      if (editingVehicle) {
        await apiRequest(`/api/paragem/vehicles/${editingVehicle.id}`, { method: 'PUT', body });
        flashSuccess('Veículo atualizado com sucesso.');
      } else {
        await apiRequest('/api/paragem/vehicles', { method: 'POST', body });
        flashSuccess('Veículo cadastrado com sucesso.');
      }
      setVehicleModalOpen(false);
      await loadAll(true);
    } catch (err) {
      handleActionError(err, 'Erro ao guardar veículo.');
    }
  };

  const handleDeactivateVehicle = async (v: Vehicle) => {
    if (!isApproved) {
      setErrorBanner(frozenErrorMsg);
      return;
    }
    if (v.estado === 'Bloqueado') {
      setErrorBanner(adminVehicleLockMsg);
      return;
    }
    setErrorBanner(null);
    try {
      await apiRequest(`/api/paragem/vehicles/${v.id}/deactivate`, { method: 'PATCH' });
      flashSuccess(`Veículo ${v.matricula} desativado.`);
      await loadAll(true);
    } catch (err) {
      handleActionError(err, 'Erro ao desativar veículo.');
    }
  };

  const handleOpenVehicleHistory = async (v: Vehicle) => {
    setErrorBanner(null);
    try {
      const res = await apiRequest<{
        vehicle: Vehicle;
        voyages: Voyage[];
        logs: ActivityLog[];
      }>(`/api/paragem/vehicles/${v.id}/history`);
      setVehicleHistory(res);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao consultar histórico.');
    }
  };

  const openNewVoyage = () => {
    if (!isApproved) {
      setErrorBanner(frozenErrorMsg);
      return;
    }
    const firstActive = vehicles.find((v) => v.estado === 'Ativo');
    setEditingVoyage(null);
    setYVehicleId(firstActive?.id ?? '');
    setYDestino(paragem.cidadeDestino);
    setYData(new Date().toISOString().slice(0, 10));
    setYHora('08:00');
    const cap = firstActive ? String(firstActive.capacidade) : '15';
    setYCapacidade(cap);
    setYLugares(cap);
    setYObs('');
    setYEstado('Programada');
    setVoyageModalOpen(true);
  };

  const openEditVoyage = (v: Voyage) => {
    if (!isApproved) {
      setErrorBanner(frozenErrorMsg);
      return;
    }
    setEditingVoyage(v);
    setYVehicleId(v.vehicle_id);
    setYDestino(v.cidade_destino);
    setYData(v.data_partida);
    setYHora(v.hora_partida);
    setYCapacidade(String(v.capacidade_total));
    setYLugares(String(v.lugares_disponiveis));
    setYObs(v.observacoes ?? '');
    setYEstado(v.estado);
    setVoyageModalOpen(true);
  };

  const handleSaveVoyage = async (e: FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);
    try {
      const body = JSON.stringify({
        vehicleId: yVehicleId,
        cidadeDestino: yDestino,
        dataPartida: yData,
        horaPartida: yHora,
        capacidadeTotal: Number(yCapacidade),
        lugaresDisponiveis: Number(yLugares),
        observacoes: yObs.trim(),
        estado: yEstado,
      });

      if (editingVoyage) {
        await apiRequest(`/api/paragem/voyages/${editingVoyage.id}`, { method: 'PUT', body });
        flashSuccess('Viagem atualizada com sucesso.');
      } else {
        await apiRequest('/api/paragem/voyages', { method: 'POST', body });
        flashSuccess('Viagem programada com sucesso.');
      }
      setVoyageModalOpen(false);
      await loadAll(true);
    } catch (err) {
      handleActionError(err, 'Erro ao guardar viagem.');
    }
  };

  const handleCancelVoyage = async (v: Voyage) => {
    if (!isApproved) {
      setErrorBanner(frozenErrorMsg);
      return;
    }
    setErrorBanner(null);
    try {
      await apiRequest(`/api/paragem/voyages/${v.id}/cancel`, { method: 'PATCH' });
      flashSuccess('Viagem cancelada.');
      await loadAll(true);
    } catch (err) {
      handleActionError(err, 'Erro ao cancelar viagem.');
    }
  };

  const handleMarkNotificationRead = async (id: string) => {
    try {
      await apiRequest(`/api/paragem/notifications/${id}/read`, { method: 'PATCH' });
      await loadAll();
    } catch {
      // ignore
    }
  };

  const handleSaveParagem = async (e: FormEvent) => {
    e.preventDefault();
    if (!isApproved) {
      setErrorBanner(frozenErrorMsg);
      return;
    }
    setErrorBanner(null);
    try {
      const res = await apiRequest<{ paragem: Paragem }>('/api/paragem/me', {
        method: 'PUT',
        body: JSON.stringify({
          nome: pNome.trim(),
          cidadeOrigem: pCidadeOrigem,
          cidadeDestino: pCidade,
          responsavelNome: pResp.trim(),
          fotoUrl: pFoto,
        }),
      });
      onParagemUpdate(res.paragem);
      flashSuccess('Dados da paragem atualizados.');
    } catch (err) {
      handleActionError(err, 'Erro ao atualizar paragem.');
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!isApproved) {
      setErrorBanner(frozenErrorMsg);
      return;
    }
    setErrorBanner(null);
    try {
      const res = await apiRequest<{ profile: Profile }>('/api/paragem/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName: profName.trim(),
          email: profEmail.trim(),
          currentPassword: currPass,
          newPassword: newPass,
        }),
      });
      onProfileUpdate(res.profile);
      setCurrPass('');
      setNewPass('');
      flashSuccess('Perfil atualizado com sucesso.');
    } catch (err) {
      handleActionError(err, 'Erro ao atualizar perfil.');
    }
  };

  const navItems: { id: ParagemTab; label: string; icon: typeof LayoutDashboard; badge?: number }[] =
    [
      { id: 'inicio', label: 'Visão Geral', icon: LayoutDashboard },
      { id: 'paragem', label: 'Minha Paragem', icon: MapPin },
      { id: 'veiculos', label: 'Veículos', icon: Bus },
      { id: 'viagens', label: 'Viagens', icon: Route },
      { id: 'horarios', label: 'Horários', icon: CalendarClock },
      {
        id: 'notificacoes',
        label: 'Notificações',
        icon: Bell,
        badge: metrics.unreadNotifications > 0 ? metrics.unreadNotifications : undefined,
      },
      { id: 'perfil', label: 'Perfil', icon: User },
    ];

  return (
    <div className="min-h-screen bg-[#F2F5F3] flex pb-20 lg:pb-0">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white border-r border-gray-200 shrink-0">
        <div className="px-5 py-5 border-b border-gray-100">
          <GuineGoLogo />
          <p className="text-xs font-medium text-gray-500 mt-2 truncate">{paragem.nome}</p>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium rounded-xl transition-colors cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#045E28] to-[#0E853E] text-white shadow-xs'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`text-xs font-mono tabular-nums px-1.5 py-0.5 rounded ${
                      active ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-gray-100">
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50 rounded-xl transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Terminar Sessão</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 bg-white h-full border-r border-gray-200 flex flex-col">
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
              <GuineGoLogo />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-gray-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3.5 py-3 text-sm font-medium rounded-xl cursor-pointer ${
                      active ? 'bg-[#066A2E] text-white' : 'text-gray-700 hover:bg-gray-100'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                    {item.badge !== undefined && (
                      <span className="text-xs font-mono tabular-nums">{item.badge}</span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-gray-200">
              <button
                type="button"
                onClick={onLogout}
                className="w-full flex items-center gap-3 px-3.5 py-3 text-sm font-medium text-red-700 hover:bg-red-50 rounded-xl cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Terminar Sessão</span>
              </button>
            </div>
          </div>
          <div className="flex-1 bg-black/40" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Curved Deep Green Header Banner matching Screen 3 */}
        <div className="relative bg-gradient-to-br from-[#045926] via-[#086E31] to-[#118C42] text-white">
          <div className="max-w-6xl mx-auto px-5 pt-4 pb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-full hover:bg-white/10 cursor-pointer"
              aria-label="Abrir menu"
            >
              <Menu className="w-6 h-6" />
            </button>
            <span className="hidden lg:inline text-xs font-medium text-emerald-100">
              Área da Paragem · Destino {paragem.cidadeDestino}
            </span>

            <span className="text-lg font-bold tracking-tight">Guiné-Go</span>

            <div className="flex items-center gap-2">
              <LanguageFlagSelector lightPill={false} />
              <button
                type="button"
                onClick={() => setTab('perfil')}
                className="w-9 h-9 rounded-full bg-white/15 border border-white/40 flex items-center justify-center hover:bg-white/25 transition-colors cursor-pointer"
                aria-label={t.profileMenu}
              >
                <User className="w-4 h-4 text-white" />
              </button>
            </div>
          </div>

          <div className="max-w-6xl mx-auto px-5 pt-2 pb-6 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm text-emerald-100">{t.welcomePrefix}</p>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#E2F843] truncate">
                {paragem.nome}
              </h1>
              <p className="text-xs text-emerald-100 mt-1">
                Gestor: {paragem.responsavelNome} · Estado: {paragem.status}
              </p>
            </div>
            <div className="shrink-0 hidden xs:block sm:block">
              <GuineGoBusEmblem className="w-20 h-20 sm:w-24 sm:h-24 ring-2 ring-white/85" />
            </div>
          </div>

          <svg
            viewBox="0 0 1440 36"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-5 sm:h-6 block"
            preserveAspectRatio="none"
          >
            <path d="M0 30 C440 -10, 1000 36, 1440 8 L1440 36 L0 36 Z" fill="#F2F5F3" />
          </svg>
        </div>

        <main className="flex-1 px-4 sm:px-6 py-4 max-w-6xl w-full mx-auto space-y-6">
          {errorBanner && (
            <div className="bg-red-50 border border-red-200 text-red-800 text-sm rounded-2xl p-3.5 flex items-center justify-between gap-3">
              <span>{errorBanner}</span>
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                className="text-red-700 hover:text-red-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {successBanner && (
            <div className="bg-emerald-50 border border-emerald-200 text-[#064E23] text-sm rounded-2xl p-3.5">
              {successBanner}
            </div>
          )}

          {!isApproved && (
            <div className="bg-amber-50 border-2 border-amber-300 rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[11px] font-extrabold">
                      <Lock className="w-3 h-3" />
                      <span>MODO CONGELADO ({paragem.status})</span>
                    </span>
                  </div>
                  <p className="text-sm font-extrabold text-amber-950">
                    Você não pode lançar nenhuma atividade até à aprovação do Administrador Master.
                  </p>
                  <p className="text-xs text-amber-900 leading-relaxed">
                    {paragem.status === 'PENDING'
                      ? 'O seu cadastro está salvo com segurança. Todas as funções de veículos, viagens e edição ficam bloqueadas até o Administrador Master aprovar.'
                      : paragem.status === 'REJECTED'
                        ? `Este pedido foi rejeitado.${paragem.statusMotivo ? ` Motivo: ${paragem.statusMotivo}` : ''}`
                        : `A paragem está suspensa.${paragem.statusMotivo ? ` Motivo: ${paragem.statusMotivo}` : ''}`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRefreshStatus}
                disabled={refreshingStatus}
                className="px-4 py-2.5 rounded-full bg-[#0B7A37] text-white text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-[#045E28] shrink-0 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 ${refreshingStatus ? 'animate-spin' : ''}`} />
                <span>{refreshingStatus ? 'A verificar...' : 'Atualizar Estado'}</span>
              </button>
            </div>
          )}

          {loading ? (
            <div className="bg-white border border-gray-100 rounded-2xl p-10 text-center text-sm text-gray-500">
              A carregar dados da paragem...
            </div>
          ) : null}

          {!loading && tab === 'inicio' && (
            <div className="space-y-6">
              {!isApproved && (
                <div className="bg-white border border-emerald-200 rounded-3xl shadow-xs overflow-hidden">
                  <div className="bg-gradient-to-r from-[#045E28] to-[#118C42] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <GuineGoBusEmblem className="w-12 h-12 ring-2 ring-white shrink-0" />
                      <div>
                        <p className="text-[11px] uppercase tracking-wider font-bold text-[#FCD116]">
                          Cartão de Confirmação do Cadastro
                        </p>
                        <h2 className="text-base sm:text-lg font-extrabold">{paragem.nome}</h2>
                      </div>
                    </div>
                    <StatusTag value={paragem.status} />
                  </div>

                  <div className="p-5 grid md:grid-cols-12 gap-5 items-center">
                    {paragem.fotoUrl ? (
                      <div className="md:col-span-4 h-44 rounded-2xl overflow-hidden border border-gray-200">
                        <img
                          src={paragem.fotoUrl}
                          alt={paragem.nome}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="md:col-span-4 h-36 rounded-2xl border border-dashed border-gray-200 bg-[#F8FAF9] flex flex-col items-center justify-center text-xs text-gray-500 p-4 text-center gap-2">
                        <Camera className="w-6 h-6 text-gray-400" />
                        <span>Sem fotografia carregada no cadastro</span>
                      </div>
                    )}

                    <div className="md:col-span-8 grid sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                      <div className="bg-[#F8FAF9] rounded-xl p-3 border border-gray-100">
                        <p className="text-[11px] text-gray-500">Código da Paragem</p>
                        <p className="font-mono font-bold text-[#064E23]">{paragem.id}</p>
                      </div>
                      <div className="bg-[#F8FAF9] rounded-xl p-3 border border-gray-100">
                        <p className="text-[11px] text-gray-500 flex items-center gap-1">
                          <Store className="w-3.5 h-3.5 text-[#0B7A37]" />
                          <span>Nome da Paragem</span>
                        </p>
                        <p className="font-bold text-gray-900">{paragem.nome}</p>
                      </div>
                      <div className="bg-[#F8FAF9] rounded-xl p-3 border border-gray-100">
                        <p className="text-[11px] text-gray-500 flex items-center gap-1">
                          <Navigation className="w-3.5 h-3.5 text-[#0B7A37]" />
                          <span>Rota Registada</span>
                        </p>
                        <p className="font-semibold text-gray-900">
                          {paragem.cidadeOrigem ?? 'Bissau'} → {paragem.cidadeDestino}
                        </p>
                      </div>
                      <div className="bg-[#F8FAF9] rounded-xl p-3 border border-gray-100">
                        <p className="text-[11px] text-gray-500 flex items-center gap-1">
                          <User className="w-3.5 h-3.5 text-[#0B7A37]" />
                          <span>Responsável</span>
                        </p>
                        <p className="font-semibold text-gray-900">{paragem.responsavelNome}</p>
                      </div>
                      <div className="bg-[#F8FAF9] rounded-xl p-3 border border-gray-100">
                        <p className="text-[11px] text-gray-500 flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-[#0B7A37]" />
                          <span>Telefone</span>
                        </p>
                        <p className="font-mono font-bold text-gray-900">{paragem.telefone}</p>
                      </div>
                      <div className="bg-[#F8FAF9] rounded-xl p-3 border border-gray-100">
                        <p className="text-[11px] text-gray-500 flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-[#0B7A37]" />
                          <span>Data do Registo</span>
                        </p>
                        <p className="font-mono text-gray-800">
                          {new Date(paragem.createdAt).toLocaleString('pt-PT')}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Top Metric Cards matching Screen 3 */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
                <div className="bg-white rounded-2xl p-5 shadow-xs border border-gray-100 text-center space-y-1.5">
                  <Bus className="w-7 h-7 text-[#16A34A] mx-auto" />
                  <p className="text-xs font-medium text-gray-600">Total de Veículos</p>
                  <p className="text-3xl font-extrabold text-gray-900 tabular-nums">
                    {metrics.totalVehicles}
                  </p>
                  <p className="text-xs font-medium text-[#16A34A] tabular-nums">
                    {metrics.activeVehicles} ativos
                  </p>
                </div>

                <div className="bg-white rounded-2xl p-5 shadow-xs border border-gray-100 text-center space-y-1.5">
                  <Route className="w-7 h-7 text-[#1D64F2] mx-auto" />
                  <p className="text-xs font-medium text-gray-600">Viagens Ativas</p>
                  <p className="text-3xl font-extrabold text-gray-900 tabular-nums">
                    {metrics.activeVoyages}
                  </p>
                  <p className="text-xs font-medium text-[#1D64F2] tabular-nums">
                    {metrics.scheduledVoyages} programadas
                  </p>
                </div>

                <div className="bg-white rounded-2xl p-5 shadow-xs border border-gray-100 text-center space-y-1.5">
                  <CalendarClock className="w-7 h-7 text-[#F97316] mx-auto" />
                  <p className="text-xs font-medium text-gray-600">Viagens Programadas</p>
                  <p className="text-3xl font-extrabold text-gray-900 tabular-nums">
                    {metrics.scheduledVoyages}
                  </p>
                </div>

                <div className="bg-white rounded-2xl p-5 shadow-xs border border-gray-100 text-center space-y-1.5">
                  <Bell className="w-7 h-7 text-[#7C3AED] mx-auto" />
                  <p className="text-xs font-medium text-gray-600">Notificações</p>
                  <p className="text-3xl font-extrabold text-gray-900 tabular-nums">
                    {metrics.unreadNotifications}
                  </p>
                </div>
              </div>

              {/* Ações Rápidas Grid matching Screen 3 */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-gray-900">Ações Rápidas</h2>
                  {!isApproved && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Operações bloqueadas até aprovação</span>
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
                  <button
                    type="button"
                    onClick={openNewVehicle}
                    disabled={!isApproved}
                    className={`bg-white rounded-2xl p-5 shadow-xs border border-gray-100 transition-colors flex flex-col items-center gap-3 ${
                      isApproved
                        ? 'hover:border-emerald-200 cursor-pointer'
                        : 'opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <span className="w-12 h-12 rounded-full bg-[#10A347] text-white flex items-center justify-center shadow-xs">
                      {isApproved ? <Plus className="w-6 h-6" /> : <Lock className="w-5 h-5" />}
                    </span>
                    <span className="text-sm font-semibold text-gray-900">Novo Veículo</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!isApproved) {
                        setErrorBanner(frozenErrorMsg);
                        return;
                      }
                      if (vehicles.filter((v) => v.estado === 'Ativo').length > 0) {
                        openNewVoyage();
                      } else {
                        setTab('viagens');
                      }
                    }}
                    disabled={!isApproved}
                    className={`bg-white rounded-2xl p-5 shadow-xs border border-gray-100 transition-colors flex flex-col items-center gap-3 ${
                      isApproved
                        ? 'hover:border-blue-200 cursor-pointer'
                        : 'opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <span className="w-12 h-12 rounded-full bg-[#1D64F2] text-white flex items-center justify-center shadow-xs">
                      {isApproved ? <Bus className="w-6 h-6" /> : <Lock className="w-5 h-5" />}
                    </span>
                    <span className="text-sm font-semibold text-gray-900">Gerir Viagens</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab('horarios')}
                    className="bg-white rounded-2xl p-5 shadow-xs border border-gray-100 hover:border-orange-200 transition-colors flex flex-col items-center gap-3 cursor-pointer"
                  >
                    <span className="w-12 h-12 rounded-full bg-[#F97316] text-white flex items-center justify-center shadow-xs">
                      <CalendarClock className="w-6 h-6" />
                    </span>
                    <span className="text-sm font-semibold text-gray-900">Ver Horários</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab('paragem')}
                    className="bg-white rounded-2xl p-5 shadow-xs border border-gray-100 hover:border-purple-200 transition-colors flex flex-col items-center gap-3 cursor-pointer"
                  >
                    <span className="w-12 h-12 rounded-full bg-[#7C3AED] text-white flex items-center justify-center shadow-xs">
                      <Settings className="w-6 h-6" />
                    </span>
                    <span className="text-sm font-semibold text-gray-900">Minha Paragem</span>
                  </button>
                </div>
              </div>

              {/* Próximas Partidas & Notificações */}
              <div className="grid lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 bg-white border border-gray-100 rounded-2xl shadow-xs overflow-hidden">
                  <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                    <h2 className="text-sm font-bold text-gray-900">Próximas Partidas</h2>
                    <button
                      type="button"
                      onClick={() => setTab('viagens')}
                      className="text-xs font-semibold text-[#0B7A37] hover:underline cursor-pointer"
                    >
                      Ver todas
                    </button>
                  </div>

                  {upcomingDepartures.length === 0 ? (
                    <div className="p-8 text-center text-sm text-gray-500">
                      Ainda não existem partidas agendadas.
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {upcomingDepartures.map((v) => (
                        <div
                          key={v.id}
                          className="px-5 py-3.5 flex items-center justify-between gap-4"
                        >
                          <div>
                            <p className="text-sm font-semibold text-gray-900">
                              Destino: {v.cidade_destino}
                            </p>
                            <p className="text-xs text-gray-500 mt-0.5 font-mono tabular-nums">
                              {v.data_partida} · {v.hora_partida} · {v.matricula} ({v.lugares_disponiveis}/{v.capacidade_total} lugares)
                            </p>
                          </div>
                          <StatusTag value={v.estado} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 bg-white border border-gray-100 rounded-2xl shadow-xs overflow-hidden">
                  <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                    <h2 className="text-sm font-bold text-gray-900">Notificações Recentes</h2>
                    <button
                      type="button"
                      onClick={() => setTab('notificacoes')}
                      className="text-xs font-semibold text-[#0B7A37] hover:underline cursor-pointer"
                    >
                      Ver todas
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <div className="p-8 text-center text-sm text-gray-500">
                      Sem notificações registadas.
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {notifications.slice(0, 4).map((n) => (
                        <div key={n.id} className="px-5 py-3.5 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-gray-900">{n.titulo}</p>
                            {n.lida === 0 && (
                              <span className="text-[11px] font-semibold text-amber-700">Nova</span>
                            )}
                          </div>
                          <p className="text-xs text-gray-600">{n.mensagem}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {!loading && tab === 'paragem' && (
            <div className="bg-white border border-gray-100 rounded-2xl shadow-xs p-6 max-w-2xl space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-[#064E23]">Minha Paragem</h2>
                  <p className="text-xs text-gray-500 mt-1">
                    ID: <span className="font-mono">{paragem.id}</span> · Telefone:{' '}
                    <span className="font-mono">{paragem.telefone}</span>
                  </p>
                </div>
                <StatusTag value={paragem.status} />
              </div>

              <form onSubmit={handleSaveParagem} className="space-y-4">
                <fieldset disabled={!isApproved} className="space-y-4 disabled:opacity-70">
                  <div>
                    <label className="block text-sm font-medium text-gray-800 mb-1.5">
                      Nome da Paragem
                    </label>
                    <input
                      type="text"
                      value={pNome}
                      onChange={(e) => setPNome(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF9] border border-gray-200 rounded-2xl"
                      required
                    />
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-sm font-medium text-gray-800 mb-1.5">
                        Cidade de Localização
                      </label>
                      <select
                        value={pCidadeOrigem}
                        onChange={(e) => setPCidadeOrigem(e.target.value as CidadeDestino)}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF9] border border-gray-200 rounded-2xl"
                      >
                        {cidades.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-800 mb-1.5">
                        Cidade de Destino
                      </label>
                      <select
                        value={pCidade}
                        onChange={(e) => setPCidade(e.target.value as CidadeDestino)}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF9] border border-gray-200 rounded-2xl"
                      >
                        {cidades.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-800 mb-1.5">
                      Nome do Responsável
                    </label>
                    <input
                      type="text"
                      value={pResp}
                      onChange={(e) => setPResp(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF9] border border-gray-200 rounded-2xl"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-800 mb-1.5">
                      Fotografia da Paragem
                    </label>
                    {pFoto ? (
                      <div className="relative h-44 rounded-2xl overflow-hidden border border-gray-200">
                        <img src={pFoto} alt={pNome} className="w-full h-full object-cover" />
                        {isApproved && (
                          <button
                            type="button"
                            onClick={() => setPFoto(null)}
                            className="absolute top-2 right-2 p-1.5 bg-white/90 rounded-full text-gray-800 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ) : (
                      <label
                        className={`flex items-center justify-center gap-2 border border-dashed border-gray-300 rounded-2xl py-4 text-xs text-gray-600 bg-[#F8FAF9] ${
                          isApproved ? 'cursor-pointer' : 'cursor-not-allowed'
                        }`}
                      >
                        <Upload className="w-4 h-4" />
                        <span>Carregar fotografia</span>
                        <input
                          type="file"
                          disabled={!isApproved}
                          accept="image/png,image/jpeg,image/webp"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            try {
                              setPFoto(await readImageFileAsDataUrl(file));
                            } catch (err) {
                              setErrorBanner(
                                err instanceof Error ? err.message : 'Erro ao carregar imagem.',
                              );
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                </fieldset>

                <button
                  type="submit"
                  disabled={!isApproved}
                  className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#045E28] to-[#118C42] text-white text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isApproved ? 'Guardar Alterações' : 'Edição Congelada até Aprovação'}
                </button>
              </form>
            </div>
          )}

          {!loading && tab === 'veiculos' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[#064E23]">Gestão de Veículos</h2>
                  <p className="text-xs text-gray-500">
                    Cadastre, edite, desative e consulte o histórico de cada viatura.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openNewVehicle}
                  disabled={!isApproved}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#045E28] to-[#118C42] text-white text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isApproved ? <Plus className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                  <span>Cadastrar Veículo</span>
                </button>
              </div>

              {vehicles.some((v) => v.estado === 'Bloqueado') && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 flex items-start gap-2.5 text-xs text-red-900">
                  <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                  <span>
                    Existem veículos bloqueados pelo Administrador Master. Enquanto estiverem
                    bloqueados não podem ser editados, desativados nem escalados para novas viagens.
                  </span>
                </div>
              )}

              <div className="bg-white border border-gray-100 rounded-2xl shadow-xs overflow-x-auto">
                {vehicles.length === 0 ? (
                  <div className="p-10 text-center text-sm text-gray-500 space-y-3">
                    <p>Nenhum veículo cadastrado nesta paragem.</p>
                    <button
                      type="button"
                      onClick={openNewVehicle}
                      disabled={!isApproved}
                      className="px-5 py-2.5 rounded-full bg-[#0B7A37] text-white text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      Cadastrar Primeiro Veículo
                    </button>
                  </div>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 border-b border-gray-100 text-xs text-gray-600">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Matrícula</th>
                        <th className="px-4 py-3 font-semibold">Marca / Modelo</th>
                        <th className="px-4 py-3 font-semibold">Tipo</th>
                        <th className="px-4 py-3 font-semibold text-right">Capacidade</th>
                        <th className="px-4 py-3 font-semibold">Estado</th>
                        <th className="px-4 py-3 font-semibold text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {vehicles.map((v) => {
                        const lockedByAdmin = v.estado === 'Bloqueado';
                        return (
                          <tr key={v.id} className="hover:bg-gray-50">
                            <td className="px-4 py-3 font-mono font-semibold text-gray-900">
                              {v.matricula}
                            </td>
                            <td className="px-4 py-3 text-gray-800">
                              {v.marca} {v.modelo}
                            </td>
                            <td className="px-4 py-3 text-gray-600">{v.tipo}</td>
                            <td className="px-4 py-3 text-right tabular-nums text-gray-800">
                              {v.capacidade} lugares
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-col items-start gap-1">
                                <StatusTag value={v.estado} />
                                {lockedByAdmin && (
                                  <span className="text-[11px] font-semibold text-red-700">
                                    Bloqueado pelo Admin Master
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openEditVehicle(v)}
                                  disabled={!isApproved || lockedByAdmin}
                                  className="p-1.5 text-gray-600 hover:text-[#064E23] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                  title={
                                    lockedByAdmin
                                      ? 'Veículo bloqueado pelo Administrador Master'
                                      : 'Editar'
                                  }
                                >
                                  {lockedByAdmin ? (
                                    <Lock className="w-4 h-4 text-red-600" />
                                  ) : (
                                    <Edit3 className="w-4 h-4" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenVehicleHistory(v)}
                                  className="p-1.5 text-gray-600 hover:text-[#064E23] cursor-pointer"
                                  title="Histórico"
                                >
                                  <History className="w-4 h-4" />
                                </button>
                                {v.estado !== 'Inativo' && !lockedByAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeactivateVehicle(v)}
                                    disabled={!isApproved}
                                    className="p-1.5 text-red-600 hover:text-red-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                    title="Desativar"
                                  >
                                    <Ban className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {!loading && tab === 'viagens' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[#064E23]">Gestão de Viagens</h2>
                  <p className="text-xs text-gray-500">
                    Crie e atualize viagens com validação automática de disponibilidade.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openNewVoyage}
                  disabled={!isApproved || vehicles.filter((v) => v.estado === 'Ativo').length === 0}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#045E28] to-[#118C42] text-white text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isApproved ? <Plus className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                  <span>Criar Viagem</span>
                </button>
              </div>

              <div className="bg-white border border-gray-100 rounded-2xl shadow-xs overflow-x-auto">
                {voyages.length === 0 ? (
                  <div className="p-10 text-center text-sm text-gray-500">
                    Nenhuma viagem registada ainda.
                  </div>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 border-b border-gray-100 text-xs text-gray-600">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Data / Hora</th>
                        <th className="px-4 py-3 font-semibold">Veículo</th>
                        <th className="px-4 py-3 font-semibold">Destino</th>
                        <th className="px-4 py-3 font-semibold text-right">Lugares</th>
                        <th className="px-4 py-3 font-semibold">Estado</th>
                        <th className="px-4 py-3 font-semibold text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {voyages.map((y) => (
                        <tr key={y.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3 font-mono text-xs tabular-nums text-gray-800">
                            {y.data_partida} · {y.hora_partida}
                          </td>
                          <td className="px-4 py-3 text-gray-800">
                            <span className="font-mono font-semibold">{y.matricula}</span>{' '}
                            <span className="text-xs text-gray-500">
                              ({y.marca} {y.modelo})
                            </span>
                          </td>
                          <td className="px-4 py-3 font-medium text-gray-900">
                            {y.cidade_destino}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-gray-700">
                            {y.lugares_disponiveis}/{y.capacidade_total}
                          </td>
                          <td className="px-4 py-3">
                            <StatusTag value={y.estado} />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditVoyage(y)}
                                disabled={!isApproved}
                                className="p-1.5 text-gray-600 hover:text-[#064E23] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                title="Editar viagem"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              {y.estado !== 'Cancelada' && y.estado !== 'Concluída' && (
                                <button
                                  type="button"
                                  onClick={() => handleCancelVoyage(y)}
                                  disabled={!isApproved}
                                  className="p-1.5 text-red-600 hover:text-red-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                  title="Cancelar viagem"
                                >
                                  <Ban className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {!loading && tab === 'horarios' && (
            <div className="bg-white border border-gray-100 rounded-2xl shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100">
                <h2 className="text-lg font-bold text-[#064E23]">Quadro de Horários</h2>
                <p className="text-xs text-gray-500">
                  Partidas programadas e ativas da paragem {paragem.nome}.
                </p>
              </div>
              {voyages.filter((y) => y.estado !== 'Cancelada').length === 0 ? (
                <div className="p-10 text-center text-sm text-gray-500">
                  Não existem horários ativos ou programados.
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {voyages
                    .filter((y) => y.estado !== 'Cancelada')
                    .sort((a, b) =>
                      `${a.data_partida} ${a.hora_partida}`.localeCompare(
                        `${b.data_partida} ${b.hora_partida}`,
                      ),
                    )
                    .map((y) => (
                      <div
                        key={y.id}
                        className="px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                      >
                        <div className="flex items-center gap-4">
                          <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-center min-w-[84px]">
                            <p className="text-sm font-bold font-mono tabular-nums text-[#064E23]">
                              {y.hora_partida}
                            </p>
                            <p className="text-[11px] font-mono tabular-nums text-gray-600">
                              {y.data_partida}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-gray-900">
                              Destino: {y.cidade_destino}
                            </p>
                            <p className="text-xs text-gray-600">
                              Viatura {y.matricula} · {y.tipo} · {y.lugares_disponiveis} lugares
                              disponíveis
                            </p>
                            {y.observacoes && (
                              <p className="text-xs text-gray-500 mt-0.5">{y.observacoes}</p>
                            )}
                          </div>
                        </div>
                        <StatusTag value={y.estado} />
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {!loading && tab === 'notificacoes' && (
            <div className="bg-white border border-gray-100 rounded-2xl shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100">
                <h2 className="text-lg font-bold text-[#064E23]">Notificações</h2>
              </div>
              {notifications.length === 0 ? (
                <div className="p-10 text-center text-sm text-gray-500">
                  Nenhuma notificação recebida.
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`px-5 py-4 flex items-start justify-between gap-4 ${
                        n.lida === 0 ? 'bg-amber-50/40' : ''
                      }`}
                    >
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-gray-900">{n.titulo}</p>
                        <p className="text-xs text-gray-600">{n.mensagem}</p>
                        <p className="text-[11px] font-mono text-gray-400">
                          {new Date(n.created_at).toLocaleString('pt-PT')}
                        </p>
                      </div>
                      {n.lida === 0 && (
                        <button
                          type="button"
                          onClick={() => handleMarkNotificationRead(n.id)}
                          className="text-xs font-semibold text-[#0B7A37] hover:underline whitespace-nowrap cursor-pointer"
                        >
                          Marcar como lida
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {!loading && tab === 'perfil' && (
            <div className="bg-white border border-gray-100 rounded-2xl shadow-xs p-6 max-w-xl space-y-5">
              <div>
                <h2 className="text-lg font-bold text-[#064E23]">Meu Perfil</h2>
                <p className="text-xs text-gray-500 mt-1">
                  Telefone registado: <span className="font-mono">{profile.phone}</span> · Papel:{' '}
                  <span>Gestor da Paragem</span>
                </p>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <fieldset disabled={!isApproved} className="space-y-4 disabled:opacity-70">
                  <div>
                    <label className="block text-sm font-medium text-gray-800 mb-1.5">
                      Nome Completo
                    </label>
                    <input
                      type="text"
                      value={profName}
                      onChange={(e) => setProfName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF9] border border-gray-200 rounded-2xl"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-800 mb-1.5">
                      Email de Contacto (opcional)
                    </label>
                    <input
                      type="email"
                      value={profEmail}
                      onChange={(e) => setProfEmail(e.target.value)}
                      placeholder="gestor@paragem.gw"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF9] border border-gray-200 rounded-2xl"
                    />
                  </div>

                  <div className="pt-3 border-t border-gray-100 space-y-3">
                    <p className="text-xs font-semibold text-gray-700">
                      Alterar Palavra-passe (opcional)
                    </p>
                    <input
                      type="password"
                      value={currPass}
                      onChange={(e) => setCurrPass(e.target.value)}
                      placeholder="Palavra-passe atual"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF9] border border-gray-200 rounded-2xl"
                    />
                    <input
                      type="password"
                      value={newPass}
                      onChange={(e) => setNewPass(e.target.value)}
                      placeholder="Nova palavra-passe (mín. 6 caracteres)"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF9] border border-gray-200 rounded-2xl"
                    />
                  </div>
                </fieldset>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={!isApproved}
                    className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#045E28] to-[#118C42] text-white text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {isApproved ? 'Atualizar Perfil' : 'Perfil Congelado até Aprovação'}
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="lg:hidden px-4 py-2 text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                  >
                    Terminar Sessão
                  </button>
                </div>
              </form>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar matching Screen 3 */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-gray-200 grid grid-cols-4 h-16">
        <button
          type="button"
          onClick={() => setTab('inicio')}
          className={`flex flex-col items-center justify-center gap-1 cursor-pointer ${
            tab === 'inicio' ? 'text-[#0B7A37]' : 'text-gray-500'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[11px] font-semibold">Início</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('veiculos')}
          className={`flex flex-col items-center justify-center gap-1 cursor-pointer ${
            tab === 'veiculos' ? 'text-[#0B7A37]' : 'text-gray-500'
          }`}
        >
          <Bus className="w-5 h-5" />
          <span className="text-[11px] font-semibold">Veículos</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('viagens')}
          className={`flex flex-col items-center justify-center gap-1 cursor-pointer ${
            tab === 'viagens' ? 'text-[#0B7A37]' : 'text-gray-500'
          }`}
        >
          <Route className="w-5 h-5" />
          <span className="text-[11px] font-semibold">Viagens</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('paragem')}
          className={`flex flex-col items-center justify-center gap-1 cursor-pointer ${
            tab === 'paragem' || tab === 'perfil' ? 'text-[#0B7A37]' : 'text-gray-500'
          }`}
        >
          <Settings className="w-5 h-5" />
          <span className="text-[11px] font-semibold">Definições</span>
        </button>
      </nav>

      {/* Vehicle Modal */}
      {vehicleModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#064E23]">
                {editingVehicle ? 'Editar Veículo' : 'Cadastrar Veículo'}
              </h3>
              <button
                type="button"
                onClick={() => setVehicleModalOpen(false)}
                className="p-1 text-gray-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveVehicle} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Matrícula *
                  </label>
                  <input
                    type="text"
                    value={vMatricula}
                    onChange={(e) => setVMatricula(e.target.value.toUpperCase())}
                    placeholder="Ex.: GB-1234-A"
                    className="w-full px-3 py-2 text-sm font-mono bg-[#F8FAF9] border border-gray-200 rounded-xl"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Tipo *</label>
                  <select
                    value={vTipo}
                    onChange={(e) => setVTipo(e.target.value as VehicleType)}
                    className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
                  >
                    {VEHICLE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Marca *</label>
                  <input
                    type="text"
                    value={vMarca}
                    onChange={(e) => setVMarca(e.target.value)}
                    placeholder="Ex.: Toyota"
                    className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Modelo *</label>
                  <input
                    type="text"
                    value={vModelo}
                    onChange={(e) => setVModelo(e.target.value)}
                    placeholder="Ex.: Hiace"
                    className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
                    required
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Capacidade (lugares) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={vCapacidade}
                    onChange={(e) => setVCapacidade(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl tabular-nums"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Estado *</label>
                  <select
                    value={vEstado}
                    onChange={(e) => setVEstado(e.target.value as VehicleState)}
                    className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
                  >
                    {VEHICLE_STATES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Fotografia opcional
                </label>
                {vFotoUrl ? (
                  <div className="relative h-32 rounded-xl overflow-hidden border border-gray-200">
                    <img src={vFotoUrl} alt="Veículo" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setVFotoUrl(null)}
                      className="absolute top-2 right-2 p-1 bg-white/90 rounded-full cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleVehiclePhoto}
                    className="block w-full text-xs text-gray-600"
                  />
                )}
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setVehicleModalOpen(false)}
                  className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-full cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold bg-[#0B7A37] text-white rounded-full cursor-pointer"
                >
                  Guardar Veículo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Vehicle History Modal */}
      {vehicleHistory && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-[#064E23]">
                  Histórico — {vehicleHistory.vehicle.matricula}
                </h3>
                <p className="text-xs text-gray-500">
                  {vehicleHistory.vehicle.marca} {vehicleHistory.vehicle.modelo} ·{' '}
                  {vehicleHistory.vehicle.tipo}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVehicleHistory(null)}
                className="p-1 text-gray-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-gray-700 mb-2">Viagens Associadas</h4>
              {vehicleHistory.voyages.length === 0 ? (
                <p className="text-xs text-gray-500">Nenhuma viagem registada para este veículo.</p>
              ) : (
                <div className="border border-gray-200 rounded-2xl divide-y divide-gray-100">
                  {vehicleHistory.voyages.map((y) => (
                    <div key={y.id} className="px-3 py-2 flex items-center justify-between text-xs">
                      <span className="font-mono tabular-nums">
                        {y.data_partida} {y.hora_partida} → {y.cidade_destino}
                      </span>
                      <StatusTag value={y.estado} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="text-xs font-semibold text-gray-700 mb-2">Registo de Operações</h4>
              {vehicleHistory.logs.length === 0 ? (
                <p className="text-xs text-gray-500">Sem registos.</p>
              ) : (
                <div className="border border-gray-200 rounded-2xl divide-y divide-gray-100">
                  {vehicleHistory.logs.map((l) => (
                    <div key={l.id} className="px-3 py-2 text-xs space-y-0.5">
                      <p className="font-semibold text-gray-800">{l.acao}</p>
                      <p className="text-gray-600">{l.detalhes}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Voyage Modal */}
      {voyageModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#064E23]">
                {editingVoyage ? 'Editar Viagem' : 'Criar Viagem'}
              </h3>
              <button
                type="button"
                onClick={() => setVoyageModalOpen(false)}
                className="p-1 text-gray-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveVoyage} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Veículo *</label>
                <select
                  value={yVehicleId}
                  onChange={(e) => {
                    const selected = vehicles.find((v) => v.id === e.target.value);
                    setYVehicleId(e.target.value);
                    if (selected && !editingVoyage) {
                      setYCapacidade(String(selected.capacidade));
                      setYLugares(String(selected.capacidade));
                    }
                  }}
                  className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
                  required
                >
                  <option value="">Selecione um veículo ativo...</option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id} disabled={v.estado !== 'Ativo'}>
                      {v.matricula} — {v.marca} {v.modelo} ({v.capacidade} lug.) [{v.estado}]
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Cidade de Destino *
                  </label>
                  <select
                    value={yDestino}
                    onChange={(e) => setYDestino(e.target.value as CidadeDestino)}
                    className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
                  >
                    {cidades.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Estado *</label>
                  <select
                    value={yEstado}
                    onChange={(e) => setYEstado(e.target.value as VoyageState)}
                    className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
                  >
                    {VOYAGE_STATES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Data de Partida *
                  </label>
                  <input
                    type="date"
                    value={yData}
                    onChange={(e) => setYData(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Hora de Partida *
                  </label>
                  <input
                    type="time"
                    value={yHora}
                    onChange={(e) => setYHora(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
                    required
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Capacidade Total *
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={yCapacidade}
                    onChange={(e) => setYCapacidade(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl tabular-nums"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Lugares Disponíveis *
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={yLugares}
                    onChange={(e) => setYLugares(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl tabular-nums"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Observações</label>
                <textarea
                  rows={2}
                  value={yObs}
                  onChange={(e) => setYObs(e.target.value)}
                  placeholder="Notas operacionais sobre a partida..."
                  className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setVoyageModalOpen(false)}
                  className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-full cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold bg-[#0B7A37] text-white rounded-full cursor-pointer"
                >
                  Guardar Viagem
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
