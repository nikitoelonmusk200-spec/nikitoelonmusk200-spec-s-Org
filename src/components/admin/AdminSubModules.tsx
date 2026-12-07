import { useEffect, useState, type FormEvent } from 'react';
import {
  Search,
  Bus,
  MapPin,
  Download,
  Printer,
  Trash2,
  RotateCcw,
  CheckCheck,
  Bell,
  HelpCircle,
  ShieldCheck,
  Plus,
  X,
  Eye,
  AlertTriangle,
  ShieldBan,
  CheckCircle2,
  Wrench,
  Edit3,
  LogOut,
  Lock,
  Fingerprint,
  Smartphone,
} from 'lucide-react';
import type {
  ActivityLog,
  AdminParagemRow,
  AdminPasskey,
  AdminUserRow,
  CityInfo,
  NotificationItem,
  PlatformSettings,
  Profile,
  Vehicle,
  VehicleState,
  VehicleType,
  Voyage,
  VoyageState,
} from '../../types.ts';
import { StatusTag } from '../StatusTag.tsx';
import { checkBiometricAvailability, isRunningInsideIframe } from '../../lib/webauthn.ts';

/* ============================================================================
 * MÓDULO VIAGENS
 * ==========================================================================*/
export function ViagensModule({
  voyages,
  paragens,
  cities,
  initialEstadoFilter = '',
  onChangeVoyageStatus,
}: {
  voyages: Voyage[];
  paragens: AdminParagemRow[];
  cities: CityInfo[];
  initialEstadoFilter?: string;
  onChangeVoyageStatus: (voyageId: string, estado: VoyageState, motivo?: string) => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [paragemFilter, setParagemFilter] = useState('');
  const [destFilter, setDestFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [estadoFilter, setEstadoFilter] = useState(initialEstadoFilter);
  const [selectedVoyage, setSelectedVoyage] = useState<Voyage | null>(null);
  const [voyageActionModal, setVoyageActionModal] = useState<{
    voyage: Voyage;
    estado: VoyageState;
    motivo: string;
  } | null>(null);
  const [savingVoyage, setSavingVoyage] = useState(false);

  const filtered = voyages.filter((v) => {
    const q = search.trim().toLowerCase();
    if (
      q &&
      !v.id.toLowerCase().includes(q) &&
      !(v.matricula ?? '').toLowerCase().includes(q) &&
      !(v.paragem_nome ?? '').toLowerCase().includes(q)
    ) {
      return false;
    }
    if (paragemFilter && v.paragem_id !== paragemFilter) return false;
    if (destFilter && v.cidade_destino !== destFilter) return false;
    if (dateFilter && v.data_partida !== dateFilter) return false;
    if (estadoFilter) {
      if (estadoFilter === 'ACTIVE_GROUP') {
        if (!['Ativa', 'Em andamento'].includes(v.estado)) return false;
      } else if (v.estado !== estadoFilter) {
        return false;
      }
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="bg-white border border-gray-200 rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar código da viagem, matrícula ou paragem..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
          />
        </div>

        <select
          value={paragemFilter}
          onChange={(e) => setParagemFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
        >
          <option value="">Todas as paragens</option>
          {paragens.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>

        <select
          value={destFilter}
          onChange={(e) => setDestFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
        >
          <option value="">Todos os destinos</option>
          {cities.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
        />

        <select
          value={estadoFilter}
          onChange={(e) => setEstadoFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
        >
          <option value="">Todos os estados</option>
          <option value="ACTIVE_GROUP">Em andamento / Ativas</option>
          <option value="Programada">Programada</option>
          <option value="Ativa">Ativa</option>
          <option value="Em andamento">Em andamento</option>
          <option value="Concluída">Concluída</option>
          <option value="Cancelada">Cancelada</option>
        </select>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-gray-500">
            Nenhuma viagem encontrada para os filtros selecionados.
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 border-b border-gray-100 text-xs text-gray-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Código</th>
                <th className="px-4 py-3 font-semibold">Paragem</th>
                <th className="px-4 py-3 font-semibold">Veículo</th>
                <th className="px-4 py-3 font-semibold">Destino</th>
                <th className="px-4 py-3 font-semibold">Data</th>
                <th className="px-4 py-3 font-semibold">Hora</th>
                <th className="px-4 py-3 font-semibold">Capacidade</th>
                <th className="px-4 py-3 font-semibold">Livres</th>
                <th className="px-4 py-3 font-semibold">Estado</th>
                <th className="px-4 py-3 font-semibold text-right">Detalhes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((v) => (
                <tr key={v.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono text-xs text-gray-600">{v.id}</td>
                  <td className="px-4 py-3 font-medium text-gray-900">
                    {v.paragem_nome ?? v.paragem_id}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-700">
                    <span className="font-mono font-semibold">{v.matricula ?? '—'}</span>
                    {v.marca ? ` · ${v.marca} ${v.modelo}` : ''}
                  </td>
                  <td className="px-4 py-3 text-gray-800">{v.cidade_destino}</td>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums">{v.data_partida}</td>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums">{v.hora_partida}</td>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums">{v.capacidade_total}</td>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums font-semibold">
                    {v.lugares_disponiveis}
                  </td>
                  <td className="px-4 py-3">
                    <StatusTag value={v.estado} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setSelectedVoyage(v)}
                        className="p-1.5 text-[#0B7A37] hover:bg-emerald-50 rounded-lg cursor-pointer"
                        title="Consultar / Gerir"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      {v.estado !== 'Cancelada' && v.estado !== 'Concluída' && (
                        <button
                          type="button"
                          onClick={() =>
                            setVoyageActionModal({
                              voyage: v,
                              estado: 'Cancelada',
                              motivo: '',
                            })
                          }
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                          title="Cancelar Viagem pelo Admin Master"
                        >
                          <ShieldBan className="w-4 h-4" />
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

      {selectedVoyage && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#064E23]">Detalhes & Controlo da Viagem</h3>
              <button
                type="button"
                onClick={() => setSelectedVoyage(null)}
                className="p-1.5 rounded-full hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 text-sm text-gray-700 bg-[#F8FAF9] border border-gray-200 rounded-2xl p-4">
              <p>
                <strong>Código:</strong> <span className="font-mono">{selectedVoyage.id}</span>
              </p>
              <p>
                <strong>Paragem:</strong> {selectedVoyage.paragem_nome}
              </p>
              <p>
                <strong>Veículo:</strong> {selectedVoyage.matricula} ({selectedVoyage.marca}{' '}
                {selectedVoyage.modelo})
              </p>
              <p>
                <strong>Destino:</strong> {selectedVoyage.cidade_destino}
              </p>
              <p>
                <strong>Partida:</strong> {selectedVoyage.data_partida} às{' '}
                {selectedVoyage.hora_partida}
              </p>
              <p>
                <strong>Lotação:</strong> {selectedVoyage.lugares_disponiveis} livres /{' '}
                {selectedVoyage.capacidade_total} lugares
              </p>
              <p>
                <strong>Estado:</strong> <StatusTag value={selectedVoyage.estado} />
              </p>
              {selectedVoyage.observacoes && (
                <p>
                  <strong>Observações:</strong> {selectedVoyage.observacoes}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {selectedVoyage.estado === 'Programada' && (
                <button
                  type="button"
                  onClick={() =>
                    setVoyageActionModal({
                      voyage: selectedVoyage,
                      estado: 'Em andamento',
                      motivo: '',
                    })
                  }
                  className="px-3.5 py-2 rounded-full bg-[#0B7A37] text-white text-xs font-bold cursor-pointer"
                >
                  Marcar Em Andamento
                </button>
              )}
              {['Programada', 'Ativa', 'Em andamento'].includes(selectedVoyage.estado) && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setVoyageActionModal({
                        voyage: selectedVoyage,
                        estado: 'Concluída',
                        motivo: '',
                      })
                    }
                    className="px-3.5 py-2 rounded-full bg-gray-800 text-white text-xs font-bold cursor-pointer"
                  >
                    Concluir Viagem
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setVoyageActionModal({
                        voyage: selectedVoyage,
                        estado: 'Cancelada',
                        motivo: '',
                      })
                    }
                    className="px-3.5 py-2 rounded-full bg-red-600 text-white text-xs font-bold cursor-pointer"
                  >
                    Cancelar Viagem
                  </button>
                </>
              )}
              {selectedVoyage.estado === 'Cancelada' && (
                <button
                  type="button"
                  onClick={() =>
                    setVoyageActionModal({
                      voyage: selectedVoyage,
                      estado: 'Programada',
                      motivo: 'Reativada pelo Administrador Master',
                    })
                  }
                  className="px-3.5 py-2 rounded-full bg-emerald-50 border border-emerald-300 text-[#064E23] text-xs font-bold cursor-pointer"
                >
                  Reativar como Programada
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {voyageActionModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingVoyage(true);
              try {
                await onChangeVoyageStatus(
                  voyageActionModal.voyage.id,
                  voyageActionModal.estado,
                  voyageActionModal.motivo.trim() || undefined,
                );
                setVoyageActionModal(null);
                setSelectedVoyage(null);
              } finally {
                setSavingVoyage(false);
              }
            }}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#064E23]">
                Alterar Viagem para: {voyageActionModal.estado}
              </h3>
              <button
                type="button"
                onClick={() => setVoyageActionModal(null)}
                className="p-1.5 rounded-full hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-gray-700">
              Viatura <strong>{voyageActionModal.voyage.matricula}</strong> ·{' '}
              {voyageActionModal.voyage.cidade_destino} ({voyageActionModal.voyage.data_partida}{' '}
              {voyageActionModal.voyage.hora_partida})
            </p>
            <textarea
              rows={2}
              value={voyageActionModal.motivo}
              onChange={(e) =>
                setVoyageActionModal((prev) => (prev ? { ...prev, motivo: e.target.value } : null))
              }
              placeholder="Motivo ou nota para o gestor da paragem (opcional)..."
              className="w-full px-3 py-2 text-xs bg-[#F8FAF9] border border-gray-200 rounded-xl"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setVoyageActionModal(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingVoyage}
                className={`px-4 py-2 rounded-xl text-white text-xs font-bold cursor-pointer ${
                  voyageActionModal.estado === 'Cancelada'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-[#0B7A37] hover:bg-[#045E28]'
                }`}
              >
                {savingVoyage ? 'A atualizar...' : 'Confirmar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * MÓDULO VEÍCULOS (Ligação Direta & Controlo da Frota pelo Master Admin)
 * ==========================================================================*/
export function VeiculosModule({
  vehicles,
  paragens,
  voyages,
  onChangeVehicleStatus,
  onEditVehicle,
  onDeleteVehicle,
}: {
  vehicles: Vehicle[];
  paragens: AdminParagemRow[];
  voyages: Voyage[];
  onChangeVehicleStatus: (
    vehicleId: string,
    estado: VehicleState,
    motivo?: string,
  ) => Promise<void>;
  onEditVehicle: (
    vehicleId: string,
    payload: {
      matricula: string;
      marca: string;
      modelo: string;
      tipo: VehicleType;
      capacidade: number;
    },
  ) => Promise<void>;
  onDeleteVehicle: (vehicleId: string) => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [paragemFilter, setParagemFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [vehicleStatusModal, setVehicleStatusModal] = useState<{
    vehicle: Vehicle;
    estado: VehicleState;
    motivo: string;
  } | null>(null);
  const [editingVehicle, setEditingVehicle] = useState<{
    id: string;
    matricula: string;
    marca: string;
    modelo: string;
    tipo: VehicleType;
    capacidade: string;
  } | null>(null);
  const [deleteVehicleTarget, setDeleteVehicleTarget] = useState<Vehicle | null>(null);
  const [busy, setBusy] = useState(false);

  const filtered = vehicles.filter((v) => {
    const q = search.trim().toLowerCase();
    if (
      q &&
      !v.matricula.toLowerCase().includes(q) &&
      !v.marca.toLowerCase().includes(q) &&
      !v.modelo.toLowerCase().includes(q) &&
      !v.id.toLowerCase().includes(q)
    ) {
      return false;
    }
    if (paragemFilter && v.paragem_id !== paragemFilter) return false;
    if (typeFilter && v.tipo !== typeFilter) return false;
    if (stateFilter && v.estado !== stateFilter) return false;
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="bg-white border border-gray-200 rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar matrícula, marca ou modelo..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
          />
        </div>

        <select
          value={paragemFilter}
          onChange={(e) => setParagemFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
        >
          <option value="">Todas as paragens</option>
          {paragens.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
        >
          <option value="">Todos os tipos</option>
          <option value="Autocarro">Autocarro (BUS)</option>
          <option value="Mini-autocarro">Mini-autocarro</option>
          <option value="Hiace">Hiace</option>
          <option value="Carrinha">Carrinha</option>
          <option value="Outro">Outro</option>
        </select>

        <select
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
        >
          <option value="">Todos os estados</option>
          <option value="Ativo">Ativo</option>
          <option value="Em manutenção">Em manutenção</option>
          <option value="Inativo">Inativo</option>
          <option value="Bloqueado">Bloqueado (Admin)</option>
        </select>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-gray-500">
            Nenhum veículo encontrado para os filtros aplicados.
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 border-b border-gray-100 text-xs text-gray-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Código</th>
                <th className="px-4 py-3 font-semibold">Matrícula</th>
                <th className="px-4 py-3 font-semibold">Veículo</th>
                <th className="px-4 py-3 font-semibold">Tipo</th>
                <th className="px-4 py-3 font-semibold">Capacidade</th>
                <th className="px-4 py-3 font-semibold">Paragem</th>
                <th className="px-4 py-3 font-semibold">Estado</th>
                <th className="px-4 py-3 font-semibold text-right">Controlo Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((v) => (
                <tr key={v.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono text-xs text-gray-600">{v.id}</td>
                  <td className="px-4 py-3 font-mono font-bold text-gray-900">{v.matricula}</td>
                  <td className="px-4 py-3 text-gray-800">
                    {v.marca} {v.modelo}
                  </td>
                  <td className="px-4 py-3 text-gray-700">{v.tipo}</td>
                  <td className="px-4 py-3 font-mono tabular-nums">{v.capacidade} lug.</td>
                  <td className="px-4 py-3 text-gray-700">{v.paragem_nome ?? v.paragem_id}</td>
                  <td className="px-4 py-3">
                    <StatusTag value={v.estado} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setSelectedVehicle(v)}
                        className="p-1.5 text-[#0B7A37] hover:bg-emerald-50 rounded-lg cursor-pointer"
                        title="Detalhes e viagens"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingVehicle({
                            id: v.id,
                            matricula: v.matricula,
                            marca: v.marca,
                            modelo: v.modelo,
                            tipo: v.tipo,
                            capacidade: String(v.capacidade),
                          })
                        }
                        className="p-1.5 text-gray-600 hover:bg-gray-100 rounded-lg cursor-pointer"
                        title="Editar viatura"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {v.estado !== 'Ativo' && (
                        <button
                          type="button"
                          onClick={() =>
                            setVehicleStatusModal({
                              vehicle: v,
                              estado: 'Ativo',
                              motivo: 'Liberado pelo Administrador Master',
                            })
                          }
                          className="p-1.5 text-[#10A347] hover:bg-emerald-50 rounded-lg cursor-pointer"
                          title="Ativar / Desbloquear veículo"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                      )}
                      {v.estado !== 'Em manutenção' && v.estado !== 'Bloqueado' && (
                        <button
                          type="button"
                          onClick={() =>
                            setVehicleStatusModal({
                              vehicle: v,
                              estado: 'Em manutenção',
                              motivo: '',
                            })
                          }
                          className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg cursor-pointer"
                          title="Colocar em manutenção"
                        >
                          <Wrench className="w-4 h-4" />
                        </button>
                      )}
                      {v.estado !== 'Bloqueado' && (
                        <button
                          type="button"
                          onClick={() =>
                            setVehicleStatusModal({
                              vehicle: v,
                              estado: 'Bloqueado',
                              motivo: '',
                            })
                          }
                          className="p-1.5 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                          title="Bloquear veículo imediatamente (impede viagens e reativação)"
                        >
                          <ShieldBan className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteVehicleTarget(v)}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                        title="Apagar veículo"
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

      {selectedVehicle && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#064E23]">
                {selectedVehicle.marca} {selectedVehicle.modelo} ({selectedVehicle.matricula})
              </h3>
              <button
                type="button"
                onClick={() => setSelectedVehicle(null)}
                className="p-1.5 rounded-full hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {selectedVehicle.foto_url && (
              <img
                src={selectedVehicle.foto_url}
                alt={selectedVehicle.matricula}
                className="w-full h-44 object-cover rounded-2xl border border-gray-200"
              />
            )}
            <div className="grid grid-cols-2 gap-3 text-sm bg-[#F8FAF9] border border-gray-200 rounded-2xl p-4">
              <div>
                <p className="text-xs text-gray-500">Tipo</p>
                <p className="font-semibold">{selectedVehicle.tipo}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Capacidade</p>
                <p className="font-semibold font-mono">{selectedVehicle.capacidade} lugares</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Paragem</p>
                <p className="font-semibold">{selectedVehicle.paragem_nome}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Estado</p>
                <StatusTag value={selectedVehicle.estado} />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {selectedVehicle.estado !== 'Ativo' && (
                <button
                  type="button"
                  onClick={() =>
                    setVehicleStatusModal({
                      vehicle: selectedVehicle,
                      estado: 'Ativo',
                      motivo: 'Desbloqueado / ativado pelo Admin Master',
                    })
                  }
                  className="px-3.5 py-2 rounded-full bg-[#10A347] text-white text-xs font-bold cursor-pointer"
                >
                  Ativar / Desbloquear
                </button>
              )}
              {selectedVehicle.estado !== 'Em manutenção' && (
                <button
                  type="button"
                  onClick={() =>
                    setVehicleStatusModal({
                      vehicle: selectedVehicle,
                      estado: 'Em manutenção',
                      motivo: '',
                    })
                  }
                  className="px-3.5 py-2 rounded-full bg-amber-600 text-white text-xs font-bold cursor-pointer"
                >
                  Em Manutenção
                </button>
              )}
              {selectedVehicle.estado !== 'Bloqueado' && (
                <button
                  type="button"
                  onClick={() =>
                    setVehicleStatusModal({
                      vehicle: selectedVehicle,
                      estado: 'Bloqueado',
                      motivo: '',
                    })
                  }
                  className="px-3.5 py-2 rounded-full bg-red-800 text-white text-xs font-bold cursor-pointer"
                >
                  Bloquear Viatura
                </button>
              )}
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold text-gray-700">Viagens Associadas</h4>
              {voyages.filter((y) => y.vehicle_id === selectedVehicle.id).length === 0 ? (
                <p className="text-xs text-gray-500">Sem viagens associadas a este veículo.</p>
              ) : (
                <div className="space-y-1.5">
                  {voyages
                    .filter((y) => y.vehicle_id === selectedVehicle.id)
                    .map((y) => (
                      <div
                        key={y.id}
                        className="flex items-center justify-between text-xs bg-gray-50 border border-gray-100 rounded-xl px-3 py-2"
                      >
                        <span>
                          {y.cidade_destino} · {y.data_partida} {y.hora_partida}
                        </span>
                        <StatusTag value={y.estado} />
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {vehicleStatusModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                await onChangeVehicleStatus(
                  vehicleStatusModal.vehicle.id,
                  vehicleStatusModal.estado,
                  vehicleStatusModal.motivo.trim() || undefined,
                );
                setVehicleStatusModal(null);
                setSelectedVehicle(null);
              } finally {
                setBusy(false);
              }
            }}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#064E23]">
                Alterar Estado do Veículo: {vehicleStatusModal.estado}
              </h3>
              <button
                type="button"
                onClick={() => setVehicleStatusModal(null)}
                className="p-1.5 rounded-full hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-gray-700">
              Viatura <strong>{vehicleStatusModal.vehicle.matricula}</strong> (
              {vehicleStatusModal.vehicle.marca} {vehicleStatusModal.vehicle.modelo}) — Paragem:{' '}
              {vehicleStatusModal.vehicle.paragem_nome}
            </p>
            {(vehicleStatusModal.estado === 'Bloqueado' ||
              vehicleStatusModal.estado === 'Inativo') && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-800">
                Todas as viagens programadas desta viatura serão canceladas automaticamente e o
                gestor será impedido de a utilizar até nova liberação do Administrador Master.
              </div>
            )}
            <textarea
              rows={2}
              value={vehicleStatusModal.motivo}
              onChange={(e) =>
                setVehicleStatusModal((prev) =>
                  prev ? { ...prev, motivo: e.target.value } : null,
                )
              }
              placeholder="Motivo da decisão (será enviado ao gestor)..."
              className="w-full px-3 py-2 text-xs bg-[#F8FAF9] border border-gray-200 rounded-xl"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setVehicleStatusModal(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className={`px-4 py-2 rounded-xl text-white text-xs font-bold cursor-pointer ${
                  vehicleStatusModal.estado === 'Bloqueado'
                    ? 'bg-red-700 hover:bg-red-800'
                    : 'bg-[#0B7A37] hover:bg-[#045E28]'
                }`}
              >
                {busy ? 'A aplicar...' : `Confirmar ${vehicleStatusModal.estado}`}
              </button>
            </div>
          </form>
        </div>
      )}

      {editingVehicle && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                await onEditVehicle(editingVehicle.id, {
                  matricula: editingVehicle.matricula.trim().toUpperCase(),
                  marca: editingVehicle.marca.trim(),
                  modelo: editingVehicle.modelo.trim(),
                  tipo: editingVehicle.tipo,
                  capacidade: Number(editingVehicle.capacidade),
                });
                setEditingVehicle(null);
              } finally {
                setBusy(false);
              }
            }}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#064E23]">
                Editar Dados da Viatura (Admin Master)
              </h3>
              <button
                type="button"
                onClick={() => setEditingVehicle(null)}
                className="p-1.5 rounded-full hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <input
                type="text"
                value={editingVehicle.matricula}
                onChange={(e) =>
                  setEditingVehicle((p) => (p ? { ...p, matricula: e.target.value } : null))
                }
                placeholder="Matrícula *"
                className="w-full px-3 py-2 font-mono uppercase bg-[#F8FAF9] border border-gray-200 rounded-xl"
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={editingVehicle.marca}
                  onChange={(e) =>
                    setEditingVehicle((p) => (p ? { ...p, marca: e.target.value } : null))
                  }
                  placeholder="Marca *"
                  className="px-3 py-2 bg-[#F8FAF9] border border-gray-200 rounded-xl"
                  required
                />
                <input
                  type="text"
                  value={editingVehicle.modelo}
                  onChange={(e) =>
                    setEditingVehicle((p) => (p ? { ...p, modelo: e.target.value } : null))
                  }
                  placeholder="Modelo *"
                  className="px-3 py-2 bg-[#F8FAF9] border border-gray-200 rounded-xl"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={editingVehicle.tipo}
                  onChange={(e) =>
                    setEditingVehicle((p) =>
                      p ? { ...p, tipo: e.target.value as VehicleType } : null,
                    )
                  }
                  className="px-3 py-2 bg-[#F8FAF9] border border-gray-200 rounded-xl"
                >
                  <option value="Autocarro">Autocarro</option>
                  <option value="Mini-autocarro">Mini-autocarro</option>
                  <option value="Hiace">Hiace</option>
                  <option value="Carrinha">Carrinha</option>
                  <option value="Outro">Outro</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={editingVehicle.capacidade}
                  onChange={(e) =>
                    setEditingVehicle((p) => (p ? { ...p, capacidade: e.target.value } : null))
                  }
                  placeholder="Lugares"
                  className="px-3 py-2 font-mono bg-[#F8FAF9] border border-gray-200 rounded-xl"
                  required
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingVehicle(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-[#0B7A37] text-white text-xs font-bold hover:bg-[#045E28] cursor-pointer"
              >
                {busy ? 'A guardar...' : 'Guardar Viatura'}
              </button>
            </div>
          </form>
        </div>
      )}

      {deleteVehicleTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-2.5 text-red-700">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="text-base font-bold">Apagar Viatura</h3>
            </div>
            <p className="text-xs text-gray-700 leading-relaxed">
              Tem a certeza de que pretende apagar a viatura{' '}
              <strong>{deleteVehicleTarget.matricula}</strong> ({deleteVehicleTarget.marca}{' '}
              {deleteVehicleTarget.modelo}) da paragem {deleteVehicleTarget.paragem_nome}? Só é
              possível apagar se não tiver viagens programadas ou em andamento.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteVehicleTarget(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onDeleteVehicle(deleteVehicleTarget.id);
                    setDeleteVehicleTarget(null);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer"
              >
                {busy ? 'A apagar...' : 'Apagar Viatura'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * MÓDULO RELATÓRIOS (Paragens, Viagens, Veículos, Utilizadores + Exportação)
 * ==========================================================================*/
export function RelatoriosModule({
  paragens,
  trashedParagens,
  voyages,
  vehicles,
  users,
  cities,
}: {
  paragens: AdminParagemRow[];
  trashedParagens: AdminParagemRow[];
  voyages: Voyage[];
  vehicles: Vehicle[];
  users: AdminUserRow[];
  cities: CityInfo[];
}) {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [paragemFilter, setParagemFilter] = useState('');

  const allCombinedParagens = [...paragens, ...trashedParagens];

  const filteredParagens = allCombinedParagens.filter((p) => {
    const day = p.created_at.slice(0, 10);
    if (dateFrom && day < dateFrom) return false;
    if (dateTo && day > dateTo) return false;
    if (cityFilter && (p.cidade_origem ?? 'Bissau') !== cityFilter && p.cidade_destino !== cityFilter)
      return false;
    if (paragemFilter && p.id !== paragemFilter) return false;
    return true;
  });

  const filteredVoyages = voyages.filter((v) => {
    if (dateFrom && v.data_partida < dateFrom) return false;
    if (dateTo && v.data_partida > dateTo) return false;
    if (cityFilter && v.cidade_destino !== cityFilter) return false;
    if (paragemFilter && v.paragem_id !== paragemFilter) return false;
    return true;
  });

  const filteredVehicles = vehicles.filter((v) => {
    if (paragemFilter && v.paragem_id !== paragemFilter) return false;
    if (cityFilter && v.cidade_destino !== cityFilter) return false;
    return true;
  });

  const filteredUsers = users.filter((u) => {
    if (paragemFilter && u.paragem_id !== paragemFilter) return false;
    if (cityFilter && u.cidade_destino !== cityFilter) return false;
    return true;
  });

  const exportCsv = () => {
    const rows = [
      ['Categoria', 'Indicador', 'Total'],
      ['Paragens', 'Total Filtrado', String(filteredParagens.length)],
      ['Paragens', 'Aprovadas', String(filteredParagens.filter((p) => p.status === 'APPROVED').length)],
      ['Paragens', 'Pendentes', String(filteredParagens.filter((p) => p.status === 'PENDING').length)],
      ['Paragens', 'Rejeitadas (Lixo)', String(filteredParagens.filter((p) => p.status === 'REJECTED').length)],
      ['Paragens', 'Suspensas', String(filteredParagens.filter((p) => p.status === 'SUSPENDED').length)],
      ['Viagens', 'Total Filtrado', String(filteredVoyages.length)],
      ['Viagens', 'Programadas', String(filteredVoyages.filter((v) => v.estado === 'Programada').length)],
      ['Viagens', 'Em Andamento / Ativas', String(filteredVoyages.filter((v) => ['Ativa', 'Em andamento'].includes(v.estado)).length)],
      ['Viagens', 'Concluídas', String(filteredVoyages.filter((v) => v.estado === 'Concluída').length)],
      ['Viagens', 'Canceladas', String(filteredVoyages.filter((v) => v.estado === 'Cancelada').length)],
      ['Veículos', 'Total Filtrado', String(filteredVehicles.length)],
      ['Veículos', 'Ativos', String(filteredVehicles.filter((v) => v.estado === 'Ativo').length)],
      ['Veículos', 'Em Manutenção', String(filteredVehicles.filter((v) => v.estado === 'Em manutenção').length)],
      ['Veículos', 'Inativos', String(filteredVehicles.filter((v) => v.estado === 'Inativo').length)],
      ['Utilizadores', 'Gestores Registados', String(filteredUsers.length)],
      ['Utilizadores', 'Ativos', String(filteredUsers.filter((u) => u.account_status === 'ACTIVE').length)],
      ['Utilizadores', 'Suspensos', String(filteredUsers.filter((u) => u.account_status === 'SUSPENDED').length)],
      ['Utilizadores', 'Bloqueados', String(filteredUsers.filter((u) => u.account_status === 'BLOCKED').length)],
    ];

    const csvContent =
      '\uFEFF' + rows.map((r) => r.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `guine-go-relatorio-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-gray-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="Data inicial"
            className="px-3 py-2 text-xs bg-[#F8FAF9] border border-gray-200 rounded-xl"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="Data final"
            className="px-3 py-2 text-xs bg-[#F8FAF9] border border-gray-200 rounded-xl"
          />
          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-[#F8FAF9] border border-gray-200 rounded-xl"
          >
            <option value="">Todas as cidades</option>
            {cities.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={paragemFilter}
            onChange={(e) => setParagemFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-[#F8FAF9] border border-gray-200 rounded-xl"
          >
            <option value="">Todas as paragens</option>
            {paragens.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="px-3.5 py-2 rounded-xl bg-[#0B7A37] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#045E28] cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Exportar Excel (CSV)</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-xl bg-white border border-gray-200 text-gray-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-gray-50 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Exportar PDF</span>
          </button>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#064E23] flex items-center gap-2">
            <MapPin className="w-4 h-4" />
            <span>Relatório de Paragens</span>
          </h3>
          <div className="space-y-2 text-sm">
            {[
              ['Total filtrado', filteredParagens.length],
              ['Aprovadas', filteredParagens.filter((p) => p.status === 'APPROVED').length],
              ['Pendentes', filteredParagens.filter((p) => p.status === 'PENDING').length],
              ['Rejeitadas (no Lixo)', filteredParagens.filter((p) => p.status === 'REJECTED').length],
              ['Suspensas / Bloqueadas', filteredParagens.filter((p) => ['SUSPENDED', 'BLOCKED'].includes(p.status)).length],
            ].map(([label, val]) => (
              <div key={String(label)} className="flex justify-between py-1.5 border-b border-gray-100 last:border-0">
                <span className="text-gray-600">{label}</span>
                <span className="font-mono font-bold tabular-nums">{val}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#1D64F2] flex items-center gap-2">
            <Bus className="w-4 h-4" />
            <span>Relatório de Viagens</span>
          </h3>
          <div className="space-y-2 text-sm">
            {[
              ['Total de viagens', filteredVoyages.length],
              ['Programadas', filteredVoyages.filter((v) => v.estado === 'Programada').length],
              ['Em andamento / Ativas', filteredVoyages.filter((v) => ['Ativa', 'Em andamento'].includes(v.estado)).length],
              ['Concluídas', filteredVoyages.filter((v) => v.estado === 'Concluída').length],
              ['Canceladas', filteredVoyages.filter((v) => v.estado === 'Cancelada').length],
            ].map(([label, val]) => (
              <div key={String(label)} className="flex justify-between py-1.5 border-b border-gray-100 last:border-0">
                <span className="text-gray-600">{label}</span>
                <span className="font-mono font-bold tabular-nums">{val}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#7C3AED]">Relatório de Veículos</h3>
          <div className="space-y-2 text-sm">
            {[
              ['Total na frota', filteredVehicles.length],
              ['Ativos', filteredVehicles.filter((v) => v.estado === 'Ativo').length],
              ['Em manutenção', filteredVehicles.filter((v) => v.estado === 'Em manutenção').length],
              ['Inativos', filteredVehicles.filter((v) => v.estado === 'Inativo').length],
            ].map(([label, val]) => (
              <div key={String(label)} className="flex justify-between py-1.5 border-b border-gray-100 last:border-0">
                <span className="text-gray-600">{label}</span>
                <span className="font-mono font-bold tabular-nums">{val}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#D97706]">Relatório de Utilizadores (Gestores)</h3>
          <div className="space-y-2 text-sm">
            {[
              ['Gestores registados', filteredUsers.length],
              ['Contas ativas', filteredUsers.filter((u) => u.account_status === 'ACTIVE').length],
              ['Contas suspensas', filteredUsers.filter((u) => u.account_status === 'SUSPENDED').length],
              ['Contas bloqueadas', filteredUsers.filter((u) => u.account_status === 'BLOCKED').length],
            ].map(([label, val]) => (
              <div key={String(label)} className="flex justify-between py-1.5 border-b border-gray-100 last:border-0">
                <span className="text-gray-600">{label}</span>
                <span className="font-mono font-bold tabular-nums">{val}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * MÓDULO DEFINIÇÕES
 * ==========================================================================*/
export function DefinicoesModule({
  profile,
  cities,
  settings,
  passkeys,
  requireBiometric2fa,
  onSaveSettings,
  onAddCity,
  onDeleteCity,
  onRevokeAllGestorSessions,
  onRegisterPasskey,
  onDeletePasskey,
  onToggleBiometric2fa,
}: {
  profile: Profile;
  cities: CityInfo[];
  settings: PlatformSettings;
  passkeys: AdminPasskey[];
  requireBiometric2fa: boolean;
  onSaveSettings: (payload: {
    fullName: string;
    email: string;
    currentPassword?: string;
    newPassword?: string;
    settings: PlatformSettings;
  }) => Promise<void>;
  onAddCity: (name: string, lat?: string, lng?: string) => Promise<void>;
  onDeleteCity: (name: string) => Promise<void>;
  onRevokeAllGestorSessions: () => Promise<void>;
  onRegisterPasskey: (
    deviceName: string,
  ) => Promise<{ ok: boolean; message?: string; error?: string }>;
  onDeletePasskey: (id: string) => Promise<{ ok: boolean; message?: string; error?: string }>;
  onToggleBiometric2fa: (
    enabled: boolean,
  ) => Promise<{ ok: boolean; message?: string; error?: string }>;
}) {
  const [fullName, setFullName] = useState(profile.fullName);
  const [email, setEmail] = useState(profile.email ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [formSettings, setFormSettings] = useState<PlatformSettings>(settings);

  const [newCityName, setNewCityName] = useState('');
  const [newCityLat, setNewCityLat] = useState('');
  const [newCityLng, setNewCityLng] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmRevokeAll, setConfirmRevokeAll] = useState(false);
  const [deviceLabel, setDeviceLabel] = useState('Meu Telemóvel Principal');
  const [registeringPasskey, setRegisteringPasskey] = useState(false);
  const [updatingPolicy, setUpdatingPolicy] = useState(false);
  const [bioFeedback, setBioFeedback] = useState<{
    type: 'error' | 'success';
    text: string;
  } | null>(null);
  const [bioCapability, setBioCapability] = useState<{
    checked: boolean;
    supported: boolean;
    platformAvailable: boolean;
    insideIframe: boolean;
  }>({
    checked: false,
    supported: true,
    platformAvailable: true,
    insideIframe: isRunningInsideIframe(),
  });

  useEffect(() => {
    void checkBiometricAvailability().then((res) => {
      setBioCapability({ checked: true, ...res });
    });
  }, []);

  const insideIframe = bioCapability.insideIframe;

  const handleSubmitProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings({
        fullName,
        email,
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined,
        settings: formSettings,
      });
      setCurrentPassword('');
      setNewPassword('');
    } finally {
      setSaving(false);
    }
  };

  const handleAddCitySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCityName.trim()) return;
    await onAddCity(newCityName.trim(), newCityLat.trim(), newCityLng.trim());
    setNewCityName('');
    setNewCityLat('');
    setNewCityLng('');
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      <form
        onSubmit={handleSubmitProfile}
        className="lg:col-span-7 bg-white border border-gray-200 rounded-2xl p-6 space-y-5"
      >
        <div>
          <h2 className="text-lg font-bold text-[#064E23]">Perfil Master & Identidade Visual</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Atualize os dados da conta Master, preferências de notificação e contactos institucionais.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Nome do Administrador
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Email Administrativo
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
              required
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Palavra-passe Atual (se alterar)
            </label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Nova Palavra-passe
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
            />
          </div>
        </div>

        <div className="border-t border-gray-100 pt-4 grid sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Telefone de Suporte
            </label>
            <input
              type="text"
              value={formSettings.contact_phone}
              onChange={(e) =>
                setFormSettings((s) => ({ ...s, contact_phone: e.target.value }))
              }
              className="w-full px-3 py-2 text-sm font-mono bg-[#F8FAF9] border border-gray-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Email Institucional
            </label>
            <input
              type="email"
              value={formSettings.contact_email}
              onChange={(e) =>
                setFormSettings((s) => ({ ...s, contact_email: e.target.value }))
              }
              className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
            />
          </div>
        </div>

        <div className="border-t border-gray-100 pt-4 space-y-2">
          <p className="text-xs font-bold text-gray-700">Notificações Administrativas</p>
          {[
            ['notify_new_paragem', 'Notificar novos pedidos de registo de paragens'],
            ['notify_validation', 'Notificar validações telefónicas registadas'],
            ['notify_voyages', 'Notificar alterações e cancelamentos críticos de viagens'],
          ].map(([key, label]) => (
            <label key={key} className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={formSettings[key as keyof PlatformSettings] === 'true'}
                onChange={(e) =>
                  setFormSettings((s) => ({
                    ...s,
                    [key]: e.target.checked ? 'true' : 'false',
                  }))
                }
                className="w-4 h-4 accent-[#0B7A37]"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-full bg-[#0B7A37] text-white text-sm font-bold hover:bg-[#045E28] cursor-pointer disabled:opacity-60"
        >
          {saving ? 'A guardar...' : 'Guardar Definições'}
        </button>
      </form>

      <div className="lg:col-span-5 space-y-5">
        <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-[#064E23]">
              Cidades e Destinos da Plataforma
            </h3>
            <p className="text-xs text-gray-500">
              Bissau, Gabú e Bafatá são cidades base. Cada novo destino adicionado passa de
              imediato a aparecer como opção obrigatória no formulário de registo de paragens,
              paragens e viagens.
            </p>
          </div>

          <div className="space-y-2">
            {cities.map((c) => {
              const isCore = ['Bissau', 'Gabú', 'Bafatá'].includes(c.name);
              return (
                <div
                  key={c.name}
                  className="flex items-center justify-between px-3.5 py-2.5 bg-[#F8FAF9] border border-gray-200 rounded-xl text-sm"
                >
                  <div>
                    <span className="font-semibold text-gray-900">{c.name}</span>
                    {c.lat !== null && c.lng !== null && (
                      <span className="block text-[11px] font-mono text-gray-500">
                        {c.lat.toFixed(4)}, {c.lng.toFixed(4)}
                      </span>
                    )}
                  </div>
                  {!isCore ? (
                    <button
                      type="button"
                      onClick={() => onDeleteCity(c.name)}
                      className="text-red-600 hover:bg-red-50 p-1.5 rounded-lg cursor-pointer"
                      title="Remover destino"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ) : (
                    <span className="text-[11px] font-medium text-[#0B7A37]">Obrigatória</span>
                  )}
                </div>
              );
            })}
          </div>

          <form onSubmit={handleAddCitySubmit} className="space-y-2.5 pt-2 border-t border-gray-100">
            <input
              type="text"
              value={newCityName}
              onChange={(e) => setNewCityName(e.target.value)}
              placeholder="Novo destino / cidade (ex.: Cacheu, Farim, Mansoa)..."
              className="w-full px-3 py-2 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
              required
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={newCityLat}
                onChange={(e) => setNewCityLat(e.target.value)}
                placeholder="Latitude (opcional)"
                className="px-3 py-2 text-xs font-mono bg-[#F8FAF9] border border-gray-200 rounded-xl"
              />
              <input
                type="text"
                value={newCityLng}
                onChange={(e) => setNewCityLng(e.target.value)}
                placeholder="Longitude (opcional)"
                className="px-3 py-2 text-xs font-mono bg-[#F8FAF9] border border-gray-200 rounded-xl"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2 rounded-xl bg-emerald-50 border border-[#0B7A37] text-[#064E23] text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-emerald-100 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Adicionar Novo Destino</span>
            </button>
          </form>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#064E23] flex items-center gap-2">
                <Fingerprint className="w-5 h-5 text-[#0B7A37]" />
                <span>Biometria &amp; Impressão Digital</span>
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                Usa o sensor real de impressão digital (ou Face ID 3D) do aparelho — nunca aceita
                fotografias.
              </p>
            </div>
          </div>

          {insideIframe && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900">
              Está na pré-visualização do editor. Para registar a impressão digital do seu telefone,
              abra o <strong>app instalado no telemóvel</strong> (ou o link direto) e registe aqui.
            </div>
          )}

          {bioCapability.checked && !bioCapability.supported && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-800">
              Este navegador não suporta leitura biométrica. Abra no <strong>Google Chrome</strong>{' '}
              ou <strong>Safari</strong> atualizado.
            </div>
          )}

          {bioCapability.checked &&
            bioCapability.supported &&
            !insideIframe &&
            !bioCapability.platformAvailable && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900">
                Sensor biométrico não detetado neste momento. Confirme que o seu telemóvel tem{' '}
                <strong>Impressão Digital ou Bloqueio de Ecrã</strong> ativo nas definições do
                telefone.
              </div>
            )}

          {bioFeedback && (
            <div
              className={`rounded-xl p-3 text-xs font-medium border ${
                bioFeedback.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-emerald-50 border-emerald-200 text-[#064E23]'
              }`}
            >
              {bioFeedback.text}
            </div>
          )}

          {passkeys.length > 0 && (
            <div className="space-y-2">
              {passkeys.map((pk) => (
                <div
                  key={pk.id}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#F8FAF9] border border-gray-200 rounded-xl text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Smartphone className="w-4 h-4 text-[#0B7A37] shrink-0" />
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-900 truncate">{pk.device_name}</p>
                      <p className="text-[11px] text-gray-500">
                        Registado em {new Date(pk.created_at).toLocaleDateString('pt-PT')}
                        {pk.last_used_at
                          ? ` · Último uso ${new Date(pk.last_used_at).toLocaleDateString('pt-PT')}`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      setBioFeedback(null);
                      const res = await onDeletePasskey(pk.id);
                      if (!res.ok && res.error) {
                        setBioFeedback({ type: 'error', text: res.error });
                      } else if (res.ok && res.message) {
                        setBioFeedback({ type: 'success', text: res.message });
                      }
                    }}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer shrink-0"
                    title="Remover biometria"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2.5 pt-1">
            <label className="block text-[11px] font-bold text-[#064E23] uppercase tracking-wide">
              Passo 1 — Registar este telefone
            </label>
            <input
              type="text"
              value={deviceLabel}
              onChange={(e) => setDeviceLabel(e.target.value)}
              placeholder="Nome deste aparelho (ex.: Meu Telemóvel)"
              className="w-full px-3 py-2 text-xs bg-[#F8FAF9] border border-gray-200 rounded-xl"
            />
            <button
              type="button"
              disabled={registeringPasskey}
              onClick={async () => {
                setBioFeedback(null);
                setRegisteringPasskey(true);
                try {
                  const res = await onRegisterPasskey(
                    deviceLabel.trim() || 'Telemóvel Administrador',
                  );
                  if (res.ok && res.message) {
                    setBioFeedback({ type: 'success', text: res.message });
                  } else if (!res.ok && res.error) {
                    setBioFeedback({ type: 'error', text: res.error });
                  }
                } finally {
                  setRegisteringPasskey(false);
                }
              }}
              className="w-full py-3 px-4 rounded-xl bg-[#0B7A37] text-white text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-[#045E28] disabled:opacity-60 cursor-pointer"
            >
              <Fingerprint className="w-4 h-4" />
              <span>
                {registeringPasskey
                  ? 'A abrir sensor de impressão digital...'
                  : '1. Registar Impressão Digital deste Aparelho'}
              </span>
            </button>
          </div>

          <div className="border-t border-gray-100 pt-3 space-y-2">
            <p className="text-[11px] font-bold text-gray-600 uppercase tracking-wide">
              Passo 2 — Dupla verificação opcional
            </p>
            <label
              onClick={() => {
                if (passkeys.length === 0) {
                  setBioFeedback({
                    type: 'error',
                    text: 'Primeiro registe a sua impressão digital no Passo 1 acima; depois esta opção fica disponível para marcar.',
                  });
                }
              }}
              className={`flex items-start gap-2.5 text-xs ${
                passkeys.length === 0 ? 'text-gray-500 cursor-pointer' : 'text-gray-700 cursor-pointer'
              }`}
            >
              <input
                type="checkbox"
                checked={requireBiometric2fa}
                disabled={passkeys.length === 0 || updatingPolicy}
                onChange={async (e) => {
                  setBioFeedback(null);
                  setUpdatingPolicy(true);
                  try {
                    const res = await onToggleBiometric2fa(e.target.checked);
                    if (res.ok && res.message) {
                      setBioFeedback({ type: 'success', text: res.message });
                    } else if (!res.ok && res.error) {
                      setBioFeedback({ type: 'error', text: res.error });
                    }
                  } finally {
                    setUpdatingPolicy(false);
                  }
                }}
                className="w-4 h-4 mt-0.5 accent-[#0B7A37] shrink-0"
              />
              <span>
                <strong className="block text-gray-900">
                  2. Exigir Impressão Digital também ao entrar com Email/Senha ou Google
                </strong>
                Mesmo que alguém descubra a sua senha ou email, só entra confirmando com o dedo no
                aparelho registado.
              </span>
            </label>
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-3.5">
          <div className="flex items-center gap-2 text-[#064E23]">
            <Lock className="w-4 h-4" />
            <h3 className="text-base font-bold">Blindagem &amp; Sessões Ativas</h3>
          </div>
          <ul className="space-y-1.5 text-xs text-gray-600">
            <li>• Bloqueio automático após 5 tentativas falhadas de senha</li>
            <li>• Suspensão/bloqueio de paragem encerra sessões e viagens programadas</li>
            <li>• Carros bloqueados pelo Admin não podem ser reativados na paragem</li>
          </ul>
          {!confirmRevokeAll ? (
            <button
              type="button"
              onClick={() => setConfirmRevokeAll(true)}
              className="w-full py-2.5 px-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-red-100 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Encerrar Sessões de Todos os Gestores</span>
            </button>
          ) : (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 space-y-2">
              <p className="text-xs text-red-800 font-semibold">
                Isto obrigará todos os gestores de paragens a iniciar sessão novamente.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmRevokeAll(false)}
                  className="flex-1 py-1.5 rounded-lg bg-white border border-gray-200 text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onRevokeAllGestorSessions();
                    setConfirmRevokeAll(false);
                  }}
                  className="flex-1 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold cursor-pointer"
                >
                  Confirmar
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * MÓDULO NOTIFICAÇÕES
 * ==========================================================================*/
export function NotificacoesModule({
  notifications,
  onMarkRead,
  onMarkAllRead,
  onOpenParagem,
}: {
  notifications: NotificationItem[];
  onMarkRead: (id: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onOpenParagem: (paragemId: string) => void;
}) {
  const [categoryFilter, setCategoryFilter] = useState('');

  const categories = Array.from(new Set(notifications.map((n) => n.tipo)));
  const filtered = notifications.filter((n) => !categoryFilter || n.tipo === categoryFilter);

  return (
    <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Bell className="w-5 h-5 text-[#0B7A37]" />
          <h2 className="text-base font-bold text-gray-900">Centro de Notificações</h2>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-[#F8FAF9] border border-gray-200 rounded-xl"
          >
            <option value="">Todas as categorias</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onMarkAllRead}
            className="px-3 py-1.5 rounded-xl bg-emerald-50 text-[#064E23] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-emerald-100 cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Marcar todas como lidas</span>
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 text-center text-sm text-gray-500">
          Nenhuma notificação registada.
        </div>
      ) : (
        <div className="divide-y divide-gray-100">
          {filtered.map((n) => (
            <div
              key={n.id}
              className={`px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                n.lida === 0 ? 'bg-emerald-50/40' : ''
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold text-gray-900">{n.titulo}</p>
                  <span className="text-[11px] text-gray-500">· {n.tipo}</span>
                </div>
                <p className="text-xs text-gray-700">{n.mensagem}</p>
                <p className="text-[11px] font-mono text-gray-400">
                  {new Date(n.created_at).toLocaleString('pt-PT')}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {n.paragem_id && (
                  <button
                    type="button"
                    onClick={() => onOpenParagem(n.paragem_id!)}
                    className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                  >
                    Abrir Paragem
                  </button>
                )}
                {n.lida === 0 && (
                  <button
                    type="button"
                    onClick={() => onMarkRead(n.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#0B7A37] text-white text-xs font-semibold cursor-pointer"
                  >
                    Marcar lida
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * MÓDULO AJUDA
 * ==========================================================================*/
export function AjudaModule({ settings }: { settings: PlatformSettings }) {
  return (
    <div className="grid lg:grid-cols-2 gap-5">
      <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-[#064E23]">
          <HelpCircle className="w-5 h-5" />
          <h2 className="text-lg font-bold">Manual do Administrador Master</h2>
        </div>

        <div className="space-y-3 text-sm text-gray-700">
          <div className="p-3.5 bg-[#F8FAF9] border border-gray-200 rounded-xl space-y-1">
            <h3 className="font-bold text-gray-900">1. Como aprovar ou rejeitar uma paragem</h3>
            <p className="text-xs leading-relaxed text-gray-600">
              Aceda ao módulo <strong>Paragens</strong>, confirme o resultado da chamada telefónica na
              secção de Validação Telefónica e decida manualmente. Ao clicar em{' '}
              <strong>Rejeitar</strong>, o pedido sai imediatamente da lista ativa de Paragens e é
              movido para o <strong>Lixo / Histórico</strong>, podendo ser restaurado ou apagado
              definitivamente.
            </p>
          </div>

          <div className="p-3.5 bg-[#F8FAF9] border border-gray-200 rounded-xl space-y-1">
            <h3 className="font-bold text-gray-900">2. Como suspender ou bloquear um gestor</h3>
            <p className="text-xs leading-relaxed text-gray-600">
              No módulo <strong>Utilizadores</strong>, localize o gestor pela pesquisa e escolha{' '}
              <strong>Suspender</strong> ou <strong>Bloquear</strong>. O acesso ao painel operacional
              é bloqueado imediatamente no servidor.
            </p>
          </div>

          <div className="p-3.5 bg-[#F8FAF9] border border-gray-200 rounded-xl space-y-1">
            <h3 className="font-bold text-gray-900">3. Consultar veículos e viagens</h3>
            <p className="text-xs leading-relaxed text-gray-600">
              Utilize os módulos dedicados <strong>Veículos</strong> e <strong>Viagens</strong> para
              filtrar por paragem, cidade de destino, estado ou matrícula.
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-[#064E23]">
          <ShieldCheck className="w-5 h-5" />
          <h2 className="text-lg font-bold">Perguntas Frequentes & Suporte</h2>
        </div>

        <div className="space-y-3 text-xs text-gray-600">
          <p>
            <strong className="text-gray-900 block">
              O verificador telefónico tem conta no sistema?
            </strong>
            Não. A validação externa é feita por telefone e registada exclusivamente pelo
            Administrador Master.
          </p>
          <p>
            <strong className="text-gray-900 block">
              Um resultado CONFIRMED aprova automaticamente a paragem?
            </strong>
            Não. Nenhuma validação aprova automaticamente; a decisão final pertence ao Administrador
            Master.
          </p>
          <p>
            <strong className="text-gray-900 block">
              Como apagar permanentemente paragens rejeitadas ou entradas do histórico?
            </strong>
            Abra o módulo <strong>Histórico &amp; Lixo</strong> no menu lateral. Lá pode restaurar ou
            apagar permanentemente registos rejeitados, bem como apagar entradas do histórico.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-[#064E23] space-y-1">
          <p className="font-bold">Contacto de Suporte Técnico Guiné-Go</p>
          <p>Telefone: {settings.contact_phone}</p>
          <p>Email: {settings.contact_email}</p>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * MÓDULO HISTÓRICO & LIXO (Rejeitadas + Logs de Auditoria com opção Apagar)
 * ==========================================================================*/
export function HistoricoLixoModule({
  trashedParagens,
  logs,
  logSearch,
  onLogSearchChange,
  onSearchLogs,
  onRestoreParagem,
  onPermanentDeleteParagem,
  onDeleteLog,
  onClearAllLogs,
}: {
  trashedParagens: AdminParagemRow[];
  logs: ActivityLog[];
  logSearch: string;
  onLogSearchChange: (val: string) => void;
  onSearchLogs: (e: FormEvent) => void;
  onRestoreParagem: (id: string) => Promise<void>;
  onPermanentDeleteParagem: (id: string) => Promise<void>;
  onDeleteLog: (id: string) => Promise<void>;
  onClearAllLogs: () => Promise<void>;
}) {
  const [subtab, setSubtab] = useState<'lixo' | 'auditoria'>('lixo');
  const [confirmAction, setConfirmAction] = useState<
    | { type: 'delete-paragem'; id: string; label: string }
    | { type: 'delete-log'; id: string; label: string }
    | { type: 'clear-logs'; label: string }
    | null
  >(null);

  const executeConfirm = async () => {
    if (!confirmAction) return;
    if (confirmAction.type === 'delete-paragem') {
      await onPermanentDeleteParagem(confirmAction.id);
    } else if (confirmAction.type === 'delete-log') {
      await onDeleteLog(confirmAction.id);
    } else if (confirmAction.type === 'clear-logs') {
      await onClearAllLogs();
    }
    setConfirmAction(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex bg-white border border-gray-200 rounded-xl p-1">
          <button
            type="button"
            onClick={() => setSubtab('lixo')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
              subtab === 'lixo'
                ? 'bg-[#0B7A37] text-white'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Lixo — Paragens Rejeitadas ({trashedParagens.length})
          </button>
          <button
            type="button"
            onClick={() => setSubtab('auditoria')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
              subtab === 'auditoria'
                ? 'bg-[#0B7A37] text-white'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Histórico de Atividades ({logs.length})
          </button>
        </div>

        {subtab === 'auditoria' && logs.length > 0 && (
          <button
            type="button"
            onClick={() =>
              setConfirmAction({
                type: 'clear-logs',
                label: 'Tem a certeza de que pretende apagar todo o histórico de atividades?',
              })
            }
            className="px-3.5 py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-red-100 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Apagar Todo o Histórico</span>
          </button>
        )}
      </div>

      {subtab === 'lixo' ? (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
          {trashedParagens.length === 0 ? (
            <div className="p-10 text-center text-sm text-gray-500">
              O Lixo está vazio. Quando rejeitar uma paragem, ela sairá da lista ativa e aparecerá
              aqui.
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 border-b border-gray-100 text-xs text-gray-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Código</th>
                  <th className="px-4 py-3 font-semibold">Paragem Rejeitada</th>
                  <th className="px-4 py-3 font-semibold">Rota</th>
                  <th className="px-4 py-3 font-semibold">Responsável</th>
                  <th className="px-4 py-3 font-semibold">Motivo da Rejeição</th>
                  <th className="px-4 py-3 font-semibold">Movido em</th>
                  <th className="px-4 py-3 font-semibold text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {trashedParagens.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-mono text-xs text-gray-600">{p.id}</td>
                    <td className="px-4 py-3 font-semibold text-gray-900">{p.nome}</td>
                    <td className="px-4 py-3 text-gray-700">
                      {p.cidade_origem ?? 'Bissau'} → {p.cidade_destino}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-700">
                      {p.responsavel_nome} · <span className="font-mono">{p.telefone}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-red-700">
                      {p.status_motivo ?? 'Rejeitada pela administração'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-500">
                      {p.trashed_at ? new Date(p.trashed_at).toLocaleString('pt-PT') : '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onRestoreParagem(p.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-50 text-[#064E23] text-xs font-semibold inline-flex items-center gap-1 hover:bg-emerald-100 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restaurar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({
                              type: 'delete-paragem',
                              id: p.id,
                              label: `Apagar permanentemente a paragem rejeitada "${p.nome}" (${p.telefone})? Esta ação remove o registo da base de dados.`,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-red-50 text-red-700 text-xs font-semibold inline-flex items-center gap-1 hover:bg-red-100 cursor-pointer"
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
      ) : (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#064E23]">Histórico de Atividades</h2>
            <form onSubmit={onSearchLogs} className="flex gap-2">
              <input
                type="text"
                value={logSearch}
                onChange={(e) => onLogSearchChange(e.target.value)}
                placeholder="Filtrar histórico..."
                className="px-3 py-1.5 text-sm bg-[#F8FAF9] border border-gray-200 rounded-xl"
              />
              <button
                type="submit"
                className="px-3.5 py-1.5 bg-[#0B7A37] text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                Filtrar
              </button>
            </form>
          </div>

          {logs.length === 0 ? (
            <div className="p-10 text-center text-sm text-gray-500">
              Sem registos no histórico de atividades.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 border-b border-gray-100 text-gray-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Data / Hora</th>
                    <th className="px-4 py-3 font-semibold">Utilizador</th>
                    <th className="px-4 py-3 font-semibold">Ação</th>
                    <th className="px-4 py-3 font-semibold">Módulo</th>
                    <th className="px-4 py-3 font-semibold">Detalhes</th>
                    <th className="px-4 py-3 font-semibold">Resultado</th>
                    <th className="px-4 py-3 font-semibold text-right">Apagar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {logs.map((l) => (
                    <tr key={l.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-mono text-gray-500 tabular-nums whitespace-nowrap">
                        {new Date(l.created_at).toLocaleString('pt-PT')}
                      </td>
                      <td className="px-4 py-3 text-gray-900 font-medium">
                        {l.actor_name}{' '}
                        <span className="text-[10px] text-gray-500">({l.actor_role})</span>
                      </td>
                      <td className="px-4 py-3 font-mono text-gray-800">{l.acao}</td>
                      <td className="px-4 py-3 text-gray-700">
                        {l.entidade} · <span className="font-mono">{l.entidade_id}</span>
                      </td>
                      <td className="px-4 py-3 text-gray-700">{l.detalhes}</td>
                      <td className="px-4 py-3">
                        <StatusTag value={l.resultado} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({
                              type: 'delete-log',
                              id: l.id,
                              label: `Apagar este registo do histórico (${l.acao})?`,
                            })
                          }
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                          title="Apagar entrada do histórico"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {confirmAction && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-3 text-red-700">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-bold">Confirmar Eliminação</h3>
            </div>
            <p className="text-sm text-gray-600 leading-relaxed">{confirmAction.label}</p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={executeConfirm}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer"
              >
                Apagar Definitivamente
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
