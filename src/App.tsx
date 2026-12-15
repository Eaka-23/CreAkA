import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  KeyRound,
  LayoutGrid,
  Menu,
  Moon,
  Sparkles,
  Sun,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  deleteOwnedDoc,
  loadAdminCollection,
  loadCommunityPostsFromFirestore,
  loadOwnedCollection,
  loadUserPrivateLead,
  saveCommunityPostToFirestore,
  saveOwnedDoc,
  saveUserLeadToFirestore,
  signInWithGoogle,
  signOutUser,
  subscribeToAuth,
  testFirestoreConnection,
} from './lib/firebase';
import {
  DEMO_COMMUNITY_POSTS,
  DEMO_DNA_PROFILE,
  DEMO_LEADS,
  DEMO_PROJECT_SIAM_FUTURE,
  DEMO_REFERENCES,
} from './data/creakaSeed';
import type {
  AgentId,
  AgentRunLog,
  CommunityPost,
  CreativeDnaProfile,
  LeadRecord,
  MemberAccount,
  PageId,
  ProjectBrief,
  ReferenceItem,
  SearchLogRecord,
  ShowProject,
} from './types/creaka';
import { LandingHomePage } from './components/LandingHomePage';
import { MemberAuthPage } from './components/MemberAuthPage';
import { PrivateConsultationPage } from './components/PrivateConsultationPage';
import { CreativeDnaPage } from './components/CreativeDnaPage';
import { ExploreRefPage, type UrlEngineAction } from './components/ExploreRefPage';
import { CommunityPage, MyCollectionPage } from './components/CollectionAndCommunityPages';
import { PortfolioPage, ProjectsPage } from './components/ProjectsAndPortfolioPages';
import { AiStudioWorkspace } from './components/AiStudioWorkspace';
import { ShowDesignBookPage } from './components/ShowDesignBookPage';
import { AdminLeadIntelligencePage, SettingsPage } from './components/AdminAndSettingsPages';

// Flip to `true` later when ready to enable live Google Login + Firebase Firestore sync.
const CLOUD_SYNC_ENABLED = false;

const LOCAL_KEYS = {
  profiles: 'creaka_local_profiles_v1',
  projects: 'creaka_local_projects_v1',
  references: 'creaka_local_references_v1',
  community: 'creaka_local_community_v1',
  leads: 'creaka_local_leads_v1',
  agentRuns: 'creaka_local_agent_runs_v1',
  searchLogs: 'creaka_local_search_logs_v1',
};

function loadLocal<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveLocal<T>(key: string, value: T) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

const FULL_DIRECTORY: Array<{ id: PageId; code: string; label: string; thai: string }> = [
  { id: 'member', code: '00', label: 'MEMBER', thai: 'สมัครสมาชิก / โปรไฟล์' },
  { id: 'home', code: '01', label: 'HOME', thai: 'หน้าหลัก' },
  { id: 'dna', code: '02', label: 'MY DNA', thai: 'โปรไฟล์ & DNA' },
  { id: 'explore', code: '03', label: 'EXPLORE REF', thai: 'ค้นหาและแปลงเรฟ' },
  { id: 'collection', code: '04', label: 'MY COLLECTION', thai: 'คลังส่วนตัว' },
  { id: 'community', code: '05', label: 'COMMUNITY', thai: 'พื้นที่แลกเปลี่ยน' },
  { id: 'projects', code: '06', label: 'MY PROJECTS', thai: 'โปรเจกต์โชว์' },
  { id: 'studio', code: '07', label: 'AI CREATIVE STUDIO', thai: 'สตูดิโอ 7 Agents' },
  { id: 'show-design', code: '08', label: 'SHOW DESIGN', thai: 'Concept Book' },
  { id: 'portfolio', code: '09', label: 'MY PORTFOLIO', thai: 'พอร์ตโฟลิโอ' },
  { id: 'settings', code: '10', label: 'SETTINGS', thai: 'ตั้งค่า & API' },
  { id: 'consultation', code: '11', label: 'PRIVATE CONSULT', thai: 'ปรึกษาส่วนตัว (มีค่าบริการ)' },
];

function getInitialUtmParams() {
  if (typeof window === 'undefined') {
    return {
      utmSource: '',
      utmMedium: '',
      utmCampaign: '',
      utmContent: '',
      utmTerm: '',
    };
  }
  const params = new URLSearchParams(window.location.search);
  return {
    utmSource: params.get('utm_source') || '',
    utmMedium: params.get('utm_medium') || '',
    utmCampaign: params.get('utm_campaign') || '',
    utmContent: params.get('utm_content') || '',
    utmTerm: params.get('utm_term') || '',
  };
}

function buildStarterLead(user: User, utm: ReturnType<typeof getInitialUtmParams>): LeadRecord {
  const today = new Date().toISOString().slice(0, 10);
  return {
    uid: user.uid,
    registrationDate: today,
    fullName: user.displayName || 'CreAkA Creator',
    nickname: '',
    stageName: '',
    dateOfBirth: '',
    age: '',
    email: user.email || '',
    phone: '',
    instagram: '',
    tiktok: '',
    facebook: '',
    youtube: '',
    education: '',
    occupation: '',
    organization: '',
    agencyOrTeam: '',
    userSegments: ['Creative Show'],
    creativeInterests: ['Show Design'],
    userNeeds: ['ค้นหา Reference', 'ออกแบบโชว์'],
    acquisitionSource: utm.utmSource ? utm.utmSource : 'Direct Website',
    utmSource: utm.utmSource,
    utmMedium: utm.utmMedium,
    utmCampaign: utm.utmCampaign,
    utmContent: utm.utmContent,
    utmTerm: utm.utmTerm,
    leadStatus: 'REGISTERED',
    lastActiveDate: today,
    adminNotes: '',
    privacyAcknowledged: true,
    aiAnalysisConsent: true,
    marketingConsent: false,
    communityConsent: false,
    consentVersion: 'v1.0',
    consentDate: today,
    consentUpdatedDate: today,
    consentWithdrawalDate: '',
  };
}

function buildStarterProfile(user: User): CreativeDnaProfile {
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: `dna-${user.uid.slice(0, 8)}-main`,
    ownerId: user.uid,
    profileType: 'creator',
    title: `${user.displayName || 'My'} Creative DNA`,
    whoYouAre: {
      fullName: user.displayName || '',
      nickname: '',
      stageName: '',
      dateOfBirth: '',
      age: '',
      heightCm: '',
      weightKg: '',
      phone: '',
      socialMedia: '',
      educationOrOccupation: '',
      organizationOrTeam: '',
      photoDataUrl: '',
      creativeRole: 'Creative Show',
    },
    whatYouLove: {
      favoriteMusicGenres: '',
      favoriteArtists: '',
      creativeInspiration: '',
      hobbies: '',
      specialSkills: '',
      threeWords: ['', '', ''],
      favoriteColor: '',
      fashionStyle: '',
      favoriteShowFormats: '',
    },
    whatYouCanDo: {
      skills: [],
      uniquePerformanceStyle: '',
      experienceAndWorks: '',
      dreamShow: '',
      portfolioLinks: '',
    },
    consent: {
      privacyAcknowledged: true,
      aiAnalysisConsent: true,
      communityPublishConsent: false,
      updatedAt: today,
    },
    dnaReport: null,
    completionPercent: 18,
    updatedAt: today,
  };
}

function buildStarterProject(user: User, dnaId: string): ShowProject {
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: `proj-${user.uid.slice(0, 8)}-01`,
    ownerId: user.uid,
    isDemo: false,
    visibility: 'private',
    status: 'DRAFT',
    activeStep: 'brief',
    dnaProfileId: dnaId,
    brief: {
      projectName: 'New CreAkA Show Project',
      projectType: 'Artist Debut / Creative Show',
      clientOrBrand: '',
      artistOrPerformer: user.displayName || '',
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
    },
    referenceIds: [],
    masterPlan: null,
    transformationSteps: [],
    transformationMap: [],
    bigIdeas: [],
    selectedBigIdeaIndex: null,
    gate01Approved: false,
    showConcept: null,
    productionBook: null,
    gate02Approved: false,
    gate03Approved: false,
    reviewerNotes: '',
    versionHistory: [
      {
        version: 'v1.0',
        timestamp: today,
        summary: 'Created workspace',
      },
    ],
    createdAt: today,
    updatedAt: today,
  };
}

function toFirestoreLeadPayloads(lead: LeadRecord, completionPercent: number, includeAdminNotes: boolean) {
  const summaryData: Record<string, unknown> = {
    uid: lead.uid,
    displayName: lead.fullName || lead.stageName || lead.nickname || 'CreAkA Creator',
    nickname: lead.nickname,
    stageName: lead.stageName,
    userSegments: lead.userSegments,
    creativeInterests: lead.creativeInterests,
    userNeeds: lead.userNeeds,
    acquisitionSource: lead.acquisitionSource || 'Direct Website',
    leadStatus: lead.leadStatus,
    profileCompletion: completionPercent,
  };

  const privateData: Record<string, unknown> = {
    uid: lead.uid,
    fullName: lead.fullName,
    email: lead.email,
    phone: lead.phone,
    dateOfBirth: lead.dateOfBirth,
    age: lead.age === '' ? 0 : lead.age,
    education: lead.education,
    occupation: lead.occupation,
    organization: lead.organization,
    agencyOrTeam: lead.agencyOrTeam,
    instagram: lead.instagram,
    tiktok: lead.tiktok,
    facebook: lead.facebook,
    youtube: lead.youtube,
    utmSource: lead.utmSource,
    utmMedium: lead.utmMedium,
    utmCampaign: lead.utmCampaign,
    utmContent: lead.utmContent,
    utmTerm: lead.utmTerm,
    privacyAcknowledged: lead.privacyAcknowledged,
    aiAnalysisConsent: lead.aiAnalysisConsent,
    marketingConsent: lead.marketingConsent,
    communityConsent: lead.communityConsent,
    consentVersion: lead.consentVersion || 'v1.0',
    consentDate: lead.consentDate,
    consentUpdatedDate: lead.consentUpdatedDate,
    consentWithdrawalDate: lead.consentWithdrawalDate,
  };

  if (includeAdminNotes) {
    privateData.adminNotes = lead.adminNotes;
  }

  return { summaryData, privateData };
}

export default function App() {
  const [activePage, setActivePage] = useState<PageId>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('consultation_id')) return 'consultation';
    }
    return 'home';
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('creaka_theme') === 'dark';
  });

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!CLOUD_SYNC_ENABLED);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profiles, setProfiles] = useState<CreativeDnaProfile[]>(() =>
    CLOUD_SYNC_ENABLED ? [DEMO_DNA_PROFILE] : loadLocal(LOCAL_KEYS.profiles, [DEMO_DNA_PROFILE])
  );
  const [activeProfileId, setActiveProfileId] = useState<string>(
    () => profiles[0]?.id || DEMO_DNA_PROFILE.id
  );

  const [projects, setProjects] = useState<ShowProject[]>(() =>
    CLOUD_SYNC_ENABLED
      ? [DEMO_PROJECT_SIAM_FUTURE]
      : loadLocal(LOCAL_KEYS.projects, [DEMO_PROJECT_SIAM_FUTURE])
  );
  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    () => projects[0]?.id || DEMO_PROJECT_SIAM_FUTURE.id
  );

  const [references, setReferences] = useState<ReferenceItem[]>(() =>
    CLOUD_SYNC_ENABLED ? DEMO_REFERENCES : loadLocal(LOCAL_KEYS.references, DEMO_REFERENCES)
  );
  const [communityPosts, setCommunityPosts] = useState<CommunityPost[]>(() =>
    CLOUD_SYNC_ENABLED
      ? DEMO_COMMUNITY_POSTS
      : loadLocal(LOCAL_KEYS.community, DEMO_COMMUNITY_POSTS)
  );
  const [leads, setLeads] = useState<LeadRecord[]>(() =>
    CLOUD_SYNC_ENABLED ? DEMO_LEADS : loadLocal(LOCAL_KEYS.leads, DEMO_LEADS)
  );
  const [agentRuns, setAgentRuns] = useState<AgentRunLog[]>(() =>
    CLOUD_SYNC_ENABLED ? [] : loadLocal(LOCAL_KEYS.agentRuns, [])
  );
  const [searchLogs, setSearchLogs] = useState<SearchLogRecord[]>(() =>
    CLOUD_SYNC_ENABLED ? [] : loadLocal(LOCAL_KEYS.searchLogs, [])
  );

  const [exploreQuery, setExploreQuery] = useState<string | undefined>(undefined);
  const [exploreMode, setExploreMode] = useState<'FIND REF' | 'FIND & THINK' | 'AUTO CREATE'>(
    'FIND & THINK'
  );
  const [exploreImportUrl, setExploreImportUrl] = useState<string | undefined>(undefined);
  const [exploreUrlAction, setExploreUrlAction] = useState<UrlEngineAction | undefined>(undefined);
  const [exploreSessionKey, setExploreSessionKey] = useState(0);
  const [studioAgentChat, setStudioAgentChat] = useState<AgentId | 'auto'>('auto');
  const [adminToken, setAdminToken] = useState<string | null>(null);
  // Member session token stays strictly in React memory (never persisted to localStorage)
  const [memberToken, setMemberToken] = useState<string | null>(null);
  const [currentMember, setCurrentMember] = useState<MemberAccount | null>(null);

  const utmRef = useRef(getInitialUtmParams());

  const isLocalOrDemoMode = !CLOUD_SYNC_ENABLED || !currentUser;
  const isAdminAuthorized = Boolean(
    !CLOUD_SYNC_ENABLED ||
      (currentUser && currentUser.email === ADMIN_EMAIL && currentUser.emailVerified)
  );

  // Persist local workspace changes when operating without Cloud Sync
  useEffect(() => {
    if (!CLOUD_SYNC_ENABLED) saveLocal(LOCAL_KEYS.profiles, profiles);
  }, [profiles]);
  useEffect(() => {
    if (!CLOUD_SYNC_ENABLED) saveLocal(LOCAL_KEYS.projects, projects);
  }, [projects]);
  useEffect(() => {
    if (!CLOUD_SYNC_ENABLED) saveLocal(LOCAL_KEYS.references, references);
  }, [references]);
  useEffect(() => {
    if (!CLOUD_SYNC_ENABLED) saveLocal(LOCAL_KEYS.community, communityPosts);
  }, [communityPosts]);
  useEffect(() => {
    if (!CLOUD_SYNC_ENABLED) saveLocal(LOCAL_KEYS.leads, leads);
  }, [leads]);
  useEffect(() => {
    if (!CLOUD_SYNC_ENABLED) saveLocal(LOCAL_KEYS.agentRuns, agentRuns);
  }, [agentRuns]);
  useEffect(() => {
    if (!CLOUD_SYNC_ENABLED) saveLocal(LOCAL_KEYS.searchLogs, searchLogs);
  }, [searchLogs]);

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      window.localStorage.setItem('creaka_theme', 'dark');
    } else {
      root.classList.remove('dark');
      window.localStorage.setItem('creaka_theme', 'light');
    }
  }, [darkMode]);

  // Optional Cloud Sync (only runs when CLOUD_SYNC_ENABLED === true)
  useEffect(() => {
    if (!CLOUD_SYNC_ENABLED) return;

    void testFirestoreConnection();

    const unsubscribe = subscribeToAuth(async (user) => {
      setCurrentUser(user);
      setAuthReady(true);
      setAuthError(null);

      if (!user) {
        setProfiles([DEMO_DNA_PROFILE]);
        setActiveProfileId(DEMO_DNA_PROFILE.id);
        setProjects([DEMO_PROJECT_SIAM_FUTURE]);
        setSelectedProjectId(DEMO_PROJECT_SIAM_FUTURE.id);
        setReferences(DEMO_REFERENCES);
        setCommunityPosts(DEMO_COMMUNITY_POSTS);
        setLeads(DEMO_LEADS);
        setAgentRuns([]);
        setSearchLogs([]);
        return;
      }

      try {
        const [
          remoteProfiles,
          remoteProjects,
          remoteRefs,
          remoteRuns,
          remoteSearches,
          remotePrivateLead,
          remoteCommunity,
        ] = await Promise.all([
          loadOwnedCollection<CreativeDnaProfile>('creativeProfiles', user.uid),
          loadOwnedCollection<ShowProject>('projects', user.uid),
          loadOwnedCollection<ReferenceItem>('references', user.uid),
          loadOwnedCollection<AgentRunLog>('agentRuns', user.uid),
          loadOwnedCollection<SearchLogRecord>('searchLogs', user.uid),
          loadUserPrivateLead(user.uid),
          loadCommunityPostsFromFirestore<CommunityPost>().catch(() => []),
        ]);

        let activeProfiles = remoteProfiles;
        if (activeProfiles.length === 0) {
          const starterProfile = buildStarterProfile(user);
          activeProfiles = [starterProfile];
          await saveOwnedDoc(
            'creativeProfiles',
            starterProfile.id,
            user.uid,
            starterProfile as unknown as Record<string, unknown>
          );
        }

        let activeProjects = remoteProjects;
        if (activeProjects.length === 0) {
          const starterProject = buildStarterProject(user, activeProfiles[0].id);
          activeProjects = [starterProject];
          await saveOwnedDoc(
            'projects',
            starterProject.id,
            user.uid,
            starterProject as unknown as Record<string, unknown>
          );
        }

        const starterLead = buildStarterLead(user, utmRef.current);
        const mergedLead: LeadRecord = remotePrivateLead
          ? {
              ...starterLead,
              fullName: String(remotePrivateLead.fullName || starterLead.fullName),
              email: String(remotePrivateLead.email || starterLead.email),
              phone: String(remotePrivateLead.phone || ''),
              dateOfBirth: String(remotePrivateLead.dateOfBirth || ''),
              age:
                typeof remotePrivateLead.age === 'number' && remotePrivateLead.age > 0
                  ? remotePrivateLead.age
                  : '',
              education: String(remotePrivateLead.education || ''),
              occupation: String(remotePrivateLead.occupation || ''),
              organization: String(remotePrivateLead.organization || ''),
              agencyOrTeam: String(remotePrivateLead.agencyOrTeam || ''),
              instagram: String(remotePrivateLead.instagram || ''),
              tiktok: String(remotePrivateLead.tiktok || ''),
              facebook: String(remotePrivateLead.facebook || ''),
              youtube: String(remotePrivateLead.youtube || ''),
              utmSource: String(remotePrivateLead.utmSource || starterLead.utmSource),
              utmMedium: String(remotePrivateLead.utmMedium || starterLead.utmMedium),
              utmCampaign: String(remotePrivateLead.utmCampaign || starterLead.utmCampaign),
              utmContent: String(remotePrivateLead.utmContent || starterLead.utmContent),
              utmTerm: String(remotePrivateLead.utmTerm || starterLead.utmTerm),
              privacyAcknowledged: Boolean(remotePrivateLead.privacyAcknowledged ?? true),
              aiAnalysisConsent: Boolean(remotePrivateLead.aiAnalysisConsent ?? true),
              marketingConsent: Boolean(remotePrivateLead.marketingConsent ?? false),
              communityConsent: Boolean(remotePrivateLead.communityConsent ?? false),
              consentVersion: String(remotePrivateLead.consentVersion || 'v1.0'),
              consentDate: String(remotePrivateLead.consentDate || starterLead.consentDate),
              consentUpdatedDate: String(
                remotePrivateLead.consentUpdatedDate || starterLead.consentUpdatedDate
              ),
              consentWithdrawalDate: String(remotePrivateLead.consentWithdrawalDate || ''),
            }
          : starterLead;

        const { summaryData, privateData } = toFirestoreLeadPayloads(
          mergedLead,
          activeProfiles[0].completionPercent || 0,
          false
        );
        await saveUserLeadToFirestore(user.uid, summaryData, privateData);

        setProfiles(activeProfiles);
        setActiveProfileId(activeProfiles[0].id);
        setProjects(activeProjects);
        setSelectedProjectId(activeProjects[0].id);
        setReferences(remoteRefs);
        setAgentRuns(remoteRuns);
        setSearchLogs(remoteSearches);
        setCommunityPosts(
          remoteCommunity.length > 0 ? remoteCommunity : DEMO_COMMUNITY_POSTS
        );

        if (user.email === ADMIN_EMAIL && user.emailVerified) {
          const [allUsers, allProfiles, allProjects, allRefs, allRuns, allSearches] =
            await Promise.all([
              loadAdminCollection<Record<string, unknown>>('users'),
              loadAdminCollection<CreativeDnaProfile>('creativeProfiles'),
              loadAdminCollection<ShowProject>('projects'),
              loadAdminCollection<ReferenceItem>('references'),
              loadAdminCollection<AgentRunLog>('agentRuns'),
              loadAdminCollection<SearchLogRecord>('searchLogs'),
            ]);

          const adminLeadList: LeadRecord[] = await Promise.all(
            allUsers.map(async (u) => {
              const uid = String(u.uid || u.id || '');
              const priv = uid ? await loadUserPrivateLead(uid).catch(() => null) : null;
              return {
                uid,
                registrationDate: new Date().toISOString().slice(0, 10),
                fullName: String(priv?.fullName || u.displayName || 'CreAkA User'),
                nickname: String(u.nickname || ''),
                stageName: String(u.stageName || ''),
                dateOfBirth: String(priv?.dateOfBirth || ''),
                age: typeof priv?.age === 'number' && priv.age > 0 ? priv.age : '',
                email: String(priv?.email || ''),
                phone: String(priv?.phone || ''),
                instagram: String(priv?.instagram || ''),
                tiktok: String(priv?.tiktok || ''),
                facebook: String(priv?.facebook || ''),
                youtube: String(priv?.youtube || ''),
                education: String(priv?.education || ''),
                occupation: String(priv?.occupation || ''),
                organization: String(priv?.organization || ''),
                agencyOrTeam: String(priv?.agencyOrTeam || ''),
                userSegments: Array.isArray(u.userSegments)
                  ? (u.userSegments as string[])
                  : [],
                creativeInterests: Array.isArray(u.creativeInterests)
                  ? (u.creativeInterests as string[])
                  : [],
                userNeeds: Array.isArray(u.userNeeds) ? (u.userNeeds as string[]) : [],
                acquisitionSource: String(u.acquisitionSource || 'Direct Website'),
                utmSource: String(priv?.utmSource || ''),
                utmMedium: String(priv?.utmMedium || ''),
                utmCampaign: String(priv?.utmCampaign || ''),
                utmContent: String(priv?.utmContent || ''),
                utmTerm: String(priv?.utmTerm || ''),
                leadStatus: (u.leadStatus as LeadRecord['leadStatus']) || 'REGISTERED',
                lastActiveDate: new Date().toISOString().slice(0, 10),
                adminNotes: String(priv?.adminNotes || ''),
                privacyAcknowledged: Boolean(priv?.privacyAcknowledged ?? true),
                aiAnalysisConsent: Boolean(priv?.aiAnalysisConsent ?? true),
                marketingConsent: Boolean(priv?.marketingConsent ?? false),
                communityConsent: Boolean(priv?.communityConsent ?? false),
                consentVersion: String(priv?.consentVersion || 'v1.0'),
                consentDate: String(priv?.consentDate || ''),
                consentUpdatedDate: String(priv?.consentUpdatedDate || ''),
                consentWithdrawalDate: String(priv?.consentWithdrawalDate || ''),
              };
            })
          );

          setLeads(adminLeadList.length > 0 ? adminLeadList : [mergedLead]);
          if (allProfiles.length > 0) setProfiles(allProfiles);
          if (allProjects.length > 0) setProjects(allProjects);
          if (allRefs.length > 0) setReferences(allRefs);
          if (allRuns.length > 0) setAgentRuns(allRuns);
          if (allSearches.length > 0) setSearchLogs(allSearches);
        } else {
          setLeads([mergedLead]);
        }
      } catch (err) {
        setAuthError(
          err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลจากฐานข้อมูลได้'
        );
      }
    });

    return () => unsubscribe();
  }, []);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? projects[0],
    [projects, selectedProjectId]
  );

  const activeDna = useMemo(
    () =>
      profiles.find((p) => p.id === activeProject?.dnaProfileId) ??
      profiles.find((p) => p.id === activeProfileId) ??
      profiles[0],
    [profiles, activeProject, activeProfileId]
  );

  const currentLead = useMemo(() => {
    if (currentMember) {
      const match = leads.find(
        (l) => l.uid === currentMember.uid || l.email.toLowerCase() === currentMember.email.toLowerCase()
      );
      if (match) return match;
    }
    if (CLOUD_SYNC_ENABLED && currentUser) {
      return (
        leads.find((l) => l.uid === currentUser.uid) ??
        buildStarterLead(currentUser, utmRef.current)
      );
    }
    return leads[0];
  }, [leads, currentUser, currentMember]);

  const navigateTo = (page: PageId) => {
    setActivePage(page);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoogleSignIn = async () => {
    if (!CLOUD_SYNC_ENABLED) return;
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed');
    }
  };

  const handleGoogleSignOut = async () => {
    if (!CLOUD_SYNC_ENABLED) return;
    await signOutUser();
    navigateTo('home');
  };

  const handleResetLocalData = () => {
    Object.values(LOCAL_KEYS).forEach((k) => window.localStorage.removeItem(k));
    setProfiles([DEMO_DNA_PROFILE]);
    setActiveProfileId(DEMO_DNA_PROFILE.id);
    setProjects([DEMO_PROJECT_SIAM_FUTURE]);
    setSelectedProjectId(DEMO_PROJECT_SIAM_FUTURE.id);
    setReferences(DEMO_REFERENCES);
    setCommunityPosts(DEMO_COMMUNITY_POSTS);
    setLeads(DEMO_LEADS);
    setAgentRuns([]);
    setSearchLogs([]);
  };

  const memberToLeadRecord = useCallback(
    (member: MemberAccount, status: LeadRecord['leadStatus'] = 'REGISTERED'): LeadRecord => ({
      uid: member.uid,
      registrationDate: member.registrationDate,
      fullName: member.fullName,
      nickname: member.nickname,
      stageName: member.stageName,
      dateOfBirth: '',
      age: '',
      email: member.email,
      phone: member.phone,
      instagram: '',
      tiktok: '',
      facebook: '',
      youtube: '',
      education: '',
      occupation: member.creativeRole,
      organization: member.organization,
      agencyOrTeam: member.organization,
      userSegments: member.userSegments,
      creativeInterests: ['Show Design'],
      userNeeds: ['ค้นหา Reference', 'ออกแบบโชว์'],
      acquisitionSource: member.acquisitionSource || 'Direct Member Signup',
      utmSource: utmRef.current.utmSource,
      utmMedium: utmRef.current.utmMedium,
      utmCampaign: utmRef.current.utmCampaign,
      utmContent: utmRef.current.utmContent,
      utmTerm: utmRef.current.utmTerm,
      leadStatus: status,
      lastActiveDate: member.lastActiveDate,
      adminNotes: '',
      privacyAcknowledged: member.privacyAcknowledged,
      aiAnalysisConsent: member.aiAnalysisConsent,
      marketingConsent: member.marketingConsent,
      communityConsent: member.communityConsent,
      consentVersion: 'v1.0',
      consentDate: member.registrationDate,
      consentUpdatedDate: member.lastActiveDate,
      consentWithdrawalDate: '',
    }),
    []
  );

  const handleMemberAuthSuccess = (
    member: MemberAccount,
    token: string,
    mode: 'register' | 'login'
  ) => {
    setMemberToken(token);
    setCurrentMember(member);

    const leadStatus: LeadRecord['leadStatus'] = mode === 'register' ? 'REGISTERED' : 'ACTIVE USER';
    setLeads((prev) => {
      const idx = prev.findIndex(
        (l) => l.uid === member.uid || l.email.toLowerCase() === member.email.toLowerCase()
      );
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          ...memberToLeadRecord(member, updated[idx].leadStatus === 'REGISTERED' ? leadStatus : updated[idx].leadStatus),
          adminNotes: updated[idx].adminNotes,
        };
        return updated;
      }
      return [memberToLeadRecord(member, leadStatus), ...prev];
    });

    const existingDna = profiles.find((p) => p.ownerId === member.uid);
    if (existingDna) {
      setActiveProfileId(existingDna.id);
    } else {
      const newDnaId = `dna-${member.uid}`;
      const seededDna: CreativeDnaProfile = {
        id: newDnaId,
        ownerId: member.uid,
        profileType: 'creator',
        title: `${member.stageName || member.fullName} Creative DNA`,
        whoYouAre: {
          fullName: member.fullName,
          nickname: member.nickname,
          stageName: member.stageName,
          dateOfBirth: '',
          age: '',
          heightCm: '',
          weightKg: '',
          phone: member.phone,
          socialMedia: '',
          educationOrOccupation: member.creativeRole,
          organizationOrTeam: member.organization,
          photoDataUrl: '',
          creativeRole: member.creativeRole,
        },
        whatYouLove: {
          favoriteMusicGenres: member.favoriteMusicGenres,
          favoriteArtists: '',
          creativeInspiration: '',
          hobbies: '',
          specialSkills: '',
          threeWords: ['', '', ''],
          favoriteColor: '',
          fashionStyle: '',
          favoriteShowFormats: '',
        },
        whatYouCanDo: {
          skills: [],
          uniquePerformanceStyle: '',
          experienceAndWorks: '',
          dreamShow: '',
          portfolioLinks: '',
        },
        consent: {
          privacyAcknowledged: member.privacyAcknowledged,
          aiAnalysisConsent: member.aiAnalysisConsent,
          communityPublishConsent: member.communityConsent,
          updatedAt: member.lastActiveDate,
        },
        dnaReport: null,
        completionPercent: member.favoriteMusicGenres ? 30 : 20,
        updatedAt: member.lastActiveDate,
      };
      setProfiles((prev) => [seededDna, ...prev]);
      setActiveProfileId(newDnaId);
    }
  };

  const handleMemberUpdated = (member: MemberAccount) => {
    setCurrentMember(member);
    setLeads((prev) =>
      prev.map((l) =>
        l.uid === member.uid || l.email.toLowerCase() === member.email.toLowerCase()
          ? {
              ...l,
              fullName: member.fullName,
              nickname: member.nickname,
              stageName: member.stageName,
              phone: member.phone,
              organization: member.organization,
              occupation: member.creativeRole,
              aiAnalysisConsent: member.aiAnalysisConsent,
              marketingConsent: member.marketingConsent,
              communityConsent: member.communityConsent,
              lastActiveDate: member.lastActiveDate,
              consentUpdatedDate: member.lastActiveDate,
            }
          : l
      )
    );
    setProfiles((prev) =>
      prev.map((p) =>
        p.ownerId === member.uid
          ? {
              ...p,
              whoYouAre: {
                ...p.whoYouAre,
                fullName: member.fullName,
                nickname: member.nickname,
                stageName: member.stageName,
                phone: member.phone,
                organizationOrTeam: member.organization,
                creativeRole: member.creativeRole,
              },
              whatYouLove: {
                ...p.whatYouLove,
                favoriteMusicGenres: member.favoriteMusicGenres,
              },
              consent: {
                ...p.consent,
                aiAnalysisConsent: member.aiAnalysisConsent,
                communityPublishConsent: member.communityConsent,
                updatedAt: member.lastActiveDate,
              },
              updatedAt: member.lastActiveDate,
            }
          : p
      )
    );
  };

  const handleMemberLogout = () => {
    setMemberToken(null);
    setCurrentMember(null);
  };

  const handleMergeServerMembers = useCallback(
    (members: MemberAccount[]) => {
      setLeads((prev) => {
        const next = [...prev];
        for (const m of members) {
          const existingIdx = next.findIndex(
            (l) => l.uid === m.uid || l.email.toLowerCase() === m.email.toLowerCase()
          );
          if (existingIdx === -1) {
            next.unshift(memberToLeadRecord(m, 'REGISTERED'));
          }
        }
        return next;
      });
    },
    [memberToLeadRecord]
  );

  // Profile handlers
  const handleSaveProfile = async (updated: CreativeDnaProfile) => {
    setProfiles((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    if (CLOUD_SYNC_ENABLED && currentUser) {
      await saveOwnedDoc(
        'creativeProfiles',
        updated.id,
        currentUser.uid,
        updated as unknown as Record<string, unknown>
      );
    }
  };

  const handleCreateProfile = (type: 'creator' | 'artist') => {
    const ownerId = (CLOUD_SYNC_ENABLED && currentUser?.uid) || 'local-creator';
    const today = new Date().toISOString().slice(0, 10);
    const created: CreativeDnaProfile = {
      id: `dna-${Date.now()}`,
      ownerId,
      profileType: type,
      title: type === 'artist' ? 'New Artist Profile' : 'New Creator Profile',
      whoYouAre: {
        fullName: '',
        nickname: '',
        stageName: '',
        dateOfBirth: '',
        age: '',
        heightCm: '',
        weightKg: '',
        phone: '',
        socialMedia: '',
        educationOrOccupation: '',
        organizationOrTeam: '',
        photoDataUrl: '',
        creativeRole: type === 'artist' ? 'Artist / Performer' : 'Creative Show',
      },
      whatYouLove: {
        favoriteMusicGenres: '',
        favoriteArtists: '',
        creativeInspiration: '',
        hobbies: '',
        specialSkills: '',
        threeWords: ['', '', ''],
        favoriteColor: '',
        fashionStyle: '',
        favoriteShowFormats: '',
      },
      whatYouCanDo: {
        skills: [],
        uniquePerformanceStyle: '',
        experienceAndWorks: '',
        dreamShow: '',
        portfolioLinks: '',
      },
      consent: {
        privacyAcknowledged: true,
        aiAnalysisConsent: true,
        communityPublishConsent: false,
        updatedAt: today,
      },
      dnaReport: null,
      completionPercent: 10,
      updatedAt: today,
    };
    setProfiles((prev) => [created, ...prev]);
    setActiveProfileId(created.id);
    if (CLOUD_SYNC_ENABLED && currentUser) {
      void saveOwnedDoc(
        'creativeProfiles',
        created.id,
        currentUser.uid,
        created as unknown as Record<string, unknown>
      );
    }
  };

  const handleSaveLead = async (updatedLead: LeadRecord) => {
    const withUtm: LeadRecord = {
      ...updatedLead,
      utmSource: updatedLead.utmSource || utmRef.current.utmSource,
      utmMedium: updatedLead.utmMedium || utmRef.current.utmMedium,
      utmCampaign: updatedLead.utmCampaign || utmRef.current.utmCampaign,
      utmContent: updatedLead.utmContent || utmRef.current.utmContent,
      utmTerm: updatedLead.utmTerm || utmRef.current.utmTerm,
    };
    setLeads((prev) => {
      const exists = prev.some((l) => l.uid === withUtm.uid);
      return exists
        ? prev.map((l) => (l.uid === withUtm.uid ? withUtm : l))
        : [withUtm, ...prev];
    });
    if (CLOUD_SYNC_ENABLED && currentUser) {
      const { summaryData, privateData } = toFirestoreLeadPayloads(
        withUtm,
        activeDna?.completionPercent || 0,
        isAdminAuthorized
      );
      await saveUserLeadToFirestore(withUtm.uid, summaryData, privateData);
    }
  };

  const handleUpdateLeadPatch = async (uid: string, patch: Partial<LeadRecord>) => {
    const target = leads.find((l) => l.uid === uid);
    if (!target) return;
    const merged: LeadRecord = { ...target, ...patch };
    setLeads((prev) => prev.map((l) => (l.uid === uid ? merged : l)));
    if (CLOUD_SYNC_ENABLED && currentUser && isAdminAuthorized) {
      const { summaryData, privateData } = toFirestoreLeadPayloads(
        merged,
        activeDna?.completionPercent || 0,
        true
      );
      await saveUserLeadToFirestore(uid, summaryData, privateData);
    }
  };

  const handleDeletePersonalData = async () => {
    if (CLOUD_SYNC_ENABLED && currentUser) {
      await deleteOwnedDoc('creativeProfiles', activeDna.id);
    }
    const fresh =
      CLOUD_SYNC_ENABLED && currentUser
        ? buildStarterProfile(currentUser)
        : { ...DEMO_DNA_PROFILE, id: activeDna.id };
    setProfiles((prev) => prev.map((p) => (p.id === activeDna.id ? fresh : p)));
    setActiveProfileId(fresh.id);
  };

  // Reference handlers
  const handleSaveReference = (ref: ReferenceItem) => {
    const normalized: ReferenceItem = {
      ...ref,
      ownerId: (CLOUD_SYNC_ENABLED && currentUser?.uid) || ref.ownerId || 'local-creator',
    };
    setReferences((prev) => {
      const exists = prev.some((r) => r.id === normalized.id);
      return exists
        ? prev.map((r) => (r.id === normalized.id ? normalized : r))
        : [normalized, ...prev];
    });
    if (CLOUD_SYNC_ENABLED && currentUser) {
      void saveOwnedDoc(
        'references',
        normalized.id,
        currentUser.uid,
        normalized as unknown as Record<string, unknown>
      );
    }
  };

  const handleDeleteReference = (id: string) => {
    setReferences((prev) => prev.filter((r) => r.id !== id));
    if (CLOUD_SYNC_ENABLED && currentUser) {
      void deleteOwnedDoc('references', id);
    }
  };

  const handleAddRefToProject = (ref: ReferenceItem, targetProjectId = activeProject.id) => {
    const normalized: ReferenceItem = {
      ...ref,
      ownerId: (CLOUD_SYNC_ENABLED && currentUser?.uid) || ref.ownerId || 'local-creator',
      projectId: targetProjectId,
    };
    handleSaveReference(normalized);
    const targetProject = projects.find((p) => p.id === targetProjectId);
    if (targetProject && !targetProject.referenceIds.includes(normalized.id)) {
      const updatedProject: ShowProject = {
        ...targetProject,
        referenceIds: [...targetProject.referenceIds, normalized.id],
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      handleUpdateProject(updatedProject);
    }
  };

  // Project handlers
  const handleUpdateProject = (updated: ShowProject) => {
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    if (CLOUD_SYNC_ENABLED && currentUser) {
      void saveOwnedDoc(
        'projects',
        updated.id,
        currentUser.uid,
        updated as unknown as Record<string, unknown>
      );
    }
  };

  const handleCreateProject = (
    brief: ProjectBrief,
    dnaId: string,
    initialStatus: ShowProject['status'] = 'DRAFT',
    reviewerNotes = '',
    navigateAfter = true
  ) => {
    const ownerId = (CLOUD_SYNC_ENABLED && currentUser?.uid) || 'local-creator';
    const today = new Date().toISOString().slice(0, 10);
    const created: ShowProject = {
      id: `proj-${Date.now()}`,
      ownerId,
      isDemo: false,
      visibility: 'private',
      status: initialStatus,
      activeStep: 'brief',
      dnaProfileId: dnaId || activeDna.id,
      brief,
      referenceIds: [],
      masterPlan: null,
      transformationSteps: [],
      transformationMap: [],
      bigIdeas: [],
      selectedBigIdeaIndex: null,
      gate01Approved: false,
      showConcept: null,
      productionBook: null,
      gate02Approved: false,
      gate03Approved: false,
      reviewerNotes,
      versionHistory: [
        {
          version: 'v1.0',
          timestamp: today,
          summary: `Created project: ${brief.projectName} (${initialStatus})`,
        },
      ],
      createdAt: today,
      updatedAt: today,
    };
    setProjects((prev) => [created, ...prev]);
    setSelectedProjectId(created.id);
    if (CLOUD_SYNC_ENABLED && currentUser) {
      void saveOwnedDoc(
        'projects',
        created.id,
        currentUser.uid,
        created as unknown as Record<string, unknown>
      );
    }
    if (navigateAfter) {
      navigateTo('studio');
    }
  };

  const handleAddLead = (lead: LeadRecord) => {
    setLeads((prev) => [lead, ...prev]);
  };

  const handleDeleteLead = (uid: string) => {
    setLeads((prev) => prev.filter((l) => l.uid !== uid));
  };

  const handleDuplicateProject = (projectId: string) => {
    const source = projects.find((p) => p.id === projectId);
    if (!source) return;
    const today = new Date().toISOString().slice(0, 10);
    const copy: ShowProject = {
      ...source,
      id: `proj-${Date.now()}`,
      ownerId: (CLOUD_SYNC_ENABLED && currentUser?.uid) || source.ownerId,
      brief: {
        ...source.brief,
        projectName: `${source.brief.projectName} (Copy)`,
      },
      createdAt: today,
      updatedAt: today,
    };
    setProjects((prev) => [copy, ...prev]);
    if (CLOUD_SYNC_ENABLED && currentUser) {
      void saveOwnedDoc(
        'projects',
        copy.id,
        currentUser.uid,
        copy as unknown as Record<string, unknown>
      );
    }
  };

  const handleDeleteProject = (projectId: string) => {
    setProjects((prev) => {
      const remaining = prev.filter((p) => p.id !== projectId);
      if (selectedProjectId === projectId && remaining[0]) {
        setSelectedProjectId(remaining[0].id);
      }
      return remaining;
    });
    if (CLOUD_SYNC_ENABLED && currentUser) {
      void deleteOwnedDoc('projects', projectId);
    }
  };

  // Logs
  const handleLogAgentRun = (log: Omit<AgentRunLog, 'id' | 'ownerId' | 'createdAt'>) => {
    const entry: AgentRunLog = {
      ...log,
      id: `run-${Date.now()}`,
      ownerId: (CLOUD_SYNC_ENABLED && currentUser?.uid) || 'local-creator',
      createdAt: new Date().toISOString(),
    };
    setAgentRuns((prev) => [entry, ...prev]);
    if (CLOUD_SYNC_ENABLED && currentUser) {
      void saveOwnedDoc(
        'agentRuns',
        entry.id,
        currentUser.uid,
        entry as unknown as Record<string, unknown>
      );
    }
  };

  const handleLogSearch = (queryText: string, platforms: string[], count: number, status: string) => {
    const entry: SearchLogRecord = {
      id: `search-${Date.now()}`,
      ownerId: (CLOUD_SYNC_ENABLED && currentUser?.uid) || 'local-creator',
      projectId: activeProject.id,
      query: queryText,
      platforms,
      resultCount: count,
      status,
      createdAt: new Date().toISOString(),
    };
    setSearchLogs((prev) => [entry, ...prev]);
    if (CLOUD_SYNC_ENABLED && currentUser) {
      void saveOwnedDoc(
        'searchLogs',
        entry.id,
        currentUser.uid,
        entry as unknown as Record<string, unknown>
      );
    }
  };

  // Community handlers
  const handlePublishCommunityPost = (
    post: Omit<CommunityPost, 'id' | 'likesCount' | 'comments' | 'createdAt'>
  ) => {
    const created: CommunityPost = {
      ...post,
      id: `comm-${Date.now()}`,
      authorId: (CLOUD_SYNC_ENABLED && currentUser?.uid) || post.authorId || 'local-creator',
      likesCount: 0,
      comments: [],
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setCommunityPosts((prev) => [created, ...prev]);
    if (CLOUD_SYNC_ENABLED && currentUser) {
      void saveCommunityPostToFirestore(
        created.id,
        created as unknown as Record<string, unknown>
      );
    }
  };

  const handleLikeCommunityPost = (id: string) => {
    setCommunityPosts((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const updated = { ...p, likesCount: p.likesCount + 1 };
        if (CLOUD_SYNC_ENABLED && currentUser) {
          void saveCommunityPostToFirestore(
            updated.id,
            updated as unknown as Record<string, unknown>
          );
        }
        return updated;
      })
    );
  };

  const handleAddCommunityComment = (id: string, text: string) => {
    const author =
      currentLead?.stageName ||
      currentLead?.fullName ||
      (CLOUD_SYNC_ENABLED ? currentUser?.displayName : null) ||
      'Creator';
    setCommunityPosts((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const updated: CommunityPost = {
          ...p,
          comments: [
            ...p.comments,
            {
              author,
              text,
              createdAt: new Date().toISOString().slice(0, 10),
            },
          ],
        };
        if (CLOUD_SYNC_ENABLED && currentUser) {
          void saveCommunityPostToFirestore(
            updated.id,
            updated as unknown as Record<string, unknown>
          );
        }
        return updated;
      })
    );
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] dark:bg-[#101010] text-[#101010] dark:text-[#FFFFFF] transition-colors flex flex-col">
      {/* TOP BAR CONTRACT: 3 zones (Wordmark — 4 Primary Links + Menu — Controls + CTA) */}
      <header className="sticky top-0 z-40 bg-[#FFFFFF]/95 dark:bg-[#101010]/95 backdrop-blur border-b border-[#101010] dark:border-neutral-800 print:hidden">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="font-display text-2xl font-bold tracking-tight text-[#101010] dark:text-white whitespace-nowrap shrink-0"
          >
            CreAkA<span className="text-[#FF4026]">.</span>
          </button>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-6 text-xs font-mono tracking-wider"
          >
            {[
              { id: 'explore' as PageId, label: 'EXPLORE' },
              { id: 'projects' as PageId, label: 'PROJECTS' },
              { id: 'studio' as PageId, label: 'AI STUDIO' },
              { id: 'consultation' as PageId, label: 'PRIVATE CONSULT' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activePage === item.id
                    ? 'border-[#FF4026] text-[#101010] dark:text-white font-bold'
                    : 'border-transparent text-[#808080] hover:text-[#101010] dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                menuOpen
                  ? 'border-[#FF4026] text-[#FF4026] font-bold'
                  : 'border-transparent text-[#808080] hover:text-[#101010] dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>ALL PAGES (10)</span>
            </button>
          </nav>

          {/* Zone 3: Theme, Auth (when enabled) & Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label="Toggle Light/Dark Mode"
              className="p-2 border border-[#D9D9D9] dark:border-neutral-700 hover:border-[#101010] dark:hover:border-white"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {CLOUD_SYNC_ENABLED && authReady && !currentUser && (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-mono border border-[#101010] dark:border-neutral-700 hover:bg-[#F0F0F0] dark:hover:bg-neutral-900 whitespace-nowrap"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>SIGN IN</span>
              </button>
            )}

            {CLOUD_SYNC_ENABLED && currentUser && (
              <button
                type="button"
                onClick={() => navigateTo('settings')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-mono border border-[#D9D9D9] dark:border-neutral-700 whitespace-nowrap"
                title={currentUser.email || undefined}
              >
                <span className="w-2 h-2 bg-[#FF4026]" />
                <span>{currentUser.displayName?.split(' ')[0] || 'ACCOUNT'}</span>
              </button>
            )}

            {currentMember ? (
              <button
                type="button"
                onClick={() => navigateTo('member')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-mono border border-[#101010] dark:border-neutral-700 hover:bg-[#F0F0F0] dark:hover:bg-neutral-900 whitespace-nowrap"
                title={currentMember.email}
              >
                <span className="w-2 h-2 bg-[#FF4026]" />
                <span className="max-w-[100px] truncate">
                  {currentMember.stageName || currentMember.fullName.split(' ')[0]}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigateTo('member')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-mono border border-[#101010] dark:border-neutral-700 hover:bg-[#101010] hover:text-white dark:hover:bg-white dark:hover:text-[#101010] transition-colors whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5 text-[#FF4026]" />
                <span className="hidden sm:inline">สมัครสมาชิก</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => navigateTo('admin')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-mono border transition-colors whitespace-nowrap ${
                activePage === 'admin' || adminToken
                  ? 'border-[#FF4026] bg-[#101010] text-white'
                  : 'border-[#D9D9D9] dark:border-neutral-700 hover:border-[#FF4026]'
              }`}
              title="Admin Login & Status Management"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#FF4026]" />
              <span className="hidden sm:inline">{adminToken ? 'ADMIN ✓' : 'ADMIN'}</span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('studio')}
              className="px-4 py-2 text-xs font-mono font-bold bg-[#FF4026] text-white hover:bg-[#101010] transition-colors whitespace-nowrap shrink-0"
            >
              START CREATING
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="md:hidden p-2 border border-[#101010] dark:border-neutral-700"
              aria-label="Toggle Navigation Menu"
            >
              {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* FULL 10-PAGE + ADMIN NAVIGATION DRAWER */}
        {menuOpen && (
          <div className="border-t border-[#101010] dark:border-neutral-800 bg-[#FFFFFF] dark:bg-[#101010]">
            <div className="max-w-[1440px] mx-auto px-6 lg:px-10 py-6 space-y-4">
              <div className="flex items-center justify-between">
                <p className="font-mono text-xs text-[#808080]">
                  CREAKA ECOSYSTEM DIRECTORY — 10 PAGES + ADMIN
                </p>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className="text-xs font-mono underline"
                >
                  CLOSE
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {FULL_DIRECTORY.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`p-3 border text-left transition-colors ${
                      activePage === item.id
                        ? 'border-[#FF4026] bg-[#101010] text-white'
                        : 'border-[#D9D9D9] dark:border-neutral-800 hover:border-[#101010]'
                    }`}
                  >
                    <p className="font-mono text-[11px] text-[#FF4026]">{item.code}</p>
                    <p className="text-xs font-bold mt-0.5">{item.label}</p>
                    <p className="text-[11px] opacity-75">{item.thai}</p>
                  </button>
                ))}
              </div>
              {isAdminAuthorized && (
                <div className="pt-3 border-t border-[#F0F0F0] dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => navigateTo('admin')}
                    className={`px-4 py-2 text-xs font-mono font-bold border ${
                      activePage === 'admin'
                        ? 'border-[#FF4026] bg-[#FF4026] text-white'
                        : 'border-[#101010] dark:border-neutral-700 hover:bg-[#101010] hover:text-white'
                    }`}
                  >
                    11 / ADMIN &amp; LEAD INTELLIGENCE CRM + EXCEL EXPORT
                  </button>
                  <span className="font-mono text-[11px] text-[#808080]">
                    {CLOUD_SYNC_ENABLED
                      ? 'CLOUD FIRESTORE SYNC ENABLED'
                      : 'LOCAL BROWSER STORAGE (AUTO-SAVED)'}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {authError && (
        <div className="bg-[#FF4026] text-white px-6 py-2 text-xs font-mono text-center print:hidden">
          {authError}
        </div>
      )}

      {/* MAIN PAGE CONTENT */}
      <main className="flex-1 pb-20 md:pb-0">
        {activePage === 'home' && (
          <LandingHomePage
            projects={projects}
            selectedProjectId={activeProject.id}
            onSelectProject={(id) => setSelectedProjectId(id)}
            references={references}
            communityPosts={communityPosts}
            onNavigate={navigateTo}
            onQuickPrompt={(prompt, refUrl, mode) => {
              const combined = refUrl ? `${prompt}\nReference URL: ${refUrl}`.trim() : prompt;
              setExploreImportUrl(undefined);
              setExploreUrlAction(undefined);
              setExploreQuery(combined);
              setExploreMode(mode === 'auto-create' ? 'AUTO CREATE' : 'FIND REF');
              setExploreSessionKey((k) => k + 1);
              navigateTo('explore');
            }}
            onUrlAction={(url, prompt, action) => {
              setExploreImportUrl(url);
              setExploreUrlAction(action);
              setExploreQuery(prompt || undefined);
              setExploreSessionKey((k) => k + 1);
              navigateTo('explore');
            }}
            onSelectAgentToChat={(agentId) => {
              setStudioAgentChat(agentId);
              navigateTo('studio');
            }}
            onSaveReference={handleSaveReference}
            onDeleteReference={handleDeleteReference}
            onAddRefToProject={(ref) => handleAddRefToProject(ref, activeProject.id)}
            currentMember={currentMember}
          />
        )}

        {activePage === 'member' && (
          <MemberAuthPage
            memberToken={memberToken}
            currentMember={currentMember}
            dnaCompletionPercent={activeDna?.completionPercent || 0}
            projectsCount={projects.length}
            onAuthSuccess={handleMemberAuthSuccess}
            onMemberUpdated={handleMemberUpdated}
            onLogout={handleMemberLogout}
            onNavigate={navigateTo}
            onAdminUnlocked={(token) => {
              setAdminToken(token);
              navigateTo('admin');
            }}
          />
        )}

        {activePage === 'consultation' && (
          <PrivateConsultationPage
            memberToken={memberToken}
            currentMember={currentMember}
            projects={projects}
            onOpenMemberAuth={() => navigateTo('member')}
            onOpenAdmin={() => navigateTo('admin')}
          />
        )}

        {activePage === 'dna' && (
          <CreativeDnaPage
            profiles={profiles}
            activeProfileId={activeDna.id}
            onSelectProfile={(id) => setActiveProfileId(id)}
            onSaveProfile={handleSaveProfile}
            onCreateProfile={handleCreateProfile}
            currentLead={currentLead}
            onSaveLead={handleSaveLead}
            onDeletePersonalData={handleDeletePersonalData}
          />
        )}

        {activePage === 'explore' && (
          <ExploreRefPage
            key={exploreSessionKey}
            activeProject={activeProject}
            activeDna={activeDna}
            savedReferences={references}
            initialQuery={exploreQuery}
            initialMode={exploreMode}
            initialImportUrl={exploreImportUrl}
            initialUrlAction={exploreUrlAction}
            onSaveReference={handleSaveReference}
            onAddRefToProject={(ref) => handleAddRefToProject(ref, activeProject.id)}
            onSaveTransformResults={({ steps, map, proposals }) => {
              handleUpdateProject({
                ...activeProject,
                transformationSteps: steps,
                transformationMap: map,
                bigIdeas: proposals,
                updatedAt: new Date().toISOString().slice(0, 10),
              });
            }}
            onLogSearch={handleLogSearch}
            onGoToStudio={() => navigateTo('studio')}
          />
        )}

        {activePage === 'collection' && (
          <MyCollectionPage
            references={references}
            projects={projects}
            onSaveReference={handleSaveReference}
            onDeleteReference={handleDeleteReference}
            onAddRefToProject={handleAddRefToProject}
            onCreateBigIdeaFromRef={(ref) => {
              if (ref.originalUrl) {
                setExploreImportUrl(ref.originalUrl);
                setExploreUrlAction('create-big-idea');
                setExploreQuery(ref.creativeNotes || ref.title);
              } else {
                setExploreImportUrl(undefined);
                setExploreUrlAction(undefined);
                setExploreQuery(`${ref.title}: ${ref.creativeNotes || ref.creativePotential}`);
                setExploreMode('AUTO CREATE');
              }
              setExploreSessionKey((k) => k + 1);
              navigateTo('explore');
            }}
          />
        )}

        {activePage === 'community' && (
          <CommunityPage
            posts={communityPosts}
            canPublishToCommunity={Boolean(
              currentMember?.communityConsent ?? currentLead?.communityConsent
            )}
            authorName={
              currentMember?.stageName ||
              currentMember?.fullName ||
              currentLead?.stageName ||
              currentLead?.fullName ||
              (CLOUD_SYNC_ENABLED ? currentUser?.displayName : null) ||
              'CreAkA Creator'
            }
            onPublishPost={handlePublishCommunityPost}
            onLikePost={handleLikeCommunityPost}
            onAddComment={handleAddCommunityComment}
          />
        )}

        {activePage === 'projects' && (
          <ProjectsPage
            projects={projects}
            selectedProjectId={activeProject.id}
            profiles={profiles}
            onSelectAndOpenStudio={(id) => {
              setSelectedProjectId(id);
              navigateTo('studio');
            }}
            onCreateProject={handleCreateProject}
            onDuplicateProject={handleDuplicateProject}
            onDeleteProject={handleDeleteProject}
          />
        )}

        {activePage === 'studio' && (
          <AiStudioWorkspace
            project={activeProject}
            dna={activeDna}
            references={references}
            initialAgentChat={studioAgentChat}
            onUpdateProject={handleUpdateProject}
            onLogAgentRun={handleLogAgentRun}
            onNavigateExplore={() => navigateTo('explore')}
          />
        )}

        {activePage === 'show-design' && (
          <ShowDesignBookPage
            project={activeProject}
            references={references}
            onGoToStudio={() => navigateTo('studio')}
          />
        )}

        {activePage === 'portfolio' && (
          <PortfolioPage
            profiles={profiles}
            projects={projects}
            onOpenProject={(id) => {
              setSelectedProjectId(id);
              navigateTo('studio');
            }}
          />
        )}

        {activePage === 'settings' && (
          <SettingsPage
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode((prev) => !prev)}
            cloudSyncEnabled={CLOUD_SYNC_ENABLED}
            userEmail={CLOUD_SYNC_ENABLED ? currentUser?.email || null : null}
            onSignIn={handleGoogleSignIn}
            onSignOut={handleGoogleSignOut}
            onOpenAdmin={() => navigateTo('admin')}
            isAdminAuthorized={isAdminAuthorized}
            onResetLocalData={handleResetLocalData}
            projects={projects}
            references={references}
            leads={leads}
            profiles={profiles}
            onImportReference={handleSaveReference}
            onImportProject={(brief, dnaId, status) =>
              handleCreateProject(brief, dnaId, status, 'Imported from Google Sheets', false)
            }
          />
        )}

        {activePage === 'admin' && (
          <AdminLeadIntelligencePage
            adminToken={adminToken}
            onAdminLoginSuccess={(token) => setAdminToken(token)}
            onAdminLogout={() => setAdminToken(null)}
            isDemoMode={isLocalOrDemoMode}
            leads={leads}
            profiles={profiles}
            projects={projects}
            references={references}
            agentRuns={agentRuns}
            searchLogs={searchLogs}
            onCreateProject={(brief, dnaId, status, notes) =>
              handleCreateProject(brief, dnaId, status || 'DRAFT', notes || '', false)
            }
            onUpdateProject={handleUpdateProject}
            onDeleteProject={handleDeleteProject}
            onSaveReference={handleSaveReference}
            onDeleteReference={handleDeleteReference}
            onAddLead={handleAddLead}
            onUpdateLead={handleUpdateLeadPatch}
            onDeleteLead={handleDeleteLead}
            onSyncServerMembers={handleMergeServerMembers}
          />
        )}
      </main>

      {/* EDITORIAL FOOTER */}
      <footer className="border-t border-[#101010] dark:border-neutral-800 bg-[#FFFFFF] dark:bg-[#101010] print:hidden">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-10 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1">
            <p className="font-display text-xl font-bold tracking-tight">
              CreAkA<span className="text-[#FF4026]">.</span>
            </p>
            <p className="font-mono text-xs text-[#808080]">
              FIND. THINK. TRANSFORM. CREATE. — ช่วยคิด ช่วยเริ่ม ช่วยเพิ่ม
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-xs font-mono text-[#808080]">
            <button type="button" onClick={() => navigateTo('dna')} className="hover:text-[#FF4026]">
              CREATIVE DNA
            </button>
            <button type="button" onClick={() => navigateTo('explore')} className="hover:text-[#FF4026]">
              EXPLORE REF
            </button>
            <button type="button" onClick={() => navigateTo('studio')} className="hover:text-[#FF4026]">
              7 AI AGENTS
            </button>
            <button type="button" onClick={() => navigateTo('show-design')} className="hover:text-[#FF4026]">
              CONCEPT BOOK
            </button>
            <button type="button" onClick={() => navigateTo('settings')} className="hover:text-[#FF4026]">
              SETTINGS &amp; PDPA
            </button>
          </div>
        </div>
      </footer>

      {/* COMPACT MOBILE BOTTOM NAVIGATION BAR */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#FFFFFF] dark:bg-[#101010] border-t border-[#101010] dark:border-neutral-800 grid grid-cols-5 text-[10px] font-mono print:hidden"
      >
        {[
          { id: 'home' as PageId, label: 'HOME' },
          { id: 'explore' as PageId, label: 'EXPLORE' },
          { id: 'studio' as PageId, label: 'STUDIO' },
          { id: 'projects' as PageId, label: 'PROJECTS' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => navigateTo(tab.id)}
            className={`py-2.5 flex flex-col items-center justify-center gap-0.5 ${
              activePage === tab.id
                ? 'text-[#FF4026] font-bold bg-[#F0F0F0] dark:bg-neutral-900'
                : 'text-[#808080]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{tab.label}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          className={`py-2.5 flex flex-col items-center justify-center gap-0.5 ${
            menuOpen ? 'text-[#FF4026] font-bold' : 'text-[#808080]'
          }`}
        >
          <Menu className="w-3.5 h-3.5" />
          <span>MENU</span>
        </button>
      </nav>
    </div>
  );
}
