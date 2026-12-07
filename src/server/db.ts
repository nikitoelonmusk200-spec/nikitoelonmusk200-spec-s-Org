import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { asc, eq, sql } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import {
  activityLogs,
  cities,
  notifications,
  paragens,
  platformSettings,
  profiles,
  validations,
  vehicules,
  voyages,
} from '../db/schema.ts';

export { db, pool };

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

let initPromise: Promise<void> | null = null;

async function syncEnvAdminIfConfigured(): Promise<void> {
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (!envEmail || !envPass) return;

  const existing = await db
    .select()
    .from(profiles)
    .where(sql`LOWER(${profiles.email}) = ${envEmail}`)
    .limit(1);

  const now = nowIso();
  const hash = hashPassword(envPass);

  if (existing.length > 0) {
    await db
      .update(profiles)
      .set({
        passwordHash: hash,
        role: 'ADMIN_MASTER',
        accountStatus: 'ACTIVE',
        updatedAt: now,
      })
      .where(eq(profiles.id, existing[0].id));
  } else {
    await db.insert(profiles).values({
      id: newId('adm'),
      fullName: 'Administrador Master',
      email: envEmail,
      phone: null,
      passwordHash: hash,
      role: 'ADMIN_MASTER',
      accountStatus: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    });
  }
}

async function migrateLegacySqliteIfEmpty(): Promise<void> {
  const legacyPath = path.resolve(process.cwd(), 'data', 'guine_go.db');
  if (!fs.existsSync(legacyPath)) return;

  const existingParagens = await db.select({ id: paragens.id }).from(paragens).limit(1);
  if (existingParagens.length > 0) return;

  try {
    const sqliteModule = await import('node:sqlite');
    const sqliteDb = new sqliteModule.DatabaseSync(legacyPath, { readOnly: true });

    const legacyProfiles = sqliteDb.prepare('SELECT * FROM profiles').all() as Array<Record<string, unknown>>;
    const legacyCities = sqliteDb.prepare('SELECT * FROM cities').all() as Array<Record<string, unknown>>;
    const legacySettings = sqliteDb.prepare('SELECT * FROM platform_settings').all() as Array<Record<string, unknown>>;
    const legacyParagens = sqliteDb.prepare('SELECT * FROM paragens').all() as Array<Record<string, unknown>>;
    const legacyValidations = sqliteDb.prepare('SELECT * FROM validations').all() as Array<Record<string, unknown>>;
    const legacyVehicles = sqliteDb.prepare('SELECT * FROM vehicules').all() as Array<Record<string, unknown>>;
    const legacyVoyages = sqliteDb.prepare('SELECT * FROM voyages').all() as Array<Record<string, unknown>>;
    const legacyNotifications = sqliteDb.prepare('SELECT * FROM notifications').all() as Array<Record<string, unknown>>;
    const legacyLogs = sqliteDb.prepare('SELECT * FROM activity_logs').all() as Array<Record<string, unknown>>;
    sqliteDb.close();

    await db.transaction(async (tx) => {
      for (const c of legacyCities) {
        await tx
          .insert(cities)
          .values({
            name: String(c.name),
            lat: c.lat !== null && c.lat !== undefined ? Number(c.lat) : null,
            lng: c.lng !== null && c.lng !== undefined ? Number(c.lng) : null,
            active: Number(c.active ?? 1),
            createdAt: String(c.created_at ?? nowIso()),
          })
          .onConflictDoNothing();
      }
      for (const s of legacySettings) {
        await tx
          .insert(platformSettings)
          .values({
            key: String(s.key),
            value: String(s.value),
            updatedAt: String(s.updated_at ?? nowIso()),
          })
          .onConflictDoNothing();
      }
      for (const p of legacyProfiles) {
        await tx
          .insert(profiles)
          .values({
            id: String(p.id),
            fullName: String(p.full_name),
            email: p.email ? String(p.email) : null,
            phone: p.phone ? String(p.phone) : null,
            passwordHash: String(p.password_hash),
            role: String(p.role),
            accountStatus: String(p.account_status ?? 'ACTIVE'),
            createdAt: String(p.created_at),
            updatedAt: String(p.updated_at),
          })
          .onConflictDoNothing();
      }
      for (const prg of legacyParagens) {
        await tx
          .insert(paragens)
          .values({
            id: String(prg.id),
            gestorId: String(prg.gestor_id),
            nome: String(prg.nome),
            cidadeOrigem: String(prg.cidade_origem ?? 'Bissau'),
            cidadeDestino: String(prg.cidade_destino),
            responsavelNome: String(prg.responsavel_nome),
            telefone: String(prg.telefone),
            fotoUrl: prg.foto_url ? String(prg.foto_url) : null,
            status: String(prg.status ?? 'PENDING'),
            statusMotivo: prg.status_motivo ? String(prg.status_motivo) : null,
            trashedAt: prg.trashed_at ? String(prg.trashed_at) : null,
            createdAt: String(prg.created_at),
            updatedAt: String(prg.updated_at),
          })
          .onConflictDoNothing();
      }
      for (const v of legacyValidations) {
        await tx
          .insert(validations)
          .values({
            id: String(v.id),
            paragemId: String(v.paragem_id),
            numeroContactado: String(v.numero_contactado),
            resultado: String(v.resultado),
            dataChamada: String(v.data_chamada),
            observacoes: v.observacoes ? String(v.observacoes) : null,
            confirmadoPor: String(v.confirmado_por),
            registadoPorAdminId: String(v.registado_por_admin_id),
            createdAt: String(v.created_at),
          })
          .onConflictDoNothing();
      }
      for (const veh of legacyVehicles) {
        await tx
          .insert(vehicules)
          .values({
            id: String(veh.id),
            paragemId: String(veh.paragem_id),
            matricula: String(veh.matricula),
            marca: String(veh.marca),
            modelo: String(veh.modelo),
            tipo: String(veh.tipo),
            capacidade: Number(veh.capacidade),
            fotoUrl: veh.foto_url ? String(veh.foto_url) : null,
            estado: String(veh.estado ?? 'Ativo'),
            createdAt: String(veh.created_at),
            updatedAt: String(veh.updated_at),
          })
          .onConflictDoNothing();
      }
      for (const vyg of legacyVoyages) {
        await tx
          .insert(voyages)
          .values({
            id: String(vyg.id),
            paragemId: String(vyg.paragem_id),
            vehicleId: String(vyg.vehicle_id),
            cidadeDestino: String(vyg.cidade_destino),
            dataPartida: String(vyg.data_partida),
            horaPartida: String(vyg.hora_partida),
            capacidadeTotal: Number(vyg.capacidade_total),
            lugaresDisponiveis: Number(vyg.lugares_disponiveis),
            observacoes: vyg.observacoes ? String(vyg.observacoes) : null,
            estado: String(vyg.estado ?? 'Programada'),
            createdAt: String(vyg.created_at),
            updatedAt: String(vyg.updated_at),
          })
          .onConflictDoNothing();
      }
      for (const n of legacyNotifications) {
        await tx
          .insert(notifications)
          .values({
            id: String(n.id),
            recipientProfileId: n.recipient_profile_id ? String(n.recipient_profile_id) : null,
            paragemId: n.paragem_id ? String(n.paragem_id) : null,
            titulo: String(n.titulo),
            mensagem: String(n.mensagem),
            tipo: String(n.tipo),
            lida: Number(n.lida ?? 0),
            createdAt: String(n.created_at),
          })
          .onConflictDoNothing();
      }
      for (const l of legacyLogs) {
        await tx
          .insert(activityLogs)
          .values({
            id: String(l.id),
            actorProfileId: l.actor_profile_id ? String(l.actor_profile_id) : null,
            actorName: String(l.actor_name),
            actorRole: String(l.actor_role),
            acao: String(l.acao),
            entidade: String(l.entidade),
            entidadeId: String(l.entidade_id),
            resultado: String(l.resultado),
            detalhes: l.detalhes ? String(l.detalhes) : null,
            createdAt: String(l.created_at),
          })
          .onConflictDoNothing();
      }
    });
  } catch (err) {
    console.warn('Legacy SQLite import skipped:', err instanceof Error ? err.message : err);
  }
}

async function runDbInitialization(): Promise<void> {
  const nowSeed = nowIso();
  const defaultCities: Array<{ name: string; lat: number; lng: number }> = [
    { name: 'Bissau', lat: 11.8636, lng: -15.5843 },
    { name: 'Gabú', lat: 12.28, lng: -14.2222 },
    { name: 'Bafatá', lat: 12.1658, lng: -14.6617 },
  ];

  for (const c of defaultCities) {
    await db
      .insert(cities)
      .values({
        name: c.name,
        lat: c.lat,
        lng: c.lng,
        active: 1,
        createdAt: nowSeed,
      })
      .onConflictDoNothing();
  }

  const defaultSettings: Array<{ key: string; value: string }> = [
    { key: 'brand_name', value: 'Guiné-Go' },
    { key: 'contact_phone', value: '+245 955 000 000' },
    { key: 'contact_email', value: 'suporte@guine-go.gw' },
    { key: 'notify_new_paragem', value: 'true' },
    { key: 'notify_validation', value: 'true' },
    { key: 'notify_voyages', value: 'true' },
  ];

  for (const s of defaultSettings) {
    await db
      .insert(platformSettings)
      .values({
        key: s.key,
        value: s.value,
        updatedAt: nowSeed,
      })
      .onConflictDoNothing();
  }

  await migrateLegacySqliteIfEmpty();
  await syncEnvAdminIfConfigured();
}

export async function ensureDbInitialized(): Promise<void> {
  if (!initPromise) {
    initPromise = runDbInitialization().catch((err) => {
      initPromise = null;
      throw new Error('Falha ao inicializar a base de dados Cloud SQL.', { cause: err });
    });
  }
  return initPromise;
}

export async function getActiveCities(): Promise<
  Array<{
    name: string;
    lat: number | null;
    lng: number | null;
    active: number;
  }>
> {
  try {
    return await db
      .select({
        name: cities.name,
        lat: cities.lat,
        lng: cities.lng,
        active: cities.active,
      })
      .from(cities)
      .where(eq(cities.active, 1))
      .orderBy(asc(cities.name));
  } catch (err) {
    throw new Error('Erro ao carregar cidades ativas.', { cause: err });
  }
}

export async function isValidCity(cityName: string): Promise<boolean> {
  if (!cityName) return false;
  const rows = await db
    .select({ name: cities.name })
    .from(cities)
    .where(sql`${cities.name} = ${cityName} AND ${cities.active} = 1`)
    .limit(1);
  return rows.length > 0;
}

export async function recordActivityLog(params: {
  actorProfileId: string | null;
  actorName: string;
  actorRole: string;
  acao: string;
  entidade: string;
  entidadeId: string;
  resultado: string;
  detalhes?: string;
}): Promise<void> {
  await db.insert(activityLogs).values({
    id: newId('log'),
    actorProfileId: params.actorProfileId,
    actorName: params.actorName,
    actorRole: params.actorRole,
    acao: params.acao,
    entidade: params.entidade,
    entidadeId: params.entidadeId,
    resultado: params.resultado,
    detalhes: params.detalhes ?? null,
    createdAt: nowIso(),
  });
}

export async function createNotification(params: {
  recipientProfileId?: string | null;
  paragemId?: string | null;
  titulo: string;
  mensagem: string;
  tipo: string;
}): Promise<void> {
  await db.insert(notifications).values({
    id: newId('ntf'),
    recipientProfileId: params.recipientProfileId ?? null,
    paragemId: params.paragemId ?? null,
    titulo: params.titulo,
    mensagem: params.mensagem,
    tipo: params.tipo,
    lida: 0,
    createdAt: nowIso(),
  });
}

export function toSnakeProfile(p: typeof profiles.$inferSelect) {
  return {
    id: p.id,
    full_name: p.fullName,
    email: p.email,
    phone: p.phone,
    password_hash: p.passwordHash,
    role: p.role as 'ADMIN_MASTER' | 'GESTOR_PARAGEM',
    account_status: p.accountStatus as 'ACTIVE' | 'SUSPENDED' | 'BLOCKED',
    created_at: p.createdAt,
    updated_at: p.updatedAt,
  };
}

export function toSnakeParagem(p: typeof paragens.$inferSelect) {
  return {
    id: p.id,
    gestor_id: p.gestorId,
    nome: p.nome,
    cidade_origem: p.cidadeOrigem,
    cidade_destino: p.cidadeDestino,
    responsavel_nome: p.responsavelNome,
    telefone: p.telefone,
    foto_url: p.fotoUrl,
    status: p.status as 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED' | 'BLOCKED',
    status_motivo: p.statusMotivo,
    trashed_at: p.trashedAt,
    created_at: p.createdAt,
    updated_at: p.updatedAt,
  };
}

export function toSnakeVehicle(v: typeof vehicules.$inferSelect) {
  return {
    id: v.id,
    paragem_id: v.paragemId,
    matricula: v.matricula,
    marca: v.marca,
    modelo: v.modelo,
    tipo: v.tipo,
    capacidade: v.capacidade,
    foto_url: v.fotoUrl,
    estado: v.estado,
    created_at: v.createdAt,
    updated_at: v.updatedAt,
  };
}

export function toSnakeVoyage(v: typeof voyages.$inferSelect) {
  return {
    id: v.id,
    paragem_id: v.paragemId,
    vehicle_id: v.vehicleId,
    cidade_destino: v.cidadeDestino,
    data_partida: v.dataPartida,
    hora_partida: v.horaPartida,
    capacidade_total: v.capacidadeTotal,
    lugares_disponiveis: v.lugaresDisponiveis,
    observacoes: v.observacoes,
    estado: v.estado,
    created_at: v.createdAt,
    updated_at: v.updatedAt,
  };
}

export function toSnakeValidation(v: typeof validations.$inferSelect) {
  return {
    id: v.id,
    paragem_id: v.paragemId,
    numero_contactado: v.numeroContactado,
    resultado: v.resultado,
    data_chamada: v.dataChamada,
    observacoes: v.observacoes,
    confirmado_por: v.confirmadoPor,
    registado_por_admin_id: v.registadoPorAdminId,
    created_at: v.createdAt,
  };
}

export function toSnakeNotification(n: typeof notifications.$inferSelect) {
  return {
    id: n.id,
    recipient_profile_id: n.recipientProfileId,
    paragem_id: n.paragemId,
    titulo: n.titulo,
    mensagem: n.mensagem,
    tipo: n.tipo,
    lida: n.lida,
    created_at: n.createdAt,
  };
}

export function toSnakeLog(l: typeof activityLogs.$inferSelect) {
  return {
    id: l.id,
    actor_profile_id: l.actorProfileId,
    actor_name: l.actorName,
    actor_role: l.actorRole,
    acao: l.acao,
    entidade: l.entidade,
    entidade_id: l.entidadeId,
    resultado: l.resultado,
    detalhes: l.detalhes,
    created_at: l.createdAt,
  };
}
