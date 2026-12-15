import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  AGENT_DEFINITIONS,
  discoverReferences,
  extractIdeaFromUrl,
  getAiClient,
  processUrlToIdeasOrBigIdea,
  runAgentChat,
  runDnaAgent,
  runInsightAgent,
  runMasterAgent,
  runProductionAgent,
  runShowDesignAgent,
  runTransformEngine,
} from './server/agents.ts';
import { generateCreakaWorkbook, type ExportPayload } from './server/excelExport.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '4mb' }));

// Server-side Admin Authentication (process.env.ADMIN_PASSCODE overrides first-run claimed scrypt hash)
const ADMIN_CRED_FILE = path.resolve(__dirname, '.creaka-admin-credential.json');
const MEMBERS_STORE_FILE = path.resolve(__dirname, '.creaka-members.json');
const CONSULTATIONS_STORE_FILE = path.resolve(__dirname, '.creaka-consultations.json');
const ADMIN_SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const MEMBER_SESSION_SECRET =
  process.env.MEMBER_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

interface StoredAdminHash {
  salt: string;
  hashHex: string;
}

function loadClaimedAdminHash(): StoredAdminHash | null {
  try {
    if (fs.existsSync(ADMIN_CRED_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ADMIN_CRED_FILE, 'utf-8')) as StoredAdminHash;
      if (parsed?.salt && parsed?.hashHex) return parsed;
    }
  } catch {
    // Ignore unreadable credential file
  }
  return null;
}

let claimedAdminHash: StoredAdminHash | null = loadClaimedAdminHash();

function saveClaimedAdminHash(cred: StoredAdminHash) {
  claimedAdminHash = cred;
  try {
    fs.writeFileSync(ADMIN_CRED_FILE, JSON.stringify(cred), { mode: 0o600 });
  } catch {
    // Fallback to in-memory only if filesystem is read-only
  }
}

function getAdminAuthMode(): 'env' | 'claimed' | 'unclaimed' {
  if (process.env.ADMIN_PASSCODE?.trim()) return 'env';
  if (claimedAdminHash) return 'claimed';
  return 'unclaimed';
}

function verifyAdminPassword(password: string): boolean {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    const a = crypto.createHash('sha256').update(password).digest();
    const b = crypto.createHash('sha256').update(envPass).digest();
    return crypto.timingSafeEqual(a, b);
  }
  if (!claimedAdminHash) return false;
  const derived = crypto.scryptSync(password, claimedAdminHash.salt, 64);
  const expected = Buffer.from(claimedAdminHash.hashHex, 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

function issueAdminBearerToken(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + 8 * 60 * 60 * 1000;
  const payloadB64 = Buffer.from(JSON.stringify({ role: 'admin', exp: expiresAt })).toString(
    'base64url'
  );
  const sig = crypto
    .createHmac('sha256', ADMIN_SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return { token: `${payloadB64}.${sig}`, expiresAt };
}

function verifyAdminBearerToken(authHeader: string | undefined): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const raw = authHeader.slice(7).trim();
  const parts = raw.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac('sha256', ADMIN_SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  const sigBuf = Buffer.from(sigB64);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function getFirebaseWebApiKey(): string | null {
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { apiKey?: string };
      return parsed.apiKey || null;
    }
  } catch {
    // Ignore
  }
  return null;
}

async function verifyFirebaseToken(authHeader: string | undefined): Promise<{
  uid: string;
  email: string;
  emailVerified: boolean;
} | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  const webApiKey = getFirebaseWebApiKey();
  if (!idToken || !webApiKey) return null;

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(webApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user.email) return null;
    return {
      uid: user.localId,
      email: user.email,
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return null;
  }
}

function handleError(res: Response, err: unknown, context: string) {
  console.error(`[${context}] error:`, err);
  const message = err instanceof Error ? err.message : 'Unexpected server error';
  const status =
    message.includes('API_KEY_INVALID') || message.includes('not configured')
      ? 400
      : message.includes('PERMISSION_DENIED')
        ? 403
        : message.includes('RESOURCE_EXHAUSTED')
          ? 429
          : 500;
  res.status(status).json({ error: message });
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'CreAkA API' });
});

app.get('/api/agents/definitions', (_req: Request, res: Response) => {
  res.json({ agents: AGENT_DEFINITIONS });
});

app.get('/api/integrations/status', (_req: Request, res: Response) => {
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const youtubeConfigured = Boolean(process.env.YOUTUBE_API_KEY?.trim());
  const metaConfigured = Boolean(process.env.META_ACCESS_TOKEN?.trim());
  const tiktokConfigured = Boolean(
    process.env.TIKTOK_CLIENT_KEY?.trim() && process.env.TIKTOK_CLIENT_SECRET?.trim()
  );
  const pinterestConfigured = Boolean(process.env.PINTEREST_ACCESS_TOKEN?.trim());
  const firebaseConfigured = fs.existsSync(path.resolve(__dirname, 'firebase-applet-config.json'));

  res.json({
    integrations: [
      {
        id: 'gemini',
        name: 'Gemini AI Engine',
        status: geminiConfigured ? 'CONNECTED' : 'NOT CONFIGURED',
        details: geminiConfigured
          ? 'Server-side @google/genai active (gemini-4-hydrogen)'
          : 'Missing GEMINI_API_KEY in server secrets',
      },
      {
        id: 'google-search',
        name: 'Google Search Grounding',
        status: geminiConfigured ? 'CONNECTED' : 'NOT CONFIGURED',
        details: geminiConfigured
          ? 'Live web & social index grounding enabled via Gemini'
          : 'Requires GEMINI_API_KEY',
      },
      {
        id: 'youtube',
        name: 'YouTube Data API v3',
        status: youtubeConfigured ? 'CONNECTED' : 'NOT CONFIGURED',
        details: youtubeConfigured
          ? 'search.list & live video metadata discovery enabled'
          : 'Optional YOUTUBE_API_KEY not configured (falling back to Google Search Grounding + manual URL import)',
      },
      {
        id: 'tiktok',
        name: 'TikTok Integration',
        status: tiktokConfigured ? 'CONNECTED' : 'AUTHORIZATION REQUIRED',
        details: tiktokConfigured
          ? 'Authorized TikTok client configured'
          : 'Requires TIKTOK_CLIENT_KEY & TIKTOK_CLIENT_SECRET (supports indexed search & manual URL import)',
      },
      {
        id: 'meta',
        name: 'Instagram & Facebook (Meta Graph)',
        status: metaConfigured ? 'CONNECTED' : 'AUTHORIZATION REQUIRED',
        details: metaConfigured
          ? 'Meta Graph token configured'
          : 'Requires META_ACCESS_TOKEN (supports public URL import)',
      },
      {
        id: 'pinterest',
        name: 'Pinterest Integration',
        status: pinterestConfigured ? 'CONNECTED' : 'NOT CONFIGURED',
        details: pinterestConfigured
          ? 'Pinterest access token configured'
          : 'Requires PINTEREST_ACCESS_TOKEN (supports public URL import)',
      },
      {
        id: 'firebase',
        name: 'Firebase Auth & Firestore',
        status: firebaseConfigured ? 'CONNECTED' : 'NOT CONFIGURED',
        details: firebaseConfigured
          ? 'Provisioned Firestore database & Google Auth active'
          : 'Firebase config missing',
      },
    ],
  });
});

app.post('/api/integrations/test', async (req: Request, res: Response) => {
  try {
    const { integrationId } = req.body as { integrationId?: string };
    if (integrationId === 'gemini' || integrationId === 'google-search') {
      const ai = getAiClient();
      const probe = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: 'Ping',
      });
      return res.json({ ok: true, status: 'CONNECTED', message: `Response received (${probe.text?.length ?? 0} chars)` });
    }
    if (integrationId === 'youtube') {
      const ytKey = process.env.YOUTUBE_API_KEY?.trim();
      if (!ytKey) {
        return res.status(400).json({ ok: false, status: 'NOT CONFIGURED', error: 'YOUTUBE_API_KEY is not set' });
      }
      const probe = await fetch(
        `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=1&q=stage+performance&key=${encodeURIComponent(ytKey)}`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (!probe.ok) {
        return res.status(probe.status).json({ ok: false, status: 'API ERROR', error: `YouTube API returned ${probe.status}` });
      }
      return res.json({ ok: true, status: 'CONNECTED', message: 'YouTube Data API v3 reachable' });
    }
    res.json({ ok: false, status: 'NOT CONFIGURED', error: 'Integration credentials not configured on server' });
  } catch (err) {
    handleError(res, err, 'integrations/test');
  }
});

// 1. Reference Discovery (YouTube API v3 + Google Search Grounding + 6-Dim Ranking)
app.post('/api/references/search', async (req: Request, res: Response) => {
  try {
    const { query, brief, dna, platforms, categoryFilter } = req.body;
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ error: 'กรุณาระบุโจทย์หรือคำค้นหา (query)' });
    }
    const result = await discoverReferences({ query, brief, dna, platforms, categoryFilter });
    res.json(result);
  } catch (err) {
    handleError(res, err, 'references/search');
  }
});

// 2. Import Reference URL safely (SSRF-guarded public fetch + Gemini urlContext idea extraction)
app.post('/api/references/import', async (req: Request, res: Response) => {
  try {
    const { url, title, category, notes, brief, dna } = req.body as {
      url?: string;
      title?: string;
      category?: string;
      notes?: string;
      brief?: unknown;
      dna?: unknown;
    };
    if (!url || typeof url !== 'string') {
      return res.status(400).json({ error: 'กรุณาระบุ URL ของ Reference' });
    }
    const { ideaRef, ideaSummary } = await extractIdeaFromUrl({
      url,
      title,
      category,
      notes,
      brief,
      dna,
    });
    return res.json({ ...ideaRef, ideaSummary });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'ไม่สามารถนำเข้า URL ได้';
    if (
      msg.includes('URL') ||
      msg.includes('http://') ||
      msg.includes('เครือข่าย') ||
      msg.includes('IP') ||
      msg.includes('โดเมน')
    ) {
      return res.status(400).json({ error: msg });
    }
    handleError(res, err, 'references/import');
  }
});

// 2B. URL-to-Idea / Find Similar / Create Big Idea Engine
app.post('/api/ideas/from-url', async (req: Request, res: Response) => {
  try {
    const { url, action, title, notes, category, brief, dna } = req.body as {
      url?: unknown;
      action?: unknown;
      title?: unknown;
      notes?: unknown;
      category?: unknown;
      brief?: unknown;
      dna?: unknown;
    };
    if (typeof url !== 'string' || !url.trim()) {
      return res.status(400).json({ error: 'กรุณาระบุ URL ที่ต้องการดึงไอเดียหรือสร้าง Big Idea' });
    }
    const normalizedAction =
      action === 'find-similar' || action === 'create-big-idea' ? action : 'save-idea';

    const result = await processUrlToIdeasOrBigIdea({
      url,
      action: normalizedAction,
      title: typeof title === 'string' ? title : undefined,
      notes: typeof notes === 'string' ? notes : undefined,
      category: typeof category === 'string' ? category : undefined,
      brief,
      dna,
    });
    return res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'ไม่สามารถประมวลผล URL ได้';
    if (
      msg.includes('URL') ||
      msg.includes('http://') ||
      msg.includes('เครือข่าย') ||
      msg.includes('IP') ||
      msg.includes('โดเมน')
    ) {
      return res.status(400).json({ error: msg });
    }
    handleError(res, err, 'ideas/from-url');
  }
});

// 3. Analyze Reference (Insight Agent 15 Dimensions)
app.post('/api/references/analyze', async (req: Request, res: Response) => {
  try {
    const result = await runInsightAgent(req.body);
    res.json(result);
  } catch (err) {
    handleError(res, err, 'references/analyze');
  }
});

// 4. Creative Transformation Engine (6-Step TRANSFORM.)
app.post('/api/creative/transform', async (req: Request, res: Response) => {
  try {
    const result = await runTransformEngine(req.body);
    res.json(result);
  } catch (err) {
    handleError(res, err, 'creative/transform');
  }
});

// 5. Creative Generation (Big Idea / Show Design / Production)
app.post('/api/creative/generate', async (req: Request, res: Response) => {
  try {
    const { stage, brief, approvedBigIdea, dna, references, showConcept } = req.body;
    if (stage === 'show-design') {
      const result = await runShowDesignAgent({ brief, approvedBigIdea, dna, references });
      return res.json(result);
    }
    if (stage === 'production') {
      const result = await runProductionAgent({ brief, showConcept });
      return res.json(result);
    }
    const result = await runTransformEngine({ references: references || [], brief, dna });
    res.json(result);
  } catch (err) {
    handleError(res, err, 'creative/generate');
  }
});

// 6. Run Individual AI Agent or Chat
app.post('/api/agents/run', async (req: Request, res: Response) => {
  try {
    const { agentId, mode, message, payload } = req.body;
    if (mode === 'chat') {
      const chatRes = await runAgentChat({
        agentId: agentId || 'auto',
        message: message || '',
        projectContext: payload,
      });
      return res.json(chatRes);
    }

    if (agentId === 'master') {
      return res.json(await runMasterAgent(payload?.brief, payload?.dna));
    }
    if (agentId === 'dna') {
      return res.json(await runDnaAgent(payload));
    }
    if (agentId === 'insight') {
      return res.json(await runInsightAgent(payload));
    }
    if (agentId === 'big-idea') {
      return res.json(await runTransformEngine(payload));
    }
    if (agentId === 'show-design') {
      return res.json(await runShowDesignAgent(payload));
    }
    if (agentId === 'production') {
      return res.json(await runProductionAgent(payload));
    }
    return res.status(400).json({ error: `Unknown agentId: ${agentId}` });
  } catch (err) {
    handleError(res, err, 'agents/run');
  }
});

// 7. AUTO CREATE Orchestrator (Master -> DNA -> Reference -> Insight -> Big Idea, stops at Human Gate 01)
app.post('/api/projects/auto-create', async (req: Request, res: Response) => {
  try {
    const { query, brief, dna, platforms } = req.body;
    const masterPlan = await runMasterAgent(brief || { rawBrief: query }, dna);
    const discovery = await discoverReferences({ query, brief, dna, platforms });

    let insightResult = null;
    if (discovery.references.length > 0) {
      const topRef = discovery.references[0];
      insightResult = await runInsightAgent({
        title: topRef.title,
        sourcePlatform: topRef.sourcePlatform,
        originalUrl: topRef.originalUrl,
        creativeNotes: topRef.creativePotential,
        evidenceAvailable: topRef.evidenceAvailable,
        brief,
      });
    }

    const transformResult = await runTransformEngine({
      references:
        discovery.references.length > 0
          ? discovery.references.slice(0, 3)
          : discovery.searchQueries.slice(0, 3),
      brief: brief || { rawBrief: query, extracted: discovery.extractedBrief },
      dna,
    });

    res.json({
      masterPlan,
      discovery,
      insightResult,
      transformResult,
      gateStatus: 'HUMAN GATE 01 REQUIRED',
    });
  } catch (err) {
    handleError(res, err, 'projects/auto-create');
  }
});

// 8. Admin Authentication (First-run claim + scrypt/timingSafeEqual verification)
app.get('/api/admin/auth-status', (_req: Request, res: Response) => {
  const mode = getAdminAuthMode();
  res.json({ configured: mode !== 'unclaimed', mode });
});

app.post('/api/admin/claim', (req: Request, res: Response) => {
  if (getAdminAuthMode() !== 'unclaimed') {
    return res.status(409).json({
      error: 'รหัสผ่านผู้ดูแลระบบถูกตั้งค่าไว้แล้ว กรุณาเข้าสู่ระบบด้วยรหัสผ่านเดิม',
    });
  }
  const { password } = req.body as { password?: unknown };
  if (typeof password !== 'string' || password.length < 4 || password.length > 128) {
    return res.status(400).json({
      error: 'กรุณากำหนดรหัสผ่านอย่างน้อย 4 ตัวอักษร (สูงสุด 128 ตัวอักษร)',
    });
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hashHex = crypto.scryptSync(password, salt, 64).toString('hex');
  saveClaimedAdminHash({ salt, hashHex });
  const session = issueAdminBearerToken();
  return res.json({ ok: true, ...session });
});

app.post('/api/admin/login', (req: Request, res: Response) => {
  const mode = getAdminAuthMode();
  if (mode === 'unclaimed') {
    return res.status(412).json({
      error: 'ยังไม่ได้ตั้งค่ารหัสผ่านผู้ดูแลระบบครั้งแรก',
      needsClaim: true,
    });
  }
  const { password } = req.body as { password?: unknown };
  if (typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'กรุณาระบุรหัสผ่าน' });
  }
  if (!verifyAdminPassword(password)) {
    return res.status(401).json({ error: 'รหัสผ่านผู้ดูแลระบบไม่ถูกต้อง' });
  }
  const session = issueAdminBearerToken();
  return res.json({ ok: true, ...session });
});

app.get('/api/admin/verify', (req: Request, res: Response) => {
  const valid = verifyAdminBearerToken(req.headers.authorization);
  return res.json({ valid });
});

// 9. Admin Excel Database Export (.xlsx via ExcelJS)
app.post('/api/admin/export-excel', async (req: Request, res: Response) => {
  try {
    const { payload } = req.body as {
      payload: ExportPayload;
    };

    const hasAdminBearer = verifyAdminBearerToken(req.headers.authorization);
    if (!hasAdminBearer) {
      const verifiedUser = await verifyFirebaseToken(req.headers.authorization);
      if (
        !verifiedUser ||
        !verifiedUser.emailVerified ||
        verifiedUser.email !== 'sahapon.yee@dpu.ac.th'
      ) {
        return res.status(403).json({
          error: 'Unauthorized: กรุณาเข้าสู่ระบบผู้ดูแลระบบ (Admin) ก่อนส่งออกไฟล์ Excel',
        });
      }
    }

    const buffer = await generateCreakaWorkbook(payload);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `CreAkA_Lead_Database_${dateStamp}.xlsx`;

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  } catch (err) {
    handleError(res, err, 'admin/export-excel');
  }
});

// 10. Member Registration & Authentication (Salted scrypt + HMAC-SHA256 Bearer Tokens)
interface StoredMemberRecord {
  uid: string;
  fullName: string;
  nickname: string;
  stageName: string;
  email: string;
  phone: string;
  organization: string;
  creativeRole: string;
  userSegments: string[];
  favoriteMusicGenres: string;
  acquisitionSource: string;
  privacyAcknowledged: boolean;
  aiAnalysisConsent: boolean;
  marketingConsent: boolean;
  communityConsent: boolean;
  registrationDate: string;
  lastActiveDate: string;
  passwordSalt: string;
  passwordHashHex: string;
}

function loadMembersStore(): StoredMemberRecord[] {
  try {
    if (fs.existsSync(MEMBERS_STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(MEMBERS_STORE_FILE, 'utf-8'));
      if (Array.isArray(parsed)) return parsed as StoredMemberRecord[];
    }
  } catch {
    // Ignore unreadable member file
  }
  return [];
}

let membersStore: StoredMemberRecord[] = loadMembersStore();

function saveMembersStore(records: StoredMemberRecord[]) {
  membersStore = records;
  try {
    fs.writeFileSync(MEMBERS_STORE_FILE, JSON.stringify(records, null, 2), { mode: 0o600 });
  } catch {
    // Fallback to in-memory if filesystem is read-only
  }
}

function toPublicMember(m: StoredMemberRecord) {
  return {
    uid: m.uid,
    fullName: m.fullName,
    nickname: m.nickname,
    stageName: m.stageName,
    email: m.email,
    phone: m.phone,
    organization: m.organization,
    creativeRole: m.creativeRole,
    userSegments: m.userSegments,
    favoriteMusicGenres: m.favoriteMusicGenres,
    acquisitionSource: m.acquisitionSource,
    privacyAcknowledged: m.privacyAcknowledged,
    aiAnalysisConsent: m.aiAnalysisConsent,
    marketingConsent: m.marketingConsent,
    communityConsent: m.communityConsent,
    registrationDate: m.registrationDate,
    lastActiveDate: m.lastActiveDate,
  };
}

function issueMemberBearerToken(uid: string, email: string): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
  const payloadB64 = Buffer.from(
    JSON.stringify({ role: 'member', uid, email, exp: expiresAt })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', MEMBER_SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return { token: `${payloadB64}.${sig}`, expiresAt };
}

function verifyMemberBearerToken(
  authHeader: string | undefined
): { uid: string; email: string } | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const raw = authHeader.slice(7).trim();
  const parts = raw.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac('sha256', MEMBER_SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  const sigBuf = Buffer.from(sigB64);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as {
      role?: string;
      uid?: string;
      email?: string;
      exp?: number;
    };
    if (
      decoded.role === 'member' &&
      typeof decoded.uid === 'string' &&
      typeof decoded.email === 'string' &&
      typeof decoded.exp === 'number' &&
      decoded.exp > Date.now()
    ) {
      return { uid: decoded.uid, email: decoded.email };
    }
  } catch {
    return null;
  }
  return null;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

app.post('/api/members/register', (req: Request, res: Response) => {
  const body = req.body as Record<string, unknown>;
  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const nickname = typeof body.nickname === 'string' ? body.nickname.trim().slice(0, 60) : '';
  const stageName = typeof body.stageName === 'string' ? body.stageName.trim().slice(0, 80) : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) : '';
  const organization =
    typeof body.organization === 'string' ? body.organization.trim().slice(0, 120) : '';
  const creativeRole =
    typeof body.creativeRole === 'string' && body.creativeRole.trim()
      ? body.creativeRole.trim().slice(0, 80)
      : 'Creative Show';
  const favoriteMusicGenres =
    typeof body.favoriteMusicGenres === 'string'
      ? body.favoriteMusicGenres.trim().slice(0, 160)
      : '';
  const acquisitionSource =
    typeof body.acquisitionSource === 'string' && body.acquisitionSource.trim()
      ? body.acquisitionSource.trim().slice(0, 80)
      : 'Direct Member Signup';
  const userSegments = Array.isArray(body.userSegments)
    ? body.userSegments.filter((s): s is string => typeof s === 'string').slice(0, 6)
    : [creativeRole];

  const privacyAcknowledged = Boolean(body.privacyAcknowledged);
  const aiAnalysisConsent = Boolean(body.aiAnalysisConsent);
  const marketingConsent = Boolean(body.marketingConsent);
  const communityConsent = Boolean(body.communityConsent);

  if (!fullName || fullName.length < 2 || fullName.length > 120) {
    return res.status(400).json({ error: 'กรุณากรอกชื่อ-นามสกุล (อย่างน้อย 2 ตัวอักษร)' });
  }
  if (!EMAIL_REGEX.test(email) || email.length > 160) {
    return res.status(400).json({ error: 'รูปแบบอีเมลไม่ถูกต้อง' });
  }
  if (password.length < 6 || password.length > 128) {
    return res.status(400).json({ error: 'กรุณากำหนดรหัสผ่านอย่างน้อย 6 ตัวอักษร' });
  }
  if (!privacyAcknowledged) {
    return res
      .status(400)
      .json({ error: 'กรุณายอมรับนโยบายความเป็นส่วนตัว (Privacy Notice) ก่อนสมัครสมาชิก' });
  }

  if (membersStore.some((m) => m.email === email)) {
    return res
      .status(409)
      .json({ error: 'อีเมลนี้ถูกสมัครสมาชิกไว้แล้ว กรุณาเข้าสู่ระบบด้วยอีเมลเดิม' });
  }

  const today = new Date().toISOString().slice(0, 10);
  const uid = `mem-${crypto.randomUUID()}`;
  const passwordSalt = crypto.randomBytes(16).toString('hex');
  const passwordHashHex = crypto.scryptSync(password, passwordSalt, 64).toString('hex');

  const record: StoredMemberRecord = {
    uid,
    fullName,
    nickname: nickname || fullName.split(' ')[0] || '',
    stageName,
    email,
    phone,
    organization,
    creativeRole,
    userSegments: userSegments.length > 0 ? userSegments : [creativeRole],
    favoriteMusicGenres,
    acquisitionSource,
    privacyAcknowledged,
    aiAnalysisConsent,
    marketingConsent,
    communityConsent,
    registrationDate: today,
    lastActiveDate: today,
    passwordSalt,
    passwordHashHex,
  };

  saveMembersStore([record, ...membersStore]);
  const session = issueMemberBearerToken(record.uid, record.email);
  return res.status(201).json({ ok: true, ...session, member: toPublicMember(record) });
});

app.post('/api/members/login', (req: Request, res: Response) => {
  const body = req.body as Record<string, unknown>;
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!EMAIL_REGEX.test(email) || !password) {
    return res.status(400).json({ error: 'กรุณากรอกอีเมลและรหัสผ่านให้ครบถ้วน' });
  }

  const member = membersStore.find((m) => m.email === email);
  if (!member) {
    // Perform dummy scrypt check to prevent timing leak
    crypto.scryptSync(password, '0000000000000000', 64);
    return res.status(401).json({ error: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' });
  }

  const derived = crypto.scryptSync(password, member.passwordSalt, 64);
  const expected = Buffer.from(member.passwordHashHex, 'hex');
  if (derived.length !== expected.length || !crypto.timingSafeEqual(derived, expected)) {
    return res.status(401).json({ error: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' });
  }

  const today = new Date().toISOString().slice(0, 10);
  const updated: StoredMemberRecord = { ...member, lastActiveDate: today };
  saveMembersStore(membersStore.map((m) => (m.uid === member.uid ? updated : m)));

  const session = issueMemberBearerToken(updated.uid, updated.email);
  return res.json({ ok: true, ...session, member: toPublicMember(updated) });
});

app.get('/api/members/me', (req: Request, res: Response) => {
  const claims = verifyMemberBearerToken(req.headers.authorization);
  if (!claims) {
    return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบสมาชิกก่อนดำเนินการ' });
  }
  const member = membersStore.find((m) => m.uid === claims.uid);
  if (!member) {
    return res.status(404).json({ error: 'ไม่พบข้อมูลสมาชิก' });
  }
  return res.json({ member: toPublicMember(member) });
});

app.patch('/api/members/me', (req: Request, res: Response) => {
  const claims = verifyMemberBearerToken(req.headers.authorization);
  if (!claims) {
    return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบสมาชิกก่อนดำเนินการ' });
  }
  const existing = membersStore.find((m) => m.uid === claims.uid);
  if (!existing) {
    return res.status(404).json({ error: 'ไม่พบข้อมูลสมาชิก' });
  }

  const body = req.body as Record<string, unknown>;
  const fullName =
    typeof body.fullName === 'string' && body.fullName.trim().length >= 2
      ? body.fullName.trim().slice(0, 120)
      : existing.fullName;
  const nickname =
    typeof body.nickname === 'string' ? body.nickname.trim().slice(0, 60) : existing.nickname;
  const stageName =
    typeof body.stageName === 'string' ? body.stageName.trim().slice(0, 80) : existing.stageName;
  const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) : existing.phone;
  const organization =
    typeof body.organization === 'string'
      ? body.organization.trim().slice(0, 120)
      : existing.organization;
  const creativeRole =
    typeof body.creativeRole === 'string' && body.creativeRole.trim()
      ? body.creativeRole.trim().slice(0, 80)
      : existing.creativeRole;
  const favoriteMusicGenres =
    typeof body.favoriteMusicGenres === 'string'
      ? body.favoriteMusicGenres.trim().slice(0, 160)
      : existing.favoriteMusicGenres;
  const userSegments = Array.isArray(body.userSegments)
    ? body.userSegments.filter((s): s is string => typeof s === 'string').slice(0, 6)
    : existing.userSegments;

  const updated: StoredMemberRecord = {
    ...existing,
    fullName,
    nickname,
    stageName,
    phone,
    organization,
    creativeRole,
    favoriteMusicGenres,
    userSegments: userSegments.length > 0 ? userSegments : existing.userSegments,
    aiAnalysisConsent:
      typeof body.aiAnalysisConsent === 'boolean'
        ? body.aiAnalysisConsent
        : existing.aiAnalysisConsent,
    marketingConsent:
      typeof body.marketingConsent === 'boolean'
        ? body.marketingConsent
        : existing.marketingConsent,
    communityConsent:
      typeof body.communityConsent === 'boolean'
        ? body.communityConsent
        : existing.communityConsent,
    lastActiveDate: new Date().toISOString().slice(0, 10),
  };

  saveMembersStore(membersStore.map((m) => (m.uid === existing.uid ? updated : m)));
  return res.json({ ok: true, member: toPublicMember(updated) });
});

app.get('/api/admin/members', async (req: Request, res: Response) => {
  const hasAdminBearer = verifyAdminBearerToken(req.headers.authorization);
  if (!hasAdminBearer) {
    const verifiedUser = await verifyFirebaseToken(req.headers.authorization);
    if (
      !verifiedUser ||
      !verifiedUser.emailVerified ||
      verifiedUser.email !== 'sahapon.yee@dpu.ac.th'
    ) {
      return res.status(403).json({
        error: 'Unauthorized: กรุณาเข้าสู่ระบบผู้ดูแลระบบ (Admin) ก่อนดูรายชื่อสมาชิก',
      });
    }
  }
  return res.json({ members: membersStore.map(toPublicMember) });
});

// 11. Paid Private Creative Consultation System (Server-Authoritative Pricing & Payment Gate)
interface ConsultationPackageDef {
  id: string;
  title: string;
  subtitle: string;
  durationMinutes: number;
  priceThb: number;
  deliverables: string[];
}

const CONSULTATION_PACKAGES: ConsultationPackageDef[] = [
  {
    id: 'pkg-quick-audit',
    title: '1-ON-1 SHOW CONCEPT AUDIT',
    subtitle: 'วิเคราะห์โจทย์โชว์ + คัดกรอง Reference + ปรับ Big Idea แบบเร่งด่วน',
    durationMinutes: 45,
    priceThb: 1500,
    deliverables: [
      'Private Video Call หรือ Advisory Room ส่วนตัว 45 นาที',
      'ตรวจจุดแข็ง-จุดอ่อนของ Big Idea และ Reference ที่เตรียมไว้',
      'สรุป Show Direction & Action Plan ส่งมอบหลังจบเซสชัน',
    ],
  },
  {
    id: 'pkg-director-session',
    title: 'PRIVATE SHOW DIRECTOR SESSION',
    subtitle: 'ออกแบบโครงสร้างโชว์แบบตัวต่อตัวกับ Show Director (Stage + Music + Cue)',
    durationMinutes: 90,
    priceThb: 3500,
    deliverables: [
      'Private Session 90 นาที พร้อม Show Director & Creative Producer',
      'วางโครงสร้าง Opening → Climax → Finale พร้อม Timecode & Moodboard',
      'คำแนะนำด้าน Choreography, Lighting, Costume และ Production Constraints',
    ],
  },
  {
    id: 'pkg-full-retainer',
    title: 'FULL PRODUCTION BLUEPRINT ADVISORY',
    subtitle: 'ที่ปรึกษาส่วนตัวครบวงจร ตั้งแต่ Creative DNA จนถึงแผนผลิตและงบประมาณจริง',
    durationMinutes: 180,
    priceThb: 7900,
    deliverables: [
      'แบ่งปรึกษา 2 รอบ (รวม 180 นาที) พร้อมห้องแชทส่วนตัวต่อเนื่อง 14 วัน',
      'Master Concept Book + Cue Sheet + ประเมินงบประมาณและทีมผลิต',
      'ตรวจความพร้อมก่อนขึ้นเวทีจริง (Pre-Production Readiness Review)',
    ],
  },
];

interface StoredConsultationMessage {
  id: string;
  senderRole: 'member' | 'consultant';
  senderName: string;
  text: string;
  createdAt: string;
}

interface StoredConsultation {
  id: string;
  bookingCode: string;
  ownerUid: string;
  memberName: string;
  memberEmail: string;
  memberPhone: string;
  packageId: string;
  packageTitle: string;
  durationMinutes: number;
  amountThb: number;
  projectId: string;
  projectTitle: string;
  topic: string;
  confidentialBrief: string;
  preferredDate: string;
  preferredTimeSlot: string;
  channel: 'Video Call (Private Room)' | 'On-site Studio' | 'Private Text Advisory';
  ndaAccepted: boolean;
  paymentMethod: 'PROMPTPAY_SLIP' | 'STRIPE_CARD';
  paymentStatus: 'UNPAID' | 'SLIP_SUBMITTED' | 'PAID' | 'REFUNDED';
  paymentSlipRef: string;
  paymentSubmittedAt: string;
  paymentVerifiedAt: string;
  status:
    | 'PENDING_PAYMENT'
    | 'AWAITING_VERIFICATION'
    | 'CONFIRMED'
    | 'IN_SESSION'
    | 'COMPLETED'
    | 'CANCELLED';
  consultantName: string;
  meetingUrl: string;
  consultantNotes: string;
  messages: StoredConsultationMessage[];
  createdAt: string;
  updatedAt: string;
}

function loadConsultationsStore(): StoredConsultation[] {
  try {
    if (fs.existsSync(CONSULTATIONS_STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(CONSULTATIONS_STORE_FILE, 'utf-8'));
      if (Array.isArray(parsed)) return parsed as StoredConsultation[];
    }
  } catch {
    // Ignore unreadable file
  }
  return [];
}

let consultationsStore: StoredConsultation[] = loadConsultationsStore();

function saveConsultationsStore(records: StoredConsultation[]) {
  consultationsStore = records;
  try {
    fs.writeFileSync(CONSULTATIONS_STORE_FILE, JSON.stringify(records, null, 2), { mode: 0o600 });
  } catch {
    // Fallback to in-memory if filesystem is read-only
  }
}

async function isAdminAuthorizedRequest(req: Request): Promise<boolean> {
  if (verifyAdminBearerToken(req.headers.authorization)) return true;
  const verifiedUser = await verifyFirebaseToken(req.headers.authorization);
  return Boolean(
    verifiedUser && verifiedUser.emailVerified && verifiedUser.email === 'sahapon.yee@dpu.ac.th'
  );
}

function sanitizeSafeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

app.get('/api/consultations/packages', (_req: Request, res: Response) => {
  res.json({
    packages: CONSULTATION_PACKAGES,
    paymentConfig: {
      stripeEnabled: Boolean(process.env.STRIPE_SECRET_KEY?.trim()),
      promptPayId: process.env.CONSULTATION_PROMPTPAY_ID?.trim() || '',
      bankInfo: process.env.CONSULTATION_BANK_INFO?.trim() || '',
    },
  });
});

app.get('/api/consultations', (req: Request, res: Response) => {
  const claims = verifyMemberBearerToken(req.headers.authorization);
  if (!claims) {
    return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบสมาชิกก่อนดูรายการปรึกษาส่วนตัว' });
  }
  const mine = consultationsStore.filter((c) => c.ownerUid === claims.uid);
  return res.json({ consultations: mine });
});

app.post('/api/consultations', (req: Request, res: Response) => {
  const claims = verifyMemberBearerToken(req.headers.authorization);
  if (!claims) {
    return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบสมาชิกก่อนจองปรึกษาส่วนตัว' });
  }
  const member = membersStore.find((m) => m.uid === claims.uid);
  if (!member) {
    return res.status(404).json({ error: 'ไม่พบข้อมูลบัญชีสมาชิก' });
  }

  const body = req.body as Record<string, unknown>;
  const packageId = typeof body.packageId === 'string' ? body.packageId.trim() : '';
  const pkg = CONSULTATION_PACKAGES.find((p) => p.id === packageId);
  if (!pkg) {
    return res.status(400).json({ error: 'ไม่พบแพ็กเกจที่ปรึกษาที่เลือก' });
  }

  const topic = typeof body.topic === 'string' ? body.topic.trim().slice(0, 160) : '';
  const confidentialBrief =
    typeof body.confidentialBrief === 'string'
      ? body.confidentialBrief.trim().slice(0, 3000)
      : '';
  const preferredDate =
    typeof body.preferredDate === 'string' ? body.preferredDate.trim().slice(0, 30) : '';
  const preferredTimeSlot =
    typeof body.preferredTimeSlot === 'string' ? body.preferredTimeSlot.trim().slice(0, 40) : '';
  const projectId = typeof body.projectId === 'string' ? body.projectId.trim().slice(0, 80) : '';
  const projectTitle =
    typeof body.projectTitle === 'string' ? body.projectTitle.trim().slice(0, 140) : '';
  const channelRaw = typeof body.channel === 'string' ? body.channel.trim() : '';
  const channel: StoredConsultation['channel'] =
    channelRaw === 'On-site Studio' || channelRaw === 'Private Text Advisory'
      ? channelRaw
      : 'Video Call (Private Room)';
  const paymentMethod: StoredConsultation['paymentMethod'] =
    body.paymentMethod === 'STRIPE_CARD' && process.env.STRIPE_SECRET_KEY?.trim()
      ? 'STRIPE_CARD'
      : 'PROMPTPAY_SLIP';
  const ndaAccepted = Boolean(body.ndaAccepted);

  if (!topic || topic.length < 3) {
    return res.status(400).json({ error: 'กรุณาระบุหัวข้อที่ต้องการปรึกษา' });
  }
  if (!confidentialBrief || confidentialBrief.length < 10) {
    return res.status(400).json({ error: 'กรุณาอธิบายรายละเอียดโจทย์ส่วนตัว (อย่างน้อย 10 ตัวอักษร)' });
  }
  if (!preferredDate || !preferredTimeSlot) {
    return res.status(400).json({ error: 'กรุณาเลือกวันและช่วงเวลาที่สะดวก' });
  }
  if (!ndaAccepted) {
    return res
      .status(400)
      .json({ error: 'กรุณายอมรับข้อตกลงการรักษาความลับ (NDA & Private Session Terms)' });
  }

  const nowIso = new Date().toISOString();
  const codeNum = crypto.randomInt(1000, 9999);
  const record: StoredConsultation = {
    id: `con-${crypto.randomUUID()}`,
    bookingCode: `CRK-VIP-${codeNum}`,
    ownerUid: member.uid,
    memberName: member.stageName || member.fullName,
    memberEmail: member.email,
    memberPhone: member.phone,
    packageId: pkg.id,
    packageTitle: pkg.title,
    durationMinutes: pkg.durationMinutes,
    amountThb: pkg.priceThb,
    projectId,
    projectTitle,
    topic,
    confidentialBrief,
    preferredDate,
    preferredTimeSlot,
    channel,
    ndaAccepted: true,
    paymentMethod,
    paymentStatus: 'UNPAID',
    paymentSlipRef: '',
    paymentSubmittedAt: '',
    paymentVerifiedAt: '',
    status: 'PENDING_PAYMENT',
    consultantName: 'CreAkA Lead Show Director',
    meetingUrl: '',
    consultantNotes: '',
    messages: [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  saveConsultationsStore([record, ...consultationsStore]);
  return res.status(201).json({ ok: true, consultation: record });
});

app.post('/api/consultations/:id/submit-payment', (req: Request, res: Response) => {
  const claims = verifyMemberBearerToken(req.headers.authorization);
  if (!claims) {
    return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบสมาชิกก่อนส่งหลักฐานการชำระเงิน' });
  }
  const target = consultationsStore.find((c) => c.id === req.params.id);
  if (!target || target.ownerUid !== claims.uid) {
    return res.status(404).json({ error: 'ไม่พบรายการจองปรึกษาส่วนตัวของคุณ' });
  }
  if (target.paymentStatus === 'PAID') {
    return res.status(400).json({ error: 'รายการนี้ได้รับการยืนยันการชำระเงินเรียบร้อยแล้ว' });
  }

  const body = req.body as Record<string, unknown>;
  const slipRef = typeof body.paymentSlipRef === 'string' ? body.paymentSlipRef.trim().slice(0, 240) : '';
  if (!slipRef || slipRef.length < 4) {
    return res.status(400).json({
      error: 'กรุณาระบุเลขอ้างอิงสลิป เวลาโอน หรือธนาคารที่โอนชำระ (อย่างน้อย 4 ตัวอักษร)',
    });
  }

  const nowIso = new Date().toISOString();
  const updated: StoredConsultation = {
    ...target,
    paymentMethod: 'PROMPTPAY_SLIP',
    paymentSlipRef: slipRef,
    paymentSubmittedAt: nowIso,
    paymentStatus: 'SLIP_SUBMITTED',
    status: 'AWAITING_VERIFICATION',
    updatedAt: nowIso,
  };
  saveConsultationsStore(consultationsStore.map((c) => (c.id === target.id ? updated : c)));
  return res.json({ ok: true, consultation: updated });
});

app.post('/api/consultations/:id/stripe-checkout', async (req: Request, res: Response) => {
  const claims = verifyMemberBearerToken(req.headers.authorization);
  if (!claims) {
    return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบสมาชิกก่อนชำระเงิน' });
  }
  const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!stripeKey) {
    return res.status(400).json({
      error: 'ยังไม่ได้ตั้งค่า STRIPE_SECRET_KEY บนเซิร์ฟเวอร์ กรุณาใช้การโอน PromptPay และส่งเลขอ้างอิงสลิปแทน',
    });
  }

  const target = consultationsStore.find((c) => c.id === req.params.id);
  if (!target || target.ownerUid !== claims.uid) {
    return res.status(404).json({ error: 'ไม่พบรายการจองปรึกษาส่วนตัวของคุณ' });
  }

  const baseAppUrl =
    process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
  const cleanBase = baseAppUrl.replace(/\/+$/, '');
  const successUrl = `${cleanBase}/?consultation_id=${encodeURIComponent(target.id)}&stripe_session_id={CHECKOUT_SESSION_ID}`;
  const cancelUrl = `${cleanBase}/?consultation_id=${encodeURIComponent(target.id)}&payment_cancelled=1`;

  const params = new URLSearchParams({
    mode: 'payment',
    success_url: successUrl,
    cancel_url: cancelUrl,
    customer_email: target.memberEmail,
    'line_items[0][price_data][currency]': 'thb',
    'line_items[0][price_data][product_data][name]': `CreAkA Private Consultation: ${target.packageTitle}`,
    'line_items[0][price_data][unit_amount]': String(target.amountThb * 100),
    'line_items[0][quantity]': '1',
    'metadata[consultationId]': target.id,
    'metadata[ownerUid]': target.ownerUid,
  });

  try {
    const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${stripeKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
      signal: AbortSignal.timeout(10000),
    });
    const sessionJson = (await stripeRes.json()) as {
      id?: string;
      url?: string;
      error?: { message?: string };
    };
    if (!stripeRes.ok || !sessionJson.url) {
      return res.status(400).json({
        error: sessionJson.error?.message || 'ไม่สามารถสร้างลิงก์ชำระเงิน Stripe ได้',
      });
    }
    return res.json({ ok: true, sessionId: sessionJson.id, url: sessionJson.url });
  } catch (err) {
    return handleError(res, err, 'consultations/stripe-checkout');
  }
});

app.post('/api/consultations/:id/verify-stripe', async (req: Request, res: Response) => {
  const claims = verifyMemberBearerToken(req.headers.authorization);
  if (!claims) {
    return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบสมาชิกก่อนตรวจสอบการชำระเงิน' });
  }
  const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!stripeKey) {
    return res.status(400).json({ error: 'STRIPE_SECRET_KEY ยังไม่ถูกตั้งค่าบนเซิร์ฟเวอร์' });
  }
  const target = consultationsStore.find((c) => c.id === req.params.id);
  if (!target || target.ownerUid !== claims.uid) {
    return res.status(404).json({ error: 'ไม่พบรายการจองปรึกษาส่วนตัวของคุณ' });
  }

  const { sessionId } = req.body as { sessionId?: unknown };
  if (typeof sessionId !== 'string' || !sessionId.trim()) {
    return res.status(400).json({ error: 'ไม่พบ Stripe sessionId' });
  }

  try {
    const verifyRes = await fetch(
      `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId.trim())}`,
      {
        headers: { Authorization: `Bearer ${stripeKey}` },
        signal: AbortSignal.timeout(10000),
      }
    );
    const sessionJson = (await verifyRes.json()) as {
      payment_status?: string;
      metadata?: { consultationId?: string; ownerUid?: string };
    };
    if (
      !verifyRes.ok ||
      sessionJson.payment_status !== 'paid' ||
      sessionJson.metadata?.consultationId !== target.id ||
      sessionJson.metadata?.ownerUid !== target.ownerUid
    ) {
      return res.status(402).json({ error: 'การชำระเงินยังไม่สมบูรณ์' });
    }

    const nowIso = new Date().toISOString();
    const updated: StoredConsultation = {
      ...target,
      paymentMethod: 'STRIPE_CARD',
      paymentStatus: 'PAID',
      paymentSlipRef: `Stripe Session: ${sessionId.trim()}`,
      paymentVerifiedAt: nowIso,
      status: target.status === 'PENDING_PAYMENT' ? 'CONFIRMED' : target.status,
      updatedAt: nowIso,
    };
    saveConsultationsStore(consultationsStore.map((c) => (c.id === target.id ? updated : c)));
    return res.json({ ok: true, consultation: updated });
  } catch (err) {
    return handleError(res, err, 'consultations/verify-stripe');
  }
});

app.post('/api/consultations/:id/messages', async (req: Request, res: Response) => {
  const isAdmin = await isAdminAuthorizedRequest(req);
  const memberClaims = verifyMemberBearerToken(req.headers.authorization);

  if (!isAdmin && !memberClaims) {
    return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนส่งข้อความในห้องปรึกษาส่วนตัว' });
  }

  const target = consultationsStore.find((c) => c.id === req.params.id);
  if (!target) {
    return res.status(404).json({ error: 'ไม่พบห้องปรึกษาส่วนตัว' });
  }
  if (!isAdmin && target.ownerUid !== memberClaims?.uid) {
    return res.status(403).json({ error: 'คุณไม่มีสิทธิ์เข้าถึงห้องปรึกษาส่วนตัวนี้' });
  }
  if (!isAdmin && target.paymentStatus !== 'PAID') {
    return res.status(403).json({
      error: 'ห้องปรึกษาส่วนตัวจะเปิดใช้งานได้หลังได้รับการยืนยันการชำระเงินแล้วเท่านั้น',
    });
  }

  const { text } = req.body as { text?: unknown };
  if (typeof text !== 'string' || !text.trim() || text.trim().length > 2000) {
    return res.status(400).json({ error: 'กรุณาพิมพ์ข้อความ (ไม่เกิน 2,000 ตัวอักษร)' });
  }

  const nowIso = new Date().toISOString();
  const msg: StoredConsultationMessage = {
    id: `msg-${crypto.randomUUID()}`,
    senderRole: isAdmin ? 'consultant' : 'member',
    senderName: isAdmin ? target.consultantName || 'CreAkA Director' : target.memberName,
    text: text.trim(),
    createdAt: nowIso,
  };

  const updated: StoredConsultation = {
    ...target,
    messages: [...target.messages, msg],
    status: target.status === 'CONFIRMED' ? 'IN_SESSION' : target.status,
    updatedAt: nowIso,
  };
  saveConsultationsStore(consultationsStore.map((c) => (c.id === target.id ? updated : c)));
  return res.status(201).json({ ok: true, consultation: updated });
});

app.get('/api/admin/consultations', async (req: Request, res: Response) => {
  if (!(await isAdminAuthorizedRequest(req))) {
    return res.status(403).json({ error: 'Unauthorized: Admin access required' });
  }
  return res.json({ consultations: consultationsStore });
});

app.patch('/api/admin/consultations/:id', async (req: Request, res: Response) => {
  if (!(await isAdminAuthorizedRequest(req))) {
    return res.status(403).json({ error: 'Unauthorized: Admin access required' });
  }
  const target = consultationsStore.find((c) => c.id === req.params.id);
  if (!target) {
    return res.status(404).json({ error: 'ไม่พบรายการปรึกษา' });
  }

  const body = req.body as Record<string, unknown>;
  const nowIso = new Date().toISOString();

  let nextMeetingUrl = target.meetingUrl;
  if (typeof body.meetingUrl === 'string') {
    const clean = sanitizeSafeHttpUrl(body.meetingUrl);
    if (clean === null) {
      return res.status(400).json({ error: 'ลิงก์ห้องประชุมต้องขึ้นต้นด้วย https:// หรือ http:// เท่านั้น' });
    }
    nextMeetingUrl = clean;
  }

  const validPaymentStatuses = ['UNPAID', 'SLIP_SUBMITTED', 'PAID', 'REFUNDED'];
  const nextPaymentStatus =
    typeof body.paymentStatus === 'string' && validPaymentStatuses.includes(body.paymentStatus)
      ? (body.paymentStatus as StoredConsultation['paymentStatus'])
      : target.paymentStatus;

  const validStatuses = [
    'PENDING_PAYMENT',
    'AWAITING_VERIFICATION',
    'CONFIRMED',
    'IN_SESSION',
    'COMPLETED',
    'CANCELLED',
  ];
  let nextStatus =
    typeof body.status === 'string' && validStatuses.includes(body.status)
      ? (body.status as StoredConsultation['status'])
      : target.status;

  if (
    nextPaymentStatus === 'PAID' &&
    (nextStatus === 'PENDING_PAYMENT' || nextStatus === 'AWAITING_VERIFICATION')
  ) {
    nextStatus = 'CONFIRMED';
  }

  const updated: StoredConsultation = {
    ...target,
    paymentStatus: nextPaymentStatus,
    paymentVerifiedAt:
      nextPaymentStatus === 'PAID' && !target.paymentVerifiedAt ? nowIso : target.paymentVerifiedAt,
    status: nextStatus,
    consultantName:
      typeof body.consultantName === 'string' && body.consultantName.trim()
        ? body.consultantName.trim().slice(0, 100)
        : target.consultantName,
    meetingUrl: nextMeetingUrl,
    consultantNotes:
      typeof body.consultantNotes === 'string'
        ? body.consultantNotes.trim().slice(0, 2000)
        : target.consultantNotes,
    updatedAt: nowIso,
  };

  saveConsultationsStore(consultationsStore.map((c) => (c.id === target.id ? updated : c)));
  return res.json({ ok: true, consultation: updated });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CreAkA server running on http://localhost:${PORT}`);
  });
}

startServer();
