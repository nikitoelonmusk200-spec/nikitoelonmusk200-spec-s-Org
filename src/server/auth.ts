import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { eq, inArray, sql } from 'drizzle-orm';
import {
  db,
  ensureDbInitialized,
  hashPassword,
  newId,
  nowIso,
  toSnakeParagem,
  toSnakeProfile,
  verifyPassword,
} from './db.ts';
import { paragens, profiles, sessions } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';

export { hashPassword, verifyPassword };

export interface ProfileRow {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  password_hash: string;
  role: 'ADMIN_MASTER' | 'GESTOR_PARAGEM';
  account_status: 'ACTIVE' | 'SUSPENDED' | 'BLOCKED';
  created_at: string;
  updated_at: string;
}

export interface ParagemRow {
  id: string;
  gestor_id: string;
  nome: string;
  cidade_origem: string;
  cidade_destino: string;
  responsavel_nome: string;
  telefone: string;
  foto_url: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED' | 'BLOCKED';
  status_motivo: string | null;
  trashed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuthRequest extends Request {
  profile?: ProfileRow;
  paragem?: ParagemRow;
}

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function createSessionToken(profileId: string): Promise<string> {
  const token = crypto.randomBytes(48).toString('base64url');
  const tokenHash = hashSessionToken(token);
  const now = nowIso();
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 14).toISOString();

  await db.insert(sessions).values({
    id: newId('ses'),
    tokenHash,
    profileId,
    expiresAt,
    createdAt: now,
  });

  return token;
}

export async function revokeSessionToken(token: string): Promise<void> {
  if (!token) return;
  const tokenHash = hashSessionToken(token);
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
}

export async function revokeUserSessions(profileId: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.profileId, profileId));
}

export async function revokeAllGestorSessions(): Promise<number> {
  const gestorIds = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.role, 'GESTOR_PARAGEM'));
  if (gestorIds.length === 0) return 0;
  const ids = gestorIds.map((g) => g.id);
  const deleted = await db
    .delete(sessions)
    .where(inArray(sessions.profileId, ids))
    .returning({ id: sessions.id });
  return deleted.length;
}

async function resolveProfileFromBearerToken(token: string): Promise<ProfileRow | null> {
  const tokenHash = hashSessionToken(token);
  const now = nowIso();

  // 1. Check PostgreSQL persistent sessions table
  const sessionRows = await db
    .select({
      sessionId: sessions.id,
      expiresAt: sessions.expiresAt,
      profile: profiles,
    })
    .from(sessions)
    .innerJoin(profiles, eq(profiles.id, sessions.profileId))
    .where(eq(sessions.tokenHash, tokenHash))
    .limit(1);

  if (sessionRows.length > 0) {
    const row = sessionRows[0];
    if (row.expiresAt <= now) {
      await db.delete(sessions).where(eq(sessions.id, row.sessionId));
      return null;
    }
    return toSnakeProfile(row.profile);
  }

  // 2. Otherwise verify Firebase Auth ID token
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const uid = decoded.uid;
    const email = decoded.email?.trim().toLowerCase();

    let matched = await db.select().from(profiles).where(eq(profiles.uid, uid)).limit(1);
    if (matched.length === 0 && email) {
      matched = await db
        .select()
        .from(profiles)
        .where(sql`LOWER(${profiles.email}) = ${email}`)
        .limit(1);
      if (matched.length > 0 && !matched[0].uid) {
        await db
          .update(profiles)
          .set({ uid, updatedAt: nowIso() })
          .where(eq(profiles.id, matched[0].id));
      }
    }

    if (matched.length === 0) return null;
    return toSnakeProfile(matched[0]);
  } catch {
    return null;
  }
}

export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await ensureDbInitialized();

    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Sessão não autenticada.' });
      return;
    }

    const token = header.slice('Bearer '.length).trim();
    const profile = await resolveProfileFromBearerToken(token);
    if (!profile) {
      res.status(401).json({ error: 'Sessão inválida ou expirada. Inicie sessão novamente.' });
      return;
    }

    if (profile.account_status !== 'ACTIVE') {
      res.status(403).json({
        error:
          profile.account_status === 'BLOCKED'
            ? 'A sua conta foi bloqueada pelo Administrador Master.'
            : 'A sua conta encontra-se suspensa pelo Administrador Master.',
      });
      return;
    }

    req.profile = profile;

    if (profile.role === 'GESTOR_PARAGEM') {
      const paragemRows = await db
        .select()
        .from(paragens)
        .where(eq(paragens.gestorId, profile.id))
        .limit(1);
      if (paragemRows.length > 0) {
        req.paragem = toSnakeParagem(paragemRows[0]);
      }
    }

    next();
  } catch (err) {
    console.error('Auth verification error:', err);
    res.status(500).json({ error: 'Erro interno na verificação de sessão.' });
  }
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.profile || req.profile.role !== 'ADMIN_MASTER') {
    res.status(403).json({ error: 'Acesso reservado ao Administrador Master.' });
    return;
  }
  next();
}

export function requireGestor(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.profile || req.profile.role !== 'GESTOR_PARAGEM') {
    res.status(403).json({ error: 'Acesso reservado a Gestores de Paragem.' });
    return;
  }
  if (!req.paragem) {
    res.status(404).json({ error: 'Paragem associada não encontrada.' });
    return;
  }
  if (req.paragem.status === 'BLOCKED') {
    res.status(403).json({
      error: 'A sua paragem foi bloqueada pelo Administrador Master.',
      paragemStatus: req.paragem.status,
    });
    return;
  }
  next();
}

export function requireApprovedGestor(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.profile || req.profile.role !== 'GESTOR_PARAGEM') {
    res.status(403).json({ error: 'Acesso reservado a Gestores de Paragem.' });
    return;
  }
  if (!req.paragem) {
    res.status(404).json({ error: 'Paragem associada não encontrada.' });
    return;
  }
  if (req.paragem.status !== 'APPROVED') {
    res.status(403).json({
      error: 'Não pode lançar nenhuma atividade até à aprovação do Administrador Master.',
      paragemStatus: req.paragem.status,
    });
    return;
  }
  next();
}
