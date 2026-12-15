import React, { useState } from 'react';
import { Copy, Download, LayoutGrid, List, Plus, Trash2 } from 'lucide-react';
import type { CreativeDnaProfile, ProjectBrief, ShowProject } from '../types/creaka';

interface ProjectsPageProps {
  projects: ShowProject[];
  selectedProjectId: string;
  profiles: CreativeDnaProfile[];
  onSelectAndOpenStudio: (projectId: string) => void;
  onCreateProject: (brief: ProjectBrief, dnaId: string) => void;
  onDuplicateProject: (projectId: string) => void;
  onDeleteProject: (projectId: string) => void;
}

const EMPTY_BRIEF: ProjectBrief = {
  projectName: '',
  projectType: 'Artist Debut / Creative Show',
  clientOrBrand: '',
  artistOrPerformer: '',
  creativeObjective: '',
  targetAudience: '',
  showDuration: '5 นาที',
  venue: '',
  stageSize: '',
  numberOfPerformers: '',
  budget: '',
  theme: '',
  keyMessage: '',
  mandatoryElements: '',
  productionLimitations: '',
  additionalRequirements: '',
};

export const ProjectsPage: React.FC<ProjectsPageProps> = ({
  projects,
  selectedProjectId,
  profiles,
  onSelectAndOpenStudio,
  onCreateProject,
  onDuplicateProject,
  onDeleteProject,
}) => {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showNewForm, setShowNewForm] = useState(false);
  const [newBrief, setNewBrief] = useState<ProjectBrief>(EMPTY_BRIEF);
  const [selectedDnaId, setSelectedDnaId] = useState(profiles[0]?.id || '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBrief.projectName.trim()) return;
    onCreateProject(newBrief, selectedDnaId);
    setNewBrief(EMPTY_BRIEF);
    setShowNewForm(false);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-10 py-10 space-y-10">
      <div className="border-b border-[#101010] dark:border-neutral-800 pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-[#FF4026]">MY PROJECTS / CREATIVE WORKSPACES</p>
          <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight mt-1">
            YOUR CREATIONS<span className="text-[#FF4026]">.</span>
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex border border-[#D9D9D9] dark:border-neutral-700">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-2 ${viewMode === 'grid' ? 'bg-[#101010] text-white' : ''}`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`p-2 ${viewMode === 'list' ? 'bg-[#101010] text-white' : ''}`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowNewForm((prev) => !prev)}
            className="px-5 py-2.5 text-xs font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>+ NEW PROJECT</span>
          </button>
        </div>
      </div>

      {/* Create New Project 16-Field Brief Form */}
      {showNewForm && (
        <form
          onSubmit={handleSubmit}
          className="border-2 border-[#101010] dark:border-neutral-700 p-6 bg-[#F0F0F0]/50 dark:bg-neutral-900 space-y-4 text-xs"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold">CREATE NEW SHOW PROJECT</h2>
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="font-mono underline"
            >
              CANCEL
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { key: 'projectName' as const, label: 'Project Name *' },
              { key: 'projectType' as const, label: 'Project Type' },
              { key: 'clientOrBrand' as const, label: 'Client / Brand' },
              { key: 'artistOrPerformer' as const, label: 'Artist / Performer' },
              { key: 'targetAudience' as const, label: 'Target Audience' },
              { key: 'showDuration' as const, label: 'Show Duration' },
              { key: 'venue' as const, label: 'Venue' },
              { key: 'stageSize' as const, label: 'Stage Size' },
              { key: 'numberOfPerformers' as const, label: 'Number of Performers' },
              { key: 'budget' as const, label: 'Budget (Estimate)' },
              { key: 'theme' as const, label: 'Theme' },
              { key: 'keyMessage' as const, label: 'Key Message' },
            ].map((field) => (
              <div key={field.key}>
                <label className="block font-semibold mb-1">{field.label}</label>
                <input
                  type="text"
                  required={field.key === 'projectName'}
                  value={newBrief[field.key]}
                  onChange={(e) =>
                    setNewBrief((prev) => ({ ...prev, [field.key]: e.target.value }))
                  }
                  className="w-full px-3 py-2 bg-white dark:bg-neutral-950 border border-[#D9D9D9] dark:border-neutral-700"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Creative Objective</label>
              <textarea
                rows={2}
                value={newBrief.creativeObjective}
                onChange={(e) =>
                  setNewBrief((prev) => ({ ...prev, creativeObjective: e.target.value }))
                }
                className="w-full px-3 py-2 bg-white dark:bg-neutral-950 border border-[#D9D9D9] dark:border-neutral-700"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Mandatory Elements &amp; Limitations</label>
              <textarea
                rows={2}
                value={newBrief.mandatoryElements}
                onChange={(e) =>
                  setNewBrief((prev) => ({ ...prev, mandatoryElements: e.target.value }))
                }
                className="w-full px-3 py-2 bg-white dark:bg-neutral-950 border border-[#D9D9D9] dark:border-neutral-700"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="flex items-center gap-2">
              <span className="font-semibold">Creative DNA / Artist Profile:</span>
              <select
                value={selectedDnaId}
                onChange={(e) => setSelectedDnaId(e.target.value)}
                className="px-3 py-1.5 bg-white dark:bg-neutral-950 border border-[#D9D9D9] dark:border-neutral-700"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.profileType.toUpperCase()}] {p.title}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="px-6 py-2.5 font-mono font-bold bg-[#101010] text-white hover:bg-[#FF4026] transition-colors"
            >
              CREATE &amp; OPEN STUDIO →
            </button>
          </div>
        </form>
      )}

      {/* Projects Grid / List */}
      <div className={viewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6' : 'space-y-3'}>
        {projects.map((proj, idx) => {
          const isCurrent = proj.id === selectedProjectId;
          return (
            <article
              key={proj.id}
              className={`border p-6 bg-white dark:bg-neutral-950 flex flex-col justify-between space-y-4 ${
                isCurrent
                  ? 'border-2 border-[#FF4026]'
                  : 'border-[#101010] dark:border-neutral-800'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-[#FF4026] font-bold tabular-nums">
                    0{idx + 1} · {proj.status} {proj.isDemo ? '(DEMO)' : ''}
                  </span>
                  <span className="text-[#808080] tabular-nums">{proj.updatedAt}</span>
                </div>
                <h2 className="font-display text-2xl font-bold tracking-tight">
                  {proj.brief.projectName}
                </h2>
                <p className="text-xs font-mono text-[#808080]">
                  STAGE: {proj.activeStep.toUpperCase()} · {proj.brief.showDuration} · {proj.visibility.toUpperCase()}
                </p>
                <p className="text-sm text-[#333333] dark:text-neutral-300 leading-relaxed">
                  {proj.brief.creativeObjective || 'ยังไม่ได้ระบุ Creative Objective'}
                </p>
              </div>

              <div className="pt-3 border-t border-[#F0F0F0] dark:border-neutral-800 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSelectAndOpenStudio(proj.id)}
                  className="px-4 py-2 text-xs font-mono font-bold bg-[#101010] text-white hover:bg-[#FF4026] transition-colors"
                >
                  OPEN STUDIO →
                </button>
                <button
                  type="button"
                  onClick={() => onDuplicateProject(proj.id)}
                  title="Duplicate project"
                  className="p-2 border border-[#D9D9D9] dark:border-neutral-700 hover:border-[#101010]"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                {projects.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteProject(proj.id)}
                    title="Delete project"
                    className="ml-auto p-2 text-[#808080] hover:text-[#FF4026]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};

interface PortfolioPageProps {
  profiles: CreativeDnaProfile[];
  projects: ShowProject[];
  onOpenProject: (id: string) => void;
}

export const PortfolioPage: React.FC<PortfolioPageProps> = ({
  profiles,
  projects,
  onOpenProject,
}) => {
  const primaryDna = profiles[0];

  const handleExportPortfolioMarkdown = () => {
    const lines = [
      `# CreAkA. CREATIVE PORTFOLIO — ${primaryDna?.whoYouAre.stageName || primaryDna?.title}`,
      '',
      `## Creative Identity`,
      primaryDna?.dnaReport?.creativeIdentity || primaryDna?.whatYouCanDo.uniquePerformanceStyle || '-',
      '',
      `## Selected Show Creations`,
      ...projects.map(
        (p) =>
          `### ${p.brief.projectName} (${p.status})\n- Objective: ${p.brief.creativeObjective}\n- Approved Big Idea: ${
            p.selectedBigIdeaIndex !== null && p.bigIdeas[p.selectedBigIdeaIndex]
              ? p.bigIdeas[p.selectedBigIdeaIndex].showTitle
              : 'Pending Gate 01'
          }`
      ),
    ].join('\n');

    const blob = new Blob([lines], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CreAkA_Portfolio_${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-10 py-10 space-y-10">
      <div className="border-b border-[#101010] dark:border-neutral-800 pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-[#FF4026]">MY PORTFOLIO / ARCHIVE OF ORIGINALITY</p>
          <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight mt-1">
            CREATIVE PORTFOLIO<span className="text-[#FF4026]">.</span>
          </h1>
        </div>
        <button
          type="button"
          onClick={handleExportPortfolioMarkdown}
          className="px-5 py-2.5 text-xs font-mono font-bold bg-[#101010] text-white hover:bg-[#FF4026] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          <span>EXPORT PORTFOLIO (.MD)</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4 border border-[#101010] dark:border-neutral-800 p-6 bg-[#F0F0F0] dark:bg-neutral-900 space-y-4">
          <p className="font-mono text-xs text-[#FF4026]">CREATOR SIGNATURE</p>
          <h2 className="font-display text-2xl font-bold">
            {primaryDna?.whoYouAre.stageName || primaryDna?.whoYouAre.fullName}
          </h2>
          <p className="text-xs text-[#333333] dark:text-neutral-300 leading-relaxed">
            {primaryDna?.whatYouCanDo.uniquePerformanceStyle}
          </p>
          <div className="pt-3 border-t border-[#D9D9D9] dark:border-neutral-800 text-xs space-y-1">
            <p className="font-semibold">Skills:</p>
            <p className="text-[#808080]">{primaryDna?.whatYouCanDo.skills.join(' · ')}</p>
          </div>
        </div>

        <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          {projects.map((p, idx) => (
            <div key={p.id} className="border border-[#101010] dark:border-neutral-800 p-6 space-y-3">
              <div className="flex items-center justify-between text-xs font-mono text-[#808080]">
                <span className="text-[#FF4026] font-bold">WORK 0{idx + 1}</span>
                <span>{p.status}</span>
              </div>
              <h3 className="font-display text-xl font-bold">{p.brief.projectName}</h3>
              <p className="text-xs text-[#333333] dark:text-neutral-300 leading-relaxed">
                {p.showConcept?.bigIdea || p.brief.creativeObjective}
              </p>
              <button
                type="button"
                onClick={() => onOpenProject(p.id)}
                className="text-xs font-mono font-bold underline hover:text-[#FF4026]"
              >
                VIEW IN STUDIO →
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
