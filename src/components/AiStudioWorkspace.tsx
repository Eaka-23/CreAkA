import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Printer,
  Send,
} from 'lucide-react';
import { AI_AGENTS_CATALOG } from '../data/creakaSeed';
import type {
  AgentId,
  AgentRunLog,
  AgentStatus,
  CreativeDnaProfile,
  ReferenceItem,
  ShowProject,
  StudioStepKey,
} from '../types/creaka';

interface AiStudioWorkspaceProps {
  project: ShowProject;
  dna: CreativeDnaProfile;
  references: ReferenceItem[];
  initialAgentChat?: AgentId | 'auto';
  onUpdateProject: (updated: ShowProject) => void;
  onLogAgentRun: (log: Omit<AgentRunLog, 'id' | 'ownerId' | 'createdAt'>) => void;
  onNavigateExplore: () => void;
}

const WORKFLOW_STEPS: Array<{ key: StudioStepKey; code: string; label: string }> = [
  { key: 'brief', code: '01', label: 'Creative Brief' },
  { key: 'dna', code: '02', label: 'Creative DNA' },
  { key: 'references', code: '03', label: 'Reference Board' },
  { key: 'analysis', code: '04', label: 'Reference Analysis' },
  { key: 'big-idea', code: '05', label: 'Big Idea & Gate 01' },
  { key: 'show-design', code: '06', label: 'Show Design' },
  { key: 'production', code: '07', label: 'Production & Gate 02' },
  { key: 'final-output', code: '08', label: 'Final Output & Gate 03' },
];

export const AiStudioWorkspace: React.FC<AiStudioWorkspaceProps> = ({
  project,
  dna,
  references,
  initialAgentChat,
  onUpdateProject,
  onLogAgentRun,
  onNavigateExplore,
}) => {
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [mobileTab, setMobileTab] = useState<'workflow' | 'canvas' | 'agents'>('canvas');

  const [selectedAgent, setSelectedAgent] = useState<AgentId | 'auto'>(
    initialAgentChat || 'auto'
  );
  const [agentStatuses, setAgentStatuses] = useState<Record<AgentId, AgentStatus>>({
    master: 'WAITING',
    dna: 'WAITING',
    reference: 'WAITING',
    insight: 'WAITING',
    'big-idea': 'WAITING',
    'show-design': 'WAITING',
    production: 'WAITING',
  });

  const [chatMessages, setChatMessages] = useState<
    Array<{ sender: string; text: string; timestamp: string }>
  >([
    {
      sender: 'MASTER AGENT',
      text: `พร้อมประสานงานโปรเจกต์ "${project.brief.projectName}" เลือก Agent ด้านบนหรือพิมพ์คำสั่งเพื่อเริ่มต้นได้เลย`,
      timestamp: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const projectRefs = references.filter(
    (r) => project.referenceIds.includes(r.id) || r.projectId === project.id
  );

  const setAgentStatus = (id: AgentId, status: AgentStatus) => {
    setAgentStatuses((prev) => ({ ...prev, [id]: status }));
  };

  const setStep = (step: StudioStepKey) => {
    onUpdateProject({ ...project, activeStep: step });
    setMobileTab('canvas');
  };

  const runAgentEndpoint = async (
    agentId: AgentId,
    taskType: string,
    payload: unknown,
    onSuccess: (data: any) => void
  ) => {
    setIsBusy(true);
    setErrorMsg(null);
    setAgentStatus(agentId, 'WORKING');
    try {
      const resp = await fetch('/api/agents/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId, payload }),
      });
      const result = await resp.json();
      if (!resp.ok) throw new Error(result.error || `${agentId} failed`);

      const nextStatus: AgentStatus =
        result.executionStatus === 'HUMAN APPROVAL REQUIRED'
          ? 'HUMAN APPROVAL REQUIRED'
          : 'COMPLETED';
      setAgentStatus(agentId, nextStatus);

      onLogAgentRun({
        projectId: project.id,
        agentId,
        agentName: result.agentName || agentId.toUpperCase(),
        taskType,
        executionStatus: nextStatus,
        durationMs: result.durationMs || 0,
        inputTokens: result.inputTokens ?? null,
        outputTokens: result.outputTokens ?? null,
        humanApprovalStatus: nextStatus === 'HUMAN APPROVAL REQUIRED' ? 'PENDING' : 'N/A',
        userFeedback: '',
      });

      onSuccess(result.data);
    } catch (err) {
      setAgentStatus(agentId, 'FAILED');
      setErrorMsg(err instanceof Error ? err.message : 'Agent execution failed');
    } finally {
      setIsBusy(false);
    }
  };

  const handleRunMasterPlan = () => {
    runAgentEndpoint(
      'master',
      'MASTER_CREATIVE_PLAN',
      { brief: project.brief, dna: dna.dnaReport || dna.whatYouLove },
      (data) => {
        onUpdateProject({
          ...project,
          masterPlan: data,
          updatedAt: new Date().toISOString().slice(0, 10),
        });
      }
    );
  };

  const handleRunTransformBigIdeas = () => {
    runAgentEndpoint(
      'big-idea',
      'BIG_IDEA_GENERATION',
      {
        references: projectRefs,
        brief: project.brief,
        dna: dna.dnaReport || dna.whatYouLove,
      },
      (data) => {
        onUpdateProject({
          ...project,
          transformationSteps: data.transformationSteps || [],
          transformationMap: data.transformationMap || [],
          bigIdeas: data.bigIdeaProposals || [],
          selectedBigIdeaIndex: 0,
          gate01Approved: false,
          activeStep: 'big-idea',
          updatedAt: new Date().toISOString().slice(0, 10),
        });
      }
    );
  };

  const handleRunShowDesign = () => {
    if (!project.gate01Approved || project.selectedBigIdeaIndex === null) {
      setErrorMsg('HUMAN GATE 01: กรุณาเลือกและกดอนุมัติ Big Idea ก่อนสร้าง Show Design');
      return;
    }
    const approvedBigIdea = project.bigIdeas[project.selectedBigIdeaIndex];
    runAgentEndpoint(
      'show-design',
      'MASTER_SHOW_CONCEPT_BOOK',
      {
        brief: project.brief,
        approvedBigIdea,
        dna: dna.dnaReport || dna.whatYouLove,
        references: projectRefs,
      },
      (data) => {
        onUpdateProject({
          ...project,
          showConcept: data,
          gate02Approved: false,
          activeStep: 'show-design',
          updatedAt: new Date().toISOString().slice(0, 10),
        });
      }
    );
  };

  const handleRunProduction = () => {
    if (!project.showConcept) {
      setErrorMsg('กรุณาสร้าง Master Show Concept Book ในขั้นที่ 06 ก่อนวางแผน Production');
      return;
    }
    runAgentEndpoint(
      'production',
      'MASTER_PRODUCTION_BOOK',
      {
        brief: project.brief,
        showConcept: project.showConcept,
      },
      (data) => {
        onUpdateProject({
          ...project,
          productionBook: data,
          gate02Approved: false,
          activeStep: 'production',
          updatedAt: new Date().toISOString().slice(0, 10),
        });
      }
    );
  };

  const handleSendChat = async (customText?: string) => {
    const msg = (customText ?? chatInput).trim();
    if (!msg) return;
    const nowTime = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
    setChatMessages((prev) => [...prev, { sender: 'YOU', text: msg, timestamp: nowTime }]);
    if (!customText) setChatInput('');

    const targetAgent: AgentId = selectedAgent === 'auto' ? 'master' : selectedAgent;
    setAgentStatus(targetAgent, 'WORKING');
    setIsBusy(true);
    try {
      const resp = await fetch('/api/agents/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentId: selectedAgent,
          mode: 'chat',
          message: msg,
          payload: {
            brief: project.brief,
            dna: dna.dnaReport || dna.whatYouLove,
            referenceCount: projectRefs.length,
            selectedBigIdea:
              project.selectedBigIdeaIndex !== null
                ? project.bigIdeas[project.selectedBigIdeaIndex]
                : null,
            showConcept: project.showConcept,
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Agent chat failed');
      setAgentStatus(targetAgent, 'COMPLETED');
      setChatMessages((prev) => [
        ...prev,
        {
          sender: data.agentName || 'CREAKA AI',
          text: data.reply,
          timestamp: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      onLogAgentRun({
        projectId: project.id,
        agentId: targetAgent,
        agentName: data.agentName || targetAgent.toUpperCase(),
        taskType: 'AGENT_CHAT',
        executionStatus: 'COMPLETED',
        durationMs: data.durationMs || 0,
        inputTokens: data.inputTokens ?? null,
        outputTokens: data.outputTokens ?? null,
        humanApprovalStatus: 'N/A',
        userFeedback: '',
      });
    } catch (err) {
      setAgentStatus(targetAgent, 'FAILED');
      setErrorMsg(err instanceof Error ? err.message : 'Chat request failed');
    } finally {
      setIsBusy(false);
    }
  };

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const exportMarkdown = () => {
    const chosen =
      project.selectedBigIdeaIndex !== null ? project.bigIdeas[project.selectedBigIdeaIndex] : null;
    const md = [
      `# CreAkA. CREATIVE KNOWLEDGE BOOK — ${project.brief.projectName}`,
      `- Status: ${project.status}`,
      `- Objective: ${project.brief.creativeObjective}`,
      '',
      `## BIG IDEA (GATE 01: ${project.gate01Approved ? 'APPROVED' : 'PENDING'})`,
      chosen ? `${chosen.showTitle}\n${chosen.bigIdea}\n${chosen.creativeConcept}` : '-',
      '',
      `## MASTER SHOW CONCEPT BOOK`,
      project.showConcept
        ? `Title: ${project.showConcept.showTitle}\nKey Message: ${project.showConcept.keyMessage}\nSignature Moment: ${project.showConcept.signatureMoment}`
        : '-',
      '',
      `## PRODUCTION BOOK (GATE 02: ${project.gate02Approved ? 'APPROVED' : 'PENDING'})`,
      project.productionBook?.feasibilityAssessment || '-',
    ].join('\n');
    downloadFile(`${project.brief.projectName.replace(/\s+/g, '_')}_Knowledge_Book.md`, md, 'text/markdown;charset=utf-8');
  };

  const exportProductionCsv = () => {
    const rows = [
      ['Cue_No', 'Time', 'Description', 'Owner'],
      ...(project.productionBook?.runningOrder.map((r) => [r.cueNo, r.time, r.description, r.owner]) || []),
    ];
    const csv = rows.map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    downloadFile(`${project.brief.projectName.replace(/\s+/g, '_')}_Running_Order.csv`, csv, 'text/csv;charset=utf-8');
  };

  const isStepCompleted = (key: StudioStepKey) => {
    if (key === 'brief') return Boolean(project.brief.creativeObjective);
    if (key === 'dna') return Boolean(dna.whoYouAre.fullName);
    if (key === 'references') return projectRefs.length > 0;
    if (key === 'analysis') return projectRefs.some((r) => Boolean(r.insightReport));
    if (key === 'big-idea') return project.gate01Approved;
    if (key === 'show-design') return Boolean(project.showConcept);
    if (key === 'production') return project.gate02Approved;
    if (key === 'final-output') return project.gate03Approved;
    return false;
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-6 space-y-6">
      {/* Studio Top Bar & Horizontal Visual Workflow Diagram */}
      <div className="border border-[#101010] dark:border-neutral-800 p-4 bg-white dark:bg-neutral-950 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setLeftOpen((o) => !o)}
              className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-mono border border-[#D9D9D9] dark:border-neutral-700"
            >
              {leftOpen ? <PanelLeftClose className="w-3.5 h-3.5" /> : <PanelLeftOpen className="w-3.5 h-3.5" />}
              <span>WORKFLOW</span>
            </button>
            <div>
              <p className="font-mono text-[10px] text-[#FF4026]">AI CREATIVE STUDIO</p>
              <h1 className="font-display text-xl font-bold">{project.brief.projectName}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-xs px-2.5 py-1 border border-[#101010] dark:border-neutral-700">
              {project.status}
            </span>
            <button
              type="button"
              onClick={() => setRightOpen((o) => !o)}
              className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-mono border border-[#101010] bg-[#101010] text-white"
            >
              {rightOpen ? <PanelRightClose className="w-3.5 h-3.5" /> : <PanelRightOpen className="w-3.5 h-3.5" />}
              <span>AI TEAM (7)</span>
            </button>
          </div>
        </div>

        {/* Horizontal Agent Workflow Diagram (Part 12) */}
        <div className="overflow-x-auto pb-1">
          <div className="flex items-center gap-1.5 min-w-max text-[10px] font-mono">
            {[
              { label: 'HUMAN INPUT', active: true },
              { label: '→ MASTER', active: Boolean(project.masterPlan) },
              { label: '→ DNA', active: Boolean(dna.dnaReport) },
              { label: '→ REF', active: projectRefs.length > 0 },
              { label: '→ INSIGHT', active: projectRefs.some((r) => r.insightReport) },
              { label: '→ BIG IDEA', active: project.bigIdeas.length > 0 },
              { label: 'HUMAN GATE 01', active: project.gate01Approved, gate: true },
              { label: '→ SHOW DESIGN', active: Boolean(project.showConcept) },
              { label: '→ PRODUCTION', active: Boolean(project.productionBook) },
              { label: 'HUMAN GATE 02', active: project.gate02Approved, gate: true },
              { label: '→ KNOWLEDGE BOOK', active: project.gate03Approved },
              { label: 'HUMAN GATE 03', active: project.gate03Approved, gate: true },
            ].map((node, i) => (
              <div
                key={i}
                className={`px-2.5 py-1.5 border whitespace-nowrap ${
                  node.gate
                    ? node.active
                      ? 'bg-[#FF4026] text-white border-[#FF4026] font-bold'
                      : 'border-[#FF4026] text-[#FF4026]'
                    : node.active
                      ? 'bg-[#101010] text-white border-[#101010]'
                      : 'border-[#D9D9D9] text-[#808080]'
                }`}
              >
                {node.label}
              </div>
            ))}
          </div>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="grid grid-cols-3 gap-1 lg:hidden pt-1">
          {(['workflow', 'canvas', 'agents'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setMobileTab(t)}
              className={`py-2 text-xs font-mono font-bold border ${
                mobileTab === t ? 'bg-[#FF4026] text-white border-[#FF4026]' : 'border-[#D9D9D9]'
              }`}
            >
              {t.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="border border-[#FF4026] bg-red-50 dark:bg-red-950/30 p-3 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[#FF4026] shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Three-Panel Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT PANEL — PROJECT WORKFLOW (Light Grey) */}
        {leftOpen && (
          <aside
            className={`lg:col-span-3 bg-[#F0F0F0] dark:bg-neutral-900 border border-[#D9D9D9] dark:border-neutral-800 p-4 space-y-2 ${
              mobileTab === 'workflow' ? 'block' : 'hidden lg:block'
            }`}
          >
            <p className="font-mono text-[11px] font-bold text-[#808080] pb-2 border-b border-[#D9D9D9] dark:border-neutral-800">
              PROJECT WORKFLOW
            </p>
            {WORKFLOW_STEPS.map((st) => {
              const isActive = project.activeStep === st.key;
              const done = isStepCompleted(st.key);
              return (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => setStep(st.key)}
                  className={`w-full text-left px-3 py-2.5 border text-xs flex items-center justify-between gap-2 transition-colors ${
                    isActive
                      ? 'bg-[#FF4026] text-white border-[#FF4026] font-bold'
                      : 'bg-white dark:bg-neutral-950 border-[#D9D9D9] dark:border-neutral-800 hover:border-[#101010]'
                  }`}
                >
                  <span className="truncate">
                    <span className="font-mono mr-2">{st.code}</span>
                    {st.label}
                  </span>
                  {done && !isActive && <CheckCircle2 className="w-3.5 h-3.5 text-[#101010] dark:text-white shrink-0" />}
                </button>
              );
            })}

            <div className="pt-3 border-t border-[#D9D9D9] dark:border-neutral-800">
              <button
                type="button"
                onClick={handleRunMasterPlan}
                disabled={isBusy}
                className="w-full py-2.5 text-xs font-mono font-bold bg-[#101010] text-white hover:bg-[#FF4026] transition-colors"
              >
                RUN MASTER PLAN
              </button>
            </div>
          </aside>
        )}

        {/* CENTER PANEL — CREATIVE CANVAS (White) */}
        <div
          className={`${
            leftOpen && rightOpen
              ? 'lg:col-span-6'
              : leftOpen || rightOpen
                ? 'lg:col-span-9'
                : 'lg:col-span-12'
          } bg-white dark:bg-neutral-950 border border-[#101010] dark:border-neutral-800 p-6 space-y-6 ${
            mobileTab === 'canvas' ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* STEP: BRIEF */}
          {project.activeStep === 'brief' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#D9D9D9] dark:border-neutral-800 pb-3">
                <h2 className="font-display text-2xl font-bold">01. CREATIVE BRIEF</h2>
                <button
                  type="button"
                  onClick={handleRunMasterPlan}
                  disabled={isBusy}
                  className="px-4 py-2 text-xs font-mono font-bold bg-[#FF4026] text-white"
                >
                  ORCHESTRATE PLAN
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold mb-1">Project Name</label>
                  <input
                    type="text"
                    value={project.brief.projectName}
                    onChange={(e) =>
                      onUpdateProject({
                        ...project,
                        brief: { ...project.brief, projectName: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Artist / Performer</label>
                  <input
                    type="text"
                    value={project.brief.artistOrPerformer}
                    onChange={(e) =>
                      onUpdateProject({
                        ...project,
                        brief: { ...project.brief, artistOrPerformer: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">Creative Objective</label>
                  <textarea
                    rows={3}
                    value={project.brief.creativeObjective}
                    onChange={(e) =>
                      onUpdateProject({
                        ...project,
                        brief: { ...project.brief, creativeObjective: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Target Audience</label>
                  <input
                    type="text"
                    value={project.brief.targetAudience}
                    onChange={(e) =>
                      onUpdateProject({
                        ...project,
                        brief: { ...project.brief, targetAudience: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Duration &amp; Venue</label>
                  <input
                    type="text"
                    value={`${project.brief.showDuration} / ${project.brief.venue}`}
                    onChange={(e) =>
                      onUpdateProject({
                        ...project,
                        brief: { ...project.brief, venue: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
              </div>

              {project.masterPlan && (
                <div className="border border-[#101010] dark:border-neutral-700 bg-[#F0F0F0] dark:bg-neutral-900 p-4 space-y-2 text-xs">
                  <p className="font-mono font-bold text-[#FF4026]">MASTER AGENT PLAN</p>
                  <p>{project.masterPlan.strategicSummary}</p>
                  <p className="font-semibold">{project.masterPlan.coreCreativeFormula}</p>
                </div>
              )}
            </div>
          )}

          {/* STEP: DNA */}
          {project.activeStep === 'dna' && (
            <div className="space-y-4 text-xs">
              <h2 className="font-display text-2xl font-bold border-b border-[#D9D9D9] pb-3">
                02. CREATIVE DNA IN CONTEXT
              </h2>
              <p className="font-semibold text-sm">{dna.title}</p>
              <p>Role: {dna.whoYouAre.creativeRole} · Style: {dna.whatYouCanDo.uniquePerformanceStyle}</p>
              <p>Favorite Music &amp; Inspiration: {dna.whatYouLove.favoriteMusicGenres} / {dna.whatYouLove.creativeInspiration}</p>
              {dna.dnaReport && (
                <div className="border border-[#D9D9D9] p-4 space-y-2">
                  <p className="font-bold text-[#FF4026]">DNA REPORT: {dna.dnaReport.creativeIdentity}</p>
                  <p>{dna.dnaReport.creativePotential}</p>
                </div>
              )}
            </div>
          )}

          {/* STEP: REFERENCES & ANALYSIS */}
          {(project.activeStep === 'references' || project.activeStep === 'analysis') && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#D9D9D9] pb-3">
                <h2 className="font-display text-2xl font-bold">
                  {project.activeStep === 'references' ? '03. REFERENCE BOARD' : '04. REFERENCE ANALYSIS'}
                </h2>
                <button
                  type="button"
                  onClick={onNavigateExplore}
                  className="px-4 py-2 text-xs font-mono font-bold bg-[#101010] text-white hover:bg-[#FF4026]"
                >
                  + DISCOVER IN EXPLORE
                </button>
              </div>
              <div className="space-y-3">
                {projectRefs.map((ref) => (
                  <div key={ref.id} className="border border-[#D9D9D9] dark:border-neutral-800 p-4 text-xs space-y-1.5">
                    <div className="flex justify-between font-mono text-[#808080]">
                      <span>{ref.sourcePlatform} · {ref.discoveryLevel}</span>
                      <span>MATCH {ref.matchScore}%</span>
                    </div>
                    <p className="text-sm font-bold">{ref.title}</p>
                    <p>{ref.creativePotential}</p>
                    {ref.insightReport && (
                      <div className="bg-[#F0F0F0] dark:bg-neutral-900 p-3 mt-2 space-y-1">
                        <p className="font-bold text-[#FF4026]">INSIGHT PRINCIPLES:</p>
                        <p>{ref.insightReport.extractedCreativePrinciples.join(' · ')}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={handleRunTransformBigIdeas}
                disabled={isBusy}
                className="px-6 py-3 text-xs font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010]"
              >
                TRANSFORM REFERENCES TO BIG IDEAS →
              </button>
            </div>
          )}

          {/* STEP: BIG IDEA & HUMAN GATE 01 */}
          {project.activeStep === 'big-idea' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#D9D9D9] pb-3">
                <h2 className="font-display text-2xl font-bold">05. BIG IDEA &amp; HUMAN GATE 01</h2>
                <button
                  type="button"
                  onClick={handleRunTransformBigIdeas}
                  disabled={isBusy}
                  className="px-4 py-2 text-xs font-mono font-bold bg-[#FF4026] text-white"
                >
                  GENERATE 3 OPTIONS
                </button>
              </div>

              {project.transformationMap.length > 0 && (
                <div className="border border-[#D9D9D9] p-3 text-xs space-y-2">
                  <p className="font-mono font-bold text-[#FF4026]">TRANSFORMATION MAP</p>
                  {project.transformationMap.map((m, i) => (
                    <p key={i}>
                      <strong>{m.originalReference}</strong> → {m.transformationMethod} →{' '}
                      <span className="underline">{m.newCreativeApplication}</span>
                    </p>
                  ))}
                </div>
              )}

              <div className="space-y-3">
                {project.bigIdeas.map((idea, idx) => {
                  const isSel = project.selectedBigIdeaIndex === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        onUpdateProject({ ...project, selectedBigIdeaIndex: idx })
                      }
                      className={`w-full text-left p-4 border transition-colors space-y-1.5 ${
                        isSel ? 'border-2 border-[#FF4026] bg-red-50/30 dark:bg-red-950/20' : 'border-[#D9D9D9]'
                      }`}
                    >
                      <p className="font-mono text-xs font-bold text-[#FF4026]">{idea.optionLabel}</p>
                      <p className="font-display text-lg font-bold">{idea.showTitle}</p>
                      <p className="text-xs font-semibold">{idea.bigIdea}</p>
                      <p className="text-xs text-[#333333] dark:text-neutral-300">{idea.creativeConcept}</p>
                    </button>
                  );
                })}
              </div>

              {project.bigIdeas.length > 0 && (
                <div className="border-2 border-[#101010] p-4 flex flex-wrap items-center justify-between gap-3 bg-[#F0F0F0] dark:bg-neutral-900">
                  <div className="text-xs">
                    <p className="font-mono font-bold">HUMAN GATE 01 — APPROVE BIG IDEA</p>
                    <p className="text-[#333333] dark:text-neutral-300">
                      Status: {project.gate01Approved ? 'APPROVED BY HUMAN' : 'WAITING FOR HUMAN APPROVAL'}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProject({ ...project, gate01Approved: true })
                      }
                      className="px-4 py-2 text-xs font-mono font-bold bg-[#101010] text-white hover:bg-[#FF4026]"
                    >
                      APPROVE BIG IDEA
                    </button>
                    {project.gate01Approved && (
                      <button
                        type="button"
                        onClick={handleRunShowDesign}
                        disabled={isBusy}
                        className="px-4 py-2 text-xs font-mono font-bold bg-[#FF4026] text-white"
                      >
                        BUILD SHOW DESIGN →
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP: SHOW DESIGN & EDITABLE TIMELINE */}
          {project.activeStep === 'show-design' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#D9D9D9] pb-3">
                <h2 className="font-display text-2xl font-bold">06. MASTER SHOW CONCEPT BOOK</h2>
                <button
                  type="button"
                  onClick={handleRunShowDesign}
                  disabled={isBusy}
                  className="px-4 py-2 text-xs font-mono font-bold bg-[#FF4026] text-white"
                >
                  RUN SHOW DESIGN AGENT
                </button>
              </div>

              {!project.showConcept ? (
                <p className="text-xs text-[#808080]">
                  อนุมัติ Big Idea ใน Gate 01 แล้วกด RUN SHOW DESIGN AGENT เพื่อสร้าง Master Show Concept Book
                </p>
              ) : (
                <div className="space-y-5 text-xs">
                  <div>
                    <h3 className="font-display text-xl font-bold">{project.showConcept.showTitle}</h3>
                    <p className="font-semibold text-[#FF4026] mt-1">{project.showConcept.bigIdea}</p>
                    <p className="mt-2 leading-relaxed">{project.showConcept.creativeConcept}</p>
                  </div>

                  {/* Editable Horizontal Show Timeline (Black lines, White bg, Red milestones) */}
                  <div className="space-y-2">
                    <p className="font-mono font-bold">EDITABLE HORIZONTAL SHOW TIMELINE</p>
                    <div className="overflow-x-auto pb-2">
                      <div className="flex items-stretch gap-0 min-w-max border border-[#101010]">
                        {project.showConcept.showTimeline.map((item, idx) => (
                          <div
                            key={idx}
                            className="w-60 p-3 border-r border-[#101010] last:border-r-0 bg-white dark:bg-neutral-950 space-y-2"
                          >
                            <div className="flex items-center gap-2">
                              <span className="w-2.5 h-2.5 bg-[#FF4026] inline-block shrink-0" />
                              <input
                                type="text"
                                value={item.timecode}
                                onChange={(e) => {
                                  const next = [...project.showConcept!.showTimeline];
                                  next[idx] = { ...next[idx], timecode: e.target.value };
                                  onUpdateProject({
                                    ...project,
                                    showConcept: { ...project.showConcept!, showTimeline: next },
                                  });
                                }}
                                className="font-mono font-bold text-[#101010] dark:text-white bg-transparent w-full focus:outline-none"
                              />
                            </div>
                            <input
                              type="text"
                              value={item.segment}
                              onChange={(e) => {
                                const next = [...project.showConcept!.showTimeline];
                                next[idx] = { ...next[idx], segment: e.target.value };
                                onUpdateProject({
                                  ...project,
                                  showConcept: { ...project.showConcept!, showTimeline: next },
                                });
                              }}
                              className="font-bold w-full bg-transparent border-b border-[#D9D9D9] pb-1 focus:outline-none"
                            />
                            <p className="text-[11px] text-[#333333] dark:text-neutral-300">{item.stageAction}</p>
                            <p className="text-[10px] font-mono text-[#808080]">LX: {item.lightingAndVisualCue}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleRunProduction}
                    disabled={isBusy}
                    className="px-5 py-2.5 font-mono font-bold bg-[#101010] text-white hover:bg-[#FF4026]"
                  >
                    BUILD PRODUCTION PLAN →
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STEP: PRODUCTION & HUMAN GATE 02 */}
          {project.activeStep === 'production' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#D9D9D9] pb-3">
                <h2 className="font-display text-2xl font-bold">07. PRODUCTION &amp; HUMAN GATE 02</h2>
                <button
                  type="button"
                  onClick={handleRunProduction}
                  disabled={isBusy}
                  className="px-4 py-2 text-xs font-mono font-bold bg-[#FF4026] text-white"
                >
                  RUN PRODUCTION AGENT
                </button>
              </div>

              {project.productionBook && (
                <div className="space-y-4 text-xs">
                  <p className="bg-[#F0F0F0] dark:bg-neutral-900 p-3 font-medium">
                    {project.productionBook.feasibilityAssessment}
                  </p>

                  {/* Editable Budget Estimate Table */}
                  <div className="space-y-2">
                    <p className="font-mono font-bold text-[#FF4026]">
                      EDITABLE BUDGET ESTIMATE — {project.productionBook.budgetEstimateNote}
                    </p>
                    <table className="w-full border border-[#D9D9D9] text-left border-collapse">
                      <thead>
                        <tr className="bg-[#101010] text-white">
                          <th className="p-2">Category</th>
                          <th className="p-2">Item</th>
                          <th className="p-2">Estimate (THB)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#D9D9D9]">
                        {project.productionBook.estimatedBudgetItems.map((b, i) => (
                          <tr key={i}>
                            <td className="p-2">{b.category}</td>
                            <td className="p-2">{b.item}</td>
                            <td className="p-2">
                              <input
                                type="number"
                                value={b.estimatedAmountThb}
                                onChange={(e) => {
                                  const next = [...project.productionBook!.estimatedBudgetItems];
                                  next[i] = {
                                    ...next[i],
                                    estimatedAmountThb: Number(e.target.value) || 0,
                                  };
                                  onUpdateProject({
                                    ...project,
                                    productionBook: {
                                      ...project.productionBook!,
                                      estimatedBudgetItems: next,
                                    },
                                  });
                                }}
                                className="w-28 px-2 py-1 border border-[#D9D9D9] font-mono tabular-nums"
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Gate 02 */}
                  <div className="border-2 border-[#101010] p-4 flex items-center justify-between gap-3 bg-[#F0F0F0] dark:bg-neutral-900">
                    <div>
                      <p className="font-mono font-bold">HUMAN GATE 02 — APPROVE SHOW &amp; PRODUCTION</p>
                      <p>Status: {project.gate02Approved ? 'APPROVED' : 'PENDING'}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProject({ ...project, gate02Approved: true, activeStep: 'final-output' })
                      }
                      className="px-4 py-2 font-mono font-bold bg-[#101010] text-white hover:bg-[#FF4026]"
                    >
                      APPROVE GATE 02 →
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP: FINAL OUTPUT & HUMAN GATE 03 */}
          {project.activeStep === 'final-output' && (
            <div className="space-y-5 text-xs">
              <h2 className="font-display text-2xl font-bold border-b border-[#D9D9D9] pb-3">
                08. FINAL OUTPUT &amp; HUMAN GATE 03
              </h2>

              <div className="border-2 border-[#101010] p-5 space-y-4">
                <p className="font-mono font-bold text-[#FF4026]">
                  HUMAN GATE 03 — FINAL APPROVAL → ORIGINAL CREATIVE SHOW
                </p>
                <textarea
                  rows={2}
                  value={project.reviewerNotes}
                  onChange={(e) =>
                    onUpdateProject({ ...project, reviewerNotes: e.target.value })
                  }
                  placeholder="บันทึกข้อคิดเห็นของ Show Director / อาจารย์ก่อนอนุมัติ..."
                  className="w-full p-3 border border-[#D9D9D9] bg-transparent"
                />
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProject({
                      ...project,
                      gate03Approved: true,
                      status: 'APPROVED',
                      versionHistory: [
                        ...project.versionHistory,
                        {
                          version: `v1.${project.versionHistory.length}`,
                          timestamp: new Date().toISOString().slice(0, 10),
                          summary: 'Human Gate 03 Final Approval Completed',
                        },
                      ],
                    })
                  }
                  className="px-6 py-3 font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010]"
                >
                  {project.gate03Approved ? '✓ FINAL PROJECT APPROVED' : 'APPROVE FINAL SHOW'}
                </button>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 font-mono border border-[#101010] inline-flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>PRINT / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={exportMarkdown}
                  className="px-4 py-2 font-mono border border-[#101010] inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>EXPORT MARKDOWN</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(
                      `${project.brief.projectName.replace(/\s+/g, '_')}.json`,
                      JSON.stringify(project, null, 2),
                      'application/json'
                    )
                  }
                  className="px-4 py-2 font-mono border border-[#101010] inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>EXPORT JSON</span>
                </button>
                <button
                  type="button"
                  onClick={exportProductionCsv}
                  className="px-4 py-2 font-mono border border-[#101010] inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>EXPORT RUNNING ORDER CSV</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT PANEL — CreAkA AI TEAM (Carbon Black #101010) */}
        {rightOpen && (
          <aside
            className={`lg:col-span-3 bg-[#101010] text-white p-4 space-y-4 ${
              mobileTab === 'agents' ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
              <p className="font-mono text-xs font-bold text-[#FF4026]">CreAkA AI TEAM</p>
              <button
                type="button"
                onClick={() => setSelectedAgent('auto')}
                className={`px-2 py-0.5 text-[10px] font-mono border ${
                  selectedAgent === 'auto'
                    ? 'bg-[#FF4026] border-[#FF4026] text-white'
                    : 'border-neutral-700 text-neutral-300'
                }`}
              >
                AUTO MODE
              </button>
            </div>

            {/* 7 Agents Status List */}
            <div className="space-y-1.5">
              {AI_AGENTS_CATALOG.map((ag) => {
                const st = agentStatuses[ag.id];
                const isSelected = selectedAgent === ag.id;
                return (
                  <button
                    key={ag.id}
                    type="button"
                    onClick={() => setSelectedAgent(ag.id)}
                    className={`w-full text-left px-2.5 py-2 border text-[11px] flex items-center justify-between gap-2 transition-colors ${
                      isSelected
                        ? 'border-[#FF4026] bg-neutral-900'
                        : 'border-neutral-800 hover:border-neutral-600'
                    }`}
                  >
                    <span className="truncate font-mono">
                      {ag.code}. {ag.name}
                    </span>
                    <span
                      className={`font-mono text-[9px] shrink-0 ${
                        st === 'WORKING'
                          ? 'text-[#FF4026]'
                          : st === 'COMPLETED'
                            ? 'text-emerald-400'
                            : st === 'FAILED'
                              ? 'text-red-400'
                              : 'text-neutral-400'
                      }`}
                    >
                      {st}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Chat Log */}
            <div className="border border-neutral-800 bg-black/50 p-3 h-56 overflow-y-auto space-y-2.5 text-xs">
              {chatMessages.map((m, idx) => (
                <div key={idx} className="space-y-0.5">
                  <p className="font-mono text-[10px] text-[#FF4026]">
                    {m.sender} · {m.timestamp}
                  </p>
                  <p className="text-neutral-200 leading-relaxed whitespace-pre-wrap">
                    {m.text}
                  </p>
                </div>
              ))}
              {isBusy && (
                <div className="flex items-center gap-2 text-xs text-neutral-400">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FF4026]" />
                  <span>Agent กำลังประมวลผล...</span>
                </div>
              )}
            </div>

            {/* Quick Commands */}
            <div className="flex flex-wrap gap-1">
              {[
                'คิด Big Idea เพิ่มอีก 3 แบบ',
                'ทำโชว์นี้ให้เหมาะกับงบประหยัด',
                'สร้าง Running Order',
              ].map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => handleSendChat(cmd)}
                  className="px-2 py-1 text-[10px] border border-neutral-700 hover:border-[#FF4026] text-neutral-300"
                >
                  {cmd}
                </button>
              ))}
            </div>

            {/* Chat Input */}
            <div className="flex gap-1.5">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSendChat();
                }}
                placeholder="สั่งการ AI Agent..."
                className="flex-1 px-2.5 py-2 text-xs bg-neutral-900 border border-neutral-700 text-white focus:outline-none focus:border-[#FF4026]"
              />
              <button
                type="button"
                onClick={() => handleSendChat()}
                disabled={isBusy}
                className="px-3 py-2 bg-[#FF4026] text-white hover:bg-white hover:text-[#101010] transition-colors"
                aria-label="ส่งคำสั่ง"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
