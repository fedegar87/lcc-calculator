import { LandingCTA } from "./landing-cta";

/**
 * Hero card — title cluster + auth-aware CTA pair.
 * Visual hook for the landing page (top of overview).
 */
export function Hero() {
  return (
    <section
      data-slot="card"
      className="relative overflow-hidden rounded-3xl border bg-card p-8 text-card-foreground lg:p-12"
    >
      <div className="pattern-dots absolute inset-0 -z-0" aria-hidden="true" />
      <div className="relative space-y-8">
        <div className="mx-auto max-w-3xl space-y-4 text-center">
          <p className="text-[11px] font-bold uppercase tracking-widest text-eurac-red">
            CRAVEzero · H2020 · Eurac Research
          </p>
          <h1 className="text-4xl font-bold leading-[1.1] tracking-tight text-slate-900 lg:text-5xl dark:text-slate-50">
            From design choices
            <br />
            to <span className="text-eurac-red">life-cycle cost</span>
          </h1>
          <p className="mx-auto max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
            LCCzero is the modern web successor of the CRAVEzero{" "}
            <strong className="text-slate-900 dark:text-slate-50">
              full Excel LCC workbook
            </strong>{" "}
            used to estimate design, construction, energy and maintenance costs for nearly zero-energy buildings across Europe.
          </p>
        </div>

        <div className="flex flex-col items-center justify-center">
          <LandingCTA />
          <p className="mt-3 text-xs text-muted-foreground">
            No signup required · your preview data stays in this browser
          </p>
        </div>
      </div>
    </section>
  );
}
