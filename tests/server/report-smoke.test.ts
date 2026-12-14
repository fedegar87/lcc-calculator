import { renderToBuffer } from '@react-pdf/renderer';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { calculateLCC } from '@/engine';
import { renderCostEvolutionPng, renderLCCStackedBarPng } from '@/server/export/chart-renderer';
import { LCCReport } from '@/server/export/pdf-document';
import { buildVariantInput } from '@/server/trpc/routers/_shared';
import { baseVariantData } from '../../prisma/seed-data/base-variant';
import { BOUNDARY_CONDITIONS, PROJECT_META } from '../../prisma/seed-data/shared';

describe('PDF export', () => {
  it('renders the base example with labelled charts and two complete pages', async () => {
    const result = calculateLCC(buildVariantInput({
      ...baseVariantData, boundaryCondition: BOUNDARY_CONDITIONS,
    }));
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
      project: PROJECT_META, variant: { label: 'BASE' },
    });
    const data = await renderToBuffer(report);
    expect(data.subarray(0, 5).toString()).toBe('%PDF-');
    expect(data.toString('latin1')).toContain('%%EOF');
    expect(data.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(2);
  }, 15_000);
});
