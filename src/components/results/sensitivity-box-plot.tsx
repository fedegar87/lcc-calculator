"use client";


interface BoxRow {
  output: string;
  label: string;
  min: number;
  max: number;
  p25: number;
  p75: number;
  median: number;
  whiskerLow: number;
  whiskerHigh: number;
}

interface SensitivityBoxPlotProps {
  rows: BoxRow[];
}

const eurFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "EUR",
  notation: "compact",
  maximumFractionDigits: 1,
});

/** The same scale applies to all observations of a given output. */
export function SensitivityBoxPlot({ rows }: SensitivityBoxPlotProps) {
  return rows.map(row => {
    const { min, max, p25, p75, median, whiskerLow, whiskerHigh } = row;
    const pos = (v: number) => min === max ? 300 : 10 + 580 * (v - min) / (max - min);
    return (
      <figure key={row.output} className="space-y-2 py-3 text-xs">
        <figcaption className="flex flex-wrap justify-between gap-2">
          <strong>{row.label}</strong>
          <span>Q1 {eurFormatter.format(p25)} · Median {eurFormatter.format(median)} · Q3 {eurFormatter.format(p75)}</span>
        </figcaption>
        <svg viewBox="0 0 600 50" role="img" aria-label={row.label + " quartiles and whiskers"} className="w-full">
          <g stroke="currentColor" strokeWidth="1.5">
            <line x1={pos(whiskerLow)} x2={pos(whiskerHigh)} y1="25" y2="25" />
            {[whiskerLow, whiskerHigh].map((x, i) =>
              <line key={i} x1={pos(x)} x2={pos(x)} y1="14" y2="36" />)}
            <rect x={pos(p25)} width={Math.max(1, pos(p75) - pos(p25))} y="6" height="38" fill="#93c5fd" />
            <line x1={pos(median)} x2={pos(median)} y1="6" y2="44" stroke="#1e3a8a" strokeWidth="3" />
          </g>
        </svg>
        <div className="flex justify-between text-muted-foreground">
          <span>Min {eurFormatter.format(min)}</span><span>Max {eurFormatter.format(max)}</span>
        </div>
      </figure>
    );
  });
}

export type { BoxRow };
