import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  ShieldAlert,
} from 'lucide-react';

interface StatusTagProps {
  value: string;
}

const STATUS_META: Record<
  string,
  { label: string; style: string; icon: 'check' | 'clock' | 'warn' | 'x' | 'shield' }
> = {
  APPROVED: {
    label: 'Aprovada',
    style: 'bg-emerald-50 text-[#0F5132] border-emerald-200',
    icon: 'check',
  },
  PENDING: {
    label: 'Pendente',
    style: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: 'clock',
  },
  REJECTED: {
    label: 'Rejeitada',
    style: 'bg-red-50 text-red-800 border-red-200',
    icon: 'x',
  },
  SUSPENDED: {
    label: 'Suspensa',
    style: 'bg-amber-50 text-amber-900 border-amber-300',
    icon: 'warn',
  },
  BLOCKED: {
    label: 'Bloqueada',
    style: 'bg-red-50 text-red-900 border-red-300',
    icon: 'shield',
  },
  ACTIVE: {
    label: 'Ativa',
    style: 'bg-emerald-50 text-[#0F5132] border-emerald-200',
    icon: 'check',
  },
  Ativo: {
    label: 'Ativo',
    style: 'bg-emerald-50 text-[#0F5132] border-emerald-200',
    icon: 'check',
  },
  Inativo: {
    label: 'Inativo',
    style: 'bg-gray-100 text-gray-700 border-gray-300',
    icon: 'x',
  },
  'Em manutenção': {
    label: 'Em manutenção',
    style: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: 'warn',
  },
  Bloqueado: {
    label: 'Bloqueado (Admin)',
    style: 'bg-red-50 text-red-900 border-red-300',
    icon: 'shield',
  },
  Programada: {
    label: 'Programada',
    style: 'bg-gray-100 text-gray-800 border-gray-300',
    icon: 'clock',
  },
  Ativa: {
    label: 'Ativa',
    style: 'bg-emerald-50 text-[#0F5132] border-emerald-200',
    icon: 'check',
  },
  'Em andamento': {
    label: 'Em andamento',
    style: 'bg-emerald-50 text-[#198754] border-emerald-300',
    icon: 'clock',
  },
  Concluída: {
    label: 'Concluída',
    style: 'bg-gray-100 text-gray-700 border-gray-200',
    icon: 'check',
  },
  Cancelada: {
    label: 'Cancelada',
    style: 'bg-red-50 text-red-800 border-red-200',
    icon: 'x',
  },
  CONFIRMED: {
    label: 'Confirmada',
    style: 'bg-emerald-50 text-[#0F5132] border-emerald-200',
    icon: 'check',
  },
  NOT_CONFIRMED: {
    label: 'Não confirmada',
    style: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: 'warn',
  },
  NO_ANSWER: {
    label: 'Sem resposta',
    style: 'bg-gray-100 text-gray-700 border-gray-300',
    icon: 'clock',
  },
};

export function StatusTag({ value }: StatusTagProps) {
  const meta = STATUS_META[value] ?? {
    label: value,
    style: 'bg-gray-100 text-gray-700 border-gray-200',
    icon: 'clock' as const,
  };

  const IconComponent =
    meta.icon === 'check'
      ? CheckCircle2
      : meta.icon === 'warn'
        ? AlertTriangle
        : meta.icon === 'x'
          ? XCircle
          : meta.icon === 'shield'
            ? ShieldAlert
            : Clock;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium rounded-md border whitespace-nowrap ${meta.style}`}
    >
      <IconComponent className="w-3.5 h-3.5 shrink-0" />
      <span>{meta.label}</span>
    </span>
  );
}
