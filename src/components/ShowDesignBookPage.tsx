import React from 'react';
import { Download, Printer } from 'lucide-react';
import type { ReferenceItem, ShowProject } from '../types/creaka';

interface ShowDesignBookPageProps {
  project: ShowProject;
  references: ReferenceItem[];
  onGoToStudio: () => void;
}

export const ShowDesignBookPage: React.FC<ShowDesignBookPageProps> = ({
  project,
  references,
  onGoToStudio,
}) => {
  const sc = project.showConcept;
  const projectRefs = references.filter(
    (r) => project.referenceIds.includes(r.id) || r.projectId === project.id
  );

  const handleExportBook = () => {
    const text = sc
      ? `# ${sc.showTitle}\n\n## Big Idea\n${sc.bigIdea}\n\n## Creative Concept\n${sc.creativeConcept}\n\n## Show Structure\n- Opening: ${sc.showStructure.opening}\n- Development: ${sc.showStructure.development}\n- Climax: ${sc.showStructure.climax}\n- Ending: ${sc.showStructure.ending}\n\n## Signature Moment\n${sc.signatureMoment}`
      : `# ${project.brief.projectName}\nShow Concept Book pending generation in AI Studio.`;
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.brief.projectName.replace(/\s+/g, '_')}_Show_Concept_Book.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-10 py-10 space-y-10">
      <div className="border-b border-[#101010] dark:border-neutral-800 pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-[#FF4026]">SHOW DESIGN / DIGITAL CREATIVE CONCEPT BOOK</p>
          <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight mt-1">
            {sc ? sc.showTitle : project.brief.projectName}
          </h1>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2.5 text-xs font-mono border border-[#101010] inline-flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            <span>PRINT / PDF</span>
          </button>
          <button
            type="button"
            onClick={handleExportBook}
            className="px-4 py-2.5 text-xs font-mono font-bold bg-[#101010] text-white hover:bg-[#FF4026] inline-flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            <span>EXPORT BOOK</span>
          </button>
        </div>
      </div>

      {!sc ? (
        <div className="border border-[#101010] p-10 text-center space-y-4">
          <p className="text-lg font-bold">ยังไม่ได้สร้าง Master Show Concept Book สำหรับโปรเจกต์นี้</p>
          <p className="text-sm text-[#808080]">
            เข้าไปที่ AI Creative Studio เพื่ออนุมัติ Big Idea (Gate 01) และสั่ง Show Design Agent ทำงาน
          </p>
          <button
            type="button"
            onClick={onGoToStudio}
            className="px-6 py-3 text-xs font-mono font-bold bg-[#FF4026] text-white"
          >
            OPEN IN AI STUDIO →
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="border border-[#101010] p-6 space-y-3">
              <p className="font-mono text-xs text-[#FF4026] font-bold">BIG IDEA &amp; RATIONALE</p>
              <p className="text-lg font-bold">{sc.bigIdea}</p>
              <p className="text-sm leading-relaxed">{sc.creativeConcept}</p>
              <p className="text-xs text-[#333333] dark:text-neutral-300">{sc.creativeRationale}</p>
            </div>
            <div className="border border-[#101010] p-6 bg-[#101010] text-white space-y-3">
              <p className="font-mono text-xs text-[#FF4026] font-bold">SIGNATURE MOMENT</p>
              <p className="text-lg font-bold">{sc.signatureMoment}</p>
              <p className="text-xs text-neutral-300">Key Message: {sc.keyMessage}</p>
              <p className="text-xs text-neutral-300">Mood &amp; Tone: {sc.moodAndTone}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            {[
              { title: 'MUSIC DIRECTION', body: sc.musicDirection },
              { title: 'CHOREOGRAPHY', body: sc.choreographyDirection },
              { title: 'PERFORMANCE', body: sc.performanceDirection },
              { title: 'COSTUME', body: sc.costumeDirection },
              { title: 'STAGE DESIGN', body: sc.stageDesign },
              { title: 'LIGHTING', body: sc.lightingDirection },
              { title: 'VISUAL & MULTIMEDIA', body: sc.visualAndMultimedia },
              { title: 'SPECIAL EFFECTS', body: sc.specialEffects },
            ].map((d) => (
              <div key={d.title} className="border border-[#D9D9D9] dark:border-neutral-800 p-4 space-y-1.5">
                <p className="font-mono font-bold text-[#FF4026]">{d.title}</p>
                <p className="leading-relaxed">{d.body}</p>
              </div>
            ))}
          </div>

          <div className="border border-[#D9D9D9] p-5 text-xs space-y-2">
            <p className="font-mono font-bold">REFERENCE CREDITS</p>
            {projectRefs.map((r) => (
              <p key={r.id}>
                • {r.title} ({r.sourcePlatform}) {r.originalUrl ? `— ${r.originalUrl}` : ''}
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
