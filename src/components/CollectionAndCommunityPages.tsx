import React, { useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  FolderPlus,
  Heart,
  Loader2,
  MessageSquare,
  Plus,
  Trash2,
  Wand2,
} from 'lucide-react';
import { REFERENCE_CATEGORIES } from '../data/creakaSeed';
import type { CommunityPost, ReferenceItem, ShowProject } from '../types/creaka';

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

interface MyCollectionPageProps {
  references: ReferenceItem[];
  projects: ShowProject[];
  onSaveReference: (ref: ReferenceItem) => void;
  onDeleteReference: (id: string) => void;
  onAddRefToProject: (ref: ReferenceItem, projectId: string) => void;
  onCreateBigIdeaFromRef?: (ref: ReferenceItem) => void;
}

export const MyCollectionPage: React.FC<MyCollectionPageProps> = ({
  references,
  projects,
  onSaveReference,
  onDeleteReference,
  onAddRefToProject,
  onCreateBigIdeaFromRef,
}) => {
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newCollection, setNewCollection] = useState('GENERAL MOODBOARD');
  const [newCategory, setNewCategory] = useState('Stage');
  const [newNotes, setNewNotes] = useState('');
  const [targetProjectId, setTargetProjectId] = useState(projects[0]?.id || '');
  const [isExtractingUrl, setIsExtractingUrl] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);

  const filtered = references.filter(
    (r) => selectedCategory === 'ALL' || r.category === selectedCategory
  );

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setUrlError(null);
    const trimmedUrl = newUrl.trim();
    const trimmedTitle = newTitle.trim();
    if (!trimmedTitle && !trimmedUrl) {
      setUrlError('กรุณาระบุชื่อไอเดีย หรือวาง URL เพื่อสกัดไอเดียอัตโนมัติ');
      return;
    }

    if (trimmedUrl) {
      setIsExtractingUrl(true);
      try {
        const resp = await fetch('/api/ideas/from-url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: trimmedUrl,
            action: 'save-idea',
            title: trimmedTitle || undefined,
            notes: newNotes.trim() || undefined,
            category: newCategory,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'ไม่สามารถดึงไอเดียจาก URL ได้');
        onSaveReference({
          ...data.ideaRef,
          ownerId: projects[0]?.ownerId || 'demo-user',
          projectId: targetProjectId,
          creativeNotes: newNotes.trim() || data.ideaSummary?.coreConcept || '',
          collectionName: newCollection.trim() || 'GENERAL MOODBOARD',
          tags: data.ideaSummary?.creativeKeywords || [newCategory],
          savedDate: new Date().toISOString().slice(0, 10),
        });
        setNewTitle('');
        setNewUrl('');
        setNewNotes('');
      } catch (err) {
        setUrlError(err instanceof Error ? err.message : 'ไม่สามารถดึงข้อมูลจาก URL ได้');
      } finally {
        setIsExtractingUrl(false);
      }
      return;
    }

    onSaveReference({
      id: `col-${Date.now()}`,
      ownerId: projects[0]?.ownerId || 'demo-user',
      projectId: targetProjectId,
      title: trimmedTitle,
      creator: 'Personal Collection',
      sourcePlatform: 'Personal Note',
      originalUrl: '',
      thumbnailUrl: '',
      publishedDate: new Date().toISOString().slice(0, 10),
      category: newCategory,
      discoveryLevel: 'DIRECT',
      matchScore: 80,
      matchingRationale: 'บันทึกด้วยตนเองในคลัง Creative Accumulation',
      creativeKeywords: [newCategory, newCollection],
      creativePotential: newNotes.trim() || 'บันทึกเพื่อนำไปสังเคราะห์ในโปรเจกต์อนาคต',
      creativeNotes: newNotes.trim(),
      collectionName: newCollection.trim() || 'GENERAL MOODBOARD',
      tags: [newCategory],
      evidenceAvailable: 'Personal Note',
      analysisLimitations: 'ยังไม่ได้วิเคราะห์ด้วย Insight Agent',
      verificationStatus: 'USER_IMPORTED',
      analysisStatus: 'USER_DESCRIPTION',
      savedDate: new Date().toISOString().slice(0, 10),
    });
    setNewTitle('');
    setNewUrl('');
    setNewNotes('');
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 2 ? [prev[1], id] : [...prev, id]
    );
  };

  const comparedRefs = references.filter((r) => compareIds.includes(r.id));

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-10 py-10 space-y-10">
      <div className="border-b border-[#101010] dark:border-neutral-800 pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-[#FF4026]">MY COLLECTION / CREATIVE ACCUMULATION</p>
          <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight mt-1">
            REFERENCE ARCHIVE<span className="text-[#FF4026]">.</span>
          </h1>
          <p className="text-sm text-[#333333] dark:text-neutral-300 mt-2">
            คลังสะสม Reference ส่วนตัว จัดหมวดหมู่ ใส่ Creative Notes เปรียบเทียบ และส่งเข้าโปรเจกต์
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="font-mono text-[#808080]">ASSIGN TO PROJECT:</span>
          <select
            value={targetProjectId}
            onChange={(e) => setTargetProjectId(e.target.value)}
            className="px-3 py-2 border border-[#101010] dark:border-neutral-700 bg-white dark:bg-neutral-950"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.brief.projectName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Add Reference / URL Idea Form */}
      <form
        onSubmit={handleAddManual}
        className="border border-[#101010] dark:border-neutral-700 p-5 bg-[#F0F0F0]/50 dark:bg-neutral-900 space-y-3 text-xs"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="url"
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            placeholder="วาง URL เพื่อสกัดไอเดียอัตโนมัติ (ถ้ามี)"
            className="px-3 py-2 bg-white dark:bg-neutral-950 border border-[#D9D9D9] dark:border-neutral-700"
          />
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="ชื่อไอเดีย (ปล่อยว่างถ้าใส่ URL)"
            className="px-3 py-2 bg-white dark:bg-neutral-950 border border-[#D9D9D9] dark:border-neutral-700"
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            className="px-3 py-2 bg-white dark:bg-neutral-950 border border-[#D9D9D9] dark:border-neutral-700"
          >
            {REFERENCE_CATEGORIES.filter((c) => c !== 'ALL').map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newNotes}
            onChange={(e) => setNewNotes(e.target.value)}
            placeholder="โน้ตสิ่งที่ชอบ / เป้าหมาย Big Idea"
            className="px-3 py-2 bg-white dark:bg-neutral-950 border border-[#D9D9D9] dark:border-neutral-700"
          />
          <button
            type="submit"
            disabled={isExtractingUrl}
            className="px-4 py-2 font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010] transition-colors inline-flex items-center justify-center gap-1"
          >
            {isExtractingUrl ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            <span>{isExtractingUrl ? 'EXTRACTING URL...' : newUrl.trim() ? 'EXTRACT & SAVE URL' : 'ADD TO ARCHIVE'}</span>
          </button>
        </div>
        {urlError && (
          <p className="text-[#FF4026] flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>{urlError}</span>
          </p>
        )}
      </form>

      {/* Compare Bar */}
      {comparedRefs.length > 0 && (
        <div className="border-2 border-[#101010] dark:border-neutral-700 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <p className="font-mono text-xs font-bold text-[#FF4026]">
              REFERENCE COMPARISON ({comparedRefs.length}/2)
            </p>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs font-mono underline"
            >
              CLEAR COMPARE
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {comparedRefs.map((ref) => (
              <div key={ref.id} className="border border-[#D9D9D9] dark:border-neutral-800 p-4 space-y-1.5">
                <p className="font-bold text-sm">{ref.title}</p>
                <p className="font-mono text-[#808080]">
                  {ref.sourcePlatform} · {ref.category} · {ref.discoveryLevel}
                </p>
                <p>{ref.creativeNotes || ref.creativePotential}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Category Filter */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {REFERENCE_CATEGORIES.slice(0, 12).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 text-xs border whitespace-nowrap shrink-0 ${
              selectedCategory === cat
                ? 'bg-[#101010] text-white border-[#101010]'
                : 'border-[#D9D9D9] dark:border-neutral-700'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Editorial Masonry Layout */}
      <div className="columns-1 md:columns-2 lg:columns-3 gap-6 space-y-6">
        {filtered.map((ref) => (
          <article
            key={ref.id}
            className="break-inside-avoid border border-[#101010] dark:border-neutral-800 bg-white dark:bg-neutral-950 p-5 space-y-3"
          >
            {ref.thumbnailUrl && (
              <img
                src={ref.thumbnailUrl}
                alt={ref.title}
                referrerPolicy="no-referrer"
                className="w-full h-auto object-cover border border-[#D9D9D9] dark:border-neutral-800"
              />
            )}
            <div className="flex items-center justify-between text-[11px] font-mono text-[#808080]">
              <span>{ref.collectionName || 'ARCHIVE'}</span>
              <span>{ref.category}</span>
            </div>
            <h3 className="text-base font-bold">{ref.title}</h3>
            <p className="text-xs text-[#333333] dark:text-neutral-300 leading-relaxed">
              {ref.creativeNotes || ref.creativePotential}
            </p>
            <div className="pt-2 border-t border-[#F0F0F0] dark:border-neutral-800 flex flex-wrap items-center gap-2 text-[11px] font-mono">
              {onCreateBigIdeaFromRef && (
                <button
                  type="button"
                  onClick={() => onCreateBigIdeaFromRef(ref)}
                  className="px-2.5 py-1 bg-[#FF4026] text-white font-bold hover:bg-[#101010] transition-colors inline-flex items-center gap-1"
                >
                  <Wand2 className="w-3 h-3" />
                  <span>สร้าง BIG IDEA</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => toggleCompare(ref.id)}
                className={`px-2 py-1 border ${
                  compareIds.includes(ref.id)
                    ? 'border-[#FF4026] text-[#FF4026] font-bold'
                    : 'border-[#D9D9D9] dark:border-neutral-700'
                }`}
              >
                COMPARE
              </button>
              <button
                type="button"
                onClick={() => onAddRefToProject(ref, targetProjectId)}
                className="px-2 py-1 border border-[#D9D9D9] dark:border-neutral-700 inline-flex items-center gap-1 hover:border-[#101010]"
              >
                <FolderPlus className="w-3 h-3" />
                <span>ADD TO PROJECT</span>
              </button>
              {ref.originalUrl && isSafeHttpUrl(ref.originalUrl) && (
                <a
                  href={ref.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2 py-1 border border-[#D9D9D9] inline-flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>LINK</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => onDeleteReference(ref.id)}
                className="ml-auto p-1 text-[#808080] hover:text-[#FF4026]"
                aria-label="ลบ Reference"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

interface CommunityPageProps {
  posts: CommunityPost[];
  canPublishToCommunity: boolean;
  authorName: string;
  onPublishPost: (post: Omit<CommunityPost, 'id' | 'likesCount' | 'comments' | 'createdAt'>) => void;
  onLikePost: (id: string) => void;
  onAddComment: (id: string, text: string) => void;
}

export const CommunityPage: React.FC<CommunityPageProps> = ({
  posts,
  canPublishToCommunity,
  authorName,
  onPublishPost,
  onLikePost,
  onAddComment,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Cultural Performance');
  const [summary, setSummary] = useState('');
  const [originalUrl, setOriginalUrl] = useState('');
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canPublishToCommunity || !title.trim()) return;
    onPublishPost({
      authorId: 'current-user',
      authorName,
      authorRole: 'Creator',
      title: title.trim(),
      category,
      summary: summary.trim(),
      originalUrl: originalUrl.trim(),
      platform: 'CreAkA Community',
      tags: [category],
    });
    setTitle('');
    setSummary('');
    setOriginalUrl('');
  };

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-10 py-10 space-y-10">
      <div className="border-b border-[#101010] dark:border-neutral-800 pb-6">
        <p className="font-mono text-xs text-[#FF4026]">COMMUNITY / CREATIVE EXCHANGE</p>
        <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight mt-1">
          COMMUNITY INSPIRATION<span className="text-[#FF4026]">.</span>
        </h1>
        <p className="text-sm text-[#333333] dark:text-neutral-300 mt-2">
          พื้นที่แลกเปลี่ยน Reference และแนวคิดการแสดง โปรเจกต์ทั้งหมดเป็น Private โดยค่าเริ่มต้นจนกว่าผู้ใช้จะกดยินยอมเผยแพร่
        </p>
      </div>

      {/* Share Box (Requires explicit community consent) */}
      <div className="border border-[#101010] dark:border-neutral-700 p-6 bg-[#F0F0F0]/50 dark:bg-neutral-900 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <p className="font-mono text-xs font-bold">SHARE TO COMMUNITY (PUBLIC)</p>
          <span className="font-mono text-[11px] text-[#808080]">
            PRIVACY STATUS: {canPublishToCommunity ? 'OPTED-IN TO PUBLIC SHARING' : 'PRIVATE ONLY'}
          </span>
        </div>
        {!canPublishToCommunity ? (
          <p className="text-xs text-[#333333] dark:text-neutral-300">
            การเผยแพร่ผลงานใน Community ปิดอยู่เพื่อคุ้มครองความเป็นส่วนตัว หากต้องการแชร์ กรุณาเปิดความยินยอมเผยแพร่ในหน้า MY DNA (Step 04) หรือ Settings
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="หัวข้อ Reference หรือแนวคิดที่อยากแบ่งปัน"
              className="px-3 py-2 bg-white dark:bg-neutral-950 border border-[#D9D9D9] dark:border-neutral-700"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 bg-white dark:bg-neutral-950 border border-[#D9D9D9] dark:border-neutral-700"
            >
              {REFERENCE_CATEGORIES.filter((c) => c !== 'ALL').map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <textarea
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="สรุปแนวคิดหรือสิ่งที่ถอดรหัสได้"
              className="sm:col-span-2 px-3 py-2 bg-white dark:bg-neutral-950 border border-[#D9D9D9] dark:border-neutral-700"
            />
            <input
              type="url"
              value={originalUrl}
              onChange={(e) => setOriginalUrl(e.target.value)}
              placeholder="ลิงก์อ้างอิง (ถ้ามี)"
              className="px-3 py-2 bg-white dark:bg-neutral-950 border border-[#D9D9D9] dark:border-neutral-700"
            />
            <button
              type="submit"
              className="px-5 py-2 font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010] transition-colors"
            >
              PUBLISH WITH CONSENT
            </button>
          </form>
        )}
      </div>

      {/* Community Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {posts.map((post) => (
          <article
            key={post.id}
            className="border border-[#101010] dark:border-neutral-800 p-6 bg-white dark:bg-neutral-950 space-y-4"
          >
            <div className="flex items-center justify-between text-xs font-mono text-[#808080]">
              <span>{post.authorName} · {post.authorRole}</span>
              <span>{post.category} · {post.createdAt}</span>
            </div>
            <h2 className="font-display text-xl font-bold">{post.title}</h2>
            <p className="text-sm text-[#333333] dark:text-neutral-300 leading-relaxed">
              {post.summary}
            </p>
            {post.originalUrl && (
              <a
                href={post.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-mono underline text-[#FF4026]"
              >
                <span>ORIGINAL SOURCE</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            <div className="pt-3 border-t border-[#F0F0F0] dark:border-neutral-800 flex items-center gap-4 text-xs font-mono">
              <button
                type="button"
                onClick={() => onLikePost(post.id)}
                className="inline-flex items-center gap-1.5 hover:text-[#FF4026]"
              >
                <Heart className="w-3.5 h-3.5" />
                <span className="tabular-nums">{post.likesCount}</span>
              </button>
              <span className="inline-flex items-center gap-1.5 text-[#808080]">
                <MessageSquare className="w-3.5 h-3.5" />
                <span className="tabular-nums">{post.comments.length}</span>
              </span>
            </div>
            <div className="space-y-2 pt-2">
              {post.comments.map((c, idx) => (
                <div key={idx} className="bg-[#F0F0F0] dark:bg-neutral-900 p-2.5 text-xs">
                  <span className="font-semibold">{c.author}: </span>
                  <span>{c.text}</span>
                </div>
              ))}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={commentInputs[post.id] || ''}
                  onChange={(e) =>
                    setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))
                  }
                  placeholder="แสดงความคิดเห็นเชิงสร้างสรรค์..."
                  className="flex-1 px-3 py-1.5 text-xs border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                />
                <button
                  type="button"
                  onClick={() => {
                    const txt = (commentInputs[post.id] || '').trim();
                    if (!txt) return;
                    onAddComment(post.id, txt);
                    setCommentInputs((prev) => ({ ...prev, [post.id]: '' }));
                  }}
                  className="px-3 py-1.5 text-xs font-mono bg-[#101010] text-white"
                >
                  POST
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
