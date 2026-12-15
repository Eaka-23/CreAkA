import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  AGENT_DEFINITIONS,
  discoverReferences,
  getAiClient,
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
const ADMIN_SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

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

// 2. Import Reference URL safely (treats external webpage content as untrusted data)
app.post('/api/references/import', async (req: Request, res: Response) => {
  try {
    const { url, title, category, notes } = req.body as {
      url?: string;
      title?: string;
      category?: string;
      notes?: string;
    };
    if (!url || typeof url !== 'string') {
      return res.status(400).json({ error: 'กรุณาระบุ URL ของ Reference' });
    }
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url.trim());
    } catch {
      return res.status(400).json({ error: 'รูปแบบ URL ไม่ถูกต้อง' });
    }
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      return res.status(400).json({ error: 'อนุญาตเฉพาะ URL แบบ http หรือ https เท่านั้น' });
    }

    const host = parsedUrl.hostname.toLowerCase();
    let platform = 'Web';
    if (host.includes('youtube.com') || host.includes('youtu.be')) platform = 'YouTube';
    else if (host.includes('tiktok.com')) platform = 'TikTok';
    else if (host.includes('instagram.com')) platform = 'Instagram';
    else if (host.includes('facebook.com') || host.includes('fb.watch')) platform = 'Facebook';
    else if (host.includes('pinterest.')) platform = 'Pinterest';
    else if (host.includes('vimeo.com')) platform = 'Vimeo';

    let fetchedTitle = title?.trim() || '';
    let thumbnailUrl = '';

    // If YouTube URL and YOUTUBE_API_KEY configured, fetch official metadata
    const ytKey = process.env.YOUTUBE_API_KEY?.trim();
    if (platform === 'YouTube' && ytKey) {
      const videoId =
        parsedUrl.searchParams.get('v') ||
        (host.includes('youtu.be') ? parsedUrl.pathname.slice(1) : '');
      if (videoId) {
        try {
          const ytRes = await fetch(
            `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${encodeURIComponent(videoId)}&key=${encodeURIComponent(ytKey)}`,
            { signal: AbortSignal.timeout(5000) }
          );
          if (ytRes.ok) {
            const ytJson = (await ytRes.json()) as {
              items?: Array<{ snippet?: { title?: string; thumbnails?: { high?: { url?: string } } } }>;
            };
            const snip = ytJson.items?.[0]?.snippet;
            if (snip?.title) fetchedTitle = fetchedTitle || snip.title;
            if (snip?.thumbnails?.high?.url) thumbnailUrl = snip.thumbnails.high.url;
          }
        } catch {
          // Fallback to user title
        }
      }
    }

    res.json({
      id: `imp-${Date.now()}`,
      title: fetchedTitle || `Imported ${platform} Reference`,
      creator: host.replace(/^www\./, ''),
      sourcePlatform: platform,
      originalUrl: parsedUrl.toString(),
      thumbnailUrl,
      category: category || 'Stage',
      discoveryLevel: 'DIRECT',
      matchScore: 75,
      matchingRationale: 'นำเข้าโดยผู้ใช้งานโดยตรง (User Imported Reference)',
      creativeKeywords: [platform, category || 'Stage'],
      creativePotential: notes || 'รอการวิเคราะห์องค์ประกอบ 15 มิติด้วย Insight Agent',
      evidenceAvailable: notes ? 'User Description & Canonical URL' : 'Canonical URL Only',
      analysisLimitations: 'นำเข้าจาก URL ภายนอก ยังไม่ได้วิเคราะห์วิดีโอโดยตรง',
      verificationStatus: 'USER_IMPORTED',
      analysisStatus: notes ? 'USER_DESCRIPTION' : 'METADATA_ONLY',
    });
  } catch (err) {
    handleError(res, err, 'references/import');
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
