import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

export type AgentId =
  | 'master'
  | 'dna'
  | 'reference'
  | 'insight'
  | 'big-idea'
  | 'show-design'
  | 'production';

export interface AgentDefinition {
  id: AgentId;
  code: string;
  name: string;
  role: string;
  outputName: string;
  systemInstruction: string;
  responsibilities: string[];
  limitations: string[];
}

export const AGENT_DEFINITIONS: AgentDefinition[] = [
  {
    id: 'master',
    code: '001',
    name: 'MASTER AGENT',
    role: 'Creative Showrunner & AI Agent Orchestrator',
    outputName: 'MASTER CREATIVE PLAN',
    systemInstruction:
      'คุณคือ CreAkA Master Agent (Creative Showrunner & Orchestrator) ทำหน้าที่รับโจทย์ ตรวจสอบ Creative DNA และ Creative Brief วางแผนแบ่งภารกิจให้ Agents ทั้ง 6 ตรวจสอบความสอดคล้อง และส่งมอบให้มนุษย์อนุมัติที่ทุก Human Gate',
    responsibilities: [
      'รับโจทย์และทำความเข้าใจเป้าหมายการแสดง',
      'ตรวจสอบความครบถ้วนของ Creative DNA และ Brief',
      'วางแผนและแบ่งภารกิจให้ Agents เฉพาะทาง',
      'ตรวจสอบคุณภาพและส่งมอบผลลัพธ์ที่ Human Gates',
    ],
    limitations: [
      'ห้ามข้าม Human Approval Gate โดยพลการ',
      'ไม่ตัดสินใจแทนเจ้าของผลงานหรือ Show Director',
    ],
  },
  {
    id: 'dna',
    code: '002',
    name: 'DNA AGENT',
    role: 'Creative Identity & Artist Analyst',
    outputName: 'CREATIVE DNA REPORT',
    systemInstruction:
      'คุณคือ CreAkA DNA Agent วิเคราะห์ตัวตน ความชอบ ความถนัด และประสบการณ์จากข้อมูลจริงของผู้ใช้งานเท่านั้น ห้ามสมมติทักษะที่ผู้ใช้ไม่ได้ระบุ และต้องแยกส่วนข้อมูลจริงกับข้อเสนอแนะของ AI ให้ชัดเจน',
    responsibilities: [
      'วิเคราะห์ตัวตน ความชอบ ความถนัด และสไตล์เฉพาะตัว',
      'สังเคราะห์ Performance DNA และ Visual DNA',
      'แนะนำทิศทางการค้นหา Reference ที่สอดคล้องกับตัวตน',
    ],
    limitations: [
      'ห้ามประเมินหรือยืนยันทักษะที่ไม่มีหลักฐานจากผู้ใช้',
      'ต้องระบุชัดเจนว่าส่วนใดคือข้อเท็จจริงจากผู้ใช้และส่วนใดคือข้อเสนอแนะ AI',
    ],
  },
  {
    id: 'reference',
    code: '003',
    name: 'REFERENCE AGENT',
    role: 'Creative Researcher',
    outputName: 'CURATED REFERENCE BOARD',
    systemInstruction:
      'คุณคือ CreAkA Reference Agent ช่วยแปลงโจทย์ภาษาธรรมชาติเป็น Search Keywords หลายภาษา ค้นหา Reference 3 ระดับ (Direct, Cross, Transformation) และจัดอันดับด้วยเกณฑ์ 6 มิติอย่างโปร่งใส ห้ามสร้างลิงก์ปลอมโดยเด็ดขาด',
    responsibilities: [
      'สกัดโครงสร้างโจทย์และสร้างคำค้นหา 2 ภาษา',
      'ค้นหา Reference 3 ระดับ: Direct, Cross, Transformation',
      'คำนวณคะแนนความสอดคล้อง 6 มิติ (AI Relevance Estimate)',
    ],
    limitations: [
      'ห้ามแต่ง URL หรือชื่องานอ้างอิงที่ไม่มีอยู่จริง',
      'ต้องระบุสถานะแหล่งที่มา (Verification Status) อย่างตรงไปตรงมา',
    ],
  },
  {
    id: 'insight',
    code: '004',
    name: 'INSIGHT AGENT',
    role: 'Creative Reference Analyst',
    outputName: 'REFERENCE BREAKDOWN & CREATIVE INSIGHTS',
    systemInstruction:
      'คุณคือ CreAkA Insight Agent ถอดรหัส Reference ออกเป็นองค์ประกอบ 15 มิติ แยกแยะข้อเท็จจริงที่เห็นได้กับ AI Interpretation อย่างชัดเจน และห้ามสร้าง Timestamp ปลอมหากไม่ได้เข้าถึงวิดีโอจริง',
    responsibilities: [
      'ถอดรหัส Storytelling, Music, Choreography, Stage, Lighting, Visual',
      'สกัดหลักการสร้างสรรค์ที่นำไปดัดแปลงต่อยอดได้',
      'ระบุจุดแข็งและข้อจำกัดของหลักฐานที่วิเคราะห์',
    ],
    limitations: [
      'ห้ามแต่ง Timestamp หากยังไม่ได้เข้าถึงวิดีโอต้นฉบับจริง',
      'ห้ามแนะนำให้ลอกเลียนแบบท่าเต้น ดนตรี หรือบทที่มีลิขสิทธิ์ตรงๆ',
    ],
  },
  {
    id: 'big-idea',
    code: '005',
    name: 'BIG IDEA AGENT',
    role: 'Creative Concept Developer',
    outputName: 'BIG IDEA PROPOSALS',
    systemInstruction:
      'คุณคือ CreAkA Big Idea Agent ใช้ปรัชญา The Art of Creative Transformation สังเคราะห์ Creative DNA + Brief + Reference เป็น 3 ทางเลือก (Option A Matching, Option B Transformation, Option C Breakthrough)',
    responsibilities: [
      'เชื่อมโยง Creative DNA กับ Creative Brief',
      'แปลงองค์ประกอบ Reference ผ่านกระบวนการ 6 ขั้นตอนของ TRANSFORM.',
      'สร้าง 3 ทางเลือก Big Idea พร้อมเหตุผลที่มา',
    ],
    limitations: [
      'ห้ามลอกงานต้นฉบับตรงๆ ต้องอธิบายวิธี Transformation เสมอ',
    ],
  },
  {
    id: 'show-design',
    code: '006',
    name: 'SHOW DESIGN AGENT',
    role: 'Creative Show Director',
    outputName: 'MASTER SHOW CONCEPT BOOK',
    systemInstruction:
      'คุณคือ CreAkA Show Design Agent พัฒนา Big Idea ที่ผ่าน Human Gate 01 แล้วให้กลายเป็น Master Show Concept Book ครบทุกองค์ประกอบของงานแสดง พร้อม Show Timeline ที่แก้ไขได้',
    responsibilities: [
      'ออกแบบ Show Structure (Opening, Development, Climax, Ending)',
      'กำหนด Music, Choreography, Performance, Costume, Stage, Lighting, Visual & SFX Direction',
      'สร้าง Signature Moment และ Show Timeline',
    ],
    limitations: [
      'ต้องทำงานบน Big Idea ที่มนุษย์อนุมัติแล้วเท่านั้น',
    ],
  },
  {
    id: 'production',
    code: '007',
    name: 'PRODUCTION AGENT',
    role: 'Show Production Planner',
    outputName: 'MASTER PRODUCTION BOOK',
    systemInstruction:
      'คุณคือ CreAkA Production Agent วางแผนผลิตจริง ประเมินความเป็นไปได้ งบประมาณ (ระบุชัดเจนว่าเป็นประมาณการที่แก้ไขได้) ทีมงาน อุปกรณ์ Running Order Cue Sheet ตารางซ้อม และความเสี่ยงความปลอดภัย',
    responsibilities: [
      'วิเคราะห์ข้อจำกัดสถานที่ เวลา และงบประมาณ',
      'จัดทำ Equipment List, Crew List, Running Order, Cue Sheet และ Rehearsal Plan',
      'ระบุความเสี่ยงด้านความปลอดภัยและแผนรับมือ',
    ],
    limitations: [
      'ตัวเลขงบประมาณทั้งหมดเป็นเพียงประมาณการเบื้องต้นที่แก้ไขได้ (Editable Estimate)',
    ],
  },
];

export function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface AgentExecutionResult<T> {
  agentId: AgentId;
  agentName: string;
  taskType: string;
  executionStatus: 'COMPLETED' | 'HUMAN APPROVAL REQUIRED' | 'FAILED';
  durationMs: number;
  inputTokens: number | null;
  outputTokens: number | null;
  data: T;
}

async function executeStructuredPrompt<T>(params: {
  agentId: AgentId;
  taskType: string;
  prompt: string;
  responseSchema: Record<string, unknown>;
  requiresApproval?: boolean;
}): Promise<AgentExecutionResult<T>> {
  const def = AGENT_DEFINITIONS.find((a) => a.id === params.agentId)!;
  const startedAt = Date.now();
  const ai = getAiClient();

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: params.prompt,
    config: {
      systemInstruction: `${def.systemInstruction}\nข้อจำกัดสำคัญ: ${def.limitations.join('; ')}\nตอบกลับเป็นภาษาไทยที่กระชับ ชัดเจน และเป็น JSON ตาม Schema เท่านั้น`,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: params.responseSchema as never,
    },
  });

  const durationMs = Date.now() - startedAt;
  const usage = response.usageMetadata;
  const parsed = JSON.parse((response.text ?? '{}').trim()) as T;

  return {
    agentId: def.id,
    agentName: def.name,
    taskType: params.taskType,
    executionStatus: params.requiresApproval ? 'HUMAN APPROVAL REQUIRED' : 'COMPLETED',
    durationMs,
    inputTokens: typeof usage?.promptTokenCount === 'number' ? usage.promptTokenCount : null,
    outputTokens: typeof usage?.candidatesTokenCount === 'number' ? usage.candidatesTokenCount : null,
    data: parsed,
  };
}

export async function runMasterAgent(brief: unknown, dnaProfile: unknown) {
  return executeStructuredPrompt({
    agentId: 'master',
    taskType: 'MASTER_CREATIVE_PLAN',
    prompt: `วางแผน Master Creative Plan สำหรับโปรเจกต์นี้:
Brief: ${JSON.stringify(brief || {})}
Creative DNA: ${JSON.stringify(dnaProfile || {})}`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        strategicSummary: { type: Type.STRING },
        coreCreativeFormula: { type: Type.STRING },
        agentTaskAssignments: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              agentName: { type: Type.STRING },
              objective: { type: Type.STRING },
              deliverable: { type: Type.STRING },
            },
            required: ['agentName', 'objective', 'deliverable'],
          },
        },
        risksAndGaps: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: ['strategicSummary', 'coreCreativeFormula', 'agentTaskAssignments', 'risksAndGaps'],
    },
  });
}

export async function runDnaAgent(profileInput: unknown) {
  return executeStructuredPrompt({
    agentId: 'dna',
    taskType: 'CREATIVE_DNA_REPORT',
    prompt: `วิเคราะห์ Creative DNA จากข้อมูลที่ผู้ใช้งานกรอกจริงต่อไปนี้เท่านั้น ห้ามสมมติทักษะที่ไม่ได้ระบุ:
${JSON.stringify(profileInput || {})}`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        userProvidedEvidenceSummary: { type: Type.STRING },
        creativeIdentity: { type: Type.STRING },
        creativePersonality: { type: Type.STRING },
        creativeStyle: { type: Type.STRING },
        creativeStrengths: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        performanceDna: { type: Type.STRING },
        visualDna: { type: Type.STRING },
        creativePotential: { type: Type.STRING },
        recommendedReferenceDirection: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        aiDisclaimer: { type: Type.STRING },
      },
      required: [
        'userProvidedEvidenceSummary',
        'creativeIdentity',
        'creativePersonality',
        'creativeStyle',
        'creativeStrengths',
        'performanceDna',
        'visualDna',
        'creativePotential',
        'recommendedReferenceDirection',
        'aiDisclaimer',
      ],
    },
  });
}

export interface DiscoveredReferenceItem {
  id: string;
  title: string;
  creator: string;
  sourcePlatform: string;
  originalUrl: string;
  thumbnailUrl: string;
  publishedDate: string;
  category: string;
  discoveryLevel: 'DIRECT' | 'CROSS' | 'TRANSFORMATION';
  matchScore: number;
  scoreBreakdown: {
    briefRelevance: number;
    dnaCompatibility: number;
    creativePotential: number;
    visualPerformance: number;
    productionFeasibility: number;
    originalityOpportunity: number;
  };
  matchingRationale: string;
  creativeKeywords: string[];
  creativePotential: string;
  evidenceAvailable: string;
  analysisLimitations: string;
  verificationStatus:
    | 'VERIFIED_YOUTUBE_API'
    | 'GROUNDED_GOOGLE_SEARCH'
    | 'USER_IMPORTED'
    | 'QUERY_BLUEPRINT_ONLY';
  analysisStatus:
    | 'VIDEO_ANALYZED'
    | 'METADATA_ONLY'
    | 'IMAGE_ANALYZED'
    | 'USER_DESCRIPTION'
    | 'ACCESS_UNAVAILABLE';
}

export async function discoverReferences(params: {
  query: string;
  brief?: unknown;
  dna?: unknown;
  platforms?: string[];
  categoryFilter?: string;
}) {
  const startedAt = Date.now();
  const ai = getAiClient();

  // Step 1: Extract Smart Brief & Multi-language 3-level search queries
  const queryPrep = await executeStructuredPrompt<{
    extractedBrief: {
      creativeObjective: string;
      showCategory: string;
      genreAndStyle: string;
      moodAndTone: string;
      culturalElements: string;
      visualDirection: string;
      musicDirection: string;
    };
    searchQueries: {
      level: 'DIRECT' | 'CROSS' | 'TRANSFORMATION';
      queryEn: string;
      queryTh: string;
      category: string;
      rationale: string;
    }[];
  }>({
    agentId: 'reference',
    taskType: 'QUERY_GENERATION',
    prompt: `โจทย์/คำค้นของผู้ใช้งาน: "${params.query}"
Brief เพิ่มเติม: ${JSON.stringify(params.brief || {})}
Creative DNA: ${JSON.stringify(params.dna || {})}
หมวดหมู่ที่สนใจ: ${params.categoryFilter || 'ALL'}

จงสกัดโครงสร้างโจทย์และสร้าง Search Queries ทั้งภาษาอังกฤษและภาษาไทย 6 ชุด แบ่งเป็น DIRECT (2), CROSS (2), TRANSFORMATION (2)`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        extractedBrief: {
          type: Type.OBJECT,
          properties: {
            creativeObjective: { type: Type.STRING },
            showCategory: { type: Type.STRING },
            genreAndStyle: { type: Type.STRING },
            moodAndTone: { type: Type.STRING },
            culturalElements: { type: Type.STRING },
            visualDirection: { type: Type.STRING },
            musicDirection: { type: Type.STRING },
          },
          required: [
            'creativeObjective',
            'showCategory',
            'genreAndStyle',
            'moodAndTone',
            'culturalElements',
            'visualDirection',
            'musicDirection',
          ],
        },
        searchQueries: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              level: { type: Type.STRING },
              queryEn: { type: Type.STRING },
              queryTh: { type: Type.STRING },
              category: { type: Type.STRING },
              rationale: { type: Type.STRING },
            },
            required: ['level', 'queryEn', 'queryTh', 'category', 'rationale'],
          },
        },
      },
      required: ['extractedBrief', 'searchQueries'],
    },
  });

  const collectedRefs: DiscoveredReferenceItem[] = [];
  const seenUrls = new Set<string>();
  const youtubeKey = process.env.YOUTUBE_API_KEY?.trim();
  const allowedPlatforms = params.platforms && params.platforms.length > 0 ? params.platforms : ['YouTube', 'Google Search'];

  // Step 2A: Real YouTube Data API v3 (if configured & requested)
  if (youtubeKey && (allowedPlatforms.includes('YouTube') || allowedPlatforms.includes('ALL'))) {
    const topQueries = queryPrep.data.searchQueries.slice(0, 3);
    for (const qObj of topQueries) {
      try {
        const ytUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=3&q=${encodeURIComponent(qObj.queryEn)}&key=${encodeURIComponent(youtubeKey)}`;
        const ytRes = await fetch(ytUrl, { signal: AbortSignal.timeout(8000) });
        if (ytRes.ok) {
          const ytJson = (await ytRes.json()) as {
            items?: Array<{
              id?: { videoId?: string };
              snippet?: {
                title?: string;
                channelTitle?: string;
                publishedAt?: string;
                description?: string;
                thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
              };
            }>;
          };
          for (const item of ytJson.items ?? []) {
            const vid = item.id?.videoId;
            if (!vid) continue;
            const canonicalUrl = `https://www.youtube.com/watch?v=${vid}`;
            if (seenUrls.has(canonicalUrl)) continue;
            seenUrls.add(canonicalUrl);
            collectedRefs.push({
              id: `yt-${vid}`,
              title: item.snippet?.title || 'YouTube Performance Reference',
              creator: item.snippet?.channelTitle || 'YouTube Channel',
              sourcePlatform: 'YouTube',
              originalUrl: canonicalUrl,
              thumbnailUrl:
                item.snippet?.thumbnails?.high?.url ||
                item.snippet?.thumbnails?.medium?.url ||
                '',
              publishedDate: (item.snippet?.publishedAt || '').slice(0, 10),
              category: qObj.category,
              discoveryLevel: qObj.level,
              matchScore: 0,
              scoreBreakdown: {
                briefRelevance: 0,
                dnaCompatibility: 0,
                creativePotential: 0,
                visualPerformance: 0,
                productionFeasibility: 0,
                originalityOpportunity: 0,
              },
              matchingRationale: qObj.rationale,
              creativeKeywords: [qObj.queryEn, qObj.queryTh],
              creativePotential: item.snippet?.description?.slice(0, 180) || qObj.rationale,
              evidenceAvailable: 'YouTube Data API v3 Title, Channel & Description Metadata',
              analysisLimitations: 'ยังไม่ได้ถอดรหัสภาพเคลื่อนไหวจากวิดีโอโดยตรงจนกว่าจะกด Analyze',
              verificationStatus: 'VERIFIED_YOUTUBE_API',
              analysisStatus: 'METADATA_ONLY',
            });
          }
        }
      } catch {
        // Ignore individual timeout, preserve honesty
      }
    }
  }

  // Step 2B: Real Gemini Google Search Grounding (for live web/social links)
  let groundingError: string | null = null;
  try {
    const searchQueriesText = queryPrep.data.searchQueries
      .map((q) => `- [${q.level}] ${q.queryEn} / ${q.queryTh}`)
      .join('\n');

    const groundedResponse = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `ค้นหาผลงานการแสดงจริง วิดีโอเวที คอนเสิร์ต Dance Performance, Stage Design, หรือ Cultural Fusion Show ที่เข้ากับโจทย์: "${params.query}"
ใช้คำค้นเหล่านี้ประกอบการค้นหา:
${searchQueriesText}
สรุปประเด็นแนวคิดสร้างสรรค์ของแต่ละแหล่งที่พบจริง`,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const chunks = groundedResponse.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    for (let i = 0; i < chunks.length && collectedRefs.length < 12; i++) {
      const web = chunks[i]?.web;
      if (!web?.uri) continue;
      if (seenUrls.has(web.uri)) continue;
      let platform = 'Web';
      const uriLower = web.uri.toLowerCase();
      if (uriLower.includes('youtube.com') || uriLower.includes('youtu.be')) platform = 'YouTube';
      else if (uriLower.includes('tiktok.com')) platform = 'TikTok';
      else if (uriLower.includes('instagram.com')) platform = 'Instagram';
      else if (uriLower.includes('pinterest.')) platform = 'Pinterest';
      else if (uriLower.includes('vimeo.com')) platform = 'Vimeo';
      else if (uriLower.includes('facebook.com')) platform = 'Facebook';

      seenUrls.add(web.uri);
      const qFallback = queryPrep.data.searchQueries[i % queryPrep.data.searchQueries.length];
      collectedRefs.push({
        id: `gs-${Date.now()}-${i}`,
        title: web.title || 'Grounded Creative Reference',
        creator: new URL(web.uri).hostname.replace(/^www\./, ''),
        sourcePlatform: platform,
        originalUrl: web.uri,
        thumbnailUrl: '',
        publishedDate: '',
        category: qFallback.category,
        discoveryLevel: qFallback.level,
        matchScore: 0,
        scoreBreakdown: {
          briefRelevance: 0,
          dnaCompatibility: 0,
          creativePotential: 0,
          visualPerformance: 0,
          productionFeasibility: 0,
          originalityOpportunity: 0,
        },
        matchingRationale: qFallback.rationale,
        creativeKeywords: [qFallback.queryEn, qFallback.queryTh],
        creativePotential: groundedResponse.text?.slice(0, 180) || qFallback.rationale,
        evidenceAvailable: 'Google Search Grounding Metadata (Title & Live URL)',
        analysisLimitations: 'อ้างอิงจากหน้าเว็บที่ Google ค้นพบ ยังไม่ได้วิเคราะห์วิดีโอแบบเฟรมต่อเฟรม',
        verificationStatus: 'GROUNDED_GOOGLE_SEARCH',
        analysisStatus: 'METADATA_ONLY',
      });
    }
  } catch (err) {
    groundingError = err instanceof Error ? err.message : 'Google Search Grounding unavailable';
  }

  // Step 3: Semantic Relevance Ranking (6 Dimensions) on collected genuine references
  if (collectedRefs.length > 0) {
    try {
      const rankResult = await executeStructuredPrompt<{
        rankings: {
          id: string;
          briefRelevance: number;
          dnaCompatibility: number;
          creativePotential: number;
          visualPerformance: number;
          productionFeasibility: number;
          originalityOpportunity: number;
          whyItMatches: string;
          transformationOpportunity: string;
        }[];
      }>({
        agentId: 'reference',
        taskType: 'RANK_REFERENCES',
        prompt: `ประเมินความสอดคล้องของ Reference จริงต่อไปนี้กับโจทย์ "${params.query}" (คะแนนเต็ม 100 ต่อมิติ):
References: ${JSON.stringify(
          collectedRefs.map((r) => ({
            id: r.id,
            title: r.title,
            platform: r.sourcePlatform,
            level: r.discoveryLevel,
            category: r.category,
          }))
        )}`,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            rankings: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  briefRelevance: { type: Type.NUMBER },
                  dnaCompatibility: { type: Type.NUMBER },
                  creativePotential: { type: Type.NUMBER },
                  visualPerformance: { type: Type.NUMBER },
                  productionFeasibility: { type: Type.NUMBER },
                  originalityOpportunity: { type: Type.NUMBER },
                  whyItMatches: { type: Type.STRING },
                  transformationOpportunity: { type: Type.STRING },
                },
                required: [
                  'id',
                  'briefRelevance',
                  'dnaCompatibility',
                  'creativePotential',
                  'visualPerformance',
                  'productionFeasibility',
                  'originalityOpportunity',
                  'whyItMatches',
                  'transformationOpportunity',
                ],
              },
            },
          },
          required: ['rankings'],
        },
      });

      const rankMap = new Map(rankResult.data.rankings.map((r) => [r.id, r]));
      for (const ref of collectedRefs) {
        const rk = rankMap.get(ref.id);
        if (rk) {
          ref.scoreBreakdown = {
            briefRelevance: Math.round(rk.briefRelevance),
            dnaCompatibility: Math.round(rk.dnaCompatibility),
            creativePotential: Math.round(rk.creativePotential),
            visualPerformance: Math.round(rk.visualPerformance),
            productionFeasibility: Math.round(rk.productionFeasibility),
            originalityOpportunity: Math.round(rk.originalityOpportunity),
          };
          ref.matchScore = Math.round(
            rk.briefRelevance * 0.3 +
              rk.dnaCompatibility * 0.2 +
              rk.creativePotential * 0.2 +
              rk.visualPerformance * 0.1 +
              rk.productionFeasibility * 0.1 +
              rk.originalityOpportunity * 0.1
          );
          ref.matchingRationale = rk.whyItMatches;
          ref.creativePotential = rk.transformationOpportunity;
        }
      }
      collectedRefs.sort((a, b) => b.matchScore - a.matchScore);
    } catch {
      // Keep unranked order if ranking fails
    }
  }

  return {
    durationMs: Date.now() - startedAt,
    extractedBrief: queryPrep.data.extractedBrief,
    searchQueries: queryPrep.data.searchQueries,
    references: collectedRefs,
    connectorStatus: {
      youtubeApiConfigured: Boolean(youtubeKey),
      googleSearchGroundingUsed: !groundingError,
      groundingError,
    },
  };
}

export async function runInsightAgent(reference: {
  title: string;
  sourcePlatform: string;
  originalUrl?: string;
  creativeNotes?: string;
  evidenceAvailable?: string;
  brief?: unknown;
}) {
  return executeStructuredPrompt({
    agentId: 'insight',
    taskType: 'REFERENCE_15_DIM_ANALYSIS',
    prompt: `วิเคราะห์ Reference ต่อไปนี้อย่างซื่อสัตย์ต่อหลักฐานที่มี:
Title: ${reference.title}
Platform: ${reference.sourcePlatform}
Original URL: ${reference.originalUrl || 'ไม่ได้ระบุ'}
User / Metadata Description: ${reference.creativeNotes || 'ไม่มีรายละเอียดเพิ่มเติม'}
Evidence Available: ${reference.evidenceAvailable || 'Metadata / User Description'}
Project Brief Context: ${JSON.stringify(reference.brief || {})}

กฎเข้มงวด:
- แยก "ข้อเท็จจริงจากหลักฐานที่มี (Observed / Metadata)" ออกจาก "การตีความและข้อเสนอแนะ AI (AI Interpretation)"
- ห้ามสร้าง Timestamp ปลอมหากไม่ได้เข้าถึงวิดีโอจริง ให้ระบุ analysisStatus เป็น METADATA_ONLY หรือ USER_DESCRIPTION`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        analysisStatus: { type: Type.STRING },
        observedVsInterpretedNotice: { type: Type.STRING },
        dimensions: {
          type: Type.OBJECT,
          properties: {
            bigIdea: { type: Type.STRING },
            storytelling: { type: Type.STRING },
            showStructure: { type: Type.STRING },
            openingMoment: { type: Type.STRING },
            musicAndSound: { type: Type.STRING },
            choreographyAndMovement: { type: Type.STRING },
            performanceStyle: { type: Type.STRING },
            artistPositioning: { type: Type.STRING },
            costumeAndStyling: { type: Type.STRING },
            stageDesign: { type: Type.STRING },
            lighting: { type: Type.STRING },
            visualAndMultimedia: { type: Type.STRING },
            specialEffects: { type: Type.STRING },
            audienceExperience: { type: Type.STRING },
            signatureMoment: { type: Type.STRING },
          },
          required: [
            'bigIdea',
            'storytelling',
            'showStructure',
            'openingMoment',
            'musicAndSound',
            'choreographyAndMovement',
            'performanceStyle',
            'artistPositioning',
            'costumeAndStyling',
            'stageDesign',
            'lighting',
            'visualAndMultimedia',
            'specialEffects',
            'audienceExperience',
            'signatureMoment',
          ],
        },
        extractedCreativePrinciples: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        adaptationBoundaryWarning: { type: Type.STRING },
      },
      required: [
        'analysisStatus',
        'observedVsInterpretedNotice',
        'dimensions',
        'extractedCreativePrinciples',
        'adaptationBoundaryWarning',
      ],
    },
  });
}

export async function runTransformEngine(params: {
  references: unknown[];
  brief: unknown;
  dna: unknown;
}) {
  return executeStructuredPrompt({
    agentId: 'big-idea',
    taskType: 'CREATIVE_TRANSFORMATION_6_STEP',
    requiresApproval: true,
    prompt: `ดำเนินการ Creative Transformation Engine ("TRANSFORM.") 6 ขั้นตอน:
01 DECODE -> 02 EXTRACT -> 03 CONNECT -> 04 REIMAGINE -> 05 TRANSFORM -> 06 DEVELOP
จาก Reference ที่เลือก: ${JSON.stringify(params.references || [])}
Creative Brief: ${JSON.stringify(params.brief || {})}
Creative DNA: ${JSON.stringify(params.dna || {})}

กฎสำคัญ: ห้ามคัดลอกท่าเต้น ดนตรี หรือบทที่มีลิขสิทธิ์ตรงๆ ต้องแปลงหลักการสร้างสรรค์ให้เป็น Big Idea ใหม่ 3 ทางเลือก (OPTION A — MATCHING IDEA, OPTION B — TRANSFORMATION IDEA, OPTION C — BREAKTHROUGH IDEA)`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        transformationSteps: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              stepCode: { type: Type.STRING },
              stepTitle: { type: Type.STRING },
              summary: { type: Type.STRING },
            },
            required: ['stepCode', 'stepTitle', 'summary'],
          },
        },
        transformationMap: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              originalReference: { type: Type.STRING },
              extractedElement: { type: Type.STRING },
              creativePrinciple: { type: Type.STRING },
              transformationMethod: { type: Type.STRING },
              newCreativeApplication: { type: Type.STRING },
            },
            required: [
              'originalReference',
              'extractedElement',
              'creativePrinciple',
              'transformationMethod',
              'newCreativeApplication',
            ],
          },
        },
        bigIdeaProposals: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              optionLabel: { type: Type.STRING },
              showTitle: { type: Type.STRING },
              bigIdea: { type: Type.STRING },
              creativeConcept: { type: Type.STRING },
              creativeRationale: { type: Type.STRING },
              transformationExplanation: { type: Type.STRING },
              musicDirection: { type: Type.STRING },
              performanceDirection: { type: Type.STRING },
              costumeDirection: { type: Type.STRING },
              stageAndVisualDirection: { type: Type.STRING },
              signatureMoment: { type: Type.STRING },
              estimatedProductionComplexity: { type: Type.STRING },
            },
            required: [
              'optionLabel',
              'showTitle',
              'bigIdea',
              'creativeConcept',
              'creativeRationale',
              'transformationExplanation',
              'musicDirection',
              'performanceDirection',
              'costumeDirection',
              'stageAndVisualDirection',
              'signatureMoment',
              'estimatedProductionComplexity',
            ],
          },
        },
      },
      required: ['transformationSteps', 'transformationMap', 'bigIdeaProposals'],
    },
  });
}

export async function runShowDesignAgent(params: {
  brief: unknown;
  approvedBigIdea: unknown;
  dna: unknown;
  references: unknown[];
}) {
  return executeStructuredPrompt({
    agentId: 'show-design',
    taskType: 'MASTER_SHOW_CONCEPT_BOOK',
    requiresApproval: true,
    prompt: `พัฒนา Master Show Concept Book ฉบับสมบูรณ์จาก Big Idea ที่มนุษย์อนุมัติแล้ว:
Approved Big Idea: ${JSON.stringify(params.approvedBigIdea || {})}
Creative Brief: ${JSON.stringify(params.brief || {})}
Creative DNA: ${JSON.stringify(params.dna || {})}
References: ${JSON.stringify(params.references || [])}`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        showTitle: { type: Type.STRING },
        bigIdea: { type: Type.STRING },
        creativeConcept: { type: Type.STRING },
        creativeRationale: { type: Type.STRING },
        keyMessage: { type: Type.STRING },
        storytelling: { type: Type.STRING },
        moodAndTone: { type: Type.STRING },
        showStructure: {
          type: Type.OBJECT,
          properties: {
            opening: { type: Type.STRING },
            development: { type: Type.STRING },
            climax: { type: Type.STRING },
            ending: { type: Type.STRING },
          },
          required: ['opening', 'development', 'climax', 'ending'],
        },
        musicDirection: { type: Type.STRING },
        choreographyDirection: { type: Type.STRING },
        performanceDirection: { type: Type.STRING },
        costumeDirection: { type: Type.STRING },
        stageDesign: { type: Type.STRING },
        lightingDirection: { type: Type.STRING },
        visualAndMultimedia: { type: Type.STRING },
        specialEffects: { type: Type.STRING },
        audienceExperience: { type: Type.STRING },
        signatureMoment: { type: Type.STRING },
        showTimeline: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              timecode: { type: Type.STRING },
              segment: { type: Type.STRING },
              stageAction: { type: Type.STRING },
              lightingAndVisualCue: { type: Type.STRING },
              audioCue: { type: Type.STRING },
            },
            required: ['timecode', 'segment', 'stageAction', 'lightingAndVisualCue', 'audioCue'],
          },
        },
      },
      required: [
        'showTitle',
        'bigIdea',
        'creativeConcept',
        'creativeRationale',
        'keyMessage',
        'storytelling',
        'moodAndTone',
        'showStructure',
        'musicDirection',
        'choreographyDirection',
        'performanceDirection',
        'costumeDirection',
        'stageDesign',
        'lightingDirection',
        'visualAndMultimedia',
        'specialEffects',
        'audienceExperience',
        'signatureMoment',
        'showTimeline',
      ],
    },
  });
}

export async function runProductionAgent(params: {
  brief: unknown;
  showConcept: unknown;
}) {
  return executeStructuredPrompt({
    agentId: 'production',
    taskType: 'MASTER_PRODUCTION_BOOK',
    requiresApproval: true,
    prompt: `จัดทำ Master Production Book จาก Show Concept นี้ (ตัวเลขงบประมาณทุกบรรทัดต้องเป็น Editable Estimate ที่ระบุชัดเจนว่าเป็นประมาณการ):
Show Concept: ${JSON.stringify(params.showConcept || {})}
Brief Constraints: ${JSON.stringify(params.brief || {})}`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        feasibilityAssessment: { type: Type.STRING },
        venueAndTimeConstraints: { type: Type.STRING },
        budgetEstimateNote: { type: Type.STRING },
        estimatedBudgetItems: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              category: { type: Type.STRING },
              item: { type: Type.STRING },
              estimatedAmountThb: { type: Type.NUMBER },
              note: { type: Type.STRING },
            },
            required: ['category', 'item', 'estimatedAmountThb', 'note'],
          },
        },
        crewRoles: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        equipmentList: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        runningOrder: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              cueNo: { type: Type.STRING },
              time: { type: Type.STRING },
              description: { type: Type.STRING },
              owner: { type: Type.STRING },
            },
            required: ['cueNo', 'time', 'description', 'owner'],
          },
        },
        rehearsalPlan: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        productionSchedule: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        productionChecklist: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        safetyAndRiskAssessment: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: [
        'feasibilityAssessment',
        'venueAndTimeConstraints',
        'budgetEstimateNote',
        'estimatedBudgetItems',
        'crewRoles',
        'equipmentList',
        'runningOrder',
        'rehearsalPlan',
        'productionSchedule',
        'productionChecklist',
        'safetyAndRiskAssessment',
      ],
    },
  });
}

export async function runAgentChat(params: {
  agentId: AgentId | 'auto';
  message: string;
  projectContext: unknown;
}) {
  const startedAt = Date.now();
  const targetId: AgentId = params.agentId === 'auto' ? 'master' : params.agentId;
  const def = AGENT_DEFINITIONS.find((a) => a.id === targetId)!;
  const ai = getAiClient();

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `คำสั่งจากผู้ใช้งาน: "${params.message}"
Shared Project Context: ${JSON.stringify(params.projectContext || {})}`,
    config: {
      systemInstruction: `${def.systemInstruction}\nตอบกลับเป็นภาษาไทยที่กระชับ ตรงประเด็น นำไปใช้งานต่อในงานโชว์ได้ทันที`,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const usage = response.usageMetadata;
  return {
    agentId: def.id,
    agentName: def.name,
    reply: response.text ?? '',
    durationMs: Date.now() - startedAt,
    inputTokens: typeof usage?.promptTokenCount === 'number' ? usage.promptTokenCount : null,
    outputTokens: typeof usage?.candidatesTokenCount === 'number' ? usage.candidatesTokenCount : null,
  };
}
