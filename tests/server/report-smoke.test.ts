import { renderToBuffer } from '@react-pdf/renderer';
import sharp from 'sharp';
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
    // At 144 dpi the top-left title area contains only text on white.
    // Missing fonts can leave blank labels or identical placeholder boxes.
    const titles: Buffer[] = [];
    for (const [image, top] of [[stackedBar, 36], [costEvolution, 12]] as const) {
      const title = await sharp(image)
        .extract({ left: 50, top, width: 100, height: 32 })
        .greyscale().raw().toBuffer();
      expect(title.some(pixel => pixel < 200)).toBe(true);
      titles.push(title);
    }
    expect(titles[0].equals(titles[1])).toBe(false);
    const report = LCCReport({
      result, chartImages: { stackedBar, costEvolution }, generatedAt: '2026-12-03',
      project: { name: 'Validation', city: null }, variant: { label: 'BASE' },
    });
    const data = await renderToBuffer(report);
    expect(data.subarray(0, 5).toString()).toBe('%PDF-');
    expect(data.toString('latin1')).toContain('%%EOF');
  }, 15_000);
});
