import { renderToBuffer } from "@react-pdf/renderer";
import React from "react";
import { computeProcedure, createTRPCRouter } from "../init";
import { getOrCreateSnapshot } from "@/server/export/snapshot";
import { renderLCCStackedBarPng, renderCostEvolutionPng } from "@/server/export/chart-renderer";
import { LCCReport } from "@/server/export/pdf-document";
import { buildExcelWorkbook } from "@/server/export/excel-workbook";
import { calculationInput, id } from "./_input";
import { calculateVariant } from "./_load";

const exportInput = calculationInput.extend({ projectId: id });

function exportReport(format: "pdf" | "xlsx") {
  return computeProcedure.input(exportInput).mutation(async ({ ctx, input }) => {
    const { variant, input: variantInput, result, canEdit } = await calculateVariant(ctx, input);
    const project = { name: variant.project.name, city: variant.project.city };
    const label = variant.label;
    const generatedAt = new Date().toISOString().slice(0, 10);
    const name = project.name.replace(/[^a-zA-Z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "").slice(0, 120) || "project";
    const fileName = `LCCzero_${name}_${label}_${generatedAt.replaceAll("-", "")}.${format}`;
    let buffer: Buffer;
    if (format === "pdf") {
      const [stackedBar, costEvolution] = await Promise.all([
        renderLCCStackedBarPng(result),
        renderCostEvolutionPng(result),
      ]);
      const document = React.createElement(LCCReport, {
        project,
        variant: { label },
        result,
        chartImages: { stackedBar, costEvolution },
        generatedAt,
      });
      buffer = await renderToBuffer(document as Parameters<typeof renderToBuffer>[0]);
    } else {
      buffer = await buildExcelWorkbook(result, project, { label });
    }

    // Reading a sample or a project with viewer access must not mutate it.
    if (canEdit) {
      const snapshot = await getOrCreateSnapshot(ctx.db, {
        projectId: variant.projectId,
        variantLabel: label,
        engineVersion: result.engineVersion,
        formulaMode: result.formulaMode,
        variantInput,
        result,
        userId: ctx.user.id,
      });
      await ctx.db.exportRecord.create({
        data: { projectId: variant.projectId, format, snapshotId: snapshot.id, fileName },
      });
    }
    return {
      data: buffer.toString("base64"),
      fileName,
      mimeType: format === "pdf"
        ? "application/pdf"
        : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    };
  });
}

export const exportRouter = createTRPCRouter({
  generatePdf: exportReport("pdf"),
  generateExcel: exportReport("xlsx"),
});
