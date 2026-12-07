import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  ne,
  notInArray,
  or,
  sql,
} from 'drizzle-orm';
import {
  createNotification,
  db,
  ensureDbInitialized,
  getActiveCities,
  isValidCity,
  newId,
  nowIso,
  pool,
  recordActivityLog,
  toSnakeLog,
  toSnakeNotification,
  toSnakeParagem,
  toSnakeProfile,
  toSnakeValidation,
  toSnakeVehicle,
  toSnakeVoyage,
} from './src/server/db.ts';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticatorTransport,
} from '@simplewebauthn/server';
import {
  activityLogs,
  adminPasskeys,
  cities,
  notifications,
  paragens,
  passwordResets,
  platformSettings,
  profiles,
  validations,
  vehicules,
  voyages,
} from './src/db/schema.ts';
import {
  createSessionToken,
  hashPassword,
  requireAdmin,
  requireApprovedGestor,
  requireAuth,
  requireGestor,
  revokeAllGestorSessions,
  revokeSessionToken,
  revokeUserSessions,
  verifyPassword,
  type AuthRequest,
  type ParagemRow,
  type ProfileRow,
} from './src/server/auth.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';

const VALID_VEHICLE_TYPES = new Set([
  'Autocarro',
  'Mini-autocarro',
  'Hiace',
  'Carrinha',
  'Outro',
]);
const VALID_VEHICLE_STATES = new Set(['Ativo', 'Inativo', 'Em manutenção', 'Bloqueado']);

// In-memory brute-force / rate-limit guard for auth & recovery routes
const authFailureBuckets = new Map<string, { count: number; resetAt: number }>();
const AUTH_WINDOW_MS = 15 * 60 * 1000;

function getClientIp(req: Request): string {
  const fwd = String(req.headers['x-forwarded-for'] ?? '')
    .split(',')[0]
    .trim();
  return fwd || req.ip || 'unknown';
}

function checkRateLimit(bucketKey: string, maxAttempts: number): number | null {
  const now = Date.now();
  const entry = authFailureBuckets.get(bucketKey);
  if (!entry) return null;
  if (entry.resetAt <= now) {
    authFailureBuckets.delete(bucketKey);
    return null;
  }
  if (entry.count >= maxAttempts) {
    return Math.max(1, Math.ceil((entry.resetAt - now) / 60_000));
  }
  return null;
}

function recordRateFailure(bucketKey: string): void {
  const now = Date.now();
  const entry = authFailureBuckets.get(bucketKey);
  if (!entry || entry.resetAt <= now) {
    authFailureBuckets.set(bucketKey, { count: 1, resetAt: now + AUTH_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearRateFailures(bucketKey: string): void {
  authFailureBuckets.delete(bucketKey);
}

// Short-lived single-use WebAuthn challenge store (5 minute TTL)
interface WebAuthnChallengeEntry {
  type: 'reg' | 'auth';
  challenge: string;
  rpID: string;
  expectedOrigin: string;
  profileId?: string;
  expiresAt: number;
}
const webAuthnChallenges = new Map<string, WebAuthnChallengeEntry>();
const WEBAUTHN_CHALLENGE_TTL_MS = 5 * 60 * 1000;

function pruneExpiredWebAuthnChallenges(): void {
  const now = Date.now();
  for (const [key, entry] of webAuthnChallenges.entries()) {
    if (entry.expiresAt <= now) {
      webAuthnChallenges.delete(key);
    }
  }
}

function storeWebAuthnChallenge(entry: Omit<WebAuthnChallengeEntry, 'expiresAt'>): string {
  pruneExpiredWebAuthnChallenges();
  const challengeId = `wac_${crypto.randomBytes(16).toString('base64url')}`;
  webAuthnChallenges.set(challengeId, {
    ...entry,
    expiresAt: Date.now() + WEBAUTHN_CHALLENGE_TTL_MS,
  });
  return challengeId;
}

function consumeWebAuthnChallenge(
  challengeId: string,
  expectedType: 'reg' | 'auth',
): WebAuthnChallengeEntry | null {
  pruneExpiredWebAuthnChallenges();
  const entry = webAuthnChallenges.get(challengeId);
  if (!entry) return null;
  webAuthnChallenges.delete(challengeId);
  if (entry.type !== expectedType || entry.expiresAt <= Date.now()) {
    return null;
  }
  return entry;
}

function resolveWebAuthnContext(req: Request): { rpID: string; expectedOrigin: string } | null {
  const hostHeader = String(req.get('host') ?? '').trim();
  const forwardedHost = String(req.headers['x-forwarded-host'] ?? '')
    .split(',')[0]
    .trim();
  const rawOrigin = String(req.headers.origin ?? '').trim();
  const candidate = rawOrigin || `${req.protocol}://${forwardedHost || hostHeader}`;
  try {
    const parsed = new URL(candidate);
    const isSecureOrLocal =
      parsed.protocol === 'https:' ||
      (parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'));
    if (!isSecureOrLocal) return null;

    const allowedHosts = new Set(
      [hostHeader, forwardedHost]
        .filter(Boolean)
        .flatMap((h) => [h, h.split(':')[0]]),
    );
    const matchesHost = allowedHosts.has(parsed.host) || allowedHosts.has(parsed.hostname);
    const proxiedLocalToCloudRun =
      parsed.protocol === 'https:' &&
      parsed.hostname.endsWith('.run.app') &&
      (hostHeader.startsWith('localhost') ||
        hostHeader.startsWith('127.0.0.1') ||
        hostHeader.startsWith('0.0.0.0'));

    if (allowedHosts.size > 0 && !matchesHost && !proxiedLocalToCloudRun) {
      return null;
    }

    return {
      rpID: parsed.hostname,
      expectedOrigin: parsed.origin,
    };
  } catch {
    return null;
  }
}

function parsePasskeyTransports(raw: string | null): AuthenticatorTransport[] | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((t): t is AuthenticatorTransport => typeof t === 'string');
    }
  } catch {
    // ignore malformed transports
  }
  return undefined;
}

async function isAdminBiometric2faRequired(profileId: string): Promise<boolean> {
  const [policyRow, passkeys] = await Promise.all([
    db
      .select({ value: platformSettings.value })
      .from(platformSettings)
      .where(eq(platformSettings.key, 'require_biometric_2fa'))
      .limit(1),
    db
      .select({ id: adminPasskeys.id })
      .from(adminPasskeys)
      .where(eq(adminPasskeys.profileId, profileId))
      .limit(1),
  ]);
  return policyRow[0]?.value === 'true' && passkeys.length > 0;
}

async function createAdminBiometricChallengePayload(
  profile: typeof profiles.$inferSelect,
  ctx: { rpID: string; expectedOrigin: string },
) {
  const passkeys = await db
    .select()
    .from(adminPasskeys)
    .where(eq(adminPasskeys.profileId, profile.id));
  const options = await generateAuthenticationOptions({
    rpID: ctx.rpID,
    userVerification: 'required',
    allowCredentials: passkeys.map((pk) => ({
      id: pk.credentialId,
      transports: parsePasskeyTransports(pk.transports),
    })),
  });
  const challengeId = storeWebAuthnChallenge({
    type: 'auth',
    challenge: options.challenge,
    rpID: ctx.rpID,
    expectedOrigin: ctx.expectedOrigin,
    profileId: profile.id,
  });
  return {
    requiresBiometric: true,
    challengeId,
    options,
    profilePreview: {
      full_name: profile.fullName,
      email: profile.email,
    },
  };
}
const VALID_VOYAGE_STATES = new Set([
  'Programada',
  'Ativa',
  'Em andamento',
  'Concluída',
  'Cancelada',
]);
const VALID_PARAGEM_STATUSES = new Set([
  'PENDING',
  'APPROVED',
  'REJECTED',
  'SUSPENDED',
  'BLOCKED',
]);
const VALID_VALIDATION_RESULTS = new Set([
  'CONFIRMED',
  'NOT_CONFIRMED',
  'NO_ANSWER',
  'REJECTED',
]);

function asyncRoute(
  fn: (req: AuthRequest, res: Response, next: NextFunction) => Promise<void>,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req as AuthRequest, res, next)).catch(next);
  };
}

function normalizePhone(raw: string): string {
  return raw.replace(/[\s\-().]/g, '').trim();
}

function isValidPhone(phone: string): boolean {
  return /^\+?\d{7,15}$/.test(phone);
}

function validateSafeImageDataUrl(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') {
    throw new Error('Formato de fotografia inválido.');
  }
  if (!/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) {
    throw new Error('Apenas imagens PNG, JPG ou WEBP são permitidas.');
  }
  if (value.length > 3_200_000) {
    throw new Error('A fotografia excede o limite máximo de 2 MB.');
  }
  return value;
}

function sanitizeProfile(p: ProfileRow) {
  return {
    id: p.id,
    fullName: p.full_name,
    email: p.email,
    phone: p.phone,
    role: p.role,
    accountStatus: p.account_status,
    createdAt: p.created_at,
  };
}

function sanitizeParagem(p: ParagemRow) {
  return {
    id: p.id,
    gestorId: p.gestor_id,
    nome: p.nome,
    cidadeOrigem: p.cidade_origem ?? 'Bissau',
    cidadeDestino: p.cidade_destino,
    responsavelNome: p.responsavel_nome,
    telefone: p.telefone,
    fotoUrl: p.foto_url,
    status: p.status,
    statusMotivo: p.status_motivo,
    trashedAt: p.trashed_at ?? null,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '4mb' }));

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (
      req.path.startsWith('/api/admin') ||
      req.path.startsWith('/api/paragem') ||
      req.path.startsWith('/api/auth')
    ) {
      res.setHeader('Cache-Control', 'no-store');
    }
    next();
  });

  app.get(
    '/api/health',
    asyncRoute(async (_req, res) => {
      let dbConnected = false;
      try {
        await pool.query('SELECT 1');
        await ensureDbInitialized();
        dbConnected = true;
      } catch (err) {
        console.error('Health check database error:', err);
        dbConnected = false;
      }
      res.json({
        online: dbConnected,
        dbConnected,
        storageReady: dbConnected,
        lastSync: nowIso(),
      });
    }),
  );

  app.get(
    '/api/cities',
    asyncRoute(async (_req, res) => {
      await ensureDbInitialized();
      res.setHeader('Cache-Control', 'no-store');
      res.json({ cities: await getActiveCities() });
    }),
  );

  const mobileQrProbeCache = new Map<string, { ok: boolean; checkedAt: number }>();

  app.get('/api/mobile-qr-info', async (req, res) => {
    const forwardedProto = String(req.headers['x-forwarded-proto'] ?? '')
      .split(',')[0]
      .trim();
    const proto = forwardedProto || req.protocol || 'https';
    const host = req.get('host') ?? 'localhost:3000';
    const fallbackUrl = `${proto}://${host}`;
    const envAppUrl = process.env.APP_URL?.trim().replace(/\/+$/, '');
    const appUrl = envAppUrl && envAppUrl.startsWith('http') ? envAppUrl : fallbackUrl;
    const hasDevHost = appUrl.includes('ais-dev-');
    const sharedUrl = hasDevHost ? appUrl.replace('ais-dev-', 'ais-pre-') : appUrl;

    let sharedIsLive = !hasDevHost;
    if (hasDevHost) {
      const cached = mobileQrProbeCache.get(sharedUrl);
      if (cached && Date.now() - cached.checkedAt < 180_000) {
        sharedIsLive = cached.ok;
      } else {
        try {
          const probe = await fetch(sharedUrl, {
            method: 'HEAD',
            redirect: 'manual',
            signal: AbortSignal.timeout(1000),
          });
          sharedIsLive = probe.status >= 200 && probe.status < 400;
        } catch {
          sharedIsLive = false;
        }
        mobileQrProbeCache.set(sharedUrl, { ok: sharedIsLive, checkedAt: Date.now() });
      }
    }

    res.setHeader('Cache-Control', 'private, max-age=60');
    res.json({
      activeUrl: sharedIsLive ? sharedUrl : appUrl,
      appUrl,
      sharedUrl,
      sharedIsLive,
    });
  });

  // =========================================================================
  // AUTH & REGISTRATION ROUTES
  // =========================================================================

  app.get(
    '/api/admin/setup-status',
    asyncRoute(async (_req, res) => {
      await ensureDbInitialized();
      const envConfigured = Boolean(
        process.env.ADMIN_EMAIL?.trim() && process.env.ADMIN_PASSCODE?.trim(),
      );
      const adminRows = await db
        .select({ id: profiles.id })
        .from(profiles)
        .where(eq(profiles.role, 'ADMIN_MASTER'))
        .limit(1);

      res.json({
        needsBootstrap: !envConfigured && adminRows.length === 0,
      });
    }),
  );

  app.post(
    '/api/admin/bootstrap',
    asyncRoute(async (req, res) => {
      await ensureDbInitialized();
      const envConfigured = Boolean(
        process.env.ADMIN_EMAIL?.trim() && process.env.ADMIN_PASSCODE?.trim(),
      );
      const existingAdmins = await db
        .select({ id: profiles.id })
        .from(profiles)
        .where(eq(profiles.role, 'ADMIN_MASTER'))
        .limit(1);

      if (envConfigured || existingAdmins.length > 0) {
        res.status(409).json({
          error: 'O Administrador Master já se encontra configurado.',
        });
        return;
      }

      const fullName = String(req.body?.fullName ?? '').trim();
      const email = String(req.body?.email ?? '')
        .trim()
        .toLowerCase();
      const password = String(req.body?.password ?? '');
      const confirmPassword = String(req.body?.confirmPassword ?? '');

      if (fullName.length < 3) {
        res.status(400).json({ error: 'Indique o nome completo do Administrador Master.' });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Indique um email válido.' });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: 'A palavra-passe deve ter pelo menos 6 caracteres.' });
        return;
      }
      if (password !== confirmPassword) {
        res.status(400).json({ error: 'As palavras-passe não coincidem.' });
        return;
      }

      const duplicate = await db
        .select({ id: profiles.id })
        .from(profiles)
        .where(sql`LOWER(${profiles.email}) = ${email}`)
        .limit(1);

      if (duplicate.length > 0) {
        res.status(409).json({ error: 'Este email já está em utilização.' });
        return;
      }

      const adminId = newId('adm');
      const now = nowIso();
      const passwordHash = hashPassword(password);

      const [created] = await db
        .insert(profiles)
        .values({
          id: adminId,
          fullName,
          email,
          phone: null,
          passwordHash,
          role: 'ADMIN_MASTER',
          accountStatus: 'ACTIVE',
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      await recordActivityLog({
        actorProfileId: adminId,
        actorName: fullName,
        actorRole: 'ADMIN_MASTER',
        acao: 'CONFIGURACAO_ADMIN_MASTER',
        entidade: 'profiles',
        entidadeId: adminId,
        resultado: 'SUCESSO',
        detalhes: `Conta inicial de Administrador Master criada (${email})`,
      });

      const token = await createSessionToken(created.id);
      res.status(201).json({
        token,
        profile: sanitizeProfile(toSnakeProfile(created)),
      });
    }),
  );

  app.post(
    '/api/auth/login-admin-google',
    asyncRoute(async (req, res) => {
      await ensureDbInitialized();
      const ipKey = `google-ip:${getClientIp(req)}`;
      const blockedMins = checkRateLimit(ipKey, 15);
      if (blockedMins !== null) {
        res.status(429).json({
          error: `Demasiadas tentativas seguidas. Aguarde ${blockedMins} minuto(s) e tente novamente.`,
        });
        return;
      }

      const header = req.headers.authorization;
      const bodyToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
      const idToken =
        header && header.startsWith('Bearer ')
          ? header.slice('Bearer '.length).trim()
          : bodyToken;

      if (!idToken) {
        res.status(400).json({ error: 'Token de autenticação Google em falta.' });
        return;
      }

      let decoded;
      try {
        decoded = await adminAuth.verifyIdToken(idToken);
      } catch {
        recordRateFailure(ipKey);
        res.status(401).json({ error: 'Token Google inválido ou expirado.' });
        return;
      }
      clearRateFailures(ipKey);

      const uid = decoded.uid;
      const email = decoded.email?.trim().toLowerCase() ?? '';
      const displayName = decoded.name?.trim() || 'Administrador Master';

      if (!email) {
        res.status(400).json({ error: 'A conta Google não devolveu um endereço de email.' });
        return;
      }

      let adminRows = await db
        .select()
        .from(profiles)
        .where(
          and(
            eq(profiles.role, 'ADMIN_MASTER'),
            or(eq(profiles.uid, uid), sql`LOWER(${profiles.email}) = ${email}`),
          ),
        )
        .limit(1);

      if (adminRows.length === 0) {
        const anyAdmin = await db
          .select({ id: profiles.id })
          .from(profiles)
          .where(eq(profiles.role, 'ADMIN_MASTER'))
          .limit(1);

        if (anyAdmin.length > 0) {
          res.status(403).json({
            error:
              'Esta conta Google não está autorizada como Administrador Master da plataforma.',
          });
          return;
        }

        // Initial bootstrap via Google Sign-In when no Admin Master exists yet
        const now = nowIso();
        const adminId = newId('adm');
        const [created] = await db
          .insert(profiles)
          .values({
            id: adminId,
            uid,
            fullName: displayName,
            email,
            phone: null,
            passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
            role: 'ADMIN_MASTER',
            accountStatus: 'ACTIVE',
            createdAt: now,
            updatedAt: now,
          })
          .returning();

        await recordActivityLog({
          actorProfileId: adminId,
          actorName: displayName,
          actorRole: 'ADMIN_MASTER',
          acao: 'CONFIGURACAO_ADMIN_MASTER_GOOGLE',
          entidade: 'profiles',
          entidadeId: adminId,
          resultado: 'SUCESSO',
          detalhes: `Conta inicial de Administrador Master ativada via Google (${email})`,
        });

        adminRows = [created];
      } else if (!adminRows[0].uid) {
        const [updated] = await db
          .update(profiles)
          .set({ uid, updatedAt: nowIso() })
          .where(eq(profiles.id, adminRows[0].id))
          .returning();
        adminRows = [updated];
      }

      const profile = adminRows[0];
      if (profile.accountStatus !== 'ACTIVE') {
        res.status(403).json({ error: 'Conta administrativa inativa.' });
        return;
      }

      if (await isAdminBiometric2faRequired(profile.id)) {
        const ctx = resolveWebAuthnContext(req);
        if (!ctx) {
          res.status(400).json({ error: 'Origem inválida para verificação biométrica.' });
          return;
        }
        const challengePayload = await createAdminBiometricChallengePayload(profile, ctx);
        res.json(challengePayload);
        return;
      }

      const token = await createSessionToken(profile.id);
      await recordActivityLog({
        actorProfileId: profile.id,
        actorName: profile.fullName,
        actorRole: profile.role,
        acao: 'LOGIN_ADMIN_GOOGLE',
        entidade: 'profiles',
        entidadeId: profile.id,
        resultado: 'SUCESSO',
        detalhes: `Sessão iniciada com conta Google (${email}).`,
      });

      res.json({
        token,
        profile: sanitizeProfile(toSnakeProfile(profile)),
      });
    }),
  );

  app.post(
    '/api/auth/logout',
    asyncRoute(async (req, res) => {
      const header = req.headers.authorization;
      if (header && header.startsWith('Bearer ')) {
        const token = header.slice('Bearer '.length).trim();
        await revokeSessionToken(token);
      }
      res.json({ ok: true });
    }),
  );

  app.post(
    '/api/auth/register-paragem',
    asyncRoute(async (req, res) => {
      await ensureDbInitialized();
      try {
        const nome = String(req.body?.nome ?? '').trim();
        const cidadeOrigem = String(req.body?.cidadeOrigem ?? '').trim();
        const cidadeDestino = String(req.body?.cidadeDestino ?? '').trim();
        const responsavelNome = String(req.body?.responsavelNome ?? '').trim();
        const telefone = normalizePhone(String(req.body?.telefone ?? ''));
        const password = String(req.body?.password ?? '');
        const confirmPassword = String(req.body?.confirmPassword ?? '');
        const fotoUrl = validateSafeImageDataUrl(req.body?.fotoUrl);

        if (nome.length < 3) {
          res
            .status(400)
            .json({ error: 'O Nome da Paragem é obrigatório (mín. 3 caracteres).' });
          return;
        }
        if (!(await isValidCity(cidadeOrigem))) {
          res.status(400).json({ error: 'Selecione a cidade onde a paragem está localizada.' });
          return;
        }
        if (!(await isValidCity(cidadeDestino))) {
          res.status(400).json({ error: 'Selecione uma Cidade de Destino válida.' });
          return;
        }
        if (cidadeOrigem === cidadeDestino) {
          res.status(400).json({
            error:
              'A cidade de destino deve ser diferente da cidade onde a paragem está localizada.',
          });
          return;
        }
        if (responsavelNome.length < 3) {
          res.status(400).json({ error: 'O Nome do Responsável é obrigatório.' });
          return;
        }
        if (!isValidPhone(telefone)) {
          res
            .status(400)
            .json({ error: 'Indique um Número de Telefone válido (7 a 15 dígitos).' });
          return;
        }
        if (password.length < 6) {
          res.status(400).json({ error: 'A palavra-passe deve ter pelo menos 6 caracteres.' });
          return;
        }
        if (password !== confirmPassword) {
          res.status(400).json({ error: 'A confirmação da palavra-passe não coincide.' });
          return;
        }

        const [dupProfilePhone, dupParagemPhone] = await Promise.all([
          db
            .select({ id: profiles.id })
            .from(profiles)
            .where(eq(profiles.phone, telefone))
            .limit(1),
          db
            .select({ id: paragens.id })
            .from(paragens)
            .where(eq(paragens.telefone, telefone))
            .limit(1),
        ]);

        if (dupProfilePhone.length > 0 || dupParagemPhone.length > 0) {
          res
            .status(409)
            .json({ error: 'Já existe uma paragem registada com este número de telefone.' });
          return;
        }

        const dupNome = await db
          .select({ id: paragens.id })
          .from(paragens)
          .where(
            and(
              sql`LOWER(${paragens.nome}) = LOWER(${nome})`,
              eq(paragens.cidadeOrigem, cidadeOrigem),
              eq(paragens.cidadeDestino, cidadeDestino),
            ),
          )
          .limit(1);

        if (dupNome.length > 0) {
          res.status(409).json({
            error: `Já existe uma paragem "${nome}" registada na rota ${cidadeOrigem} → ${cidadeDestino}.`,
          });
          return;
        }

        const profileId = newId('usr');
        const paragemId = newId('prg');
        const now = nowIso();
        const passwordHash = hashPassword(password);

        const [createdProfile, createdParagem] = await db.transaction(async (tx) => {
          const [prof] = await tx
            .insert(profiles)
            .values({
              id: profileId,
              fullName: responsavelNome,
              email: null,
              phone: telefone,
              passwordHash,
              role: 'GESTOR_PARAGEM',
              accountStatus: 'ACTIVE',
              createdAt: now,
              updatedAt: now,
            })
            .returning();

          const [prg] = await tx
            .insert(paragens)
            .values({
              id: paragemId,
              gestorId: profileId,
              nome,
              cidadeOrigem,
              cidadeDestino,
              responsavelNome,
              telefone,
              fotoUrl,
              status: 'PENDING',
              statusMotivo: null,
              trashedAt: null,
              createdAt: now,
              updatedAt: now,
            })
            .returning();

          await tx.insert(notifications).values({
            id: newId('ntf'),
            recipientProfileId: null,
            paragemId,
            titulo: 'Novo pedido de cadastro de paragem',
            mensagem: `A paragem "${nome}" (${cidadeOrigem} → ${cidadeDestino}), responsável ${responsavelNome} (${telefone}), aguarda validação e aprovação.`,
            tipo: 'NOVO_CADASTRO',
            lida: 0,
            createdAt: now,
          });

          await tx.insert(activityLogs).values({
            id: newId('log'),
            actorProfileId: profileId,
            actorName: responsavelNome,
            actorRole: 'GESTOR_PARAGEM',
            acao: 'CADASTRO_PARAGEM',
            entidade: 'paragens',
            entidadeId: paragemId,
            resultado: 'PENDING',
            detalhes: `Paragem "${nome}" (${cidadeOrigem} → ${cidadeDestino}) registada.`,
            createdAt: now,
          });

          return [prof, prg] as const;
        });

        const token = await createSessionToken(createdProfile.id);

        res.status(201).json({
          token,
          profile: sanitizeProfile(toSnakeProfile(createdProfile)),
          paragem: sanitizeParagem(toSnakeParagem(createdParagem)),
          paragemId,
          status: 'PENDING',
          message:
            'O seu cadastro foi registado com segurança! Não pode lançar nenhuma atividade até à aprovação do Administrador Master.',
        });
      } catch (error) {
        res.status(400).json({
          error: error instanceof Error ? error.message : 'Erro ao processar cadastro.',
        });
      }
    }),
  );

  app.post(
    '/api/auth/login-paragem',
    asyncRoute(async (req, res) => {
      await ensureDbInitialized();
      const rawIdentifier = String(req.body?.identifier ?? '').trim();
      const password = String(req.body?.password ?? '');
      if (!rawIdentifier || !password) {
        res.status(400).json({ error: 'Indique o telefone/email e a palavra-passe.' });
        return;
      }

      const normalizedPhone = normalizePhone(rawIdentifier);
      const lowerEmail = rawIdentifier.toLowerCase();
      const ip = getClientIp(req);
      const idKey = `paragem:${normalizedPhone || lowerEmail}:${ip}`;
      const ipKey = `paragem-ip:${ip}`;

      const waitMins = checkRateLimit(idKey, 5) ?? checkRateLimit(ipKey, 20);
      if (waitMins !== null) {
        await recordActivityLog({
          actorProfileId: null,
          actorName: rawIdentifier,
          actorRole: 'ANONYMOUS',
          acao: 'TENTATIVA_LOGIN_BLOQUEADA',
          entidade: 'profiles',
          entidadeId: normalizedPhone || lowerEmail,
          resultado: 'BLOQUEADO_LIMITE',
          detalhes: `Bloqueio temporário após múltiplas tentativas falhadas (IP ${ip}).`,
        });
        res.status(429).json({
          error: `Muitas tentativas falhadas. Aguarde ${waitMins} minuto(s) para tentar novamente.`,
        });
        return;
      }

      const matchedProfiles = await db
        .select()
        .from(profiles)
        .where(
          and(
            eq(profiles.role, 'GESTOR_PARAGEM'),
            or(eq(profiles.phone, normalizedPhone), sql`LOWER(${profiles.email}) = ${lowerEmail}`),
          ),
        )
        .limit(1);

      const profileRow = matchedProfiles[0];
      if (!profileRow || !verifyPassword(password, profileRow.passwordHash)) {
        recordRateFailure(idKey);
        recordRateFailure(ipKey);
        res.status(401).json({
          error: 'Credenciais inválidas. Verifique o identificador e a palavra-passe.',
        });
        return;
      }

      clearRateFailures(idKey);
      clearRateFailures(ipKey);

      if (profileRow.accountStatus !== 'ACTIVE') {
        res.status(403).json({
          error:
            profileRow.accountStatus === 'BLOCKED'
              ? 'A sua conta encontra-se bloqueada pelo Administrador Master.'
              : 'A sua conta encontra-se suspensa pelo Administrador Master.',
        });
        return;
      }

      const matchedParagens = await db
        .select()
        .from(paragens)
        .where(eq(paragens.gestorId, profileRow.id))
        .limit(1);

      const paragemRow = matchedParagens[0];
      if (!paragemRow) {
        res.status(404).json({ error: 'Nenhuma paragem associada a esta conta.' });
        return;
      }

      if (paragemRow.status === 'BLOCKED') {
        await recordActivityLog({
          actorProfileId: profileRow.id,
          actorName: profileRow.fullName,
          actorRole: profileRow.role,
          acao: 'TENTATIVA_LOGIN_PARAGEM',
          entidade: 'paragens',
          entidadeId: paragemRow.id,
          resultado: 'BLOQUEADO_BLOCKED',
          detalhes: 'Tentativa de entrada enquanto a paragem está bloqueada.',
        });

        res.status(403).json({
          error: 'A sua paragem foi bloqueada pelo Administrador Master.',
          paragemStatus: paragemRow.status,
          paragemNome: paragemRow.nome,
          statusMotivo: paragemRow.statusMotivo,
        });
        return;
      }

      const token = await createSessionToken(profileRow.id);

      await recordActivityLog({
        actorProfileId: profileRow.id,
        actorName: profileRow.fullName,
        actorRole: profileRow.role,
        acao: paragemRow.status === 'APPROVED' ? 'LOGIN_PARAGEM' : 'LOGIN_PARAGEM_CONGELADO',
        entidade: 'profiles',
        entidadeId: profileRow.id,
        resultado: paragemRow.status,
        detalhes: `Sessão iniciada para a paragem "${paragemRow.nome}" (estado: ${paragemRow.status}).`,
      });

      res.json({
        token,
        profile: sanitizeProfile(toSnakeProfile(profileRow)),
        paragem: sanitizeParagem(toSnakeParagem(paragemRow)),
      });
    }),
  );

  app.post(
    '/api/auth/login-admin',
    asyncRoute(async (req, res) => {
      await ensureDbInitialized();
      const email = String(req.body?.email ?? '')
        .trim()
        .toLowerCase();
      const password = String(req.body?.password ?? '');
      if (!email || !password) {
        res.status(400).json({ error: 'Indique o email e a palavra-passe.' });
        return;
      }

      const ip = getClientIp(req);
      const idKey = `admin:${email}:${ip}`;
      const ipKey = `admin-ip:${ip}`;
      const waitMins = checkRateLimit(idKey, 5) ?? checkRateLimit(ipKey, 15);
      if (waitMins !== null) {
        await recordActivityLog({
          actorProfileId: null,
          actorName: email,
          actorRole: 'ANONYMOUS',
          acao: 'TENTATIVA_LOGIN_ADMIN_BLOQUEADA',
          entidade: 'profiles',
          entidadeId: email,
          resultado: 'BLOQUEADO_LIMITE',
          detalhes: `Tentativa repetida de login administrativo bloqueada (IP ${ip}).`,
        });
        res.status(429).json({
          error: `Muitas tentativas inválidas. Aguarde ${waitMins} minuto(s) e tente novamente.`,
        });
        return;
      }

      const matched = await db
        .select()
        .from(profiles)
        .where(
          and(eq(profiles.role, 'ADMIN_MASTER'), sql`LOWER(${profiles.email}) = ${email}`),
        )
        .limit(1);

      const profileRow = matched[0];
      if (!profileRow || !verifyPassword(password, profileRow.passwordHash)) {
        recordRateFailure(idKey);
        recordRateFailure(ipKey);
        await recordActivityLog({
          actorProfileId: null,
          actorName: email,
          actorRole: 'ANONYMOUS',
          acao: 'FALHA_LOGIN_ADMIN',
          entidade: 'profiles',
          entidadeId: email,
          resultado: 'REJEITADO',
          detalhes: `Tentativa de entrada administrativa falhada (IP ${ip}).`,
        });
        res.status(401).json({ error: 'Credenciais administrativas inválidas.' });
        return;
      }

      clearRateFailures(idKey);
      clearRateFailures(ipKey);

      if (profileRow.accountStatus !== 'ACTIVE') {
        res.status(403).json({ error: 'Conta administrativa inativa.' });
        return;
      }

      if (await isAdminBiometric2faRequired(profileRow.id)) {
        const ctx = resolveWebAuthnContext(req);
        if (!ctx) {
          res.status(400).json({ error: 'Origem inválida para verificação biométrica.' });
          return;
        }
        const challengePayload = await createAdminBiometricChallengePayload(profileRow, ctx);
        res.json(challengePayload);
        return;
      }

      const token = await createSessionToken(profileRow.id);

      await recordActivityLog({
        actorProfileId: profileRow.id,
        actorName: profileRow.fullName,
        actorRole: profileRow.role,
        acao: 'LOGIN_ADMIN',
        entidade: 'profiles',
        entidadeId: profileRow.id,
        resultado: 'SUCESSO',
        detalhes: 'Sessão iniciada no painel Administrador Master.',
      });

      res.json({
        token,
        profile: sanitizeProfile(toSnakeProfile(profileRow)),
      });
    }),
  );

  app.post(
    '/api/auth/login-admin-biometric/start',
    asyncRoute(async (req, res) => {
      await ensureDbInitialized();
      const ip = getClientIp(req);
      const waitMins = checkRateLimit(`bio-start:${ip}`, 15);
      if (waitMins !== null) {
        res.status(429).json({
          error: `Demasiadas tentativas seguidas. Aguarde ${waitMins} minuto(s).`,
        });
        return;
      }

      const ctx = resolveWebAuthnContext(req);
      if (!ctx) {
        res.status(400).json({ error: 'Origem inválida para autenticação biométrica.' });
        return;
      }

      const emailFilter = String(req.body?.email ?? '')
        .trim()
        .toLowerCase();

      const rows = await db
        .select({ passkey: adminPasskeys, profile: profiles })
        .from(adminPasskeys)
        .innerJoin(profiles, eq(profiles.id, adminPasskeys.profileId))
        .where(
          and(
            eq(profiles.role, 'ADMIN_MASTER'),
            eq(profiles.accountStatus, 'ACTIVE'),
            emailFilter ? sql`LOWER(${profiles.email}) = ${emailFilter}` : sql`TRUE`,
          ),
        );

      if (rows.length === 0) {
        res.status(404).json({
          error:
            'Nenhuma impressão digital registada ainda. Entre com Google ou palavra-passe e registe nas Definições.',
        });
        return;
      }

      const options = await generateAuthenticationOptions({
        rpID: ctx.rpID,
        userVerification: 'required',
        allowCredentials: rows.map((r) => ({
          id: r.passkey.credentialId,
          transports: parsePasskeyTransports(r.passkey.transports),
        })),
      });

      const challengeId = storeWebAuthnChallenge({
        type: 'auth',
        challenge: options.challenge,
        rpID: ctx.rpID,
        expectedOrigin: ctx.expectedOrigin,
      });

      res.json({ challengeId, options });
    }),
  );

  app.post(
    '/api/auth/login-admin-biometric/finish',
    asyncRoute(async (req, res) => {
      await ensureDbInitialized();
      const ip = getClientIp(req);
      const ipKey = `bio-finish:${ip}`;
      const waitMins = checkRateLimit(ipKey, 10);
      if (waitMins !== null) {
        res.status(429).json({
          error: `Demasiadas tentativas biométricas inválidas. Aguarde ${waitMins} minuto(s).`,
        });
        return;
      }

      const challengeId = String(req.body?.challengeId ?? '').trim();
      const response = req.body?.response;
      if (!challengeId || !response || typeof response !== 'object' || typeof response.id !== 'string') {
        recordRateFailure(ipKey);
        res.status(400).json({ error: 'Resposta biométrica incompleta.' });
        return;
      }

      const entry = consumeWebAuthnChallenge(challengeId, 'auth');
      if (!entry) {
        recordRateFailure(ipKey);
        res.status(400).json({ error: 'Desafio biométrico expirado ou inválido. Tente novamente.' });
        return;
      }

      const matched = await db
        .select({ passkey: adminPasskeys, profile: profiles })
        .from(adminPasskeys)
        .innerJoin(profiles, eq(profiles.id, adminPasskeys.profileId))
        .where(eq(adminPasskeys.credentialId, response.id))
        .limit(1);

      const match = matched[0];
      if (
        !match ||
        match.profile.role !== 'ADMIN_MASTER' ||
        match.profile.accountStatus !== 'ACTIVE' ||
        (entry.profileId && match.profile.id !== entry.profileId)
      ) {
        recordRateFailure(ipKey);
        await recordActivityLog({
          actorProfileId: null,
          actorName: 'Desconhecido',
          actorRole: 'ANONYMOUS',
          acao: 'FALHA_LOGIN_BIOMETRIA_ADMIN',
          entidade: 'admin_passkeys',
          entidadeId: String(response.id).slice(0, 32),
          resultado: 'REJEITADO',
          detalhes: `Tentativa biométrica rejeitada (IP ${ip}).`,
        });
        res.status(401).json({ error: 'Impressão digital não reconhecida para este administrador.' });
        return;
      }

      let verification;
      try {
        verification = await verifyAuthenticationResponse({
          response,
          expectedChallenge: entry.challenge,
          expectedOrigin: entry.expectedOrigin,
          expectedRPID: entry.rpID,
          credential: {
            id: match.passkey.credentialId,
            publicKey: new Uint8Array(Buffer.from(match.passkey.publicKey, 'base64url')),
            counter: match.passkey.counter,
            transports: parsePasskeyTransports(match.passkey.transports),
          },
          requireUserVerification: true,
        });
      } catch (err) {
        recordRateFailure(ipKey);
        await recordActivityLog({
          actorProfileId: match.profile.id,
          actorName: match.profile.fullName,
          actorRole: match.profile.role,
          acao: 'FALHA_LOGIN_BIOMETRIA_ADMIN',
          entidade: 'admin_passkeys',
          entidadeId: match.passkey.id,
          resultado: 'REJEITADO',
          detalhes: `Assinatura biométrica inválida (${err instanceof Error ? err.message : 'erro'}).`,
        });
        res.status(401).json({ error: 'Verificação biométrica inválida ou recusada.' });
        return;
      }

      if (!verification.verified) {
        recordRateFailure(ipKey);
        res.status(401).json({ error: 'Não foi possível validar a impressão digital.' });
        return;
      }

      clearRateFailures(ipKey);

      const now = nowIso();
      await db
        .update(adminPasskeys)
        .set({
          counter: verification.authenticationInfo.newCounter,
          lastUsedAt: now,
        })
        .where(eq(adminPasskeys.id, match.passkey.id));

      const token = await createSessionToken(match.profile.id);
      await recordActivityLog({
        actorProfileId: match.profile.id,
        actorName: match.profile.fullName,
        actorRole: match.profile.role,
        acao: 'LOGIN_ADMIN_BIOMETRIA',
        entidade: 'admin_passkeys',
        entidadeId: match.passkey.id,
        resultado: 'SUCESSO',
        detalhes: `Sessão iniciada via biometria nativa (${match.passkey.deviceName}).`,
      });

      res.json({
        token,
        profile: sanitizeProfile(toSnakeProfile(match.profile)),
      });
    }),
  );

  app.post(
    '/api/auth/recover-password',
    asyncRoute(async (req, res) => {
      await ensureDbInitialized();
      const rawIdentifier = String(req.body?.identifier ?? '').trim();
      if (!rawIdentifier) {
        res.status(400).json({ error: 'Indique o telefone ou email associado à paragem.' });
        return;
      }

      const ip = getClientIp(req);
      const recKey = `recover:${ip}`;
      const waitMins = checkRateLimit(recKey, 6);
      if (waitMins !== null) {
        res.status(429).json({
          error: `Demasiados pedidos de recuperação. Aguarde ${waitMins} minuto(s).`,
        });
        return;
      }
      recordRateFailure(recKey);

      const normalizedPhone = normalizePhone(rawIdentifier);
      const lowerEmail = rawIdentifier.toLowerCase();
      const matched = await db
        .select()
        .from(profiles)
        .where(
          and(
            eq(profiles.role, 'GESTOR_PARAGEM'),
            or(eq(profiles.phone, normalizedPhone), sql`LOWER(${profiles.email}) = ${lowerEmail}`),
          ),
        )
        .limit(1);

      const profileRow = matched[0];
      if (profileRow) {
        const code = String(crypto.randomInt(100000, 999999));
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
        await db.insert(passwordResets).values({
          id: newId('rst'),
          profileId: profileRow.id,
          codeHash: hashPassword(code),
          expiresAt,
          used: 0,
          createdAt: nowIso(),
        });

        const paragemRows = await db
          .select({ id: paragens.id, nome: paragens.nome })
          .from(paragens)
          .where(eq(paragens.gestorId, profileRow.id))
          .limit(1);
        const paragemRow = paragemRows[0];

        await createNotification({
          recipientProfileId: null,
          paragemId: paragemRow?.id ?? null,
          titulo: 'Pedido de recuperação de palavra-passe',
          mensagem: `O responsável ${profileRow.fullName} (${profileRow.phone ?? profileRow.email}) solicitou recuperação de palavra-passe${paragemRow ? ` para "${paragemRow.nome}"` : ''}.`,
          tipo: 'RECUPERACAO_SENHA',
        });

        await recordActivityLog({
          actorProfileId: profileRow.id,
          actorName: profileRow.fullName,
          actorRole: profileRow.role,
          acao: 'PEDIDO_RECUPERACAO_SENHA',
          entidade: 'profiles',
          entidadeId: profileRow.id,
          resultado: 'REGISTADO',
          detalhes: 'Pedido de recuperação enviado para verificação administrativa.',
        });
      }

      res.json({
        message:
          'Se existir uma conta associada a este identificador, o pedido de recuperação foi registado. A equipa Guiné-Go confirmará a identidade pelo telefone registado.',
      });
    }),
  );

  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
    res.json({
      profile: sanitizeProfile(req.profile!),
      paragem: req.paragem ? sanitizeParagem(req.paragem) : null,
    });
  });

  // =========================================================================
  // ÁREA A — PARAGEM ROUTES
  // =========================================================================

  app.get(
    '/api/paragem/dashboard',
    requireAuth,
    requireGestor,
    asyncRoute(async (req, res) => {
      const paragemId = req.paragem!.id;
      const profileId = req.profile!.id;

      const [
        totalVehRow,
        activeVehRow,
        schedVoyRow,
        activeVoyRow,
        upcomingRows,
        unreadNotifRow,
        recentNotifRows,
      ] = await Promise.all([
        db
          .select({ count: sql<number>`COUNT(*)::int` })
          .from(vehicules)
          .where(eq(vehicules.paragemId, paragemId)),
        db
          .select({ count: sql<number>`COUNT(*)::int` })
          .from(vehicules)
          .where(and(eq(vehicules.paragemId, paragemId), eq(vehicules.estado, 'Ativo'))),
        db
          .select({ count: sql<number>`COUNT(*)::int` })
          .from(voyages)
          .where(and(eq(voyages.paragemId, paragemId), eq(voyages.estado, 'Programada'))),
        db
          .select({ count: sql<number>`COUNT(*)::int` })
          .from(voyages)
          .where(
            and(
              eq(voyages.paragemId, paragemId),
              inArray(voyages.estado, ['Ativa', 'Em andamento']),
            ),
          ),
        db
          .select({
            voyage: voyages,
            matricula: vehicules.matricula,
            marca: vehicules.marca,
            modelo: vehicules.modelo,
            tipo: vehicules.tipo,
          })
          .from(voyages)
          .innerJoin(vehicules, eq(vehicules.id, voyages.vehicleId))
          .where(
            and(
              eq(voyages.paragemId, paragemId),
              inArray(voyages.estado, ['Programada', 'Ativa', 'Em andamento']),
            ),
          )
          .orderBy(asc(voyages.dataPartida), asc(voyages.horaPartida))
          .limit(6),
        db
          .select({ count: sql<number>`COUNT(*)::int` })
          .from(notifications)
          .where(
            and(
              or(
                eq(notifications.paragemId, paragemId),
                eq(notifications.recipientProfileId, profileId),
              ),
              eq(notifications.lida, 0),
            ),
          ),
        db
          .select()
          .from(notifications)
          .where(
            or(
              eq(notifications.paragemId, paragemId),
              eq(notifications.recipientProfileId, profileId),
            ),
          )
          .orderBy(desc(notifications.createdAt))
          .limit(5),
      ]);

      res.json({
        paragem: sanitizeParagem(req.paragem!),
        metrics: {
          totalVehicles: totalVehRow[0]?.count ?? 0,
          activeVehicles: activeVehRow[0]?.count ?? 0,
          scheduledVoyages: schedVoyRow[0]?.count ?? 0,
          activeVoyages: activeVoyRow[0]?.count ?? 0,
          unreadNotifications: unreadNotifRow[0]?.count ?? 0,
        },
        upcomingDepartures: upcomingRows.map((r) => ({
          ...toSnakeVoyage(r.voyage),
          matricula: r.matricula,
          marca: r.marca,
          modelo: r.modelo,
          tipo: r.tipo,
        })),
        recentNotifications: recentNotifRows.map(toSnakeNotification),
      });
    }),
  );

  app.put(
    '/api/paragem/me',
    requireAuth,
    requireApprovedGestor,
    asyncRoute(async (req, res) => {
      try {
        const nome = String(req.body?.nome ?? req.paragem!.nome).trim();
        const cidadeOrigem = String(req.body?.cidadeOrigem ?? req.paragem!.cidade_origem).trim();
        const cidadeDestino = String(req.body?.cidadeDestino ?? req.paragem!.cidade_destino).trim();
        const responsavelNome = String(
          req.body?.responsavelNome ?? req.paragem!.responsavel_nome,
        ).trim();
        const fotoUrl =
          req.body?.fotoUrl === undefined
            ? req.paragem!.foto_url
            : validateSafeImageDataUrl(req.body.fotoUrl);

        if (nome.length < 3) {
          res.status(400).json({ error: 'Nome da paragem inválido.' });
          return;
        }
        if (!(await isValidCity(cidadeOrigem)) || !(await isValidCity(cidadeDestino))) {
          res.status(400).json({ error: 'Cidade de origem ou destino inválida.' });
          return;
        }
        if (cidadeOrigem === cidadeDestino) {
          res.status(400).json({
            error: 'A cidade de destino deve ser diferente da cidade de localização.',
          });
          return;
        }
        if (responsavelNome.length < 3) {
          res.status(400).json({ error: 'Nome do responsável inválido.' });
          return;
        }

        const now = nowIso();
        const updatedParagem = await db.transaction(async (tx) => {
          const [p] = await tx
            .update(paragens)
            .set({
              nome,
              cidadeOrigem,
              cidadeDestino,
              responsavelNome,
              fotoUrl,
              updatedAt: now,
            })
            .where(eq(paragens.id, req.paragem!.id))
            .returning();

          await tx
            .update(profiles)
            .set({ fullName: responsavelNome, updatedAt: now })
            .where(eq(profiles.id, req.profile!.id));

          await tx.insert(activityLogs).values({
            id: newId('log'),
            actorProfileId: req.profile!.id,
            actorName: responsavelNome,
            actorRole: req.profile!.role,
            acao: 'ATUALIZAR_PARAGEM',
            entidade: 'paragens',
            entidadeId: req.paragem!.id,
            resultado: 'SUCESSO',
            detalhes: `Dados da paragem "${nome}" atualizados pelo gestor.`,
            createdAt: now,
          });

          return p;
        });

        res.json({ paragem: sanitizeParagem(toSnakeParagem(updatedParagem)) });
      } catch (error) {
        res.status(400).json({
          error: error instanceof Error ? error.message : 'Erro ao atualizar paragem.',
        });
      }
    }),
  );

  app.put(
    '/api/paragem/profile',
    requireAuth,
    requireApprovedGestor,
    asyncRoute(async (req, res) => {
      const fullName = String(req.body?.fullName ?? req.profile!.full_name).trim();
      const emailRaw = String(req.body?.email ?? '')
        .trim()
        .toLowerCase();
      const email = emailRaw === '' ? null : emailRaw;
      const currentPassword = String(req.body?.currentPassword ?? '');
      const newPassword = String(req.body?.newPassword ?? '');

      if (fullName.length < 3) {
        res.status(400).json({ error: 'O nome completo deve ter pelo menos 3 caracteres.' });
        return;
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Email inválido.' });
        return;
      }

      if (email) {
        const dupEmail = await db
          .select({ id: profiles.id })
          .from(profiles)
          .where(and(sql`LOWER(${profiles.email}) = ${email}`, ne(profiles.id, req.profile!.id)))
          .limit(1);
        if (dupEmail.length > 0) {
          res.status(409).json({ error: 'Este email já está associado a outra conta.' });
          return;
        }
      }

      let nextPasswordHash = req.profile!.password_hash;
      if (newPassword) {
        if (!currentPassword || !verifyPassword(currentPassword, req.profile!.password_hash)) {
          res.status(400).json({ error: 'A palavra-passe atual está incorreta.' });
          return;
        }
        if (newPassword.length < 6) {
          res
            .status(400)
            .json({ error: 'A nova palavra-passe deve ter pelo menos 6 caracteres.' });
          return;
        }
        nextPasswordHash = hashPassword(newPassword);
      }

      const now = nowIso();
      const updatedProfile = await db.transaction(async (tx) => {
        const [prof] = await tx
          .update(profiles)
          .set({
            fullName,
            email,
            passwordHash: nextPasswordHash,
            updatedAt: now,
          })
          .where(eq(profiles.id, req.profile!.id))
          .returning();

        await tx
          .update(paragens)
          .set({ responsavelNome: fullName, updatedAt: now })
          .where(eq(paragens.id, req.paragem!.id));

        await tx.insert(activityLogs).values({
          id: newId('log'),
          actorProfileId: req.profile!.id,
          actorName: fullName,
          actorRole: req.profile!.role,
          acao: 'ATUALIZAR_PERFIL',
          entidade: 'profiles',
          entidadeId: req.profile!.id,
          resultado: 'SUCESSO',
          detalhes: newPassword
            ? 'Perfil e palavra-passe atualizados.'
            : 'Dados do perfil atualizados.',
          createdAt: now,
        });

        return prof;
      });

      res.json({ profile: sanitizeProfile(toSnakeProfile(updatedProfile)) });
    }),
  );

  // --- Vehicles ---
  app.get(
    '/api/paragem/vehicles',
    requireAuth,
    requireGestor,
    asyncRoute(async (req, res) => {
      const rows = await db
        .select()
        .from(vehicules)
        .where(eq(vehicules.paragemId, req.paragem!.id))
        .orderBy(desc(vehicules.createdAt));
      res.json({ vehicles: rows.map(toSnakeVehicle) });
    }),
  );

  app.post(
    '/api/paragem/vehicles',
    requireAuth,
    requireApprovedGestor,
    asyncRoute(async (req, res) => {
      try {
        const matricula = String(req.body?.matricula ?? '')
          .trim()
          .toUpperCase();
        const marca = String(req.body?.marca ?? '').trim();
        const modelo = String(req.body?.modelo ?? '').trim();
        const tipo = String(req.body?.tipo ?? '').trim();
        const capacidade = Number(req.body?.capacidade);
        const estado = String(req.body?.estado ?? 'Ativo').trim();
        const fotoUrl = validateSafeImageDataUrl(req.body?.fotoUrl);

        if (matricula.length < 3) {
          res.status(400).json({ error: 'A matrícula é obrigatória.' });
          return;
        }
        if (!marca || !modelo) {
          res.status(400).json({ error: 'Marca e modelo são obrigatórios.' });
          return;
        }
        if (!VALID_VEHICLE_TYPES.has(tipo)) {
          res.status(400).json({ error: 'Tipo de veículo inválido.' });
          return;
        }
        if (!Number.isInteger(capacidade) || capacidade < 1 || capacidade > 120) {
          res
            .status(400)
            .json({ error: 'A capacidade deve ser um número inteiro entre 1 e 120.' });
          return;
        }
        if (!VALID_VEHICLE_STATES.has(estado)) {
          res.status(400).json({ error: 'Estado do veículo inválido.' });
          return;
        }

        const dupPlate = await db
          .select({ id: vehicules.id })
          .from(vehicules)
          .where(sql`UPPER(${vehicules.matricula}) = ${matricula}`)
          .limit(1);
        if (dupPlate.length > 0) {
          res
            .status(409)
            .json({ error: `A matrícula ${matricula} já se encontra registada no sistema.` });
          return;
        }

        const id = newId('veh');
        const now = nowIso();
        const [created] = await db
          .insert(vehicules)
          .values({
            id,
            paragemId: req.paragem!.id,
            matricula,
            marca,
            modelo,
            tipo,
            capacidade,
            fotoUrl,
            estado,
            createdAt: now,
            updatedAt: now,
          })
          .returning();

        await recordActivityLog({
          actorProfileId: req.profile!.id,
          actorName: req.profile!.full_name,
          actorRole: req.profile!.role,
          acao: 'CADASTRAR_VEICULO',
          entidade: 'vehicules',
          entidadeId: id,
          resultado: 'SUCESSO',
          detalhes: `Veículo ${matricula} (${marca} ${modelo}, ${capacidade} lugares) registado.`,
        });

        res.status(201).json({ vehicle: toSnakeVehicle(created) });
      } catch (error) {
        res.status(400).json({
          error: error instanceof Error ? error.message : 'Erro ao cadastrar veículo.',
        });
      }
    }),
  );

  app.put(
    '/api/paragem/vehicles/:id',
    requireAuth,
    requireApprovedGestor,
    asyncRoute(async (req, res) => {
      try {
        const vehicleId = String(req.params.id);
        const existingRows = await db
          .select()
          .from(vehicules)
          .where(and(eq(vehicules.id, vehicleId), eq(vehicules.paragemId, req.paragem!.id)))
          .limit(1);

        const existing = existingRows[0];
        if (!existing) {
          res.status(404).json({ error: 'Veículo não encontrado na sua paragem.' });
          return;
        }
        if (existing.estado === 'Bloqueado') {
          res.status(403).json({
            error:
              'Este veículo foi bloqueado pelo Administrador Master e não pode ser editado nem reativado pela paragem.',
          });
          return;
        }

        const matricula = String(req.body?.matricula ?? existing.matricula)
          .trim()
          .toUpperCase();
        const marca = String(req.body?.marca ?? existing.marca).trim();
        const modelo = String(req.body?.modelo ?? existing.modelo).trim();
        const tipo = String(req.body?.tipo ?? existing.tipo).trim();
        const capacidade = Number(req.body?.capacidade ?? existing.capacidade);
        const estado = String(req.body?.estado ?? existing.estado).trim();
        const fotoUrl =
          req.body?.fotoUrl === undefined
            ? existing.fotoUrl
            : validateSafeImageDataUrl(req.body.fotoUrl);

        if (estado === 'Bloqueado') {
          res.status(403).json({
            error: 'Apenas o Administrador Master pode colocar um veículo no estado Bloqueado.',
          });
          return;
        }
        if (matricula.length < 3 || !marca || !modelo) {
          res.status(400).json({ error: 'Matrícula, marca e modelo são obrigatórios.' });
          return;
        }
        if (!VALID_VEHICLE_TYPES.has(tipo) || !VALID_VEHICLE_STATES.has(estado)) {
          res.status(400).json({ error: 'Tipo ou estado do veículo inválido.' });
          return;
        }
        if (!Number.isInteger(capacidade) || capacidade < 1 || capacidade > 120) {
          res.status(400).json({ error: 'Capacidade inválida.' });
          return;
        }

        const activeVoyages = await db
          .select({
            id: voyages.id,
            capacidadeTotal: voyages.capacidadeTotal,
            estado: voyages.estado,
          })
          .from(voyages)
          .where(
            and(
              eq(voyages.vehicleId, vehicleId),
              inArray(voyages.estado, ['Programada', 'Ativa', 'Em andamento']),
            ),
          );

        if (activeVoyages.length > 0 && estado !== 'Ativo') {
          res.status(409).json({
            error: `Este veículo tem ${activeVoyages.length} viagem(ns) programada(s) ou em andamento. Conclua ou cancele essas viagens antes de mudar o estado para "${estado}".`,
          });
          return;
        }

        const maxVoyageCap = activeVoyages.reduce(
          (max, item) => Math.max(max, item.capacidadeTotal),
          0,
        );
        if (capacidade < maxVoyageCap) {
          res.status(409).json({
            error: `Não é possível reduzir a capacidade para ${capacidade} lugares porque existe uma viagem ativa com lotação de ${maxVoyageCap} lugares.`,
          });
          return;
        }

        const dupPlate = await db
          .select({ id: vehicules.id })
          .from(vehicules)
          .where(and(sql`UPPER(${vehicules.matricula}) = ${matricula}`, ne(vehicules.id, vehicleId)))
          .limit(1);
        if (dupPlate.length > 0) {
          res
            .status(409)
            .json({ error: `A matrícula ${matricula} já pertence a outro veículo.` });
          return;
        }

        const now = nowIso();
        const [updated] = await db
          .update(vehicules)
          .set({
            matricula,
            marca,
            modelo,
            tipo,
            capacidade,
            fotoUrl,
            estado,
            updatedAt: now,
          })
          .where(and(eq(vehicules.id, vehicleId), eq(vehicules.paragemId, req.paragem!.id)))
          .returning();

        await recordActivityLog({
          actorProfileId: req.profile!.id,
          actorName: req.profile!.full_name,
          actorRole: req.profile!.role,
          acao: 'EDITAR_VEICULO',
          entidade: 'vehicules',
          entidadeId: vehicleId,
          resultado: 'SUCESSO',
          detalhes: `Veículo ${matricula} atualizado (estado: ${estado}).`,
        });

        res.json({ vehicle: toSnakeVehicle(updated) });
      } catch (error) {
        res.status(400).json({
          error: error instanceof Error ? error.message : 'Erro ao atualizar veículo.',
        });
      }
    }),
  );

  app.patch(
    '/api/paragem/vehicles/:id/deactivate',
    requireAuth,
    requireApprovedGestor,
    asyncRoute(async (req, res) => {
      const vehicleId = String(req.params.id);
      const existingRows = await db
        .select()
        .from(vehicules)
        .where(and(eq(vehicules.id, vehicleId), eq(vehicules.paragemId, req.paragem!.id)))
        .limit(1);

      const existing = existingRows[0];
      if (!existing) {
        res.status(404).json({ error: 'Veículo não encontrado na sua paragem.' });
        return;
      }
      if (existing.estado === 'Bloqueado') {
        res.status(403).json({
          error: 'Este veículo encontra-se bloqueado pelo Administrador Master.',
        });
        return;
      }

      const activeVoyages = await db
        .select({ id: voyages.id })
        .from(voyages)
        .where(
          and(
            eq(voyages.vehicleId, vehicleId),
            inArray(voyages.estado, ['Programada', 'Ativa', 'Em andamento']),
          ),
        );
      if (activeVoyages.length > 0) {
        res.status(409).json({
          error: `Não pode desativar ${existing.matricula} enquanto tiver ${activeVoyages.length} viagem(ns) programada(s) ou em andamento.`,
        });
        return;
      }

      const [updated] = await db
        .update(vehicules)
        .set({ estado: 'Inativo', updatedAt: nowIso() })
        .where(and(eq(vehicules.id, vehicleId), eq(vehicules.paragemId, req.paragem!.id)))
        .returning();

      await recordActivityLog({
        actorProfileId: req.profile!.id,
        actorName: req.profile!.full_name,
        actorRole: req.profile!.role,
        acao: 'DESATIVAR_VEICULO',
        entidade: 'vehicules',
        entidadeId: vehicleId,
        resultado: 'SUCESSO',
        detalhes: `Veículo ${existing.matricula} marcado como Inativo.`,
      });

      res.json({ vehicle: toSnakeVehicle(updated) });
    }),
  );

  app.get(
    '/api/paragem/vehicles/:id/history',
    requireAuth,
    requireGestor,
    asyncRoute(async (req, res) => {
      const vehicleId = String(req.params.id);
      const vehicleRows = await db
        .select()
        .from(vehicules)
        .where(and(eq(vehicules.id, vehicleId), eq(vehicules.paragemId, req.paragem!.id)))
        .limit(1);

      if (vehicleRows.length === 0) {
        res.status(404).json({ error: 'Veículo não encontrado.' });
        return;
      }

      const [voyageRows, logRows] = await Promise.all([
        db
          .select()
          .from(voyages)
          .where(and(eq(voyages.vehicleId, vehicleId), eq(voyages.paragemId, req.paragem!.id)))
          .orderBy(desc(voyages.dataPartida), desc(voyages.horaPartida)),
        db
          .select()
          .from(activityLogs)
          .where(and(eq(activityLogs.entidade, 'vehicules'), eq(activityLogs.entidadeId, vehicleId)))
          .orderBy(desc(activityLogs.createdAt)),
      ]);

      res.json({
        vehicle: toSnakeVehicle(vehicleRows[0]),
        voyages: voyageRows.map(toSnakeVoyage),
        logs: logRows.map(toSnakeLog),
      });
    }),
  );

  // --- Voyages ---
  app.get(
    '/api/paragem/voyages',
    requireAuth,
    requireGestor,
    asyncRoute(async (req, res) => {
      const rows = await db
        .select({
          voyage: voyages,
          matricula: vehicules.matricula,
          marca: vehicules.marca,
          modelo: vehicules.modelo,
          tipo: vehicules.tipo,
        })
        .from(voyages)
        .innerJoin(vehicules, eq(vehicules.id, voyages.vehicleId))
        .where(eq(voyages.paragemId, req.paragem!.id))
        .orderBy(desc(voyages.dataPartida), desc(voyages.horaPartida));

      res.json({
        voyages: rows.map((r) => ({
          ...toSnakeVoyage(r.voyage),
          matricula: r.matricula,
          marca: r.marca,
          modelo: r.modelo,
          tipo: r.tipo,
        })),
      });
    }),
  );

  app.post(
    '/api/paragem/voyages',
    requireAuth,
    requireApprovedGestor,
    asyncRoute(async (req, res) => {
      const vehicleId = String(req.body?.vehicleId ?? '').trim();
      const cidadeDestino = String(req.body?.cidadeDestino ?? '').trim();
      const dataPartida = String(req.body?.dataPartida ?? '').trim();
      const horaPartida = String(req.body?.horaPartida ?? '').trim();
      const capacidadeTotal = Number(req.body?.capacidadeTotal);
      const lugaresDisponiveis = Number(req.body?.lugaresDisponiveis);
      const observacoes = String(req.body?.observacoes ?? '').trim();
      const estado = String(req.body?.estado ?? 'Programada').trim();

      if (!vehicleId || !(await isValidCity(cidadeDestino))) {
        res.status(400).json({ error: 'Selecione um veículo e uma cidade de destino válida.' });
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dataPartida) || !/^\d{2}:\d{2}$/.test(horaPartida)) {
        res.status(400).json({ error: 'Indique data (AAAA-MM-DD) e hora (HH:MM) válidas.' });
        return;
      }
      if (!VALID_VOYAGE_STATES.has(estado)) {
        res.status(400).json({ error: 'Estado de viagem inválido.' });
        return;
      }

      const vehicleRows = await db
        .select()
        .from(vehicules)
        .where(and(eq(vehicules.id, vehicleId), eq(vehicules.paragemId, req.paragem!.id)))
        .limit(1);

      const vehicle = vehicleRows[0];
      if (!vehicle) {
        res.status(404).json({ error: 'Veículo não encontrado na sua paragem.' });
        return;
      }
      if (vehicle.estado !== 'Ativo') {
        res.status(400).json({
          error: `O veículo ${vehicle.matricula} está "${vehicle.estado}" e não pode ser alocado a viagens.`,
        });
        return;
      }
      if (
        !Number.isInteger(capacidadeTotal) ||
        capacidadeTotal < 1 ||
        capacidadeTotal > vehicle.capacidade
      ) {
        res.status(400).json({
          error: `A capacidade total deve ser entre 1 e ${vehicle.capacidade} (capacidade do veículo).`,
        });
        return;
      }
      if (
        !Number.isInteger(lugaresDisponiveis) ||
        lugaresDisponiveis < 0 ||
        lugaresDisponiveis > capacidadeTotal
      ) {
        res.status(400).json({
          error: 'Os lugares disponíveis devem estar entre 0 e a capacidade total.',
        });
        return;
      }

      const conflict = await db
        .select({ id: voyages.id })
        .from(voyages)
        .where(
          and(
            eq(voyages.vehicleId, vehicleId),
            eq(voyages.dataPartida, dataPartida),
            eq(voyages.horaPartida, horaPartida),
            notInArray(voyages.estado, ['Cancelada', 'Concluída']),
          ),
        )
        .limit(1);

      if (conflict.length > 0) {
        res.status(409).json({
          error: `Conflito de horário: o veículo ${vehicle.matricula} já possui uma viagem marcada para ${dataPartida} às ${horaPartida}.`,
        });
        return;
      }

      const id = newId('vyg');
      const now = nowIso();
      const [created] = await db
        .insert(voyages)
        .values({
          id,
          paragemId: req.paragem!.id,
          vehicleId,
          cidadeDestino,
          dataPartida,
          horaPartida,
          capacidadeTotal,
          lugaresDisponiveis,
          observacoes: observacoes || null,
          estado,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      await recordActivityLog({
        actorProfileId: req.profile!.id,
        actorName: req.profile!.full_name,
        actorRole: req.profile!.role,
        acao: 'CRIAR_VIAGEM',
        entidade: 'voyages',
        entidadeId: id,
        resultado: 'SUCESSO',
        detalhes: `Viagem para ${cidadeDestino} em ${dataPartida} às ${horaPartida} com veículo ${vehicle.matricula}.`,
      });

      res.status(201).json({
        voyage: {
          ...toSnakeVoyage(created),
          matricula: vehicle.matricula,
          marca: vehicle.marca,
          modelo: vehicle.modelo,
          tipo: vehicle.tipo,
        },
      });
    }),
  );

  app.put(
    '/api/paragem/voyages/:id',
    requireAuth,
    requireApprovedGestor,
    asyncRoute(async (req, res) => {
      const voyageId = String(req.params.id);
      const existingRows = await db
        .select()
        .from(voyages)
        .where(and(eq(voyages.id, voyageId), eq(voyages.paragemId, req.paragem!.id)))
        .limit(1);

      const existing = existingRows[0];
      if (!existing) {
        res.status(404).json({ error: 'Viagem não encontrada na sua paragem.' });
        return;
      }

      const vehicleId = String(req.body?.vehicleId ?? existing.vehicleId).trim();
      const cidadeDestino = String(req.body?.cidadeDestino ?? existing.cidadeDestino).trim();
      const dataPartida = String(req.body?.dataPartida ?? existing.dataPartida).trim();
      const horaPartida = String(req.body?.horaPartida ?? existing.horaPartida).trim();
      const capacidadeTotal = Number(req.body?.capacidadeTotal ?? existing.capacidadeTotal);
      const lugaresDisponiveis = Number(
        req.body?.lugaresDisponiveis ?? existing.lugaresDisponiveis,
      );
      const observacoes = String(req.body?.observacoes ?? existing.observacoes ?? '').trim();
      const estado = String(req.body?.estado ?? existing.estado).trim();

      if (!(await isValidCity(cidadeDestino)) || !VALID_VOYAGE_STATES.has(estado)) {
        res.status(400).json({ error: 'Cidade de destino ou estado de viagem inválido.' });
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dataPartida) || !/^\d{2}:\d{2}$/.test(horaPartida)) {
        res.status(400).json({ error: 'Formato de data ou hora inválido.' });
        return;
      }

      const vehicleRows = await db
        .select()
        .from(vehicules)
        .where(and(eq(vehicules.id, vehicleId), eq(vehicules.paragemId, req.paragem!.id)))
        .limit(1);

      const vehicle = vehicleRows[0];
      if (!vehicle) {
        res.status(404).json({ error: 'Veículo selecionado não pertence à sua paragem.' });
        return;
      }
      if (estado !== 'Cancelada' && estado !== 'Concluída' && vehicle.estado !== 'Ativo') {
        res.status(400).json({
          error: `O veículo ${vehicle.matricula} está "${vehicle.estado}" e não pode operar esta viagem.`,
        });
        return;
      }
      if (
        !Number.isInteger(capacidadeTotal) ||
        capacidadeTotal < 1 ||
        capacidadeTotal > vehicle.capacidade ||
        !Number.isInteger(lugaresDisponiveis) ||
        lugaresDisponiveis < 0 ||
        lugaresDisponiveis > capacidadeTotal
      ) {
        res
          .status(400)
          .json({ error: 'Lotação ou lugares disponíveis inválidos para o veículo.' });
        return;
      }

      if (estado !== 'Cancelada' && estado !== 'Concluída') {
        const conflict = await db
          .select({ id: voyages.id })
          .from(voyages)
          .where(
            and(
              eq(voyages.vehicleId, vehicleId),
              eq(voyages.dataPartida, dataPartida),
              eq(voyages.horaPartida, horaPartida),
              ne(voyages.id, voyageId),
              notInArray(voyages.estado, ['Cancelada', 'Concluída']),
            ),
          )
          .limit(1);
        if (conflict.length > 0) {
          res.status(409).json({
            error: `Conflito de horário: o veículo ${vehicle.matricula} já tem outra viagem para ${dataPartida} às ${horaPartida}.`,
          });
          return;
        }
      }

      const [updated] = await db
        .update(voyages)
        .set({
          vehicleId,
          cidadeDestino,
          dataPartida,
          horaPartida,
          capacidadeTotal,
          lugaresDisponiveis,
          observacoes: observacoes || null,
          estado,
          updatedAt: nowIso(),
        })
        .where(and(eq(voyages.id, voyageId), eq(voyages.paragemId, req.paragem!.id)))
        .returning();

      await recordActivityLog({
        actorProfileId: req.profile!.id,
        actorName: req.profile!.full_name,
        actorRole: req.profile!.role,
        acao: 'ATUALIZAR_VIAGEM',
        entidade: 'voyages',
        entidadeId: voyageId,
        resultado: 'SUCESSO',
        detalhes: `Viagem para ${cidadeDestino} (${dataPartida} ${horaPartida}) atualizada para estado "${estado}".`,
      });

      res.json({
        voyage: {
          ...toSnakeVoyage(updated),
          matricula: vehicle.matricula,
          marca: vehicle.marca,
          modelo: vehicle.modelo,
          tipo: vehicle.tipo,
        },
      });
    }),
  );

  app.patch(
    '/api/paragem/voyages/:id/cancel',
    requireAuth,
    requireApprovedGestor,
    asyncRoute(async (req, res) => {
      const voyageId = String(req.params.id);
      const existingRows = await db
        .select()
        .from(voyages)
        .where(and(eq(voyages.id, voyageId), eq(voyages.paragemId, req.paragem!.id)))
        .limit(1);

      const existing = existingRows[0];
      if (!existing) {
        res.status(404).json({ error: 'Viagem não encontrada.' });
        return;
      }

      const [updated] = await db
        .update(voyages)
        .set({ estado: 'Cancelada', updatedAt: nowIso() })
        .where(and(eq(voyages.id, voyageId), eq(voyages.paragemId, req.paragem!.id)))
        .returning();

      await recordActivityLog({
        actorProfileId: req.profile!.id,
        actorName: req.profile!.full_name,
        actorRole: req.profile!.role,
        acao: 'CANCELAR_VIAGEM',
        entidade: 'voyages',
        entidadeId: voyageId,
        resultado: 'SUCESSO',
        detalhes: `Viagem para ${existing.cidadeDestino} cancelada pelo gestor.`,
      });

      const vehicleRows = await db
        .select()
        .from(vehicules)
        .where(eq(vehicules.id, updated.vehicleId))
        .limit(1);
      const veh = vehicleRows[0];

      res.json({
        voyage: {
          ...toSnakeVoyage(updated),
          matricula: veh?.matricula,
          marca: veh?.marca,
          modelo: veh?.modelo,
          tipo: veh?.tipo,
        },
      });
    }),
  );

  // --- Paragem Notifications ---
  app.get(
    '/api/paragem/notifications',
    requireAuth,
    requireGestor,
    asyncRoute(async (req, res) => {
      const rows = await db
        .select()
        .from(notifications)
        .where(
          or(
            eq(notifications.paragemId, req.paragem!.id),
            eq(notifications.recipientProfileId, req.profile!.id),
          ),
        )
        .orderBy(desc(notifications.createdAt));

      res.json({ notifications: rows.map(toSnakeNotification) });
    }),
  );

  app.patch(
    '/api/paragem/notifications/:id/read',
    requireAuth,
    requireGestor,
    asyncRoute(async (req, res) => {
      await db
        .update(notifications)
        .set({ lida: 1 })
        .where(
          and(
            eq(notifications.id, String(req.params.id)),
            or(
              eq(notifications.paragemId, req.paragem!.id),
              eq(notifications.recipientProfileId, req.profile!.id),
            ),
          ),
        );
      res.json({ ok: true });
    }),
  );

  // =========================================================================
  // ÁREA B — ADMINISTRAÇÃO MASTER ROUTES
  // =========================================================================

  app.get(
    '/api/admin/dashboard',
    requireAuth,
    requireAdmin,
    asyncRoute(async (_req, res) => {
      const [
        paragemCountsRows,
        vehicleCountsRows,
        voyageCountsRows,
        userCountsRows,
        byCityRows,
        voyagesByStateRows,
        recentLogRows,
        activeCities,
      ] = await Promise.all([
        db
          .select({
            totalParagens: sql<number>`COALESCE(SUM(CASE WHEN ${paragens.trashedAt} IS NULL THEN 1 ELSE 0 END), 0)::int`,
            pendentes: sql<number>`COALESCE(SUM(CASE WHEN ${paragens.status} = 'PENDING' AND ${paragens.trashedAt} IS NULL THEN 1 ELSE 0 END), 0)::int`,
            aprovadas: sql<number>`COALESCE(SUM(CASE WHEN ${paragens.status} = 'APPROVED' AND ${paragens.trashedAt} IS NULL THEN 1 ELSE 0 END), 0)::int`,
            rejeitadas: sql<number>`COALESCE(SUM(CASE WHEN ${paragens.status} = 'REJECTED' OR ${paragens.trashedAt} IS NOT NULL THEN 1 ELSE 0 END), 0)::int`,
            suspensas: sql<number>`COALESCE(SUM(CASE WHEN ${paragens.status} = 'SUSPENDED' AND ${paragens.trashedAt} IS NULL THEN 1 ELSE 0 END), 0)::int`,
            bloqueadas: sql<number>`COALESCE(SUM(CASE WHEN ${paragens.status} = 'BLOCKED' AND ${paragens.trashedAt} IS NULL THEN 1 ELSE 0 END), 0)::int`,
          })
          .from(paragens),
        db
          .select({
            totalVeiculos: sql<number>`COUNT(*)::int`,
            veiculosAtivos: sql<number>`COALESCE(SUM(CASE WHEN ${vehicules.estado} = 'Ativo' THEN 1 ELSE 0 END), 0)::int`,
            veiculosManutencao: sql<number>`COALESCE(SUM(CASE WHEN ${vehicules.estado} = 'Em manutenção' THEN 1 ELSE 0 END), 0)::int`,
            veiculosInativos: sql<number>`COALESCE(SUM(CASE WHEN ${vehicules.estado} = 'Inativo' THEN 1 ELSE 0 END), 0)::int`,
          })
          .from(vehicules),
        db
          .select({
            totalViagens: sql<number>`COUNT(*)::int`,
            viagensEmAndamento: sql<number>`COALESCE(SUM(CASE WHEN ${voyages.estado} IN ('Ativa', 'Em andamento') THEN 1 ELSE 0 END), 0)::int`,
            viagensProgramadas: sql<number>`COALESCE(SUM(CASE WHEN ${voyages.estado} = 'Programada' THEN 1 ELSE 0 END), 0)::int`,
            viagensConcluidas: sql<number>`COALESCE(SUM(CASE WHEN ${voyages.estado} = 'Concluída' THEN 1 ELSE 0 END), 0)::int`,
            viagensCanceladas: sql<number>`COALESCE(SUM(CASE WHEN ${voyages.estado} = 'Cancelada' THEN 1 ELSE 0 END), 0)::int`,
          })
          .from(voyages),
        db
          .select({
            totalGestores: sql<number>`COUNT(*)::int`,
            gestoresAtivos: sql<number>`COALESCE(SUM(CASE WHEN ${profiles.accountStatus} = 'ACTIVE' THEN 1 ELSE 0 END), 0)::int`,
            gestoresSuspensos: sql<number>`COALESCE(SUM(CASE WHEN ${profiles.accountStatus} = 'SUSPENDED' THEN 1 ELSE 0 END), 0)::int`,
            gestoresBloqueados: sql<number>`COALESCE(SUM(CASE WHEN ${profiles.accountStatus} = 'BLOCKED' THEN 1 ELSE 0 END), 0)::int`,
          })
          .from(profiles)
          .where(eq(profiles.role, 'GESTOR_PARAGEM')),
        db
          .select({
            cidade: paragens.cidadeDestino,
            total: sql<number>`COUNT(*)::int`,
          })
          .from(paragens)
          .where(isNull(paragens.trashedAt))
          .groupBy(paragens.cidadeDestino),
        db
          .select({
            estado: voyages.estado,
            total: sql<number>`COUNT(*)::int`,
          })
          .from(voyages)
          .groupBy(voyages.estado),
        db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(8),
        getActiveCities(),
      ]);

      const dbConnected = true;

      const counts = paragemCountsRows[0] ?? {
        totalParagens: 0,
        pendentes: 0,
        aprovadas: 0,
        rejeitadas: 0,
        suspensas: 0,
        bloqueadas: 0,
      };
      const vehicleCounts = vehicleCountsRows[0] ?? {
        totalVeiculos: 0,
        veiculosAtivos: 0,
        veiculosManutencao: 0,
        veiculosInativos: 0,
      };
      const voyageCounts = voyageCountsRows[0] ?? {
        totalViagens: 0,
        viagensEmAndamento: 0,
        viagensProgramadas: 0,
        viagensConcluidas: 0,
        viagensCanceladas: 0,
      };
      const userCounts = userCountsRows[0] ?? {
        totalGestores: 0,
        gestoresAtivos: 0,
        gestoresSuspensos: 0,
        gestoresBloqueados: 0,
      };

      res.json({
        metrics: {
          ...counts,
          ...vehicleCounts,
          ...voyageCounts,
          ...userCounts,
        },
        byCity: byCityRows,
        voyagesByState: voyagesByStateRows,
        recentLogs: recentLogRows.map(toSnakeLog),
        cities: activeCities,
        health: {
          online: dbConnected,
          dbConnected,
          storageReady: dbConnected,
          lastSync: nowIso(),
        },
      });
    }),
  );

  app.get(
    '/api/admin/paragens',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const search = String(req.query.search ?? '').trim();
      const status = String(req.query.status ?? '').trim();
      const cidade = String(req.query.cidade ?? '').trim();
      const cidadeOrigem = String(req.query.cidadeOrigem ?? '').trim();
      const dateFrom = String(req.query.dateFrom ?? '').trim();
      const dateTo = String(req.query.dateTo ?? '').trim();
      const includeTrashed = req.query.includeTrashed === 'true';
      const page = Math.max(1, Number(req.query.page ?? 1) || 1);
      const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize ?? 10) || 10));

      const conditions = [];

      if (!includeTrashed) {
        conditions.push(isNull(paragens.trashedAt));
      }
      if (search) {
        const like = `%${search.toLowerCase()}%`;
        conditions.push(
          or(
            sql`LOWER(${paragens.nome}) LIKE ${like}`,
            sql`LOWER(${paragens.responsavelNome}) LIKE ${like}`,
            sql`${paragens.telefone} LIKE ${like}`,
            sql`LOWER(${paragens.id}) LIKE ${like}`,
          ),
        );
      }
      if (status && VALID_PARAGEM_STATUSES.has(status)) {
        conditions.push(eq(paragens.status, status));
      }
      if (cidade && (await isValidCity(cidade))) {
        conditions.push(eq(paragens.cidadeDestino, cidade));
      }
      if (cidadeOrigem && (await isValidCity(cidadeOrigem))) {
        conditions.push(eq(paragens.cidadeOrigem, cidadeOrigem));
      }
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) {
        conditions.push(sql`substr(${paragens.createdAt}, 1, 10) >= ${dateFrom}`);
      }
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
        conditions.push(sql`substr(${paragens.createdAt}, 1, 10) <= ${dateTo}`);
      }

      const whereExpr = conditions.length > 0 ? and(...conditions) : undefined;
      const offset = (page - 1) * pageSize;

      const [totalRows, joinedRows] = await Promise.all([
        db
          .select({ count: sql<number>`COUNT(*)::int` })
          .from(paragens)
          .where(whereExpr),
        db
          .select({
            paragem: paragens,
            gestor_account_status: profiles.accountStatus,
            gestor_email: profiles.email,
          })
          .from(paragens)
          .innerJoin(profiles, eq(profiles.id, paragens.gestorId))
          .where(whereExpr)
          .orderBy(desc(paragens.createdAt))
          .limit(pageSize)
          .offset(offset),
      ]);

      const paragemIds = joinedRows.map((r) => r.paragem.id);
      const gestorIds = joinedRows.map((r) => r.paragem.gestorId);
      const latestValidationByParagem = new Map<string, string>();
      const pendingResetsByProfile = new Map<string, { count: number; lastAt: string }>();

      if (paragemIds.length > 0) {
        const [valRows, resetRows] = await Promise.all([
          db
            .select({
              paragemId: validations.paragemId,
              resultado: validations.resultado,
              createdAt: validations.createdAt,
            })
            .from(validations)
            .where(inArray(validations.paragemId, paragemIds))
            .orderBy(desc(validations.createdAt)),
          db
            .select({
              profileId: passwordResets.profileId,
              createdAt: passwordResets.createdAt,
            })
            .from(passwordResets)
            .where(and(inArray(passwordResets.profileId, gestorIds), eq(passwordResets.used, 0)))
            .orderBy(desc(passwordResets.createdAt)),
        ]);

        for (const v of valRows) {
          if (!latestValidationByParagem.has(v.paragemId)) {
            latestValidationByParagem.set(v.paragemId, v.resultado);
          }
        }

        for (const rst of resetRows) {
          const prev = pendingResetsByProfile.get(rst.profileId);
          if (!prev) {
            pendingResetsByProfile.set(rst.profileId, { count: 1, lastAt: rst.createdAt });
          } else {
            prev.count += 1;
          }
        }
      }

      res.json({
        paragens: joinedRows.map((r) => {
          const resetInfo = pendingResetsByProfile.get(r.paragem.gestorId);
          return {
            ...toSnakeParagem(r.paragem),
            gestor_account_status: r.gestor_account_status,
            gestor_email: r.gestor_email,
            ultima_validacao: latestValidationByParagem.get(r.paragem.id) ?? null,
            pending_reset_count: resetInfo?.count ?? 0,
            last_reset_request_at: resetInfo?.lastAt ?? null,
          };
        }),
        total: totalRows[0]?.count ?? 0,
        page,
        pageSize,
      });
    }),
  );

  app.post(
    '/api/admin/paragens',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      try {
        const nome = String(req.body?.nome ?? '').trim();
        const cidadeOrigem = String(req.body?.cidadeOrigem ?? '').trim();
        const cidadeDestino = String(req.body?.cidadeDestino ?? '').trim();
        const responsavelNome = String(req.body?.responsavelNome ?? '').trim();
        const telefone = normalizePhone(String(req.body?.telefone ?? ''));
        const password = String(req.body?.password ?? '');
        const initialStatus = String(req.body?.status ?? 'PENDING').trim();
        const fotoUrl = validateSafeImageDataUrl(req.body?.fotoUrl);

        if (nome.length < 3) {
          res
            .status(400)
            .json({ error: 'O Nome da Paragem é obrigatório (mín. 3 caracteres).' });
          return;
        }
        if (
          !(await isValidCity(cidadeOrigem)) ||
          !(await isValidCity(cidadeDestino)) ||
          cidadeOrigem === cidadeDestino
        ) {
          res
            .status(400)
            .json({ error: 'Indique cidades de localização e destino válidas e distintas.' });
          return;
        }
        if (responsavelNome.length < 3) {
          res.status(400).json({ error: 'O Nome do Responsável é obrigatório.' });
          return;
        }
        if (!isValidPhone(telefone)) {
          res.status(400).json({ error: 'Número de telefone inválido.' });
          return;
        }
        if (password.length < 6) {
          res
            .status(400)
            .json({ error: 'A palavra-passe inicial deve ter pelo menos 6 caracteres.' });
          return;
        }
        if (!['PENDING', 'APPROVED'].includes(initialStatus)) {
          res.status(400).json({ error: 'Estado inicial inválido.' });
          return;
        }

        const [dupProfilePhone, dupParagemPhone] = await Promise.all([
          db
            .select({ id: profiles.id })
            .from(profiles)
            .where(eq(profiles.phone, telefone))
            .limit(1),
          db
            .select({ id: paragens.id })
            .from(paragens)
            .where(eq(paragens.telefone, telefone))
            .limit(1),
        ]);

        if (dupProfilePhone.length > 0 || dupParagemPhone.length > 0) {
          res.status(409).json({ error: 'Já existe uma paragem registada com este telefone.' });
          return;
        }

        const profileId = newId('usr');
        const paragemId = newId('prg');
        const now = nowIso();
        const passwordHash = hashPassword(password);

        const createdParagem = await db.transaction(async (tx) => {
          await tx.insert(profiles).values({
            id: profileId,
            fullName: responsavelNome,
            email: null,
            phone: telefone,
            passwordHash,
            role: 'GESTOR_PARAGEM',
            accountStatus: 'ACTIVE',
            createdAt: now,
            updatedAt: now,
          });

          const [prg] = await tx
            .insert(paragens)
            .values({
              id: paragemId,
              gestorId: profileId,
              nome,
              cidadeOrigem,
              cidadeDestino,
              responsavelNome,
              telefone,
              fotoUrl,
              status: initialStatus,
              statusMotivo:
                initialStatus === 'APPROVED'
                  ? 'Aprovada diretamente pelo Administrador Master.'
                  : null,
              trashedAt: null,
              createdAt: now,
              updatedAt: now,
            })
            .returning();

          await tx.insert(activityLogs).values({
            id: newId('log'),
            actorProfileId: req.profile!.id,
            actorName: req.profile!.full_name,
            actorRole: req.profile!.role,
            acao: 'ADMIN_ADICIONAR_PARAGEM',
            entidade: 'paragens',
            entidadeId: paragemId,
            resultado: initialStatus,
            detalhes: `Paragem "${nome}" (${cidadeOrigem} → ${cidadeDestino}) adicionada pelo Administrador Master.`,
            createdAt: now,
          });

          return prg;
        });

        res.status(201).json({ paragem: toSnakeParagem(createdParagem) });
      } catch (error) {
        res.status(400).json({
          error: error instanceof Error ? error.message : 'Erro ao criar paragem.',
        });
      }
    }),
  );

  app.get(
    '/api/admin/paragens/:id',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const paragemId = String(req.params.id);
      const joinedRows = await db
        .select({
          paragem: paragens,
          gestor_account_status: profiles.accountStatus,
          gestor_email: profiles.email,
        })
        .from(paragens)
        .innerJoin(profiles, eq(profiles.id, paragens.gestorId))
        .where(eq(paragens.id, paragemId))
        .limit(1);

      if (joinedRows.length === 0) {
        res.status(404).json({ error: 'Paragem não encontrada.' });
        return;
      }

      const [valRows, vehRows, voyRows, logRows] = await Promise.all([
        db
          .select()
          .from(validations)
          .where(eq(validations.paragemId, paragemId))
          .orderBy(desc(validations.createdAt)),
        db
          .select()
          .from(vehicules)
          .where(eq(vehicules.paragemId, paragemId))
          .orderBy(desc(vehicules.createdAt)),
        db
          .select()
          .from(voyages)
          .where(eq(voyages.paragemId, paragemId))
          .orderBy(desc(voyages.dataPartida), desc(voyages.horaPartida)),
        db
          .select()
          .from(activityLogs)
          .where(and(eq(activityLogs.entidade, 'paragens'), eq(activityLogs.entidadeId, paragemId)))
          .orderBy(desc(activityLogs.createdAt))
          .limit(30),
      ]);

      res.json({
        paragem: {
          ...toSnakeParagem(joinedRows[0].paragem),
          gestor_account_status: joinedRows[0].gestor_account_status,
          gestor_email: joinedRows[0].gestor_email,
        },
        validations: valRows.map(toSnakeValidation),
        vehicles: vehRows.map(toSnakeVehicle),
        voyages: voyRows.map(toSnakeVoyage),
        historyLogs: logRows.map(toSnakeLog),
      });
    }),
  );

  app.put(
    '/api/admin/paragens/:id',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const paragemId = String(req.params.id);
      const existingRows = await db
        .select()
        .from(paragens)
        .where(eq(paragens.id, paragemId))
        .limit(1);

      const existing = existingRows[0];
      if (!existing) {
        res.status(404).json({ error: 'Paragem não encontrada.' });
        return;
      }

      const nome = String(req.body?.nome ?? existing.nome).trim();
      const cidadeOrigem = String(req.body?.cidadeOrigem ?? existing.cidadeOrigem).trim();
      const cidadeDestino = String(req.body?.cidadeDestino ?? existing.cidadeDestino).trim();
      const responsavelNome = String(req.body?.responsavelNome ?? existing.responsavelNome).trim();
      const telefone = normalizePhone(String(req.body?.telefone ?? existing.telefone));

      if (nome.length < 3 || responsavelNome.length < 3) {
        res.status(400).json({ error: 'Nome da paragem e do responsável são obrigatórios.' });
        return;
      }
      if (
        !(await isValidCity(cidadeOrigem)) ||
        !(await isValidCity(cidadeDestino)) ||
        cidadeOrigem === cidadeDestino
      ) {
        res.status(400).json({ error: 'Cidades de localização e destino inválidas.' });
        return;
      }
      if (!isValidPhone(telefone)) {
        res.status(400).json({ error: 'Número de telefone inválido.' });
        return;
      }

      const dupPhone = await db
        .select({ id: paragens.id })
        .from(paragens)
        .where(and(eq(paragens.telefone, telefone), ne(paragens.id, existing.id)))
        .limit(1);
      if (dupPhone.length > 0) {
        res.status(409).json({ error: 'Outro registo já utiliza este telefone.' });
        return;
      }

      const now = nowIso();
      const updated = await db.transaction(async (tx) => {
        const [prg] = await tx
          .update(paragens)
          .set({
            nome,
            cidadeOrigem,
            cidadeDestino,
            responsavelNome,
            telefone,
            updatedAt: now,
          })
          .where(eq(paragens.id, existing.id))
          .returning();

        await tx
          .update(profiles)
          .set({ fullName: responsavelNome, phone: telefone, updatedAt: now })
          .where(eq(profiles.id, existing.gestorId));

        await tx.insert(activityLogs).values({
          id: newId('log'),
          actorProfileId: req.profile!.id,
          actorName: req.profile!.full_name,
          actorRole: req.profile!.role,
          acao: 'ADMIN_EDITAR_PARAGEM',
          entidade: 'paragens',
          entidadeId: existing.id,
          resultado: 'SUCESSO',
          detalhes: `Paragem "${nome}" (${cidadeOrigem} → ${cidadeDestino}) editada pelo Administrador Master.`,
          createdAt: now,
        });

        return prg;
      });

      res.json({ paragem: toSnakeParagem(updated) });
    }),
  );

  app.patch(
    '/api/admin/paragens/:id/status',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const status = String(req.body?.status ?? '').trim();
      const motivo = String(req.body?.motivo ?? '').trim();

      if (!VALID_PARAGEM_STATUSES.has(status)) {
        res.status(400).json({ error: 'Estado de paragem inválido.' });
        return;
      }
      if (status === 'REJECTED' && motivo.length < 3) {
        res.status(400).json({
          error: 'Indique o motivo da rejeição para mover a paragem ao Lixo/Histórico.',
        });
        return;
      }

      const paragemId = String(req.params.id);
      const existingRows = await db
        .select()
        .from(paragens)
        .where(eq(paragens.id, paragemId))
        .limit(1);

      const paragem = existingRows[0];
      if (!paragem) {
        res.status(404).json({ error: 'Paragem não encontrada.' });
        return;
      }

      const now = nowIso();
      const trashedAt = status === 'REJECTED' ? now : null;

      const updated = await db.transaction(async (tx) => {
        const [row] = await tx
          .update(paragens)
          .set({
            status,
            statusMotivo: motivo || null,
            trashedAt,
            updatedAt: now,
          })
          .where(eq(paragens.id, paragem.id))
          .returning();

        // Cascade: if blocked or rejected, cancel all scheduled voyages of this stop immediately
        if (status === 'BLOCKED' || status === 'REJECTED') {
          await tx
            .update(voyages)
            .set({
              estado: 'Cancelada',
              observacoes: sql`COALESCE(${voyages.observacoes} || ' | ', '') || ${`Cancelada automaticamente após paragem ${status === 'BLOCKED' ? 'bloqueada' : 'rejeitada'}.`}`,
              updatedAt: now,
            })
            .where(and(eq(voyages.paragemId, paragem.id), eq(voyages.estado, 'Programada')));
        }

        return row;
      });

      if (status !== 'APPROVED') {
        await revokeUserSessions(paragem.gestorId);
      }

      const statusLabel: Record<string, string> = {
        APPROVED: 'aprovada',
        REJECTED: 'rejeitada e movida para o Lixo / Histórico',
        SUSPENDED: 'suspensa',
        BLOCKED: 'bloqueada',
        PENDING: 'marcada como pendente',
      };

      await createNotification({
        recipientProfileId: paragem.gestorId,
        paragemId: paragem.id,
        titulo: `Estado da paragem atualizado: ${status}`,
        mensagem: `A paragem "${paragem.nome}" foi ${statusLabel[status] ?? status} pelo Administrador Master.${motivo ? ` Motivo: ${motivo}` : ''}`,
        tipo: 'DECISAO_ADMIN',
      });

      await recordActivityLog({
        actorProfileId: req.profile!.id,
        actorName: req.profile!.full_name,
        actorRole: req.profile!.role,
        acao: `ALTERAR_ESTADO_PARAGEM_${status}`,
        entidade: 'paragens',
        entidadeId: paragem.id,
        resultado: status,
        detalhes: `Paragem "${paragem.nome}" alterada de ${paragem.status} para ${status}.${motivo ? ` Motivo: ${motivo}` : ''}`,
      });

      res.json({ paragem: toSnakeParagem(updated) });
    }),
  );

  app.delete(
    '/api/admin/paragens/:id',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const paragemId = String(req.params.id);
      const existingRows = await db
        .select()
        .from(paragens)
        .where(eq(paragens.id, paragemId))
        .limit(1);

      const paragem = existingRows[0];
      if (!paragem) {
        res.status(404).json({ error: 'Paragem não encontrada.' });
        return;
      }

      const now = nowIso();
      await db.transaction(async (tx) => {
        await tx.delete(voyages).where(eq(voyages.paragemId, paragem.id));
        await tx.delete(vehicules).where(eq(vehicules.paragemId, paragem.id));
        await tx.delete(validations).where(eq(validations.paragemId, paragem.id));
        await tx.delete(notifications).where(eq(notifications.paragemId, paragem.id));
        await tx.delete(passwordResets).where(eq(passwordResets.profileId, paragem.gestorId));
        await tx.delete(paragens).where(eq(paragens.id, paragem.id));
        await tx
          .delete(profiles)
          .where(and(eq(profiles.id, paragem.gestorId), eq(profiles.role, 'GESTOR_PARAGEM')));

        await tx.insert(activityLogs).values({
          id: newId('log'),
          actorProfileId: req.profile!.id,
          actorName: req.profile!.full_name,
          actorRole: req.profile!.role,
          acao: 'APAGAR_PARAGEM_ADMIN',
          entidade: 'paragens',
          entidadeId: paragem.id,
          resultado: 'APAGADO',
          detalhes: `Paragem "${paragem.nome}" (${paragem.telefone}) apagada diretamente pelo Administrador Master.`,
          createdAt: now,
        });
      });

      res.json({ ok: true });
    }),
  );

  app.post(
    '/api/admin/paragens/:id/reset-password',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const paragemId = String(req.params.id);
      const customPassword = String(req.body?.newPassword ?? '').trim();
      if (customPassword && customPassword.length < 6) {
        res.status(400).json({ error: 'A palavra-passe deve ter pelo menos 6 caracteres.' });
        return;
      }

      const rows = await db
        .select({
          paragem: paragens,
          profile: profiles,
        })
        .from(paragens)
        .innerJoin(profiles, eq(profiles.id, paragens.gestorId))
        .where(eq(paragens.id, paragemId))
        .limit(1);

      const match = rows[0];
      if (!match) {
        res.status(404).json({ error: 'Paragem ou gestor não encontrado.' });
        return;
      }

      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
      let generated = '';
      for (let i = 0; i < 8; i += 1) {
        generated += chars[crypto.randomInt(0, chars.length)];
      }
      const temporaryPassword = customPassword || generated;
      const now = nowIso();

      await db.transaction(async (tx) => {
        await tx
          .update(profiles)
          .set({ passwordHash: hashPassword(temporaryPassword), updatedAt: now })
          .where(eq(profiles.id, match.profile.id));

        await tx
          .update(passwordResets)
          .set({ used: 1 })
          .where(and(eq(passwordResets.profileId, match.profile.id), eq(passwordResets.used, 0)));

        await tx.insert(notifications).values({
          id: newId('ntf'),
          recipientProfileId: match.profile.id,
          paragemId: match.paragem.id,
          titulo: 'Palavra-passe redefinida pela Administração',
          mensagem:
            'O Administrador Master emitiu uma nova palavra-passe temporária para a sua conta. Recomendamos atualizá-la no seu Perfil após iniciar sessão.',
          tipo: 'RECUPERACAO_SENHA',
          lida: 0,
          createdAt: now,
        });

        await tx.insert(activityLogs).values({
          id: newId('log'),
          actorProfileId: req.profile!.id,
          actorName: req.profile!.full_name,
          actorRole: req.profile!.role,
          acao: 'REDEFINIR_SENHA_PARAGEM',
          entidade: 'profiles',
          entidadeId: match.profile.id,
          resultado: 'SUCESSO',
          detalhes: `Nova senha temporária emitida pelo Administrador Master para "${match.paragem.nome}" (${match.profile.phone ?? match.profile.email ?? ''}).`,
          createdAt: now,
        });
      });

      await revokeUserSessions(match.profile.id);

      res.json({
        ok: true,
        temporaryPassword,
        phone: match.profile.phone ?? match.paragem.telefone,
        fullName: match.profile.fullName,
        paragemNome: match.paragem.nome,
      });
    }),
  );

  // --- Trash (Paragens Rejeitadas) ---
  app.get(
    '/api/admin/trash',
    requireAuth,
    requireAdmin,
    asyncRoute(async (_req, res) => {
      const rows = await db
        .select({
          paragem: paragens,
          gestor_account_status: profiles.accountStatus,
          gestor_email: profiles.email,
        })
        .from(paragens)
        .innerJoin(profiles, eq(profiles.id, paragens.gestorId))
        .where(isNotNull(paragens.trashedAt))
        .orderBy(desc(paragens.trashedAt));

      res.json({
        trashedParagens: rows.map((r) => ({
          ...toSnakeParagem(r.paragem),
          gestor_account_status: r.gestor_account_status,
          gestor_email: r.gestor_email,
        })),
      });
    }),
  );

  app.post(
    '/api/admin/trash/paragens/:id/restore',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const paragemId = String(req.params.id);
      const existingRows = await db
        .select()
        .from(paragens)
        .where(and(eq(paragens.id, paragemId), isNotNull(paragens.trashedAt)))
        .limit(1);

      const paragem = existingRows[0];
      if (!paragem) {
        res.status(404).json({ error: 'Registo não encontrado no Lixo.' });
        return;
      }

      const now = nowIso();
      await db
        .update(paragens)
        .set({
          status: 'PENDING',
          statusMotivo: 'Restaurada do Lixo para análise',
          trashedAt: null,
          updatedAt: now,
        })
        .where(eq(paragens.id, paragem.id));

      await recordActivityLog({
        actorProfileId: req.profile!.id,
        actorName: req.profile!.full_name,
        actorRole: req.profile!.role,
        acao: 'RESTAURAR_PARAGEM_LIXO',
        entidade: 'paragens',
        entidadeId: paragem.id,
        resultado: 'PENDING',
        detalhes: `Paragem "${paragem.nome}" restaurada do Lixo para Pendente.`,
      });

      res.json({ ok: true });
    }),
  );

  app.delete(
    '/api/admin/trash/paragens/:id',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const paragemId = String(req.params.id);
      const existingRows = await db
        .select()
        .from(paragens)
        .where(and(eq(paragens.id, paragemId), isNotNull(paragens.trashedAt)))
        .limit(1);

      const paragem = existingRows[0];
      if (!paragem) {
        res.status(404).json({ error: 'Registo não encontrado no Lixo.' });
        return;
      }

      const now = nowIso();
      await db.transaction(async (tx) => {
        await tx.delete(voyages).where(eq(voyages.paragemId, paragem.id));
        await tx.delete(vehicules).where(eq(vehicules.paragemId, paragem.id));
        await tx.delete(validations).where(eq(validations.paragemId, paragem.id));
        await tx.delete(notifications).where(eq(notifications.paragemId, paragem.id));
        await tx.delete(paragens).where(eq(paragens.id, paragem.id));
        await tx
          .delete(profiles)
          .where(and(eq(profiles.id, paragem.gestorId), eq(profiles.role, 'GESTOR_PARAGEM')));

        await tx.insert(activityLogs).values({
          id: newId('log'),
          actorProfileId: req.profile!.id,
          actorName: req.profile!.full_name,
          actorRole: req.profile!.role,
          acao: 'APAGAR_PARAGEM_PERMANENTE',
          entidade: 'paragens',
          entidadeId: paragem.id,
          resultado: 'APAGADO',
          detalhes: `Paragem rejeitada "${paragem.nome}" apagada permanentemente do Lixo.`,
          createdAt: now,
        });
      });

      res.json({ ok: true });
    }),
  );

  app.get(
    '/api/admin/validations',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const paragemId = String(req.query.paragemId ?? '').trim();
      const baseQuery = db
        .select({
          validation: validations,
          paragem_nome: paragens.nome,
          cidade_destino: paragens.cidadeDestino,
          paragem_status: paragens.status,
        })
        .from(validations)
        .innerJoin(paragens, eq(paragens.id, validations.paragemId));

      const rows = paragemId
        ? await baseQuery
            .where(eq(validations.paragemId, paragemId))
            .orderBy(desc(validations.createdAt))
        : await baseQuery.orderBy(desc(validations.createdAt));

      res.json({
        validations: rows.map((r) => ({
          ...toSnakeValidation(r.validation),
          paragem_nome: r.paragem_nome,
          cidade_destino: r.cidade_destino,
          paragem_status: r.paragem_status,
        })),
      });
    }),
  );

  app.post(
    '/api/admin/validations',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const paragemId = String(req.body?.paragemId ?? '').trim();
      const numeroContactado = normalizePhone(String(req.body?.numeroContactado ?? ''));
      const resultado = String(req.body?.resultado ?? '').trim();
      const dataChamada = String(req.body?.dataChamada ?? '').trim();
      const observacoes = String(req.body?.observacoes ?? '').trim();
      const confirmadoPor = String(req.body?.confirmadoPor ?? '').trim();

      if (!paragemId) {
        res.status(400).json({ error: 'Selecione a paragem validada.' });
        return;
      }
      if (!isValidPhone(numeroContactado)) {
        res.status(400).json({ error: 'Número contactado inválido.' });
        return;
      }
      if (!VALID_VALIDATION_RESULTS.has(resultado)) {
        res.status(400).json({ error: 'Resultado de chamada inválido.' });
        return;
      }
      if (!dataChamada) {
        res.status(400).json({ error: 'Indique a data/hora da chamada.' });
        return;
      }
      if (confirmadoPor.length < 2) {
        res.status(400).json({ error: 'Indique o nome de quem realizou a chamada.' });
        return;
      }

      const paragemRows = await db
        .select({
          id: paragens.id,
          nome: paragens.nome,
          cidadeDestino: paragens.cidadeDestino,
          status: paragens.status,
        })
        .from(paragens)
        .where(eq(paragens.id, paragemId))
        .limit(1);

      const paragem = paragemRows[0];
      if (!paragem) {
        res.status(404).json({ error: 'Paragem não encontrada.' });
        return;
      }

      const id = newId('val');
      const [created] = await db
        .insert(validations)
        .values({
          id,
          paragemId,
          numeroContactado,
          resultado,
          dataChamada,
          observacoes: observacoes || null,
          confirmadoPor,
          registadoPorAdminId: req.profile!.id,
          createdAt: nowIso(),
        })
        .returning();

      // IMPORTANT: Never auto-approve paragem here; final approval requires explicit Master Admin action.
      await recordActivityLog({
        actorProfileId: req.profile!.id,
        actorName: req.profile!.full_name,
        actorRole: req.profile!.role,
        acao: 'REGISTAR_VALIDACAO_TELEFONICA',
        entidade: 'validations',
        entidadeId: id,
        resultado,
        detalhes: `Chamada para ${numeroContactado} (${paragem.nome}) realizada por ${confirmadoPor}. Estado da paragem mantido em ${paragem.status}.`,
      });

      res.status(201).json({
        validation: {
          ...toSnakeValidation(created),
          paragem_nome: paragem.nome,
          cidade_destino: paragem.cidadeDestino,
          paragem_status: paragem.status,
        },
      });
    }),
  );

  app.get(
    '/api/admin/users',
    requireAuth,
    requireAdmin,
    asyncRoute(async (_req, res) => {
      const [rows, resetRows] = await Promise.all([
        db
          .select({
            id: profiles.id,
            full_name: profiles.fullName,
            email: profiles.email,
            phone: profiles.phone,
            role: profiles.role,
            account_status: profiles.accountStatus,
            created_at: profiles.createdAt,
            paragem_id: paragens.id,
            paragem_nome: paragens.nome,
            cidade_destino: paragens.cidadeDestino,
            paragem_status: paragens.status,
          })
          .from(profiles)
          .leftJoin(paragens, eq(paragens.gestorId, profiles.id))
          .where(eq(profiles.role, 'GESTOR_PARAGEM'))
          .orderBy(desc(profiles.createdAt)),
        db
          .select({
            profileId: passwordResets.profileId,
            createdAt: passwordResets.createdAt,
          })
          .from(passwordResets)
          .where(eq(passwordResets.used, 0))
          .orderBy(desc(passwordResets.createdAt)),
      ]);

      const pendingMap = new Map<string, { count: number; lastAt: string }>();
      for (const rst of resetRows) {
        const prev = pendingMap.get(rst.profileId);
        if (!prev) {
          pendingMap.set(rst.profileId, { count: 1, lastAt: rst.createdAt });
        } else {
          prev.count += 1;
        }
      }

      res.json({
        users: rows.map((u) => {
          const info = pendingMap.get(u.id);
          return {
            ...u,
            pending_reset_count: info?.count ?? 0,
            last_reset_request_at: info?.lastAt ?? null,
          };
        }),
      });
    }),
  );

  app.post(
    '/api/admin/users/:id/reset-password',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const userId = String(req.params.id);
      const customPassword = String(req.body?.newPassword ?? '').trim();
      if (customPassword && customPassword.length < 6) {
        res.status(400).json({ error: 'A palavra-passe deve ter pelo menos 6 caracteres.' });
        return;
      }

      const targetRows = await db
        .select()
        .from(profiles)
        .where(eq(profiles.id, userId))
        .limit(1);

      const target = targetRows[0];
      if (!target) {
        res.status(404).json({ error: 'Utilizador não encontrado.' });
        return;
      }
      if (target.role === 'ADMIN_MASTER') {
        res.status(403).json({ error: 'Utilize Definições para alterar a senha Master.' });
        return;
      }

      const prgRows = await db
        .select({ id: paragens.id, nome: paragens.nome, telefone: paragens.telefone })
        .from(paragens)
        .where(eq(paragens.gestorId, target.id))
        .limit(1);
      const prg = prgRows[0];

      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
      let generated = '';
      for (let i = 0; i < 8; i += 1) {
        generated += chars[crypto.randomInt(0, chars.length)];
      }
      const temporaryPassword = customPassword || generated;
      const now = nowIso();

      await db.transaction(async (tx) => {
        await tx
          .update(profiles)
          .set({ passwordHash: hashPassword(temporaryPassword), updatedAt: now })
          .where(eq(profiles.id, target.id));

        await tx
          .update(passwordResets)
          .set({ used: 1 })
          .where(and(eq(passwordResets.profileId, target.id), eq(passwordResets.used, 0)));

        await tx.insert(notifications).values({
          id: newId('ntf'),
          recipientProfileId: target.id,
          paragemId: prg?.id ?? null,
          titulo: 'Palavra-passe redefinida pela Administração',
          mensagem:
            'O Administrador Master emitiu uma nova palavra-passe temporária para a sua conta. Recomendamos atualizá-la no seu Perfil após iniciar sessão.',
          tipo: 'RECUPERACAO_SENHA',
          lida: 0,
          createdAt: now,
        });

        await tx.insert(activityLogs).values({
          id: newId('log'),
          actorProfileId: req.profile!.id,
          actorName: req.profile!.full_name,
          actorRole: req.profile!.role,
          acao: 'REDEFINIR_SENHA_GESTOR',
          entidade: 'profiles',
          entidadeId: target.id,
          resultado: 'SUCESSO',
          detalhes: `Nova senha temporária emitida pelo Administrador Master para ${target.fullName} (${target.phone ?? target.email ?? ''}).`,
          createdAt: now,
        });
      });

      await revokeUserSessions(target.id);

      res.json({
        ok: true,
        temporaryPassword,
        phone: target.phone ?? prg?.telefone ?? target.email ?? '',
        fullName: target.fullName,
        paragemNome: prg?.nome ?? 'Paragem',
      });
    }),
  );

  app.patch(
    '/api/admin/users/:id/status',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const accountStatus = String(req.body?.accountStatus ?? '').trim();
      if (!['ACTIVE', 'SUSPENDED', 'BLOCKED'].includes(accountStatus)) {
        res.status(400).json({ error: 'Estado de conta inválido.' });
        return;
      }

      const targetRows = await db
        .select()
        .from(profiles)
        .where(eq(profiles.id, String(req.params.id)))
        .limit(1);

      const target = targetRows[0];
      if (!target) {
        res.status(404).json({ error: 'Utilizador não encontrado.' });
        return;
      }
      if (target.role === 'ADMIN_MASTER' || target.id === req.profile!.id) {
        res
          .status(403)
          .json({ error: 'Não é permitido alterar o estado de contas administrativas.' });
        return;
      }

      await db
        .update(profiles)
        .set({ accountStatus, updatedAt: nowIso() })
        .where(eq(profiles.id, target.id));

      if (accountStatus !== 'ACTIVE') {
        await revokeUserSessions(target.id);
      }

      await recordActivityLog({
        actorProfileId: req.profile!.id,
        actorName: req.profile!.full_name,
        actorRole: req.profile!.role,
        acao: `CONTA_UTILIZADOR_${accountStatus}`,
        entidade: 'profiles',
        entidadeId: target.id,
        resultado: accountStatus,
        detalhes: `Conta do gestor ${target.fullName} alterada para ${accountStatus}.`,
      });

      res.json({ ok: true, accountStatus });
    }),
  );

  app.post(
    '/api/admin/users/:id/revoke-sessions',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const targetRows = await db
        .select()
        .from(profiles)
        .where(eq(profiles.id, String(req.params.id)))
        .limit(1);
      const target = targetRows[0];
      if (!target) {
        res.status(404).json({ error: 'Utilizador não encontrado.' });
        return;
      }
      await revokeUserSessions(target.id);
      await recordActivityLog({
        actorProfileId: req.profile!.id,
        actorName: req.profile!.full_name,
        actorRole: req.profile!.role,
        acao: 'ENCERRAR_SESSOES_UTILIZADOR',
        entidade: 'profiles',
        entidadeId: target.id,
        resultado: 'SUCESSO',
        detalhes: `Todas as sessões ativas de ${target.fullName} foram encerradas pela Administração Master.`,
      });
      res.json({ ok: true });
    }),
  );

  app.post(
    '/api/admin/security/revoke-gestor-sessions',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const count = await revokeAllGestorSessions();
      await recordActivityLog({
        actorProfileId: req.profile!.id,
        actorName: req.profile!.full_name,
        actorRole: req.profile!.role,
        acao: 'ENCERRAR_TODAS_SESSOES_GESTORES',
        entidade: 'sessions',
        entidadeId: 'gestores',
        resultado: 'SUCESSO',
        detalhes: `${count} sessão(ões) ativa(s) de gestores encerrada(s) pelo Administrador Master.`,
      });
      res.json({ ok: true, revokedCount: count });
    }),
  );

  app.get(
    '/api/admin/vehicles',
    requireAuth,
    requireAdmin,
    asyncRoute(async (_req, res) => {
      const rows = await db
        .select({
          vehicle: vehicules,
          paragem_nome: paragens.nome,
          cidade_destino: paragens.cidadeDestino,
        })
        .from(vehicules)
        .innerJoin(paragens, eq(paragens.id, vehicules.paragemId))
        .orderBy(desc(vehicules.createdAt));

      res.json({
        vehicles: rows.map((r) => ({
          ...toSnakeVehicle(r.vehicle),
          paragem_nome: r.paragem_nome,
          cidade_destino: r.cidade_destino,
        })),
      });
    }),
  );

  app.patch(
    '/api/admin/vehicles/:id/status',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const vehicleId = String(req.params.id);
      const estado = String(req.body?.estado ?? '').trim();
      const motivo = String(req.body?.motivo ?? '').trim();

      if (!VALID_VEHICLE_STATES.has(estado)) {
        res.status(400).json({ error: 'Estado de veículo inválido.' });
        return;
      }

      const rows = await db
        .select({ vehicle: vehicules, paragem: paragens })
        .from(vehicules)
        .innerJoin(paragens, eq(paragens.id, vehicules.paragemId))
        .where(eq(vehicules.id, vehicleId))
        .limit(1);

      const match = rows[0];
      if (!match) {
        res.status(404).json({ error: 'Veículo não encontrado.' });
        return;
      }

      const now = nowIso();
      const updated = await db.transaction(async (tx) => {
        const [veh] = await tx
          .update(vehicules)
          .set({ estado, updatedAt: now })
          .where(eq(vehicules.id, vehicleId))
          .returning();

        // Cascade: if Admin blocks or deactivates a vehicle, cancel scheduled voyages for it immediately
        let cancelledCount = 0;
        if (estado === 'Bloqueado' || estado === 'Inativo') {
          const cancelled = await tx
            .update(voyages)
            .set({
              estado: 'Cancelada',
              observacoes: sql`COALESCE(${voyages.observacoes} || ' | ', '') || ${`Cancelada automaticamente: veículo marcado como ${estado} pelo Admin Master.${motivo ? ` Motivo: ${motivo}` : ''}`}`,
              updatedAt: now,
            })
            .where(and(eq(voyages.vehicleId, vehicleId), eq(voyages.estado, 'Programada')))
            .returning({ id: voyages.id });
          cancelledCount = cancelled.length;
        }

        await tx.insert(notifications).values({
          id: newId('ntf'),
          recipientProfileId: match.paragem.gestorId,
          paragemId: match.paragem.id,
          titulo: `Veículo ${match.vehicle.matricula}: ${estado}`,
          mensagem: `O Administrador Master alterou o estado da viatura ${match.vehicle.matricula} (${match.vehicle.marca} ${match.vehicle.modelo}) para "${estado}".${cancelledCount > 0 ? ` ${cancelledCount} viagem(ns) programada(s) foram canceladas.` : ''}${motivo ? ` Motivo: ${motivo}` : ''}`,
          tipo: 'CONTROLO_FROTA_ADMIN',
          lida: 0,
          createdAt: now,
        });

        await tx.insert(activityLogs).values({
          id: newId('log'),
          actorProfileId: req.profile!.id,
          actorName: req.profile!.full_name,
          actorRole: req.profile!.role,
          acao: `ADMIN_VEICULO_${estado.toUpperCase().replace(/\s+/g, '_')}`,
          entidade: 'vehicules',
          entidadeId: vehicleId,
          resultado: estado,
          detalhes: `Viatura ${match.vehicle.matricula} (${match.paragem.nome}) alterada para "${estado}" pelo Administrador Master.${motivo ? ` Motivo: ${motivo}` : ''}`,
          createdAt: now,
        });

        return veh;
      });

      res.json({
        vehicle: {
          ...toSnakeVehicle(updated),
          paragem_nome: match.paragem.nome,
          cidade_destino: match.paragem.cidadeDestino,
        },
      });
    }),
  );

  app.put(
    '/api/admin/vehicles/:id',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const vehicleId = String(req.params.id);
      const rows = await db
        .select({ vehicle: vehicules, paragem: paragens })
        .from(vehicules)
        .innerJoin(paragens, eq(paragens.id, vehicules.paragemId))
        .where(eq(vehicules.id, vehicleId))
        .limit(1);

      const match = rows[0];
      if (!match) {
        res.status(404).json({ error: 'Veículo não encontrado.' });
        return;
      }

      const matricula = String(req.body?.matricula ?? match.vehicle.matricula)
        .trim()
        .toUpperCase();
      const marca = String(req.body?.marca ?? match.vehicle.marca).trim();
      const modelo = String(req.body?.modelo ?? match.vehicle.modelo).trim();
      const tipo = String(req.body?.tipo ?? match.vehicle.tipo).trim();
      const capacidade = Number(req.body?.capacidade ?? match.vehicle.capacidade);

      if (matricula.length < 3 || !marca || !modelo) {
        res.status(400).json({ error: 'Matrícula, marca e modelo são obrigatórios.' });
        return;
      }
      if (!VALID_VEHICLE_TYPES.has(tipo)) {
        res.status(400).json({ error: 'Tipo de veículo inválido.' });
        return;
      }
      if (!Number.isInteger(capacidade) || capacidade < 1 || capacidade > 120) {
        res.status(400).json({ error: 'Capacidade inválida (1 a 120).' });
        return;
      }

      const dupPlate = await db
        .select({ id: vehicules.id })
        .from(vehicules)
        .where(and(sql`UPPER(${vehicules.matricula}) = ${matricula}`, ne(vehicules.id, vehicleId)))
        .limit(1);
      if (dupPlate.length > 0) {
        res.status(409).json({ error: `A matrícula ${matricula} já pertence a outro veículo.` });
        return;
      }

      const activeVoyages = await db
        .select({ capacidadeTotal: voyages.capacidadeTotal })
        .from(voyages)
        .where(
          and(
            eq(voyages.vehicleId, vehicleId),
            inArray(voyages.estado, ['Programada', 'Ativa', 'Em andamento']),
          ),
        );
      const maxCap = activeVoyages.reduce((m, v) => Math.max(m, v.capacidadeTotal), 0);
      if (capacidade < maxCap) {
        res.status(409).json({
          error: `Capacidade não pode ser inferior a ${maxCap} lugares devido a viagens ativas/programadas.`,
        });
        return;
      }

      const now = nowIso();
      const [updated] = await db
        .update(vehicules)
        .set({ matricula, marca, modelo, tipo, capacidade, updatedAt: now })
        .where(eq(vehicules.id, vehicleId))
        .returning();

      await recordActivityLog({
        actorProfileId: req.profile!.id,
        actorName: req.profile!.full_name,
        actorRole: req.profile!.role,
        acao: 'ADMIN_EDITAR_VEICULO',
        entidade: 'vehicules',
        entidadeId: vehicleId,
        resultado: 'SUCESSO',
        detalhes: `Viatura ${matricula} (${marca} ${modelo}, ${capacidade} lug.) atualizada pelo Admin Master.`,
      });

      res.json({
        vehicle: {
          ...toSnakeVehicle(updated),
          paragem_nome: match.paragem.nome,
          cidade_destino: match.paragem.cidadeDestino,
        },
      });
    }),
  );

  app.delete(
    '/api/admin/vehicles/:id',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const vehicleId = String(req.params.id);
      const rows = await db
        .select({ vehicle: vehicules, paragem: paragens })
        .from(vehicules)
        .innerJoin(paragens, eq(paragens.id, vehicules.paragemId))
        .where(eq(vehicules.id, vehicleId))
        .limit(1);

      const match = rows[0];
      if (!match) {
        res.status(404).json({ error: 'Veículo não encontrado.' });
        return;
      }

      const activeVoyages = await db
        .select({ id: voyages.id })
        .from(voyages)
        .where(
          and(
            eq(voyages.vehicleId, vehicleId),
            inArray(voyages.estado, ['Programada', 'Ativa', 'Em andamento']),
          ),
        );
      if (activeVoyages.length > 0) {
        res.status(409).json({
          error: `Este veículo possui ${activeVoyages.length} viagem(ns) programada(s) ou em andamento. Cancele ou conclua as viagens antes de apagar.`,
        });
        return;
      }

      const now = nowIso();
      await db.transaction(async (tx) => {
        await tx.delete(voyages).where(eq(voyages.vehicleId, vehicleId));
        await tx.delete(vehicules).where(eq(vehicules.id, vehicleId));
        await tx.insert(notifications).values({
          id: newId('ntf'),
          recipientProfileId: match.paragem.gestorId,
          paragemId: match.paragem.id,
          titulo: `Veículo ${match.vehicle.matricula} removido`,
          mensagem: `A viatura ${match.vehicle.matricula} (${match.vehicle.marca} ${match.vehicle.modelo}) foi removida pelo Administrador Master.`,
          tipo: 'CONTROLO_FROTA_ADMIN',
          lida: 0,
          createdAt: now,
        });
        await tx.insert(activityLogs).values({
          id: newId('log'),
          actorProfileId: req.profile!.id,
          actorName: req.profile!.full_name,
          actorRole: req.profile!.role,
          acao: 'ADMIN_APAGAR_VEICULO',
          entidade: 'vehicules',
          entidadeId: vehicleId,
          resultado: 'APAGADO',
          detalhes: `Viatura ${match.vehicle.matricula} (${match.paragem.nome}) removida pelo Administrador Master.`,
          createdAt: now,
        });
      });

      res.json({ ok: true });
    }),
  );

  app.get(
    '/api/admin/voyages',
    requireAuth,
    requireAdmin,
    asyncRoute(async (_req, res) => {
      const rows = await db
        .select({
          voyage: voyages,
          matricula: vehicules.matricula,
          marca: vehicules.marca,
          modelo: vehicules.modelo,
          tipo: vehicules.tipo,
          paragem_nome: paragens.nome,
          cidade_origem: paragens.cidadeOrigem,
        })
        .from(voyages)
        .innerJoin(vehicules, eq(vehicules.id, voyages.vehicleId))
        .innerJoin(paragens, eq(paragens.id, voyages.paragemId))
        .orderBy(desc(voyages.dataPartida), desc(voyages.horaPartida));

      res.json({
        voyages: rows.map((r) => ({
          ...toSnakeVoyage(r.voyage),
          matricula: r.matricula,
          marca: r.marca,
          modelo: r.modelo,
          tipo: r.tipo,
          paragem_nome: r.paragem_nome,
          cidade_origem: r.cidade_origem,
        })),
      });
    }),
  );

  app.patch(
    '/api/admin/voyages/:id/status',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const voyageId = String(req.params.id);
      const estado = String(req.body?.estado ?? '').trim();
      const motivo = String(req.body?.motivo ?? '').trim();

      if (!VALID_VOYAGE_STATES.has(estado)) {
        res.status(400).json({ error: 'Estado de viagem inválido.' });
        return;
      }

      const rows = await db
        .select({
          voyage: voyages,
          vehicle: vehicules,
          paragem: paragens,
        })
        .from(voyages)
        .innerJoin(vehicules, eq(vehicules.id, voyages.vehicleId))
        .innerJoin(paragens, eq(paragens.id, voyages.paragemId))
        .where(eq(voyages.id, voyageId))
        .limit(1);

      const match = rows[0];
      if (!match) {
        res.status(404).json({ error: 'Viagem não encontrada.' });
        return;
      }

      if (estado !== 'Cancelada' && estado !== 'Concluída') {
        if (match.paragem.status !== 'APPROVED') {
          res.status(409).json({
            error: `Não é possível ativar esta viagem enquanto a paragem "${match.paragem.nome}" estiver ${match.paragem.status}.`,
          });
          return;
        }
        if (match.vehicle.estado !== 'Ativo') {
          res.status(409).json({
            error: `Não é possível ativar esta viagem porque o veículo ${match.vehicle.matricula} está "${match.vehicle.estado}".`,
          });
          return;
        }
      }

      const now = nowIso();
      const updatedObs = motivo
        ? `${match.voyage.observacoes ? `${match.voyage.observacoes} | ` : ''}[Admin Master: ${motivo}]`
        : match.voyage.observacoes;

      const [updated] = await db
        .update(voyages)
        .set({
          estado,
          observacoes: updatedObs,
          updatedAt: now,
        })
        .where(eq(voyages.id, voyageId))
        .returning();

      await createNotification({
        recipientProfileId: match.paragem.gestorId,
        paragemId: match.paragem.id,
        titulo: `Viagem para ${match.voyage.cidadeDestino}: ${estado}`,
        mensagem: `O Administrador Master alterou a viagem de ${match.voyage.dataPartida} (${match.voyage.horaPartida}, viatura ${match.vehicle.matricula}) para "${estado}".${motivo ? ` Motivo: ${motivo}` : ''}`,
        tipo: 'CONTROLO_VIAGEM_ADMIN',
      });

      await recordActivityLog({
        actorProfileId: req.profile!.id,
        actorName: req.profile!.full_name,
        actorRole: req.profile!.role,
        acao: 'ADMIN_VIAGEM_ESTADO',
        entidade: 'voyages',
        entidadeId: voyageId,
        resultado: estado,
        detalhes: `Viagem ${match.vehicle.matricula} → ${match.voyage.cidadeDestino} (${match.voyage.dataPartida}) alterada para "${estado}" pelo Admin Master.${motivo ? ` Motivo: ${motivo}` : ''}`,
      });

      res.json({
        voyage: {
          ...toSnakeVoyage(updated),
          matricula: match.vehicle.matricula,
          marca: match.vehicle.marca,
          modelo: match.vehicle.modelo,
          tipo: match.vehicle.tipo,
          paragem_nome: match.paragem.nome,
          cidade_origem: match.paragem.cidadeOrigem,
        },
      });
    }),
  );

  app.get(
    '/api/admin/notifications',
    requireAuth,
    requireAdmin,
    asyncRoute(async (_req, res) => {
      const rows = await db
        .select({
          notification: notifications,
          paragem_nome: paragens.nome,
        })
        .from(notifications)
        .leftJoin(paragens, eq(paragens.id, notifications.paragemId))
        .orderBy(desc(notifications.createdAt));

      res.json({
        notifications: rows.map((r) => ({
          ...toSnakeNotification(r.notification),
          paragem_nome: r.paragem_nome ?? null,
        })),
      });
    }),
  );

  app.patch(
    '/api/admin/notifications/read-all',
    requireAuth,
    requireAdmin,
    asyncRoute(async (_req, res) => {
      await db.update(notifications).set({ lida: 1 });
      res.json({ ok: true });
    }),
  );

  app.patch(
    '/api/admin/notifications/:id/read',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      await db
        .update(notifications)
        .set({ lida: 1 })
        .where(eq(notifications.id, String(req.params.id)));
      res.json({ ok: true });
    }),
  );

  app.get(
    '/api/admin/logs',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const search = String(req.query.search ?? '')
        .trim()
        .toLowerCase();

      const rows = search
        ? await db
            .select()
            .from(activityLogs)
            .where(
              or(
                sql`LOWER(${activityLogs.actorName}) LIKE ${`%${search}%`}`,
                sql`LOWER(${activityLogs.acao}) LIKE ${`%${search}%`}`,
                sql`LOWER(${activityLogs.entidade}) LIKE ${`%${search}%`}`,
                sql`LOWER(COALESCE(${activityLogs.detalhes}, '')) LIKE ${`%${search}%`}`,
              ),
            )
            .orderBy(desc(activityLogs.createdAt))
            .limit(300)
        : await db
            .select()
            .from(activityLogs)
            .orderBy(desc(activityLogs.createdAt))
            .limit(300);

      res.json({ logs: rows.map(toSnakeLog) });
    }),
  );

  app.delete(
    '/api/admin/logs/:id',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const logId = String(req.params.id);
      const existing = await db
        .select({ id: activityLogs.id })
        .from(activityLogs)
        .where(eq(activityLogs.id, logId))
        .limit(1);

      if (existing.length === 0) {
        res.status(404).json({ error: 'Registo de histórico não encontrado.' });
        return;
      }

      await db.delete(activityLogs).where(eq(activityLogs.id, logId));
      res.json({ ok: true });
    }),
  );

  app.delete(
    '/api/admin/logs',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      await db.delete(activityLogs);
      await recordActivityLog({
        actorProfileId: req.profile!.id,
        actorName: req.profile!.full_name,
        actorRole: req.profile!.role,
        acao: 'LIMPAR_HISTORICO_ADMIN',
        entidade: 'activity_logs',
        entidadeId: 'all',
        resultado: 'REGISTADO',
        detalhes: 'Histórico anterior limpo pelo Administrador Master (rasto de auditoria preservado).',
      });
      res.json({ ok: true });
    }),
  );

  app.get(
    '/api/admin/settings',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const [rows, activeCities] = await Promise.all([
        db
          .select({ key: platformSettings.key, value: platformSettings.value })
          .from(platformSettings),
        getActiveCities(),
      ]);

      const settings: Record<string, string> = {};
      for (const r of rows) {
        settings[r.key] = r.value;
      }

      res.json({
        profile: sanitizeProfile(req.profile!),
        cities: activeCities,
        settings,
      });
    }),
  );

  app.put(
    '/api/admin/settings',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const fullName = String(req.body?.fullName ?? req.profile!.full_name).trim();
      const email = String(req.body?.email ?? req.profile!.email ?? '')
        .trim()
        .toLowerCase();
      const currentPassword = String(req.body?.currentPassword ?? '');
      const newPassword = String(req.body?.newPassword ?? '');

      if (fullName.length < 3) {
        res.status(400).json({ error: 'Nome do administrador inválido.' });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Email administrativo inválido.' });
        return;
      }

      const dupEmail = await db
        .select({ id: profiles.id })
        .from(profiles)
        .where(and(sql`LOWER(${profiles.email}) = ${email}`, ne(profiles.id, req.profile!.id)))
        .limit(1);
      if (dupEmail.length > 0) {
        res.status(409).json({ error: 'Este email já está em utilização.' });
        return;
      }

      let nextPasswordHash = req.profile!.password_hash;
      if (newPassword) {
        if (!currentPassword || !verifyPassword(currentPassword, req.profile!.password_hash)) {
          res.status(400).json({ error: 'A palavra-passe atual está incorreta.' });
          return;
        }
        if (newPassword.length < 6) {
          res
            .status(400)
            .json({ error: 'A nova palavra-passe deve ter pelo menos 6 caracteres.' });
          return;
        }
        nextPasswordHash = hashPassword(newPassword);
      }

      const now = nowIso();
      const allowedKeys = [
        'brand_name',
        'contact_phone',
        'contact_email',
        'notify_new_paragem',
        'notify_validation',
        'notify_voyages',
      ];

      const updatedProfile = await db.transaction(async (tx) => {
        const [prof] = await tx
          .update(profiles)
          .set({
            fullName,
            email,
            passwordHash: nextPasswordHash,
            updatedAt: now,
          })
          .where(eq(profiles.id, req.profile!.id))
          .returning();

        if (req.body?.settings && typeof req.body.settings === 'object') {
          for (const k of allowedKeys) {
            if (req.body.settings[k] !== undefined) {
              const val = String(req.body.settings[k]);
              await tx
                .insert(platformSettings)
                .values({ key: k, value: val, updatedAt: now })
                .onConflictDoUpdate({
                  target: platformSettings.key,
                  set: { value: val, updatedAt: now },
                });
            }
          }
        }

        await tx.insert(activityLogs).values({
          id: newId('log'),
          actorProfileId: req.profile!.id,
          actorName: fullName,
          actorRole: req.profile!.role,
          acao: 'ATUALIZAR_DEFINICOES_MASTER',
          entidade: 'platform_settings',
          entidadeId: req.profile!.id,
          resultado: 'SUCESSO',
          detalhes: 'Configurações do Administrador Master atualizadas.',
          createdAt: now,
        });

        return prof;
      });

      res.json({ profile: sanitizeProfile(toSnakeProfile(updatedProfile)) });
    }),
  );

  app.post(
    '/api/admin/cities',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const name = String(req.body?.name ?? '').trim();
      const lat =
        req.body?.lat !== undefined && req.body?.lat !== '' ? Number(req.body.lat) : null;
      const lng =
        req.body?.lng !== undefined && req.body?.lng !== '' ? Number(req.body.lng) : null;

      if (name.length < 2) {
        res.status(400).json({ error: 'Indique o nome da cidade.' });
        return;
      }

      const latVal = lat !== null && Number.isFinite(lat) ? lat : null;
      const lngVal = lng !== null && Number.isFinite(lng) ? lng : null;

      await db
        .insert(cities)
        .values({
          name,
          lat: latVal,
          lng: lngVal,
          active: 1,
          createdAt: nowIso(),
        })
        .onConflictDoUpdate({
          target: cities.name,
          set: {
            active: 1,
            lat: latVal,
            lng: lngVal,
          },
        });

      await recordActivityLog({
        actorProfileId: req.profile!.id,
        actorName: req.profile!.full_name,
        actorRole: req.profile!.role,
        acao: 'ADICIONAR_CIDADE',
        entidade: 'cities',
        entidadeId: name,
        resultado: 'SUCESSO',
        detalhes: `Cidade "${name}" ativada na lista oficial da plataforma.`,
      });

      res.status(201).json({ cities: await getActiveCities() });
    }),
  );

  app.delete(
    '/api/admin/cities/:name',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const name = String(req.params.name ?? '').trim();
      if (['Bissau', 'Gabú', 'Bafatá'].includes(name)) {
        res.status(400).json({
          error:
            'As cidades iniciais obrigatórias (Bissau, Gabú, Bafatá) não podem ser removidas.',
        });
        return;
      }

      const used = await db
        .select({ id: paragens.id })
        .from(paragens)
        .where(or(eq(paragens.cidadeOrigem, name), eq(paragens.cidadeDestino, name)))
        .limit(1);

      if (used.length > 0) {
        res.status(409).json({
          error: 'Esta cidade está associada a paragens registadas e não pode ser removida.',
        });
        return;
      }

      await db.delete(cities).where(eq(cities.name, name));
      res.json({ cities: await getActiveCities() });
    }),
  );

  // =========================================================================
  // ADMIN MASTER BIOMETRIC PASSKEY MANAGEMENT (WebAuthn)
  // =========================================================================

  app.get(
    '/api/admin/security/passkeys',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const [rows, policyRow] = await Promise.all([
        db
          .select({
            id: adminPasskeys.id,
            deviceName: adminPasskeys.deviceName,
            lastUsedAt: adminPasskeys.lastUsedAt,
            createdAt: adminPasskeys.createdAt,
          })
          .from(adminPasskeys)
          .where(eq(adminPasskeys.profileId, req.profile!.id))
          .orderBy(desc(adminPasskeys.createdAt)),
        db
          .select({ value: platformSettings.value })
          .from(platformSettings)
          .where(eq(platformSettings.key, 'require_biometric_2fa'))
          .limit(1),
      ]);

      res.json({
        passkeys: rows.map((r) => ({
          id: r.id,
          device_name: r.deviceName,
          last_used_at: r.lastUsedAt,
          created_at: r.createdAt,
        })),
        require_biometric_2fa: policyRow[0]?.value === 'true' && rows.length > 0,
      });
    }),
  );

  app.post(
    '/api/admin/security/passkeys/register/start',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const ctx = resolveWebAuthnContext(req);
      if (!ctx) {
        res.status(400).json({
          error:
            'A biometria requer acesso seguro (HTTPS) no link direto ou app instalado.',
        });
        return;
      }

      const existing = await db
        .select({
          credentialId: adminPasskeys.credentialId,
          transports: adminPasskeys.transports,
        })
        .from(adminPasskeys)
        .where(eq(adminPasskeys.profileId, req.profile!.id));

      const options = await generateRegistrationOptions({
        rpName: 'Guiné-Go Admin',
        rpID: ctx.rpID,
        userID: new Uint8Array(Buffer.from(req.profile!.id, 'utf8')),
        userName: req.profile!.email || req.profile!.full_name,
        userDisplayName: req.profile!.full_name,
        attestationType: 'none',
        excludeCredentials: existing.map((e) => ({
          id: e.credentialId,
          transports: parsePasskeyTransports(e.transports),
        })),
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          residentKey: 'preferred',
          userVerification: 'required',
        },
        preferredAuthenticatorType: 'localDevice',
      });

      const challengeId = storeWebAuthnChallenge({
        type: 'reg',
        challenge: options.challenge,
        rpID: ctx.rpID,
        expectedOrigin: ctx.expectedOrigin,
        profileId: req.profile!.id,
      });

      res.json({ challengeId, options });
    }),
  );

  app.post(
    '/api/admin/security/passkeys/register/finish',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const challengeId = String(req.body?.challengeId ?? '').trim();
      const deviceName =
        String(req.body?.deviceName ?? '').trim().slice(0, 60) || 'Telemóvel Administrador';
      const response = req.body?.response;

      if (!challengeId || !response || typeof response !== 'object') {
        res.status(400).json({ error: 'Dados de registo biométrico em falta.' });
        return;
      }

      const entry = consumeWebAuthnChallenge(challengeId, 'reg');
      if (!entry || entry.profileId !== req.profile!.id) {
        res.status(400).json({ error: 'Pedido biométrico expirado. Tente novamente.' });
        return;
      }

      let verification;
      try {
        verification = await verifyRegistrationResponse({
          response,
          expectedChallenge: entry.challenge,
          expectedOrigin: entry.expectedOrigin,
          expectedRPID: entry.rpID,
          requireUserVerification: true,
        });
      } catch (err) {
        res.status(400).json({
          error:
            err instanceof Error
              ? `Falha ao validar biometria: ${err.message}`
              : 'Falha ao validar biometria do aparelho.',
        });
        return;
      }

      if (!verification.verified || !verification.registrationInfo) {
        res.status(400).json({ error: 'Não foi possível confirmar a biometria.' });
        return;
      }

      const { credential } = verification.registrationInfo;
      const now = nowIso();
      const passkeyId = newId('pk');

      await db.insert(adminPasskeys).values({
        id: passkeyId,
        profileId: req.profile!.id,
        credentialId: credential.id,
        publicKey: Buffer.from(credential.publicKey).toString('base64url'),
        counter: credential.counter,
        deviceName,
        transports: credential.transports ? JSON.stringify(credential.transports) : null,
        lastUsedAt: null,
        createdAt: now,
      });

      await recordActivityLog({
        actorProfileId: req.profile!.id,
        actorName: req.profile!.full_name,
        actorRole: req.profile!.role,
        acao: 'REGISTO_BIOMETRIA_ADMIN',
        entidade: 'admin_passkeys',
        entidadeId: passkeyId,
        resultado: 'SUCESSO',
        detalhes: `Impressão digital / biometria "${deviceName}" registada (${entry.rpID}).`,
      });

      res.status(201).json({
        passkey: {
          id: passkeyId,
          device_name: deviceName,
          last_used_at: null,
          created_at: now,
        },
      });
    }),
  );

  app.delete(
    '/api/admin/security/passkeys/:id',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const id = String(req.params.id ?? '').trim();
      const deleted = await db
        .delete(adminPasskeys)
        .where(and(eq(adminPasskeys.id, id), eq(adminPasskeys.profileId, req.profile!.id)))
        .returning({ id: adminPasskeys.id, deviceName: adminPasskeys.deviceName });

      if (deleted.length === 0) {
        res.status(404).json({ error: 'Dispositivo biométrico não encontrado.' });
        return;
      }

      const remaining = await db
        .select({ id: adminPasskeys.id })
        .from(adminPasskeys)
        .where(eq(adminPasskeys.profileId, req.profile!.id))
        .limit(1);

      const now = nowIso();
      if (remaining.length === 0) {
        await db
          .insert(platformSettings)
          .values({ key: 'require_biometric_2fa', value: 'false', updatedAt: now })
          .onConflictDoUpdate({
            target: platformSettings.key,
            set: { value: 'false', updatedAt: now },
          });
      }

      await recordActivityLog({
        actorProfileId: req.profile!.id,
        actorName: req.profile!.full_name,
        actorRole: req.profile!.role,
        acao: 'REMOCAO_BIOMETRIA_ADMIN',
        entidade: 'admin_passkeys',
        entidadeId: id,
        resultado: 'SUCESSO',
        detalhes: `Dispositivo biométrico "${deleted[0].deviceName}" removido.`,
      });

      res.json({ ok: true, require_biometric_2fa_reset: remaining.length === 0 });
    }),
  );

  app.patch(
    '/api/admin/security/biometric-policy',
    requireAuth,
    requireAdmin,
    asyncRoute(async (req, res) => {
      const enabled = Boolean(req.body?.requireBiometric2fa);
      if (enabled) {
        const passkeys = await db
          .select({ id: adminPasskeys.id })
          .from(adminPasskeys)
          .where(eq(adminPasskeys.profileId, req.profile!.id))
          .limit(1);
        if (passkeys.length === 0) {
          res.status(400).json({
            error: 'Registe primeiro pelo menos uma impressão digital antes de exigir dupla verificação.',
          });
          return;
        }
      }

      const now = nowIso();
      const val = enabled ? 'true' : 'false';
      await db
        .insert(platformSettings)
        .values({ key: 'require_biometric_2fa', value: val, updatedAt: now })
        .onConflictDoUpdate({
          target: platformSettings.key,
          set: { value: val, updatedAt: now },
        });

      await recordActivityLog({
        actorProfileId: req.profile!.id,
        actorName: req.profile!.full_name,
        actorRole: req.profile!.role,
        acao: 'POLITICA_BIOMETRIA_ADMIN',
        entidade: 'platform_settings',
        entidadeId: 'require_biometric_2fa',
        resultado: enabled ? 'ATIVADO' : 'DESATIVADO',
        detalhes: enabled
          ? 'Exigência de Impressão Digital após Google/Senha ativada.'
          : 'Exigência de Impressão Digital após Google/Senha desativada.',
      });

      res.json({ require_biometric_2fa: enabled });
    }),
  );

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: 'Erro interno no servidor.' });
  });

  // =========================================================================
  // VITE / STATIC SERVING
  // =========================================================================

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(3000, '0.0.0.0', () => {
    console.log('Guiné-Go server running on http://0.0.0.0:3000');
    void ensureDbInitialized().catch((err) => {
      console.error('Database startup warmup warning:', err);
    });
  });
}

startServer().catch((err) => {
  console.error('Failed to start Guiné-Go server:', err);
  process.exit(1);
});
