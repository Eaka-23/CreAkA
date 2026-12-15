import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Edit3,
  KeyRound,
  Loader2,
  Lock,
  MessageSquareLock,
  Moon,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import {
  ACQUISITION_SOURCES,
  LEAD_STATUS_OPTIONS,
  REFERENCE_CATEGORIES,
  USER_SEGMENTS,
} from '../data/creakaSeed';
import { getIdTokenForApi } from '../lib/firebase';
import { GoogleSheetsSyncPanel } from './GoogleSheetsSyncPanel';
import type {
  AgentRunLog,
  CreativeDnaProfile,
  LeadRecord,
  LeadStatus,
  MemberAccount,
  PrivateConsultation,
  ProjectBrief,
  ReferenceItem,
  SearchLogRecord,
  ShowProject,
} from '../types/creaka';

interface AdminLeadIntelligencePageProps {
  adminToken: string | null;
  onAdminLoginSuccess: (token: string) => void;
  onAdminLogout: () => void;
  isDemoMode: boolean;
  leads: LeadRecord[];
  profiles: CreativeDnaProfile[];
  projects: ShowProject[];
  references: ReferenceItem[];
  agentRuns: AgentRunLog[];
  searchLogs: SearchLogRecord[];
  onCreateProject: (
    brief: ProjectBrief,
    dnaId: string,
    status?: ShowProject['status'],
    reviewerNotes?: string
  ) => void;
  onUpdateProject: (updated: ShowProject) => void;
  onDeleteProject: (projectId: string) => void;
  onSaveReference: (ref: ReferenceItem) => void;
  onDeleteReference: (id: string) => void;
  onAddLead: (lead: LeadRecord) => void;
  onUpdateLead: (uid: string, patch: Partial<LeadRecord>) => void;
  onDeleteLead: (uid: string) => void;
  onSyncServerMembers?: (members: MemberAccount[]) => void;
}

const PROJECT_STATUSES: ShowProject['status'][] = [
  'DRAFT',
  'IN DEVELOPMENT',
  'REVIEWING',
  'APPROVED',
  'COMPLETED',
];

const ANALYSIS_STATUSES: ReferenceItem['analysisStatus'][] = [
  'VIDEO_ANALYZED',
  'IMAGE_ANALYZED',
  'METADATA_ONLY',
  'USER_DESCRIPTION',
  'ACCESS_UNAVAILABLE',
];

export const AdminAuthPanel: React.FC<{
  onAdminLoginSuccess: (token: string) => void;
  compact?: boolean;
}> = ({ onAdminLoginSuccess, compact = false }) => {
  const [authMode, setAuthMode] = useState<'loading' | 'unclaimed' | 'claimed' | 'env'>('loading');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const checkStatus = async () => {
      try {
        const resp = await fetch('/api/admin/auth-status');
        const data = (await resp.json()) as { mode?: 'env' | 'claimed' | 'unclaimed' };
        if (active) {
          setAuthMode(data.mode || 'unclaimed');
        }
      } catch {
        if (active) setAuthMode('claimed');
      }
    };
    void checkStatus();
    return () => {
      active = false;
    };
  }, []);

  const handleClaimAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passwordInput.length < 4) {
      setAuthError('กรุณากำหนดรหัสผ่านอย่างน้อย 4 ตัวอักษร');
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setAuthError('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
      return;
    }
    setAuthBusy(true);
    try {
      const resp = await fetch('/api/admin/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'ตั้งค่ารหัสผ่านไม่สำเร็จ');
      setPasswordInput('');
      setConfirmPasswordInput('');
      onAdminLoginSuccess(data.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการตั้งค่ารหัสผ่าน');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!passwordInput) {
      setAuthError('กรุณากรอกรหัสผ่านผู้ดูแลระบบ');
      return;
    }
    setAuthBusy(true);
    try {
      const resp = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await resp.json();
      if (resp.status === 412 && data.needsClaim) {
        setAuthMode('unclaimed');
        setAuthError('ยังไม่ได้ตั้งค่ารหัสผ่านครั้งแรก กรุณากำหนดรหัสผ่านใหม่ด้านล่าง');
        return;
      }
      if (!resp.ok) throw new Error(data.error || 'รหัสผ่านไม่ถูกต้อง');
      setPasswordInput('');
      onAdminLoginSuccess(data.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'เข้าสู่ระบบไม่สำเร็จ');
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div
      className={
        compact
          ? 'space-y-4'
          : 'max-w-lg mx-auto px-4 sm:px-6 py-12 sm:py-20'
      }
    >
      <div
        className={
          compact
            ? 'space-y-5'
            : 'border-2 border-[#101010] dark:border-neutral-700 bg-white dark:bg-neutral-950 p-6 sm:p-8 space-y-6'
        }
      >
        <div className="space-y-2 border-b border-[#D9D9D9] dark:border-neutral-800 pb-4">
          <div className="flex items-center gap-2 font-mono text-xs text-[#FF4026]">
            <KeyRound className="w-4 h-4" />
            <span>ADMIN ACCESS CONTROL · SERVER VERIFIED</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            {authMode === 'unclaimed' ? 'INITIALIZE ADMIN.' : 'ADMIN LOGIN.'}
          </h2>
          <p className="text-xs text-[#333333] dark:text-neutral-300 leading-relaxed">
            {authMode === 'unclaimed'
              ? 'ตั้งค่ารหัสผ่าน Admin ครั้งแรกบนเซิร์ฟเวอร์ (เช่น รหัสผ่านผู้ดูแลระบบของคุณ) เพื่อเปิดใช้งานระบบจัดการสถานะและเพิ่ม/แก้ไขข้อมูล'
              : 'กรอกรหัสผ่านผู้ดูแลระบบเพื่อเข้าจัดการสถานะงาน เพิ่ม/แก้ไขรายการ และส่งออกฐานข้อมูล Excel'}
          </p>
        </div>

        {authError && (
          <div
            role="alert"
            className="border border-[#FF4026] bg-red-50/50 dark:bg-red-950/20 p-3 text-xs flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 text-[#FF4026] shrink-0" />
            <span>{authError}</span>
          </div>
        )}

        {authMode === 'loading' ? (
          <div className="py-8 flex items-center justify-center gap-2 text-xs font-mono">
            <Loader2 className="w-4 h-4 animate-spin text-[#FF4026]" />
            <span>CHECKING SERVER ADMIN STATUS...</span>
          </div>
        ) : authMode === 'unclaimed' ? (
          <form onSubmit={handleClaimAdminPassword} className="space-y-4 text-xs">
            <div>
              <label className="block font-mono text-[#808080] mb-1">
                SET ADMIN PASSWORD *
              </label>
              <input
                type="password"
                required
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="กำหนดรหัสผ่านผู้ดูแลระบบ (อย่างน้อย 4 ตัวอักษร)"
                className="w-full px-3 py-2.5 border border-[#101010] dark:border-neutral-700 bg-transparent focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-mono text-[#808080] mb-1">
                CONFIRM PASSWORD *
              </label>
              <input
                type="password"
                required
                value={confirmPasswordInput}
                onChange={(e) => setConfirmPasswordInput(e.target.value)}
                placeholder="ยืนยันรหัสผ่านอีกครั้ง"
                className="w-full px-3 py-2.5 border border-[#101010] dark:border-neutral-700 bg-transparent focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-3 font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010] transition-colors inline-flex items-center justify-center gap-2"
            >
              {authBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              <span>CLAIM ADMIN &amp; ENTER CONSOLE</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleLoginSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block font-mono text-[#808080] mb-1">
                ADMIN PASSWORD *
              </label>
              <input
                type="password"
                required
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="กรอกรหัสผ่านผู้ดูแลระบบ..."
                className="w-full px-3 py-2.5 border border-[#101010] dark:border-neutral-700 bg-transparent focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-3 font-mono font-bold bg-[#101010] text-white hover:bg-[#FF4026] transition-colors inline-flex items-center justify-center gap-2"
            >
              {authBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
              <span>UNLOCK ADMIN SYSTEM</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export const AdminLeadIntelligencePage: React.FC<AdminLeadIntelligencePageProps> = ({
  adminToken,
  onAdminLoginSuccess,
  onAdminLogout,
  isDemoMode,
  leads,
  profiles,
  projects,
  references,
  agentRuns,
  searchLogs,
  onCreateProject,
  onUpdateProject,
  onDeleteProject,
  onSaveReference,
  onDeleteReference,
  onAddLead,
  onUpdateLead,
  onDeleteLead,
  onSyncServerMembers,
}) => {

  // Admin Console Tabs & Filters
  const [adminTab, setAdminTab] = useState<
    | 'overview'
    | 'projects'
    | 'references'
    | 'leads'
    | 'dna'
    | 'agents'
    | 'consent'
    | 'export'
    | 'sheets'
    | 'consultations'
  >('projects');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sourceFilter, setSourceFilter] = useState<string>('ALL');
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Export state
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [confirmExportScope, setConfirmExportScope] = useState<string | null>(null);

  // Project Add / Edit state
  const [projectStatusFilter, setProjectStatusFilter] = useState<string>('ALL');
  const [projectSearch, setProjectSearch] = useState('');
  const [showAddProject, setShowAddProject] = useState(false);
  const [newProjName, setNewProjName] = useState('');
  const [newProjType, setNewProjType] = useState('Artist Debut / Creative Show');
  const [newProjArtist, setNewProjArtist] = useState('');
  const [newProjStatus, setNewProjStatus] = useState<ShowProject['status']>('DRAFT');
  const [newProjDuration, setNewProjDuration] = useState('5 นาที');
  const [newProjBudget, setNewProjBudget] = useState('');
  const [newProjObjective, setNewProjObjective] = useState('');
  const [newProjNote, setNewProjNote] = useState('');
  const [editingProject, setEditingProject] = useState<ShowProject | null>(null);
  const [confirmDeleteProjId, setConfirmDeleteProjId] = useState<string | null>(null);

  // Reference Add / Edit state
  const [refSearch, setRefSearch] = useState('');
  const [showAddRef, setShowAddRef] = useState(false);
  const [newRefTitle, setNewRefTitle] = useState('');
  const [newRefPlatform, setNewRefPlatform] = useState('YouTube');
  const [newRefCategory, setNewRefCategory] = useState('Stage');
  const [newRefUrl, setNewRefUrl] = useState('');
  const [newRefCollection, setNewRefCollection] = useState('ADMIN CURATED');
  const [newRefNotes, setNewRefNotes] = useState('');
  const [editingRef, setEditingRef] = useState<ReferenceItem | null>(null);

  // Lead Add / Edit state
  const [showAddLead, setShowAddLead] = useState(false);
  const [newLeadName, setNewLeadName] = useState('');
  const [newLeadStage, setNewLeadStage] = useState('');
  const [newLeadEmail, setNewLeadEmail] = useState('');
  const [newLeadPhone, setNewLeadPhone] = useState('');
  const [newLeadSegment, setNewLeadSegment] = useState('Creative Show');
  const [newLeadSource, setNewLeadSource] = useState('Direct Website');
  const [newLeadStatus, setNewLeadStatus] = useState<LeadStatus>('NEW LEAD');
  const [newLeadNotes, setNewLeadNotes] = useState('');
  const [editingLead, setEditingLead] = useState<LeadRecord | null>(null);

  // Paid Private Consultations Admin state
  const [consultations, setConsultations] = useState<PrivateConsultation[]>([]);
  const [consultBusyId, setConsultBusyId] = useState<string | null>(null);
  const [consultError, setConsultError] = useState<string | null>(null);
  const [consultReplies, setConsultReplies] = useState<Record<string, string>>({});
  const [consultMeetingDrafts, setConsultMeetingDrafts] = useState<Record<string, string>>({});
  const [consultNoteDrafts, setConsultNoteDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!adminToken || !onSyncServerMembers) return;
    let active = true;
    const syncMembers = async () => {
      try {
        const resp = await fetch('/api/admin/members', {
          headers: { Authorization: `Bearer ${adminToken}` },
        });
        if (!resp.ok) return;
        const data = (await resp.json()) as { members?: MemberAccount[] };
        if (active && Array.isArray(data.members) && data.members.length > 0) {
          onSyncServerMembers(data.members);
        }
      } catch {
        // Ignore transient fetch errors
      }
    };
    void syncMembers();
    return () => {
      active = false;
    };
  }, [adminToken, onSyncServerMembers]);

  const loadAdminConsultations = async (token: string) => {
    try {
      const resp = await fetch('/api/admin/consultations', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as { consultations?: PrivateConsultation[] };
      setConsultations(data.consultations || []);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    if (!adminToken) return;
    void loadAdminConsultations(adminToken);
  }, [adminToken]);

  const handleAdminUpdateConsultation = async (
    id: string,
    patch: Partial<{
      paymentStatus: PrivateConsultation['paymentStatus'];
      status: PrivateConsultation['status'];
      consultantName: string;
      meetingUrl: string;
      consultantNotes: string;
    }>
  ) => {
    if (!adminToken) return;
    setConsultBusyId(id);
    setConsultError(null);
    try {
      const resp = await fetch(`/api/admin/consultations/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(patch),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'อัปเดตสถานะการปรึกษาไม่สำเร็จ');
      const updated = data.consultation as PrivateConsultation;
      setConsultations((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    } catch (err) {
      setConsultError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    } finally {
      setConsultBusyId(null);
    }
  };

  const handleAdminReplyConsultation = async (id: string) => {
    if (!adminToken) return;
    const text = (consultReplies[id] || '').trim();
    if (!text) return;
    setConsultBusyId(`msg-${id}`);
    setConsultError(null);
    try {
      const resp = await fetch(`/api/consultations/${encodeURIComponent(id)}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ text }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'ส่งข้อความตอบกลับไม่สำเร็จ');
      const updated = data.consultation as PrivateConsultation;
      setConsultations((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setConsultReplies((prev) => ({ ...prev, [id]: '' }));
    } catch (err) {
      setConsultError(err instanceof Error ? err.message : 'ส่งข้อความไม่สำเร็จ');
    } finally {
      setConsultBusyId(null);
    }
  };

  // Render Admin Authentication Gate if not yet unlocked
  if (!adminToken) {
    return <AdminAuthPanel onAdminLoginSuccess={onAdminLoginSuccess} />;
  }

  // Filtered collections
  const filteredProjects = projects.filter((p) => {
    const q = projectSearch.trim().toLowerCase();
    const matchQ =
      !q ||
      p.brief.projectName.toLowerCase().includes(q) ||
      p.brief.artistOrPerformer.toLowerCase().includes(q) ||
      p.brief.projectType.toLowerCase().includes(q) ||
      p.status.toLowerCase().includes(q);
    const matchSt = projectStatusFilter === 'ALL' || p.status === projectStatusFilter;
    return matchQ && matchSt;
  });

  const filteredRefs = references.filter((r) => {
    const q = refSearch.trim().toLowerCase();
    return (
      !q ||
      r.title.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q) ||
      r.sourcePlatform.toLowerCase().includes(q) ||
      r.collectionName.toLowerCase().includes(q)
    );
  });

  const filteredLeads = leads.filter((l) => {
    const q = searchTerm.trim().toLowerCase();
    const matchesQ =
      !q ||
      l.fullName.toLowerCase().includes(q) ||
      l.email.toLowerCase().includes(q) ||
      l.stageName.toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'ALL' || l.leadStatus === statusFilter;
    const matchesSource = sourceFilter === 'ALL' || l.acquisitionSource === sourceFilter;
    return matchesQ && matchesStatus && matchesSource;
  });

  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / pageSize));
  const pagedLeads = filteredLeads.slice((page - 1) * pageSize, page * pageSize);

  const avgCompletion =
    profiles.length > 0
      ? Math.round(profiles.reduce((s, p) => s + p.completionPercent, 0) / profiles.length)
      : 0;
  const marketingRate =
    leads.length > 0
      ? Math.round((leads.filter((l) => l.marketingConsent).length / leads.length) * 100)
      : 0;

  const handleAddProjectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjName.trim()) return;
    onCreateProject(
      {
        projectName: newProjName.trim(),
        projectType: newProjType,
        clientOrBrand: 'Admin Managed',
        artistOrPerformer: newProjArtist.trim(),
        creativeObjective: newProjObjective.trim(),
        targetAudience: '',
        showDuration: newProjDuration,
        venue: '',
        stageSize: '',
        numberOfPerformers: '',
        budget: newProjBudget.trim(),
        theme: '',
        keyMessage: '',
        mandatoryElements: '',
        productionLimitations: '',
        additionalRequirements: '',
      },
      profiles[0]?.id || '',
      newProjStatus,
      newProjNote.trim()
    );
    setNewProjName('');
    setNewProjArtist('');
    setNewProjBudget('');
    setNewProjObjective('');
    setNewProjNote('');
    setShowAddProject(false);
  };

  const handleSaveProjectEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;
    onUpdateProject({
      ...editingProject,
      updatedAt: new Date().toISOString().slice(0, 10),
      versionHistory: [
        ...editingProject.versionHistory,
        {
          version: `v1.${editingProject.versionHistory.length}`,
          timestamp: new Date().toISOString().slice(0, 10),
          summary: `Admin updated status (${editingProject.status}) & details`,
        },
      ],
    });
    setEditingProject(null);
  };

  const handleAddRefSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRefTitle.trim()) return;
    onSaveReference({
      id: `admin-ref-${Date.now()}`,
      ownerId: 'admin',
      projectId: projects[0]?.id || '',
      title: newRefTitle.trim(),
      creator: 'Admin Curated',
      sourcePlatform: newRefPlatform,
      originalUrl: newRefUrl.trim(),
      thumbnailUrl: '',
      publishedDate: new Date().toISOString().slice(0, 10),
      category: newRefCategory,
      discoveryLevel: 'DIRECT',
      matchScore: 90,
      matchingRationale: 'เพิ่มโดยผู้ดูแลระบบ (Admin Curated Reference)',
      creativeKeywords: [newRefCategory, newRefPlatform],
      creativePotential: newRefNotes.trim() || 'เพิ่มโดย Admin เพื่อใช้เป็นต้นแบบอ้างอิง',
      creativeNotes: newRefNotes.trim(),
      collectionName: newRefCollection.trim() || 'ADMIN CURATED',
      tags: [newRefCategory],
      evidenceAvailable: newRefUrl.trim() ? 'Admin URL + Note' : 'Admin Entry',
      analysisLimitations: 'ยังไม่ได้รัน Insight Agent',
      verificationStatus: 'USER_IMPORTED',
      analysisStatus: 'USER_DESCRIPTION',
      savedDate: new Date().toISOString().slice(0, 10),
    });
    setNewRefTitle('');
    setNewRefUrl('');
    setNewRefNotes('');
    setShowAddRef(false);
  };

  const handleAddLeadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLeadName.trim()) return;
    const today = new Date().toISOString().slice(0, 10);
    onAddLead({
      uid: `lead-${Date.now()}`,
      registrationDate: today,
      fullName: newLeadName.trim(),
      nickname: newLeadName.trim().split(' ')[0],
      stageName: newLeadStage.trim(),
      dateOfBirth: '',
      age: '',
      email: newLeadEmail.trim(),
      phone: newLeadPhone.trim(),
      instagram: '',
      tiktok: '',
      facebook: '',
      youtube: '',
      education: '',
      occupation: newLeadSegment,
      organization: '',
      agencyOrTeam: '',
      userSegments: [newLeadSegment],
      creativeInterests: ['Show Design'],
      userNeeds: ['ออกแบบโชว์'],
      acquisitionSource: newLeadSource,
      utmSource: '',
      utmMedium: '',
      utmCampaign: '',
      utmContent: '',
      utmTerm: '',
      leadStatus: newLeadStatus,
      lastActiveDate: today,
      adminNotes: newLeadNotes.trim(),
      privacyAcknowledged: true,
      aiAnalysisConsent: true,
      marketingConsent: false,
      communityConsent: false,
      consentVersion: 'v1.0',
      consentDate: today,
      consentUpdatedDate: today,
      consentWithdrawalDate: '',
    });
    setNewLeadName('');
    setNewLeadStage('');
    setNewLeadEmail('');
    setNewLeadPhone('');
    setNewLeadNotes('');
    setShowAddLead(false);
  };

  const executeExcelExport = async (
    scope:
      | 'all_leads'
      | 'selected_leads'
      | 'filtered_leads'
      | 'creative_dna'
      | 'project_data'
      | 'agent_usage'
      | 'full_database'
      | 'analytics_report'
  ) => {
    setIsExporting(true);
    setExportError(null);
    try {
      const targetLeads =
        scope === 'selected_leads'
          ? leads.filter((l) => selectedLeadIds.includes(l.uid))
          : scope === 'filtered_leads'
            ? filteredLeads
            : leads;

      const payload = {
        scope,
        leads: targetLeads.map((l) => ({
          User_ID: l.uid,
          Registration_Date: l.registrationDate,
          Full_Name: l.fullName,
          Nickname: l.nickname,
          Stage_Name: l.stageName,
          Email: l.email,
          Phone: l.phone,
          Age: l.age,
          Education: l.education,
          Occupation: l.occupation,
          Organization: l.organization,
          User_Segment: l.userSegments.join(', '),
          Instagram: l.instagram,
          TikTok: l.tiktok,
          Facebook: l.facebook,
          YouTube: l.youtube,
          Acquisition_Source: l.acquisitionSource,
          UTM_Source: l.utmSource,
          UTM_Medium: l.utmMedium,
          UTM_Campaign: l.utmCampaign,
          User_Needs: l.userNeeds.join(', '),
          Lead_Status: l.leadStatus,
          Last_Active_Date: l.lastActiveDate,
          Admin_Notes: l.adminNotes,
        })),
        creativeDna: profiles.map((p) => ({
          User_ID: p.ownerId,
          Favorite_Music_Genre: p.whatYouLove.favoriteMusicGenres,
          Favorite_Artist: p.whatYouLove.favoriteArtists,
          Creative_Inspiration: p.whatYouLove.creativeInspiration,
          Hobby: p.whatYouLove.hobbies,
          Special_Skill: p.whatYouLove.specialSkills,
          Personality_Keyword_01: p.whatYouLove.threeWords[0] || '',
          Personality_Keyword_02: p.whatYouLove.threeWords[1] || '',
          Personality_Keyword_03: p.whatYouLove.threeWords[2] || '',
          Favorite_Color: p.whatYouLove.favoriteColor,
          Fashion_Style: p.whatYouLove.fashionStyle,
          Performance_Skill: p.whatYouCanDo.skills.join(', '),
          Creative_Skill: p.whoYouAre.creativeRole,
          Performance_Style: p.whatYouCanDo.uniquePerformanceStyle,
          Previous_Experience: p.whatYouCanDo.experienceAndWorks,
          Dream_Show: p.whatYouCanDo.dreamShow,
          Portfolio_URL: p.whatYouCanDo.portfolioLinks,
          AI_Creative_Identity: p.dnaReport?.creativeIdentity || '',
          AI_Creative_Potential: p.dnaReport?.creativePotential || '',
          Recommended_Show_Direction:
            p.dnaReport?.recommendedReferenceDirection.join('; ') || '',
          Profile_Completion: p.completionPercent,
          Updated_Date: p.updatedAt,
        })),
        projects: projects.map((pr) => ({
          Project_ID: pr.id,
          User_ID: pr.ownerId,
          Project_Name: pr.brief.projectName,
          Project_Type: pr.brief.projectType,
          Project_Objective: pr.brief.creativeObjective,
          Target_Audience: pr.brief.targetAudience,
          Show_Duration: pr.brief.showDuration,
          Estimated_Budget: pr.brief.budget,
          Project_Status: pr.status,
          Reference_Count: pr.referenceIds.length,
          Big_Idea_Count: pr.bigIdeas.length,
          Approved_Big_Idea:
            pr.selectedBigIdeaIndex !== null && pr.bigIdeas[pr.selectedBigIdeaIndex]
              ? pr.bigIdeas[pr.selectedBigIdeaIndex].showTitle
              : '',
          Show_Design_Status: pr.showConcept ? 'GENERATED' : 'PENDING',
          Production_Plan_Status: pr.productionBook ? 'GENERATED' : 'PENDING',
          Created_Date: pr.createdAt,
          Updated_Date: pr.updatedAt,
          Completed_Date: pr.gate03Approved ? pr.updatedAt : '',
        })),
        references: references.map((r) => ({
          Reference_ID: r.id,
          User_ID: r.ownerId,
          Project_ID: r.projectId,
          Reference_Title: r.title,
          Reference_Category: r.category,
          Source_Platform: r.sourcePlatform,
          Original_URL: r.originalUrl,
          Creative_Keywords: r.creativeKeywords.join(', '),
          Creative_Notes: r.creativeNotes,
          Saved_Date: r.savedDate,
          Analyzed_Status: r.insightReport ? 'ANALYZED' : r.analysisStatus,
          Transformation_Status: r.transformed ? 'TRANSFORMED' : 'SAVED',
        })),
        agentUsage: agentRuns.map((a) => ({
          Agent_Run_ID: a.id,
          User_ID: a.ownerId,
          Project_ID: a.projectId,
          Agent_Name: a.agentName,
          Task_Type: a.taskType,
          Execution_Date: a.createdAt,
          Execution_Status: a.executionStatus,
          Execution_Duration: a.durationMs ? `${a.durationMs}ms` : '',
          Input_Tokens: a.inputTokens ?? '',
          Output_Tokens: a.outputTokens ?? '',
          Estimated_API_Cost: '',
          Human_Approval_Status: a.humanApprovalStatus,
          User_Feedback: a.userFeedback,
        })),
        consents: leads.map((l) => ({
          Consent_Record_ID: `consent-${l.uid}`,
          User_ID: l.uid,
          Privacy_Notice_Version: l.consentVersion,
          Privacy_Notice_Acknowledged: l.privacyAcknowledged,
          AI_Analysis_Consent: l.aiAnalysisConsent,
          Marketing_Consent: l.marketingConsent,
          Community_Publishing_Consent: l.communityConsent,
          Consent_Date: l.consentDate,
          Consent_Updated_Date: l.consentUpdatedDate,
          Consent_Withdrawal_Date: l.consentWithdrawalDate,
          Consent_Status: l.privacyAcknowledged ? 'ACTIVE' : 'WITHDRAWN',
        })),
        socialSearchLogs: searchLogs.map((s) => ({
          Search_ID: s.id,
          User_ID: s.ownerId,
          Project_ID: s.projectId,
          Search_Query: s.query,
          Search_Platform: s.platforms.join(', '),
          Search_Date: s.createdAt,
          Result_Count: s.resultCount,
          Search_Status: s.status,
        })),
        referenceAnalytics: references.map((r) => ({
          Reference_ID: r.id,
          Source_Platform: r.sourcePlatform,
          Reference_Category: r.category,
          Original_URL: r.originalUrl,
          Match_Score: r.matchScore,
          Analysis_Status: r.analysisStatus,
          Selection_Status: 'SAVED',
          Transformation_Status: r.transformed ? 'TRANSFORMED' : 'PENDING',
        })),
        creativeTrends: [
          {
            Search_Category: 'Internal CreAkA Queries',
            Search_Frequency: searchLogs.length,
            Popular_Reference_Category: references[0]?.category || 'Opening Show',
            Most_Used_Platform: references[0]?.sourcePlatform || 'YouTube',
            Popular_Show_Style: 'Cultural-Futuristic Fusion',
            Generated_Idea_Count: projects.reduce((s, p) => s + p.bigIdeas.length, 0),
          },
        ],
      };

      const fbToken = !isDemoMode ? await getIdTokenForApi() : null;
      const bearer = adminToken || fbToken;
      const resp = await fetch('/api/admin/export-excel', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
        },
        body: JSON.stringify({ payload }),
      });

      if (!resp.ok) {
        const errData = await resp.json();
        throw new Error(errData.error || 'Excel export failed');
      }

      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `CreAkA_Lead_Database_${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setConfirmExportScope(null);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'ไม่สามารถสร้างไฟล์ Excel ได้');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-10 space-y-8 sm:space-y-10">
      {/* Header */}
      <div className="border-b border-[#101010] dark:border-neutral-800 pb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-[#FF4026]">
            ADMIN / STATUS &amp; LEAD MANAGEMENT {isDemoMode ? '· LOCAL STUDIO STORAGE' : '· LIVE FIRESTORE'}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight mt-1">
            ADMIN CONTROL CENTER<span className="text-[#FF4026]">.</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#333333] dark:text-neutral-300 mt-1">
            จัดการสถานะงาน เพิ่ม/แก้ไขโปรเจกต์ Reference และ Lead พร้อมส่งออกฐานข้อมูล Excel
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setConfirmExportScope('full_database')}
            className="px-5 py-2.5 text-xs font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>EXPORT EXCEL ↓</span>
          </button>
          <button
            type="button"
            onClick={onAdminLogout}
            className="px-4 py-2.5 text-xs font-mono border border-[#101010] dark:border-neutral-700 hover:bg-[#101010] hover:text-white transition-colors inline-flex items-center gap-1.5"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>LOCK ADMIN</span>
          </button>
        </div>
      </div>

      {/* Confirmation Gate before downloading PII */}
      {confirmExportScope && (
        <div className="border-2 border-[#FF4026] bg-red-50/40 dark:bg-red-950/20 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-xs space-y-1">
            <p className="font-mono font-bold text-[#FF4026]">PDPA EXPORT CONFIRMATION</p>
            <p>
              ไฟล์ Excel นี้ประกอบด้วยข้อมูลส่วนบุคคล (PII) และประวัติความยินยอมของผู้ใช้งาน ยืนยันการส่งออกสำหรับผู้ดูแลระบบหรือไม่?
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmExportScope(null)}
              className="px-4 py-2 text-xs font-mono border border-[#101010]"
            >
              CANCEL
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={() => executeExcelExport(confirmExportScope as any)}
              className="px-5 py-2 text-xs font-mono font-bold bg-[#101010] text-white hover:bg-[#FF4026]"
            >
              {isExporting ? 'GENERATING .XLSX...' : 'CONFIRM & DOWNLOAD .XLSX'}
            </button>
          </div>
        </div>
      )}

      {exportError && (
        <div role="alert" className="border border-[#FF4026] p-4 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[#FF4026]" />
          <span>{exportError}</span>
        </div>
      )}

      {/* Admin Sub-Nav */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
        {[
          { id: 'projects' as const, label: `01 — STATUS & PROJECTS (${projects.length})` },
          { id: 'references' as const, label: `02 — REFERENCES (${references.length})` },
          { id: 'leads' as const, label: `03 — LEADS (${leads.length})` },
          { id: 'overview' as const, label: '04 — OVERVIEW' },
          { id: 'dna' as const, label: '05 — CREATIVE DNA' },
          { id: 'agents' as const, label: '06 — AI AGENTS' },
          { id: 'consent' as const, label: '07 — CONSENT' },
          { id: 'export' as const, label: '08 — EXPORT' },
          { id: 'sheets' as const, label: '09 — GOOGLE SHEETS SYNC' },
          {
            id: 'consultations' as const,
            label: `10 — PRIVATE CONSULTATIONS (${consultations.length})`,
          },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setAdminTab(t.id)}
            className={`px-3.5 py-2 text-xs font-mono border whitespace-nowrap shrink-0 ${
              adminTab === t.id
                ? 'bg-[#101010] text-white border-[#101010] dark:bg-white dark:text-[#101010]'
                : 'border-[#D9D9D9] dark:border-neutral-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 01 STATUS & PROJECTS CRUD */}
      {adminTab === 'projects' && (
        <div className="space-y-6">
          {/* Status Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 border-t border-l border-[#101010] dark:border-neutral-800">
            {PROJECT_STATUSES.map((st) => {
              const count = projects.filter((p) => p.status === st).length;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setProjectStatusFilter(projectStatusFilter === st ? 'ALL' : st)}
                  className={`p-4 border-r border-b border-[#101010] dark:border-neutral-800 text-left transition-colors ${
                    projectStatusFilter === st
                      ? 'bg-[#101010] text-white dark:bg-white dark:text-[#101010]'
                      : 'bg-white dark:bg-neutral-950 hover:bg-[#F0F0F0] dark:hover:bg-neutral-900'
                  }`}
                >
                  <p className="font-mono text-[10px] opacity-75">{st}</p>
                  <p className="font-display text-2xl font-bold mt-1 tabular-nums">{count}</p>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <div className="flex flex-1 flex-col sm:flex-row gap-3 text-xs">
              <input
                type="text"
                value={projectSearch}
                onChange={(e) => setProjectSearch(e.target.value)}
                placeholder="ค้นหาชื่อโปรเจกต์, ศิลปิน, สถานะ..."
                className="flex-1 px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
              />
              <select
                value={projectStatusFilter}
                onChange={(e) => setProjectStatusFilter(e.target.value)}
                className="px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-white dark:bg-neutral-950 font-mono"
              >
                <option value="ALL">ALL STATUSES</option>
                {PROJECT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => setShowAddProject((prev) => !prev)}
              className="px-5 py-2.5 text-xs font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010] transition-colors inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>เพิ่มโปรเจกต์ / รายการใหม่</span>
            </button>
          </div>

          {/* Add New Project Form */}
          {showAddProject && (
            <form
              onSubmit={handleAddProjectSubmit}
              className="border-2 border-[#101010] dark:border-neutral-700 p-5 bg-[#F0F0F0]/50 dark:bg-neutral-900 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between">
                <p className="font-mono font-bold text-[#FF4026]">ADD NEW PROJECT / SHOW RECORD</p>
                <button type="button" onClick={() => setShowAddProject(false)}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={newProjName}
                  onChange={(e) => setNewProjName(e.target.value)}
                  placeholder="ชื่อโปรเจกต์ / ชื่อรายการ *"
                  className="px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                />
                <input
                  type="text"
                  value={newProjType}
                  onChange={(e) => setNewProjType(e.target.value)}
                  placeholder="ประเภทงาน"
                  className="px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                />
                <input
                  type="text"
                  value={newProjArtist}
                  onChange={(e) => setNewProjArtist(e.target.value)}
                  placeholder="ศิลปิน / ผู้รับผิดชอบ"
                  className="px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                />
                <select
                  value={newProjStatus}
                  onChange={(e) => setNewProjStatus(e.target.value as ShowProject['status'])}
                  className="px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950 font-mono"
                >
                  {PROJECT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      STATUS: {st}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newProjDuration}
                  onChange={(e) => setNewProjDuration(e.target.value)}
                  placeholder="ระยะเวลาโชว์"
                  className="px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                />
                <input
                  type="text"
                  value={newProjBudget}
                  onChange={(e) => setNewProjBudget(e.target.value)}
                  placeholder="งบประมาณ"
                  className="px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                />
                <textarea
                  rows={2}
                  value={newProjObjective}
                  onChange={(e) => setNewProjObjective(e.target.value)}
                  placeholder="วัตถุประสงค์ / รายละเอียดงาน..."
                  className="sm:col-span-2 px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                />
                <input
                  type="text"
                  value={newProjNote}
                  onChange={(e) => setNewProjNote(e.target.value)}
                  placeholder="หมายเหตุ Admin / Reviewer Note"
                  className="px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 font-mono font-bold bg-[#101010] text-white hover:bg-[#FF4026]"
              >
                SAVE NEW RECORD
              </button>
            </form>
          )}

          {/* Edit Project Modal / Drawer */}
          {editingProject && (
            <form
              onSubmit={handleSaveProjectEdit}
              className="border-2 border-[#FF4026] bg-white dark:bg-neutral-950 p-5 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between border-b border-[#D9D9D9] pb-3">
                <p className="font-mono font-bold text-[#FF4026]">
                  EDITING: {editingProject.brief.projectName}
                </p>
                <button type="button" onClick={() => setEditingProject(null)}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="block font-mono text-[10px] text-[#808080] mb-1">
                    PROJECT NAME
                  </label>
                  <input
                    type="text"
                    required
                    value={editingProject.brief.projectName}
                    onChange={(e) =>
                      setEditingProject({
                        ...editingProject,
                        brief: { ...editingProject.brief, projectName: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] bg-transparent"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-[#808080] mb-1">
                    STATUS
                  </label>
                  <select
                    value={editingProject.status}
                    onChange={(e) =>
                      setEditingProject({
                        ...editingProject,
                        status: e.target.value as ShowProject['status'],
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950 font-mono"
                  >
                    {PROJECT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-[#808080] mb-1">
                    ARTIST / PERFORMER
                  </label>
                  <input
                    type="text"
                    value={editingProject.brief.artistOrPerformer}
                    onChange={(e) =>
                      setEditingProject({
                        ...editingProject,
                        brief: { ...editingProject.brief, artistOrPerformer: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] bg-transparent"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-[#808080] mb-1">
                    PROJECT TYPE
                  </label>
                  <input
                    type="text"
                    value={editingProject.brief.projectType}
                    onChange={(e) =>
                      setEditingProject({
                        ...editingProject,
                        brief: { ...editingProject.brief, projectType: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] bg-transparent"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-[#808080] mb-1">
                    BUDGET
                  </label>
                  <input
                    type="text"
                    value={editingProject.brief.budget}
                    onChange={(e) =>
                      setEditingProject({
                        ...editingProject,
                        brief: { ...editingProject.brief, budget: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] bg-transparent"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-[#808080] mb-1">
                    DURATION
                  </label>
                  <input
                    type="text"
                    value={editingProject.brief.showDuration}
                    onChange={(e) =>
                      setEditingProject({
                        ...editingProject,
                        brief: { ...editingProject.brief, showDuration: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] bg-transparent"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-mono text-[10px] text-[#808080] mb-1">
                    CREATIVE OBJECTIVE
                  </label>
                  <textarea
                    rows={2}
                    value={editingProject.brief.creativeObjective}
                    onChange={(e) =>
                      setEditingProject({
                        ...editingProject,
                        brief: { ...editingProject.brief, creativeObjective: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] bg-transparent"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-[#808080] mb-1">
                    ADMIN / REVIEWER NOTES
                  </label>
                  <textarea
                    rows={2}
                    value={editingProject.reviewerNotes}
                    onChange={(e) =>
                      setEditingProject({ ...editingProject, reviewerNotes: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] bg-transparent"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-2 font-mono">
                  <input
                    type="checkbox"
                    checked={editingProject.gate01Approved}
                    onChange={(e) =>
                      setEditingProject({ ...editingProject, gate01Approved: e.target.checked })
                    }
                  />
                  <span>GATE 01 APPROVED</span>
                </label>
                <label className="inline-flex items-center gap-2 font-mono">
                  <input
                    type="checkbox"
                    checked={editingProject.gate02Approved}
                    onChange={(e) =>
                      setEditingProject({ ...editingProject, gate02Approved: e.target.checked })
                    }
                  />
                  <span>GATE 02 APPROVED</span>
                </label>
                <label className="inline-flex items-center gap-2 font-mono">
                  <input
                    type="checkbox"
                    checked={editingProject.gate03Approved}
                    onChange={(e) =>
                      setEditingProject({ ...editingProject, gate03Approved: e.target.checked })
                    }
                  />
                  <span>GATE 03 FINAL APPROVED</span>
                </label>
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="px-5 py-2.5 font-mono font-bold bg-[#FF4026] text-white"
                >
                  SAVE CHANGES
                </button>
                <button
                  type="button"
                  onClick={() => setEditingProject(null)}
                  className="px-4 py-2.5 font-mono border border-[#D9D9D9]"
                >
                  CANCEL
                </button>
              </div>
            </form>
          )}

          {/* Projects Status Table */}
          <div className="overflow-x-auto border border-[#101010] dark:border-neutral-800">
            <table className="w-full text-left text-xs border-collapse min-w-[780px]">
              <thead>
                <tr className="bg-[#101010] text-white font-mono">
                  <th className="p-3">PROJECT NAME</th>
                  <th className="p-3">ARTIST / TYPE</th>
                  <th className="p-3">STATUS</th>
                  <th className="p-3">GATES</th>
                  <th className="p-3">ADMIN NOTE</th>
                  <th className="p-3 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9D9D9] dark:divide-neutral-800">
                {filteredProjects.map((pr) => (
                  <tr key={pr.id} className="align-top">
                    <td className="p-3">
                      <p className="font-bold text-sm">{pr.brief.projectName}</p>
                      <p className="text-[11px] text-[#808080] line-clamp-1">
                        {pr.brief.creativeObjective || '-'}
                      </p>
                    </td>
                    <td className="p-3">
                      <p>{pr.brief.artistOrPerformer || '-'}</p>
                      <p className="text-[11px] text-[#808080]">{pr.brief.projectType}</p>
                    </td>
                    <td className="p-3">
                      <select
                        value={pr.status}
                        onChange={(e) => {
                          const nextStatus = e.target.value as ShowProject['status'];
                          onUpdateProject({
                            ...pr,
                            status: nextStatus,
                            updatedAt: new Date().toISOString().slice(0, 10),
                            versionHistory: [
                              ...pr.versionHistory,
                              {
                                version: `v1.${pr.versionHistory.length}`,
                                timestamp: new Date().toISOString().slice(0, 10),
                                summary: `Status changed to ${nextStatus} by Admin`,
                              },
                            ],
                          });
                        }}
                        className="px-2 py-1.5 border border-[#101010] dark:border-neutral-700 bg-white dark:bg-neutral-950 font-mono text-[11px] font-bold"
                      >
                        {PROJECT_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3 font-mono text-[11px]">
                      {[
                        pr.gate01Approved ? 'G1✓' : 'G1·',
                        pr.gate02Approved ? 'G2✓' : 'G2·',
                        pr.gate03Approved ? 'G3✓' : 'G3·',
                      ].join(' ')}
                    </td>
                    <td className="p-3">
                      <input
                        type="text"
                        value={pr.reviewerNotes}
                        onChange={(e) => onUpdateProject({ ...pr, reviewerNotes: e.target.value })}
                        placeholder="หมายเหตุสถานะ..."
                        className="w-full px-2 py-1 border border-[#D9D9D9] bg-transparent"
                      />
                    </td>
                    <td className="p-3 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => setEditingProject(pr)}
                        className="px-2.5 py-1 border border-[#101010] dark:border-neutral-700 font-mono inline-flex items-center gap-1 hover:bg-[#101010] hover:text-white"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>EDIT</span>
                      </button>
                      {projects.length > 1 && confirmDeleteProjId !== pr.id && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteProjId(pr.id)}
                          className="p-1.5 text-[#808080] hover:text-[#FF4026]"
                          aria-label="ลบโปรเจกต์"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {confirmDeleteProjId === pr.id && (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteProject(pr.id);
                            setConfirmDeleteProjId(null);
                          }}
                          className="px-2 py-1 bg-[#FF4026] text-white font-mono text-[10px]"
                        >
                          CONFIRM
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 02 REFERENCES CRUD */}
      {adminTab === 'references' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <input
              type="text"
              value={refSearch}
              onChange={(e) => setRefSearch(e.target.value)}
              placeholder="ค้นหา Reference, หมวดหมู่, แพลตฟอร์ม, คอลเลกชัน..."
              className="flex-1 px-3 py-2 text-xs border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
            />
            <button
              type="button"
              onClick={() => setShowAddRef((prev) => !prev)}
              className="px-5 py-2.5 text-xs font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010] inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>เพิ่ม Reference ใหม่</span>
            </button>
          </div>

          {showAddRef && (
            <form
              onSubmit={handleAddRefSubmit}
              className="border-2 border-[#101010] p-5 bg-[#F0F0F0]/50 dark:bg-neutral-900 space-y-3 text-xs"
            >
              <p className="font-mono font-bold text-[#FF4026]">ADD NEW REFERENCE</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={newRefTitle}
                  onChange={(e) => setNewRefTitle(e.target.value)}
                  placeholder="ชื่อ Reference *"
                  className="px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                />
                <select
                  value={newRefCategory}
                  onChange={(e) => setNewRefCategory(e.target.value)}
                  className="px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                >
                  {REFERENCE_CATEGORIES.filter((c) => c !== 'ALL').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={newRefPlatform}
                  onChange={(e) => setNewRefPlatform(e.target.value)}
                  className="px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                >
                  {['YouTube', 'TikTok', 'Instagram', 'Pinterest', 'Facebook', 'Personal Note'].map(
                    (p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    )
                  )}
                </select>
                <input
                  type="url"
                  value={newRefUrl}
                  onChange={(e) => setNewRefUrl(e.target.value)}
                  placeholder="URL (https://...)"
                  className="px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                />
                <input
                  type="text"
                  value={newRefCollection}
                  onChange={(e) => setNewRefCollection(e.target.value)}
                  placeholder="ชื่อคอลเลกชัน"
                  className="px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                />
                <input
                  type="text"
                  value={newRefNotes}
                  onChange={(e) => setNewRefNotes(e.target.value)}
                  placeholder="โน้ต / แนวทางต่อยอด"
                  className="px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2 font-mono font-bold bg-[#101010] text-white"
              >
                SAVE REFERENCE
              </button>
            </form>
          )}

          {editingRef && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSaveReference(editingRef);
                setEditingRef(null);
              }}
              className="border-2 border-[#FF4026] p-5 bg-white dark:bg-neutral-950 space-y-3 text-xs"
            >
              <div className="flex items-center justify-between">
                <p className="font-mono font-bold text-[#FF4026]">EDIT REFERENCE</p>
                <button type="button" onClick={() => setEditingRef(null)}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={editingRef.title}
                  onChange={(e) => setEditingRef({ ...editingRef, title: e.target.value })}
                  className="px-3 py-2 border border-[#D9D9D9] bg-transparent"
                />
                <select
                  value={editingRef.category}
                  onChange={(e) => setEditingRef({ ...editingRef, category: e.target.value })}
                  className="px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                >
                  {REFERENCE_CATEGORIES.filter((c) => c !== 'ALL').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={editingRef.analysisStatus}
                  onChange={(e) =>
                    setEditingRef({
                      ...editingRef,
                      analysisStatus: e.target.value as ReferenceItem['analysisStatus'],
                    })
                  }
                  className="px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950 font-mono"
                >
                  {ANALYSIS_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={editingRef.collectionName}
                  onChange={(e) => setEditingRef({ ...editingRef, collectionName: e.target.value })}
                  placeholder="Collection"
                  className="px-3 py-2 border border-[#D9D9D9] bg-transparent"
                />
                <input
                  type="text"
                  value={editingRef.creativeNotes}
                  onChange={(e) => setEditingRef({ ...editingRef, creativeNotes: e.target.value })}
                  placeholder="Notes"
                  className="sm:col-span-2 px-3 py-2 border border-[#D9D9D9] bg-transparent"
                />
              </div>
              <button type="submit" className="px-5 py-2 font-mono font-bold bg-[#FF4026] text-white">
                UPDATE REFERENCE
              </button>
            </form>
          )}

          <div className="overflow-x-auto border border-[#101010] dark:border-neutral-800">
            <table className="w-full text-left text-xs border-collapse min-w-[720px]">
              <thead>
                <tr className="bg-[#101010] text-white font-mono">
                  <th className="p-3">TITLE</th>
                  <th className="p-3">PLATFORM / CAT</th>
                  <th className="p-3">COLLECTION</th>
                  <th className="p-3">ANALYSIS STATUS</th>
                  <th className="p-3 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9D9D9] dark:divide-neutral-800">
                {filteredRefs.map((r) => (
                  <tr key={r.id}>
                    <td className="p-3 font-semibold">{r.title}</td>
                    <td className="p-3">
                      {r.sourcePlatform} · {r.category}
                    </td>
                    <td className="p-3 font-mono">{r.collectionName}</td>
                    <td className="p-3">
                      <select
                        value={r.analysisStatus}
                        onChange={(e) =>
                          onSaveReference({
                            ...r,
                            analysisStatus: e.target.value as ReferenceItem['analysisStatus'],
                          })
                        }
                        className="px-2 py-1 border border-[#D9D9D9] bg-white dark:bg-neutral-950 font-mono text-[11px]"
                      >
                        {ANALYSIS_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => setEditingRef(r)}
                        className="px-2 py-1 border border-[#101010] font-mono text-[11px]"
                      >
                        EDIT
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteReference(r.id)}
                        className="p-1 text-[#808080] hover:text-[#FF4026]"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 03 LEADS TABLE + ADD / EDIT */}
      {adminTab === 'leads' && (
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row gap-3 justify-between">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs flex-1">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                placeholder="ค้นหาชื่อ, Stage Name หรือ Email..."
                className="px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-white dark:bg-neutral-950"
              >
                <option value="ALL">All Lead Statuses</option>
                {LEAD_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                className="px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-white dark:bg-neutral-950"
              >
                <option value="ALL">All Sources</option>
                {Array.from(new Set(leads.map((l) => l.acquisitionSource))).map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => setShowAddLead((prev) => !prev)}
              className="px-5 py-2 text-xs font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010] inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>เพิ่ม Lead ใหม่</span>
            </button>
          </div>

          {showAddLead && (
            <form
              onSubmit={handleAddLeadSubmit}
              className="border-2 border-[#101010] p-5 bg-[#F0F0F0]/50 dark:bg-neutral-900 space-y-3 text-xs"
            >
              <p className="font-mono font-bold text-[#FF4026]">ADD NEW LEAD RECORD</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={newLeadName}
                  onChange={(e) => setNewLeadName(e.target.value)}
                  placeholder="ชื่อ-นามสกุล *"
                  className="px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                />
                <input
                  type="text"
                  value={newLeadStage}
                  onChange={(e) => setNewLeadStage(e.target.value)}
                  placeholder="Stage Name"
                  className="px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                />
                <input
                  type="email"
                  value={newLeadEmail}
                  onChange={(e) => setNewLeadEmail(e.target.value)}
                  placeholder="Email"
                  className="px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                />
                <input
                  type="text"
                  value={newLeadPhone}
                  onChange={(e) => setNewLeadPhone(e.target.value)}
                  placeholder="เบอร์โทร"
                  className="px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                />
                <select
                  value={newLeadSegment}
                  onChange={(e) => setNewLeadSegment(e.target.value)}
                  className="px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                >
                  {USER_SEGMENTS.map((seg) => (
                    <option key={seg} value={seg}>
                      {seg}
                    </option>
                  ))}
                </select>
                <select
                  value={newLeadSource}
                  onChange={(e) => setNewLeadSource(e.target.value)}
                  className="px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                >
                  {ACQUISITION_SOURCES.map((src) => (
                    <option key={src} value={src}>
                      {src}
                    </option>
                  ))}
                </select>
                <select
                  value={newLeadStatus}
                  onChange={(e) => setNewLeadStatus(e.target.value as LeadStatus)}
                  className="px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950 font-mono"
                >
                  {LEAD_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newLeadNotes}
                  onChange={(e) => setNewLeadNotes(e.target.value)}
                  placeholder="Admin Notes"
                  className="sm:col-span-2 px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                />
              </div>
              <button type="submit" className="px-5 py-2 font-mono font-bold bg-[#101010] text-white">
                SAVE LEAD
              </button>
            </form>
          )}

          {editingLead && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onUpdateLead(editingLead.uid, editingLead);
                setEditingLead(null);
              }}
              className="border-2 border-[#FF4026] p-5 bg-white dark:bg-neutral-950 space-y-3 text-xs"
            >
              <div className="flex items-center justify-between">
                <p className="font-mono font-bold text-[#FF4026]">EDIT LEAD: {editingLead.fullName}</p>
                <button type="button" onClick={() => setEditingLead(null)}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={editingLead.fullName}
                  onChange={(e) => setEditingLead({ ...editingLead, fullName: e.target.value })}
                  placeholder="Full Name"
                  className="px-3 py-2 border border-[#D9D9D9] bg-transparent"
                />
                <input
                  type="text"
                  value={editingLead.stageName}
                  onChange={(e) => setEditingLead({ ...editingLead, stageName: e.target.value })}
                  placeholder="Stage Name"
                  className="px-3 py-2 border border-[#D9D9D9] bg-transparent"
                />
                <input
                  type="email"
                  value={editingLead.email}
                  onChange={(e) => setEditingLead({ ...editingLead, email: e.target.value })}
                  placeholder="Email"
                  className="px-3 py-2 border border-[#D9D9D9] bg-transparent"
                />
                <input
                  type="text"
                  value={editingLead.phone}
                  onChange={(e) => setEditingLead({ ...editingLead, phone: e.target.value })}
                  placeholder="Phone"
                  className="px-3 py-2 border border-[#D9D9D9] bg-transparent"
                />
                <select
                  value={editingLead.leadStatus}
                  onChange={(e) =>
                    setEditingLead({ ...editingLead, leadStatus: e.target.value as LeadStatus })
                  }
                  className="px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950 font-mono"
                >
                  {LEAD_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={editingLead.adminNotes}
                  onChange={(e) => setEditingLead({ ...editingLead, adminNotes: e.target.value })}
                  placeholder="Admin Notes"
                  className="px-3 py-2 border border-[#D9D9D9] bg-transparent"
                />
              </div>
              <button type="submit" className="px-5 py-2 font-mono font-bold bg-[#FF4026] text-white">
                UPDATE LEAD
              </button>
            </form>
          )}

          <div className="overflow-x-auto border border-[#101010] dark:border-neutral-800">
            <table className="w-full text-left text-xs border-collapse min-w-[760px]">
              <thead>
                <tr className="bg-[#101010] text-white font-mono">
                  <th className="p-3">SEL</th>
                  <th className="p-3">USER / STAGE NAME</th>
                  <th className="p-3">SEGMENT</th>
                  <th className="p-3">SOURCE</th>
                  <th className="p-3">STATUS</th>
                  <th className="p-3">ADMIN NOTES</th>
                  <th className="p-3 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9D9D9] dark:divide-neutral-800">
                {pagedLeads.map((lead) => (
                  <tr key={lead.uid} className="align-top">
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={selectedLeadIds.includes(lead.uid)}
                        onChange={() =>
                          setSelectedLeadIds((prev) =>
                            prev.includes(lead.uid)
                              ? prev.filter((x) => x !== lead.uid)
                              : [...prev, lead.uid]
                          )
                        }
                      />
                    </td>
                    <td className="p-3">
                      <p className="font-bold">{lead.fullName || lead.nickname}</p>
                      <p className="text-[#808080]">{lead.email || lead.stageName}</p>
                    </td>
                    <td className="p-3">{lead.userSegments.join(', ')}</td>
                    <td className="p-3">{lead.acquisitionSource}</td>
                    <td className="p-3">
                      <select
                        value={lead.leadStatus}
                        onChange={(e) =>
                          onUpdateLead(lead.uid, { leadStatus: e.target.value as LeadStatus })
                        }
                        className="px-2 py-1 border border-[#D9D9D9] bg-white dark:bg-neutral-950 font-mono text-[11px]"
                      >
                        {LEAD_STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3">
                      <input
                        type="text"
                        value={lead.adminNotes}
                        onChange={(e) => onUpdateLead(lead.uid, { adminNotes: e.target.value })}
                        placeholder="Add internal note..."
                        className="w-full px-2 py-1 border border-[#D9D9D9] bg-transparent"
                      />
                    </td>
                    <td className="p-3 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => setEditingLead(lead)}
                        className="px-2 py-1 border border-[#101010] font-mono text-[11px]"
                      >
                        EDIT
                      </button>
                      {leads.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteLead(lead.uid)}
                          className="p-1 text-[#808080] hover:text-[#FF4026]"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between text-xs font-mono">
            <span>
              PAGE {page} / {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1 border border-[#D9D9D9] disabled:opacity-40"
              >
                PREV
              </button>
              <button
                type="button"
                disabled={page === totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1 border border-[#D9D9D9] disabled:opacity-40"
              >
                NEXT
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 04 OVERVIEW */}
      {adminTab === 'overview' && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 border-t border-l border-[#101010] dark:border-neutral-800">
          {[
            { label: 'TOTAL LEADS', val: leads.length },
            {
              label: 'ACTIVE USERS',
              val: leads.filter(
                (l) => l.leadStatus === 'ACTIVE USER' || l.leadStatus === 'ENGAGED USER'
              ).length,
            },
            { label: 'DNA COMPLETION', val: `${avgCompletion}%` },
            { label: 'TOTAL PROJECTS', val: projects.length },
            { label: 'REFERENCES', val: references.length },
            { label: 'MARKETING OPT-IN', val: `${marketingRate}%` },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="p-5 border-r border-b border-[#101010] dark:border-neutral-800 bg-white dark:bg-neutral-950"
            >
              <p className="font-mono text-[10px] text-[#808080]">{kpi.label}</p>
              <p className="font-display text-3xl font-bold mt-2 tabular-nums">{kpi.val}</p>
            </div>
          ))}
        </div>
      )}

      {/* 05 CREATIVE DNA */}
      {adminTab === 'dna' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {profiles.map((p) => (
            <div key={p.id} className="border border-[#D9D9D9] p-4 space-y-1.5">
              <p className="font-mono text-[#FF4026]">
                {p.profileType.toUpperCase()} · {p.completionPercent}%
              </p>
              <p className="font-bold text-sm">{p.title}</p>
              <p>Music: {p.whatYouLove.favoriteMusicGenres}</p>
              <p>Skills: {p.whatYouCanDo.skills.join(', ')}</p>
            </div>
          ))}
        </div>
      )}

      {/* 06 AI AGENT ANALYTICS */}
      {adminTab === 'agents' && (
        <div className="overflow-x-auto border border-[#101010]">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#101010] text-white font-mono">
                <th className="p-3">AGENT</th>
                <th className="p-3">TASK</th>
                <th className="p-3">STATUS</th>
                <th className="p-3">DURATION</th>
                <th className="p-3">TOKENS (IN / OUT)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9D9D9]">
              {agentRuns.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-[#808080]">
                    ยังไม่มีบันทึกการรัน AI Agent ในเซสชันนี้ (ระบบจะบันทึกเฉพาะข้อมูลจริงเมื่อมีการรัน Agent)
                  </td>
                </tr>
              ) : (
                agentRuns.map((run) => (
                  <tr key={run.id}>
                    <td className="p-3 font-mono font-bold">{run.agentName}</td>
                    <td className="p-3">{run.taskType}</td>
                    <td className="p-3">{run.executionStatus}</td>
                    <td className="p-3 font-mono tabular-nums">{run.durationMs}ms</td>
                    <td className="p-3 font-mono tabular-nums">
                      {run.inputTokens ?? '-'} / {run.outputTokens ?? '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* 07 CONSENT */}
      {adminTab === 'consent' && (
        <div className="overflow-x-auto border border-[#101010]">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#101010] text-white font-mono">
                <th className="p-3">USER</th>
                <th className="p-3">PRIVACY NOTICE</th>
                <th className="p-3">AI ANALYSIS</th>
                <th className="p-3">MARKETING</th>
                <th className="p-3">COMMUNITY</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9D9D9]">
              {leads.map((l) => (
                <tr key={l.uid}>
                  <td className="p-3 font-semibold">{l.fullName || l.email}</td>
                  <td className="p-3">{l.privacyAcknowledged ? 'YES' : 'NO'}</td>
                  <td className="p-3">{l.aiAnalysisConsent ? 'YES' : 'NO'}</td>
                  <td className="p-3">{l.marketingConsent ? 'OPT-IN' : 'NO'}</td>
                  <td className="p-3">{l.communityConsent ? 'OPT-IN' : 'NO'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 08 EXPORT CENTER */}
      {adminTab === 'export' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { id: 'all_leads', label: 'EXPORT ALL LEADS' },
            { id: 'selected_leads', label: `EXPORT SELECTED LEADS (${selectedLeadIds.length})` },
            { id: 'filtered_leads', label: `EXPORT FILTERED LEADS (${filteredLeads.length})` },
            { id: 'creative_dna', label: 'EXPORT CREATIVE DNA' },
            { id: 'project_data', label: 'EXPORT PROJECT DATA' },
            { id: 'agent_usage', label: 'EXPORT AGENT USAGE' },
            { id: 'full_database', label: 'EXPORT FULL DATABASE (10 SHEETS)' },
            { id: 'analytics_report', label: 'EXPORT ANALYTICS REPORT' },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setConfirmExportScope(btn.id)}
              className="p-5 border border-[#101010] dark:border-neutral-700 text-left hover:bg-[#101010] hover:text-white transition-colors space-y-2"
            >
              <Download className="w-4 h-4 text-[#FF4026]" />
              <p className="font-mono text-xs font-bold">{btn.label}</p>
            </button>
          ))}
        </div>
      )}
      {/* 09 GOOGLE SHEETS SYNC */}
      {adminTab === 'sheets' && (
        <GoogleSheetsSyncPanel
          projects={projects}
          references={references}
          leads={leads}
          profiles={profiles}
          onImportReference={onSaveReference}
          onImportProject={(brief, dnaId, status) =>
            onCreateProject(brief, dnaId, status, 'Imported from Google Sheets')
          }
        />
      )}

      {/* 10 PAID PRIVATE CONSULTATIONS & PAYMENT VERIFICATION */}
      {adminTab === 'consultations' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D9D9D9] dark:border-neutral-800 pb-3">
            <div>
              <p className="font-mono text-xs font-bold text-[#FF4026] flex items-center gap-1.5">
                <MessageSquareLock className="w-4 h-4" />
                <span>PAID PRIVATE CONSULTATIONS &amp; PAYMENT VERIFICATION</span>
              </p>
              <p className="text-xs text-[#808080] mt-1">
                ตรวจสอบสลิป/ยอดชำระ อนุมัติเปิดห้องปรึกษาส่วนตัว แนบลิงก์ประชุม และตอบกลับลูกค้าแบบ 1-on-1
              </p>
            </div>
            <button
              type="button"
              onClick={() => adminToken && loadAdminConsultations(adminToken)}
              className="px-3 py-1.5 text-xs font-mono border border-[#101010] dark:border-neutral-700 inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>REFRESH</span>
            </button>
          </div>

          {consultError && (
            <div role="alert" className="border border-[#FF4026] p-3 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#FF4026]" />
              <span>{consultError}</span>
            </div>
          )}

          {consultations.length === 0 ? (
            <div className="border border-dashed border-[#D9D9D9] p-10 text-center text-xs text-[#808080]">
              ยังไม่มีคำขอปรึกษาส่วนตัวในระบบ
            </div>
          ) : (
            <div className="space-y-4">
              {consultations.map((c) => (
                <div
                  key={c.id}
                  className="border border-[#101010] dark:border-neutral-800 p-5 space-y-4 bg-white dark:bg-neutral-950 text-xs"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#D9D9D9] dark:border-neutral-800 pb-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                        <span className="font-bold text-[#FF4026]">{c.bookingCode}</span>
                        <span className="px-2 py-0.5 border border-[#101010] dark:border-neutral-600">
                          {c.status}
                        </span>
                        <span
                          className={`px-2 py-0.5 border font-bold ${
                            c.paymentStatus === 'PAID'
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'border-[#FF4026] text-[#FF4026]'
                          }`}
                        >
                          PAYMENT: {c.paymentStatus}
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-bold">{c.topic}</h3>
                      <p className="text-[#808080]">
                        {c.memberName} ({c.memberEmail}) · {c.packageTitle} ·{' '}
                        <strong>฿{c.amountThb.toLocaleString()}</strong> · {c.preferredDate}{' '}
                        {c.preferredTimeSlot}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2 shrink-0">
                      {c.paymentStatus !== 'PAID' && (
                        <button
                          type="button"
                          disabled={consultBusyId === c.id}
                          onClick={() =>
                            handleAdminUpdateConsultation(c.id, {
                              paymentStatus: 'PAID',
                              status: 'CONFIRMED',
                            })
                          }
                          className="px-4 py-2 font-mono font-bold bg-emerald-600 text-white hover:bg-[#101010] transition-colors"
                        >
                          {consultBusyId === c.id
                            ? 'VERIFYING...'
                            : 'VERIFY PAYMENT & UNLOCK ROOM ✓'}
                        </button>
                      )}
                      <select
                        value={c.status}
                        onChange={(e) =>
                          handleAdminUpdateConsultation(c.id, {
                            status: e.target.value as PrivateConsultation['status'],
                          })
                        }
                        className="px-2.5 py-2 border border-[#101010] dark:border-neutral-700 bg-white dark:bg-neutral-950 font-mono"
                      >
                        {[
                          'PENDING_PAYMENT',
                          'AWAITING_VERIFICATION',
                          'CONFIRMED',
                          'IN_SESSION',
                          'COMPLETED',
                          'CANCELLED',
                        ].map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <p>
                        <strong>Confidential Brief:</strong> {c.confidentialBrief}
                      </p>
                      <p className="font-mono text-[11px] text-[#333333] dark:text-neutral-300">
                        Slip / Payment Ref: {c.paymentSlipRef || '(ยังไม่มีหลักฐานที่ส่งเข้ามา)'}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <input
                          type="url"
                          value={consultMeetingDrafts[c.id] ?? c.meetingUrl}
                          onChange={(e) =>
                            setConsultMeetingDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                          }
                          placeholder="Private Meeting URL (https://meet.google.com/...)"
                          className="flex-1 px-2.5 py-1.5 border border-[#D9D9D9] bg-transparent"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleAdminUpdateConsultation(c.id, {
                              meetingUrl: consultMeetingDrafts[c.id] ?? c.meetingUrl,
                            })
                          }
                          className="px-3 py-1.5 font-mono border border-[#101010] hover:bg-[#101010] hover:text-white"
                        >
                          SAVE URL
                        </button>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={consultNoteDrafts[c.id] ?? c.consultantNotes}
                          onChange={(e) =>
                            setConsultNoteDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                          }
                          placeholder="Private Director Advice / Summary Notes..."
                          className="flex-1 px-2.5 py-1.5 border border-[#D9D9D9] bg-transparent"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleAdminUpdateConsultation(c.id, {
                              consultantNotes: consultNoteDrafts[c.id] ?? c.consultantNotes,
                            })
                          }
                          className="px-3 py-1.5 font-mono border border-[#101010] hover:bg-[#101010] hover:text-white"
                        >
                          SAVE NOTE
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Admin Private Reply Box */}
                  <div className="border-t border-[#D9D9D9] dark:border-neutral-800 pt-3 space-y-2">
                    {c.messages.length > 0 && (
                      <div className="max-h-36 overflow-y-auto space-y-1.5 bg-[#F0F0F0]/50 dark:bg-neutral-900 p-2.5">
                        {c.messages.map((m) => (
                          <p key={m.id} className="text-[11px]">
                            <strong
                              className={
                                m.senderRole === 'consultant' ? 'text-[#FF4026]' : 'text-[#101010] dark:text-white'
                              }
                            >
                              {m.senderName}:
                            </strong>{' '}
                            {m.text}
                          </p>
                        ))}
                      </div>
                    )}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={consultReplies[c.id] || ''}
                        onChange={(e) =>
                          setConsultReplies((prev) => ({ ...prev, [c.id]: e.target.value }))
                        }
                        placeholder="ตอบกลับสมาชิกแบบส่วนตัวในห้องนี้..."
                        className="flex-1 px-3 py-1.5 border border-[#D9D9D9] bg-transparent"
                      />
                      <button
                        type="button"
                        disabled={consultBusyId === `msg-${c.id}`}
                        onClick={() => handleAdminReplyConsultation(c.id)}
                        className="px-4 py-1.5 font-mono font-bold bg-[#FF4026] text-white inline-flex items-center gap-1"
                      >
                        <Send className="w-3 h-3" />
                        <span>REPLY</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

interface SettingsPageProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  cloudSyncEnabled: boolean;
  userEmail: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenAdmin: () => void;
  isAdminAuthorized: boolean;
  onResetLocalData?: () => void;
  projects: ShowProject[];
  references: ReferenceItem[];
  leads: LeadRecord[];
  profiles: CreativeDnaProfile[];
  onImportReference: (ref: ReferenceItem) => void;
  onImportProject: (brief: ProjectBrief, dnaId: string, status: ShowProject['status']) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  darkMode,
  onToggleDarkMode,
  cloudSyncEnabled,
  userEmail,
  onSignIn,
  onSignOut,
  onOpenAdmin,
  isAdminAuthorized,
  onResetLocalData,
  projects,
  references,
  leads,
  profiles,
  onImportReference,
  onImportProject,
}) => {
  const [integrations, setIntegrations] = useState<
    Array<{ id: string; name: string; status: string; details: string }>
  >([]);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<Record<string, string>>({});
  const [confirmReset, setConfirmReset] = useState(false);

  const loadStatuses = async () => {
    try {
      const resp = await fetch('/api/integrations/status');
      const data = await resp.json();
      setIntegrations(data.integrations || []);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    loadStatuses();
  }, []);

  const handleTest = async (id: string) => {
    setTestingId(id);
    try {
      const resp = await fetch('/api/integrations/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ integrationId: id }),
      });
      const data = await resp.json();
      setTestResult((prev) => ({
        ...prev,
        [id]: data.ok ? `OK: ${data.message}` : data.error || data.status,
      }));
    } catch (err) {
      setTestResult((prev) => ({
        ...prev,
        [id]: err instanceof Error ? err.message : 'Test error',
      }));
    } finally {
      setTestingId(null);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 space-y-10">
      <div className="border-b border-[#101010] dark:border-neutral-800 pb-6">
        <p className="font-mono text-xs text-[#FF4026]">SETTINGS &amp; API CONNECTION CENTER</p>
        <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight mt-1">
          SYSTEM SETTINGS<span className="text-[#FF4026]">.</span>
        </h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="border border-[#101010] dark:border-neutral-800 p-6 space-y-4">
          <p className="font-mono text-xs font-bold">APPEARANCE (LIGHT / DARK MODE)</p>
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="px-5 py-2.5 text-xs font-mono font-bold bg-[#101010] text-white dark:bg-white dark:text-[#101010] inline-flex items-center gap-2"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{darkMode ? 'SWITCH TO LIGHT MODE' : 'SWITCH TO DARK MODE'}</span>
          </button>
        </div>

        <div className="border border-[#101010] dark:border-neutral-800 p-6 space-y-4">
          <p className="font-mono text-xs font-bold">
            {cloudSyncEnabled
              ? 'FIREBASE AUTHENTICATION & ADMIN'
              : 'WORKSPACE STORAGE MODE (LOCAL BROWSER)'}
          </p>
          {!cloudSyncEnabled ? (
            <div className="space-y-3 text-xs">
              <p className="text-[#333333] dark:text-neutral-300 leading-relaxed">
                ขณะนี้ระบบทำงานแบบ <strong>Local Mode</strong> โดยบันทึกข้อมูลโปรเจกต์, DNA, Reference และ Lead ลงในเบราว์เซอร์โดยตรง (ยังไม่เชื่อมต่อ Google Sign-In / Cloud Sync — สามารถเปิดเชื่อมภายหลังได้)
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="px-4 py-2.5 font-mono font-bold bg-[#101010] text-white hover:bg-[#FF4026]"
                >
                  OPEN ADMIN CONSOLE →
                </button>
                {onResetLocalData && !confirmReset && (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="px-4 py-2.5 font-mono border border-[#101010] dark:border-neutral-700 hover:border-[#FF4026]"
                  >
                    RESET LOCAL DATA
                  </button>
                )}
                {onResetLocalData && confirmReset && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onResetLocalData();
                        setConfirmReset(false);
                      }}
                      className="px-3 py-2 font-mono font-bold bg-[#FF4026] text-white"
                    >
                      CONFIRM RESET
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-3 py-2 font-mono border border-[#D9D9D9]"
                    >
                      CANCEL
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : userEmail ? (
            <div className="space-y-3 text-xs">
              <p>
                Signed in as: <strong>{userEmail}</strong>
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onSignOut}
                  className="px-4 py-2 font-mono border border-[#101010] dark:border-neutral-700"
                >
                  SIGN OUT
                </button>
                {isAdminAuthorized && (
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="px-4 py-2 font-mono font-bold bg-[#FF4026] text-white"
                  >
                    OPEN ADMIN CONSOLE →
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <p>เข้าสู่ระบบด้วย Google เพื่อซิงก์ข้อมูลกับ Cloud Firestore</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-5 py-2.5 font-mono font-bold bg-[#FF4026] text-white"
                >
                  SIGN IN WITH GOOGLE
                </button>
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="px-4 py-2.5 font-mono border border-[#101010] dark:border-neutral-700"
                >
                  OPEN ADMIN CONSOLE →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* API Integration Center */}
      <div className="border border-[#101010] dark:border-neutral-800 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-mono text-xs font-bold text-[#FF4026]">
              API INTEGRATION SETTINGS (SERVER-SIDE SECRETS)
            </p>
            <p className="text-xs text-[#808080] mt-1">
              คีย์เชื่อมต่อทั้งหมดถูกจัดการบนเซิร์ฟเวอร์ผ่าน Environment Secrets โดยไม่ส่งออกมายัง Frontend
            </p>
          </div>
          <button
            type="button"
            onClick={loadStatuses}
            className="px-3 py-1.5 text-xs font-mono border border-[#D9D9D9] inline-flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>REFRESH</span>
          </button>
        </div>

        <div className="divide-y divide-[#D9D9D9] dark:divide-neutral-800">
          {integrations.map((item) => (
            <div
              key={item.id}
              className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm">{item.name}</span>
                  <span
                    className={`font-mono text-[10px] font-bold ${
                      item.status === 'CONNECTED' ? 'text-emerald-600' : 'text-[#FF4026]'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                <p className="text-[#808080]">{item.details}</p>
                {testResult[item.id] && (
                  <p className="font-mono text-[11px] text-[#101010] dark:text-white flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#FF4026]" />
                    <span>{testResult[item.id]}</span>
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleTest(item.id)}
                disabled={testingId === item.id}
                className="px-4 py-2 font-mono border border-[#101010] dark:border-neutral-700 hover:bg-[#101010] hover:text-white transition-colors shrink-0 inline-flex items-center gap-1.5"
              >
                {testingId === item.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                <span>TEST CONNECTION</span>
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Google Sheets Integration */}
      <GoogleSheetsSyncPanel
        projects={projects}
        references={references}
        leads={leads}
        profiles={profiles}
        onImportReference={onImportReference}
        onImportProject={onImportProject}
      />
    </div>
  );
};
