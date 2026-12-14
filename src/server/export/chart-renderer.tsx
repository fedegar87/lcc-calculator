import sharp from "sharp";
import type { LCCResult } from "@/engine/types";
import { buildCostEvolutionRows } from "@/lib/results/time-series";

const euro = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 2 });
const colors = ["#245886", "#34804b", "#aa6521", "#945e96"];

// Inputs to this markup consist only of numeric coordinates, formatted numbers
// and fixed chart labels. Server-side reports do not need a browser layout pass.
function png(content: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="230" viewBox="0 0 600 230">
    <rect width="600" height="230" fill="white"/>
    <g font-family="sans-serif" font-size="12" fill="#24323d">${content}</g></svg>`;
  return sharp(Buffer.from(svg), { density: 144 }).png().toBuffer();
}

function legend(names: string[]) {
  return names.map((name, i) => {
    const x = 25 + i * 143;
    return `<rect x="${x}" y="198" width="12" height="12" fill="${colors[i]}"/>
      <text x="${x + 18}" y="209">${name}</text>`;
  }).join("");
}

export function renderLCCStackedBarPng(result: LCCResult) {
  const values = [result.designCosts, result.totalConstruction, result.operationAndMaintenance, result.buildingSiteManagement];
  const low = values.reduce((sum, v) => sum + Math.min(v, 0), 0);
  const high = values.reduce((sum, v) => sum + Math.max(v, 0), 0);
  const scale = (v: number) => 55 + 485 * (v - low) / (high - low || 1);
  let negative = 0;
  let positive = 0;
  let chart = '<text x="25" y="32">Discounted cost by category (EUR)</text>';
  values.forEach((v, i) => {
    const start = v < 0 ? negative : positive;
    if (v < 0) negative += v;
    else positive += v;
    chart += `<rect x="${scale(Math.min(start, start + v))}" y="68" width="${Math.abs(scale(start + v) - scale(start))}" height="40" fill="${colors[i]}"/>`;
  });
  chart += `<path d="M${scale(0)} 57v60" stroke="#333"/>
    <text x="55" y="139">${euro.format(low)}</text>
    <text x="540" y="139" text-anchor="end">${euro.format(high)}</text>
    <text x="25" y="173">LCC before residual: EUR ${euro.format(result.lcc)}</text>`;
  return png(chart + legend(["Design", "Construction", "O&amp;M", "Site management"]));
}

export function renderCostEvolutionPng(result: LCCResult) {
  const rows = [{ year: 0, Energy: 0, Maintenance: 0, "Total O&M": 0 }, ...buildCostEvolutionRows(result)];
  const series = ["Energy", "Maintenance", "Total O&M"] as const;
  const values = rows.flatMap(row => series.map(key => row[key]));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const y = (v: number) => 156 - 118 * (v - min) / (max - min || 1);
  const years = rows.length - 1;
  let chart = `<text x="25" y="20">Cumulative discounted costs (EUR)</text>
    <path d="M78 35v121h470 M78 ${y(0)}h470" stroke="#bcc5ca" fill="none"/>
    <text x="72" y="42" text-anchor="end">${euro.format(max)}</text>
    <text x="72" y="159" text-anchor="end">${euro.format(min)}</text>
    <text x="78" y="179">Year 0</text><text x="548" y="179" text-anchor="end">Year ${years}</text>`;
  series.forEach((key, i) => {
    const points = rows.map(row => `${78 + 470 * row.year / years},${y(row[key])}`).join(" ");
    chart += `<polyline points="${points}" stroke="${colors[i]}" stroke-width="2.5" fill="none"/>`;
  });
  return png(chart + legend(["Net energy", "Maintenance", "Total O&amp;M"]));
}
