import { afterEach, describe, expect, it, vi } from "vitest";
import {
  demandIssue, formatEuros, initialLayer, percentageInput, yearOnePrice,
} from "@/components/forms/shared/financial-drafts";
import { calculateLCC } from "@/engine";
import { createRowEditor, createSaveQueue } from "@/hooks/save-queue";
import { computeProjectReadiness } from "@/lib/project-readiness";
import { buildVariantInput } from "@/server/trpc/routers/_shared";

describe("autosave", () => {
  afterEach(() => vi.useRealTimers());

  it("writes the newest draft once, including edits from other sections", async () => {
    vi.useFakeTimers();
    const report = vi.fn();
    const queue = createSaveQueue(report);
    const writes: string[] = [];
    queue.schedule("area", async () => writes.push("12"));
    queue.schedule("area", async () => writes.push("120"));
    queue.schedule("price", async () => writes.push("0.1245"));
    await vi.advanceTimersByTimeAsync(499);
    expect(writes).toEqual([]);
    expect(queue.hasChanges()).toBe(true);
    expect(await queue.flush()).toBe(true);
    await vi.advanceTimersByTimeAsync(1000);
    expect(writes).toEqual(["120", "0.1245"]);
    expect(queue.hasChanges()).toBe(false);
    expect(report).toHaveBeenLastCalledWith("saved");
  });

  it("finishes an in-flight write before sending the new value and allowing navigation", async () => {
    vi.useFakeTimers();
    const queue = createSaveQueue(vi.fn());
    const order: number[] = [];
    let release!: () => void;
    queue.schedule("row", async () => {
      await new Promise<void>(resolve => { release = resolve; });
      order.push(1);
    });
    await vi.advanceTimersByTimeAsync(500);
    queue.schedule("row", async () => order.push(2));
    const finish = queue.flush();
    expect(order).toEqual([]);
    release();
    expect(await finish).toBe(true);
    expect(order).toEqual([1, 2]);
    expect(queue.hasChanges()).toBe(false);
  });

  it("keeps a failed draft across a successful unrelated write and retries only that draft", async () => {
    const report = vi.fn();
    const queue = createSaveQueue(report);
    const first = vi.fn().mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce(true);
    const second = vi.fn().mockResolvedValue(true);
    queue.schedule("row", first);
    queue.schedule("rate", second);
    expect(await queue.flush()).toBe(false);
    expect(report).toHaveBeenLastCalledWith("failed", "network");
    expect(queue.hasChanges()).toBe(true);
    expect(await queue.retry()).toBe(true);
    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledTimes(1);
    expect(queue.hasChanges()).toBe(false);
  });

  it("replaces a failed value with the corrected edit", async () => {
    const queue = createSaveQueue(vi.fn());
    const invalid = vi.fn().mockRejectedValue(new Error("invalid"));
    queue.schedule("rate", invalid);
    expect(await queue.flush()).toBe(false);
    queue.schedule("rate", async () => true);
    expect(await queue.flush()).toBe(true);
    expect(invalid).toHaveBeenCalledTimes(1);
  });

  it("merges changes across row fields and keeps newer edits visible until acknowledged", async () => {
    const queue = createSaveQueue(vi.fn());
    const show = vi.fn();
    const edit = createRowEditor<{ material: number; labor: number }>(queue, "items", show);
    const save = vi.fn().mockResolvedValue(true);
    edit("roof", { material: 100 }, save);
    edit("roof", { labor: 20 }, save);
    const pending = queue.flush();
    edit("roof", { material: 110 }, save);
    expect(await pending).toBe(true);
    expect(save.mock.calls).toEqual([[{ material: 100, labor: 20 }], [{ material: 110, labor: 20 }]]);
    expect(show).toHaveBeenCalledTimes(4);
    expect(show).toHaveBeenNthCalledWith(3, { roof: { material: 110, labor: 20 } });
    expect(show).toHaveBeenLastCalledWith({});
  });
});

const price = { index: 2, name: "Oil", pricePerKwh: 0.1234, annualIncrease: 0.02 };
const aggregate = { materialCostAgg: 100, laborCostAgg: 20, otherCostAgg: 7 };
const project = { name: "Example", buildingUse: "OFFICE" };
const variant = {
  boundaryCondition: { referencePeriod: 2, interestRate: 0.03, inflationRate: 0.01, energyPrices: [price] },
  geometry: { treatedFloorArea: 100 },
  maintenanceConfig: { buildingElementMaintenancePercent: 0.01 },
  energyInputs: [{ endUse: "HEATING_1", energySourceIndex: 2, specificConsumption: 1 }],
  costItems: [{ category: "A1_ROOFS", ...aggregate }],
  designCosts: [],
  serviceComponents: [],
};

describe("form values and the calculation input", () => {
  it("treats fractional percentages consistently on both sides of one percent", () => {
    expect(percentageInput(0.4)).toBeCloseTo(0.004, 12);
    expect(percentageInput(0.56)).toBeCloseTo(0.0056, 12);
    expect(percentageInput(1)).toBe(0.01);
    expect(percentageInput(-1.5)).toBe(-0.015);
    expect(percentageInput(undefined)).toBeNull();
  });

  it("matches the first-year cost at the current tariff, including a fractional demand", () => {
    for (const demand of [1, 22.3058]) {
      const input = buildVariantInput({
        ...variant,
        energyInputs: [{ ...variant.energyInputs[0], specificConsumption: demand }],
      });
      const preview = demand * input.treatedFloorArea * yearOnePrice(price);
      expect(formatEuros(preview)).toBe(calculateLCC(input).heatingCosts.nominal[1].toFixed(2));
      if (demand === 1) expect(formatEuros(preview)).toBe("12.59");
    }
  });

  it("retains all three amounts when switching from aggregate to layers", () => {
    const layered = {
      ...variant,
      costItems: [{ ...variant.costItems[0], details: [initialLayer(aggregate), initialLayer()] }],
    };
    const total = calculateLCC(buildVariantInput(variant)).totalConstruction;
    expect(total).toBe(127);
    expect(calculateLCC(buildVariantInput(layered)).totalConstruction).toBe(total);
  });

  it("requires a matching price, including the dedicated PV tariff", () => {
    expect(demandIssue(variant.energyInputs[0], 100)).toBe("Enter a tariff below");
    expect(demandIssue(variant.energyInputs[0], 0, 0.1234)).toBe("Enter floor area");
    expect(demandIssue(variant.energyInputs[0], 100, 0.1234)).toBeNull();
    expect(computeProjectReadiness(project, variant)).toEqual({
      info: true, energy: true, construction: true, results: true,
    });
    for (const energyInputs of [
      [{ endUse: "HEATING_1", energySourceIndex: 3, specificConsumption: 2 }],
      [{ endUse: "PV_PRODUCTION", energySourceIndex: 13, pvProductionKwh: 1000 }],
    ]) {
      expect(computeProjectReadiness(project, { ...variant, energyInputs })).toMatchObject({
        energy: false, results: false,
      });
    }
  });

  it("keeps optional energy empty and does not count a service reference as construction", () => {
    expect(computeProjectReadiness(project, { ...variant, energyInputs: [] })).toMatchObject({
      energy: false, results: true,
    });
    expect(computeProjectReadiness(project, {
      ...variant, costItems: [],
      serviceComponents: [{ name: "Plant", constructionCost: 1000, en15459ComponentIndex: 2 }],
    })).toMatchObject({ construction: false, results: false });
  });
});
