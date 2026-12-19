import { all, one } from "./db";

export interface UserOption { id: string; full_name: string; role: string; email: string }
export function activeUsers(): UserOption[] {
  return all<UserOption>(
    "SELECT id, full_name, role, email FROM users WHERE is_active = 1 ORDER BY full_name",
  );
}
export function userName(id: string | null | undefined): string {
  if (!id) return "Chưa có người";
  return one<{ full_name: string }>("SELECT full_name FROM users WHERE id = ?", id)?.full_name ?? "—";
}
export interface ProjectOption { id: string; name: string; slug: string; phase: string; plan_state: string; launch_date: string | null; archived: number }
export function projectOptions(includeArchived = false): ProjectOption[] {
  return all<ProjectOption>(
    `SELECT id, name, slug, phase, plan_state, launch_date, archived FROM projects
     ${includeArchived ? "" : "WHERE archived = 0"} ORDER BY name`,
  );
}
export function projectName(id: string | null | undefined): string {
  if (!id) return "Việc chung cả phòng";
  return one<{ name: string }>("SELECT name FROM projects WHERE id = ?", id)?.name ?? "—";
}
export function boardOptions() {
  return all<{ id: string; title: string }>(
    "SELECT id, title FROM moodboards WHERE archived = 0 ORDER BY title",
  );
}
export type SearchParams = Record<string, string | string[] | undefined>;
export function sp(params: SearchParams, key: string): string {
  const v = params[key];
  return typeof v === "string" ? v : "";
}
