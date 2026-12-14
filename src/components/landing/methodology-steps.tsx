import Image from "next/image";
import { GlassCard } from "@/components/shared/glass-card";

const STEPS = [
  { title: "Define the project", body: "Set the treated floor area. Enter design fees, site management, other project costs and optional receipts." },
  { title: "Set energy and prices", body: "Choose the study period, interest and inflation. Enter demand, PV, tariffs and real price changes." },
  { title: "Record the investment", body: "Include installation in construction costs. Register service lives and maintenance costs for renewals." },
  { title: "Compare and export", body: "Review LCC, WLC and the separate service residual. Compare like-for-like alternatives and export the results." },
];

export function MethodologySteps() {
  return (
    <GlassCard id="methodology" className="space-y-5">
      <header className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-xl space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-widest text-eurac-red">
            Calculation workflow
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Four steps to compare building costs
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Costs are expressed in base-year euros. Demolition and disposal are outside the study.
          </p>
        </div>
        <div className="hidden shrink-0 sm:block sm:w-1/3 max-w-[200px]">
           <Image 
             src="/visuals/methodology_3d.png" 
             width={300} 
             height={300} 
             alt="3D Isometric representation of methodology" 
             className="w-full h-auto drop-shadow-xl" 
           />
        </div>
      </header>

      <ol className="grid gap-3 sm:grid-cols-2">
        {STEPS.map((s, i) => (
          <li
            key={s.title}
            className="flex gap-3 rounded-xl border border-slate-100 bg-white/60 p-3 dark:border-slate-800 dark:bg-slate-900/40"
          >
            <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-eurac-red/10 text-[11px] font-bold tabular-nums text-eurac-red ring-1 ring-eurac-red/20">
              {i + 1}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                {s.title}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {s.body}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </GlassCard>
  );
}
