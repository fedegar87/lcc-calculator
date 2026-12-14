import { describe, it, expect } from 'vitest';
import { computeIncome } from '@/engine/income';
import { computeRealInterestRate } from '@/engine/discount';
import { GOLDEN_INPUT, GOLDEN_EXPECTED, expectCurrency, expectRate } from './helpers';

const rr = computeRealInterestRate(
  GOLDEN_INPUT.interestRate,
  GOLDEN_INPUT.inflationRate,
);
const lcc = GOLDEN_EXPECTED.aggregate.lcc;
const exp = GOLDEN_EXPECTED.income;
const operatingCosts = [0, ...Array<number>(40).fill(20000)];

describe('INC-001: Net annual income', () => {
  const result = computeIncome(GOLDEN_INPUT.incomeInput, lcc, rr, 467000, operatingCosts);

  it('computes net annual income', () => {
    expect(result).not.toBeNull();
    expectCurrency(result!.netAnnualIncome, exp.netAnnualIncome);
  });

  it('rent: 8 * 1200 * 12 - 2400 = 112800', () => {
    expect(result!.netAnnualIncome).toBeCloseTo(118000, 0);
  });
});

describe('INC-002: Simple payback', () => {
  const result = computeIncome(GOLDEN_INPUT.incomeInput, lcc, rr, 467000, operatingCosts);

  it('computes payback years', () => {
    expectRate(result!.simplePaybackYears!, exp.simplePaybackYears);
  });

  it('returns null for zero income', () => {
    const zeroIncome = computeIncome(
      { rents: [], otherIncomes: [] },
      lcc,
      rr, 467000, operatingCosts,
    );
    expect(zeroIncome!.simplePaybackYears).toBeNull();
  });

  it('returns null for negative income', () => {
    const negIncome = computeIncome(
      { rents: [{ monthlyPerM2: 1, area: 10, taxes: 99999 }], otherIncomes: [] },
      lcc,
      rr, 467000, operatingCosts,
    );
    expect(negIncome!.simplePaybackYears).toBeNull();
  });
});

describe('INC-003: NPV income stream', () => {
  const result = computeIncome(GOLDEN_INPUT.incomeInput, lcc, rr, 467000, operatingCosts);

  it('npvIncomeStream', () => {
    expectCurrency(result!.npvIncomeStream, exp.npvIncomeStream);
  });

  it('netPresentValue = npvIncomeStream - lcc', () => {
    expectCurrency(result!.netPresentValue, exp.netPresentValue);
  });
});

describe('Income: no input', () => {
  it('returns null when incomeInput is undefined', () => {
    const result = computeIncome(undefined, lcc, rr, 467000, operatingCosts);
    expect(result).toBeNull();
  });
});
