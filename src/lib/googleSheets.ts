import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, type User } from 'firebase/auth';
import { auth } from './firebase';
import type { CreativeDnaProfile, LeadRecord, ReferenceItem, ShowProject } from '../types/creaka';

export const SHEETS_SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];

const sheetsProvider = new GoogleAuthProvider();
SHEETS_SCOPES.forEach((scope) => sheetsProvider.addScope(scope));

// In-memory access token cache ONLY (never stored in localStorage or sessionStorage)
let cachedSheetsAccessToken: string | null = null;
let isSheetsSigningIn = false;

export function initGoogleSheetsAuth(
  onReady: (user: User, token: string) => void,
  onSignedOut: () => void
) {
  return onAuthStateChanged(auth, (user) => {
    if (user && cachedSheetsAccessToken) {
      onReady(user, cachedSheetsAccessToken);
    } else if (!isSheetsSigningIn) {
      cachedSheetsAccessToken = null;
      onSignedOut();
    }
  });
}

export async function signInWithGoogleSheets(): Promise<{ user: User; accessToken: string }> {
  isSheetsSigningIn = true;
  try {
    const result = await signInWithPopup(auth, sheetsProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('ไม่ได้รับ Access Token สำหรับ Google Sheets กรุณาลองอนุญาตสิทธิ์อีกครั้ง');
    }
    cachedSheetsAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedSheetsAccessToken };
  } finally {
    isSheetsSigningIn = false;
  }
}

export async function signOutGoogleSheets(): Promise<void> {
  cachedSheetsAccessToken = null;
  await auth.signOut();
}

export function getCachedSheetsAccessToken(): string | null {
  return cachedSheetsAccessToken;
}

export function clearCachedSheetsAccessToken(): void {
  cachedSheetsAccessToken = null;
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match?.[1]) return match[1];
  if (/^[a-zA-Z0-9-_]{15,120}$/.test(trimmed)) return trimmed;
  return null;
}

function sanitizeSheetCell(val: unknown): string | number | boolean {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number' || typeof val === 'boolean') return val;
  const str = String(val);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export interface SheetTabMeta {
  sheetId: number;
  title: string;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheets: SheetTabMeta[];
}

export async function fetchSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  const resp = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}?fields=spreadsheetId,properties.title,spreadsheetUrl,sheets.properties(sheetId,title)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (resp.status === 401) {
    cachedSheetsAccessToken = null;
    throw new Error('AUTH_EXPIRED');
  }
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`ไม่สามารถอ่านข้อมูล Google Sheet ได้ (${resp.status}): ${errText}`);
  }
  const json = (await resp.json()) as {
    spreadsheetId: string;
    properties?: { title?: string };
    spreadsheetUrl?: string;
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };
  return {
    spreadsheetId: json.spreadsheetId,
    title: json.properties?.title || 'Untitled Spreadsheet',
    spreadsheetUrl:
      json.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${json.spreadsheetId}/edit`,
    sheets: (json.sheets || []).map((s) => ({
      sheetId: s.properties?.sheetId ?? 0,
      title: s.properties?.title || 'Sheet1',
    })),
  };
}

export async function createCreakaSpreadsheet(
  accessToken: string,
  title = `CreAkA Database (${new Date().toISOString().slice(0, 10)})`
): Promise<SpreadsheetMetadata> {
  const resp = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title },
      sheets: [
        { properties: { title: 'PROJECTS_STATUS' } },
        { properties: { title: 'REFERENCES' } },
        { properties: { title: 'LEADS' } },
        { properties: { title: 'CREATIVE_DNA' } },
      ],
    }),
  });
  if (resp.status === 401) {
    cachedSheetsAccessToken = null;
    throw new Error('AUTH_EXPIRED');
  }
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`สร้าง Google Sheet ไม่สำเร็จ (${resp.status}): ${errText}`);
  }
  const json = (await resp.json()) as {
    spreadsheetId: string;
    properties?: { title?: string };
    spreadsheetUrl?: string;
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };
  return {
    spreadsheetId: json.spreadsheetId,
    title: json.properties?.title || title,
    spreadsheetUrl:
      json.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${json.spreadsheetId}/edit`,
    sheets: (json.sheets || []).map((s) => ({
      sheetId: s.properties?.sheetId ?? 0,
      title: s.properties?.title || 'PROJECTS_STATUS',
    })),
  };
}

export async function readSpreadsheetTabValues(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string
): Promise<string[][]> {
  const range = `'${sheetTitle.replace(/'/g, "''")}'!A1:Z200`;
  const resp = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(range)}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (resp.status === 401) {
    cachedSheetsAccessToken = null;
    throw new Error('AUTH_EXPIRED');
  }
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`อ่านข้อมูลแท็บ ${sheetTitle} ไม่สำเร็จ (${resp.status}): ${errText}`);
  }
  const data = (await resp.json()) as { values?: string[][] };
  return data.values || [];
}

export async function syncCreakaDataToSpreadsheet(
  accessToken: string,
  spreadsheetId: string,
  payload: {
    projects: ShowProject[];
    references: ReferenceItem[];
    leads: LeadRecord[];
    profiles: CreativeDnaProfile[];
  }
): Promise<{ updatedTabs: string[]; totalRowsWritten: number }> {
  const meta = await fetchSpreadsheetMetadata(accessToken, spreadsheetId);
  const existingTitles = new Set(meta.sheets.map((s) => s.title));
  const targetTabs = ['PROJECTS_STATUS', 'REFERENCES', 'LEADS', 'CREATIVE_DNA'];
  const missingTabs = targetTabs.filter((t) => !existingTitles.has(t));

  if (missingTabs.length > 0) {
    const batchResp = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: missingTabs.map((title) => ({ addSheet: { properties: { title } } })),
        }),
      }
    );
    if (batchResp.status === 401) {
      cachedSheetsAccessToken = null;
      throw new Error('AUTH_EXPIRED');
    }
    if (!batchResp.ok) {
      throw new Error('ไม่สามารถสร้างแท็บใหม่ใน Google Sheet ได้');
    }
  }

  const projectRows: Array<Array<string | number | boolean>> = [
    [
      'Project_ID',
      'Project_Name',
      'Project_Type',
      'Artist_Performer',
      'Status',
      'Visibility',
      'Duration',
      'Budget',
      'Gate01',
      'Gate02',
      'Gate03',
      'Admin_Note',
      'Updated_At',
    ],
    ...payload.projects.map((p) => [
      sanitizeSheetCell(p.id),
      sanitizeSheetCell(p.brief.projectName),
      sanitizeSheetCell(p.brief.projectType),
      sanitizeSheetCell(p.brief.artistOrPerformer),
      sanitizeSheetCell(p.status),
      sanitizeSheetCell(p.visibility),
      sanitizeSheetCell(p.brief.showDuration),
      sanitizeSheetCell(p.brief.budget),
      p.gate01Approved ? 'APPROVED' : 'PENDING',
      p.gate02Approved ? 'APPROVED' : 'PENDING',
      p.gate03Approved ? 'APPROVED' : 'PENDING',
      sanitizeSheetCell(p.reviewerNotes),
      sanitizeSheetCell(p.updatedAt),
    ]),
  ];

  const refRows: Array<Array<string | number | boolean>> = [
    [
      'Reference_ID',
      'Title',
      'Category',
      'Platform',
      'Collection',
      'Match_Score',
      'Analysis_Status',
      'Original_URL',
      'Notes',
      'Saved_Date',
    ],
    ...payload.references.map((r) => [
      sanitizeSheetCell(r.id),
      sanitizeSheetCell(r.title),
      sanitizeSheetCell(r.category),
      sanitizeSheetCell(r.sourcePlatform),
      sanitizeSheetCell(r.collectionName),
      r.matchScore,
      sanitizeSheetCell(r.analysisStatus),
      sanitizeSheetCell(r.originalUrl),
      sanitizeSheetCell(r.creativeNotes || r.creativePotential),
      sanitizeSheetCell(r.savedDate),
    ]),
  ];

  const leadRows: Array<Array<string | number | boolean>> = [
    [
      'Lead_ID',
      'Full_Name',
      'Stage_Name',
      'Email',
      'Phone',
      'Segments',
      'Source',
      'Lead_Status',
      'Admin_Notes',
      'Last_Active',
    ],
    ...payload.leads.map((l) => [
      sanitizeSheetCell(l.uid),
      sanitizeSheetCell(l.fullName),
      sanitizeSheetCell(l.stageName),
      sanitizeSheetCell(l.email),
      sanitizeSheetCell(l.phone),
      sanitizeSheetCell(l.userSegments.join(', ')),
      sanitizeSheetCell(l.acquisitionSource),
      sanitizeSheetCell(l.leadStatus),
      sanitizeSheetCell(l.adminNotes),
      sanitizeSheetCell(l.lastActiveDate),
    ]),
  ];

  const dnaRows: Array<Array<string | number | boolean>> = [
    ['Profile_ID', 'Type', 'Title', 'Role', 'Music_Genres', 'Skills', 'Completion_Pct', 'Updated'],
    ...payload.profiles.map((d) => [
      sanitizeSheetCell(d.id),
      sanitizeSheetCell(d.profileType),
      sanitizeSheetCell(d.title),
      sanitizeSheetCell(d.whoYouAre.creativeRole),
      sanitizeSheetCell(d.whatYouLove.favoriteMusicGenres),
      sanitizeSheetCell(d.whatYouCanDo.skills.join(', ')),
      d.completionPercent,
      sanitizeSheetCell(d.updatedAt),
    ]),
  ];

  const tabPayloads: Array<{ title: string; values: Array<Array<string | number | boolean>> }> = [
    { title: 'PROJECTS_STATUS', values: projectRows },
    { title: 'REFERENCES', values: refRows },
    { title: 'LEADS', values: leadRows },
    { title: 'CREATIVE_DNA', values: dnaRows },
  ];

  // Clear and update each tab cleanly
  for (const tab of tabPayloads) {
    const clearRange = `'${tab.title}'!A1:Z1000`;
    await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values/${encodeURIComponent(clearRange)}:clear`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    const writeRange = `'${tab.title}'!A1`;
    const writeResp = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values/${encodeURIComponent(writeRange)}?valueInputOption=RAW`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: tab.values }),
      }
    );
    if (writeResp.status === 401) {
      cachedSheetsAccessToken = null;
      throw new Error('AUTH_EXPIRED');
    }
    if (!writeResp.ok) {
      throw new Error(`ไม่สามารถเขียนข้อมูลลงแท็บ ${tab.title} ได้ (${writeResp.status})`);
    }
  }

  return {
    updatedTabs: targetTabs,
    totalRowsWritten:
      projectRows.length + refRows.length + leadRows.length + dnaRows.length - 4,
  };
}
