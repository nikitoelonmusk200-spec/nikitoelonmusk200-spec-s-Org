export type UserRole = 'ADMIN_MASTER' | 'GESTOR_PARAGEM';
export type AccountStatus = 'ACTIVE' | 'SUSPENDED' | 'BLOCKED';
export type ParagemStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED' | 'BLOCKED';
export type CidadeDestino = string;
export type ValidationResult = 'CONFIRMED' | 'NOT_CONFIRMED' | 'NO_ANSWER' | 'REJECTED';
export type VehicleType = 'Autocarro' | 'Mini-autocarro' | 'Hiace' | 'Carrinha' | 'Outro';
export type VehicleState = 'Ativo' | 'Inativo' | 'Em manutenção' | 'Bloqueado';
export type VoyageState = 'Programada' | 'Ativa' | 'Em andamento' | 'Concluída' | 'Cancelada';

export interface Profile {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  accountStatus: AccountStatus;
  createdAt: string;
}

export interface CityInfo {
  name: string;
  lat: number | null;
  lng: number | null;
  active: number;
}

export interface Paragem {
  id: string;
  gestorId: string;
  nome: string;
  cidadeOrigem: CidadeDestino;
  cidadeDestino: CidadeDestino;
  responsavelNome: string;
  telefone: string;
  fotoUrl: string | null;
  status: ParagemStatus;
  statusMotivo: string | null;
  trashedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Vehicle {
  id: string;
  paragem_id: string;
  matricula: string;
  marca: string;
  modelo: string;
  tipo: VehicleType;
  capacidade: number;
  foto_url: string | null;
  estado: VehicleState;
  created_at: string;
  updated_at: string;
  paragem_nome?: string;
  cidade_destino?: CidadeDestino;
}

export interface Voyage {
  id: string;
  paragem_id: string;
  vehicle_id: string;
  cidade_destino: CidadeDestino;
  data_partida: string;
  hora_partida: string;
  capacidade_total: number;
  lugares_disponiveis: number;
  observacoes: string | null;
  estado: VoyageState;
  created_at: string;
  updated_at: string;
  matricula?: string;
  marca?: string;
  modelo?: string;
  tipo?: VehicleType;
  paragem_nome?: string;
  cidade_origem?: string;
}

export interface NotificationItem {
  id: string;
  recipient_profile_id: string | null;
  paragem_id: string | null;
  titulo: string;
  mensagem: string;
  tipo: string;
  lida: number;
  created_at: string;
  paragem_nome?: string | null;
}

export interface AdminParagemRow {
  id: string;
  gestor_id: string;
  nome: string;
  cidade_origem?: CidadeDestino;
  cidade_destino: CidadeDestino;
  responsavel_nome: string;
  telefone: string;
  foto_url: string | null;
  status: ParagemStatus;
  status_motivo: string | null;
  trashed_at?: string | null;
  created_at: string;
  updated_at: string;
  gestor_account_status: AccountStatus;
  gestor_email: string | null;
  ultima_validacao: ValidationResult | null;
  pending_reset_count?: number;
  last_reset_request_at?: string | null;
}

export interface ValidationRecord {
  id: string;
  paragem_id: string;
  numero_contactado: string;
  resultado: ValidationResult;
  data_chamada: string;
  observacoes: string | null;
  confirmado_por: string;
  registado_por_admin_id: string;
  created_at: string;
  paragem_nome?: string;
  cidade_destino?: CidadeDestino;
  paragem_status?: ParagemStatus;
}

export interface ActivityLog {
  id: string;
  actor_profile_id: string | null;
  actor_name: string;
  actor_role: string;
  acao: string;
  entidade: string;
  entidade_id: string;
  resultado: string;
  detalhes: string | null;
  created_at: string;
}

export interface AdminUserRow {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  account_status: AccountStatus;
  created_at: string;
  paragem_id: string | null;
  paragem_nome: string | null;
  cidade_destino: CidadeDestino | null;
  paragem_status: ParagemStatus | null;
  pending_reset_count?: number;
  last_reset_request_at?: string | null;
}

export interface PlatformSettings {
  brand_name: string;
  contact_phone: string;
  contact_email: string;
  notify_new_paragem: string;
  notify_validation: string;
  notify_voyages: string;
}

export interface SystemHealth {
  online: boolean;
  dbConnected: boolean;
  storageReady: boolean;
  lastSync: string;
}

export interface AdminPasskey {
  id: string;
  device_name: string;
  last_used_at: string | null;
  created_at: string;
}
