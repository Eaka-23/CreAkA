import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  UploadCloud,
} from 'lucide-react';
import {
  createCreakaSpreadsheet,
  extractSpreadsheetId,
  fetchSpreadsheetMetadata,
  getCachedSheetsAccessToken,
  initGoogleSheetsAuth,
  readSpreadsheetTabValues,
  signInWithGoogleSheets,
  signOutGoogleSheets,
  syncCreakaDataToSpreadsheet,
  type SpreadsheetMetadata,
} from '../lib/googleSheets';
import type {
  CreativeDnaProfile,
  LeadRecord,
  ProjectBrief,
  ReferenceItem,
  ShowProject,
} from '../types/creaka';

interface GoogleSheetsSyncPanelProps {
  projects: ShowProject[];
  references: ReferenceItem[];
  leads: LeadRecord[];
  profiles: CreativeDnaProfile[];
  onImportReference: (ref: ReferenceItem) => void;
  onImportProject: (brief: ProjectBrief, dnaId: string, status: ShowProject['status']) => void;
}

export const GoogleSheetsSyncPanel: React.FC<GoogleSheetsSyncPanelProps> = ({
  projects,
  references,
  leads,
  profiles,
  onImportReference,
  onImportProject,
}) => {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(() =>
    getCachedSheetsAccessToken()
  );
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [sheetUrlInput, setSheetUrlInput] = useState('');
  const [activeSheet, setActiveSheet] = useState<SpreadsheetMetadata | null>(null);
  const [selectedTab, setSelectedTab] = useState<string>('');
  const [previewRows, setPreviewRows] = useState<string[][]>([]);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Mandatory explicit user confirmation before mutating Google Sheets or importing data
  const [pendingAction, setPendingAction] = useState<
    | { type: 'push_sync'; spreadsheetId: string; title: string }
    | { type: 'import_rows'; tabTitle: string; rowCount: number }
    | null
  >(null);

  useEffect(() => {
    const unsub = initGoogleSheetsAuth(
      (user, token) => {
        setGoogleUser(user);
        setAccessToken(token);
        setIsCheckingAuth(false);
      },
      () => {
        setGoogleUser(null);
        setAccessToken(null);
        setIsCheckingAuth(false);
      }
    );
    return unsub;
  }, []);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setErrorMsg(null);
    try {
      const { user, accessToken: token } = await signInWithGoogleSheets();
      setGoogleUser(user);
      setAccessToken(token);
      setStatusMessage('เชื่อมต่อบัญชี Google เพื่อใช้งาน Google Sheets เรียบร้อยแล้ว');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถเข้าสู่ระบบ Google ได้ กรุณาอนุญาต Pop-up และลองใหม่อีกครั้ง'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await signOutGoogleSheets();
    setAccessToken(null);
    setGoogleUser(null);
    setActiveSheet(null);
    setPreviewRows([]);
    setStatusMessage(null);
  };

  const handleAuthError = (err: unknown) => {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg === 'AUTH_EXPIRED') {
      setAccessToken(null);
      setErrorMsg('Session ของ Google หมดอายุ กรุณากด Sign in with Google ใหม่อีกครั้ง');
    } else {
      setErrorMsg(msg);
    }
  };

  const handleCreateNewSheet = async () => {
    if (!accessToken) return;
    setBusyAction('create');
    setErrorMsg(null);
    setStatusMessage(null);
    try {
      const meta = await createCreakaSpreadsheet(accessToken);
      setActiveSheet(meta);
      setSheetUrlInput(meta.spreadsheetUrl);
      const firstTab = meta.sheets[0]?.title || '';
      setSelectedTab(firstTab);
      setPreviewRows([]);
      setStatusMessage(`สร้าง Google Sheet "${meta.title}" สำเร็จ พร้อมแท็บ 4 หมวดหมู่`);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setBusyAction(null);
    }
  };

  const handleLoadSheet = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!accessToken) return;
    const spreadsheetId = extractSpreadsheetId(sheetUrlInput);
    if (!spreadsheetId) {
      setErrorMsg('กรุณาวางลิงก์ Google Sheets หรือ Spreadsheet ID ที่ถูกต้อง');
      return;
    }
    setBusyAction('load');
    setErrorMsg(null);
    setStatusMessage(null);
    try {
      const meta = await fetchSpreadsheetMetadata(accessToken, spreadsheetId);
      setActiveSheet(meta);
      const firstTab = meta.sheets[0]?.title || '';
      setSelectedTab(firstTab);
      if (firstTab) {
        const rows = await readSpreadsheetTabValues(accessToken, spreadsheetId, firstTab);
        setPreviewRows(rows);
      } else {
        setPreviewRows([]);
      }
      setStatusMessage(`โหลดโครงสร้าง "${meta.title}" พบ ${meta.sheets.length} แท็บ`);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSelectTab = async (tabTitle: string) => {
    if (!accessToken || !activeSheet) return;
    setSelectedTab(tabTitle);
    setBusyAction('read');
    setErrorMsg(null);
    try {
      const rows = await readSpreadsheetTabValues(
        accessToken,
        activeSheet.spreadsheetId,
        tabTitle
      );
      setPreviewRows(rows);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setBusyAction(null);
    }
  };

  const executeConfirmedAction = async () => {
    if (!pendingAction || !accessToken) return;

    if (pendingAction.type === 'push_sync') {
      setBusyAction('sync');
      setErrorMsg(null);
      setStatusMessage(null);
      try {
        const result = await syncCreakaDataToSpreadsheet(
          accessToken,
          pendingAction.spreadsheetId,
          { projects, references, leads, profiles }
        );
        const refreshedMeta = await fetchSpreadsheetMetadata(
          accessToken,
          pendingAction.spreadsheetId
        );
        setActiveSheet(refreshedMeta);
        const tabToRead = selectedTab || refreshedMeta.sheets[0]?.title || 'PROJECTS_STATUS';
        setSelectedTab(tabToRead);
        const rows = await readSpreadsheetTabValues(
          accessToken,
          pendingAction.spreadsheetId,
          tabToRead
        );
        setPreviewRows(rows);
        setStatusMessage(
          `ซิงก์ข้อมูลสำเร็จลงแท็บ ${result.updatedTabs.join(', ')} (${result.totalRowsWritten} แถว)`
        );
      } catch (err) {
        handleAuthError(err);
      } finally {
        setBusyAction(null);
        setPendingAction(null);
      }
      return;
    }

    if (pendingAction.type === 'import_rows') {
      const dataRows = previewRows.slice(1).filter((r) => r.some((cell) => cell?.trim()));
      let importedCount = 0;

      if (selectedTab === 'PROJECTS_STATUS') {
        for (const row of dataRows) {
          const name = row[1]?.trim() || row[0]?.trim();
          if (!name) continue;
          const rawStatus = (row[4] || 'DRAFT').toUpperCase() as ShowProject['status'];
          const validStatus: ShowProject['status'] = [
            'DRAFT',
            'IN DEVELOPMENT',
            'REVIEWING',
            'APPROVED',
            'COMPLETED',
          ].includes(rawStatus)
            ? rawStatus
            : 'DRAFT';
          onImportProject(
            {
              projectName: name,
              projectType: row[2] || 'Creative Show',
              clientOrBrand: 'Google Sheets Import',
              artistOrPerformer: row[3] || '',
              creativeObjective: row[11] || 'นำเข้าจาก Google Sheets',
              targetAudience: '',
              showDuration: row[6] || '5 นาที',
              venue: '',
              stageSize: '',
              numberOfPerformers: '',
              budget: row[7] || '',
              theme: '',
              keyMessage: '',
              mandatoryElements: '',
              productionLimitations: '',
              additionalRequirements: '',
            },
            profiles[0]?.id || '',
            validStatus
          );
          importedCount++;
        }
      } else {
        for (const row of dataRows) {
          const title = row[1]?.trim() || row[0]?.trim();
          if (!title) continue;
          onImportReference({
            id: `gs-ref-${Date.now()}-${importedCount}`,
            ownerId: 'google-sheets-import',
            projectId: projects[0]?.id || '',
            title,
            creator: 'Google Sheets Import',
            sourcePlatform: row[3] || 'Google Sheets',
            originalUrl: row[7] || '',
            thumbnailUrl: '',
            publishedDate: new Date().toISOString().slice(0, 10),
            category: row[2] || 'Stage',
            discoveryLevel: 'DIRECT',
            matchScore: Number(row[5]) || 80,
            matchingRationale: 'นำเข้าจาก Google Sheets',
            creativeKeywords: [row[2] || 'Stage'],
            creativePotential: row[8] || 'นำเข้าจากสเปรดชีต',
            creativeNotes: row[8] || '',
            collectionName: row[4] || 'GOOGLE SHEETS IMPORT',
            tags: [row[2] || 'Stage'],
            evidenceAvailable: 'Google Sheets Row',
            analysisLimitations: 'นำเข้าจากสเปรดชีต',
            verificationStatus: 'USER_IMPORTED',
            analysisStatus: 'USER_DESCRIPTION',
            savedDate: new Date().toISOString().slice(0, 10),
          });
          importedCount++;
        }
      }

      setStatusMessage(`นำเข้า ${importedCount} รายการจากแท็บ "${selectedTab}" เรียบร้อยแล้ว`);
      setPendingAction(null);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="border border-[#101010] dark:border-neutral-800 p-8 flex items-center justify-center gap-2 text-xs font-mono">
        <Loader2 className="w-4 h-4 animate-spin text-[#FF4026]" />
        <span>CHECKING GOOGLE SHEETS SESSION...</span>
      </div>
    );
  }

  if (!accessToken) {
    return (
      <div className="border-2 border-[#101010] dark:border-neutral-700 bg-white dark:bg-neutral-950 p-6 sm:p-10 max-w-2xl space-y-6">
        <div className="space-y-2">
          <p className="font-mono text-xs text-[#FF4026] flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4" />
            <span>GOOGLE SHEETS REAL-TIME SYNC</span>
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold">
            เชื่อมต่อกับ GOOGLE SHEETS<span className="text-[#FF4026]">.</span>
          </h2>
          <p className="text-xs sm:text-sm text-[#333333] dark:text-neutral-300 leading-relaxed">
            เข้าสู่ระบบด้วย Google เพื่อสร้างสเปรดชีตใหม่ เชื่อมต่อ Google Sheet ที่มีอยู่ และซิงก์รายการโปรเจกต์ สถานะงาน Reference และ Lead ระหว่าง CreAkA กับ Google Sheets ได้โดยตรง
          </p>
        </div>

        {errorMsg && (
          <div role="alert" className="border border-[#FF4026] p-3 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[#FF4026] shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Official Google Sign-In Button Styling */}
        <button
          type="button"
          disabled={isLoggingIn}
          onClick={handleLogin}
          className="inline-flex items-center gap-3 px-4 py-2.5 bg-white text-[#1f1f1f] border border-[#747775] rounded-[4px] hover:bg-[#f7f8f8] shadow-xs transition-colors font-sans text-sm font-medium disabled:opacity-60"
        >
          <svg
            version="1.1"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 48 48"
            className="w-5 h-5 block shrink-0"
          >
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
            <path fill="none" d="M0 0h48v48H0z" />
          </svg>
          <span>{isLoggingIn ? 'Signing in...' : 'Sign in with Google'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Connected Account Strip */}
      <div className="border border-[#101010] dark:border-neutral-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F0F0F0]/50 dark:bg-neutral-900">
        <div className="flex items-center gap-2 text-xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            Google Sheets Connected: <strong>{googleUser?.email || 'Authenticated'}</strong>
          </span>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="px-3 py-1.5 text-xs font-mono border border-[#101010] dark:border-neutral-700 hover:bg-[#101010] hover:text-white inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>DISCONNECT GOOGLE</span>
        </button>
      </div>

      {errorMsg && (
        <div role="alert" className="border border-[#FF4026] p-3 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[#FF4026] shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMessage && (
        <div className="border border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/20 p-3 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Mandatory Confirmation Dialog for Mutating Google Sheets / Import Operations */}
      {pendingAction && (
        <div className="border-2 border-[#FF4026] bg-red-50/50 dark:bg-red-950/30 p-5 space-y-3">
          <p className="font-mono text-xs font-bold text-[#FF4026]">
            CONFIRMATION REQUIRED BEFORE UPDATING DATA
          </p>
          <p className="text-xs leading-relaxed">
            {pendingAction.type === 'push_sync'
              ? `ยืนยันการเขียนทับและอัปเดตข้อมูลใน Google Sheet "${pendingAction.title}" สำหรับแท็บ PROJECTS_STATUS (${projects.length} แถว), REFERENCES (${references.length} แถว), LEADS (${leads.length} แถว) และ CREATIVE_DNA (${profiles.length} แถว) หรือไม่?`
              : `ยืนยันการนำเข้าข้อมูล ${pendingAction.rowCount} แถว จากแท็บ "${pendingAction.tabTitle}" เข้าสู่ระบบ CreAkA หรือไม่?`}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={executeConfirmedAction}
              className="px-4 py-2 text-xs font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010]"
            >
              {busyAction ? 'PROCESSING...' : 'CONFIRM & EXECUTE'}
            </button>
            <button
              type="button"
              onClick={() => setPendingAction(null)}
              className="px-4 py-2 text-xs font-mono border border-[#101010]"
            >
              CANCEL
            </button>
          </div>
        </div>
      )}

      {/* Connect Existing or Create New Google Sheet */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <form
          onSubmit={handleLoadSheet}
          className="lg:col-span-8 border border-[#101010] dark:border-neutral-800 p-4 space-y-3"
        >
          <p className="font-mono text-xs font-bold">
            CONNECT EXISTING GOOGLE SHEET (URL OR SPREADSHEET ID)
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={sheetUrlInput}
              onChange={(e) => setSheetUrlInput(e.target.value)}
              placeholder="วาง https://docs.google.com/spreadsheets/d/... หรือ Spreadsheet ID"
              className="flex-1 px-3 py-2 text-xs border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
            />
            <button
              type="submit"
              disabled={busyAction !== null}
              className="px-4 py-2 text-xs font-mono font-bold bg-[#101010] text-white hover:bg-[#FF4026] inline-flex items-center justify-center gap-1.5"
            >
              {busyAction === 'load' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>LOAD SHEET</span>
            </button>
          </div>
        </form>

        <div className="lg:col-span-4 border border-[#101010] dark:border-neutral-800 p-4 flex flex-col justify-between space-y-3">
          <p className="font-mono text-xs font-bold">OR CREATE NEW SPREADSHEET</p>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleCreateNewSheet}
            className="w-full py-2.5 text-xs font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010] inline-flex items-center justify-center gap-1.5"
          >
            {busyAction === 'create' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            <span>CREATE NEW CREAKA SHEET</span>
          </button>
        </div>
      </div>

      {/* Connected Sheet Controls & Live Tab Data Preview */}
      {activeSheet && (
        <div className="border border-[#101010] dark:border-neutral-800 p-5 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#D9D9D9] dark:border-neutral-800 pb-4">
            <div>
              <p className="font-mono text-[11px] text-[#FF4026]">CONNECTED SPREADSHEET</p>
              <h3 className="font-display text-xl font-bold">{activeSheet.title}</h3>
              <a
                href={activeSheet.spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-mono underline inline-flex items-center gap-1 mt-1 hover:text-[#FF4026]"
              >
                <span>OPEN IN GOOGLE SHEETS</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  setPendingAction({
                    type: 'push_sync',
                    spreadsheetId: activeSheet.spreadsheetId,
                    title: activeSheet.title,
                  })
                }
                className="px-4 py-2.5 text-xs font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010] inline-flex items-center gap-1.5"
              >
                <UploadCloud className="w-4 h-4" />
                <span>SYNC CREAKA → GOOGLE SHEET</span>
              </button>

              {previewRows.length > 1 && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    setPendingAction({
                      type: 'import_rows',
                      tabTitle: selectedTab,
                      rowCount: previewRows.length - 1,
                    })
                  }
                  className="px-4 py-2.5 text-xs font-mono border border-[#101010] dark:border-neutral-700 hover:bg-[#101010] hover:text-white"
                >
                  IMPORT TAB → CREAKA ({previewRows.length - 1})
                </button>
              )}
            </div>
          </div>

          {/* Dynamic Sheet Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {activeSheet.sheets.map((tab) => (
              <button
                key={tab.sheetId}
                type="button"
                onClick={() => handleSelectTab(tab.title)}
                className={`px-3 py-1.5 text-xs font-mono border whitespace-nowrap shrink-0 ${
                  selectedTab === tab.title
                    ? 'bg-[#101010] text-white border-[#101010]'
                    : 'border-[#D9D9D9] dark:border-neutral-700'
                }`}
              >
                {tab.title}
              </button>
            ))}
          </div>

          {/* Live Sheet Values Preview */}
          {busyAction === 'read' ? (
            <div className="py-8 flex items-center justify-center gap-2 text-xs font-mono">
              <Loader2 className="w-4 h-4 animate-spin text-[#FF4026]" />
              <span>LOADING SHEET ROWS...</span>
            </div>
          ) : previewRows.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#808080] border border-dashed border-[#D9D9D9]">
              แท็บ &ldquo;{selectedTab}&rdquo; ยังไม่มีข้อมูล — กด &ldquo;SYNC CREAKA → GOOGLE SHEET&rdquo; เพื่อส่งข้อมูลจากระบบขึ้น Google Sheets ได้เลยครับ
            </div>
          ) : (
            <div className="overflow-x-auto border border-[#D9D9D9] dark:border-neutral-800 max-h-[380px]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 bg-[#101010] text-white font-mono">
                  <tr>
                    {previewRows[0].map((col, idx) => (
                      <th key={idx} className="p-2.5 whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D9D9D9] dark:divide-neutral-800">
                  {previewRows.slice(1).map((row, rIdx) => (
                    <tr key={rIdx}>
                      {previewRows[0].map((_, cIdx) => (
                        <td key={cIdx} className="p-2.5 whitespace-nowrap max-w-[240px] truncate">
                          {row[cIdx] ?? ''}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
