import { renderToBuffer } from '@react-pdf/renderer';
import { describe, expect, it } from 'vitest';
import { calculateLCC } from '@/engine';
import { renderCostEvolutionPng, renderLCCStackedBarPng } from '@/server/export/chart-renderer';
import { LCCReport } from '@/server/export/pdf-document';
import { baseInput } from '../engine/helpers';

describe('PDF export', () => {
  it('renders both result charts and a complete PDF from calculated values', async () => {
    const result = calculateLCC(baseInput());
    const [stackedBar, costEvolution] = await Promise.all([
      renderLCCStackedBarPng(result), renderCostEvolutionPng(result),
    ]);
    const report = LCCReport({
      result, chartImages: { stackedBar, costEvolution }, generatedAt: '2026-12-03',
      project: { name: 'Validation', city: null }, variant: { label: 'BASE' },
    });
    const data = await renderToBuffer(report);
    expect(data.subarray(0, 5).toString()).toBe('%PDF-');
    expect(data.toString('latin1')).toContain('%%EOF');
  }, 15_000);
});
