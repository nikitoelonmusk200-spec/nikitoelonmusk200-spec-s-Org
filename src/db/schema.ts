import { relations } from 'drizzle-orm';
import {
  doublePrecision,
  integer,
  pgTable,
  text,
} from 'drizzle-orm/pg-core';

export const profiles = pgTable('profiles', {
  id: text('id').primaryKey(),
  uid: text('uid').unique(),
  fullName: text('full_name').notNull(),
  email: text('email').unique(),
  phone: text('phone').unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull(), // 'ADMIN_MASTER' | 'GESTOR_PARAGEM'
  accountStatus: text('account_status').notNull().default('ACTIVE'), // 'ACTIVE' | 'SUSPENDED' | 'BLOCKED'
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const sessions = pgTable('sessions', {
  id: text('id').primaryKey(),
  tokenHash: text('token_hash').notNull().unique(),
  profileId: text('profile_id')
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  expiresAt: text('expires_at').notNull(),
  createdAt: text('created_at').notNull(),
});

export const cities = pgTable('cities', {
  name: text('name').primaryKey(),
  lat: doublePrecision('lat'),
  lng: doublePrecision('lng'),
  active: integer('active').notNull().default(1),
  createdAt: text('created_at').notNull(),
});

export const platformSettings = pgTable('platform_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const paragens = pgTable('paragens', {
  id: text('id').primaryKey(),
  gestorId: text('gestor_id')
    .notNull()
    .unique()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  nome: text('nome').notNull(),
  cidadeOrigem: text('cidade_origem').notNull().default('Bissau'),
  cidadeDestino: text('cidade_destino').notNull(),
  responsavelNome: text('responsavel_nome').notNull(),
  telefone: text('telefone').notNull().unique(),
  fotoUrl: text('foto_url'),
  status: text('status').notNull().default('PENDING'), // 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED' | 'BLOCKED'
  statusMotivo: text('status_motivo'),
  trashedAt: text('trashed_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const validations = pgTable('validations', {
  id: text('id').primaryKey(),
  paragemId: text('paragem_id')
    .notNull()
    .references(() => paragens.id, { onDelete: 'cascade' }),
  numeroContactado: text('numero_contactado').notNull(),
  resultado: text('resultado').notNull(), // 'CONFIRMED' | 'NOT_CONFIRMED' | 'NO_ANSWER' | 'REJECTED'
  dataChamada: text('data_chamada').notNull(),
  observacoes: text('observacoes'),
  confirmadoPor: text('confirmado_por').notNull(),
  registadoPorAdminId: text('registado_por_admin_id')
    .notNull()
    .references(() => profiles.id, { onDelete: 'restrict' }),
  createdAt: text('created_at').notNull(),
});

export const vehicules = pgTable('vehicules', {
  id: text('id').primaryKey(),
  paragemId: text('paragem_id')
    .notNull()
    .references(() => paragens.id, { onDelete: 'cascade' }),
  matricula: text('matricula').notNull().unique(),
  marca: text('marca').notNull(),
  modelo: text('modelo').notNull(),
  tipo: text('tipo').notNull(),
  capacidade: integer('capacidade').notNull(),
  fotoUrl: text('foto_url'),
  estado: text('estado').notNull().default('Ativo'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const voyages = pgTable('voyages', {
  id: text('id').primaryKey(),
  paragemId: text('paragem_id')
    .notNull()
    .references(() => paragens.id, { onDelete: 'cascade' }),
  vehicleId: text('vehicle_id')
    .notNull()
    .references(() => vehicules.id, { onDelete: 'restrict' }),
  cidadeDestino: text('cidade_destino').notNull(),
  dataPartida: text('data_partida').notNull(),
  horaPartida: text('hora_partida').notNull(),
  capacidadeTotal: integer('capacidade_total').notNull(),
  lugaresDisponiveis: integer('lugares_disponiveis').notNull(),
  observacoes: text('observacoes'),
  estado: text('estado').notNull().default('Programada'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const notifications = pgTable('notifications', {
  id: text('id').primaryKey(),
  recipientProfileId: text('recipient_profile_id').references(() => profiles.id, {
    onDelete: 'cascade',
  }),
  paragemId: text('paragem_id').references(() => paragens.id, {
    onDelete: 'cascade',
  }),
  titulo: text('titulo').notNull(),
  mensagem: text('mensagem').notNull(),
  tipo: text('tipo').notNull(),
  lida: integer('lida').notNull().default(0),
  createdAt: text('created_at').notNull(),
});

export const activityLogs = pgTable('activity_logs', {
  id: text('id').primaryKey(),
  actorProfileId: text('actor_profile_id').references(() => profiles.id, {
    onDelete: 'set null',
  }),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull(),
  acao: text('acao').notNull(),
  entidade: text('entidade').notNull(),
  entidadeId: text('entidade_id').notNull(),
  resultado: text('resultado').notNull(),
  detalhes: text('detalhes'),
  createdAt: text('created_at').notNull(),
});

export const passwordResets = pgTable('password_resets', {
  id: text('id').primaryKey(),
  profileId: text('profile_id')
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  codeHash: text('code_hash').notNull(),
  expiresAt: text('expires_at').notNull(),
  used: integer('used').notNull().default(0),
  createdAt: text('created_at').notNull(),
});

export const adminPasskeys = pgTable('admin_passkeys', {
  id: text('id').primaryKey(),
  profileId: text('profile_id')
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  credentialId: text('credential_id').notNull().unique(),
  publicKey: text('public_key').notNull(),
  counter: integer('counter').notNull().default(0),
  deviceName: text('device_name').notNull(),
  transports: text('transports'),
  lastUsedAt: text('last_used_at'),
  createdAt: text('created_at').notNull(),
});

export const profilesRelations = relations(profiles, ({ one, many }) => ({
  paragem: one(paragens, {
    fields: [profiles.id],
    references: [paragens.gestorId],
  }),
  sessions: many(sessions),
  passkeys: many(adminPasskeys),
}));

export const paragensRelations = relations(paragens, ({ one, many }) => ({
  gestor: one(profiles, {
    fields: [paragens.gestorId],
    references: [profiles.id],
  }),
  vehicles: many(vehicules),
  voyages: many(voyages),
  validations: many(validations),
}));

export const vehiculesRelations = relations(vehicules, ({ one, many }) => ({
  paragem: one(paragens, {
    fields: [vehicules.paragemId],
    references: [paragens.id],
  }),
  voyages: many(voyages),
}));

export const voyagesRelations = relations(voyages, ({ one }) => ({
  paragem: one(paragens, {
    fields: [voyages.paragemId],
    references: [paragens.id],
  }),
  vehicle: one(vehicules, {
    fields: [voyages.vehicleId],
    references: [vehicules.id],
  }),
}));
