export type PageId =
  | 'home'
  | 'member'
  | 'consultation'
  | 'dna'
  | 'explore'
  | 'collection'
  | 'community'
  | 'projects'
  | 'studio'
  | 'show-design'
  | 'portfolio'
  | 'settings'
  | 'admin';

export interface ConsultationPackage {
  id: string;
  title: string;
  subtitle: string;
  durationMinutes: number;
  priceThb: number;
  deliverables: string[];
}

export interface ConsultationMessage {
  id: string;
  senderRole: 'member' | 'consultant';
  senderName: string;
  text: string;
  createdAt: string;
}

export type ConsultationStatus =
  | 'PENDING_PAYMENT'
  | 'AWAITING_VERIFICATION'
  | 'CONFIRMED'
  | 'IN_SESSION'
  | 'COMPLETED'
  | 'CANCELLED';

export type ConsultationPaymentStatus =
  | 'UNPAID'
  | 'SLIP_SUBMITTED'
  | 'PAID'
  | 'REFUNDED';

export interface PrivateConsultation {
  id: string;
  bookingCode: string;
  ownerUid: string;
  memberName: string;
  memberEmail: string;
  memberPhone: string;
  packageId: string;
  packageTitle: string;
  durationMinutes: number;
  amountThb: number;
  projectId: string;
  projectTitle: string;
  topic: string;
  confidentialBrief: string;
  preferredDate: string;
  preferredTimeSlot: string;
  channel: 'Video Call (Private Room)' | 'On-site Studio' | 'Private Text Advisory';
  ndaAccepted: boolean;
  paymentMethod: 'PROMPTPAY_SLIP' | 'STRIPE_CARD';
  paymentStatus: ConsultationPaymentStatus;
  paymentSlipRef: string;
  paymentSubmittedAt: string;
  paymentVerifiedAt: string;
  status: ConsultationStatus;
  consultantName: string;
  meetingUrl: string;
  consultantNotes: string;
  messages: ConsultationMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface MemberAccount {
  uid: string;
  fullName: string;
  nickname: string;
  stageName: string;
  email: string;
  phone: string;
  organization: string;
  creativeRole: string;
  userSegments: string[];
  favoriteMusicGenres: string;
  acquisitionSource: string;
  privacyAcknowledged: boolean;
  aiAnalysisConsent: boolean;
  marketingConsent: boolean;
  communityConsent: boolean;
  registrationDate: string;
  lastActiveDate: string;
}

export type AgentId =
  | 'master'
  | 'dna'
  | 'reference'
  | 'insight'
  | 'big-idea'
  | 'show-design'
  | 'production';

export type AgentStatus =
  | 'WAITING'
  | 'WORKING'
  | 'COMPLETED'
  | 'HUMAN APPROVAL REQUIRED'
  | 'FAILED';

export type LeadStatus =
  | 'NEW LEAD'
  | 'REGISTERED'
  | 'PROFILE COMPLETED'
  | 'ACTIVE USER'
  | 'ENGAGED USER'
  | 'POTENTIAL CLIENT'
  | 'CUSTOMER'
  | 'PARTNER'
  | 'INACTIVE';

export interface LeadRecord {
  uid: string;
  registrationDate: string;
  fullName: string;
  nickname: string;
  stageName: string;
  dateOfBirth: string;
  age: number | '';
  email: string;
  phone: string;
  instagram: string;
  tiktok: string;
  facebook: string;
  youtube: string;
  education: string;
  occupation: string;
  organization: string;
  agencyOrTeam: string;
  userSegments: string[];
  creativeInterests: string[];
  userNeeds: string[];
  acquisitionSource: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent: string;
  utmTerm: string;
  leadStatus: LeadStatus;
  lastActiveDate: string;
  adminNotes: string;
  privacyAcknowledged: boolean;
  aiAnalysisConsent: boolean;
  marketingConsent: boolean;
  communityConsent: boolean;
  consentVersion: string;
  consentDate: string;
  consentUpdatedDate: string;
  consentWithdrawalDate: string;
}

export interface CreativeDnaProfile {
  id: string;
  ownerId: string;
  profileType: 'creator' | 'artist';
  title: string;
  whoYouAre: {
    fullName: string;
    nickname: string;
    stageName: string;
    dateOfBirth: string;
    age: number | '';
    heightCm: string;
    weightKg: string;
    phone: string;
    socialMedia: string;
    educationOrOccupation: string;
    organizationOrTeam: string;
    photoDataUrl: string;
    creativeRole: string;
  };
  whatYouLove: {
    favoriteMusicGenres: string;
    favoriteArtists: string;
    creativeInspiration: string;
    hobbies: string;
    specialSkills: string;
    threeWords: [string, string, string];
    favoriteColor: string;
    fashionStyle: string;
    favoriteShowFormats: string;
  };
  whatYouCanDo: {
    skills: string[];
    uniquePerformanceStyle: string;
    experienceAndWorks: string;
    dreamShow: string;
    portfolioLinks: string;
  };
  consent: {
    privacyAcknowledged: boolean;
    aiAnalysisConsent: boolean;
    communityPublishConsent: boolean;
    updatedAt: string;
  };
  dnaReport: {
    userProvidedEvidenceSummary: string;
    creativeIdentity: string;
    creativePersonality: string;
    creativeStyle: string;
    creativeStrengths: string[];
    performanceDna: string;
    visualDna: string;
    creativePotential: string;
    recommendedReferenceDirection: string[];
    aiDisclaimer: string;
  } | null;
  completionPercent: number;
  updatedAt: string;
}

export interface ReferenceItem {
  id: string;
  ownerId: string;
  projectId: string;
  title: string;
  creator: string;
  sourcePlatform: string;
  originalUrl: string;
  thumbnailUrl: string;
  publishedDate: string;
  category: string;
  discoveryLevel: 'DIRECT' | 'CROSS' | 'TRANSFORMATION';
  matchScore: number;
  matchingRationale: string;
  creativeKeywords: string[];
  creativePotential: string;
  creativeNotes: string;
  collectionName: string;
  tags: string[];
  evidenceAvailable: string;
  analysisLimitations: string;
  verificationStatus:
    | 'VERIFIED_YOUTUBE_API'
    | 'GROUNDED_GOOGLE_SEARCH'
    | 'USER_IMPORTED'
    | 'QUERY_BLUEPRINT_ONLY'
    | 'DEMO_SAMPLE';
  analysisStatus:
    | 'VIDEO_ANALYZED'
    | 'METADATA_ONLY'
    | 'IMAGE_ANALYZED'
    | 'USER_DESCRIPTION'
    | 'ACCESS_UNAVAILABLE';
  insightReport?: {
    analysisStatus: string;
    observedVsInterpretedNotice: string;
    dimensions: Record<string, string>;
    extractedCreativePrinciples: string[];
    adaptationBoundaryWarning: string;
  };
  transformed?: boolean;
  savedDate: string;
}

export interface BigIdeaProposal {
  optionLabel: string;
  showTitle: string;
  bigIdea: string;
  creativeConcept: string;
  creativeRationale: string;
  transformationExplanation: string;
  musicDirection: string;
  performanceDirection: string;
  costumeDirection: string;
  stageAndVisualDirection: string;
  signatureMoment: string;
  estimatedProductionComplexity: string;
}

export interface TransformationMapRow {
  originalReference: string;
  extractedElement: string;
  creativePrinciple: string;
  transformationMethod: string;
  newCreativeApplication: string;
}

export interface ShowTimelineItem {
  timecode: string;
  segment: string;
  stageAction: string;
  lightingAndVisualCue: string;
  audioCue: string;
}

export interface ShowConceptBook {
  showTitle: string;
  bigIdea: string;
  creativeConcept: string;
  creativeRationale: string;
  keyMessage: string;
  storytelling: string;
  moodAndTone: string;
  showStructure: {
    opening: string;
    development: string;
    climax: string;
    ending: string;
  };
  musicDirection: string;
  choreographyDirection: string;
  performanceDirection: string;
  costumeDirection: string;
  stageDesign: string;
  lightingDirection: string;
  visualAndMultimedia: string;
  specialEffects: string;
  audienceExperience: string;
  signatureMoment: string;
  showTimeline: ShowTimelineItem[];
}

export interface ProductionBook {
  feasibilityAssessment: string;
  venueAndTimeConstraints: string;
  budgetEstimateNote: string;
  estimatedBudgetItems: Array<{
    category: string;
    item: string;
    estimatedAmountThb: number;
    note: string;
  }>;
  crewRoles: string[];
  equipmentList: string[];
  runningOrder: Array<{
    cueNo: string;
    time: string;
    description: string;
    owner: string;
  }>;
  rehearsalPlan: string[];
  productionSchedule: string[];
  productionChecklist: string[];
  safetyAndRiskAssessment: string[];
}

export type StudioStepKey =
  | 'brief'
  | 'dna'
  | 'references'
  | 'analysis'
  | 'big-idea'
  | 'show-design'
  | 'production'
  | 'final-output';

export interface ProjectBrief {
  projectName: string;
  projectType: string;
  clientOrBrand: string;
  artistOrPerformer: string;
  creativeObjective: string;
  targetAudience: string;
  showDuration: string;
  venue: string;
  stageSize: string;
  numberOfPerformers: string;
  budget: string;
  theme: string;
  keyMessage: string;
  mandatoryElements: string;
  productionLimitations: string;
  additionalRequirements: string;
}

export interface ShowProject {
  id: string;
  ownerId: string;
  isDemo?: boolean;
  visibility: 'private' | 'team' | 'public';
  status: 'DRAFT' | 'IN DEVELOPMENT' | 'REVIEWING' | 'APPROVED' | 'COMPLETED';
  activeStep: StudioStepKey;
  dnaProfileId: string;
  brief: ProjectBrief;
  referenceIds: string[];
  masterPlan: {
    strategicSummary: string;
    coreCreativeFormula: string;
    agentTaskAssignments: Array<{ agentName: string; objective: string; deliverable: string }>;
    risksAndGaps: string[];
  } | null;
  transformationSteps: Array<{ stepCode: string; stepTitle: string; summary: string }>;
  transformationMap: TransformationMapRow[];
  bigIdeas: BigIdeaProposal[];
  selectedBigIdeaIndex: number | null;
  gate01Approved: boolean;
  showConcept: ShowConceptBook | null;
  productionBook: ProductionBook | null;
  gate02Approved: boolean;
  gate03Approved: boolean;
  reviewerNotes: string;
  versionHistory: Array<{ version: string; timestamp: string; summary: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface AgentRunLog {
  id: string;
  ownerId: string;
  projectId: string;
  agentId: AgentId;
  agentName: string;
  taskType: string;
  executionStatus: AgentStatus;
  durationMs: number;
  inputTokens: number | null;
  outputTokens: number | null;
  humanApprovalStatus: string;
  userFeedback: string;
  createdAt: string;
}

export interface SearchLogRecord {
  id: string;
  ownerId: string;
  projectId: string;
  query: string;
  platforms: string[];
  resultCount: number;
  status: string;
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  title: string;
  category: string;
  summary: string;
  originalUrl: string;
  platform: string;
  tags: string[];
  likesCount: number;
  comments: Array<{ author: string; text: string; createdAt: string }>;
  createdAt: string;
}
