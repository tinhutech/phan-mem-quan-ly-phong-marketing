import { all, projectBudget } from "./db";
import { catalogLabel } from "./db";
import { BUDGET_LABELS, campaignMetrics, type CampaignTotals } from "./domain";

export interface ReportRow extends CampaignTotals {
  key: string;
  label: string;
}

function sumRows(rows: ReportRow[]): CampaignTotals {
  return rows.reduce(
    (a, r) => ({
      spend: a.spend + r.spend,
      impressions: a.impressions + r.impressions,
      clicks: a.clicks + r.clicks,
      leads: a.leads + r.leads,
      visits: a.visits + r.visits,
      deals: a.deals + r.deals,
    }),
    { spend: 0, impressions: 0, clicks: 0, leads: 0, visits: 0, deals: 0 },
  );
}

export function reportByProject(from: string, to: string, projectId: string): ReportRow[] {
  const rows = all<{
    project_id: string; project_name: string; spend: number; impressions: number;
    clicks: number; leads: number; visits: number; deals: number;
  }>(
    `SELECT p.id AS project_id, p.name AS project_name,
       COALESCE(SUM(cd.spend),0) spend, COALESCE(SUM(cd.impressions),0) impressions,
       COALESCE(SUM(cd.clicks),0) clicks, COALESCE(SUM(cd.leads),0) leads,
       COALESCE(SUM(cd.visits),0) visits, COALESCE(SUM(cd.deals),0) deals
     FROM projects p
     LEFT JOIN campaigns c ON c.project_id = p.id
     LEFT JOIN campaign_daily cd ON cd.campaign_id = c.id AND cd.day BETWEEN ? AND ?
     WHERE (? = '' OR p.id = ?)
     GROUP BY p.id, p.name ORDER BY p.name`,
    from, to, projectId, projectId,
  );
  return rows.map((r) => ({ key: r.project_id, label: r.project_name, ...r }));
}

export function reportByChannel(from: string, to: string, projectId: string): ReportRow[] {
  const rows = all<{
    channel_code: string; spend: number; impressions: number; clicks: number;
    leads: number; visits: number; deals: number;
  }>(
    `SELECT c.channel_code,
       COALESCE(SUM(cd.spend),0) spend, COALESCE(SUM(cd.impressions),0) impressions,
       COALESCE(SUM(cd.clicks),0) clicks, COALESCE(SUM(cd.leads),0) leads,
       COALESCE(SUM(cd.visits),0) visits, COALESCE(SUM(cd.deals),0) deals
     FROM campaigns c
     JOIN campaign_daily cd ON cd.campaign_id = c.id AND cd.day BETWEEN ? AND ?
     WHERE (? = '' OR c.project_id = ?)
     GROUP BY c.channel_code ORDER BY spend DESC`,
    from, to, projectId, projectId,
  );
  return rows.map((r) => ({
    key: r.channel_code,
    label: catalogLabel("channel", r.channel_code),
    ...r,
  }));
}

export function reportByDay(from: string, to: string, projectId: string): ReportRow[] {
  const rows = all<{
    day: string; spend: number; impressions: number; clicks: number;
    leads: number; visits: number; deals: number;
  }>(
    `SELECT cd.day,
       COALESCE(SUM(cd.spend),0) spend, COALESCE(SUM(cd.impressions),0) impressions,
       COALESCE(SUM(cd.clicks),0) clicks, COALESCE(SUM(cd.leads),0) leads,
       COALESCE(SUM(cd.visits),0) visits, COALESCE(SUM(cd.deals),0) deals
     FROM campaign_daily cd
     JOIN campaigns c ON c.id = cd.campaign_id
     WHERE cd.day BETWEEN ? AND ? AND (? = '' OR c.project_id = ?)
     GROUP BY cd.day ORDER BY cd.day`,
    from, to, projectId, projectId,
  );
  return rows.map((r) => ({ key: r.day, label: r.day, ...r }));
}

export function reportTotals(rows: ReportRow[]): CampaignTotals {
  return sumRows(rows);
}

export function reportBudget(projectId: string) {
  if (projectId) {
    return projectBudget(projectId).map((b) => ({
      label: BUDGET_LABELS[b.grp] ?? b.grp,
      planned: b.planned,
      spent: b.spent,
      remaining: b.planned - b.spent,
    }));
  }
  const projects = all<{ id: string }>("SELECT id FROM projects WHERE archived = 0");
  const merged = new Map<string, { planned: number; spent: number }>();
  for (const p of projects) {
    for (const b of projectBudget(p.id)) {
      const cur = merged.get(b.grp) ?? { planned: 0, spent: 0 };
      cur.planned += b.planned;
      cur.spent += b.spent;
      merged.set(b.grp, cur);
    }
  }
  return ["qc", "th", "sx", "sk", "bc"].map((grp) => {
    const v = merged.get(grp) ?? { planned: 0, spent: 0 };
    return {
      label: BUDGET_LABELS[grp] ?? grp,
      planned: v.planned,
      spent: v.spent,
      remaining: v.planned - v.spent,
    };
  });
}

export function reportExpenses(from: string, to: string, projectId: string) {
  return all<{
    spent_on: string; project_name: string; grp: string;
    description: string; amount: number;
  }>(
    `SELECT e.spent_on, p.name AS project_name, e.grp, e.description, e.amount
     FROM expenses e JOIN projects p ON p.id = e.project_id
     WHERE e.spent_on BETWEEN ? AND ? AND (? = '' OR e.project_id = ?)
     ORDER BY e.spent_on`,
    from, to, projectId, projectId,
  ).map((r) => ({ ...r, grpLabel: BUDGET_LABELS[r.grp] ?? r.grp }));
}

export { campaignMetrics };
