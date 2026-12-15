import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Loader2,
  Lock,
  MessageSquareLock,
  Send,
  ShieldCheck,
  Sparkles,
  Unlock,
  UserPlus,
} from 'lucide-react';
import type {
  ConsultationPackage,
  MemberAccount,
  PrivateConsultation,
  ShowProject,
} from '../types/creaka';

interface PrivateConsultationPageProps {
  memberToken: string | null;
  currentMember: MemberAccount | null;
  projects: ShowProject[];
  onOpenMemberAuth: () => void;
  onOpenAdmin: () => void;
}

const TIME_SLOTS = [
  '10:00 - 11:30 (เช้า)',
  '13:30 - 15:00 (บ่าย)',
  '16:00 - 17:30 (เย็น)',
  '19:30 - 21:00 (ค่ำ · Private Online)',
];

const PAYMENT_STATUS_BADGE: Record<string, string> = {
  UNPAID: 'border-[#FF4026] text-[#FF4026]',
  SLIP_SUBMITTED: 'border-[#101010] dark:border-white text-[#101010] dark:text-white',
  PAID: 'bg-emerald-600 text-white border-emerald-600',
  REFUNDED: 'border-[#808080] text-[#808080]',
};

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const PrivateConsultationPage: React.FC<PrivateConsultationPageProps> = ({
  memberToken,
  currentMember,
  projects,
  onOpenMemberAuth,
  onOpenAdmin,
}) => {
  const [packages, setPackages] = useState<ConsultationPackage[]>([]);
  const [paymentConfig, setPaymentConfig] = useState<{
    stripeEnabled: boolean;
    promptPayId: string;
    bankInfo: string;
  }>({ stripeEnabled: false, promptPayId: '', bankInfo: '' });
  const [consultations, setConsultations] = useState<PrivateConsultation[]>([]);
  const [selectedConsultId, setSelectedConsultId] = useState<string | null>(null);

  const [selectedPkgId, setSelectedPkgId] = useState<string>('pkg-director-session');
  const [linkedProjectId, setLinkedProjectId] = useState<string>(projects[0]?.id || '');
  const [topic, setTopic] = useState('');
  const [confidentialBrief, setConfidentialBrief] = useState('');
  const [preferredDate, setPreferredDate] = useState(() =>
    new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)
  );
  const [preferredTimeSlot, setPreferredTimeSlot] = useState(TIME_SLOTS[1]);
  const [channel, setChannel] = useState<PrivateConsultation['channel']>(
    'Video Call (Private Room)'
  );
  const [ndaAccepted, setNdaAccepted] = useState(true);

  const [slipInputs, setSlipInputs] = useState<Record<string, string>>({});
  const [stripeCheckoutUrls, setStripeCheckoutUrls] = useState<Record<string, string>>({});
  const [messageInput, setMessageInput] = useState('');

  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadPackages = useCallback(async () => {
    try {
      const resp = await fetch('/api/consultations/packages');
      if (!resp.ok) return;
      const data = await resp.json();
      setPackages(data.packages || []);
      if (data.paymentConfig) setPaymentConfig(data.paymentConfig);
    } catch {
      // Ignore transient error
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMyConsultations = useCallback(async () => {
    if (!memberToken) {
      setConsultations([]);
      return;
    }
    try {
      const resp = await fetch('/api/consultations', {
        headers: { Authorization: `Bearer ${memberToken}` },
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as { consultations?: PrivateConsultation[] };
      const list = data.consultations || [];
      setConsultations(list);
      if (list.length > 0 && !selectedConsultId) {
        setSelectedConsultId(list[0].id);
      }
    } catch {
      // Ignore transient error
    }
  }, [memberToken, selectedConsultId]);

  useEffect(() => {
    void loadPackages();
  }, [loadPackages]);

  useEffect(() => {
    void loadMyConsultations();
  }, [loadMyConsultations]);

  // Verify Stripe Checkout return if query params exist
  useEffect(() => {
    if (!memberToken || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const consultationId = params.get('consultation_id');
    const stripeSessionId = params.get('stripe_session_id');
    if (consultationId && stripeSessionId) {
      const verifyStripe = async () => {
        setBusyAction('verify-stripe');
        try {
          const resp = await fetch(
            `/api/consultations/${encodeURIComponent(consultationId)}/verify-stripe`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${memberToken}`,
              },
              body: JSON.stringify({ sessionId: stripeSessionId }),
            }
          );
          const data = await resp.json();
          if (resp.ok && data.consultation) {
            setStatusMsg('ตรวจสอบการชำระเงินผ่าน Stripe สำเร็จ ห้องปรึกษาส่วนตัวของคุณเปิดใช้งานแล้ว');
            setSelectedConsultId(data.consultation.id);
            await loadMyConsultations();
          } else {
            setErrorMsg(data.error || 'ไม่สามารถยืนยันการชำระเงิน Stripe ได้');
          }
        } catch {
          setErrorMsg('เกิดข้อผิดพลาดในการตรวจสอบสถานะ Stripe');
        } finally {
          setBusyAction(null);
          window.history.replaceState({}, '', window.location.pathname);
        }
      };
      void verifyStripe();
    }
  }, [memberToken, loadMyConsultations]);

  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberToken) {
      onOpenMemberAuth();
      return;
    }
    setBusyAction('create');
    setErrorMsg(null);
    setStatusMsg(null);
    const linkedProj = projects.find((p) => p.id === linkedProjectId);
    try {
      const resp = await fetch('/api/consultations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${memberToken}`,
        },
        body: JSON.stringify({
          packageId: selectedPkgId,
          projectId: linkedProj?.id || '',
          projectTitle: linkedProj?.brief.projectName || '',
          topic,
          confidentialBrief,
          preferredDate,
          preferredTimeSlot,
          channel,
          ndaAccepted,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'ไม่สามารถสร้างรายการจองได้');
      const created = data.consultation as PrivateConsultation;
      setConsultations((prev) => [created, ...prev]);
      setSelectedConsultId(created.id);
      setTopic('');
      setConfidentialBrief('');
      setStatusMsg(
        `สร้างการจองรหัส ${created.bookingCode} สำเร็จ กรุณาชำระค่าบริการเพื่อปลดล็อกห้องปรึกษาส่วนตัว`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSubmitSlip = async (consultationId: string) => {
    if (!memberToken) return;
    const slipRef = (slipInputs[consultationId] || '').trim();
    if (!slipRef) {
      setErrorMsg('กรุณากรอกเลขอ้างอิงสลิปหรือเวลาที่โอนเงิน');
      return;
    }
    setBusyAction(`slip-${consultationId}`);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const resp = await fetch(
        `/api/consultations/${encodeURIComponent(consultationId)}/submit-payment`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${memberToken}`,
          },
          body: JSON.stringify({ paymentSlipRef: slipRef }),
        }
      );
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'ส่งหลักฐานการชำระเงินไม่สำเร็จ');
      const updated = data.consultation as PrivateConsultation;
      setConsultations((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setStatusMsg(
        'บันทึกหลักฐานการชำระเงินแล้ว — เมื่อ Admin ตรวจสอบและอนุมัติยอดเงิน ห้องปรึกษาส่วนตัวจะเปิดให้อัตโนมัติ'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ส่งหลักฐานไม่สำเร็จ');
    } finally {
      setBusyAction(null);
    }
  };

  const handleStripeCheckout = async (consultationId: string) => {
    if (!memberToken) return;
    setBusyAction(`stripe-${consultationId}`);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const resp = await fetch(
        `/api/consultations/${encodeURIComponent(consultationId)}/stripe-checkout`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${memberToken}`,
          },
        }
      );
      const data = await resp.json();
      if (!resp.ok || !data.url) throw new Error(data.error || 'ไม่สามารถเปิดหน้าชำระเงิน Stripe ได้');
      const parsed = new URL(String(data.url));
      if (parsed.protocol !== 'https:') {
        throw new Error('ลิงก์ชำระเงินไม่ถูกต้อง');
      }
      setStripeCheckoutUrls((prev) => ({
        ...prev,
        [consultationId]: parsed.toString(),
      }));
      setStatusMsg('สร้างลิงก์ชำระเงิน Stripe สำเร็จ — กดปุ่มเปิดหน้าชำระเงินด้านล่างเพื่อดำเนินการต่อ');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการเชื่อมต่อ Stripe');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendMessage = async (consultationId: string) => {
    if (!memberToken || !messageInput.trim()) return;
    setBusyAction('send-msg');
    setErrorMsg(null);
    try {
      const resp = await fetch(
        `/api/consultations/${encodeURIComponent(consultationId)}/messages`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${memberToken}`,
          },
          body: JSON.stringify({ text: messageInput.trim() }),
        }
      );
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'ส่งข้อความไม่สำเร็จ');
      const updated = data.consultation as PrivateConsultation;
      setConsultations((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setMessageInput('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ส่งข้อความไม่สำเร็จ');
    } finally {
      setBusyAction(null);
    }
  };

  const activeBooking =
    consultations.find((c) => c.id === selectedConsultId) ?? consultations[0] ?? null;
  const selectedPkg = packages.find((p) => p.id === selectedPkgId) ?? packages[0];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 space-y-12">
      {/* Editorial Header */}
      <div className="border-b border-[#101010] dark:border-neutral-800 pb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="font-mono text-xs text-[#FF4026] flex items-center gap-1.5">
            <MessageSquareLock className="w-4 h-4" />
            <span>PAID 1-ON-1 CONFIDENTIAL ADVISORY · NDA PROTECTED</span>
          </p>
          <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight">
            PRIVATE CONSULTATION<span className="text-[#FF4026]">.</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#333333] dark:text-neutral-300 max-w-2xl leading-relaxed">
            บริการให้คำปรึกษาการแสดงแบบส่วนตัว (1-on-1) กับ Show Director และ Creative Producer สำหรับงานที่ต้องการความลับเฉพาะตัว การเจาะลึกโครงสร้างเวที และการวางแผนผลิตจริง (มีค่าบริการเพิ่มเติมตามแพ็กเกจ)
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onOpenAdmin}
            className="px-4 py-2 text-xs font-mono border border-[#101010] dark:border-neutral-700 hover:bg-[#101010] hover:text-white transition-colors"
          >
            ADMIN VERIFY PAYMENT →
          </button>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="border border-[#FF4026] bg-red-50/40 dark:bg-red-950/20 p-3 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[#FF4026] shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && (
        <div className="border border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/20 p-3 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Package Selection Cards */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold">
            01 / เลือกแพ็กเกจปรึกษาส่วนตัว (PAID TIERS)
          </h2>
          <span className="font-mono text-xs text-[#808080]">ราคาสุทธิรวม VAT แล้ว</span>
        </div>

        {loading ? (
          <div className="py-10 flex items-center justify-center gap-2 text-xs font-mono">
            <Loader2 className="w-4 h-4 animate-spin text-[#FF4026]" />
            <span>LOADING CONSULTATION PACKAGES...</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {packages.map((pkg, idx) => {
              const isSelected = selectedPkgId === pkg.id;
              return (
                <div
                  key={pkg.id}
                  onClick={() => setSelectedPkgId(pkg.id)}
                  className={`cursor-pointer border-2 p-6 flex flex-col justify-between space-y-6 transition-colors ${
                    isSelected
                      ? 'border-[#FF4026] bg-[#101010] text-white'
                      : 'border-[#101010] dark:border-neutral-800 bg-white dark:bg-neutral-950 hover:border-[#FF4026]'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className="text-[#FF4026]">TIER 0{idx + 1}</span>
                      <span className="inline-flex items-center gap-1 opacity-80">
                        <Clock className="w-3.5 h-3.5" />
                        {pkg.durationMinutes} นาที
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-bold leading-snug">{pkg.title}</h3>
                    <p
                      className={`text-xs leading-relaxed ${
                        isSelected ? 'text-neutral-300' : 'text-[#333333] dark:text-neutral-400'
                      }`}
                    >
                      {pkg.subtitle}
                    </p>
                    <p className="font-display text-3xl font-bold pt-2 tabular-nums">
                      ฿{pkg.priceThb.toLocaleString()}
                      <span className="text-xs font-mono font-normal opacity-75"> THB</span>
                    </p>
                  </div>

                  <div className="space-y-3 border-t border-neutral-300/20 pt-4">
                    <ul className="space-y-1.5 text-xs">
                      {pkg.deliverables.map((d) => (
                        <li key={d} className="flex items-start gap-2">
                          <span className="text-[#FF4026]">■</span>
                          <span>{d}</span>
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedPkgId(pkg.id);
                      }}
                      className={`w-full py-2.5 text-xs font-mono font-bold transition-colors ${
                        isSelected
                          ? 'bg-[#FF4026] text-white'
                          : 'border border-[#101010] dark:border-neutral-700 hover:bg-[#101010] hover:text-white'
                      }`}
                    >
                      {isSelected ? 'SELECTED PACKAGE ✓' : 'SELECT THIS TIER'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Main Split: Confidential Booking Form + Private Advisory Room */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Confidential Booking Form */}
        <div className="lg:col-span-5 border border-[#101010] dark:border-neutral-800 bg-white dark:bg-neutral-950 p-6 space-y-5">
          <div className="border-b border-[#D9D9D9] dark:border-neutral-800 pb-4 space-y-1">
            <p className="font-mono text-xs text-[#FF4026]">02 / CONFIDENTIAL BOOKING</p>
            <h2 className="font-display text-2xl font-bold">จองเวลาปรึกษาส่วนตัว</h2>
            {selectedPkg && (
              <p className="text-xs text-[#808080]">
                แพ็กเกจที่เลือก: <strong className="text-[#101010] dark:text-white">{selectedPkg.title}</strong> · ฿
                {selectedPkg.priceThb.toLocaleString()}
              </p>
            )}
          </div>

          {!memberToken || !currentMember ? (
            <div className="border border-[#FF4026] bg-[#F0F0F0]/60 dark:bg-neutral-900 p-5 space-y-4 text-xs">
              <div className="flex items-center gap-2 font-mono font-bold text-[#FF4026]">
                <Lock className="w-4 h-4" />
                <span>MEMBER SIGN-IN REQUIRED FOR PRIVATE SESSIONS</span>
              </div>
              <p className="leading-relaxed text-[#333333] dark:text-neutral-300">
                เพื่อรักษาความลับของโจทย์โชว์และผูกสิทธิ์ห้องปรึกษาส่วนตัวกับบัญชีของคุณโดยตรง กรุณาสมัครสมาชิกหรือเข้าสู่ระบบสมาชิกก่อนทำการจองครับ
              </p>
              <button
                type="button"
                onClick={onOpenMemberAuth}
                className="w-full py-3 font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010] transition-colors inline-flex items-center justify-center gap-2"
              >
                <UserPlus className="w-4 h-4" />
                <span>สมัครสมาชิก / เข้าสู่ระบบสมาชิก →</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleCreateBooking} className="space-y-4 text-xs">
              <div className="p-3 bg-[#F0F0F0] dark:bg-neutral-900 font-mono text-[11px] flex items-center justify-between">
                <span>MEMBER: {currentMember.stageName || currentMember.fullName}</span>
                <span className="text-[#FF4026]">PRIVATE NDA</span>
              </div>

              <div>
                <label className="block font-mono text-[10px] text-[#808080] mb-1">
                  หัวข้อหลักที่ต้องการปรึกษา *
                </label>
                <input
                  type="text"
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="เช่น โชว์เปิดตัวศิลปินเดี่ยวระดับ Arena 2027"
                  className="w-full px-3 py-2.5 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent focus:border-[#101010] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-mono text-[10px] text-[#808080] mb-1">
                  เชื่อมโยงโปรเจกต์ในระบบ (ไม่บังคับ)
                </label>
                <select
                  value={linkedProjectId}
                  onChange={(e) => setLinkedProjectId(e.target.value)}
                  className="w-full px-3 py-2.5 border border-[#D9D9D9] dark:border-neutral-700 bg-white dark:bg-neutral-950"
                >
                  <option value="">-- ไม่เชื่อมโปรเจกต์ (ปรึกษาโจทย์ใหม่เฉพาะกิจ) --</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.brief.projectName} ({p.status})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-mono text-[10px] text-[#808080] mb-1">
                  รายละเอียดความต้องการ / ข้อจำกัดลับเฉพาะ (CONFIDENTIAL BRIEF) *
                </label>
                <textarea
                  rows={4}
                  required
                  value={confidentialBrief}
                  onChange={(e) => setConfidentialBrief(e.target.value)}
                  placeholder="อธิบายเป้าหมาย งบประมาณ สถานที่ ศิลปิน หรือสิ่งที่อยากให้ Show Director ช่วยแก้ปัญหา (ข้อมูลนี้เห็นเฉพาะคุณและผู้เชี่ยวชาญ)"
                  className="w-full px-3 py-2.5 border border-[#D9D9D9] dark:border-neutral-700 bg-transparent focus:border-[#101010] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] text-[#808080] mb-1">
                    วันที่ต้องการนัดหมาย *
                  </label>
                  <input
                    type="date"
                    required
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="w-full px-3 py-2.5 border border-[#D9D9D9] dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-[#808080] mb-1">
                    ช่วงเวลา *
                  </label>
                  <select
                    value={preferredTimeSlot}
                    onChange={(e) => setPreferredTimeSlot(e.target.value)}
                    className="w-full px-3 py-2.5 border border-[#D9D9D9] dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    {TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-mono text-[10px] text-[#808080] mb-1">
                  รูปแบบการปรึกษา
                </label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as PrivateConsultation['channel'])}
                  className="w-full px-3 py-2.5 border border-[#D9D9D9] dark:border-neutral-700 bg-white dark:bg-neutral-950"
                >
                  <option value="Video Call (Private Room)">Video Call + Private Advisory Room</option>
                  <option value="Private Text Advisory">Private Advisory Room (แชทส่วนตัว + เอกสาร)</option>
                  <option value="On-site Studio">On-site Studio Meeting</option>
                </select>
              </div>

              <label className="flex items-start gap-2 border border-[#D9D9D9] dark:border-neutral-800 p-3 bg-[#F0F0F0]/40 dark:bg-neutral-900">
                <input
                  type="checkbox"
                  checked={ndaAccepted}
                  onChange={(e) => setNdaAccepted(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  ยืนยันข้อตกลงรักษาความลับ (NDA) และรับทราบว่าเป็นบริการแบบมีค่าใช้จ่ายเพิ่มเติมตามแพ็กเกจที่เลือก *
                </span>
              </label>

              <button
                type="submit"
                disabled={busyAction === 'create'}
                className="w-full py-3.5 font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010] transition-colors inline-flex items-center justify-center gap-2"
              >
                {busyAction === 'create' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Calendar className="w-4 h-4" />
                )}
                <span>
                  สร้างการจอง &amp; ไปหน้าชำระเงิน (฿{selectedPkg?.priceThb.toLocaleString() || '1,500'})
                </span>
              </button>
            </form>
          )}
        </div>

        {/* Right: My Bookings, Payment Gate & Private Advisory Room */}
        <div className="lg:col-span-7 space-y-6">
          <div className="border border-[#101010] dark:border-neutral-800 bg-white dark:bg-neutral-950 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D9D9D9] dark:border-neutral-800 pb-4">
              <div>
                <p className="font-mono text-xs text-[#FF4026]">
                  03 / PAYMENT &amp; PRIVATE ADVISORY ROOM
                </p>
                <h2 className="font-display text-2xl font-bold">
                  รายการปรึกษาส่วนตัวของคุณ ({consultations.length})
                </h2>
              </div>
              {consultations.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {consultations.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedConsultId(c.id)}
                      className={`px-2.5 py-1 text-[11px] font-mono border ${
                        activeBooking?.id === c.id
                          ? 'bg-[#101010] text-white border-[#101010]'
                          : 'border-[#D9D9D9] dark:border-neutral-700'
                      }`}
                    >
                      {c.bookingCode}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {!memberToken ? (
              <div className="py-10 text-center text-xs text-[#808080] space-y-2">
                <Lock className="w-6 h-6 mx-auto text-[#FF4026]" />
                <p>เข้าสู่ระบบสมาชิกเพื่อดูรายการจอง หลักฐานการชำระเงิน และห้องสนทนาส่วนตัวของคุณ</p>
              </div>
            ) : !activeBooking ? (
              <div className="py-10 text-center text-xs text-[#808080] space-y-2">
                <Sparkles className="w-6 h-6 mx-auto text-[#FF4026]" />
                <p>ยังไม่มีรายการจองปรึกษาส่วนตัว — เลือกแพ็กเกจและกรอกฟอร์มด้านซ้ายเพื่อเริ่มต้น</p>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Active Booking Meta */}
                <div className="border border-[#D9D9D9] dark:border-neutral-800 p-4 space-y-3 bg-[#F0F0F0]/40 dark:bg-neutral-900">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                      <span className="font-bold text-[#FF4026]">{activeBooking.bookingCode}</span>
                      <span className="px-2 py-0.5 border border-[#101010] dark:border-neutral-600">
                        {activeBooking.status}
                      </span>
                      <span
                        className={`px-2 py-0.5 border font-bold ${
                          PAYMENT_STATUS_BADGE[activeBooking.paymentStatus] || ''
                        }`}
                      >
                        PAYMENT: {activeBooking.paymentStatus}
                      </span>
                    </div>
                    <span className="font-mono text-sm font-bold tabular-nums">
                      ฿{activeBooking.amountThb.toLocaleString()} THB
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-lg font-bold">{activeBooking.topic}</h3>
                    <p className="text-xs text-[#808080] mt-0.5">
                      {activeBooking.packageTitle} ({activeBooking.durationMinutes} นาที) ·{' '}
                      {activeBooking.preferredDate} · {activeBooking.preferredTimeSlot} ·{' '}
                      {activeBooking.channel}
                    </p>
                  </div>

                  <p className="text-xs text-[#333333] dark:text-neutral-300 border-t border-[#D9D9D9] dark:border-neutral-800 pt-2">
                    <strong>Confidential Brief:</strong> {activeBooking.confidentialBrief}
                  </p>
                </div>

                {/* PAYMENT GATE (when not yet PAID) */}
                {activeBooking.paymentStatus !== 'PAID' ? (
                  <div className="border-2 border-[#FF4026] p-5 space-y-5">
                    <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#FF4026]">
                      <CreditCard className="w-4 h-4" />
                      <span>PAYMENT REQUIRED TO UNLOCK PRIVATE ROOM</span>
                    </div>

                    <div className="text-xs space-y-2 bg-[#F0F0F0]/60 dark:bg-neutral-900 p-4">
                      <p className="font-bold">
                        ยอดชำระ: ฿{activeBooking.amountThb.toLocaleString()} THB (รหัสอ้างอิง:{' '}
                        {activeBooking.bookingCode})
                      </p>
                      {paymentConfig.promptPayId || paymentConfig.bankInfo ? (
                        <div className="space-y-1 font-mono text-[11px]">
                          {paymentConfig.promptPayId && (
                            <p>PromptPay ID: {paymentConfig.promptPayId}</p>
                          )}
                          {paymentConfig.bankInfo && <p>บัญชีรับโอน: {paymentConfig.bankInfo}</p>}
                        </div>
                      ) : (
                        <p className="text-[#333333] dark:text-neutral-300">
                          โอนชำระเข้าบัญชีสตูดิโอ / PromptPay ตามยอดด้านบน แล้วระบุเลขอ้างอิงสลิปหรือเวลาโอนด้านล่างเพื่อให้ Admin ตรวจสอบและปลดล็อกห้องปรึกษาส่วนตัว
                        </p>
                      )}
                    </div>

                    {paymentConfig.stripeEnabled && (
                      <div className="space-y-2">
                        <button
                          type="button"
                          disabled={busyAction === `stripe-${activeBooking.id}`}
                          onClick={() => handleStripeCheckout(activeBooking.id)}
                          className="w-full py-3 font-mono text-xs font-bold bg-[#101010] text-white hover:bg-[#FF4026] transition-colors inline-flex items-center justify-center gap-2"
                        >
                          {busyAction === `stripe-${activeBooking.id}` ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <CreditCard className="w-4 h-4" />
                          )}
                          <span>สร้างลิงก์ชำระเงินผ่าน STRIPE CARD CHECKOUT</span>
                        </button>
                        {stripeCheckoutUrls[activeBooking.id] && (
                          <a
                            href={stripeCheckoutUrls[activeBooking.id]}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full py-3 font-mono text-xs font-bold bg-[#FF4026] text-white hover:bg-[#101010] transition-colors inline-flex items-center justify-center gap-2"
                          >
                            <span>OPEN STRIPE CHECKOUT IN NEW TAB</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    )}

                    <div className="space-y-2.5 text-xs">
                      <label className="block font-mono text-[10px] text-[#808080]">
                        แจ้งหลักฐานการโอนเงิน (เลขอ้างอิงสลิป / ธนาคาร / วันเวลาโอน) *
                      </label>
                      {activeBooking.paymentSlipRef && (
                        <p className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                          หลักฐานที่ส่งแล้ว: {activeBooking.paymentSlipRef} (รอ Admin ตรวจสอบ)
                        </p>
                      )}
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={slipInputs[activeBooking.id] ?? activeBooking.paymentSlipRef ?? ''}
                          onChange={(e) =>
                            setSlipInputs((prev) => ({
                              ...prev,
                              [activeBooking.id]: e.target.value,
                            }))
                          }
                          placeholder="เช่น KBank Ref 948210 · โอนเวลา 22:45 น."
                          className="flex-1 px-3 py-2 border border-[#101010] dark:border-neutral-700 bg-transparent"
                        />
                        <button
                          type="button"
                          disabled={busyAction === `slip-${activeBooking.id}`}
                          onClick={() => handleSubmitSlip(activeBooking.id)}
                          className="px-4 py-2 font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010] transition-colors whitespace-nowrap"
                        >
                          {busyAction === `slip-${activeBooking.id}`
                            ? 'SAVING...'
                            : 'ส่งหลักฐานชำระเงิน'}
                        </button>
                      </div>
                    </div>

                    <div className="border-t border-[#D9D9D9] dark:border-neutral-800 pt-3 flex items-center justify-between text-[11px] text-[#808080]">
                      <span className="inline-flex items-center gap-1">
                        <Lock className="w-3.5 h-3.5" />
                        ห้องสนทนาและลิงก์ประชุมส่วนตัวถูกล็อกจนกว่าจะยืนยันยอดชำระ
                      </span>
                      <button
                        type="button"
                        onClick={onOpenAdmin}
                        className="font-mono underline hover:text-[#FF4026]"
                      >
                        Admin Verify →
                      </button>
                    </div>
                  </div>
                ) : (
                  /* UNLOCKED PRIVATE ADVISORY ROOM */
                  <div className="border-2 border-emerald-600 p-5 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D9D9D9] dark:border-neutral-800 pb-3">
                      <div className="flex items-center gap-2 font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                        <Unlock className="w-4 h-4" />
                        <span>PRIVATE ADVISORY ROOM UNLOCKED · VERIFIED PAID</span>
                      </div>
                      <span className="font-mono text-[11px] text-[#808080]">
                        Consultant: {activeBooking.consultantName}
                      </span>
                    </div>

                    {activeBooking.meetingUrl && isSafeHttpUrl(activeBooking.meetingUrl) && (
                      <div className="p-3 bg-[#101010] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <span className="font-mono">PRIVATE VIDEO MEETING ROOM READY</span>
                        <a
                          href={activeBooking.meetingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 bg-[#FF4026] text-white font-mono font-bold inline-flex items-center gap-1.5 self-start sm:self-auto"
                        >
                          <span>JOIN PRIVATE CALL</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    )}

                    {activeBooking.consultantNotes && (
                      <div className="p-3 border border-[#D9D9D9] dark:border-neutral-700 bg-[#F0F0F0]/50 dark:bg-neutral-900 text-xs space-y-1">
                        <p className="font-mono text-[10px] font-bold text-[#FF4026]">
                          DIRECTOR&apos;S PRIVATE NOTES
                        </p>
                        <p className="leading-relaxed whitespace-pre-wrap">
                          {activeBooking.consultantNotes}
                        </p>
                      </div>
                    )}

                    {/* Private 1-on-1 Encrypted Messaging Thread */}
                    <div className="space-y-3">
                      <p className="font-mono text-[11px] text-[#808080] flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                        <span>PRIVATE 1-ON-1 MESSAGE THREAD</span>
                      </p>

                      <div className="border border-[#D9D9D9] dark:border-neutral-800 p-3 max-h-64 overflow-y-auto space-y-2.5 bg-[#FFFFFF] dark:bg-neutral-950">
                        {activeBooking.messages.length === 0 ? (
                          <p className="text-xs text-[#808080] py-4 text-center">
                            ห้องปรึกษาส่วนตัวพร้อมใช้งานแล้ว — ส่งข้อความหรือแนบคำถามลับเฉพาะให้ Show Director ได้เลย
                          </p>
                        ) : (
                          activeBooking.messages.map((m) => (
                            <div
                              key={m.id}
                              className={`p-3 text-xs ${
                                m.senderRole === 'consultant'
                                  ? 'bg-[#101010] text-white ml-0 sm:mr-10'
                                  : 'bg-[#F0F0F0] dark:bg-neutral-900 text-[#101010] dark:text-white mr-0 sm:ml-10 border-l-2 border-[#FF4026]'
                              }`}
                            >
                              <div className="flex items-center justify-between font-mono text-[10px] opacity-75 mb-1">
                                <span>
                                  {m.senderRole === 'consultant'
                                    ? `DIRECTOR · ${m.senderName}`
                                    : `YOU · ${m.senderName}`}
                                </span>
                                <span>{m.createdAt.slice(0, 16).replace('T', ' ')}</span>
                              </div>
                              <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={messageInput}
                          onChange={(e) => setMessageInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              void handleSendMessage(activeBooking.id);
                            }
                          }}
                          placeholder="พิมพ์ข้อความปรึกษาแบบส่วนตัว..."
                          className="flex-1 px-3 py-2 text-xs border border-[#101010] dark:border-neutral-700 bg-transparent"
                        />
                        <button
                          type="button"
                          disabled={busyAction === 'send-msg' || !messageInput.trim()}
                          onClick={() => handleSendMessage(activeBooking.id)}
                          className="px-4 py-2 text-xs font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010] disabled:opacity-50 inline-flex items-center gap-1.5"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>SEND</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
