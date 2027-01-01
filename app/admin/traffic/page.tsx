import { requireAdminPage } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type Row = { age: number; event: string; path: string; source: string; hits: number };
const labels = [
  ["page_view", "Page views"], ["sign_up", "Signups"], ["search_completed", "Completed searches"],
  ["guide_search", "Guide searches"], ["template_download", "Downloads"], ["opener_copy", "Openers copied"],
];
const fmt = (n: number) => n.toLocaleString("en-US");

function Breakdown({ title, totals }: { title: string; totals: Map<string, number> }) {
  const sorted = [...totals].sort((a,b) => b[1]-a[1]);
  return <section className="min-w-0 rounded-2xl border border-white/10 bg-white/[.035] p-5">
    <h2 className="mb-3 text-lg font-semibold">{title}</h2>
    {!sorted.length && <p className="text-sm text-slate-400">No activity recorded yet.</p>}
    {sorted.map(([label,count]) => <div key={label} className="flex items-center justify-between gap-4 border-t border-white/10 py-3 text-sm">
      <span className="break-all text-slate-300">{label}</span><span className="tabular-nums text-cyan-200">{fmt(count)}</span>
    </div>)}
  </section>;
}

export default async function TrafficPage() {
  await requireAdminPage();
  const rows = await prisma.$queryRaw<Row[]>`
    SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Karachi')::date - "day" AS age,
      "event", "path", "source", "hits" FROM "TrafficDaily"
    WHERE "day" BETWEEN (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Karachi')::date - 29
      AND (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Karachi')::date`.catch(() => null);
  if (!rows) return <p role="alert">Traffic data unavailable. Check the database connection and traffic migration.</p>;
  const pages = new Map<string,number>();
  const sources = new Map<string,number>();
  for (const row of rows) {
    if (row.event !== "page_view") continue;
    pages.set(row.path,(pages.get(row.path) ?? 0)+row.hits);
    if (row.source !== "Internal") sources.set(row.source,(sources.get(row.source) ?? 0)+row.hits);
  }
  return <div className="space-y-5 text-slate-100">
    <h1 className="text-2xl font-semibold">Website traffic</h1>
    <p className="text-sm text-slate-300">Activity totals in Pakistan time. Repeat views count. These are browser events, not unique visitors.</p>
    <div className="rounded-2xl border border-white/10 bg-white/[.035] px-3 sm:px-6">
      <table className="w-full text-right text-xs tabular-nums sm:text-sm">
        <thead className="text-cyan-200"><tr><th className="py-4 text-left">Activity</th><th>Today</th><th>7 days</th><th>30 days</th></tr></thead>
        <tbody>{labels.map(([event,label]) => <tr key={event} className="border-t border-white/10">
          <th scope="row" className="py-4 text-left font-medium">{label}</th>
          {[1,7,30].map(n => <td key={n}>{fmt(rows.reduce((sum,r) => sum + (r.event === event && r.age < n ? r.hits : 0),0))}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
    <div className="grid gap-4 md:grid-cols-2">
      <Breakdown title="Landing sources · 30 days" totals={sources}/>
      <Breakdown title="Page views · 30 days" totals={pages}/>
    </div>
  </div>;
}
