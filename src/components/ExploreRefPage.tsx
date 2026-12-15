import React, { useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Check,
  ExternalLink,
  FolderPlus,
  Lightbulb,
  Link2,
  Loader2,
  Search,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { REFERENCE_CATEGORIES } from '../data/creakaSeed';
import type {
  BigIdeaProposal,
  CreativeDnaProfile,
  ReferenceItem,
  ShowProject,
  TransformationMapRow,
} from '../types/creaka';

export type UrlEngineAction = 'save-idea' | 'find-similar' | 'create-big-idea';

interface UrlIdeaSummaryView {
  title: string;
  creator: string;
  sourcePlatform: string;
  category: string;
  coreConcept: string;
  visualAndStageHighlights: string[];
  creativeKeywords: string[];
  creativePotential: string;
  suggestedSearchQuery: string;
  urlContextSummary: string;
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

interface ExploreRefPageProps {
  activeProject: ShowProject;
  activeDna: CreativeDnaProfile;
  savedReferences: ReferenceItem[];
  initialQuery?: string;
  initialMode?: 'FIND REF' | 'FIND & THINK' | 'AUTO CREATE';
  initialImportUrl?: string;
  initialUrlAction?: UrlEngineAction;
  onSaveReference: (ref: ReferenceItem) => void;
  onAddRefToProject: (ref: ReferenceItem) => void;
  onSaveTransformResults: (payload: {
    steps: Array<{ stepCode: string; stepTitle: string; summary: string }>;
    map: TransformationMapRow[];
    proposals: BigIdeaProposal[];
  }) => void;
  onLogSearch: (query: string, platforms: string[], count: number, status: string) => void;
  onGoToStudio: () => void;
}

const PROGRESS_STEPS = [
  'Understanding Your Brief',
  'Searching Available Sources',
  'Matching References',
  'Analyzing Content',
  'Transforming Creative Elements',
  'Generating Big Ideas',
];

export const ExploreRefPage: React.FC<ExploreRefPageProps> = ({
  activeProject,
  activeDna,
  savedReferences,
  initialQuery,
  initialMode,
  initialImportUrl,
  initialUrlAction,
  onSaveReference,
  onAddRefToProject,
  onSaveTransformResults,
  onLogSearch,
  onGoToStudio,
}) => {
  const [searchQuery, setSearchQuery] = useState(
    initialQuery ||
      'อยากสร้างโชว์เปิดตัวศิลปินชายแนวลูกทุ่งหมอลำผสม K-Pop ความยาว 5 นาที โดยมีความเป็นไทยร่วมสมัยและใช้เทคโนโลยี Visual บนเวที'
  );
  const [mode, setMode] = useState<'FIND REF' | 'FIND & THINK' | 'AUTO CREATE'>(
    initialMode || 'FIND & THINK'
  );
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [platformFilter, setPlatformFilter] = useState<string>('ALL');

  const [isSearching, setIsSearching] = useState(false);
  const [activeProgressStep, setActiveProgressStep] = useState<number>(-1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [discoveredRefs, setDiscoveredRefs] = useState<ReferenceItem[]>([]);
  const [searchQueries, setSearchQueries] = useState<
    Array<{ level: string; queryEn: string; queryTh: string; category: string; rationale: string }>
  >([]);
  const [connectorNotice, setConnectorNotice] = useState<{
    youtubeApiConfigured: boolean;
    googleSearchGroundingUsed: boolean;
    groundingError: string | null;
  } | null>(null);

  const [selectedRefIds, setSelectedRefIds] = useState<string[]>([]);
  const [analyzingRefId, setAnalyzingRefId] = useState<string | null>(null);
  const [transformingRefId, setTransformingRefId] = useState<string | null>(null);
  const [activeInsightRef, setActiveInsightRef] = useState<ReferenceItem | null>(null);

  // URL-to-Idea / Find / Big Idea Engine
  const [importUrl, setImportUrl] = useState(initialImportUrl || '');
  const [importTitle, setImportTitle] = useState('');
  const [importNotes, setImportNotes] = useState(initialImportUrl && initialQuery ? initialQuery : '');
  const [urlBusyAction, setUrlBusyAction] = useState<UrlEngineAction | null>(null);
  const [extractedUrlIdea, setExtractedUrlIdea] = useState<{
    ideaRef: ReferenceItem;
    ideaSummary: UrlIdeaSummaryView;
  } | null>(null);

  // Transformation output
  const [transformResult, setTransformResult] = useState<{
    transformationSteps: Array<{ stepCode: string; stepTitle: string; summary: string }>;
    transformationMap: TransformationMapRow[];
    bigIdeaProposals: BigIdeaProposal[];
  } | null>(null);

  const savedIds = new Set(savedReferences.map((r) => r.id));
  const autoTriggeredUrlRef = React.useRef(false);

  const handleRunSearch = async () => {
    if (!searchQuery.trim()) {
      setErrorMsg('กรุณาระบุโจทย์หรือสิ่งที่ต้องการค้นหา');
      return;
    }
    setIsSearching(true);
    setErrorMsg(null);
    setTransformResult(null);
    setActiveProgressStep(0);

    try {
      const platforms = platformFilter === 'ALL' ? ['YouTube', 'Google Search'] : [platformFilter];

      if (mode === 'AUTO CREATE') {
        setActiveProgressStep(1);
        const resp = await fetch('/api/projects/auto-create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: searchQuery,
            brief: activeProject.brief,
            dna: activeDna.dnaReport || activeDna.whatYouLove,
            platforms,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Auto Create failed');

        setActiveProgressStep(5);
        const refs = (data.discovery?.references || []).map((r: ReferenceItem) => ({
          ...r,
          ownerId: activeProject.ownerId,
          projectId: activeProject.id,
          creativeNotes: r.creativePotential || '',
          collectionName: activeProject.brief.projectName,
          tags: r.creativeKeywords || [],
          savedDate: new Date().toISOString().slice(0, 10),
        }));
        setDiscoveredRefs(refs);
        setSearchQueries(data.discovery?.searchQueries || []);
        setConnectorNotice(data.discovery?.connectorStatus || null);
        onLogSearch(searchQuery, platforms, refs.length, 'AUTO_CREATE_COMPLETED');

        if (data.transformResult?.data) {
          setTransformResult(data.transformResult.data);
          onSaveTransformResults({
            steps: data.transformResult.data.transformationSteps,
            map: data.transformResult.data.transformationMap,
            proposals: data.transformResult.data.bigIdeaProposals,
          });
        }
      } else {
        setActiveProgressStep(1);
        const resp = await fetch('/api/references/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: searchQuery,
            brief: activeProject.brief,
            dna: activeDna.dnaReport || activeDna.whatYouLove,
            platforms,
            categoryFilter,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Reference search failed');

        setActiveProgressStep(2);
        const refs: ReferenceItem[] = (data.references || []).map((r: ReferenceItem) => ({
          ...r,
          ownerId: activeProject.ownerId,
          projectId: activeProject.id,
          creativeNotes: r.creativePotential || '',
          collectionName: activeProject.brief.projectName,
          tags: r.creativeKeywords || [],
          savedDate: new Date().toISOString().slice(0, 10),
        }));
        setDiscoveredRefs(refs);
        setSearchQueries(data.searchQueries || []);
        setConnectorNotice(data.connectorStatus || null);
        onLogSearch(searchQuery, platforms, refs.length, 'SEARCH_COMPLETED');

        if (mode === 'FIND & THINK') {
          setActiveProgressStep(4);
          const transResp = await fetch('/api/creative/transform', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              references: refs.length > 0 ? refs.slice(0, 3) : data.searchQueries.slice(0, 3),
              brief: { ...activeProject.brief, rawQuery: searchQuery },
              dna: activeDna.dnaReport || activeDna.whatYouLove,
            }),
          });
          const transData = await transResp.json();
          if (!transResp.ok) throw new Error(transData.error || 'Transformation failed');
          setActiveProgressStep(5);
          setTransformResult(transData.data);
          onSaveTransformResults({
            steps: transData.data.transformationSteps,
            map: transData.data.transformationMap,
            proposals: transData.data.bigIdeaProposals,
          });
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการค้นหา');
    } finally {
      setIsSearching(false);
    }
  };

  const runUrlEngine = React.useCallback(
    async (
      action: UrlEngineAction,
      overrideUrl?: string,
      overrideNotes?: string
    ) => {
      const targetUrl = (overrideUrl ?? importUrl).trim();
      const targetNotes = (overrideNotes ?? importNotes).trim();
      if (!targetUrl) {
        setErrorMsg('กรุณาวาง URL (YouTube / TikTok / Instagram / Pinterest / เว็บไซต์) ก่อนดำเนินการ');
        return;
      }

      setUrlBusyAction(action);
      setErrorMsg(null);
      setStatusNotice(null);
      if (action !== 'save-idea') {
        setActiveProgressStep(action === 'find-similar' ? 1 : 3);
      }

      try {
        const resp = await fetch('/api/ideas/from-url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: targetUrl,
            action,
            title: importTitle.trim(),
            notes: targetNotes,
            category: categoryFilter === 'ALL' ? undefined : categoryFilter,
            brief: activeProject.brief,
            dna: activeDna.dnaReport || activeDna.whatYouLove,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'ไม่สามารถประมวลผล URL ได้');

        const baseRef: ReferenceItem = {
          ...data.ideaRef,
          ownerId: activeProject.ownerId,
          projectId: activeProject.id,
          creativeNotes: targetNotes || data.ideaSummary?.coreConcept || data.ideaRef?.creativePotential || '',
          collectionName: activeProject.brief.projectName || 'URL IDEA ARCHIVE',
          tags: data.ideaSummary?.creativeKeywords || data.ideaRef?.creativeKeywords || [],
          insightReport: data.insightResult?.data || undefined,
          transformed: action === 'create-big-idea',
          savedDate: new Date().toISOString().slice(0, 10),
        };

        setExtractedUrlIdea({
          ideaRef: baseRef,
          ideaSummary: data.ideaSummary,
        });
        onSaveReference(baseRef);
        onAddRefToProject(baseRef);
        setSelectedRefIds((prev) => (prev.includes(baseRef.id) ? prev : [baseRef.id, ...prev]));

        if (action === 'save-idea') {
          setDiscoveredRefs((prev) => [baseRef, ...prev.filter((r) => r.id !== baseRef.id)]);
          setStatusNotice(`สกัดและเก็บไอเดีย "${baseRef.title}" ลงใน MY COLLECTION และโปรเจกต์แล้ว`);
        } else if (action === 'find-similar') {
          const similarRefs: ReferenceItem[] = (data.discovery?.references || []).map((r: ReferenceItem) => ({
            ...r,
            ownerId: activeProject.ownerId,
            projectId: activeProject.id,
            creativeNotes: r.creativePotential || '',
            collectionName: activeProject.brief.projectName,
            tags: r.creativeKeywords || [],
            savedDate: new Date().toISOString().slice(0, 10),
          }));
          setDiscoveredRefs([baseRef, ...similarRefs]);
          setSearchQueries(data.discovery?.searchQueries || []);
          setConnectorNotice(data.discovery?.connectorStatus || null);
          setActiveProgressStep(2);
          onLogSearch(targetUrl, ['URL Intelligence', 'Google Search'], similarRefs.length + 1, 'URL_FIND_SIMILAR');
          setStatusNotice(
            `สกัดไอเดียจาก URL และค้นพบไอเดียที่เกี่ยวข้องเพิ่มเติม ${similarRefs.length} รายการ (บันทึกต้นฉบับลงคลังแล้ว)`
          );
        } else if (action === 'create-big-idea') {
          setDiscoveredRefs((prev) => [baseRef, ...prev.filter((r) => r.id !== baseRef.id)]);
          if (data.insightResult?.data) {
            setActiveInsightRef(baseRef);
          }
          if (data.transformResult?.data) {
            setTransformResult(data.transformResult.data);
            onSaveTransformResults({
              steps: data.transformResult.data.transformationSteps,
              map: data.transformResult.data.transformationMap,
              proposals: data.transformResult.data.bigIdeaProposals,
            });
          }
          setActiveProgressStep(5);
          setStatusNotice(
            `สร้าง 3 Big Ideas จริงจาก "${baseRef.title}" สำเร็จ และบันทึกเข้าโปรเจกต์ "${activeProject.brief.projectName}" แล้ว`
          );
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถดึงไอเดียจาก URL ได้');
      } finally {
        setUrlBusyAction(null);
      }
    },
    [
      importUrl,
      importNotes,
      importTitle,
      categoryFilter,
      activeProject,
      activeDna,
      onSaveReference,
      onAddRefToProject,
      onLogSearch,
      onSaveTransformResults,
    ]
  );

  React.useEffect(() => {
    if (initialImportUrl && initialUrlAction && !autoTriggeredUrlRef.current) {
      autoTriggeredUrlRef.current = true;
      void runUrlEngine(initialUrlAction, initialImportUrl, initialQuery || '');
    }
  }, [initialImportUrl, initialUrlAction, initialQuery, runUrlEngine]);

  const handleImportManualUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    await runUrlEngine('save-idea');
  };

  const handleAnalyzeRef = async (ref: ReferenceItem) => {
    setAnalyzingRefId(ref.id);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/references/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: ref.title,
          sourcePlatform: ref.sourcePlatform,
          originalUrl: ref.originalUrl,
          creativeNotes: ref.creativeNotes || ref.creativePotential,
          evidenceAvailable: ref.evidenceAvailable,
          brief: activeProject.brief,
        }),
      });
      const result = await resp.json();
      if (!resp.ok) throw new Error(result.error || 'Analysis failed');

      const updated: ReferenceItem = {
        ...ref,
        insightReport: result.data,
      };
      setDiscoveredRefs((prev) => prev.map((r) => (r.id === ref.id ? updated : r)));
      onSaveReference(updated);
      setActiveInsightRef(updated);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถวิเคราะห์ Reference ได้');
    } finally {
      setAnalyzingRefId(null);
    }
  };

  const handleTransformSelected = async () => {
    const selected = discoveredRefs.filter((r) => selectedRefIds.includes(r.id));
    if (selected.length === 0) {
      setErrorMsg('กรุณาเลือก Reference อย่างน้อย 1 รายการก่อนกด TRANSFORM.');
      return;
    }
    setIsSearching(true);
    setActiveProgressStep(4);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/creative/transform', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          references: selected,
          brief: { ...activeProject.brief, rawQuery: searchQuery },
          dna: activeDna.dnaReport || activeDna.whatYouLove,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Transform failed');
      setActiveProgressStep(5);
      setTransformResult(data.data);
      onSaveTransformResults({
        steps: data.data.transformationSteps,
        map: data.data.transformationMap,
        proposals: data.data.bigIdeaProposals,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Transform failed');
    } finally {
      setIsSearching(false);
    }
  };

  const handleCreateBigIdeaFromSingleRef = async (ref: ReferenceItem) => {
    setTransformingRefId(ref.id);
    setErrorMsg(null);
    setStatusNotice(null);
    setActiveProgressStep(4);
    try {
      const resp = await fetch('/api/creative/transform', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          references: [ref],
          brief: { ...activeProject.brief, rawQuery: searchQuery },
          dna: activeDna.dnaReport || activeDna.whatYouLove,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'ไม่สามารถสร้าง Big Idea ได้');
      setActiveProgressStep(5);
      setTransformResult(data.data);
      onSaveTransformResults({
        steps: data.data.transformationSteps,
        map: data.data.transformationMap,
        proposals: data.data.bigIdeaProposals,
      });
      onSaveReference({ ...ref, transformed: true });
      setStatusNotice(`สร้าง 3 Big Ideas จาก "${ref.title}" สำเร็จ — เลื่อนลงเพื่อดูหรือเปิดใน AI STUDIO`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'สร้าง Big Idea ไม่สำเร็จ');
    } finally {
      setTransformingRefId(null);
    }
  };

  const toggleSelectRef = (id: string) => {
    setSelectedRefIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const levels: Array<{ key: 'DIRECT' | 'CROSS' | 'TRANSFORMATION'; label: string }> = [
    { key: 'DIRECT', label: 'LEVEL 01 — DIRECT REFERENCES (ตรงโจทย์)' },
    { key: 'CROSS', label: 'LEVEL 02 — CROSS REFERENCES (ข้ามศาสตร์)' },
    { key: 'TRANSFORMATION', label: 'LEVEL 03 — TRANSFORMATION REFERENCES (ต่อยอดแปลงร่าง)' },
  ];

  const displayedRefs =
    discoveredRefs.length > 0
      ? discoveredRefs.filter(
          (r) =>
            (categoryFilter === 'ALL' || r.category.toLowerCase().includes(categoryFilter.toLowerCase())) &&
            (platformFilter === 'ALL' || r.sourcePlatform === platformFilter)
        )
      : savedReferences.filter(
          (r) =>
            (categoryFilter === 'ALL' || r.category.toLowerCase().includes(categoryFilter.toLowerCase())) &&
            (platformFilter === 'ALL' || r.sourcePlatform === platformFilter)
        );

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-10 py-10 space-y-10">
      {/* Header */}
      <div className="border-b border-[#101010] dark:border-neutral-800 pb-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="font-mono text-xs text-[#FF4026]">EXPLORE. / SOCIAL MEDIA CREATIVE INTELLIGENCE</p>
          <p className="font-mono text-xs text-[#808080]">
            ACTIVE PROJECT: {activeProject.brief.projectName}
          </p>
        </div>
        <h1 className="font-display text-4xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-[#101010] dark:text-white leading-none">
          THE WORLD IS YOUR REFERENCE<span className="text-[#FF4026]">.</span>
        </h1>
        <p className="text-base text-[#333333] dark:text-neutral-300">
          ทุกสิ่งที่คุณเห็น สามารถกลายเป็นความคิดสร้างสรรค์ใหม่ได้ — ค้นหา Reference จริงจาก YouTube / Google Search Grounding หรือวาง URL เพื่อถอดรหัส 15 มิติ
        </p>
      </div>

      {/* Oversized Search Box & Working Modes */}
      <div className="border border-[#101010] dark:border-neutral-700 p-6 space-y-5 bg-white dark:bg-neutral-950">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5 bg-[#F0F0F0] dark:bg-neutral-900 p-1">
            {(['FIND REF', 'FIND & THINK', 'AUTO CREATE'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`px-4 py-2 text-xs font-mono font-semibold transition-colors whitespace-nowrap ${
                  mode === m
                    ? 'bg-[#101010] text-white dark:bg-white dark:text-[#101010]'
                    : 'text-[#333333] dark:text-neutral-300 hover:text-[#101010]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <span className="text-xs text-[#808080]">
            {mode === 'FIND REF' && 'ค้นหา Reference 3 ระดับโดยยังไม่สร้างไอเดีย'}
            {mode === 'FIND & THINK' && 'ค้นหา Reference + วิเคราะห์ + สังเคราะห์ 3 Big Ideas'}
            {mode === 'AUTO CREATE' && 'Master Agent ประสานงานอัตโนมัติจนถึง Human Gate 01'}
          </span>
        </div>

        <div className="flex flex-col md:flex-row gap-3">
          <div className="flex-1 flex items-center gap-3 border border-[#101010] dark:border-neutral-700 px-4 py-3">
            <Search className="w-5 h-5 text-[#808080] shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="วันนี้อยากสร้างโชว์แบบไหน?"
              className="w-full text-base bg-transparent text-[#101010] dark:text-white focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleRunSearch}
            disabled={isSearching}
            className="px-7 py-3.5 text-xs font-mono font-bold tracking-wider bg-[#FF4026] text-white hover:bg-[#101010] disabled:opacity-60 transition-colors whitespace-nowrap inline-flex items-center justify-center gap-2"
          >
            {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            <span>{mode}</span>
          </button>
        </div>

        {/* Category & Platform Filters */}
        <div className="space-y-3 pt-2 border-t border-[#F0F0F0] dark:border-neutral-800">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] text-[#808080] mr-2">PLATFORMS:</span>
            {['ALL', 'YouTube', 'Google Search', 'TikTok', 'Instagram', 'Pinterest', 'Vimeo'].map((plat) => (
              <button
                key={plat}
                type="button"
                onClick={() => setPlatformFilter(plat)}
                className={`px-2.5 py-1 text-xs font-mono border transition-colors whitespace-nowrap ${
                  platformFilter === plat
                    ? 'bg-[#101010] text-white border-[#101010] dark:bg-white dark:text-[#101010]'
                    : 'border-[#D9D9D9] dark:border-neutral-700 text-[#333333] dark:text-neutral-300'
                }`}
              >
                {plat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <span className="font-mono text-[11px] text-[#808080] shrink-0 mr-1">CATEGORIES:</span>
            {REFERENCE_CATEGORIES.slice(0, 12).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1 text-xs border transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === cat
                    ? 'border-[#FF4026] text-[#FF4026] font-semibold'
                    : 'border-[#D9D9D9] dark:border-neutral-700 text-[#333333] dark:text-neutral-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Execution Progress (Real backend stage tracking) */}
      {(isSearching || activeProgressStep >= 0) && (
        <div className="border border-[#D9D9D9] dark:border-neutral-800 bg-[#F0F0F0]/70 dark:bg-neutral-900 p-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {PROGRESS_STEPS.map((label, idx) => {
              const isCurrent = isSearching && activeProgressStep === idx;
              const isDone = activeProgressStep > idx || (!isSearching && activeProgressStep >= idx);
              return (
                <div
                  key={label}
                  className={`p-2.5 border text-xs ${
                    isCurrent
                      ? 'border-[#FF4026] bg-white dark:bg-neutral-950 font-semibold'
                      : isDone
                        ? 'border-[#101010] dark:border-neutral-700 bg-white dark:bg-neutral-950'
                        : 'border-[#D9D9D9] dark:border-neutral-800 opacity-50'
                  }`}
                >
                  <span className="font-mono text-[10px] text-[#FF4026] block">
                    0{idx + 1}
                  </span>
                  <span className="block truncate mt-0.5">{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Honest Connector Notice */}
      {connectorNotice && (
        <div className="border border-[#101010] dark:border-neutral-700 bg-[#F0F0F0] dark:bg-neutral-900 p-4 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="font-semibold">
              สถานะการเชื่อมต่อแหล่งค้นหาจริง (Source Verification)
            </p>
            <p className="text-[#333333] dark:text-neutral-300">
              Google Search Grounding: {connectorNotice.googleSearchGroundingUsed ? 'เชื่อมต่อและดึงแหล่งที่มาจริงแล้ว' : connectorNotice.groundingError || 'ไม่พร้อมใช้งาน'} ·
              YouTube Data API v3: {connectorNotice.youtubeApiConfigured ? 'เชื่อมต่อแล้ว' : 'ยังไม่ได้ตั้งค่า YOUTUBE_API_KEY (ใช้ Google Search Grounding และ Manual Import แทน)'}
            </p>
          </div>
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="border border-[#FF4026] bg-red-50 dark:bg-red-950/30 p-4 text-sm text-[#101010] dark:text-red-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-[#FF4026] shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Generated Multi-Language Search Queries */}
      {searchQueries.length > 0 && (
        <div className="border border-[#D9D9D9] dark:border-neutral-800 p-5 space-y-3">
          <p className="font-mono text-xs font-bold">
            SMART SEARCH QUERIES (3-LEVEL DISCOVERY BLUEPRINT)
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {searchQueries.map((sq, i) => (
              <div key={i} className="border border-[#D9D9D9] dark:border-neutral-800 p-3 text-xs space-y-1">
                <p className="font-mono text-[10px] text-[#FF4026]">
                  {sq.level} · {sq.category}
                </p>
                <p className="font-semibold text-[#101010] dark:text-white">{sq.queryEn}</p>
                <p className="text-[#333333] dark:text-neutral-300">{sq.queryTh}</p>
                <a
                  href={`https://www.youtube.com/results?search_query=${encodeURIComponent(sq.queryEn)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-mono text-[#101010] dark:text-white underline pt-1"
                >
                  <span>Search YouTube</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {statusNotice && (
        <div className="border border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{statusNotice}</span>
          </div>
          {transformResult && (
            <button
              type="button"
              onClick={onGoToStudio}
              className="px-3 py-1.5 font-mono font-bold bg-[#101010] text-white hover:bg-[#FF4026] shrink-0"
            >
              OPEN IN AI STUDIO →
            </button>
          )}
        </div>
      )}

      {/* URL-TO-IDEA & BIG IDEA ENGINE */}
      <form
        onSubmit={handleImportManualUrl}
        className="border-2 border-[#101010] dark:border-neutral-700 bg-[#F0F0F0]/50 dark:bg-neutral-900 p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D9D9D9] dark:border-neutral-800 pb-3">
          <div>
            <p className="font-mono text-xs font-bold text-[#FF4026] flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5" />
              <span>URL → IDEA &amp; BIG IDEA ENGINE</span>
            </p>
            <p className="text-xs text-[#333333] dark:text-neutral-300 mt-0.5">
              วางลิงก์ (YouTube / TikTok / Instagram / Pinterest / เว็บไซต์) เพื่อเก็บเป็นไอเดีย, ค้นหาไอเดียคล้ายกัน หรือแปลงเป็น Big Idea 3 ทางเลือกได้จริง
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            type="url"
            value={importUrl}
            onChange={(e) => setImportUrl(e.target.value)}
            placeholder="วาง URL ที่นี่ เช่น https://www.youtube.com/watch?v=..."
            className="md:col-span-5 px-3 py-2.5 text-xs bg-white dark:bg-neutral-950 border border-[#101010] dark:border-neutral-700 focus:outline-none focus:border-[#FF4026]"
          />
          <input
            type="text"
            value={importTitle}
            onChange={(e) => setImportTitle(e.target.value)}
            placeholder="ตั้งชื่อไอเดีย (ปล่อยว่างให้ดึงจากลิงก์อัตโนมัติ)"
            className="md:col-span-3 px-3 py-2.5 text-xs bg-white dark:bg-neutral-950 border border-[#D9D9D9] dark:border-neutral-700 focus:outline-none"
          />
          <input
            type="text"
            value={importNotes}
            onChange={(e) => setImportNotes(e.target.value)}
            placeholder="โน้ตสิ่งที่ชอบ / โจทย์ที่อยากนำไปทำ Big Idea"
            className="md:col-span-4 px-3 py-2.5 text-xs bg-white dark:bg-neutral-950 border border-[#D9D9D9] dark:border-neutral-700 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="submit"
            disabled={urlBusyAction !== null}
            className="px-4 py-2.5 text-xs font-mono font-bold border border-[#101010] dark:border-neutral-600 bg-white dark:bg-neutral-950 hover:bg-[#101010] hover:text-white transition-colors inline-flex items-center gap-1.5"
          >
            {urlBusyAction === 'save-idea' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FF4026]" />
            ) : (
              <Bookmark className="w-3.5 h-3.5 text-[#FF4026]" />
            )}
            <span>เก็บ URL เป็นไอเดีย (SAVE IDEA)</span>
          </button>

          <button
            type="button"
            disabled={urlBusyAction !== null}
            onClick={() => runUrlEngine('find-similar')}
            className="px-4 py-2.5 text-xs font-mono font-bold bg-[#101010] text-white hover:bg-[#FF4026] transition-colors inline-flex items-center gap-1.5"
          >
            {urlBusyAction === 'find-similar' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            <span>หาไอเดียคล้ายกันจาก URL (FIND SIMILAR)</span>
          </button>

          <button
            type="button"
            disabled={urlBusyAction !== null}
            onClick={() => runUrlEngine('create-big-idea')}
            className="px-5 py-2.5 text-xs font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010] transition-colors inline-flex items-center gap-1.5"
          >
            {urlBusyAction === 'create-big-idea' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Wand2 className="w-3.5 h-3.5" />
            )}
            <span>สร้าง BIG IDEA จาก URL นี้เลย</span>
          </button>
        </div>

        {extractedUrlIdea && (
          <div className="border border-[#101010] dark:border-neutral-700 bg-white dark:bg-neutral-950 p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold text-[#FF4026]">
                EXTRACTED URL IDEA · {extractedUrlIdea.ideaSummary.sourcePlatform} ·{' '}
                {extractedUrlIdea.ideaSummary.category}
              </span>
              <span className="font-mono text-[10px] text-[#808080]">
                {extractedUrlIdea.ideaRef.evidenceAvailable}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row gap-4">
              {extractedUrlIdea.ideaRef.thumbnailUrl &&
                isSafeHttpUrl(extractedUrlIdea.ideaRef.thumbnailUrl) && (
                  <img
                    src={extractedUrlIdea.ideaRef.thumbnailUrl}
                    alt={extractedUrlIdea.ideaSummary.title}
                    referrerPolicy="no-referrer"
                    className="w-full sm:w-44 h-28 object-cover border border-[#D9D9D9] dark:border-neutral-800 shrink-0"
                  />
                )}
              <div className="space-y-2 flex-1">
                <h3 className="font-display text-base font-bold">
                  {extractedUrlIdea.ideaSummary.title}
                </h3>
                <p className="text-[#333333] dark:text-neutral-300 leading-relaxed">
                  <strong>Core Concept:</strong> {extractedUrlIdea.ideaSummary.coreConcept}
                </p>
                {extractedUrlIdea.ideaSummary.visualAndStageHighlights.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {extractedUrlIdea.ideaSummary.visualAndStageHighlights.map((hl, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 border border-[#D9D9D9] dark:border-neutral-700 bg-[#F0F0F0]/60 dark:bg-neutral-900 text-[11px]"
                      >
                        ■ {hl}
                      </span>
                    ))}
                  </div>
                )}
                <p className="text-[#FF4026] font-medium">
                  <strong>Big Idea Potential:</strong> {extractedUrlIdea.ideaSummary.creativePotential}
                </p>
              </div>
            </div>
          </div>
        )}
      </form>

      {/* Transform Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[#101010] dark:border-neutral-700 p-4 bg-[#101010] text-white">
        <div className="text-xs sm:text-sm">
          <span className="font-mono text-[#FF4026] font-bold">
            SELECTED: {selectedRefIds.length} REFERENCES
          </span>
          <span className="ml-3 opacity-80">
            เลือก Reference เพื่อส่งเข้าเครื่องยนต์แปลงร่างทางความคิด (6-Step Transformation)
          </span>
        </div>
        <button
          type="button"
          onClick={handleTransformSelected}
          disabled={isSearching || selectedRefIds.length === 0}
          className="px-6 py-2.5 text-xs font-mono font-bold tracking-wider bg-[#FF4026] text-white hover:bg-white hover:text-[#101010] disabled:opacity-40 transition-colors whitespace-nowrap"
        >
          TRANSFORM.
        </button>
      </div>

      {/* Grouped Reference Cards */}
      <div className="space-y-10">
        {levels.map((lvl) => {
          const items = displayedRefs.filter((r) => r.discoveryLevel === lvl.key);
          if (items.length === 0) return null;
          return (
            <div key={lvl.key} className="space-y-4">
              <h2 className="font-mono text-xs font-bold tracking-wider text-[#101010] dark:text-white border-b border-[#D9D9D9] dark:border-neutral-800 pb-2">
                {lvl.label} ({items.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {items.map((ref) => {
                  const isSelected = selectedRefIds.includes(ref.id);
                  const isSaved = savedIds.has(ref.id);
                  return (
                    <article
                      key={ref.id}
                      className={`border bg-white dark:bg-neutral-950 flex flex-col justify-between transition-colors ${
                        isSelected
                          ? 'border-2 border-[#FF4026]'
                          : 'border-[#101010] dark:border-neutral-800'
                      }`}
                    >
                      <div>
                        {/* Thumbnail */}
                        {ref.thumbnailUrl ? (
                          <div className="h-44 bg-[#F0F0F0] overflow-hidden border-b border-[#D9D9D9] dark:border-neutral-800">
                            <img
                              src={ref.thumbnailUrl}
                              alt={ref.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ) : (
                          <div className="h-24 bg-[#F0F0F0] dark:bg-neutral-900 border-b border-[#D9D9D9] dark:border-neutral-800 p-4 flex items-end justify-between">
                            <span className="font-mono text-xs font-bold text-[#101010] dark:text-white">
                              {ref.sourcePlatform}
                            </span>
                            <span className="font-mono text-[10px] text-[#808080]">
                              NO THUMBNAIL PROVIDED
                            </span>
                          </div>
                        )}

                        <div className="p-5 space-y-3">
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#808080]">
                            <span>{ref.sourcePlatform} · {ref.category}</span>
                            <span className="text-[#FF4026] font-semibold tabular-nums">
                              AI MATCH {ref.matchScore}%
                            </span>
                          </div>

                          <h3 className="text-base font-bold text-[#101010] dark:text-white leading-snug">
                            {ref.title}
                          </h3>

                          <p className="text-xs text-[#808080]">
                            Creator: {ref.creator} · Status: {ref.verificationStatus} · Analysis: {ref.analysisStatus}
                          </p>

                          <p className="text-xs text-[#333333] dark:text-neutral-300 leading-relaxed">
                            {ref.matchingRationale}
                          </p>
                          <p className="text-xs text-[#333333] dark:text-neutral-400">
                            <strong className="text-[#101010] dark:text-white">Creative Potential: </strong>
                            {ref.creativePotential}
                          </p>
                        </div>
                      </div>

                      <div className="p-4 border-t border-[#F0F0F0] dark:border-neutral-800 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCreateBigIdeaFromSingleRef(ref)}
                          disabled={transformingRefId === ref.id || isSearching}
                          className="px-2.5 py-1.5 text-[11px] font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010] transition-colors inline-flex items-center gap-1"
                        >
                          {transformingRefId === ref.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Wand2 className="w-3 h-3" />
                          )}
                          <span>CREATE BIG IDEA</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleSelectRef(ref.id)}
                          className={`px-2.5 py-1.5 text-[11px] font-mono font-semibold border transition-colors ${
                            isSelected
                              ? 'bg-[#101010] text-white border-[#101010]'
                              : 'border-[#101010] dark:border-neutral-700 hover:bg-[#101010] hover:text-white'
                          }`}
                        >
                          {isSelected ? 'SELECTED' : 'SELECT'}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleAnalyzeRef(ref)}
                          disabled={analyzingRefId === ref.id}
                          className="px-2.5 py-1.5 text-[11px] font-mono border border-[#D9D9D9] dark:border-neutral-700 hover:border-[#101010] inline-flex items-center gap-1"
                        >
                          {analyzingRefId === ref.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Sparkles className="w-3 h-3" />
                          )}
                          <span>ANALYZE REF</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onSaveReference(ref)}
                          className="px-2.5 py-1.5 text-[11px] font-mono border border-[#D9D9D9] dark:border-neutral-700 hover:border-[#101010] inline-flex items-center gap-1"
                        >
                          {isSaved ? <Check className="w-3 h-3 text-[#FF4026]" /> : <Bookmark className="w-3 h-3" />}
                          <span>{isSaved ? 'SAVED' : 'SAVE REF'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onAddRefToProject(ref)}
                          className="px-2.5 py-1.5 text-[11px] font-mono border border-[#D9D9D9] dark:border-neutral-700 hover:border-[#101010] inline-flex items-center gap-1"
                        >
                          <FolderPlus className="w-3 h-3" />
                          <span>ADD TO PROJECT</span>
                        </button>

                        {ref.originalUrl && isSafeHttpUrl(ref.originalUrl) && (
                          <a
                            href={ref.originalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 text-[11px] font-mono border border-[#D9D9D9] dark:border-neutral-700 hover:border-[#FF4026] inline-flex items-center gap-1"
                          >
                            <span>WATCH ORIGINAL</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* 15-Dimension Insight Breakdown Viewer */}
      {activeInsightRef?.insightReport && (
        <div className="border-2 border-[#101010] dark:border-neutral-700 bg-white dark:bg-neutral-950 p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#D9D9D9] dark:border-neutral-800">
            <div>
              <p className="font-mono text-xs text-[#FF4026]">
                INSIGHT AGENT · 15-DIMENSION BREAKDOWN ({activeInsightRef.insightReport.analysisStatus})
              </p>
              <h3 className="text-xl font-bold mt-1">{activeInsightRef.title}</h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveInsightRef(null)}
              className="px-3 py-1.5 text-xs font-mono border border-[#101010] dark:border-neutral-700"
            >
              CLOSE
            </button>
          </div>

          <p className="text-xs bg-[#F0F0F0] dark:bg-neutral-900 p-3 text-[#333333] dark:text-neutral-300">
            {activeInsightRef.insightReport.observedVsInterpretedNotice}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            {Object.entries(activeInsightRef.insightReport.dimensions).map(([key, val]) => (
              <div key={key} className="border border-[#D9D9D9] dark:border-neutral-800 p-3 space-y-1">
                <p className="font-mono font-bold text-[#FF4026] uppercase">{key}</p>
                <p className="text-[#333333] dark:text-neutral-300 leading-relaxed">{val}</p>
              </div>
            ))}
          </div>

          <div className="pt-2 space-y-2 text-xs">
            <p className="font-bold">หลักการสร้างสรรค์ที่สกัดได้ (Transferable Principles):</p>
            <ul className="list-disc pl-5 space-y-1">
              {activeInsightRef.insightReport.extractedCreativePrinciples.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
            <p className="text-[#FF4026] pt-1">
              {activeInsightRef.insightReport.adaptationBoundaryWarning}
            </p>
          </div>
        </div>
      )}

      {/* 6-Step Transformation Map & 3 Big Ideas */}
      {transformResult && (
        <div className="border-2 border-[#FF4026] bg-white dark:bg-neutral-950 p-6 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#D9D9D9] dark:border-neutral-800 pb-4">
            <div>
              <p className="font-mono text-xs text-[#FF4026] font-bold">
                TRANSFORM. LABORATORY
              </p>
              <h3 className="font-display text-2xl sm:text-3xl font-bold mt-1">
                FIND → DECODE → EXTRACT → CONNECT → TRANSFORM → CREATE
              </h3>
            </div>
            <button
              type="button"
              onClick={onGoToStudio}
              className="px-5 py-2.5 text-xs font-mono font-bold bg-[#101010] text-white hover:bg-[#FF4026] transition-colors whitespace-nowrap"
            >
              APPROVE IN AI STUDIO →
            </button>
          </div>

          {/* 6 Steps */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            {transformResult.transformationSteps.map((st, idx) => (
              <div
                key={idx}
                className={`border p-3 text-xs space-y-1 ${
                  idx === 4 ? 'border-[#FF4026] bg-red-50/40 dark:bg-red-950/20' : 'border-[#D9D9D9] dark:border-neutral-800'
                }`}
              >
                <p className="font-mono font-bold text-[#FF4026]">{st.stepCode}</p>
                <p className="font-bold">{st.stepTitle}</p>
                <p className="text-[#333333] dark:text-neutral-300 leading-relaxed">{st.summary}</p>
              </div>
            ))}
          </div>

          {/* Transformation Map Table */}
          <div className="overflow-x-auto border border-[#D9D9D9] dark:border-neutral-800">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#101010] text-white">
                  <th className="p-3 font-mono">Original Reference</th>
                  <th className="p-3 font-mono">Extracted Element</th>
                  <th className="p-3 font-mono">Creative Principle</th>
                  <th className="p-3 font-mono">Transformation Method</th>
                  <th className="p-3 font-mono">New Creative Application</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9D9D9] dark:divide-neutral-800">
                {transformResult.transformationMap.map((row, i) => (
                  <tr key={i} className="align-top">
                    <td className="p-3 font-semibold">{row.originalReference}</td>
                    <td className="p-3">{row.extractedElement}</td>
                    <td className="p-3">{row.creativePrinciple}</td>
                    <td className="p-3 text-[#FF4026] font-medium">{row.transformationMethod}</td>
                    <td className="p-3">{row.newCreativeApplication}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 3 Big Idea Alternatives */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {transformResult.bigIdeaProposals.map((idea, i) => (
              <div key={i} className="border border-[#101010] dark:border-neutral-700 p-5 space-y-2.5">
                <p className="font-mono text-xs font-bold text-[#FF4026]">{idea.optionLabel}</p>
                <h4 className="font-display text-lg font-bold">{idea.showTitle}</h4>
                <p className="text-xs font-semibold text-[#101010] dark:text-white">{idea.bigIdea}</p>
                <p className="text-xs text-[#333333] dark:text-neutral-300 leading-relaxed">
                  {idea.creativeConcept}
                </p>
                <p className="text-[11px] text-[#808080]">
                  Signature Moment: {idea.signatureMoment}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
