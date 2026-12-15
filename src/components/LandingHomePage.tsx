import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  FolderPlus,
  Link2,
  MessageSquareLock,
  Paperclip,
  Play,
  Plus,
  Search,
  Shield,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { AI_AGENTS_CATALOG, EDITORIAL_IMAGES, REFERENCE_CATEGORIES } from '../data/creakaSeed';
import type {
  AgentId,
  CommunityPost,
  MemberAccount,
  PageId,
  ReferenceItem,
  ShowProject,
} from '../types/creaka';

interface LandingHomePageProps {
  projects: ShowProject[];
  selectedProjectId: string;
  onSelectProject: (id: string) => void;
  references: ReferenceItem[];
  communityPosts: CommunityPost[];
  onNavigate: (page: PageId) => void;
  onQuickPrompt: (prompt: string, refUrl: string, mode: 'find' | 'auto-create') => void;
  onUrlAction: (
    url: string,
    prompt: string,
    action: 'save-idea' | 'find-similar' | 'create-big-idea'
  ) => void;
  onSelectAgentToChat: (agentId: AgentId) => void;
  onSaveReference: (ref: ReferenceItem) => void;
  onDeleteReference: (id: string) => void;
  onAddRefToProject: (ref: ReferenceItem) => void;
  currentMember?: MemberAccount | null;
}

type CatalogFilterTab = 'ALL' | 'PROJECTS' | 'REFERENCES' | 'COMMUNITY';

const STATUS_BADGE_CLASS: Record<string, string> = {
  DRAFT: 'border-[#808080] text-[#808080]',
  'IN DEVELOPMENT': 'border-[#101010] dark:border-white text-[#101010] dark:text-white',
  REVIEWING: 'border-[#FF4026] text-[#FF4026]',
  APPROVED: 'bg-[#101010] text-white border-[#101010] dark:bg-white dark:text-[#101010]',
  COMPLETED: 'bg-[#FF4026] text-white border-[#FF4026]',
};

export const LandingHomePage: React.FC<LandingHomePageProps> = ({
  projects,
  selectedProjectId,
  onSelectProject,
  references,
  communityPosts,
  onNavigate,
  onQuickPrompt,
  onUrlAction,
  onSelectAgentToChat,
  onSaveReference,
  onDeleteReference,
  onAddRefToProject,
  currentMember,
}) => {
  const [promptInput, setPromptInput] = useState('');
  const [refUrlInput, setRefUrlInput] = useState('');
  const [attachedImageName, setAttachedImageName] = useState<string | null>(null);

  // Unified Home Catalog Search, Status Filter & Quick Save
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogTab, setCatalogTab] = useState<CatalogFilterTab>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [showQuickSave, setShowQuickSave] = useState(false);

  const [quickTitle, setQuickTitle] = useState('');
  const [quickCategory, setQuickCategory] = useState('Stage');
  const [quickPlatform, setQuickPlatform] = useState('YouTube');
  const [quickUrl, setQuickUrl] = useState('');
  const [quickNotes, setQuickNotes] = useState('');
  const [quickCollection, setQuickCollection] = useState('HOME ARCHIVE');

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAttachedImageName(file.name);
    }
  };

  const activeProject = projects.find((p) => p.id === selectedProjectId) ?? projects[0];
  const savedRefIds = useMemo(() => new Set(references.map((r) => r.id)), [references]);

  const normalizedQuery = catalogSearch.trim().toLowerCase();

  const filteredProjects = useMemo(() => {
    if (catalogTab !== 'ALL' && catalogTab !== 'PROJECTS') return [];
    return projects.filter((p) => {
      const matchesStatus = statusFilter === 'ALL' || p.status === statusFilter;
      const matchesSearch =
        !normalizedQuery ||
        p.brief.projectName.toLowerCase().includes(normalizedQuery) ||
        p.brief.projectType.toLowerCase().includes(normalizedQuery) ||
        p.brief.artistOrPerformer.toLowerCase().includes(normalizedQuery) ||
        p.brief.creativeObjective.toLowerCase().includes(normalizedQuery) ||
        p.status.toLowerCase().includes(normalizedQuery);
      return matchesStatus && matchesSearch;
    });
  }, [projects, catalogTab, statusFilter, normalizedQuery]);

  const filteredReferences = useMemo(() => {
    if (catalogTab !== 'ALL' && catalogTab !== 'REFERENCES') return [];
    return references.filter((r) => {
      const matchesStatus =
        statusFilter === 'ALL' ||
        statusFilter === 'SAVED' ||
        r.analysisStatus === statusFilter ||
        r.verificationStatus === statusFilter;
      const matchesSearch =
        !normalizedQuery ||
        r.title.toLowerCase().includes(normalizedQuery) ||
        r.category.toLowerCase().includes(normalizedQuery) ||
        r.sourcePlatform.toLowerCase().includes(normalizedQuery) ||
        r.collectionName.toLowerCase().includes(normalizedQuery) ||
        r.creativePotential.toLowerCase().includes(normalizedQuery) ||
        r.creativeNotes.toLowerCase().includes(normalizedQuery) ||
        r.creativeKeywords.some((k) => k.toLowerCase().includes(normalizedQuery));
      return matchesStatus && matchesSearch;
    });
  }, [references, catalogTab, statusFilter, normalizedQuery]);

  const filteredCommunity = useMemo(() => {
    if (catalogTab !== 'ALL' && catalogTab !== 'COMMUNITY') return [];
    return communityPosts.filter((c) => {
      const matchesStatus = statusFilter === 'ALL' || statusFilter === 'COMMUNITY';
      const matchesSearch =
        !normalizedQuery ||
        c.title.toLowerCase().includes(normalizedQuery) ||
        c.authorName.toLowerCase().includes(normalizedQuery) ||
        c.category.toLowerCase().includes(normalizedQuery) ||
        c.summary.toLowerCase().includes(normalizedQuery) ||
        c.tags.some((t) => t.toLowerCase().includes(normalizedQuery));
      return matchesStatus && matchesSearch;
    });
  }, [communityPosts, catalogTab, statusFilter, normalizedQuery]);

  const totalMatchingCount =
    filteredProjects.length + filteredReferences.length + filteredCommunity.length;

  const handleQuickSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    const newItem: ReferenceItem = {
      id: `ref-${Date.now()}`,
      ownerId: activeProject?.ownerId || 'local-creator',
      projectId: activeProject?.id || '',
      title: quickTitle.trim(),
      creator: 'Saved from Home Catalog',
      sourcePlatform: quickPlatform,
      originalUrl: quickUrl.trim(),
      thumbnailUrl: '',
      publishedDate: new Date().toISOString().slice(0, 10),
      category: quickCategory,
      discoveryLevel: 'DIRECT',
      matchScore: 85,
      matchingRationale: 'จัดเก็บโดยผู้ใช้งานจากหน้าแรก (Quick Save to Collection)',
      creativeKeywords: [quickCategory, quickPlatform],
      creativePotential: quickNotes.trim() || 'บันทึกรายการอ้างอิงเพื่อใช้ในงานออกแบบโชว์',
      creativeNotes: quickNotes.trim(),
      collectionName: quickCollection.trim() || 'HOME ARCHIVE',
      tags: [quickCategory, quickPlatform],
      evidenceAvailable: quickUrl.trim() ? 'User URL + Notes' : 'User Note',
      analysisLimitations: 'ยังไม่ได้วิเคราะห์เชิงลึกด้วย Insight Agent',
      verificationStatus: 'USER_IMPORTED',
      analysisStatus: 'USER_DESCRIPTION',
      savedDate: new Date().toISOString().slice(0, 10),
    };
    onSaveReference(newItem);
    setQuickTitle('');
    setQuickUrl('');
    setQuickNotes('');
    setShowQuickSave(false);
  };

  const handleSaveCommunityPostToCollection = (post: CommunityPost) => {
    const refId = `comm-saved-${post.id}`;
    if (savedRefIds.has(refId)) {
      onDeleteReference(refId);
      return;
    }
    onSaveReference({
      id: refId,
      ownerId: activeProject?.ownerId || 'local-creator',
      projectId: activeProject?.id || '',
      title: post.title,
      creator: post.authorName,
      sourcePlatform: post.platform || 'Community',
      originalUrl: post.originalUrl || '',
      thumbnailUrl: '',
      publishedDate: post.createdAt,
      category: post.category,
      discoveryLevel: 'CROSS',
      matchScore: 88,
      matchingRationale: `จัดเก็บจาก Community (${post.authorRole})`,
      creativeKeywords: post.tags,
      creativePotential: post.summary,
      creativeNotes: post.summary,
      collectionName: 'COMMUNITY ARCHIVE',
      tags: post.tags,
      evidenceAvailable: 'Community Inspiration Post',
      analysisLimitations: 'รายการจาก Community Board',
      verificationStatus: 'USER_IMPORTED',
      analysisStatus: 'USER_DESCRIPTION',
      savedDate: new Date().toISOString().slice(0, 10),
    });
  };

  return (
    <div className="space-y-16 sm:space-y-24 pb-20">
      {/* HERO: Asymmetric Neo-Swiss Editorial Composition (Responsive PC / Mac / Mobile) */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-6 sm:pt-8 lg:pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left Typographic & Prompt Column */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-8 sm:space-y-10">
            <div className="space-y-5 sm:space-y-6">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] sm:text-xs font-mono tracking-wider text-[#808080] dark:text-neutral-400">
                <span>001 / CREATIVE INTELLIGENCE</span>
                <span aria-hidden="true">·</span>
                <span>HUMAN × AI</span>
                <span aria-hidden="true">·</span>
                <span>PC / MAC / MOBILE</span>
              </div>

              <div className="space-y-2">
                <p className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#101010] dark:text-white">
                  CreAkA<span className="text-[#FF4026]">.</span>
                </p>
                <p className="font-mono text-[11px] sm:text-xs tracking-widest text-[#333333] dark:text-neutral-300">
                  THE ART OF CREATIVE TRANSFORMATION · ช่วยคิด ช่วยเริ่ม ช่วยเพิ่ม
                </p>
              </div>

              <h1 className="font-display text-4xl sm:text-6xl lg:text-7xl xl:text-[84px] font-bold tracking-[-0.04em] leading-[0.95] text-[#101010] dark:text-white text-balance">
                WHAT&apos;S YOUR
                <br />
                NEXT CREATION<span className="text-[#FF4026]">?</span>
              </h1>

              <p className="text-sm sm:text-base lg:text-lg text-[#333333] dark:text-neutral-300 max-w-xl">
                วันนี้อยากสร้างสรรค์โชว์อะไร ให้ CreAkA ช่วยคิด — ค้นหา จัดเก็บ ติดตามสถานะงาน และแปลง Reference เป็นงานแสดงต้นแบบที่ชัดเจน
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {currentMember ? (
                  <button
                    type="button"
                    onClick={() => onNavigate('member')}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-mono border border-[#101010] dark:border-neutral-700 bg-[#F0F0F0] dark:bg-neutral-900 hover:border-[#FF4026]"
                  >
                    <UserCheck className="w-3.5 h-3.5 text-[#FF4026]" />
                    <span>
                      สมาชิก: {currentMember.stageName || currentMember.fullName} ({currentMember.creativeRole})
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate('member')}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-mono font-bold border border-[#101010] dark:border-neutral-700 hover:bg-[#101010] hover:text-white dark:hover:bg-white dark:hover:text-[#101010] transition-colors"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-[#FF4026]" />
                    <span>สมัครสมาชิก / เข้าสู่ระบบ</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-mono font-bold border border-[#FF4026] text-[#FF4026] hover:bg-[#FF4026] hover:text-white transition-colors"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>ADMIN LOGIN</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('consultation')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-mono font-bold bg-[#101010] text-white hover:bg-[#FF4026] transition-colors"
                >
                  <MessageSquareLock className="w-3.5 h-3.5 text-[#FF4026]" />
                  <span>ปรึกษาส่วนตัว (PAID)</span>
                </button>
              </div>
            </div>

            {/* Minimal AI Prompt Box */}
            <div className="border border-[#101010] dark:border-neutral-700 bg-white dark:bg-neutral-950 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#D9D9D9] dark:border-neutral-800">
                <span className="font-mono text-xs font-semibold text-[#101010] dark:text-white">
                  CREATIVE BRIEF &amp; AI PROMPT
                </span>
                <div className="flex items-center gap-2 text-xs max-w-full">
                  <label htmlFor="hero-project-select" className="text-[#808080] shrink-0">
                    Project:
                  </label>
                  <select
                    id="hero-project-select"
                    value={selectedProjectId}
                    onChange={(e) => onSelectProject(e.target.value)}
                    className="bg-[#F0F0F0] dark:bg-neutral-900 border border-[#D9D9D9] dark:border-neutral-700 px-2.5 py-1 text-xs font-medium text-[#101010] dark:text-white focus:outline-none max-w-[200px] sm:max-w-xs truncate"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.brief.projectName} ({p.status})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <textarea
                rows={3}
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder="เล่าโจทย์หรือไอเดียที่คุณอยากสร้างสรรค์... (เช่น อยากสร้างโชว์เปิดตัวศิลปินชายแนวลูกทุ่งหมอลำผสม K-Pop 5 นาที)"
                className="w-full text-sm sm:text-base bg-transparent text-[#101010] dark:text-white placeholder:text-[#808080] focus:outline-none resize-none"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#F0F0F0] dark:border-neutral-800">
                <div className="flex items-center gap-2 border border-[#D9D9D9] dark:border-neutral-700 px-3 py-1.5">
                  <Link2 className="w-3.5 h-3.5 text-[#808080] shrink-0" />
                  <input
                    type="url"
                    value={refUrlInput}
                    onChange={(e) => setRefUrlInput(e.target.value)}
                    placeholder="วาง URL เพื่อเก็บเป็นไอเดีย / หา / สร้าง Big Idea"
                    className="w-full text-xs bg-transparent text-[#101010] dark:text-white focus:outline-none"
                  />
                </div>
                <label className="flex items-center gap-2 border border-[#D9D9D9] dark:border-neutral-700 px-3 py-1.5 cursor-pointer hover:border-[#101010] dark:hover:border-white transition-colors">
                  <Paperclip className="w-3.5 h-3.5 text-[#808080] shrink-0" />
                  <span className="text-xs text-[#333333] dark:text-neutral-300 truncate">
                    {attachedImageName ? `แนบไฟล์: ${attachedImageName}` : 'แนบภาพ Reference (ไม่บังคับ)'}
                  </span>
                  <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
                </label>
              </div>

              {refUrlInput.trim() && (
                <div className="flex flex-wrap items-center gap-2 p-2.5 bg-[#F0F0F0]/70 dark:bg-neutral-900 border border-[#D9D9D9] dark:border-neutral-800 text-[11px] font-mono">
                  <span className="text-[#FF4026] font-bold">URL DETECTED:</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUrlAction(refUrlInput.trim(), promptInput.trim(), 'save-idea')
                    }
                    className="px-2.5 py-1 border border-[#101010] dark:border-neutral-600 bg-white dark:bg-neutral-950 hover:bg-[#101010] hover:text-white transition-colors"
                  >
                    เก็บ URL เป็นไอเดีย
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUrlAction(refUrlInput.trim(), promptInput.trim(), 'find-similar')
                    }
                    className="px-2.5 py-1 border border-[#101010] dark:border-neutral-600 bg-white dark:bg-neutral-950 hover:bg-[#101010] hover:text-white transition-colors"
                  >
                    หาไอเดียคล้ายกัน
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUrlAction(refUrlInput.trim(), promptInput.trim(), 'create-big-idea')
                    }
                    className="px-2.5 py-1 bg-[#FF4026] text-white font-bold hover:bg-[#101010] transition-colors"
                  >
                    สร้าง BIG IDEA จาก URL นี้ →
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    if (refUrlInput.trim()) {
                      onUrlAction(refUrlInput.trim(), promptInput.trim(), 'create-big-idea');
                    } else {
                      onQuickPrompt(
                        promptInput.trim() ||
                          'อยากสร้างโชว์เปิดตัวศิลปินชายแนวลูกทุ่งหมอลำผสม K-Pop ความยาว 5 นาที โดยมีความเป็นไทยร่วมสมัยและใช้เทคโนโลยี Visual บนเวที',
                        '',
                        'auto-create'
                      );
                    }
                  }}
                  className="inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3 text-xs font-bold tracking-wider bg-[#FF4026] text-white hover:bg-[#101010] transition-colors whitespace-nowrap flex-1 sm:flex-initial"
                >
                  <span>
                    {refUrlInput.trim() ? 'สร้าง BIG IDEA จาก URL' : 'START CREATING'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (refUrlInput.trim()) {
                      onUrlAction(refUrlInput.trim(), promptInput.trim(), 'find-similar');
                    } else {
                      onQuickPrompt(
                        promptInput.trim() || activeProject?.brief.creativeObjective || '',
                        '',
                        'find'
                      );
                    }
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-semibold border border-[#101010] dark:border-neutral-700 text-[#101010] dark:text-white hover:bg-[#F0F0F0] dark:hover:bg-neutral-900 transition-colors whitespace-nowrap flex-1 sm:flex-initial"
                >
                  <span>
                    {refUrlInput.trim() ? 'FIND SIMILAR IDEAS' : 'FIND REFERENCES ONLY'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Monochrome Performer Photography + Creative Red Block */}
          <div className="lg:col-span-5 relative min-h-[280px] sm:min-h-[380px] lg:min-h-full border border-[#101010] dark:border-neutral-800 bg-[#F0F0F0] dark:bg-neutral-900 overflow-hidden">
            <img
              src={EDITORIAL_IMAGES.heroPerformer}
              alt="Monochrome Contemporary Stage Performer"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover grayscale contrast-125"
            />
            <div className="absolute top-6 right-6 w-20 h-20 sm:w-32 sm:h-32 bg-[#FF4026] mix-blend-multiply opacity-90 pointer-events-none" />
            <div className="absolute bottom-0 left-0 right-0 bg-[#101010]/90 text-white p-4 sm:p-5 flex items-end justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] sm:text-[11px] tracking-widest text-[#FF4026]">
                  FIND. THINK. TRANSFORM. CREATE.
                </p>
                <p className="text-xs sm:text-sm font-medium mt-1">
                  7 AI Agents + Human Approval Pipeline
                </p>
              </div>
              <span className="font-mono text-xl sm:text-2xl font-bold tabular-nums">01—07</span>
            </div>
          </div>
        </div>
      </section>

      {/* 4 PRIMARY ACTION CARDS */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-l border-[#101010] dark:border-neutral-800">
          {[
            { code: '01', title: 'FIND', th: 'ค้นหา Reference', target: 'explore' as PageId },
            { code: '02', title: 'THINK', th: 'วิเคราะห์และคิด Big Idea', target: 'dna' as PageId },
            { code: '03', title: 'TRANSFORM', th: 'แปลงร่างทางความคิด', target: 'explore' as PageId },
            { code: '04', title: 'CREATE', th: 'สร้างสรรค์การแสดง', target: 'studio' as PageId },
          ].map((card) => (
            <button
              key={card.code}
              type="button"
              onClick={() => onNavigate(card.target)}
              className="group text-left p-4 sm:p-6 border-r border-b border-[#101010] dark:border-neutral-800 bg-white dark:bg-neutral-950 hover:bg-[#101010] hover:text-white dark:hover:bg-white dark:hover:text-[#101010] transition-colors flex flex-col justify-between min-h-[124px] sm:min-h-[156px]"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-[#FF4026] font-bold tabular-nums">
                  {card.code}
                </span>
                <ArrowRight className="w-4 h-4 opacity-50 group-hover:opacity-100 transition-opacity" />
              </div>
              <div>
                <p className="font-display text-lg sm:text-2xl font-bold tracking-tight">
                  {card.title}
                </p>
                <p className="text-xs sm:text-sm opacity-80 mt-1">{card.th}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* ALL ITEMS CATALOG: RESPONSIVE PC / MAC / MOBILE + SEARCH + STATUS + SAVE */}
      <section
        id="all-catalog"
        className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-8 border-t border-[#101010] dark:border-neutral-800 space-y-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-[#FF4026]">
              ALL CREATIVE RECORDS · SEARCH &amp; ARCHIVE
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight mt-1">
              ALL ITEMS &amp; STATUS<span className="text-[#FF4026]">.</span>
            </h2>
            <p className="text-xs sm:text-sm text-[#333333] dark:text-neutral-400 mt-1">
              แสดงรายการโปรเจกต์, Reference และแรงบันดาลใจทั้งหมด ({totalMatchingCount} รายการที่ตรงกับตัวกรอง) พร้อมค้นหาและจัดเก็บเข้าคลังทันที
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowQuickSave((prev) => !prev)}
              className="px-4 py-2.5 text-xs font-mono font-bold bg-[#101010] text-white dark:bg-white dark:text-[#101010] hover:bg-[#FF4026] hover:text-white transition-colors inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>จัดเก็บรายการใหม่</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="px-4 py-2.5 text-xs font-mono border border-[#101010] dark:border-neutral-700 hover:bg-[#F0F0F0] dark:hover:bg-neutral-900"
            >
              + NEW PROJECT
            </button>
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="px-4 py-2.5 text-xs font-mono border border-[#FF4026] text-[#FF4026] hover:bg-[#FF4026] hover:text-white transition-colors inline-flex items-center gap-1.5"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>ADMIN MANAGE</span>
            </button>
          </div>
        </div>

        {/* Quick Save / Archive New Item Drawer */}
        {showQuickSave && (
          <form
            onSubmit={handleQuickSaveSubmit}
            className="border-2 border-[#101010] dark:border-neutral-700 bg-[#F0F0F0]/50 dark:bg-neutral-900 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <p className="font-mono text-xs font-bold text-[#FF4026]">
                QUICK SAVE TO COLLECTION / ARCHIVE
              </p>
              <button
                type="button"
                onClick={() => setShowQuickSave(false)}
                className="p-1 text-[#808080] hover:text-[#101010]"
                aria-label="ปิดฟอร์มจัดเก็บด่วน"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <input
                type="text"
                required
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder="ชื่อรายการ / Reference *"
                className="px-3 py-2.5 border border-[#D9D9D9] dark:border-neutral-700 bg-white dark:bg-neutral-950"
              />
              <select
                value={quickCategory}
                onChange={(e) => setQuickCategory(e.target.value)}
                className="px-3 py-2.5 border border-[#D9D9D9] dark:border-neutral-700 bg-white dark:bg-neutral-950"
              >
                {REFERENCE_CATEGORIES.filter((c) => c !== 'ALL').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={quickPlatform}
                onChange={(e) => setQuickPlatform(e.target.value)}
                className="px-3 py-2.5 border border-[#D9D9D9] dark:border-neutral-700 bg-white dark:bg-neutral-950"
              >
                {['YouTube', 'TikTok', 'Instagram', 'Pinterest', 'Facebook', 'Personal Note'].map(
                  (plat) => (
                    <option key={plat} value={plat}>
                      {plat}
                    </option>
                  )
                )}
              </select>
              <input
                type="url"
                value={quickUrl}
                onChange={(e) => setQuickUrl(e.target.value)}
                placeholder="URL (ถ้ามี)"
                className="px-3 py-2.5 border border-[#D9D9D9] dark:border-neutral-700 bg-white dark:bg-neutral-950"
              />
              <input
                type="text"
                value={quickCollection}
                onChange={(e) => setQuickCollection(e.target.value)}
                placeholder="ชื่อคอลเลกชัน"
                className="px-3 py-2.5 border border-[#D9D9D9] dark:border-neutral-700 bg-white dark:bg-neutral-950"
              />
              <input
                type="text"
                value={quickNotes}
                onChange={(e) => setQuickNotes(e.target.value)}
                placeholder="โน้ตแนวคิดการนำไปต่อยอด..."
                className="sm:col-span-2 lg:col-span-2 px-3 py-2.5 border border-[#D9D9D9] dark:border-neutral-700 bg-white dark:bg-neutral-950"
              />
              <button
                type="submit"
                className="px-4 py-2.5 font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010] transition-colors"
              >
                SAVE ITEM TO COLLECTION
              </button>
            </div>
          </form>
        )}

        {/* Search + Category Tabs + Status Filter Bar */}
        <div className="border border-[#101010] dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-7 flex items-center gap-2 border border-[#D9D9D9] dark:border-neutral-700 px-3 py-2">
              <Search className="w-4 h-4 text-[#808080] shrink-0" />
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="ค้นหารายการทั้งหมด (ชื่อโปรเจกต์, ศิลปิน, Reference, คีย์เวิร์ด, สถานะ...)"
                className="w-full text-xs sm:text-sm bg-transparent focus:outline-none"
              />
              {catalogSearch && (
                <button
                  type="button"
                  onClick={() => setCatalogSearch('')}
                  className="text-xs font-mono text-[#808080] hover:text-[#FF4026]"
                >
                  CLEAR
                </button>
              )}
            </div>

            <div className="md:col-span-5 flex items-center gap-2">
              <label htmlFor="home-status-filter" className="font-mono text-[11px] text-[#808080] shrink-0">
                STATUS:
              </label>
              <select
                id="home-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-[#D9D9D9] dark:border-neutral-700 bg-white dark:bg-neutral-950"
              >
                <option value="ALL">ALL STATUSES (แสดงทุกสถานะ)</option>
                <option value="DRAFT">PROJECT · DRAFT</option>
                <option value="IN DEVELOPMENT">PROJECT · IN DEVELOPMENT</option>
                <option value="REVIEWING">PROJECT · REVIEWING</option>
                <option value="APPROVED">PROJECT · APPROVED</option>
                <option value="COMPLETED">PROJECT · COMPLETED</option>
                <option value="SAVED">REFERENCE · SAVED IN COLLECTION</option>
                <option value="VIDEO_ANALYZED">REFERENCE · VIDEO ANALYZED</option>
                <option value="COMMUNITY">COMMUNITY INSPIRATION</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {[
              {
                id: 'ALL' as CatalogFilterTab,
                label: `ALL (${projects.length + references.length + communityPosts.length})`,
              },
              { id: 'PROJECTS' as CatalogFilterTab, label: `PROJECTS (${projects.length})` },
              { id: 'REFERENCES' as CatalogFilterTab, label: `COLLECTION (${references.length})` },
              { id: 'COMMUNITY' as CatalogFilterTab, label: `COMMUNITY (${communityPosts.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCatalogTab(tab.id)}
                className={`px-3.5 py-2 text-xs font-mono border whitespace-nowrap shrink-0 transition-colors ${
                  catalogTab === tab.id
                    ? 'bg-[#101010] text-white border-[#101010] dark:bg-white dark:text-[#101010]'
                    : 'border-[#D9D9D9] dark:border-neutral-700 hover:border-[#101010]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* ALL MATCHING ITEMS GRID (Responsive 1 col mobile -> 2 col tablet/Mac -> 3-4 col PC) */}
        {totalMatchingCount === 0 ? (
          <div className="border border-[#D9D9D9] dark:border-neutral-800 p-10 text-center space-y-2">
            <p className="font-mono text-xs text-[#FF4026]">NO MATCHING RECORDS</p>
            <p className="text-sm text-[#333333] dark:text-neutral-300">
              ไม่พบรายการที่ตรงกับคำค้นหาหรือสถานะที่เลือก
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {/* All Matching Projects */}
            {filteredProjects.map((proj) => (
              <article
                key={proj.id}
                className={`border p-5 flex flex-col justify-between space-y-4 bg-white dark:bg-neutral-950 transition-colors ${
                  proj.id === selectedProjectId
                    ? 'border-[#101010] dark:border-white'
                    : 'border-[#D9D9D9] dark:border-neutral-800 hover:border-[#101010]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                    <span className="text-[#808080]">PROJECT · {proj.brief.projectType}</span>
                    <span
                      className={`px-2 py-0.5 border font-bold whitespace-nowrap ${
                        STATUS_BADGE_CLASS[proj.status] || 'border-[#101010]'
                      }`}
                    >
                      {proj.status}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold leading-snug text-[#101010] dark:text-white">
                    {proj.brief.projectName}
                  </h3>
                  <p className="text-xs text-[#333333] dark:text-neutral-300 line-clamp-3 leading-relaxed">
                    {proj.brief.creativeObjective || 'ยังไม่ได้กรอกวัตถุประสงค์เชิงลึก'}
                  </p>
                  <div className="text-[11px] font-mono text-[#808080] space-y-0.5 pt-2 border-t border-[#F0F0F0] dark:border-neutral-800">
                    <p>ARTIST: {proj.brief.artistOrPerformer || '-'}</p>
                    <p>
                      REFS: {proj.referenceIds.length} · UPDATED: {proj.updatedAt}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectProject(proj.id);
                      onNavigate('studio');
                    }}
                    className="flex-1 px-3 py-2 text-xs font-mono font-bold bg-[#101010] text-white dark:bg-white dark:text-[#101010] hover:bg-[#FF4026] hover:text-white transition-colors"
                  >
                    OPEN STUDIO →
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectProject(proj.id);
                      onNavigate('show-design');
                    }}
                    className="px-3 py-2 text-xs font-mono border border-[#D9D9D9] dark:border-neutral-700 hover:border-[#101010]"
                  >
                    BOOK
                  </button>
                </div>
              </article>
            ))}

            {/* All Matching References */}
            {filteredReferences.map((ref) => {
              const isSaved = savedRefIds.has(ref.id);
              return (
                <article
                  key={ref.id}
                  className="border border-[#D9D9D9] dark:border-neutral-800 p-5 flex flex-col justify-between space-y-4 bg-white dark:bg-neutral-950 hover:border-[#101010] transition-colors"
                >
                  <div className="space-y-3">
                    {ref.thumbnailUrl && (
                      <div className="aspect-video bg-[#F0F0F0] dark:bg-neutral-900 overflow-hidden border border-[#D9D9D9] dark:border-neutral-800">
                        <img
                          src={ref.thumbnailUrl}
                          alt={ref.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover grayscale contrast-125"
                        />
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                      <span className="text-[#808080] truncate">
                        {ref.sourcePlatform} · {ref.category}
                      </span>
                      <span className="px-2 py-0.5 border border-[#FF4026] text-[#FF4026] font-bold whitespace-nowrap tabular-nums">
                        {ref.matchScore}% MATCH
                      </span>
                    </div>
                    <h3 className="text-base font-bold leading-snug">{ref.title}</h3>
                    <p className="text-xs text-[#333333] dark:text-neutral-300 line-clamp-3 leading-relaxed">
                      {ref.creativeNotes || ref.creativePotential}
                    </p>
                    <p className="text-[11px] font-mono text-[#808080]">
                      COLLECTION: {ref.collectionName || 'ARCHIVE'} · {ref.analysisStatus}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F0F0F0] dark:border-neutral-800 text-[11px] font-mono">
                    <button
                      type="button"
                      onClick={() => (isSaved ? onDeleteReference(ref.id) : onSaveReference(ref))}
                      className={`px-2.5 py-1.5 border inline-flex items-center gap-1 ${
                        isSaved
                          ? 'bg-[#101010] text-white border-[#101010] dark:bg-white dark:text-[#101010]'
                          : 'border-[#D9D9D9] dark:border-neutral-700'
                      }`}
                    >
                      {isSaved ? (
                        <BookmarkCheck className="w-3.5 h-3.5 text-[#FF4026]" />
                      ) : (
                        <Bookmark className="w-3.5 h-3.5" />
                      )}
                      <span>{isSaved ? 'SAVED' : 'SAVE'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onAddRefToProject(ref)}
                      className="px-2.5 py-1.5 border border-[#D9D9D9] dark:border-neutral-700 hover:border-[#101010] inline-flex items-center gap-1"
                    >
                      <FolderPlus className="w-3.5 h-3.5" />
                      <span>+ PROJECT</span>
                    </button>
                    {ref.originalUrl && (
                      <a
                        href={ref.originalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-auto px-2 py-1.5 border border-[#D9D9D9] dark:border-neutral-700 inline-flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </article>
              );
            })}

            {/* All Matching Community Posts */}
            {filteredCommunity.map((post) => {
              const savedId = `comm-saved-${post.id}`;
              const isSaved = savedRefIds.has(savedId);
              return (
                <article
                  key={post.id}
                  className="border border-[#D9D9D9] dark:border-neutral-800 p-5 flex flex-col justify-between space-y-4 bg-[#F0F0F0]/40 dark:bg-neutral-900/50"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                      <span className="text-[#808080]">COMMUNITY · {post.category}</span>
                      <span className="px-2 py-0.5 border border-[#101010] dark:border-neutral-600 font-bold">
                        {post.likesCount} LIKES
                      </span>
                    </div>
                    <h3 className="text-base font-bold leading-snug">{post.title}</h3>
                    <p className="text-xs text-[#333333] dark:text-neutral-300 line-clamp-3 leading-relaxed">
                      {post.summary}
                    </p>
                    <p className="text-[11px] font-mono text-[#808080]">
                      BY {post.authorName} · {post.createdAt}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-[#D9D9D9] dark:border-neutral-800 text-[11px] font-mono">
                    <button
                      type="button"
                      onClick={() => handleSaveCommunityPostToCollection(post)}
                      className={`px-3 py-1.5 border inline-flex items-center gap-1 ${
                        isSaved
                          ? 'bg-[#FF4026] text-white border-[#FF4026]'
                          : 'border-[#101010] dark:border-neutral-700 hover:bg-[#101010] hover:text-white'
                      }`}
                    >
                      {isSaved ? (
                        <BookmarkCheck className="w-3.5 h-3.5" />
                      ) : (
                        <Bookmark className="w-3.5 h-3.5" />
                      )}
                      <span>{isSaved ? 'SAVED IN ARCHIVE' : 'จัดเก็บเข้าคลัง'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('community')}
                      className="ml-auto underline hover:text-[#FF4026]"
                    >
                      OPEN →
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* EDITORIAL SCROLL SEQUENCE: 001 FIND -> 004 CREATE */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 space-y-12 sm:space-y-16">
        {[
          {
            num: '001',
            title: 'FIND.',
            subtitle: 'Explore creative references from YouTube, Google Search & Social Media.',
            th: 'แปลงโจทย์ภาษาธรรมชาติเป็นคำค้นหาเฉพาะทาง ค้นพบ Reference 3 ระดับ (Direct, Cross, Transformation) พร้อมตรวจสอบสถานะแหล่งที่มาจริง',
            img: EDITORIAL_IMAGES.stageLighting,
            cta: 'EXPLORE REFERENCES',
            page: 'explore' as PageId,
            flip: false,
          },
          {
            num: '002',
            title: 'THINK.',
            subtitle: 'Understand creative identity and decode hidden performance mechanics.',
            th: 'DNA Agent และ Insight Agent ช่วยถอดรหัสตัวตนศิลปินและองค์ประกอบการแสดง 15 มิติ แยกข้อเท็จจริงออกจากข้อเสนอแนะ AI อย่างชัดเจน',
            img: EDITORIAL_IMAGES.choreographerHands,
            cta: 'BUILD CREATIVE DNA',
            page: 'dna' as PageId,
            flip: true,
          },
          {
            num: '003',
            title: 'TRANSFORM.',
            subtitle: 'Transform existing references into original creative possibilities.',
            th: '6 ขั้นตอนของ TRANSFORM. (Decode → Extract → Connect → Reimagine → Transform → Develop) เพื่อสร้าง Big Idea 3 ทางเลือกโดยไม่ลอกงานต้นฉบับ',
            img: EDITORIAL_IMAGES.costumeSilhouette,
            cta: 'OPEN TRANSFORMATION LAB',
            page: 'explore' as PageId,
            flip: false,
          },
          {
            num: '004',
            title: 'CREATE.',
            subtitle: 'Develop original creative shows with 7 AI Agents & Human Gates.',
            th: 'เข้าสู่ AI Creative Studio แบบ 3 หน้าต่าง เพื่อออกแบบ Master Show Concept Book และ Master Production Book ที่มนุษย์เป็นผู้ตัดสินใจขั้นสุดท้าย',
            img: EDITORIAL_IMAGES.heroPerformer,
            cta: 'LAUNCH AI STUDIO',
            page: 'studio' as PageId,
            flip: true,
          },
        ].map((sec) => (
          <div
            key={sec.num}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch border-t border-[#101010] dark:border-neutral-800 pt-10"
          >
            <div
              className={`lg:col-span-6 flex flex-col justify-between space-y-6 ${
                sec.flip ? 'lg:order-2' : ''
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-baseline gap-4">
                  <span className="font-mono text-3xl sm:text-5xl font-bold text-[#FF4026] tabular-nums">
                    {sec.num}
                  </span>
                  <h2 className="font-display text-3xl sm:text-6xl font-bold tracking-tight text-[#101010] dark:text-white">
                    {sec.title}
                  </h2>
                </div>
                <p className="text-base sm:text-lg font-medium text-[#101010] dark:text-neutral-200">
                  {sec.subtitle}
                </p>
                <p className="text-sm sm:text-base text-[#333333] dark:text-neutral-400 leading-relaxed max-w-xl">
                  {sec.th}
                </p>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => onNavigate(sec.page)}
                  className="inline-flex items-center gap-2 px-5 py-3 text-xs font-bold tracking-wider bg-[#101010] text-white dark:bg-white dark:text-[#101010] hover:bg-[#FF4026] hover:text-white transition-colors whitespace-nowrap"
                >
                  <span>{sec.cta}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              className={`lg:col-span-6 relative min-h-[240px] sm:min-h-[280px] border border-[#101010] dark:border-neutral-800 overflow-hidden bg-[#F0F0F0] ${
                sec.flip ? 'lg:order-1' : ''
              }`}
            >
              <img
                src={sec.img}
                alt={sec.title}
                referrerPolicy="no-referrer"
                className="w-full h-full lg:max-h-[380px] object-cover grayscale contrast-125"
              />
              <div className="absolute top-0 left-0 w-16 h-4 bg-[#FF4026]" />
            </div>
          </div>
        ))}
      </section>

      {/* MEET YOUR 7 AI CREATIVE AGENTS */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-10 border-t border-[#101010] dark:border-neutral-800">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <p className="font-mono text-xs text-[#FF4026] mb-2">
              002 / AI AGENT ORCHESTRATION
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#101010] dark:text-white">
              MEET YOUR CREATIVE TEAM.
            </h2>
          </div>
          <p className="text-sm text-[#333333] dark:text-neutral-400 max-w-md">
            AI Agents ทั้ง 7 บทบาททำงานประสานกันภายใต้ Master Agent โดยทุกจุดสำคัญต้องผ่านการอนุมัติจากมนุษย์
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 border-t border-l border-[#D9D9D9] dark:border-neutral-800">
          {AI_AGENTS_CATALOG.map((agent, idx) => (
            <div
              key={agent.id}
              className={`p-6 border-r border-b border-[#D9D9D9] dark:border-neutral-800 flex flex-col justify-between space-y-5 ${
                idx === 0
                  ? 'lg:col-span-2 bg-[#101010] text-white'
                  : 'bg-white dark:bg-neutral-950 text-[#101010] dark:text-white'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-2xl font-bold text-[#FF4026] tabular-nums">
                    {agent.code}
                  </span>
                  <span className="font-mono text-[11px] opacity-70 text-right">
                    OUTPUT: {agent.output}
                  </span>
                </div>
                <div>
                  <h3 className="font-display text-xl font-bold tracking-tight">
                    {agent.name}
                  </h3>
                  <p className="text-xs opacity-75 mt-0.5">{agent.role}</p>
                </div>
                <p className="text-sm opacity-90 leading-relaxed">
                  {agent.description}
                </p>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onSelectAgentToChat(agent.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    idx === 0
                      ? 'bg-[#FF4026] text-white hover:bg-white hover:text-[#101010]'
                      : 'bg-[#101010] text-white dark:bg-white dark:text-[#101010] hover:bg-[#FF4026] hover:text-white'
                  }`}
                >
                  <Play className="w-3 h-3" />
                  <span>OPEN IN STUDIO</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
