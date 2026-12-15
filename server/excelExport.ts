import ExcelJS from 'exceljs';

export interface ExportPayload {
  scope:
    | 'all_leads'
    | 'selected_leads'
    | 'filtered_leads'
    | 'creative_dna'
    | 'project_data'
    | 'agent_usage'
    | 'full_database'
    | 'analytics_report';
  leads: Array<{
    User_ID: string;
    Registration_Date: string;
    Full_Name: string;
    Nickname: string;
    Stage_Name: string;
    Email: string;
    Phone: string;
    Age: number | string;
    Education: string;
    Occupation: string;
    Organization: string;
    User_Segment: string;
    Instagram: string;
    TikTok: string;
    Facebook: string;
    YouTube: string;
    Acquisition_Source: string;
    UTM_Source: string;
    UTM_Medium: string;
    UTM_Campaign: string;
    User_Needs: string;
    Lead_Status: string;
    Last_Active_Date: string;
    Admin_Notes: string;
  }>;
  creativeDna: Array<Record<string, unknown>>;
  projects: Array<Record<string, unknown>>;
  references: Array<Record<string, unknown>>;
  agentUsage: Array<Record<string, unknown>>;
  consents: Array<Record<string, unknown>>;
  socialSearchLogs: Array<Record<string, unknown>>;
  referenceAnalytics: Array<Record<string, unknown>>;
  creativeTrends: Array<Record<string, unknown>>;
}

// Prevent Excel formula injection (=, +, -, @, tab, CR)
function sanitizeCell(val: unknown): string | number | boolean {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number' || typeof val === 'boolean') return val;
  const str = String(val);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function styleWorksheet(
  ws: ExcelJS.Worksheet,
  columns: { header: string; key: string; width?: number; isText?: boolean }[],
  rows: Array<Record<string, unknown>>
) {
  ws.columns = columns.map((c) => ({
    header: c.header,
    key: c.key,
    width: c.width || Math.max(16, c.header.length + 6),
  }));

  // Freeze top header row and enable autoFilter
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  if (columns.length > 0) {
    ws.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: columns.length },
    };
  }

  const headerRow = ws.getRow(1);
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF101010' },
    };
    cell.font = {
      name: 'IBM Plex Sans Thai',
      size: 10,
      bold: true,
      color: { argb: 'FFFFFFFF' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
    cell.border = {
      bottom: { style: 'medium', color: { argb: 'FFFF4026' } },
    };
  });

  rows.forEach((rowObj, idx) => {
    const cleanRow: Record<string, unknown> = {};
    for (const col of columns) {
      const raw = rowObj[col.key];
      cleanRow[col.key] = col.isText ? String(sanitizeCell(raw)) : sanitizeCell(raw);
    }
    const added = ws.addRow(cleanRow);
    added.height = 21;
    const isAlt = idx % 2 === 1;
    added.eachCell((cell, colNumber) => {
      const colDef = columns[colNumber - 1];
      if (colDef?.isText) {
        cell.numFmt = '@';
      }
      if (isAlt) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF3F3F3' },
        };
      }
      cell.font = {
        name: 'IBM Plex Sans Thai',
        size: 10,
        color: { argb: 'FF101010' },
      };
      cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: false };
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FFDDDDDD' } },
      };
    });
  });
}

export async function generateCreakaWorkbook(payload: ExportPayload): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'CreAkA. Lead Intelligence';
  wb.created = new Date();

  // 01 — LEADS
  const wsLeads = wb.addWorksheet('LEADS');
  styleWorksheet(
    wsLeads,
    [
      { header: 'User_ID', key: 'User_ID', width: 24, isText: true },
      { header: 'Registration_Date', key: 'Registration_Date', width: 16 },
      { header: 'Full_Name', key: 'Full_Name', width: 24 },
      { header: 'Nickname', key: 'Nickname', width: 14 },
      { header: 'Stage_Name', key: 'Stage_Name', width: 18 },
      { header: 'Email', key: 'Email', width: 26 },
      { header: 'Phone', key: 'Phone', width: 16, isText: true },
      { header: 'Age', key: 'Age', width: 8 },
      { header: 'Education', key: 'Education', width: 20 },
      { header: 'Occupation', key: 'Occupation', width: 20 },
      { header: 'Organization', key: 'Organization', width: 22 },
      { header: 'User_Segment', key: 'User_Segment', width: 26 },
      { header: 'Instagram', key: 'Instagram', width: 18 },
      { header: 'TikTok', key: 'TikTok', width: 18 },
      { header: 'Facebook', key: 'Facebook', width: 18 },
      { header: 'YouTube', key: 'YouTube', width: 18 },
      { header: 'Acquisition_Source', key: 'Acquisition_Source', width: 20 },
      { header: 'UTM_Source', key: 'UTM_Source', width: 16 },
      { header: 'UTM_Medium', key: 'UTM_Medium', width: 16 },
      { header: 'UTM_Campaign', key: 'UTM_Campaign', width: 18 },
      { header: 'User_Needs', key: 'User_Needs', width: 30 },
      { header: 'Lead_Status', key: 'Lead_Status', width: 20 },
      { header: 'Last_Active_Date', key: 'Last_Active_Date', width: 16 },
      { header: 'Admin_Notes', key: 'Admin_Notes', width: 32 },
    ],
    payload.leads
  );

  // 02 — CREATIVE_DNA
  const wsDna = wb.addWorksheet('CREATIVE_DNA');
  styleWorksheet(
    wsDna,
    [
      { header: 'User_ID', key: 'User_ID', width: 24, isText: true },
      { header: 'Favorite_Music_Genre', key: 'Favorite_Music_Genre', width: 22 },
      { header: 'Favorite_Artist', key: 'Favorite_Artist', width: 22 },
      { header: 'Creative_Inspiration', key: 'Creative_Inspiration', width: 24 },
      { header: 'Hobby', key: 'Hobby', width: 18 },
      { header: 'Special_Skill', key: 'Special_Skill', width: 20 },
      { header: 'Personality_Keyword_01', key: 'Personality_Keyword_01', width: 18 },
      { header: 'Personality_Keyword_02', key: 'Personality_Keyword_02', width: 18 },
      { header: 'Personality_Keyword_03', key: 'Personality_Keyword_03', width: 18 },
      { header: 'Favorite_Color', key: 'Favorite_Color', width: 14 },
      { header: 'Fashion_Style', key: 'Fashion_Style', width: 18 },
      { header: 'Performance_Skill', key: 'Performance_Skill', width: 24 },
      { header: 'Creative_Skill', key: 'Creative_Skill', width: 24 },
      { header: 'Performance_Style', key: 'Performance_Style', width: 22 },
      { header: 'Previous_Experience', key: 'Previous_Experience', width: 26 },
      { header: 'Dream_Show', key: 'Dream_Show', width: 24 },
      { header: 'Portfolio_URL', key: 'Portfolio_URL', width: 28 },
      { header: 'AI_Creative_Identity (AI Suggested)', key: 'AI_Creative_Identity', width: 30 },
      { header: 'AI_Creative_Potential (AI Suggested)', key: 'AI_Creative_Potential', width: 30 },
      { header: 'Recommended_Show_Direction (AI Suggested)', key: 'Recommended_Show_Direction', width: 32 },
      { header: 'Profile_Completion', key: 'Profile_Completion', width: 16 },
      { header: 'Updated_Date', key: 'Updated_Date', width: 16 },
    ],
    payload.creativeDna
  );

  // 03 — PROJECTS
  const wsProjects = wb.addWorksheet('PROJECTS');
  styleWorksheet(
    wsProjects,
    [
      { header: 'Project_ID', key: 'Project_ID', width: 24, isText: true },
      { header: 'User_ID', key: 'User_ID', width: 24, isText: true },
      { header: 'Project_Name', key: 'Project_Name', width: 26 },
      { header: 'Project_Type', key: 'Project_Type', width: 20 },
      { header: 'Project_Objective', key: 'Project_Objective', width: 30 },
      { header: 'Target_Audience', key: 'Target_Audience', width: 22 },
      { header: 'Show_Duration', key: 'Show_Duration', width: 14 },
      { header: 'Estimated_Budget', key: 'Estimated_Budget', width: 18 },
      { header: 'Project_Status', key: 'Project_Status', width: 18 },
      { header: 'Reference_Count', key: 'Reference_Count', width: 14 },
      { header: 'Big_Idea_Count', key: 'Big_Idea_Count', width: 14 },
      { header: 'Approved_Big_Idea', key: 'Approved_Big_Idea', width: 26 },
      { header: 'Show_Design_Status', key: 'Show_Design_Status', width: 18 },
      { header: 'Production_Plan_Status', key: 'Production_Plan_Status', width: 20 },
      { header: 'Created_Date', key: 'Created_Date', width: 16 },
      { header: 'Updated_Date', key: 'Updated_Date', width: 16 },
      { header: 'Completed_Date', key: 'Completed_Date', width: 16 },
    ],
    payload.projects
  );

  // 04 — REFERENCES
  const wsRefs = wb.addWorksheet('REFERENCES');
  styleWorksheet(
    wsRefs,
    [
      { header: 'Reference_ID', key: 'Reference_ID', width: 24, isText: true },
      { header: 'User_ID', key: 'User_ID', width: 24, isText: true },
      { header: 'Project_ID', key: 'Project_ID', width: 24, isText: true },
      { header: 'Reference_Title', key: 'Reference_Title', width: 28 },
      { header: 'Reference_Category', key: 'Reference_Category', width: 18 },
      { header: 'Source_Platform', key: 'Source_Platform', width: 16 },
      { header: 'Original_URL', key: 'Original_URL', width: 36 },
      { header: 'Creative_Keywords', key: 'Creative_Keywords', width: 26 },
      { header: 'Creative_Notes', key: 'Creative_Notes', width: 28 },
      { header: 'Saved_Date', key: 'Saved_Date', width: 16 },
      { header: 'Analyzed_Status', key: 'Analyzed_Status', width: 18 },
      { header: 'Transformation_Status', key: 'Transformation_Status', width: 20 },
    ],
    payload.references
  );

  // 05 — AI_AGENT_USAGE
  const wsUsage = wb.addWorksheet('AI_AGENT_USAGE');
  styleWorksheet(
    wsUsage,
    [
      { header: 'Agent_Run_ID', key: 'Agent_Run_ID', width: 24, isText: true },
      { header: 'User_ID', key: 'User_ID', width: 24, isText: true },
      { header: 'Project_ID', key: 'Project_ID', width: 24, isText: true },
      { header: 'Agent_Name', key: 'Agent_Name', width: 20 },
      { header: 'Task_Type', key: 'Task_Type', width: 24 },
      { header: 'Execution_Date', key: 'Execution_Date', width: 16 },
      { header: 'Execution_Status', key: 'Execution_Status', width: 20 },
      { header: 'Execution_Duration', key: 'Execution_Duration', width: 18 },
      { header: 'Input_Tokens', key: 'Input_Tokens', width: 14 },
      { header: 'Output_Tokens', key: 'Output_Tokens', width: 14 },
      { header: 'Estimated_API_Cost', key: 'Estimated_API_Cost', width: 18 },
      { header: 'Human_Approval_Status', key: 'Human_Approval_Status', width: 20 },
      { header: 'User_Feedback', key: 'User_Feedback', width: 28 },
    ],
    payload.agentUsage
  );

  // 06 — CONSENT
  const wsConsent = wb.addWorksheet('CONSENT');
  styleWorksheet(
    wsConsent,
    [
      { header: 'Consent_Record_ID', key: 'Consent_Record_ID', width: 24, isText: true },
      { header: 'User_ID', key: 'User_ID', width: 24, isText: true },
      { header: 'Privacy_Notice_Version', key: 'Privacy_Notice_Version', width: 18 },
      { header: 'Privacy_Notice_Acknowledged', key: 'Privacy_Notice_Acknowledged', width: 22 },
      { header: 'AI_Analysis_Consent', key: 'AI_Analysis_Consent', width: 18 },
      { header: 'Marketing_Consent', key: 'Marketing_Consent', width: 18 },
      { header: 'Community_Publishing_Consent', key: 'Community_Publishing_Consent', width: 24 },
      { header: 'Consent_Date', key: 'Consent_Date', width: 16 },
      { header: 'Consent_Updated_Date', key: 'Consent_Updated_Date', width: 18 },
      { header: 'Consent_Withdrawal_Date', key: 'Consent_Withdrawal_Date', width: 20 },
      { header: 'Consent_Status', key: 'Consent_Status', width: 16 },
    ],
    payload.consents
  );

  // 07 — DASHBOARD (Formula-driven summary)
  const wsDash = wb.addWorksheet('DASHBOARD');
  wsDash.columns = [
    { header: 'Metric', key: 'metric', width: 38 },
    { header: 'Value', key: 'value', width: 20 },
    { header: 'Formula / Notes', key: 'notes', width: 42 },
  ];
  wsDash.views = [{ state: 'frozen', ySplit: 1 }];
  const dashHeader = wsDash.getRow(1);
  dashHeader.height = 28;
  dashHeader.eachCell((c) => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF101010' } };
    c.font = { name: 'IBM Plex Sans Thai', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    c.border = { bottom: { style: 'medium', color: { argb: 'FFFF4026' } } };
  });

  const maxLeadsRow = Math.max(2, payload.leads.length + 1);
  const maxDnaRow = Math.max(2, payload.creativeDna.length + 1);
  const maxProjRow = Math.max(2, payload.projects.length + 1);
  const maxRefRow = Math.max(2, payload.references.length + 1);
  const maxUsageRow = Math.max(2, payload.agentUsage.length + 1);
  const maxConsentRow = Math.max(2, payload.consents.length + 1);

  const kpiRows: Array<[string, { formula: string }, string]> = [
    ['Total Leads', { formula: `COUNTA(LEADS!A2:A${maxLeadsRow})` }, 'Computed from LEADS sheet'],
    ['New Leads', { formula: `COUNTIF(LEADS!V2:V${maxLeadsRow},"NEW LEAD")` }, 'Lead_Status == NEW LEAD'],
    ['Registered Users', { formula: `COUNTIF(LEADS!V2:V${maxLeadsRow},"REGISTERED")` }, 'Lead_Status == REGISTERED'],
    ['Active Users', { formula: `COUNTIF(LEADS!V2:V${maxLeadsRow},"ACTIVE USER")+COUNTIF(LEADS!V2:V${maxLeadsRow},"ENGAGED USER")` }, 'Active + Engaged users'],
    ['Completed Creative DNA Profiles', { formula: `COUNTIF(CREATIVE_DNA!U2:U${maxDnaRow},">=80")` }, 'Completion >= 80%'],
    ['Total Projects', { formula: `COUNTA(PROJECTS!A2:A${maxProjRow})` }, 'Computed from PROJECTS sheet'],
    ['Completed Projects', { formula: `COUNTIF(PROJECTS!I2:I${maxProjRow},"COMPLETED")+COUNTIF(PROJECTS!I2:I${maxProjRow},"APPROVED")` }, 'Approved or Completed'],
    ['Total Saved References', { formula: `COUNTA(REFERENCES!A2:A${maxRefRow})` }, 'Computed from REFERENCES sheet'],
    ['Total AI Agent Runs', { formula: `COUNTA(AI_AGENT_USAGE!A2:A${maxUsageRow})` }, 'Recorded backend agent runs'],
    ['Marketing Opt-in Users', { formula: `COUNTIF(CONSENT!F2:F${maxConsentRow},TRUE)` }, 'Explicit Marketing_Consent = TRUE'],
    ['Project Completion Rate', { formula: `IF(B7=0,0,B8/B7)` }, 'Completed Projects / Total Projects'],
  ];

  kpiRows.forEach(([metric, formulaVal, notes], idx) => {
    const row = wsDash.addRow({ metric, value: formulaVal, notes });
    row.height = 22;
    if (metric === 'Project Completion Rate') {
      row.getCell(2).numFmt = '0.0%';
    } else {
      row.getCell(2).numFmt = '#,##0';
    }
    if (idx % 2 === 1) {
      row.eachCell((c) => {
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F3F3' } };
      });
    }
  });

  // 08 — SOCIAL_SEARCH_LOG
  const wsSearch = wb.addWorksheet('SOCIAL_SEARCH_LOG');
  styleWorksheet(
    wsSearch,
    [
      { header: 'Search_ID', key: 'Search_ID', width: 22, isText: true },
      { header: 'User_ID', key: 'User_ID', width: 24, isText: true },
      { header: 'Project_ID', key: 'Project_ID', width: 24, isText: true },
      { header: 'Search_Query', key: 'Search_Query', width: 34 },
      { header: 'Search_Platform', key: 'Search_Platform', width: 20 },
      { header: 'Search_Date', key: 'Search_Date', width: 16 },
      { header: 'Result_Count', key: 'Result_Count', width: 14 },
      { header: 'Search_Status', key: 'Search_Status', width: 18 },
    ],
    payload.socialSearchLogs
  );

  // 09 — REFERENCE_ANALYTICS
  const wsRefAnalytics = wb.addWorksheet('REFERENCE_ANALYTICS');
  styleWorksheet(
    wsRefAnalytics,
    [
      { header: 'Reference_ID', key: 'Reference_ID', width: 24, isText: true },
      { header: 'Source_Platform', key: 'Source_Platform', width: 18 },
      { header: 'Reference_Category', key: 'Reference_Category', width: 20 },
      { header: 'Original_URL', key: 'Original_URL', width: 36 },
      { header: 'Match_Score', key: 'Match_Score', width: 14 },
      { header: 'Analysis_Status', key: 'Analysis_Status', width: 18 },
      { header: 'Selection_Status', key: 'Selection_Status', width: 18 },
      { header: 'Transformation_Status', key: 'Transformation_Status', width: 20 },
    ],
    payload.referenceAnalytics
  );

  // 10 — CREATIVE_TRENDS
  const wsTrends = wb.addWorksheet('CREATIVE_TRENDS');
  styleWorksheet(
    wsTrends,
    [
      { header: 'Search_Category', key: 'Search_Category', width: 22 },
      { header: 'Search_Frequency', key: 'Search_Frequency', width: 18 },
      { header: 'Popular_Reference_Category', key: 'Popular_Reference_Category', width: 24 },
      { header: 'Most_Used_Platform', key: 'Most_Used_Platform', width: 20 },
      { header: 'Popular_Show_Style', key: 'Popular_Show_Style', width: 26 },
      { header: 'Generated_Idea_Count', key: 'Generated_Idea_Count', width: 20 },
    ],
    payload.creativeTrends
  );

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
