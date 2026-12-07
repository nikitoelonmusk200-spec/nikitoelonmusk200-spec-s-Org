import { Suspense, lazy, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  LayoutDashboard,
  MapPin,
  Users,
  History,
  LogOut,
  Search,
  Eye,
  CheckCircle2,
  XCircle,
  PauseCircle,
  ShieldBan,
  Menu,
  X,
  Bus,
  Plus,
  BarChart2,
  Settings,
  Bell,
  HelpCircle,
  ChevronDown,
  Store,
  Navigation,
  Trash2,
  PhoneCall,
  Edit3,
  RotateCcw,
  AlertTriangle,
  Database,
  HardDrive,
  Check,
  Calendar,
  KeyRound,
  Copy,
  CheckCheck,
  Unlock,
} from 'lucide-react';
import type { PublicKeyCredentialCreationOptionsJSON } from '@simplewebauthn/browser';
import { apiRequest } from '../lib/api.ts';
import { formatWebAuthnError } from '../lib/webauthn.ts';
import type {
  ActivityLog,
  AdminParagemRow,
  AdminPasskey,
  AdminUserRow,
  CityInfo,
  NotificationItem,
  ParagemStatus,
  PlatformSettings,
  Profile,
  SystemHealth,
  ValidationRecord,
  ValidationResult,
  Vehicle,
  VehicleState,
  VehicleType,
  Voyage,
  VoyageState,
} from '../types.ts';
import { GuineGoBusEmblem, GuineGoFlagRibbonBottom } from './GuineGoBrand.tsx';
import { LanguageFlagSelector } from './LanguageSelector.tsx';
import { StatusTag } from './StatusTag.tsx';
import { GuineaBissauMapCard } from './admin/GuineaBissauMapCard.tsx';
const ViagensModule = lazy(() =>
  import('./admin/AdminSubModules.tsx').then((m) => ({ default: m.ViagensModule })),
);
const VeiculosModule = lazy(() =>
  import('./admin/AdminSubModules.tsx').then((m) => ({ default: m.VeiculosModule })),
);
const RelatoriosModule = lazy(() =>
  import('./admin/AdminSubModules.tsx').then((m) => ({ default: m.RelatoriosModule })),
);
const DefinicoesModule = lazy(() =>
  import('./admin/AdminSubModules.tsx').then((m) => ({ default: m.DefinicoesModule })),
);
const NotificacoesModule = lazy(() =>
  import('./admin/AdminSubModules.tsx').then((m) => ({ default: m.NotificacoesModule })),
);
const AjudaModule = lazy(() =>
  import('./admin/AdminSubModules.tsx').then((m) => ({ default: m.AjudaModule })),
);
const HistoricoLixoModule = lazy(() =>
  import('./admin/AdminSubModules.tsx').then((m) => ({ default: m.HistoricoLixoModule })),
);
import heroImg from '../assets/images/hero_guine_go_transport_1796577153457.jpg';

type AdminTab =
  | 'dashboard'
  | 'paragens'
  | 'viagens'
  | 'veiculos'
  | 'utilizadores'
  | 'relatorios'
  | 'definicoes'
  | 'notificacoes'
  | 'ajuda'
  | 'historico';

interface AdminDashboardProps {
  profile: Profile;
  onLogout: () => void;
}

const VALIDATION_RESULTS: { value: ValidationResult; label: string }[] = [
  { value: 'CONFIRMED', label: 'CONFIRMED — Identidade confirmada' },
  { value: 'NOT_CONFIRMED', label: 'NOT_CONFIRMED — Identidade não confirmada' },
  { value: 'NO_ANSWER', label: 'NO_ANSWER — Sem resposta' },
  { value: 'REJECTED', label: 'REJECTED — Validação desfavorável' },
];

export function AdminDashboard({
  profile: initialProfile,
  onLogout,
}: AdminDashboardProps) {
  const [profile, setProfile] = useState<Profile>(initialProfile);
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [paragemSubtab, setParagemSubtab] = useState<'lista' | 'validacoes' | 'lixo'>('lista');
  const [viagensInitialFilter, setViagensInitialFilter] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  // Real live clock
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const [metrics, setMetrics] = useState({
    totalParagens: 0,
    pendentes: 0,
    aprovadas: 0,
    rejeitadas: 0,
    suspensas: 0,
    bloqueadas: 0,
    totalVeiculos: 0,
    veiculosAtivos: 0,
    veiculosManutencao: 0,
    veiculosInativos: 0,
    totalViagens: 0,
    viagensEmAndamento: 0,
    viagensProgramadas: 0,
    viagensConcluidas: 0,
    viagensCanceladas: 0,
    totalGestores: 0,
    gestoresAtivos: 0,
    gestoresSuspensos: 0,
    gestoresBloqueados: 0,
  });

  const [health, setHealth] = useState<SystemHealth>({
    online: true,
    dbConnected: true,
    storageReady: true,
    lastSync: new Date().toISOString(),
  });
  const [cities, setCities] = useState<CityInfo[]>([
    { name: 'Bissau', lat: 11.8636, lng: -15.5843, active: 1 },
    { name: 'Gabú', lat: 12.28, lng: -14.2222, active: 1 },
    { name: 'Bafatá', lat: 12.1658, lng: -14.6617, active: 1 },
  ]);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>({
    brand_name: 'Guiné-Go',
    contact_phone: '+245 955 000 000',
    contact_email: 'suporte@guine-go.gw',
    notify_new_paragem: 'true',
    notify_validation: 'true',
    notify_voyages: 'true',
  });

  const [paragens, setParagens] = useState<AdminParagemRow[]>([]);
  const [trashedParagens, setTrashedParagens] = useState<AdminParagemRow[]>([]);
  const [paragensTotal, setParagensTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [originCityFilter, setOriginCityFilter] = useState('');
  const [dateFromFilter, setDateFromFilter] = useState('');
  const [dateToFilter, setDateToFilter] = useState('');
  const [page, setPage] = useState(1);

  const [chartPeriod, setChartPeriod] = useState<'7d' | '4w' | 'month'>('7d');

  // Detail & edit paragem modal
  const [selectedParagemDetail, setSelectedParagemDetail] = useState<{
    paragem: AdminParagemRow;
    validations: ValidationRecord[];
    vehicles: Vehicle[];
    voyages: Voyage[];
    historyLogs?: ActivityLog[];
  } | null>(null);
  const [editingParagem, setEditingParagem] = useState(false);
  const [editNome, setEditNome] = useState('');
  const [editOrigem, setEditOrigem] = useState('');
  const [editDestino, setEditDestino] = useState('');
  const [editResp, setEditResp] = useState('');
  const [editTel, setEditTel] = useState('');

  // Status decision confirmation modal (e.g., Rejeitar -> Lixo, Aprovar, Suspender, Bloquear)
  const [statusModal, setStatusModal] = useState<{
    paragem: AdminParagemRow;
    targetStatus: ParagemStatus;
    motivo: string;
  } | null>(null);

  // Add Paragem modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newNome, setNewNome] = useState('');
  const [newOrigem, setNewOrigem] = useState('Bissau');
  const [newDestino, setNewDestino] = useState('Gabú');
  const [newResp, setNewResp] = useState('');
  const [newTel, setNewTel] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newInitialStatus, setNewInitialStatus] = useState<'PENDING' | 'APPROVED'>('PENDING');

  // Validation form
  const [validations, setValidations] = useState<ValidationRecord[]>([]);
  const [valParagemId, setValParagemId] = useState('');
  const [valNumero, setValNumero] = useState('');
  const [valResultado, setValResultado] = useState<ValidationResult>('CONFIRMED');
  const [valData, setValData] = useState(() => new Date().toISOString().slice(0, 16));
  const [valConfirmadoPor, setValConfirmadoPor] = useState('');
  const [valObs, setValObs] = useState('');

  // Other modules state
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('');
  const [allVehicles, setAllVehicles] = useState<Vehicle[]>([]);
  const [allVoyages, setAllVoyages] = useState<Voyage[]>([]);
  const [allNotifications, setAllNotifications] = useState<NotificationItem[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [logSearch, setLogSearch] = useState('');

  // Direct delete confirmation modal (Paragem)
  const [deleteParagemModal, setDeleteParagemModal] = useState<AdminParagemRow | null>(null);
  const [deletingParagem, setDeletingParagem] = useState(false);

  // Password recovery / temporary password reset modal
  const [resetPasswordTarget, setResetPasswordTarget] = useState<{
    kind: 'paragem' | 'user';
    id: string;
    paragemNome: string;
    fullName: string;
    phone: string | null;
    pendingCount: number;
  } | null>(null);
  const [customResetPass, setCustomResetPass] = useState('');
  const [resettingPassword, setResettingPassword] = useState(false);
  const [resetResult, setResetResult] = useState<{
    temporaryPassword: string;
    phone: string;
    fullName: string;
    paragemNome: string;
  } | null>(null);
  const [copiedResetMsg, setCopiedResetMsg] = useState(false);
  const [onlyResetRequestsFilter, setOnlyResetRequestsFilter] = useState(false);
  const [passkeys, setPasskeys] = useState<AdminPasskey[]>([]);
  const [requireBiometric2fa, setRequireBiometric2fa] = useState(false);

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const flashSuccess = (msg: string) => {
    setSuccessBanner(msg);
    window.setTimeout(() => setSuccessBanner(null), 4500);
  };

  const loadDashboardAndLists = async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setErrorBanner(null);
    }
    try {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: '10',
      });
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter) qs.set('status', statusFilter);
      if (cityFilter) qs.set('cidade', cityFilter);
      if (originCityFilter) qs.set('cidadeOrigem', originCityFilter);
      if (dateFromFilter) qs.set('dateFrom', dateFromFilter);
      if (dateToFilter) qs.set('dateTo', dateToFilter);

      const corePromise = Promise.all([
        apiRequest<{
          metrics: typeof metrics;
          cities: CityInfo[];
          health: SystemHealth;
        }>('/api/admin/dashboard'),
        apiRequest<{ paragens: AdminParagemRow[]; total: number }>(
          `/api/admin/paragens?${qs.toString()}`,
        ),
        apiRequest<{ profile: Profile; cities: CityInfo[]; settings: PlatformSettings }>(
          '/api/admin/settings',
        ),
        apiRequest<{ passkeys: AdminPasskey[]; require_biometric_2fa: boolean }>(
          '/api/admin/security/passkeys',
        ).catch(() => ({ passkeys: [], require_biometric_2fa: false })),
      ]);

      const secondaryPromise = Promise.all([
        apiRequest<{ trashedParagens: AdminParagemRow[] }>('/api/admin/trash'),
        apiRequest<{ validations: ValidationRecord[] }>('/api/admin/validations'),
        apiRequest<{ users: AdminUserRow[] }>('/api/admin/users'),
        apiRequest<{ vehicles: Vehicle[] }>('/api/admin/vehicles'),
        apiRequest<{ voyages: Voyage[] }>('/api/admin/voyages'),
        apiRequest<{ notifications: NotificationItem[] }>('/api/admin/notifications'),
        apiRequest<{ logs: ActivityLog[] }>(
          `/api/admin/logs${logSearch.trim() ? `?search=${encodeURIComponent(logSearch.trim())}` : ''}`,
        ),
      ]);

      const [dash, prgRes, setRes, passkeyRes] = await corePromise;
      setMetrics(dash.metrics);
      setCities(dash.cities);
      setHealth(dash.health);
      setParagens(prgRes.paragens);
      setParagensTotal(prgRes.total);
      setProfile(setRes.profile);
      setPlatformSettings(setRes.settings);
      setPasskeys(passkeyRes.passkeys);
      setRequireBiometric2fa(passkeyRes.require_biometric_2fa);
      if (!silent) setLoading(false);

      const [trashRes, valRes, usrRes, vehRes, voyRes, ntfRes, logRes] = await secondaryPromise;
      setTrashedParagens(trashRes.trashedParagens);
      setValidations(valRes.validations);
      setUsers(usrRes.users);
      setAllVehicles(vehRes.vehicles);
      setAllVoyages(voyRes.voyages);
      setAllNotifications(ntfRes.notifications);
      setLogs(logRes.logs);
    } catch (err) {
      if (!silent) {
        setErrorBanner(
          err instanceof Error ? err.message : 'Erro ao carregar o painel administrativo.',
        );
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardAndLists();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, statusFilter, cityFilter, originCityFilter, dateFromFilter, dateToFilter]);

  useEffect(() => {
    const sync = () => {
      if (document.visibilityState === 'visible') {
        void loadDashboardAndLists(true);
      }
    };
    const timer = window.setInterval(sync, 45_000);
    window.addEventListener('focus', sync);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', sync);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, statusFilter, cityFilter, originCityFilter, dateFromFilter, dateToFilter, logSearch]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    loadDashboardAndLists();
  };

  const handleLogSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    loadDashboardAndLists();
  };

  const openParagemDetail = async (id: string) => {
    setErrorBanner(null);
    try {
      const res = await apiRequest<{
        paragem: AdminParagemRow;
        validations: ValidationRecord[];
        vehicles: Vehicle[];
        voyages: Voyage[];
        historyLogs?: ActivityLog[];
      }>(`/api/admin/paragens/${id}`);
      setSelectedParagemDetail(res);
      setEditingParagem(false);
      setEditNome(res.paragem.nome);
      setEditOrigem(res.paragem.cidade_origem ?? 'Bissau');
      setEditDestino(res.paragem.cidade_destino);
      setEditResp(res.paragem.responsavel_nome);
      setEditTel(res.paragem.telefone);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao abrir detalhes da paragem.');
    }
  };

  const handleSaveEditedParagem = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedParagemDetail) return;
    setErrorBanner(null);
    try {
      await apiRequest(`/api/admin/paragens/${selectedParagemDetail.paragem.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          nome: editNome.trim(),
          cidadeOrigem: editOrigem,
          cidadeDestino: editDestino,
          responsavelNome: editResp.trim(),
          telefone: editTel.trim(),
        }),
      });
      flashSuccess('Informações da paragem atualizadas.');
      setEditingParagem(false);
      await loadDashboardAndLists();
      await openParagemDetail(selectedParagemDetail.paragem.id);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao editar paragem.');
    }
  };

  const submitStatusDecision = async (e: FormEvent) => {
    e.preventDefault();
    if (!statusModal) return;
    setErrorBanner(null);
    try {
      await apiRequest(`/api/admin/paragens/${statusModal.paragem.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: statusModal.targetStatus,
          motivo: statusModal.motivo.trim(),
        }),
      });

      const wasRejected = statusModal.targetStatus === 'REJECTED';
      flashSuccess(
        wasRejected
          ? `Paragem "${statusModal.paragem.nome}" rejeitada, removida do sistema ativo e movida para o Lixo / Histórico.`
          : `Estado de "${statusModal.paragem.nome}" atualizado para ${statusModal.targetStatus}.`,
      );
      const changedId = statusModal.paragem.id;
      setStatusModal(null);
      if (wasRejected && selectedParagemDetail?.paragem.id === changedId) {
        setSelectedParagemDetail(null);
      }
      await loadDashboardAndLists();
      if (!wasRejected && selectedParagemDetail?.paragem.id === changedId) {
        await openParagemDetail(changedId);
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao atualizar estado da paragem.');
    }
  };

  const handleCreateParagemByAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);
    try {
      await apiRequest('/api/admin/paragens', {
        method: 'POST',
        body: JSON.stringify({
          nome: newNome.trim(),
          cidadeOrigem: newOrigem,
          cidadeDestino: newDestino,
          responsavelNome: newResp.trim(),
          telefone: newTel.trim(),
          password: newPass,
          status: newInitialStatus,
        }),
      });
      flashSuccess(`Paragem "${newNome.trim()}" registada pelo Administrador Master.`);
      setAddModalOpen(false);
      setNewNome('');
      setNewResp('');
      setNewTel('');
      setNewPass('');
      await loadDashboardAndLists();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao adicionar paragem.');
    }
  };

  const handleRestoreFromTrash = async (id: string) => {
    setErrorBanner(null);
    try {
      await apiRequest(`/api/admin/trash/paragens/${id}/restore`, { method: 'POST' });
      flashSuccess('Paragem restaurada do Lixo para o estado PENDING.');
      await loadDashboardAndLists();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao restaurar paragem.');
    }
  };

  const handlePermanentDeleteFromTrash = async (id: string) => {
    setErrorBanner(null);
    try {
      await apiRequest(`/api/admin/trash/paragens/${id}`, { method: 'DELETE' });
      flashSuccess('Paragem apagada permanentemente da base de dados.');
      await loadDashboardAndLists();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao apagar paragem.');
    }
  };

  const handleDirectDeleteParagem = async () => {
    if (!deleteParagemModal) return;
    setErrorBanner(null);
    setDeletingParagem(true);
    try {
      await apiRequest(`/api/admin/paragens/${deleteParagemModal.id}`, { method: 'DELETE' });
      const deletedName = deleteParagemModal.nome;
      const deletedId = deleteParagemModal.id;
      setDeleteParagemModal(null);
      if (selectedParagemDetail?.paragem.id === deletedId) {
        setSelectedParagemDetail(null);
      }
      flashSuccess(`Paragem "${deletedName}" e os seus registos associados foram apagados.`);
      await loadDashboardAndLists();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao apagar paragem.');
    } finally {
      setDeletingParagem(false);
    }
  };

  const openResetPasswordModal = (target: {
    kind: 'paragem' | 'user';
    id: string;
    paragemNome: string;
    fullName: string;
    phone: string | null;
    pendingCount: number;
  }) => {
    setResetPasswordTarget(target);
    setCustomResetPass('');
    setResetResult(null);
    setCopiedResetMsg(false);
  };

  const handleConfirmResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetPasswordTarget) return;
    setErrorBanner(null);
    setResettingPassword(true);
    try {
      const endpoint =
        resetPasswordTarget.kind === 'paragem'
          ? `/api/admin/paragens/${resetPasswordTarget.id}/reset-password`
          : `/api/admin/users/${resetPasswordTarget.id}/reset-password`;
      const res = await apiRequest<{
        ok: boolean;
        temporaryPassword: string;
        phone: string;
        fullName: string;
        paragemNome: string;
      }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          newPassword: customResetPass.trim() ? customResetPass.trim() : undefined,
        }),
      });
      setResetResult({
        temporaryPassword: res.temporaryPassword,
        phone: res.phone,
        fullName: res.fullName,
        paragemNome: res.paragemNome,
      });
      setCopiedResetMsg(false);
      flashSuccess(`Nova senha temporária gerada para ${res.fullName}.`);
      await loadDashboardAndLists();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao gerar nova senha.');
    } finally {
      setResettingPassword(false);
    }
  };

  const handleCopyResetMessage = async () => {
    if (!resetResult) return;
    const msg = `Olá ${resetResult.fullName} (${resetResult.paragemNome}), a sua nova palavra-passe temporária no Guiné-Go é: ${resetResult.temporaryPassword} . Entre com o telefone ${resetResult.phone} e altere a senha no seu Perfil.`;
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedResetMsg(true);
      window.setTimeout(() => setCopiedResetMsg(false), 3000);
    } catch {
      setErrorBanner('Não foi possível copiar automaticamente. Copie o texto manualmente.');
    }
  };

  const handleDeleteLog = async (id: string) => {
    setErrorBanner(null);
    try {
      await apiRequest(`/api/admin/logs/${id}`, { method: 'DELETE' });
      flashSuccess('Entrada do histórico apagada.');
      await loadDashboardAndLists();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao apagar entrada do histórico.');
    }
  };

  const handleClearAllLogs = async () => {
    setErrorBanner(null);
    try {
      await apiRequest('/api/admin/logs', { method: 'DELETE' });
      flashSuccess('Todo o histórico de atividades foi apagado.');
      await loadDashboardAndLists();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao limpar histórico.');
    }
  };

  const handleRecordValidation = async (e: FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);
    try {
      await apiRequest('/api/admin/validations', {
        method: 'POST',
        body: JSON.stringify({
          paragemId: valParagemId,
          numeroContactado: valNumero.trim(),
          resultado: valResultado,
          dataChamada: valData,
          observacoes: valObs.trim(),
          confirmadoPor: valConfirmadoPor.trim(),
        }),
      });
      flashSuccess(
        'Validação telefónica registada. A aprovação final continua a exigir decisão do Administrador Master.',
      );
      setValObs('');
      await loadDashboardAndLists();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao registar validação.');
    }
  };

  const handleChangeUserAccountStatus = async (
    userId: string,
    accountStatus: 'ACTIVE' | 'SUSPENDED' | 'BLOCKED',
  ) => {
    setErrorBanner(null);
    try {
      await apiRequest(`/api/admin/users/${userId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ accountStatus }),
      });
      flashSuccess(`Conta do gestor atualizada para ${accountStatus}.`);
      await loadDashboardAndLists();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao atualizar utilizador.');
    }
  };

  const handleRevokeUserSessions = async (userId: string, fullName: string) => {
    setErrorBanner(null);
    try {
      await apiRequest(`/api/admin/users/${userId}/revoke-sessions`, { method: 'POST' });
      flashSuccess(`Sessões ativas de ${fullName} encerradas.`);
      await loadDashboardAndLists(true);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao encerrar sessões.');
    }
  };

  const handleRevokeAllGestorSessions = async () => {
    setErrorBanner(null);
    try {
      const res = await apiRequest<{ ok: boolean; revokedCount: number }>(
        '/api/admin/security/revoke-gestor-sessions',
        { method: 'POST' },
      );
      flashSuccess(`${res.revokedCount} sessão(ões) de gestores encerrada(s) com segurança.`);
      await loadDashboardAndLists(true);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao encerrar sessões.');
    }
  };

  const handleChangeVehicleStatus = async (
    vehicleId: string,
    estado: VehicleState,
    motivo?: string,
  ) => {
    setErrorBanner(null);
    try {
      await apiRequest(`/api/admin/vehicles/${vehicleId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ estado, motivo }),
      });
      flashSuccess(`Estado do veículo atualizado para "${estado}".`);
      await loadDashboardAndLists(true);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao atualizar veículo.');
    }
  };

  const handleEditVehicleByAdmin = async (
    vehicleId: string,
    payload: {
      matricula: string;
      marca: string;
      modelo: string;
      tipo: VehicleType;
      capacidade: number;
    },
  ) => {
    setErrorBanner(null);
    try {
      await apiRequest(`/api/admin/vehicles/${vehicleId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      flashSuccess(`Viatura ${payload.matricula} atualizada.`);
      await loadDashboardAndLists(true);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao editar veículo.');
    }
  };

  const handleDeleteVehicleByAdmin = async (vehicleId: string) => {
    setErrorBanner(null);
    try {
      await apiRequest(`/api/admin/vehicles/${vehicleId}`, { method: 'DELETE' });
      flashSuccess('Veículo apagado pela Administração Master.');
      await loadDashboardAndLists(true);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao apagar veículo.');
    }
  };

  const handleChangeVoyageStatusByAdmin = async (
    voyageId: string,
    estado: VoyageState,
    motivo?: string,
  ) => {
    setErrorBanner(null);
    try {
      await apiRequest(`/api/admin/voyages/${voyageId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ estado, motivo }),
      });
      flashSuccess(`Viagem atualizada para "${estado}".`);
      await loadDashboardAndLists(true);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao atualizar viagem.');
    }
  };

  const handleMarkNotificationRead = async (id: string) => {
    await apiRequest(`/api/admin/notifications/${id}/read`, { method: 'PATCH' });
    await loadDashboardAndLists();
  };

  const handleMarkAllNotificationsRead = async () => {
    await apiRequest('/api/admin/notifications/read-all', { method: 'PATCH' });
    flashSuccess('Todas as notificações foram marcadas como lidas.');
    await loadDashboardAndLists();
  };

  const handleSaveSettings = async (payload: {
    fullName: string;
    email: string;
    currentPassword?: string;
    newPassword?: string;
    settings: PlatformSettings;
  }) => {
    setErrorBanner(null);
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      flashSuccess('Definições do Administrador Master guardadas.');
      await loadDashboardAndLists();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao guardar definições.');
    }
  };

  const handleAddCity = async (name: string, lat?: string, lng?: string) => {
    setErrorBanner(null);
    try {
      await apiRequest('/api/admin/cities', {
        method: 'POST',
        body: JSON.stringify({ name, lat, lng }),
      });
      flashSuccess(`Cidade "${name}" adicionada.`);
      await loadDashboardAndLists();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao adicionar cidade.');
    }
  };

  const handleDeleteCity = async (name: string) => {
    setErrorBanner(null);
    try {
      await apiRequest(`/api/admin/cities/${encodeURIComponent(name)}`, {
        method: 'DELETE',
      });
      flashSuccess(`Cidade "${name}" removida.`);
      await loadDashboardAndLists();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro ao remover cidade.');
    }
  };

  const handleRegisterPasskey = async (
    deviceName: string,
  ): Promise<{ ok: boolean; message?: string; error?: string }> => {
    setErrorBanner(null);
    try {
      const startRes = await apiRequest<{
        challengeId: string;
        options: PublicKeyCredentialCreationOptionsJSON;
      }>('/api/admin/security/passkeys/register/start', {
        method: 'POST',
      });
      const { startRegistration } = await import('@simplewebauthn/browser');
      const response = await startRegistration({ optionsJSON: startRes.options });
      await apiRequest('/api/admin/security/passkeys/register/finish', {
        method: 'POST',
        body: JSON.stringify({
          challengeId: startRes.challengeId,
          deviceName,
          response,
        }),
      });
      const msg = `Impressão digital registada para "${deviceName}".`;
      flashSuccess(msg);
      await loadDashboardAndLists(true);
      return { ok: true, message: msg };
    } catch (err) {
      const msg = formatWebAuthnError(err);
      setErrorBanner(msg);
      return { ok: false, error: msg };
    }
  };

  const handleDeletePasskey = async (
    id: string,
  ): Promise<{ ok: boolean; message?: string; error?: string }> => {
    setErrorBanner(null);
    try {
      await apiRequest(`/api/admin/security/passkeys/${id}`, { method: 'DELETE' });
      const msg = 'Dispositivo biométrico removido.';
      flashSuccess(msg);
      await loadDashboardAndLists(true);
      return { ok: true, message: msg };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao remover biometria.';
      setErrorBanner(msg);
      return { ok: false, error: msg };
    }
  };

  const handleToggleBiometric2fa = async (
    enabled: boolean,
  ): Promise<{ ok: boolean; message?: string; error?: string }> => {
    setErrorBanner(null);
    try {
      await apiRequest('/api/admin/security/biometric-policy', {
        method: 'PATCH',
        body: JSON.stringify({ requireBiometric2fa: enabled }),
      });
      setRequireBiometric2fa(enabled);
      const msg = enabled
        ? 'Verificação dupla com impressão digital ativada.'
        : 'Verificação dupla com impressão digital desativada.';
      flashSuccess(msg);
      await loadDashboardAndLists(true);
      return { ok: true, message: msg };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao atualizar política biométrica.';
      setErrorBanner(msg);
      return { ok: false, error: msg };
    }
  };

  // Real chart series derived exclusively from `allVoyages`
  const chartData = useMemo(() => {
    const today = new Date();
    if (chartPeriod === '7d') {
      const days: Array<{ label: string; active: number; cancelled: number }> = [];
      const weekdayShort = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
      for (let i = 6; i >= 0; i -= 1) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        const matching = allVoyages.filter((v) => v.data_partida === key);
        days.push({
          label: weekdayShort[d.getDay()],
          active: matching.filter((v) => v.estado !== 'Cancelada').length,
          cancelled: matching.filter((v) => v.estado === 'Cancelada').length,
        });
      }
      return days;
    }

    if (chartPeriod === '4w') {
      const weeks: Array<{ label: string; active: number; cancelled: number }> = [];
      for (let w = 3; w >= 0; w -= 1) {
        const end = new Date(today);
        end.setDate(today.getDate() - w * 7);
        const start = new Date(end);
        start.setDate(end.getDate() - 6);
        const startStr = start.toISOString().slice(0, 10);
        const endStr = end.toISOString().slice(0, 10);
        const matching = allVoyages.filter(
          (v) => v.data_partida >= startStr && v.data_partida <= endStr,
        );
        weeks.push({
          label: `Sem ${4 - w}`,
          active: matching.filter((v) => v.estado !== 'Cancelada').length,
          cancelled: matching.filter((v) => v.estado === 'Cancelada').length,
        });
      }
      return weeks;
    }

    // Current year by month (top 6 recent months)
    const monthsPt = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const result: Array<{ label: string; active: number; cancelled: number }> = [];
    for (let m = 5; m >= 0; m -= 1) {
      const d = new Date(today.getFullYear(), today.getMonth() - m, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const matching = allVoyages.filter((v) => v.data_partida.startsWith(ym));
      result.push({
        label: monthsPt[d.getMonth()],
        active: matching.filter((v) => v.estado !== 'Cancelada').length,
        cancelled: matching.filter((v) => v.estado === 'Cancelada').length,
      });
    }
    return result;
  }, [allVoyages, chartPeriod]);

  const maxChartVal = Math.max(1, ...chartData.map((d) => d.active + d.cancelled));
  const unreadNotificationsCount = allNotifications.filter((n) => n.lida === 0).length;
  const totalPages = Math.max(1, Math.ceil(paragensTotal / 10));

  const formattedDateBanner = now.toLocaleDateString('pt-PT', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const formattedWeekday = now.toLocaleDateString('pt-PT', { weekday: 'long' });
  const formattedTime = now.toLocaleTimeString('pt-PT', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const pendingPasswordResetTotal = useMemo(
    () =>
      paragens.reduce((sum, p) => sum + (p.pending_reset_count ?? 0), 0) ||
      users.reduce((sum, u) => sum + (u.pending_reset_count ?? 0), 0),
    [paragens, users],
  );

  const displayedParagens = useMemo(() => {
    if (!onlyResetRequestsFilter) return paragens;
    return paragens.filter((p) => (p.pending_reset_count ?? 0) > 0);
  }, [paragens, onlyResetRequestsFilter]);

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (
      q &&
      !u.full_name.toLowerCase().includes(q) &&
      !(u.email ?? '').toLowerCase().includes(q) &&
      !(u.phone ?? '').toLowerCase().includes(q)
    ) {
      return false;
    }
    if (userStatusFilter && u.account_status !== userStatusFilter) return false;
    return true;
  });

  // Sidebar items — strictly NO Pagamentos!
  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
    redBadge?: boolean;
  }> = [
    { id: 'dashboard', label: 'Painel Principal', icon: LayoutDashboard },
    {
      id: 'paragens',
      label: 'Paragens',
      icon: Store,
      badge: metrics.pendentes > 0 ? metrics.pendentes : undefined,
    },
    { id: 'viagens', label: 'Viagens', icon: Bus },
    { id: 'veiculos', label: 'Veículos', icon: Navigation },
    { id: 'utilizadores', label: 'Utilizadores', icon: Users },
    { id: 'relatorios', label: 'Relatórios', icon: BarChart2 },
    { id: 'definicoes', label: 'Definições', icon: Settings },
    {
      id: 'notificacoes',
      label: 'Notificações',
      icon: Bell,
      badge: unreadNotificationsCount > 0 ? unreadNotificationsCount : undefined,
      redBadge: true,
    },
    { id: 'ajuda', label: 'Ajuda', icon: HelpCircle },
    {
      id: 'historico',
      label: 'Histórico & Lixo',
      icon: History,
      badge: trashedParagens.length > 0 ? trashedParagens.length : undefined,
    },
  ];

  const handleSelectNav = (target: AdminTab) => {
    if (target === 'viagens') setViagensInitialFilter('');
    if (target === 'paragens') setParagemSubtab('lista');
    setTab(target);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#EEF2F0] flex text-gray-900">
      {/* ====================================================================
          DARK GREEN SIDEBAR (Desktop) matching visual model
         ==================================================================== */}
      <aside
        className={`hidden lg:flex flex-col justify-between bg-gradient-to-b from-[#034C21] via-[#06692E] to-[#0A7D39] text-white shrink-0 transition-all duration-200 relative overflow-hidden ${
          sidebarCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="relative z-10 flex flex-col flex-1 min-h-0">
          {/* Logo Header */}
          <div className="px-4 pt-5 pb-4 flex flex-col items-center text-center border-b border-white/10">
            <GuineGoBusEmblem className={sidebarCollapsed ? 'w-11 h-11' : 'w-16 h-16'} />
            {!sidebarCollapsed && (
              <>
                <div className="mt-2 text-2xl font-black italic tracking-tight leading-none">
                  <span>Guiné-</span>
                  <span className="text-[#FCD116]">Go</span>
                </div>
                <p className="text-[11px] text-emerald-100/90 mt-1">
                  Viajar é mais fácil na Guiné-Bissau.
                </p>
              </>
            )}
          </div>

          {/* Navigation Menu */}
          <nav className="flex-1 px-2.5 py-3 space-y-1 overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNav(item.id)}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`w-full flex items-center justify-between px-3 py-2.5 text-sm font-semibold rounded-xl transition-all cursor-pointer ${
                    active
                      ? 'bg-[#19B54E] text-white shadow-md shadow-black/15'
                      : 'text-emerald-50/90 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!sidebarCollapsed && item.badge !== undefined && (
                    <span
                      className={`text-[11px] font-mono font-bold tabular-nums px-2 py-0.5 rounded-full ${
                        item.redBadge
                          ? 'bg-[#CE1126] text-white'
                          : active
                            ? 'bg-white/25 text-white'
                            : 'bg-[#FCD116] text-gray-900'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setLogoutConfirmOpen(true)}
              title={sidebarCollapsed ? 'Sair' : undefined}
              className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-semibold text-emerald-50/90 hover:bg-red-600/80 hover:text-white rounded-xl transition-colors cursor-pointer mt-2"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              {!sidebarCollapsed && <span>Sair</span>}
            </button>
          </nav>
        </div>

        {/* Bottom Flag Wave Accent matching visual reference */}
        <div className="relative z-0 pt-6 pointer-events-none">
          <GuineGoFlagRibbonBottom />
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 bg-gradient-to-b from-[#034C21] via-[#06692E] to-[#0A7D39] text-white h-full flex flex-col justify-between">
            <div className="flex flex-col flex-1 min-h-0">
              <div className="px-5 py-4 border-b border-white/15 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <GuineGoBusEmblem className="w-10 h-10" />
                  <span className="text-lg font-black italic">
                    Guiné-<span className="text-[#FCD116]">Go</span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 text-white/80 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectNav(item.id)}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-semibold rounded-xl cursor-pointer ${
                        active ? 'bg-[#19B54E] text-white' : 'text-emerald-50 hover:bg-white/10'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </span>
                      {item.badge !== undefined && (
                        <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-[#CE1126] text-white">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setLogoutConfirmOpen(true);
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-semibold text-red-200 hover:bg-red-600/50 rounded-xl cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sair</span>
                </button>
              </nav>
            </div>
            <GuineGoFlagRibbonBottom />
          </div>
          <div className="flex-1 bg-black/45" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* ====================================================================
          MAIN CONTENT VIEWPORT
         ==================================================================== */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* White Top Header matching visual model */}
        <header className="bg-white border-b border-gray-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 1024) {
                  setMobileMenuOpen(true);
                } else {
                  setSidebarCollapsed((prev) => !prev);
                }
              }}
              className="p-2 rounded-xl hover:bg-gray-100 text-gray-700 cursor-pointer shrink-0"
              aria-label="Alternar menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <div className="text-xl font-black italic tracking-tight leading-none truncate">
                <span className="text-[#066A2E]">Guiné-</span>
                <span className="text-[#0F1F18]">Go</span>
              </div>
              <p className="text-[11px] font-medium text-gray-500 truncate mt-0.5">
                Painel de Administração Master
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
            <LanguageFlagSelector lightPill />

            {/* Real Sistema Online Indicator */}
            <div
              className={`hidden md:flex items-center gap-2.5 px-3.5 py-1.5 rounded-2xl border text-xs ${
                health.online
                  ? 'bg-[#EEF9F1] border-emerald-200 text-[#064E23]'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              <span
                className={`w-3 h-3 rounded-full shrink-0 ${
                  health.online ? 'bg-[#10A347]' : 'bg-[#CE1126]'
                }`}
              />
              <div className="leading-tight">
                <p className="font-bold">
                  {health.online ? 'Sistema Online' : 'Serviço Degradado'}
                </p>
                <p className="text-[10px] opacity-80 font-mono tabular-nums">
                  {now.toLocaleDateString('pt-PT')} · {formattedTime}
                </p>
              </div>
            </div>

            {/* Admin Profile with OFFICIAL LOGO (NO person photo, as instructed!) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((p) => !p)}
                className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-full hover:bg-gray-100 transition-colors cursor-pointer"
              >
                <GuineGoBusEmblem className="w-9 h-9 ring-1 ring-emerald-200" />
                <div className="hidden sm:block text-left leading-tight">
                  <p className="text-xs font-bold text-gray-900 truncate max-w-[140px]">
                    {profile.fullName}
                  </p>
                  <p className="text-[11px] text-gray-500 truncate max-w-[140px]">
                    {profile.email}
                  </p>
                </div>
                <ChevronDown className="w-4 h-4 text-gray-500" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-52 bg-white border border-gray-200 rounded-2xl shadow-xl py-1.5 z-50 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setTab('definicoes');
                      setProfileMenuOpen(false);
                    }}
                    className="w-full text-left px-4 py-2 hover:bg-gray-50 font-semibold text-gray-700 cursor-pointer"
                  >
                    Perfil Master &amp; Definições
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('historico');
                      setProfileMenuOpen(false);
                    }}
                    className="w-full text-left px-4 py-2 hover:bg-gray-50 font-semibold text-gray-700 cursor-pointer"
                  >
                    Histórico &amp; Lixo
                  </button>
                  <div className="my-1 border-t border-gray-100" />
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setLogoutConfirmOpen(true);
                    }}
                    className="w-full text-left px-4 py-2 hover:bg-red-50 font-bold text-red-700 cursor-pointer"
                  >
                    Terminar Sessão
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 py-5 max-w-[1440px] w-full mx-auto space-y-5">
          {errorBanner && (
            <div className="bg-red-50 border border-red-200 text-red-800 text-sm rounded-2xl p-3.5 flex items-center justify-between gap-3">
              <span>{errorBanner}</span>
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                className="text-red-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {successBanner && (
            <div className="bg-emerald-50 border border-emerald-200 text-[#064E23] text-sm rounded-2xl p-3.5 flex items-center justify-between gap-3">
              <span>{successBanner}</span>
              <button
                type="button"
                onClick={() => setSuccessBanner(null)}
                className="text-[#064E23] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {loading ? (
            <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center text-sm text-gray-500">
              A carregar dados reais do Painel de Administração Master...
            </div>
          ) : null}

          {/* ================================================================
              1. PAINEL PRINCIPAL — DASHBOARD
             ================================================================ */}
          {!loading && tab === 'dashboard' && (
            <div className="space-y-5">
              {/* Row 1: Welcome Banner + Live Clock/Flag Card */}
              <div className="grid lg:grid-cols-12 gap-4 items-stretch">
                <div className="lg:col-span-8 relative rounded-3xl overflow-hidden shadow-xs border border-emerald-200 min-h-[168px] flex items-center">
                  <img
                    src={heroImg}
                    alt="Mobilidade Guiné-Bissau"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#045E28]/85 via-[#0B7A37]/60 to-transparent" />
                  <div className="relative z-10 p-6 sm:p-7 max-w-xl space-y-2 text-white">
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
                      Bem-vindo(a), Administrador!
                    </h1>
                    <p className="text-xs sm:text-sm font-medium text-emerald-50/95">
                      Juntos por uma mobilidade melhor na Guiné-Bissau.
                    </p>
                  </div>
                  <div className="absolute bottom-0 right-0 left-1/3 pointer-events-none">
                    <GuineGoFlagRibbonBottom />
                  </div>
                </div>

                {/* Live Date & Clock Card */}
                <div className="lg:col-span-4 bg-white border border-gray-200 rounded-3xl p-5 shadow-xs flex flex-col justify-between relative overflow-hidden">
                  <div className="flex items-center gap-2 text-xs font-semibold text-gray-600">
                    <Calendar className="w-4 h-4 text-[#0B7A37]" />
                    <span className="capitalize">Hoje, {formattedDateBanner}</span>
                  </div>

                  <div className="flex items-center justify-between gap-4 my-2">
                    <div>
                      <p className="text-4xl font-black tracking-tight text-gray-900 font-mono tabular-nums">
                        {formattedTime}
                      </p>
                      <p className="text-xs font-semibold text-gray-600 capitalize mt-0.5">
                        {formattedWeekday}
                      </p>
                    </div>

                    {/* Guinea-Bissau Flag Emblem */}
                    <div
                      className="w-20 h-14 rounded-xl overflow-hidden shadow-sm border border-gray-200 flex shrink-0"
                      aria-label="Bandeira da Guiné-Bissau"
                    >
                      <div className="w-[38%] bg-[#CE1126] flex items-center justify-center">
                        <span className="text-black text-base leading-none">★</span>
                      </div>
                      <div className="flex-1 flex flex-col">
                        <div className="flex-1 bg-[#FCD116]" />
                        <div className="flex-1 bg-[#009E49]" />
                      </div>
                    </div>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-gradient-to-r from-[#045E28] via-[#10A347] to-[#0E853E]" />
                </div>
              </div>

              {/* Row 2: Gradient KPI Stat Cards (NO Pagamentos!) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <button
                  type="button"
                  onClick={() => setTab('paragens')}
                  className="text-left rounded-2xl p-5 text-white bg-gradient-to-r from-[#12A146] to-[#0B7A37] shadow-sm hover:brightness-105 transition-all cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                      <Store className="w-6 h-6 text-white" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-3xl font-black font-mono tabular-nums leading-none">
                        {metrics.totalParagens}
                      </p>
                      <p className="text-xs font-bold mt-1 truncate">Paragens Cadastradas</p>
                      <p className="text-[11px] text-emerald-100 truncate">
                        {metrics.aprovadas} aprov. · {metrics.pendentes} pend. · {metrics.suspensas} susp.
                      </p>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setViagensInitialFilter('ACTIVE_GROUP');
                    setTab('viagens');
                  }}
                  className="text-left rounded-2xl p-5 text-white bg-gradient-to-r from-[#1D64F2] to-[#0E4CC9] shadow-sm hover:brightness-105 transition-all cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                      <Bus className="w-6 h-6 text-white" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-3xl font-black font-mono tabular-nums leading-none">
                        {metrics.viagensEmAndamento}
                      </p>
                      <p className="text-xs font-bold mt-1 truncate">Viagens Ativas</p>
                      <p className="text-[11px] text-blue-100 truncate">
                        {metrics.viagensProgramadas} programadas · {metrics.totalViagens} total
                      </p>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('utilizadores')}
                  className="text-left rounded-2xl p-5 text-white bg-gradient-to-r from-[#F59E0B] to-[#D97706] shadow-sm hover:brightness-105 transition-all cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                      <Users className="w-6 h-6 text-white" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-3xl font-black font-mono tabular-nums leading-none">
                        {metrics.totalGestores}
                      </p>
                      <p className="text-xs font-bold mt-1 truncate">Utilizadores (Gestores)</p>
                      <p className="text-[11px] text-amber-50 truncate">
                        {metrics.gestoresAtivos} ativas · {metrics.gestoresSuspensos} susp. · {metrics.gestoresBloqueados} bloq.
                      </p>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('veiculos')}
                  className="text-left rounded-2xl p-5 text-white bg-gradient-to-r from-[#7C3AED] to-[#5B21B6] shadow-sm hover:brightness-105 transition-all cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                      <Navigation className="w-6 h-6 text-white" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-3xl font-black font-mono tabular-nums leading-none">
                        {metrics.totalVeiculos}
                      </p>
                      <p className="text-xs font-bold mt-1 truncate">Veículos Registados</p>
                      <p className="text-[11px] text-purple-100 truncate">
                        {metrics.veiculosAtivos} ativos · {metrics.veiculosManutencao} manutenção
                      </p>
                    </div>
                  </div>
                </button>
              </div>

              {/* Row 3: Estatísticas de Viagens + Mapa das Paragens + Ações Rápidas */}
              <div className="grid lg:grid-cols-12 gap-4">
                {/* Bar Chart */}
                <div className="lg:col-span-4 bg-white border border-gray-200 rounded-2xl p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BarChart2 className="w-4 h-4 text-[#0B7A37]" />
                      <h2 className="text-sm font-bold text-gray-900">Estatísticas de Viagens</h2>
                    </div>
                    <select
                      value={chartPeriod}
                      onChange={(e) => setChartPeriod(e.target.value as '7d' | '4w' | 'month')}
                      className="text-xs bg-[#F8FAF9] border border-gray-200 rounded-lg px-2 py-1 text-gray-700"
                    >
                      <option value="7d">Últimos 7 dias</option>
                      <option value="4w">Por semana</option>
                      <option value="month">Por mês</option>
                    </select>
                  </div>

                  <div className="h-44 flex items-end justify-between gap-2 pt-4 px-1">
                    {chartData.map((bar) => {
                      const activeH = Math.round((bar.active / maxChartVal) * 100);
                      const cancelledH = Math.round((bar.cancelled / maxChartVal) * 100);
                      return (
                        <div key={bar.label} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                          <span className="text-[11px] font-mono font-bold tabular-nums text-gray-700">
                            {bar.active + bar.cancelled}
                          </span>
                          <div className="w-full max-w-[28px] bg-gray-100 rounded-t-lg h-28 flex flex-col justify-end overflow-hidden">
                            {bar.cancelled > 0 && (
                              <div
                                className="w-full bg-red-500"
                                style={{ height: `${Math.max(8, cancelledH)}%` }}
                                title={`${bar.cancelled} cancelada(s)`}
                              />
                            )}
                            {bar.active > 0 && (
                              <div
                                className="w-full bg-gradient-to-t from-[#045E28] to-[#19B54E]"
                                style={{ height: `${Math.max(10, activeH)}%` }}
                                title={`${bar.active} ativa(s)/concluída(s)`}
                              />
                            )}
                          </div>
                          <span className="text-[11px] font-medium text-gray-500">{bar.label}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-gray-600 border-t border-gray-100 pt-2">
                    <span>Operacionais/Concluídas: {metrics.totalViagens - metrics.viagensCanceladas}</span>
                    <span className="text-red-700 font-semibold">
                      Canceladas: {metrics.viagensCanceladas}
                    </span>
                  </div>
                </div>

                {/* Interactive Map */}
                <div className="lg:col-span-5">
                  <GuineaBissauMapCard
                    paragens={paragens}
                    cities={cities}
                    onOpenParagem={(id) => {
                      setTab('paragens');
                      openParagemDetail(id);
                    }}
                  />
                </div>

                {/* Ações Rápidas */}
                <div className="lg:col-span-3 bg-white border border-gray-200 rounded-2xl p-4 space-y-3">
                  <h2 className="text-sm font-bold text-gray-900">Ações Rápidas</h2>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setAddModalOpen(true)}
                      className="p-3 rounded-xl bg-[#F8FAF9] border border-gray-200 hover:border-[#0B7A37] transition-colors flex flex-col items-center gap-2 text-center cursor-pointer"
                    >
                      <span className="w-10 h-10 rounded-full bg-[#10A347] text-white flex items-center justify-center">
                        <Plus className="w-5 h-5" />
                      </span>
                      <span className="text-xs font-bold text-gray-800">Adicionar Paragem</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setViagensInitialFilter('');
                        setTab('viagens');
                      }}
                      className="p-3 rounded-xl bg-[#F8FAF9] border border-gray-200 hover:border-blue-400 transition-colors flex flex-col items-center gap-2 text-center cursor-pointer"
                    >
                      <span className="w-10 h-10 rounded-full bg-[#1D64F2] text-white flex items-center justify-center">
                        <Bus className="w-5 h-5" />
                      </span>
                      <span className="text-xs font-bold text-gray-800">Gerir Viagens</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTab('relatorios')}
                      className="p-3 rounded-xl bg-[#F8FAF9] border border-gray-200 hover:border-amber-400 transition-colors flex flex-col items-center gap-2 text-center cursor-pointer"
                    >
                      <span className="w-10 h-10 rounded-full bg-[#F59E0B] text-white flex items-center justify-center">
                        <BarChart2 className="w-5 h-5" />
                      </span>
                      <span className="text-xs font-bold text-gray-800">Ver Relatórios</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTab('definicoes')}
                      className="p-3 rounded-xl bg-[#F8FAF9] border border-gray-200 hover:border-purple-400 transition-colors flex flex-col items-center gap-2 text-center cursor-pointer"
                    >
                      <span className="w-10 h-10 rounded-full bg-[#7C3AED] text-white flex items-center justify-center">
                        <Settings className="w-5 h-5" />
                      </span>
                      <span className="text-xs font-bold text-gray-800">Configurações</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Row 4: Últimas Atividades + Guiné-Go Brand Card + Resumo do Sistema */}
              <div className="grid lg:grid-cols-12 gap-4">
                <div className="lg:col-span-5 bg-white border border-gray-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <History className="w-4 h-4 text-[#0B7A37]" />
                      <h2 className="text-sm font-bold text-gray-900">Últimas Atividades</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('historico')}
                      className="text-xs font-bold text-[#0B7A37] hover:underline cursor-pointer"
                    >
                      Ver Todas →
                    </button>
                  </div>

                  {logs.length === 0 ? (
                    <p className="text-xs text-gray-500 py-4">Sem atividades registadas ainda.</p>
                  ) : (
                    <div className="space-y-2">
                      {logs.slice(0, 4).map((l) => (
                        <div
                          key={l.id}
                          className="flex items-start justify-between gap-3 py-1.5 border-b border-gray-100 last:border-0 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-900 truncate">
                              {l.detalhes ?? l.acao}
                            </p>
                            <p className="text-[11px] text-gray-500">
                              {l.actor_name} · {l.resultado}
                            </p>
                          </div>
                          <span className="font-mono text-[10px] text-gray-400 shrink-0 tabular-nums">
                            {new Date(l.created_at).toLocaleTimeString('pt-PT', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Official Guiné-Go Institutional Strip */}
                <div className="lg:col-span-4 relative rounded-2xl overflow-hidden border border-emerald-200 min-h-[160px] flex items-center p-5 bg-gradient-to-br from-[#EAF6EE] via-white to-[#FEF9E6]">
                  <div className="flex items-center gap-4">
                    <GuineGoBusEmblem className="w-20 h-20 ring-2 ring-white shadow-md shrink-0" />
                    <div>
                      <div className="text-2xl font-black italic tracking-tight">
                        <span className="text-[#066A2E]">Guiné-</span>
                        <span className="text-[#0F1F18]">Go</span>
                      </div>
                      <p className="text-sm font-bold text-gray-800 leading-snug mt-0.5">
                        Conectando Paragens, Unindo Pessoas
                      </p>
                      <p className="text-[11px] text-gray-600 mt-1">
                        {trashedParagens.length} registo(s) no Lixo · {unreadNotificationsCount}{' '}
                        notificação(ões)
                      </p>
                    </div>
                  </div>
                </div>

                {/* Resumo do Sistema (Real Technical Telemetry only!) */}
                <div className="lg:col-span-3 bg-white border border-gray-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-gray-900">Resumo do Sistema</h2>
                    <span
                      className={`text-[11px] font-bold ${
                        health.online ? 'text-[#0B7A37]' : 'text-red-700'
                      }`}
                    >
                      {health.online ? 'Funcionando Bem' : 'Verificar Serviços'}
                    </span>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-gray-600">
                        <Database className="w-3.5 h-3.5 text-[#0B7A37]" />
                        <span>Base de Dados</span>
                      </span>
                      <span className="font-bold text-[#0B7A37]">
                        {health.dbConnected ? 'Ligada' : 'Erro'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-gray-600">
                        <HardDrive className="w-3.5 h-3.5 text-[#1D64F2]" />
                        <span>Armazenamento</span>
                      </span>
                      <span className="font-bold text-[#1D64F2]">
                        {health.storageReady ? 'Disponível' : 'Erro'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-gray-600">Notificações por ler</span>
                      <span className="font-mono font-bold tabular-nums">
                        {unreadNotificationsCount}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-gray-600">Última sincronização</span>
                      <span className="font-mono text-[11px] tabular-nums">
                        {new Date(health.lastSync).toLocaleTimeString('pt-PT')}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
              2. MÓDULO PARAGENS (Lista + Validação Telefónica + Lixo)
             ================================================================ */}
          {!loading && tab === 'paragens' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex bg-white border border-gray-200 rounded-xl p-1">
                  <button
                    type="button"
                    onClick={() => setParagemSubtab('lista')}
                    className={`px-3.5 py-2 text-xs font-bold rounded-lg cursor-pointer ${
                      paragemSubtab === 'lista'
                        ? 'bg-[#0B7A37] text-white'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    Paragens no Sistema ({paragensTotal})
                  </button>
                  <button
                    type="button"
                    onClick={() => setParagemSubtab('validacoes')}
                    className={`px-3.5 py-2 text-xs font-bold rounded-lg cursor-pointer ${
                      paragemSubtab === 'validacoes'
                        ? 'bg-[#0B7A37] text-white'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    Validação Telefónica ({validations.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setParagemSubtab('lixo')}
                    className={`px-3.5 py-2 text-xs font-bold rounded-lg cursor-pointer ${
                      paragemSubtab === 'lixo'
                        ? 'bg-red-600 text-white'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    Lixo / Rejeitadas ({trashedParagens.length})
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setAddModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-[#0B7A37] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#045E28] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Adicionar Paragem</span>
                </button>
              </div>

              {paragemSubtab === 'lista' && (
                <>
                  <div className="bg-white border border-gray-200 rounded-2xl p-4 space-y-3">
                    <form onSubmit={handleSearchSubmit} className="flex flex-wrap gap-2">
                      <div className="relative flex-1 min-w-[220px]">
                        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Pesquisar por código, nome da paragem, responsável ou telefone..."
                          className="w-full pl-9 pr-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
                        />
                      </div>
                      <button
                        type="submit"
                        className="px-4 py-2 bg-[#0B7A37] text-white text-sm font-semibold rounded-xl cursor-pointer"
                      >
                        Pesquisar
                      </button>
                    </form>

                    <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
                      <select
                        value={originCityFilter}
                        onChange={(e) => {
                          setOriginCityFilter(e.target.value);
                          setPage(1);
                        }}
                        className="px-3 py-2 text-xs bg-[#F8FAF9] border border-gray-200 rounded-xl"
                      >
                        <option value="">Localização (Todas)</option>
                        {cities.map((c) => (
                          <option key={c.name} value={c.name}>
                            Local: {c.name}
                          </option>
                        ))}
                      </select>

                      <select
                        value={cityFilter}
                        onChange={(e) => {
                          setCityFilter(e.target.value);
                          setPage(1);
                        }}
                        className="px-3 py-2 text-xs bg-[#F8FAF9] border border-gray-200 rounded-xl"
                      >
                        <option value="">Destino (Todos)</option>
                        {cities.map((c) => (
                          <option key={c.name} value={c.name}>
                            Destino: {c.name}
                          </option>
                        ))}
                      </select>

                      <select
                        value={statusFilter}
                        onChange={(e) => {
                          setStatusFilter(e.target.value);
                          setPage(1);
                        }}
                        className="px-3 py-2 text-xs bg-[#F8FAF9] border border-gray-200 rounded-xl"
                      >
                        <option value="">Todos os estados</option>
                        <option value="PENDING">PENDING</option>
                        <option value="APPROVED">APPROVED</option>
                        <option value="SUSPENDED">SUSPENDED</option>
                        <option value="BLOCKED">BLOCKED</option>
                      </select>

                      <input
                        type="date"
                        value={dateFromFilter}
                        onChange={(e) => {
                          setDateFromFilter(e.target.value);
                          setPage(1);
                        }}
                        aria-label="Data inicial"
                        className="px-3 py-2 text-xs bg-[#F8FAF9] border border-gray-200 rounded-xl"
                      />

                      <input
                        type="date"
                        value={dateToFilter}
                        onChange={(e) => {
                          setDateToFilter(e.target.value);
                          setPage(1);
                        }}
                        aria-label="Data final"
                        className="px-3 py-2 text-xs bg-[#F8FAF9] border border-gray-200 rounded-xl"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={onlyResetRequestsFilter}
                          onChange={(e) => setOnlyResetRequestsFilter(e.target.checked)}
                          className="rounded border-gray-300 text-[#0B7A37]"
                        />
                        <span>Mostrar apenas paragens com pedido de recuperação de senha</span>
                      </label>
                      {pendingPasswordResetTotal > 0 && (
                        <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-900">
                          {pendingPasswordResetTotal} pedido(s) de nova senha pendente(s)
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
                    {displayedParagens.length === 0 ? (
                      <div className="p-10 text-center text-sm text-gray-500">
                        Nenhuma paragem ativa encontrada para os filtros selecionados.
                      </div>
                    ) : (
                      <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 border-b border-gray-100 text-xs text-gray-600">
                          <tr>
                            <th className="px-4 py-3 font-semibold">Código</th>
                            <th className="px-4 py-3 font-semibold">Nome</th>
                            <th className="px-4 py-3 font-semibold">Localização</th>
                            <th className="px-4 py-3 font-semibold">Destino</th>
                            <th className="px-4 py-3 font-semibold">Responsável</th>
                            <th className="px-4 py-3 font-semibold">Telefone</th>
                            <th className="px-4 py-3 font-semibold">Estado</th>
                            <th className="px-4 py-3 font-semibold">Data</th>
                            <th className="px-4 py-3 font-semibold text-right">Ações</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {displayedParagens.map((p) => (
                            <tr key={p.id} className="hover:bg-gray-50">
                              <td className="px-4 py-3 font-mono text-xs text-gray-600">{p.id}</td>
                              <td className="px-4 py-3 font-semibold text-gray-900">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span>{p.nome}</span>
                                  {(p.pending_reset_count ?? 0) > 0 && (
                                    <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                                      Pedido de senha ({p.pending_reset_count})
                                    </span>
                                  )}
                                </div>
                                {p.ultima_validacao && (
                                  <span className="block text-[11px] font-normal text-gray-500">
                                    Chamada: {p.ultima_validacao}
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-gray-700">
                                {p.cidade_origem ?? 'Bissau'}
                              </td>
                              <td className="px-4 py-3 text-gray-700">{p.cidade_destino}</td>
                              <td className="px-4 py-3 text-gray-700">{p.responsavel_nome}</td>
                              <td className="px-4 py-3 font-mono text-xs text-gray-700">
                                {p.telefone}
                              </td>
                              <td className="px-4 py-3">
                                <StatusTag value={p.status} />
                              </td>
                              <td className="px-4 py-3 font-mono text-xs text-gray-500 tabular-nums">
                                {new Date(p.created_at).toLocaleDateString('pt-PT')}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openParagemDetail(p.id)}
                                    className="p-1.5 text-gray-600 hover:text-[#064E23] cursor-pointer"
                                    title="Consultar / Editar"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                  {p.status !== 'APPROVED' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setStatusModal({
                                          paragem: p,
                                          targetStatus: 'APPROVED',
                                          motivo: 'Aprovada após validação pelo Administrador Master',
                                        })
                                      }
                                      className="p-1.5 text-[#10A347] hover:text-[#064E23] cursor-pointer"
                                      title={
                                        p.status === 'BLOCKED' || p.status === 'SUSPENDED'
                                          ? 'Desbloquear / Aprovar'
                                          : 'Aprovar'
                                      }
                                    >
                                      {p.status === 'BLOCKED' || p.status === 'SUSPENDED' ? (
                                        <Unlock className="w-4 h-4" />
                                      ) : (
                                        <CheckCircle2 className="w-4 h-4" />
                                      )}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openResetPasswordModal({
                                        kind: 'paragem',
                                        id: p.id,
                                        paragemNome: p.nome,
                                        fullName: p.responsavel_nome,
                                        phone: p.telefone,
                                        pendingCount: p.pending_reset_count ?? 0,
                                      })
                                    }
                                    className="p-1.5 text-amber-700 hover:text-amber-900 cursor-pointer"
                                    title="Gerar / Enviar Nova Senha"
                                  >
                                    <KeyRound className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setStatusModal({
                                        paragem: p,
                                        targetStatus: 'REJECTED',
                                        motivo: '',
                                      })
                                    }
                                    className="p-1.5 text-red-600 hover:text-red-800 cursor-pointer"
                                    title="Rejeitar (Move para Lixo / Histórico)"
                                  >
                                    <XCircle className="w-4 h-4" />
                                  </button>
                                  {p.status !== 'SUSPENDED' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setStatusModal({
                                          paragem: p,
                                          targetStatus: 'SUSPENDED',
                                          motivo: '',
                                        })
                                      }
                                      className="p-1.5 text-amber-600 hover:text-amber-800 cursor-pointer"
                                      title="Suspender"
                                    >
                                      <PauseCircle className="w-4 h-4" />
                                    </button>
                                  )}
                                  {p.status !== 'BLOCKED' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setStatusModal({
                                          paragem: p,
                                          targetStatus: 'BLOCKED',
                                          motivo: '',
                                        })
                                      }
                                      className="p-1.5 text-red-900 hover:text-red-950 cursor-pointer"
                                      title="Bloquear"
                                    >
                                      <ShieldBan className="w-4 h-4" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setDeleteParagemModal(p)}
                                    className="p-1.5 text-red-700 hover:text-red-950 cursor-pointer"
                                    title="Apagar registo permanentemente"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>

                  {totalPages > 1 && (
                    <div className="flex items-center justify-between text-xs text-gray-600">
                      <span>
                        Página {page} de {totalPages} ({paragensTotal} registos)
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={page <= 1}
                          onClick={() => setPage((p) => p - 1)}
                          className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg disabled:opacity-50 cursor-pointer"
                        >
                          Anterior
                        </button>
                        <button
                          type="button"
                          disabled={page >= totalPages}
                          onClick={() => setPage((p) => p + 1)}
                          className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg disabled:opacity-50 cursor-pointer"
                        >
                          Seguinte
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}

              {paragemSubtab === 'validacoes' && (
                <div className="grid lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-5 bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
                    <div>
                      <h2 className="text-lg font-bold text-[#064E23] flex items-center gap-2">
                        <PhoneCall className="w-5 h-5" />
                        <span>Registar Validação Telefónica</span>
                      </h2>
                      <p className="text-xs text-gray-600 mt-1">
                        O verificador externo telefona e comunica ao Administrador Master.{' '}
                        <strong>CONFIRMED ou NO_ANSWER nunca aprovam automaticamente.</strong>
                      </p>
                    </div>

                    <form onSubmit={handleRecordValidation} className="space-y-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">
                          Paragem *
                        </label>
                        <select
                          value={valParagemId}
                          onChange={(e) => {
                            const found = paragens.find((p) => p.id === e.target.value);
                            setValParagemId(e.target.value);
                            if (found) setValNumero(found.telefone);
                          }}
                          className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
                          required
                        >
                          <option value="">Selecione a paragem...</option>
                          {paragens.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.nome} ({p.cidade_origem ?? 'Bissau'} → {p.cidade_destino}) —{' '}
                              {p.status}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">
                          Número Contactado *
                        </label>
                        <input
                          type="tel"
                          value={valNumero}
                          onChange={(e) => setValNumero(e.target.value)}
                          placeholder="+245955001122"
                          className="w-full px-3 py-2 text-sm font-mono bg-[#F8FAF9] border border-gray-200 rounded-xl"
                          required
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">
                          Resultado *
                        </label>
                        <select
                          value={valResultado}
                          onChange={(e) => setValResultado(e.target.value as ValidationResult)}
                          className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
                        >
                          {VALIDATION_RESULTS.map((r) => (
                            <option key={r.value} value={r.value}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">
                          Data e Hora da Chamada *
                        </label>
                        <input
                          type="datetime-local"
                          value={valData}
                          onChange={(e) => setValData(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
                          required
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">
                          Nome do Verificador Externo *
                        </label>
                        <input
                          type="text"
                          value={valConfirmadoPor}
                          onChange={(e) => setValConfirmadoPor(e.target.value)}
                          placeholder="Ex.: Pai do Proprietário"
                          className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
                          required
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">
                          Observações
                        </label>
                        <textarea
                          rows={2}
                          value={valObs}
                          onChange={(e) => setValObs(e.target.value)}
                          placeholder="Notas da chamada..."
                          className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full py-2.5 rounded-full bg-[#0B7A37] text-white text-sm font-bold hover:bg-[#045E28] cursor-pointer"
                      >
                        Guardar Resultado da Validação
                      </button>
                    </form>
                  </div>

                  <div className="lg:col-span-7 bg-white border border-gray-200 rounded-2xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-gray-100">
                      <h3 className="text-sm font-bold text-gray-900">
                        Registos de Validação Telefónica
                      </h3>
                    </div>
                    {validations.length === 0 ? (
                      <div className="p-8 text-center text-sm text-gray-500">
                        Nenhuma validação registada ainda.
                      </div>
                    ) : (
                      <div className="divide-y divide-gray-100">
                        {validations.map((v) => (
                          <div key={v.id} className="px-5 py-4 space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-bold text-gray-900">
                                {v.paragem_nome} ({v.cidade_destino})
                              </span>
                              <StatusTag value={v.resultado} />
                            </div>
                            <p className="text-xs font-mono text-gray-600">
                              Tel: {v.numero_contactado} · {v.data_chamada}
                            </p>
                            <p className="text-xs text-gray-700">
                              Verificador: <strong>{v.confirmado_por}</strong>
                            </p>
                            {v.observacoes && (
                              <p className="text-xs text-gray-500">{v.observacoes}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {paragemSubtab === 'lixo' && (
                <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
                  {trashedParagens.length === 0 ? (
                    <div className="p-10 text-center text-sm text-gray-500">
                      Nenhuma paragem rejeitada no Lixo.
                    </div>
                  ) : (
                    <table className="w-full text-left text-sm">
                      <thead className="bg-gray-50 border-b border-gray-100 text-xs text-gray-600">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Paragem</th>
                          <th className="px-4 py-3 font-semibold">Rota</th>
                          <th className="px-4 py-3 font-semibold">Responsável</th>
                          <th className="px-4 py-3 font-semibold">Motivo</th>
                          <th className="px-4 py-3 font-semibold text-right">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {trashedParagens.map((p) => (
                          <tr key={p.id}>
                            <td className="px-4 py-3 font-semibold text-gray-900">{p.nome}</td>
                            <td className="px-4 py-3 text-gray-700">
                              {p.cidade_origem ?? 'Bissau'} → {p.cidade_destino}
                            </td>
                            <td className="px-4 py-3 text-xs text-gray-700">
                              {p.responsavel_nome} · {p.telefone}
                            </td>
                            <td className="px-4 py-3 text-xs text-red-700">{p.status_motivo}</td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleRestoreFromTrash(p.id)}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-50 text-[#064E23] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>Restaurar</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handlePermanentDeleteFromTrash(p.id)}
                                  className="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Apagar</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ================================================================
              3. MÓDULO VIAGENS
             ================================================================ */}
          {!loading && tab === 'viagens' && (
            <Suspense
              fallback={
                <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-sm text-gray-500">
                  A abrir módulo de viagens...
                </div>
              }
            >
              <ViagensModule
                voyages={allVoyages}
                paragens={[...paragens, ...trashedParagens]}
                cities={cities}
                initialEstadoFilter={viagensInitialFilter}
                onChangeVoyageStatus={handleChangeVoyageStatusByAdmin}
              />
            </Suspense>
          )}

          {/* ================================================================
              4. MÓDULO VEÍCULOS
             ================================================================ */}
          {!loading && tab === 'veiculos' && (
            <Suspense
              fallback={
                <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-sm text-gray-500">
                  A abrir módulo de veículos...
                </div>
              }
            >
              <VeiculosModule
                vehicles={allVehicles}
                paragens={[...paragens, ...trashedParagens]}
                voyages={allVoyages}
                onChangeVehicleStatus={handleChangeVehicleStatus}
                onEditVehicle={handleEditVehicleByAdmin}
                onDeleteVehicle={handleDeleteVehicleByAdmin}
              />
            </Suspense>
          )}

          {/* ================================================================
              5. MÓDULO UTILIZADORES (Gestores das Paragens)
             ================================================================ */}
          {!loading && tab === 'utilizadores' && (
            <div className="space-y-4">
              <div className="bg-white border border-gray-200 rounded-2xl p-4 flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Pesquisar gestor por nome, email ou telefone..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
                  />
                </div>
                <select
                  value={userStatusFilter}
                  onChange={(e) => setUserStatusFilter(e.target.value)}
                  className="px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
                >
                  <option value="">Todos os estados</option>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                  <option value="BLOCKED">BLOCKED</option>
                </select>
              </div>

              <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
                {filteredUsers.length === 0 ? (
                  <div className="p-10 text-center text-sm text-gray-500">
                    Nenhum gestor registado ainda.
                  </div>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 border-b border-gray-100 text-xs text-gray-600">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Código</th>
                        <th className="px-4 py-3 font-semibold">Nome Completo</th>
                        <th className="px-4 py-3 font-semibold">Telefone / Email</th>
                        <th className="px-4 py-3 font-semibold">Paragem Associada</th>
                        <th className="px-4 py-3 font-semibold">Criado em</th>
                        <th className="px-4 py-3 font-semibold">Estado</th>
                        <th className="px-4 py-3 font-semibold text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3 font-mono text-xs text-gray-600">{u.id}</td>
                          <td className="px-4 py-3 font-semibold text-gray-900">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>{u.full_name}</span>
                              {(u.pending_reset_count ?? 0) > 0 && (
                                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                                  Perdeu senha ({u.pending_reset_count})
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-gray-700">
                            {u.phone ?? u.email}
                          </td>
                          <td className="px-4 py-3 text-gray-700">
                            {u.paragem_nome ?? '—'}{' '}
                            {u.cidade_destino ? `(${u.cidade_destino})` : ''}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-gray-500">
                            {new Date(u.created_at).toLocaleDateString('pt-PT')}
                          </td>
                          <td className="px-4 py-3">
                            <StatusTag value={u.account_status} />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex flex-wrap justify-end gap-2 text-xs font-medium">
                              <button
                                type="button"
                                onClick={() =>
                                  openResetPasswordModal({
                                    kind: 'user',
                                    id: u.id,
                                    paragemNome: u.paragem_nome ?? 'Paragem',
                                    fullName: u.full_name,
                                    phone: u.phone,
                                    pendingCount: u.pending_reset_count ?? 0,
                                  })
                                }
                                className="px-2.5 py-1 bg-amber-50 text-amber-900 border border-amber-200 rounded-lg hover:bg-amber-100 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                                <span>Enviar Nova Senha</span>
                              </button>
                              {u.account_status !== 'ACTIVE' && (
                                <button
                                  type="button"
                                  onClick={() => handleChangeUserAccountStatus(u.id, 'ACTIVE')}
                                  className="px-2.5 py-1 bg-emerald-50 text-[#064E23] rounded-lg hover:bg-emerald-100 cursor-pointer"
                                >
                                  Reativar
                                </button>
                              )}
                              {u.account_status !== 'SUSPENDED' && (
                                <button
                                  type="button"
                                  onClick={() => handleChangeUserAccountStatus(u.id, 'SUSPENDED')}
                                  className="px-2.5 py-1 bg-amber-50 text-amber-800 rounded-lg hover:bg-amber-100 cursor-pointer"
                                >
                                  Suspender
                                </button>
                              )}
                              {u.account_status !== 'BLOCKED' && (
                                <button
                                  type="button"
                                  onClick={() => handleChangeUserAccountStatus(u.id, 'BLOCKED')}
                                  className="px-2.5 py-1 bg-red-50 text-red-700 rounded-lg hover:bg-red-100 cursor-pointer"
                                >
                                  Bloquear
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRevokeUserSessions(u.id, u.full_name)}
                                className="px-2.5 py-1 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 cursor-pointer"
                                title="Encerrar sessões ativas deste gestor"
                              >
                                Sair Sessões
                              </button>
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

          {/* ================================================================
              6. RELATÓRIOS · 7. DEFINIÇÕES · 8. NOTIFICAÇÕES · 9. AJUDA · 10. HISTÓRICO & LIXO
             ================================================================ */}
          {!loading &&
            (tab === 'relatorios' ||
              tab === 'definicoes' ||
              tab === 'notificacoes' ||
              tab === 'ajuda' ||
              tab === 'historico') && (
              <Suspense
                fallback={
                  <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-sm text-gray-500">
                    A abrir secção...
                  </div>
                }
              >
                {tab === 'relatorios' && (
                  <RelatoriosModule
                    paragens={paragens}
                    trashedParagens={trashedParagens}
                    voyages={allVoyages}
                    vehicles={allVehicles}
                    users={users}
                    cities={cities}
                  />
                )}

                {tab === 'definicoes' && (
                  <DefinicoesModule
                    profile={profile}
                    cities={cities}
                    settings={platformSettings}
                    passkeys={passkeys}
                    requireBiometric2fa={requireBiometric2fa}
                    onSaveSettings={handleSaveSettings}
                    onAddCity={handleAddCity}
                    onDeleteCity={handleDeleteCity}
                    onRevokeAllGestorSessions={handleRevokeAllGestorSessions}
                    onRegisterPasskey={handleRegisterPasskey}
                    onDeletePasskey={handleDeletePasskey}
                    onToggleBiometric2fa={handleToggleBiometric2fa}
                  />
                )}

                {tab === 'notificacoes' && (
                  <NotificacoesModule
                    notifications={allNotifications}
                    onMarkRead={handleMarkNotificationRead}
                    onMarkAllRead={handleMarkAllNotificationsRead}
                    onOpenParagem={(paragemId) => {
                      setTab('paragens');
                      openParagemDetail(paragemId);
                    }}
                  />
                )}

                {tab === 'ajuda' && <AjudaModule settings={platformSettings} />}

                {tab === 'historico' && (
                  <HistoricoLixoModule
                    trashedParagens={trashedParagens}
                    logs={logs}
                    logSearch={logSearch}
                    onLogSearchChange={setLogSearch}
                    onSearchLogs={handleLogSearchSubmit}
                    onRestoreParagem={handleRestoreFromTrash}
                    onPermanentDeleteParagem={handlePermanentDeleteFromTrash}
                    onDeleteLog={handleDeleteLog}
                    onClearAllLogs={handleClearAllLogs}
                  />
                )}
              </Suspense>
            )}
        </main>
      </div>

      {/* ====================================================================
          MODAL: DETALHES E EDIÇÃO DE PARAGEM
         ==================================================================== */}
      {selectedParagemDetail && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-gray-500">
                  {selectedParagemDetail.paragem.id}
                </p>
                <h2 className="text-xl font-bold text-[#064E23]">
                  {selectedParagemDetail.paragem.nome}
                </h2>
                <p className="text-sm text-gray-600">
                  {selectedParagemDetail.paragem.cidade_origem ?? 'Bissau'} →{' '}
                  {selectedParagemDetail.paragem.cidade_destino} · Responsável:{' '}
                  {selectedParagemDetail.paragem.responsavel_nome} (
                  {selectedParagemDetail.paragem.telefone})
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingParagem((v) => !v)}
                  className="p-2 rounded-xl bg-gray-100 text-gray-700 hover:bg-gray-200 cursor-pointer"
                  title="Editar informações administrativas"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedParagemDetail(null)}
                  className="p-2 text-gray-500 hover:text-gray-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {selectedParagemDetail.paragem.foto_url && (
              <img
                src={selectedParagemDetail.paragem.foto_url}
                alt={selectedParagemDetail.paragem.nome}
                className="w-full h-48 object-cover rounded-2xl border border-gray-200"
              />
            )}

            {editingParagem && (
              <form
                onSubmit={handleSaveEditedParagem}
                className="p-4 rounded-2xl bg-[#F8FAF9] border border-emerald-200 space-y-3"
              >
                <p className="text-xs font-bold text-[#064E23]">
                  Editar Informações Administrativas
                </p>
                <div className="grid sm:grid-cols-2 gap-2.5 text-sm">
                  <input
                    type="text"
                    value={editNome}
                    onChange={(e) => setEditNome(e.target.value)}
                    placeholder="Nome da Paragem"
                    className="px-3 py-2 bg-white border border-gray-200 rounded-xl"
                    required
                  />
                  <input
                    type="text"
                    value={editResp}
                    onChange={(e) => setEditResp(e.target.value)}
                    placeholder="Responsável"
                    className="px-3 py-2 bg-white border border-gray-200 rounded-xl"
                    required
                  />
                  <select
                    value={editOrigem}
                    onChange={(e) => setEditOrigem(e.target.value)}
                    className="px-3 py-2 bg-white border border-gray-200 rounded-xl"
                  >
                    {cities.map((c) => (
                      <option key={c.name} value={c.name}>
                        Localização: {c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={editDestino}
                    onChange={(e) => setEditDestino(e.target.value)}
                    className="px-3 py-2 bg-white border border-gray-200 rounded-xl"
                  >
                    {cities
                      .filter((c) => c.name !== editOrigem)
                      .map((c) => (
                        <option key={c.name} value={c.name}>
                          Destino: {c.name}
                        </option>
                      ))}
                  </select>
                  <input
                    type="tel"
                    value={editTel}
                    onChange={(e) => setEditTel(e.target.value)}
                    placeholder="Telefone"
                    className="sm:col-span-2 px-3 py-2 font-mono bg-white border border-gray-200 rounded-xl"
                    required
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingParagem(false)}
                    className="px-3 py-1.5 text-xs font-semibold text-gray-600 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-xl bg-[#0B7A37] text-white text-xs font-bold cursor-pointer"
                  >
                    Guardar Alterações
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <StatusTag value={selectedParagemDetail.paragem.status} />
              {selectedParagemDetail.paragem.status_motivo && (
                <span className="text-xs text-gray-600">
                  Motivo: {selectedParagemDetail.paragem.status_motivo}
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {selectedParagemDetail.paragem.status !== 'APPROVED' && (
                <button
                  type="button"
                  onClick={() =>
                    setStatusModal({
                      paragem: selectedParagemDetail.paragem,
                      targetStatus: 'APPROVED',
                      motivo: 'Aprovada após verificação Master',
                    })
                  }
                  className="px-4 py-2 bg-[#10A347] text-white text-xs font-bold rounded-full cursor-pointer"
                >
                  {selectedParagemDetail.paragem.status === 'BLOCKED' ||
                  selectedParagemDetail.paragem.status === 'SUSPENDED'
                    ? 'Desbloquear / Aprovar Paragem'
                    : 'Aprovar Paragem'}
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  openResetPasswordModal({
                    kind: 'paragem',
                    id: selectedParagemDetail.paragem.id,
                    paragemNome: selectedParagemDetail.paragem.nome,
                    fullName: selectedParagemDetail.paragem.responsavel_nome,
                    phone: selectedParagemDetail.paragem.telefone,
                    pendingCount: selectedParagemDetail.paragem.pending_reset_count ?? 0,
                  })
                }
                className="px-4 py-2 bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold rounded-full inline-flex items-center gap-1.5 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Gerar / Enviar Nova Senha</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setStatusModal({
                    paragem: selectedParagemDetail.paragem,
                    targetStatus: 'REJECTED',
                    motivo: '',
                  })
                }
                className="px-4 py-2 bg-red-600 text-white text-xs font-bold rounded-full cursor-pointer"
              >
                Rejeitar (Mover para Lixo)
              </button>
              {selectedParagemDetail.paragem.status !== 'SUSPENDED' && (
                <button
                  type="button"
                  onClick={() =>
                    setStatusModal({
                      paragem: selectedParagemDetail.paragem,
                      targetStatus: 'SUSPENDED',
                      motivo: '',
                    })
                  }
                  className="px-4 py-2 bg-amber-600 text-white text-xs font-bold rounded-full cursor-pointer"
                >
                  Suspender
                </button>
              )}
              {selectedParagemDetail.paragem.status !== 'BLOCKED' && (
                <button
                  type="button"
                  onClick={() =>
                    setStatusModal({
                      paragem: selectedParagemDetail.paragem,
                      targetStatus: 'BLOCKED',
                      motivo: '',
                    })
                  }
                  className="px-4 py-2 bg-red-900 text-white text-xs font-bold rounded-full cursor-pointer"
                >
                  Bloquear
                </button>
              )}
              <button
                type="button"
                onClick={() => setDeleteParagemModal(selectedParagemDetail.paragem)}
                className="px-4 py-2 bg-red-50 border border-red-300 text-red-700 text-xs font-bold rounded-full inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Apagar Registo</span>
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div className="bg-[#F8FAF9] border border-gray-200 rounded-2xl p-4 space-y-2">
                <h3 className="font-bold text-gray-800">
                  Validações ({selectedParagemDetail.validations.length})
                </h3>
                {selectedParagemDetail.validations.length === 0 ? (
                  <p className="text-gray-500">Sem validações telefónicas.</p>
                ) : (
                  selectedParagemDetail.validations.map((v) => (
                    <div key={v.id} className="border-b border-gray-200 pb-1.5 last:border-0">
                      <span className="font-semibold">{v.resultado}</span> · {v.confirmado_por}
                      <span className="block text-gray-500 font-mono">{v.data_chamada}</span>
                    </div>
                  ))
                )}
              </div>

              <div className="bg-[#F8FAF9] border border-gray-200 rounded-2xl p-4 space-y-2">
                <h3 className="font-bold text-gray-800">
                  Frota &amp; Viagens ({selectedParagemDetail.vehicles.length} veíc. ·{' '}
                  {selectedParagemDetail.voyages.length} viag.)
                </h3>
                {selectedParagemDetail.vehicles.map((veh) => (
                  <p key={veh.id} className="text-gray-700">
                    <span className="font-mono font-semibold">{veh.matricula}</span> — {veh.marca}{' '}
                    {veh.modelo} ({veh.estado})
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          MODAL: CONFIRMAÇÃO DE ALTERAÇÃO DE ESTADO (Aprovar / Rejeitar -> Lixo / Suspender / Bloquear)
         ==================================================================== */}
      {statusModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={submitStatusDecision}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#064E23]">
                Confirmar Decisão: {statusModal.targetStatus}
              </h3>
              <button
                type="button"
                onClick={() => setStatusModal(null)}
                className="p-1.5 rounded-full hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-gray-700">
              Paragem: <strong>{statusModal.paragem.nome}</strong>
            </p>

            {statusModal.targetStatus === 'REJECTED' && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-800">
                Ao rejeitar, esta paragem sairá imediatamente da lista ativa de{' '}
                <strong>Paragens</strong> e será movida para o <strong>Lixo / Histórico</strong>.
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Motivo {statusModal.targetStatus === 'REJECTED' ? '(obrigatório) *' : '(opcional)'}
              </label>
              <textarea
                rows={3}
                value={statusModal.motivo}
                onChange={(e) =>
                  setStatusModal((prev) => (prev ? { ...prev, motivo: e.target.value } : null))
                }
                placeholder="Descreva o motivo desta decisão administrativa..."
                className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
                required={statusModal.targetStatus === 'REJECTED'}
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setStatusModal(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className={`px-4 py-2 rounded-xl text-white text-xs font-bold cursor-pointer ${
                  statusModal.targetStatus === 'REJECTED' || statusModal.targetStatus === 'BLOCKED'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-[#0B7A37] hover:bg-[#045E28]'
                }`}
              >
                Confirmar {statusModal.targetStatus}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ====================================================================
          MODAL: ADICIONAR PARAGEM PELO ADMINISTRADOR MASTER
         ==================================================================== */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateParagemByAdmin}
            className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-xl max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#064E23]">
                Adicionar Paragem (Administração Master)
              </h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <input
                type="text"
                value={newNome}
                onChange={(e) => setNewNome(e.target.value)}
                placeholder="Nome da Paragem *"
                className="w-full px-3.5 py-2.5 bg-[#F8FAF9] border border-gray-200 rounded-xl"
                required
              />
              <div className="grid sm:grid-cols-2 gap-3">
                <select
                  value={newOrigem}
                  onChange={(e) => setNewOrigem(e.target.value)}
                  className="px-3.5 py-2.5 bg-[#F8FAF9] border border-gray-200 rounded-xl"
                >
                  {cities.map((c) => (
                    <option key={c.name} value={c.name}>
                      Localização: {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={newDestino}
                  onChange={(e) => setNewDestino(e.target.value)}
                  className="px-3.5 py-2.5 bg-[#F8FAF9] border border-gray-200 rounded-xl"
                >
                  {cities
                    .filter((c) => c.name !== newOrigem)
                    .map((c) => (
                      <option key={c.name} value={c.name}>
                        Destino: {c.name}
                      </option>
                    ))}
                </select>
              </div>
              <input
                type="text"
                value={newResp}
                onChange={(e) => setNewResp(e.target.value)}
                placeholder="Nome do Responsável *"
                className="w-full px-3.5 py-2.5 bg-[#F8FAF9] border border-gray-200 rounded-xl"
                required
              />
              <input
                type="tel"
                value={newTel}
                onChange={(e) => setNewTel(e.target.value)}
                placeholder="Contacto telefónico (+245...) *"
                className="w-full px-3.5 py-2.5 font-mono bg-[#F8FAF9] border border-gray-200 rounded-xl"
                required
              />
              <input
                type="password"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="Palavra-passe inicial (mín. 6 caracteres) *"
                className="w-full px-3.5 py-2.5 bg-[#F8FAF9] border border-gray-200 rounded-xl"
                required
              />
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Estado Inicial
                </label>
                <select
                  value={newInitialStatus}
                  onChange={(e) => setNewInitialStatus(e.target.value as 'PENDING' | 'APPROVED')}
                  className="w-full px-3.5 py-2.5 bg-[#F8FAF9] border border-gray-200 rounded-xl"
                >
                  <option value="PENDING">PENDING (aguardar validação telefónica)</option>
                  <option value="APPROVED">APPROVED (aprovação direta Master)</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-full bg-[#0B7A37] text-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#045E28] cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Criar Registo de Paragem</span>
            </button>
          </form>
        </div>
      )}

      {/* ====================================================================
          MODAL: APAGAR REGISTO DE PARAGEM PERMANENTEMENTE
         ==================================================================== */}
      {deleteParagemModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-red-700">
                <Trash2 className="w-5 h-5" />
                <h3 className="text-base font-bold">Apagar Paragem Permanentemente</h3>
              </div>
              <button
                type="button"
                onClick={() => setDeleteParagemModal(null)}
                className="p-1.5 rounded-full hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 text-xs text-red-900 space-y-1">
              <p>
                Está prestes a apagar definitivamente a paragem{' '}
                <strong>{deleteParagemModal.nome}</strong> ({deleteParagemModal.id}).
              </p>
              <p>
                Esta ação remove também o gestor associado ({deleteParagemModal.responsavel_nome} —{' '}
                {deleteParagemModal.telefone}), veículos, viagens, validações e notificações desta
                paragem. Não pode ser desfeita.
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingParagem}
                onClick={() => setDeleteParagemModal(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deletingParagem}
                onClick={handleDirectDeleteParagem}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 disabled:opacity-60 cursor-pointer"
              >
                {deletingParagem ? 'A apagar...' : 'Apagar Definitivamente'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          MODAL: GERAR E ENVIAR NOVA SENHA TEMPORÁRIA
         ==================================================================== */}
      {resetPasswordTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-[#064E23]">
                <KeyRound className="w-5 h-5 text-amber-600" />
                <h3 className="text-base font-bold">Recuperação / Nova Senha</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setResetPasswordTarget(null);
                  setResetResult(null);
                }}
                className="p-1.5 rounded-full hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#F8FAF9] border border-gray-200 rounded-2xl p-3.5 text-xs space-y-1">
              <p className="font-bold text-gray-900">{resetPasswordTarget.paragemNome}</p>
              <p className="text-gray-700">
                Responsável: <strong>{resetPasswordTarget.fullName}</strong>
              </p>
              <p className="text-gray-700 font-mono">
                Telefone: {resetPasswordTarget.phone ?? 'Sem telefone'}
              </p>
              {resetPasswordTarget.pendingCount > 0 && (
                <p className="text-amber-800 font-semibold pt-1">
                  Este utilizador tem {resetPasswordTarget.pendingCount} pedido(s) pendente(s) de
                  recuperação de senha.
                </p>
              )}
            </div>

            {!resetResult ? (
              <form onSubmit={handleConfirmResetPassword} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Definir senha temporária (deixe em branco para gerar automaticamente)
                  </label>
                  <input
                    type="text"
                    value={customResetPass}
                    onChange={(e) => setCustomResetPass(e.target.value)}
                    placeholder="Ex.: GGO-482195 (opcional, mín. 6 carateres)"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#F8FAF9] border border-gray-200 rounded-xl"
                  />
                </div>
                <p className="text-[11px] text-gray-500">
                  Por segurança, as senhas anteriores são encriptadas. Ao gerar uma nova senha
                  temporária, as sessões antigas do gestor são encerradas e pode enviar-lhe a nova
                  senha por telefone ou mensagem.
                </p>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setResetPasswordTarget(null)}
                    className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={resettingPassword}
                    className="px-4 py-2 rounded-xl bg-[#0B7A37] text-white text-xs font-bold hover:bg-[#045E28] disabled:opacity-60 cursor-pointer"
                  >
                    {resettingPassword ? 'A gerar...' : 'Gerar Nova Senha'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-3">
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-2">
                  <p className="text-xs font-bold text-[#064E23]">
                    Nova senha temporária ativa! Envie os dados abaixo ao responsável:
                  </p>
                  <div className="bg-white border border-emerald-200 rounded-xl p-3 font-mono text-sm font-bold text-center text-gray-900 select-all">
                    {resetResult.temporaryPassword}
                  </div>
                  <p className="text-xs text-gray-700 leading-relaxed select-all">
                    Olá {resetResult.fullName} ({resetResult.paragemNome}), a sua nova
                    palavra-passe temporária no Guiné-Go é:{' '}
                    <strong>{resetResult.temporaryPassword}</strong> . Entre com o telefone{' '}
                    <strong>{resetResult.phone}</strong> e altere a senha no seu Perfil.
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleCopyResetMessage}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#0B7A37] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#045E28] cursor-pointer"
                  >
                    {copiedResetMsg ? (
                      <>
                        <CheckCheck className="w-4 h-4" />
                        <span>Mensagem Copiada!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Copiar Mensagem com Nova Senha</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResetPasswordTarget(null);
                      setResetResult(null);
                    }}
                    className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold cursor-pointer"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ====================================================================
          MODAL: CONFIRMAR SAIR (Módulo 14)
         ==================================================================== */}
      {logoutConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-3 text-red-700">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="text-base font-bold">Terminar Sessão Master</h3>
            </div>
            <p className="text-sm text-gray-600">
              Tem a certeza de que pretende sair do Painel de Administração Master e limpar a
              sessão atual?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(false)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer"
              >
                Sair Agora
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
