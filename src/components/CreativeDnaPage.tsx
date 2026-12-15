import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Plus, Sparkles } from 'lucide-react';
import {
  ACQUISITION_SOURCES,
  CREATIVE_INTERESTS,
  CREATIVE_SKILLS_LIST,
  USER_NEEDS_OPTIONS,
  USER_SEGMENTS,
} from '../data/creakaSeed';
import type { CreativeDnaProfile, LeadRecord } from '../types/creaka';

interface CreativeDnaPageProps {
  profiles: CreativeDnaProfile[];
  activeProfileId: string;
  onSelectProfile: (id: string) => void;
  onSaveProfile: (profile: CreativeDnaProfile) => Promise<void> | void;
  onCreateProfile: (type: 'creator' | 'artist') => void;
  currentLead: LeadRecord;
  onSaveLead: (lead: LeadRecord) => Promise<void> | void;
  onDeletePersonalData: () => void;
}

function calcAgeFromDob(dob: string): number | '' {
  if (!dob) return '';
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return '';
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age >= 0 && age < 120 ? age : '';
}

export const CreativeDnaPage: React.FC<CreativeDnaPageProps> = ({
  profiles,
  activeProfileId,
  onSelectProfile,
  onSaveProfile,
  onCreateProfile,
  currentLead,
  onSaveLead,
  onDeletePersonalData,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const profile = profiles.find((p) => p.id === activeProfileId) ?? profiles[0];

  const updateProfileField = (updater: (prev: CreativeDnaProfile) => CreativeDnaProfile) => {
    const updated = updater(profile);
    // Compute completion percent
    let filled = 0;
    const total = 12;
    if (updated.whoYouAre.fullName) filled++;
    if (updated.whoYouAre.stageName || updated.whoYouAre.nickname) filled++;
    if (updated.whoYouAre.creativeRole) filled++;
    if (updated.whatYouLove.favoriteMusicGenres) filled++;
    if (updated.whatYouLove.favoriteArtists) filled++;
    if (updated.whatYouLove.creativeInspiration) filled++;
    if (updated.whatYouLove.threeWords.some(Boolean)) filled++;
    if (updated.whatYouCanDo.skills.length > 0) filled++;
    if (updated.whatYouCanDo.uniquePerformanceStyle) filled++;
    if (updated.whatYouCanDo.dreamShow) filled++;
    if (updated.consent.privacyAcknowledged) filled++;
    if (updated.consent.aiAnalysisConsent) filled++;
    updated.completionPercent = Math.round((filled / total) * 100);
    updated.updatedAt = new Date().toISOString().slice(0, 10);
    onSaveProfile(updated);
  };

  const toggleArrayItem = (arr: string[], item: string) =>
    arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateProfileField((prev) => ({
          ...prev,
          whoYouAre: { ...prev.whoYouAre, photoDataUrl: reader.result as string },
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveAndRegisterLead = async () => {
    if (!profile.consent.privacyAcknowledged) {
      setErrorMessage('กรุณารับทราบประกาศความเป็นส่วนตัว (Privacy Notice) ก่อนบันทึกข้อมูล');
      return;
    }
    setIsSaving(true);
    setErrorMessage(null);
    try {
      const updatedLead: LeadRecord = {
        ...currentLead,
        fullName: profile.whoYouAre.fullName || currentLead.fullName,
        nickname: profile.whoYouAre.nickname || currentLead.nickname,
        stageName: profile.whoYouAre.stageName || currentLead.stageName,
        dateOfBirth: profile.whoYouAre.dateOfBirth || currentLead.dateOfBirth,
        age: profile.whoYouAre.age || currentLead.age,
        phone: profile.whoYouAre.phone || currentLead.phone,
        occupation: profile.whoYouAre.educationOrOccupation || currentLead.occupation,
        organization: profile.whoYouAre.organizationOrTeam || currentLead.organization,
        privacyAcknowledged: profile.consent.privacyAcknowledged,
        aiAnalysisConsent: profile.consent.aiAnalysisConsent,
        communityConsent: profile.consent.communityPublishConsent,
        leadStatus: profile.completionPercent >= 80 ? 'PROFILE COMPLETED' : 'REGISTERED',
        lastActiveDate: new Date().toISOString().slice(0, 10),
        consentUpdatedDate: new Date().toISOString().slice(0, 10),
      };
      await onSaveLead(updatedLead);
      setStatusMessage('บันทึก Creative DNA และข้อมูล Lead เรียบร้อยแล้ว');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลได้');
    } finally {
      setIsSaving(false);
    }
  };

  const handleGenerateDnaReport = async () => {
    if (!profile.consent.privacyAcknowledged || !profile.consent.aiAnalysisConsent) {
      setErrorMessage('กรุณายืนยันการรับทราบประกาศความเป็นส่วนตัวและยินยอมให้ AI วิเคราะห์ข้อมูลใน Step 04 ก่อน');
      setStep(4);
      return;
    }
    setIsAnalyzing(true);
    setErrorMessage(null);
    try {
      const resp = await fetch('/api/agents/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentId: 'dna',
          payload: {
            profileType: profile.profileType,
            whoYouAre: {
              stageName: profile.whoYouAre.stageName,
              creativeRole: profile.whoYouAre.creativeRole,
              educationOrOccupation: profile.whoYouAre.educationOrOccupation,
            },
            whatYouLove: profile.whatYouLove,
            whatYouCanDo: profile.whatYouCanDo,
          },
        }),
      });
      const result = await resp.json();
      if (!resp.ok) throw new Error(result.error || 'DNA Agent error');
      updateProfileField((prev) => ({
        ...prev,
        dnaReport: result.data,
      }));
      setStatusMessage('DNA Agent วิเคราะห์ Creative DNA Report สำเร็จแล้ว');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'DNA Agent failed');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-10 py-10 space-y-10">
      {/* Header & Profile Switcher */}
      <div className="border-b border-[#101010] dark:border-neutral-800 pb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-3">
          <p className="font-mono text-xs text-[#FF4026]">MY DNA / CREATOR &amp; ARTIST IDENTITY</p>
          <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight">
            CREATIVE DNA<span className="text-[#FF4026]">.</span>
          </h1>
          <p className="text-sm sm:text-base text-[#333333] dark:text-neutral-300 max-w-2xl">
            บันทึกตัวตน ความชอบ ทักษะ และข้อมูล Lead อย่างโปร่งใส เพื่อให้ DNA Agent ช่วยสกัดทิศทางโชว์ที่เหมาะกับคุณหรือศิลปินในสังกัด
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={profile.id}
            onChange={(e) => onSelectProfile(e.target.value)}
            className="px-3 py-2 text-xs font-medium border border-[#101010] dark:border-neutral-700 bg-white dark:bg-neutral-950"
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                [{p.profileType.toUpperCase()}] {p.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onCreateProfile('creator')}
            className="px-3 py-2 text-xs font-mono border border-[#101010] dark:border-neutral-700 hover:bg-[#101010] hover:text-white inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>CREATOR</span>
          </button>
          <button
            type="button"
            onClick={() => onCreateProfile('artist')}
            className="px-3 py-2 text-xs font-mono border border-[#FF4026] text-[#FF4026] hover:bg-[#FF4026] hover:text-white inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>ARTIST</span>
          </button>
        </div>
      </div>

      {/* Stepper with Red Progress Bar */}
      <div className="space-y-3">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {[
            { num: 1 as const, label: '01 / WHO YOU ARE' },
            { num: 2 as const, label: '02 / WHAT YOU LOVE' },
            { num: 3 as const, label: '03 / WHAT YOU CAN DO' },
            { num: 4 as const, label: '04 / CONSENT & LEAD' },
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => setStep(s.num)}
              className={`p-3.5 border text-left font-mono text-xs transition-colors ${
                step === s.num
                  ? 'border-[#FF4026] bg-[#101010] text-white font-bold'
                  : 'border-[#D9D9D9] dark:border-neutral-800 hover:border-[#101010]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="h-1.5 bg-[#F0F0F0] dark:bg-neutral-800 w-full">
          <div
            className="h-full bg-[#FF4026] transition-all"
            style={{ width: `${profile.completionPercent}%` }}
          />
        </div>
        <p className="font-mono text-xs text-[#808080] tabular-nums">
          PROFILE COMPLETION: {profile.completionPercent}%
        </p>
      </div>

      {errorMessage && (
        <div role="alert" className="border border-[#FF4026] bg-red-50 dark:bg-red-950/30 p-4 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[#FF4026] shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}
      {statusMessage && (
        <div className="border border-[#101010] bg-[#F0F0F0] dark:bg-neutral-900 p-4 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#FF4026] shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Questionnaire Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 border border-[#101010] dark:border-neutral-800 p-6 sm:p-8 bg-white dark:bg-neutral-950 space-y-6">
          {step === 1 && (
            <div className="space-y-5">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-4xl font-bold text-[#FF4026]">01</span>
                <h2 className="font-display text-2xl font-bold">WHO YOU ARE</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <label className="block text-xs font-semibold mb-1">ชื่อโปรไฟล์ (Profile Title)</label>
                  <input
                    type="text"
                    value={profile.title}
                    onChange={(e) => updateProfileField((p) => ({ ...p, title: e.target.value }))}
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">บทบาทสร้างสรรค์ (Creative Role)</label>
                  <input
                    type="text"
                    value={profile.whoYouAre.creativeRole}
                    onChange={(e) =>
                      updateProfileField((p) => ({
                        ...p,
                        whoYouAre: { ...p.whoYouAre, creativeRole: e.target.value },
                      }))
                    }
                    placeholder="เช่น Choreographer, Show Director, Artist"
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">ชื่อ-นามสกุล</label>
                  <input
                    type="text"
                    value={profile.whoYouAre.fullName}
                    onChange={(e) =>
                      updateProfileField((p) => ({
                        ...p,
                        whoYouAre: { ...p.whoYouAre, fullName: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">ชื่อเล่น / Stage Name</label>
                  <input
                    type="text"
                    value={profile.whoYouAre.stageName}
                    onChange={(e) =>
                      updateProfileField((p) => ({
                        ...p,
                        whoYouAre: { ...p.whoYouAre, stageName: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">วันเดือนปีเกิด (คำนวณอายุอัตโนมัติ)</label>
                  <input
                    type="date"
                    value={profile.whoYouAre.dateOfBirth}
                    onChange={(e) => {
                      const dob = e.target.value;
                      updateProfileField((p) => ({
                        ...p,
                        whoYouAre: {
                          ...p.whoYouAre,
                          dateOfBirth: dob,
                          age: calcAgeFromDob(dob),
                        },
                      }));
                    }}
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">อายุ (อัตโนมัติ)</label>
                  <input
                    type="text"
                    readOnly
                    value={profile.whoYouAre.age ? `${profile.whoYouAre.age} ปี` : '-'}
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-[#F0F0F0] dark:bg-neutral-900 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">ส่วนสูง / น้ำหนัก (ไม่บังคับ)</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="ส่วนสูง cm"
                      value={profile.whoYouAre.heightCm}
                      onChange={(e) =>
                        updateProfileField((p) => ({
                          ...p,
                          whoYouAre: { ...p.whoYouAre, heightCm: e.target.value },
                        }))
                      }
                      className="px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                    />
                    <input
                      type="text"
                      placeholder="น้ำหนัก kg"
                      value={profile.whoYouAre.weightKg}
                      onChange={(e) =>
                        updateProfileField((p) => ({
                          ...p,
                          whoYouAre: { ...p.whoYouAre, weightKg: e.target.value },
                        }))
                      }
                      className="px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">เบอร์โทรศัพท์ (ไม่บังคับ)</label>
                  <input
                    type="tel"
                    value={profile.whoYouAre.phone}
                    onChange={(e) =>
                      updateProfileField((p) => ({
                        ...p,
                        whoYouAre: { ...p.whoYouAre, phone: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">การศึกษา / อาชีพ</label>
                  <input
                    type="text"
                    value={profile.whoYouAre.educationOrOccupation}
                    onChange={(e) =>
                      updateProfileField((p) => ({
                        ...p,
                        whoYouAre: { ...p.whoYouAre, educationOrOccupation: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">สังกัด / ค่าย / ทีม</label>
                  <input
                    type="text"
                    value={profile.whoYouAre.organizationOrTeam}
                    onChange={(e) =>
                      updateProfileField((p) => ({
                        ...p,
                        whoYouAre: { ...p.whoYouAre, organizationOrTeam: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Social Media (IG / TikTok / YouTube)</label>
                  <input
                    type="text"
                    value={profile.whoYouAre.socialMedia}
                    onChange={(e) =>
                      updateProfileField((p) => ({
                        ...p,
                        whoYouAre: { ...p.whoYouAre, socialMedia: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Profile Photo</label>
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="text-xs" />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-4xl font-bold text-[#FF4026]">02</span>
                <h2 className="font-display text-2xl font-bold">WHAT YOU LOVE</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <label className="block text-xs font-semibold mb-1">แนวเพลงที่ชื่นชอบ</label>
                  <input
                    type="text"
                    value={profile.whatYouLove.favoriteMusicGenres}
                    onChange={(e) =>
                      updateProfileField((p) => ({
                        ...p,
                        whatYouLove: { ...p.whatYouLove, favoriteMusicGenres: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">ศิลปินต้นแบบ</label>
                  <input
                    type="text"
                    value={profile.whatYouLove.favoriteArtists}
                    onChange={(e) =>
                      updateProfileField((p) => ({
                        ...p,
                        whatYouLove: { ...p.whatYouLove, favoriteArtists: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Creative Inspiration</label>
                  <input
                    type="text"
                    value={profile.whatYouLove.creativeInspiration}
                    onChange={(e) =>
                      updateProfileField((p) => ({
                        ...p,
                        whatYouLove: { ...p.whatYouLove, creativeInspiration: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">งานอดิเรก</label>
                  <input
                    type="text"
                    value={profile.whatYouLove.hobbies}
                    onChange={(e) =>
                      updateProfileField((p) => ({
                        ...p,
                        whatYouLove: { ...p.whatYouLove, hobbies: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">ความสามารถพิเศษ</label>
                  <input
                    type="text"
                    value={profile.whatYouLove.specialSkills}
                    onChange={(e) =>
                      updateProfileField((p) => ({
                        ...p,
                        whatYouLove: { ...p.whatYouLove, specialSkills: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">นิยามตัวเอง 3 คำ</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[0, 1, 2].map((i) => (
                      <input
                        key={i}
                        type="text"
                        placeholder={`คำที่ 0${i + 1}`}
                        value={profile.whatYouLove.threeWords[i]}
                        onChange={(e) => {
                          const next: [string, string, string] = [...profile.whatYouLove.threeWords] as [
                            string,
                            string,
                            string,
                          ];
                          next[i] = e.target.value;
                          updateProfileField((p) => ({
                            ...p,
                            whatYouLove: { ...p.whatYouLove, threeWords: next },
                          }));
                        }}
                        className="px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">สีที่ชอบ</label>
                  <input
                    type="text"
                    value={profile.whatYouLove.favoriteColor}
                    onChange={(e) =>
                      updateProfileField((p) => ({
                        ...p,
                        whatYouLove: { ...p.whatYouLove, favoriteColor: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">สไตล์การแต่งตัว</label>
                  <input
                    type="text"
                    value={profile.whatYouLove.fashionStyle}
                    onChange={(e) =>
                      updateProfileField((p) => ({
                        ...p,
                        whatYouLove: { ...p.whatYouLove, fashionStyle: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">รูปแบบโชว์ที่ชื่นชอบ</label>
                  <input
                    type="text"
                    value={profile.whatYouLove.favoriteShowFormats}
                    onChange={(e) =>
                      updateProfileField((p) => ({
                        ...p,
                        whatYouLove: { ...p.whatYouLove, favoriteShowFormats: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-4xl font-bold text-[#FF4026]">03</span>
                <h2 className="font-display text-2xl font-bold">WHAT YOU CAN DO</h2>
              </div>
              <div>
                <p className="text-xs font-semibold mb-2">ทักษะความสามารถที่มีจริง (เลือกได้หลายข้อ)</p>
                <div className="flex flex-wrap gap-2">
                  {CREATIVE_SKILLS_LIST.map((skill) => {
                    const active = profile.whatYouCanDo.skills.includes(skill);
                    return (
                      <button
                        key={skill}
                        type="button"
                        onClick={() =>
                          updateProfileField((p) => ({
                            ...p,
                            whatYouCanDo: {
                              ...p.whatYouCanDo,
                              skills: toggleArrayItem(p.whatYouCanDo.skills, skill),
                            },
                          }))
                        }
                        className={`px-3 py-1.5 text-xs border transition-colors ${
                          active
                            ? 'bg-[#101010] text-white border-[#101010]'
                            : 'border-[#D9D9D9] dark:border-neutral-700'
                        }`}
                      >
                        {skill}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-4 text-sm">
                <div>
                  <label className="block text-xs font-semibold mb-1">สไตล์การแสดงที่เป็นเอกลักษณ์</label>
                  <textarea
                    rows={2}
                    value={profile.whatYouCanDo.uniquePerformanceStyle}
                    onChange={(e) =>
                      updateProfileField((p) => ({
                        ...p,
                        whatYouCanDo: { ...p.whatYouCanDo, uniquePerformanceStyle: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">ประสบการณ์และผลงาน</label>
                  <textarea
                    rows={2}
                    value={profile.whatYouCanDo.experienceAndWorks}
                    onChange={(e) =>
                      updateProfileField((p) => ({
                        ...p,
                        whatYouCanDo: { ...p.whatYouCanDo, experienceAndWorks: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">โชว์ในฝัน (Dream Show)</label>
                  <input
                    type="text"
                    value={profile.whatYouCanDo.dreamShow}
                    onChange={(e) =>
                      updateProfileField((p) => ({
                        ...p,
                        whatYouCanDo: { ...p.whatYouCanDo, dreamShow: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Portfolio Links</label>
                  <input
                    type="url"
                    value={profile.whatYouCanDo.portfolioLinks}
                    onChange={(e) =>
                      updateProfileField((p) => ({
                        ...p,
                        whatYouCanDo: { ...p.whatYouCanDo, portfolioLinks: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-6">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-4xl font-bold text-[#FF4026]">04</span>
                <h2 className="font-display text-2xl font-bold">LEAD &amp; PDPA CONSENT</h2>
              </div>

              {/* Lead Segmentation Fields */}
              <div className="space-y-4 text-xs">
                <div>
                  <p className="font-semibold mb-2">บทบาทวิชาชีพ (User Segment)</p>
                  <div className="flex flex-wrap gap-1.5">
                    {USER_SEGMENTS.map((seg) => {
                      const active = currentLead.userSegments.includes(seg);
                      return (
                        <button
                          key={seg}
                          type="button"
                          onClick={() =>
                            onSaveLead({
                              ...currentLead,
                              userSegments: toggleArrayItem(currentLead.userSegments, seg),
                            })
                          }
                          className={`px-2.5 py-1 border ${
                            active
                              ? 'bg-[#101010] text-white border-[#101010]'
                              : 'border-[#D9D9D9] dark:border-neutral-700'
                          }`}
                        >
                          {seg}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="font-semibold mb-2">ความสนใจสร้างสรรค์ (Creative Interest)</p>
                  <div className="flex flex-wrap gap-1.5">
                    {CREATIVE_INTERESTS.map((intItem) => {
                      const active = currentLead.creativeInterests.includes(intItem);
                      return (
                        <button
                          key={intItem}
                          type="button"
                          onClick={() =>
                            onSaveLead({
                              ...currentLead,
                              creativeInterests: toggleArrayItem(currentLead.creativeInterests, intItem),
                            })
                          }
                          className={`px-2.5 py-1 border ${
                            active
                              ? 'bg-[#101010] text-white border-[#101010]'
                              : 'border-[#D9D9D9] dark:border-neutral-700'
                          }`}
                        >
                          {intItem}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="font-semibold mb-2">คุณต้องการให้ CreAkA ช่วยเรื่องอะไร?</p>
                  <div className="flex flex-wrap gap-1.5">
                    {USER_NEEDS_OPTIONS.map((need) => {
                      const active = currentLead.userNeeds.includes(need);
                      return (
                        <button
                          key={need}
                          type="button"
                          onClick={() =>
                            onSaveLead({
                              ...currentLead,
                              userNeeds: toggleArrayItem(currentLead.userNeeds, need),
                            })
                          }
                          className={`px-2.5 py-1 border ${
                            active
                              ? 'bg-[#FF4026] text-white border-[#FF4026]'
                              : 'border-[#D9D9D9] dark:border-neutral-700'
                          }`}
                        >
                          {need}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">คุณรู้จัก CreAkA จากช่องทางใด?</label>
                    <select
                      value={currentLead.acquisitionSource}
                      onChange={(e) =>
                        onSaveLead({ ...currentLead, acquisitionSource: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-white dark:bg-neutral-950"
                    >
                      {ACQUISITION_SOURCES.map((src) => (
                        <option key={src} value={src}>
                          {src}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Email (สำหรับการติดต่อและบันทึกโปรเจกต์)</label>
                    <input
                      type="email"
                      value={currentLead.email}
                      onChange={(e) => onSaveLead({ ...currentLead, email: e.target.value })}
                      className="w-full px-3 py-2 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent"
                    />
                  </div>
                </div>
              </div>

              {/* PDPA Privacy Notice & Granular Consents */}
              <div className="border border-[#101010] dark:border-neutral-700 bg-[#F0F0F0] dark:bg-neutral-900 p-4 space-y-3 text-xs">
                <p className="font-bold">ประกาศความเป็นส่วนตัวและสิทธิ PDPA (Privacy Notice v1.0)</p>
                <p className="text-[#333333] dark:text-neutral-300 leading-relaxed">
                  CreAkA เก็บข้อมูลเฉพาะที่จำเป็นต่อการออกแบบโชว์และการวิเคราะห์ Creative DNA ของคุณ ข้อมูลติดต่อส่วนตัวจะถูกแยกเก็บอย่างปลอดภัยและไม่ส่งให้ AI Agents โดยไม่จำเป็น คุณสามารถแก้ไขหรือถอนความยินยอมได้ตลอดเวลา
                </p>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={profile.consent.privacyAcknowledged}
                    onChange={(e) =>
                      updateProfileField((p) => ({
                        ...p,
                        consent: { ...p.consent, privacyAcknowledged: e.target.checked },
                      }))
                    }
                    className="mt-0.5"
                  />
                  <span>รับทราบประกาศความเป็นส่วนตัว (จำเป็นสำหรับการบันทึกข้อมูล)</span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={profile.consent.aiAnalysisConsent}
                    onChange={(e) =>
                      updateProfileField((p) => ({
                        ...p,
                        consent: { ...p.consent, aiAnalysisConsent: e.target.checked },
                      }))
                    }
                    className="mt-0.5"
                  />
                  <span>ยินยอมให้นำข้อมูลสไตล์ ความชอบ และทักษะไปวิเคราะห์ด้วย DNA Agent</span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={currentLead.marketingConsent}
                    onChange={(e) =>
                      onSaveLead({ ...currentLead, marketingConsent: e.target.checked })
                    }
                    className="mt-0.5"
                  />
                  <span>(ไม่บังคับ) ยินยอมรับข่าวสาร เวิร์กชอป และอัปเดตจาก CreAkA</span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={profile.consent.communityPublishConsent}
                    onChange={(e) =>
                      updateProfileField((p) => ({
                        ...p,
                        consent: { ...p.consent, communityPublishConsent: e.target.checked },
                      }))
                    }
                    className="mt-0.5"
                  />
                  <span>(ไม่บังคับ) ยินยอมให้เผยแพร่โปรเจกต์หรือคอลเลกชันที่เลือกในหน้า Community</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleSaveAndRegisterLead}
                  disabled={isSaving}
                  className="px-5 py-2.5 text-xs font-mono font-bold bg-[#101010] text-white hover:bg-[#FF4026] transition-colors"
                >
                  {isSaving ? 'SAVING...' : 'SAVE PROFILE & CONSENT'}
                </button>
                <button
                  type="button"
                  onClick={onDeletePersonalData}
                  className="px-4 py-2.5 text-xs font-mono border border-[#D9D9D9] text-[#808080] hover:text-[#FF4026] hover:border-[#FF4026]"
                >
                  ถอนความยินยอม / ลบข้อมูลส่วนตัว
                </button>
              </div>
            </div>
          )}

          {/* Step Footer Actions */}
          <div className="pt-4 border-t border-[#D9D9D9] dark:border-neutral-800 flex items-center justify-between">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4)}
              className="px-4 py-2 text-xs font-mono border border-[#D9D9D9] disabled:opacity-40"
            >
              ← PREVIOUS
            </button>
            <button
              type="button"
              onClick={handleGenerateDnaReport}
              disabled={isAnalyzing}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010] disabled:opacity-60 transition-colors"
            >
              {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>RUN DNA AGENT</span>
            </button>
            <button
              type="button"
              disabled={step === 4}
              onClick={() => setStep((s) => Math.min(4, s + 1) as 1 | 2 | 3 | 4)}
              className="px-4 py-2 text-xs font-mono border border-[#101010] disabled:opacity-40"
            >
              NEXT →
            </button>
          </div>
        </div>

        {/* Right Artist Identity Document & DNA Report */}
        <aside className="lg:col-span-5 border border-[#101010] dark:border-neutral-800 bg-[#F0F0F0] dark:bg-neutral-900 p-6 space-y-5">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#D9D9D9] dark:border-neutral-800">
            <div>
              <p className="font-mono text-[11px] text-[#FF4026]">
                ARTIST IDENTITY DOCUMENT · {profile.profileType.toUpperCase()}
              </p>
              <h3 className="font-display text-2xl font-bold mt-1">
                {profile.whoYouAre.stageName || profile.whoYouAre.fullName || 'UNNAMED CREATOR'}
              </h3>
              <p className="text-xs text-[#333333] dark:text-neutral-300">
                {profile.whoYouAre.creativeRole} · {profile.whoYouAre.organizationOrTeam}
              </p>
            </div>
            {profile.whoYouAre.photoDataUrl && (
              <img
                src={profile.whoYouAre.photoDataUrl}
                alt="Creator portrait"
                referrerPolicy="no-referrer"
                className="w-16 h-16 object-cover grayscale border border-[#101010] shrink-0"
              />
            )}
          </div>

          {!profile.dnaReport ? (
            <div className="py-10 text-center space-y-2 border border-dashed border-[#808080] p-4">
              <p className="text-sm font-semibold">ยังไม่ได้สร้าง Creative DNA Report</p>
              <p className="text-xs text-[#333333] dark:text-neutral-400">
                กรอกข้อมูลตัวตน ความชอบ และทักษะ แล้วกด RUN DNA AGENT เพื่อสังเคราะห์รายงาน
              </p>
            </div>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="bg-white dark:bg-neutral-950 border border-[#D9D9D9] dark:border-neutral-800 p-3">
                <p className="font-mono text-[10px] text-[#808080] mb-1">
                  USER-PROVIDED EVIDENCE SUMMARY
                </p>
                <p className="leading-relaxed">{profile.dnaReport.userProvidedEvidenceSummary}</p>
              </div>

              {[
                { label: 'CREATIVE IDENTITY (AI Suggestion)', val: profile.dnaReport.creativeIdentity },
                { label: 'CREATIVE PERSONALITY', val: profile.dnaReport.creativePersonality },
                { label: 'CREATIVE STYLE', val: profile.dnaReport.creativeStyle },
                { label: 'PERFORMANCE DNA', val: profile.dnaReport.performanceDna },
                { label: 'VISUAL DNA', val: profile.dnaReport.visualDna },
                { label: 'CREATIVE POTENTIAL', val: profile.dnaReport.creativePotential },
              ].map((block) => (
                <div key={block.label} className="space-y-0.5">
                  <p className="font-mono text-[10px] font-bold text-[#FF4026]">{block.label}</p>
                  <p className="text-[#101010] dark:text-neutral-200 leading-relaxed">{block.val}</p>
                </div>
              ))}

              <div>
                <p className="font-mono text-[10px] font-bold text-[#FF4026] mb-1">
                  RECOMMENDED REFERENCE DIRECTION
                </p>
                <ul className="list-disc pl-4 space-y-1">
                  {profile.dnaReport.recommendedReferenceDirection.map((dir, i) => (
                    <li key={i}>{dir}</li>
                  ))}
                </ul>
              </div>

              <p className="text-[11px] text-[#808080] pt-2 border-t border-[#D9D9D9] dark:border-neutral-800">
                {profile.dnaReport.aiDisclaimer}
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
