import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { USER_SEGMENTS } from '../data/creakaSeed';
import { AdminAuthPanel } from './AdminAndSettingsPages';
import type { MemberAccount, PageId } from '../types/creaka';

interface MemberAuthPageProps {
  memberToken: string | null;
  currentMember: MemberAccount | null;
  dnaCompletionPercent: number;
  projectsCount: number;
  onAuthSuccess: (member: MemberAccount, token: string, mode: 'register' | 'login') => void;
  onMemberUpdated: (member: MemberAccount) => void;
  onLogout: () => void;
  onNavigate: (page: PageId) => void;
  onAdminUnlocked?: (token: string) => void;
}

export const MemberAuthPage: React.FC<MemberAuthPageProps> = ({
  memberToken,
  currentMember,
  dnaCompletionPercent,
  projectsCount,
  onAuthSuccess,
  onMemberUpdated,
  onLogout,
  onNavigate,
  onAdminUnlocked,
}) => {
  const [authTab, setAuthTab] = useState<'register' | 'login' | 'admin'>('register');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Register form state
  const [fullName, setFullName] = useState('');
  const [nickname, setNickname] = useState('');
  const [stageName, setStageName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [organization, setOrganization] = useState('');
  const [creativeRole, setCreativeRole] = useState(USER_SEGMENTS[0] || 'Creative Show');
  const [selectedSegments, setSelectedSegments] = useState<string[]>(['Creative Show']);
  const [favoriteMusicGenres, setFavoriteMusicGenres] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(true);
  const [aiAnalysisConsent, setAiAnalysisConsent] = useState(true);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [communityConsent, setCommunityConsent] = useState(true);

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Edit profile state (when logged in)
  const [isEditing, setIsEditing] = useState(false);
  const [editFullName, setEditFullName] = useState(currentMember?.fullName || '');
  const [editNickname, setEditNickname] = useState(currentMember?.nickname || '');
  const [editStageName, setEditStageName] = useState(currentMember?.stageName || '');
  const [editPhone, setEditPhone] = useState(currentMember?.phone || '');
  const [editOrg, setEditOrg] = useState(currentMember?.organization || '');
  const [editRole, setEditRole] = useState(currentMember?.creativeRole || 'Creative Show');
  const [editMusic, setEditMusic] = useState(currentMember?.favoriteMusicGenres || '');
  const [editAiConsent, setEditAiConsent] = useState(currentMember?.aiAnalysisConsent ?? true);
  const [editMktConsent, setEditMktConsent] = useState(currentMember?.marketingConsent ?? false);
  const [editCommConsent, setEditCommConsent] = useState(
    currentMember?.communityConsent ?? false
  );

  const toggleSegment = (seg: string) => {
    setSelectedSegments((prev) =>
      prev.includes(seg) ? (prev.length > 1 ? prev.filter((s) => s !== seg) : prev) : [...prev, seg]
    );
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (password !== confirmPassword) {
      setErrorMsg('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('กรุณากำหนดรหัสผ่านอย่างน้อย 6 ตัวอักษร');
      return;
    }
    if (!privacyAcknowledged) {
      setErrorMsg('กรุณายอมรับนโยบายความเป็นส่วนตัว (PDPA Privacy Notice) ก่อนสมัครสมาชิก');
      return;
    }

    setBusy(true);
    try {
      const resp = await fetch('/api/members/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          nickname: nickname.trim(),
          stageName: stageName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          organization: organization.trim(),
          creativeRole,
          userSegments: selectedSegments,
          favoriteMusicGenres: favoriteMusicGenres.trim(),
          password,
          privacyAcknowledged,
          aiAnalysisConsent,
          marketingConsent,
          communityConsent,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'สมัครสมาชิกไม่สำเร็จ');
      }
      setPassword('');
      setConfirmPassword('');
      setSuccessMsg('สมัครสมาชิก CreAkA สำเร็จ ระบบสร้าง Creative DNA และเชื่อมบัญชีของคุณแล้ว');
      onAuthSuccess(data.member as MemberAccount, data.token as string, 'register');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการสมัครสมาชิก');
    } finally {
      setBusy(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      const resp = await fetch('/api/members/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginEmail.trim(),
          password: loginPassword,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'เข้าสู่ระบบไม่สำเร็จ');
      }
      setLoginPassword('');
      setSuccessMsg('เข้าสู่ระบบสมาชิกเรียบร้อยแล้ว');
      onAuthSuccess(data.member as MemberAccount, data.token as string, 'login');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'เข้าสู่ระบบไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  };

  const startEditingProfile = () => {
    if (!currentMember) return;
    setEditFullName(currentMember.fullName);
    setEditNickname(currentMember.nickname);
    setEditStageName(currentMember.stageName);
    setEditPhone(currentMember.phone);
    setEditOrg(currentMember.organization);
    setEditRole(currentMember.creativeRole);
    setEditMusic(currentMember.favoriteMusicGenres);
    setEditAiConsent(currentMember.aiAnalysisConsent);
    setEditMktConsent(currentMember.marketingConsent);
    setEditCommConsent(currentMember.communityConsent);
    setIsEditing(true);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSaveProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberToken) return;
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const resp = await fetch('/api/members/me', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${memberToken}`,
        },
        body: JSON.stringify({
          fullName: editFullName.trim(),
          nickname: editNickname.trim(),
          stageName: editStageName.trim(),
          phone: editPhone.trim(),
          organization: editOrg.trim(),
          creativeRole: editRole,
          favoriteMusicGenres: editMusic.trim(),
          aiAnalysisConsent: editAiConsent,
          marketingConsent: editMktConsent,
          communityConsent: editCommConsent,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'อัปเดตข้อมูลสมาชิกไม่สำเร็จ');
      }
      onMemberUpdated(data.member as MemberAccount);
      setIsEditing(false);
      setSuccessMsg('บันทึกข้อมูลสมาชิกและการตั้งค่า PDPA เรียบร้อยแล้ว');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'อัปเดตข้อมูลไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  };

  // SIGNED-IN MEMBER DASHBOARD
  if (memberToken && currentMember) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 space-y-8">
        <div className="border-b border-[#101010] dark:border-neutral-800 pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-[#FF4026] flex items-center gap-1.5">
              <UserCheck className="w-4 h-4" />
              <span>ACTIVE CREAKA MEMBER · {currentMember.uid.slice(0, 12).toUpperCase()}</span>
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight mt-1">
              {currentMember.stageName || currentMember.fullName}
              <span className="text-[#FF4026]">.</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#333333] dark:text-neutral-300 mt-1">
              {currentMember.email} · {currentMember.creativeRole}
              {currentMember.organization ? ` · ${currentMember.organization}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={startEditingProfile}
              className="px-4 py-2.5 text-xs font-mono font-bold border border-[#101010] dark:border-neutral-700 hover:bg-[#101010] hover:text-white transition-colors"
            >
              EDIT MEMBER PROFILE
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="px-4 py-2.5 text-xs font-mono font-bold bg-[#101010] text-white hover:bg-[#FF4026] transition-colors inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>SIGN OUT</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div role="alert" className="border border-[#FF4026] p-3 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[#FF4026] shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="border border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/20 p-3 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Member Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-l border-[#101010] dark:border-neutral-800">
          {[
            { label: 'MEMBER SINCE', val: currentMember.registrationDate },
            { label: 'CREATIVE DNA', val: `${dnaCompletionPercent}%` },
            { label: 'SHOW PROJECTS', val: String(projectsCount) },
            {
              label: 'COMMUNITY PUBLISH',
              val: currentMember.communityConsent ? 'ENABLED' : 'PRIVATE',
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="p-5 border-r border-b border-[#101010] dark:border-neutral-800 bg-white dark:bg-neutral-950"
            >
              <p className="font-mono text-[10px] text-[#808080]">{stat.label}</p>
              <p className="font-display text-2xl sm:text-3xl font-bold mt-1 tabular-nums">
                {stat.val}
              </p>
            </div>
          ))}
        </div>

        {isEditing ? (
          <form
            onSubmit={handleSaveProfileUpdate}
            className="border-2 border-[#101010] dark:border-neutral-700 p-6 space-y-5 text-xs bg-[#F0F0F0]/40 dark:bg-neutral-900"
          >
            <p className="font-mono font-bold text-[#FF4026]">UPDATE MEMBER PROFILE &amp; PDPA</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block font-mono text-[10px] text-[#808080] mb-1">
                  FULL NAME *
                </label>
                <input
                  type="text"
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-[#808080] mb-1">
                  STAGE NAME
                </label>
                <input
                  type="text"
                  value={editStageName}
                  onChange={(e) => setEditStageName(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-[#808080] mb-1">
                  NICKNAME
                </label>
                <input
                  type="text"
                  value={editNickname}
                  onChange={(e) => setEditNickname(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-[#808080] mb-1">PHONE</label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-[#808080] mb-1">
                  ORGANIZATION / TEAM
                </label>
                <input
                  type="text"
                  value={editOrg}
                  onChange={(e) => setEditOrg(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-[#808080] mb-1">
                  PRIMARY CREATIVE ROLE
                </label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                >
                  {USER_SEGMENTS.map((seg) => (
                    <option key={seg} value={seg}>
                      {seg}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block font-mono text-[10px] text-[#808080] mb-1">
                  MUSIC &amp; SHOW INSPIRATION
                </label>
                <input
                  type="text"
                  value={editMusic}
                  onChange={(e) => setEditMusic(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D9D9D9] bg-white dark:bg-neutral-950"
                />
              </div>
            </div>

            <div className="space-y-2 border-t border-[#D9D9D9] dark:border-neutral-800 pt-4">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editAiConsent}
                  onChange={(e) => setEditAiConsent(e.target.checked)}
                />
                <span>ยินยอมให้ AI วิเคราะห์ Creative DNA และแนะนำ Show Reference</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editCommConsent}
                  onChange={(e) => setEditCommConsent(e.target.checked)}
                />
                <span>ยินยอมให้เผยแพร่ Showcase / Reference บนหน้า Community</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editMktConsent}
                  onChange={(e) => setEditMktConsent(e.target.checked)}
                />
                <span>ยินยอมรับข่าวสาร กิจกรรม และอัปเดตฟีเจอร์จาก CreAkA</span>
              </label>
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2.5 font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010] inline-flex items-center gap-1.5"
              >
                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>SAVE PROFILE</span>
              </button>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-4 py-2.5 font-mono border border-[#101010]"
              >
                CANCEL
              </button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => onNavigate('dna')}
              className="p-6 border border-[#101010] dark:border-neutral-800 text-left hover:bg-[#101010] hover:text-white transition-colors space-y-2"
            >
              <p className="font-mono text-xs text-[#FF4026]">STEP 01 · IDENTITY</p>
              <p className="font-display text-xl font-bold">MY CREATIVE DNA</p>
              <p className="text-xs opacity-75">
                จัดการข้อมูลตัวตน 3 แกนหลัก และให้ AI ถอดรหัสเอกลักษณ์โชว์ของคุณ
              </p>
              <span className="inline-flex items-center gap-1 font-mono text-xs pt-2">
                OPEN MY DNA <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('studio')}
              className="p-6 border border-[#101010] dark:border-neutral-800 text-left hover:bg-[#101010] hover:text-white transition-colors space-y-2"
            >
              <p className="font-mono text-xs text-[#FF4026]">STEP 02 · CREATION</p>
              <p className="font-display text-xl font-bold">7 AI AGENTS STUDIO</p>
              <p className="text-xs opacity-75">
                สร้าง Big Idea, Concept Book และ Production Plan สำหรับโชว์ของคุณ
              </p>
              <span className="inline-flex items-center gap-1 font-mono text-xs pt-2">
                OPEN AI STUDIO <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('community')}
              className="p-6 border border-[#101010] dark:border-neutral-800 text-left hover:bg-[#101010] hover:text-white transition-colors space-y-2"
            >
              <p className="font-mono text-xs text-[#FF4026]">STEP 03 · NETWORK</p>
              <p className="font-display text-xl font-bold">CREAKA COMMUNITY</p>
              <p className="text-xs opacity-75">
                แลกเปลี่ยนไอเดีย Reference และโชว์สร้างสรรค์ร่วมกับสมาชิกคนอื่น
              </p>
              <span className="inline-flex items-center gap-1 font-mono text-xs pt-2">
                OPEN COMMUNITY <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          </div>
        )}
      </div>
    );
  }

  // REGISTER / LOGIN SCREEN
  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#101010] dark:border-neutral-800">
        {/* Left Editorial Brand & Membership Benefits */}
        <div className="lg:col-span-5 bg-[#101010] text-white p-6 sm:p-10 flex flex-col justify-between space-y-8">
          <div className="space-y-4">
            <p className="font-mono text-xs text-[#FF4026] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>CREAKA MEMBERSHIP ECOSYSTEM</span>
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.05]">
              JOIN CreAkA<span className="text-[#FF4026]">.</span>
            </h1>
            <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed">
              สมัครสมาชิกเพื่อเริ่มต้นสร้าง Creative DNA ประจำตัว เชื่อมต่อโปรเจกต์โชว์ ค้นหาและแปลง Reference พร้อมทำงานร่วมกับ AI Agents ทั้ง 7 บทบาท
            </p>
          </div>

          <div className="space-y-3 border-t border-neutral-800 pt-6 text-xs">
            {[
              '01 / สร้าง Creative DNA Profile อัตโนมัติทันทีหลังสมัคร',
              '02 / บันทึกโปรเจกต์โชว์ คลัง Reference และ Concept Book',
              '03 / เชื่อมข้อมูลสมาชิกเข้าสู่ระบบ Lead & Google Sheets Sync',
              '04 / เข้าร่วมโพสต์และแลกเปลี่ยนผลงานใน CreAkA Community',
            ].map((item) => (
              <div key={item} className="flex items-start gap-2 font-mono text-neutral-200">
                <span className="text-[#FF4026]">■</span>
                <span>{item}</span>
              </div>
            ))}
          </div>

          <div className="border-t border-neutral-800 pt-4 text-[11px] font-mono text-neutral-400 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#FF4026] shrink-0" />
            <span>PDPA Compliant · รหัสผ่านถูกเข้ารหัสบนเซิร์ฟเวอร์อย่างปลอดภัย</span>
          </div>
        </div>

        {/* Right Interactive Register / Login Form */}
        <div className="lg:col-span-7 p-6 sm:p-10 bg-white dark:bg-neutral-950 space-y-6">
          {/* Switcher Tabs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 border border-[#101010] dark:border-neutral-700">
            <button
              type="button"
              onClick={() => {
                setAuthTab('register');
                setErrorMsg(null);
              }}
              className={`py-3 px-3 text-xs font-mono font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                authTab === 'register'
                  ? 'bg-[#FF4026] text-white'
                  : 'hover:bg-[#F0F0F0] dark:hover:bg-neutral-900'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>สมัครสมาชิก</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('login');
                setErrorMsg(null);
              }}
              className={`py-3 px-3 text-xs font-mono font-bold inline-flex items-center justify-center gap-1.5 transition-colors border-t sm:border-t-0 sm:border-l border-[#101010] dark:border-neutral-700 ${
                authTab === 'login'
                  ? 'bg-[#101010] text-white dark:bg-white dark:text-[#101010]'
                  : 'hover:bg-[#F0F0F0] dark:hover:bg-neutral-900'
              }`}
            >
              <LogIn className="w-4 h-4" />
              <span>เข้าสู่ระบบสมาชิก</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('admin');
                setErrorMsg(null);
              }}
              className={`py-3 px-3 text-xs font-mono font-bold inline-flex items-center justify-center gap-1.5 transition-colors border-t sm:border-t-0 sm:border-l border-[#101010] dark:border-neutral-700 ${
                authTab === 'admin'
                  ? 'bg-[#101010] text-[#FF4026] dark:bg-white'
                  : 'hover:bg-[#F0F0F0] dark:hover:bg-neutral-900'
              }`}
            >
              <KeyRound className="w-4 h-4" />
              <span>เข้าสู่ระบบ ADMIN</span>
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="border border-[#FF4026] bg-red-50/40 dark:bg-red-950/20 p-3 text-xs flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 text-[#FF4026] shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="border border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/20 p-3 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {authTab === 'admin' ? (
            <div className="py-2">
              <AdminAuthPanel
                compact
                onAdminLoginSuccess={(token) => {
                  if (onAdminUnlocked) {
                    onAdminUnlocked(token);
                  } else {
                    onNavigate('admin');
                  }
                }}
              />
            </div>
          ) : authTab === 'register' ? (
            <form onSubmit={handleRegisterSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] text-[#808080] mb-1">
                    ชื่อ-นามสกุล (FULL NAME) *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="เช่น ธนกฤต วงศ์ศิลป์"
                    className="w-full px-3 py-2.5 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent focus:border-[#101010] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-[#808080] mb-1">
                    ชื่อในวงการ / STAGE NAME
                  </label>
                  <input
                    type="text"
                    value={stageName}
                    onChange={(e) => setStageName(e.target.value)}
                    placeholder="เช่น KRAIT / ทีม Creative"
                    className="w-full px-3 py-2.5 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent focus:border-[#101010] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-[#808080] mb-1">
                    อีเมล (EMAIL) *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full px-3 py-2.5 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent focus:border-[#101010] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-[#808080] mb-1">
                    เบอร์โทรศัพท์ (PHONE)
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="08x-xxx-xxxx"
                    className="w-full px-3 py-2.5 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent focus:border-[#101010] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-[#808080] mb-1">
                    ชื่อเล่น (NICKNAME)
                  </label>
                  <input
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="ชื่อเล่น"
                    className="w-full px-3 py-2.5 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent focus:border-[#101010] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-[#808080] mb-1">
                    สถาบัน / ค่าย / ทีมงาน
                  </label>
                  <input
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="มหาวิทยาลัย / บริษัท / อิสระ"
                    className="w-full px-3 py-2.5 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent focus:border-[#101010] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] text-[#808080] mb-1">
                    บทบาทหลักในการสร้างสรรค์โชว์
                  </label>
                  <select
                    value={creativeRole}
                    onChange={(e) => {
                      setCreativeRole(e.target.value);
                      if (!selectedSegments.includes(e.target.value)) {
                        setSelectedSegments([e.target.value]);
                      }
                    }}
                    className="w-full px-3 py-2.5 border border-[#D9D9D9] dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    {USER_SEGMENTS.map((seg) => (
                      <option key={seg} value={seg}>
                        {seg}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-[#808080] mb-1">
                    แนวเพลง / แนวโชว์ที่สนใจ (เพื่อตั้งค่า DNA)
                  </label>
                  <input
                    type="text"
                    value={favoriteMusicGenres}
                    onChange={(e) => setFavoriteMusicGenres(e.target.value)}
                    placeholder="เช่น T-Pop, Electronic, Thai Contemporary"
                    className="w-full px-3 py-2.5 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent focus:border-[#101010] focus:outline-none"
                  />
                </div>
              </div>

              {/* Segment Multi-Select */}
              <div>
                <p className="font-mono text-[10px] text-[#808080] mb-1.5">
                  สายงานที่เกี่ยวข้อง (เลือกได้มากกว่า 1 ข้อ)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {USER_SEGMENTS.map((seg) => {
                    const active = selectedSegments.includes(seg);
                    return (
                      <button
                        key={seg}
                        type="button"
                        onClick={() => toggleSegment(seg)}
                        className={`px-2.5 py-1 text-[11px] font-mono border transition-colors ${
                          active
                            ? 'bg-[#101010] text-white border-[#101010] dark:bg-white dark:text-[#101010]'
                            : 'border-[#D9D9D9] dark:border-neutral-700 hover:border-[#101010]'
                        }`}
                      >
                        {seg}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] text-[#808080] mb-1">
                    รหัสผ่าน (PASSWORD · อย่างน้อย 6 ตัวอักษร) *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3 py-2.5 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent focus:border-[#101010] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-[#808080] mb-1">
                    ยืนยันรหัสผ่าน (CONFIRM PASSWORD) *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3 py-2.5 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent focus:border-[#101010] focus:outline-none"
                  />
                </div>
              </div>

              {/* PDPA Consents */}
              <div className="border border-[#D9D9D9] dark:border-neutral-800 p-4 space-y-2 bg-[#F0F0F0]/40 dark:bg-neutral-900/50">
                <p className="font-mono text-[10px] font-bold text-[#FF4026]">
                  PDPA &amp; CREATIVE CONSENT
                </p>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={privacyAcknowledged}
                    onChange={(e) => setPrivacyAcknowledged(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    ข้าพเจ้ารับทราบและยอมรับนโยบายความเป็นส่วนตัว (Privacy Notice) ของ CreAkA *
                  </span>
                </label>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={aiAnalysisConsent}
                    onChange={(e) => setAiAnalysisConsent(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>ยินยอมให้ระบบ AI วิเคราะห์ข้อมูล Creative DNA เพื่อแนะนำโชว์และ Reference</span>
                </label>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={communityConsent}
                    onChange={(e) => setCommunityConsent(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>อนุญาตให้โพสต์และแลกเปลี่ยนผลงานในหน้า Community</span>
                </label>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={marketingConsent}
                    onChange={(e) => setMarketingConsent(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>รับข่าวสารเวิร์กช็อปและอัปเดตฟีเจอร์จาก CreAkA</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3.5 font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010] transition-colors inline-flex items-center justify-center gap-2"
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <UserPlus className="w-4 h-4" />
                )}
                <span>สมัครสมาชิก &amp; เริ่มใช้งาน CreAkA.</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} className="space-y-4 text-xs py-2">
              <div>
                <label className="block font-mono text-[10px] text-[#808080] mb-1">
                  อีเมลสมาชิก (EMAIL) *
                </label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-3 py-2.5 border border-[#101010] dark:border-neutral-700 bg-transparent focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-[#808080] mb-1">
                  รหัสผ่าน (PASSWORD) *
                </label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2.5 border border-[#101010] dark:border-neutral-700 bg-transparent focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3.5 font-mono font-bold bg-[#101010] text-white hover:bg-[#FF4026] transition-colors inline-flex items-center justify-center gap-2"
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <LogIn className="w-4 h-4" />
                )}
                <span>เข้าสู่ระบบสมาชิก (MEMBER LOGIN)</span>
              </button>

              <p className="text-center text-[#808080] pt-2">
                ยังไม่มีบัญชีสมาชิก?{' '}
                <button
                  type="button"
                  onClick={() => setAuthTab('register')}
                  className="underline font-bold text-[#FF4026]"
                >
                  สมัครสมาชิกฟรีที่นี่
                </button>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
