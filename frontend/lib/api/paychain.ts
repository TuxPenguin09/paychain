import { request } from './http';
import type {
  AreaClass,
  ContributionsBreakdown,
  MinimumWageInfo,
  PayoutSubmission,
  PayoutValidation,
  RegionCode,
  RuleEvaluation,
  SalaryBreakdown,
} from './types';

export function getMinimumWage(
  region: RegionCode,
  areaClass: AreaClass = 'cities',
  asOf?: string
): Promise<MinimumWageInfo> {
  const params = new URLSearchParams({ region, area_class: areaClass });
  if (asOf) {
    params.set('as_of', asOf);
  }
  return request<MinimumWageInfo>(`/api/ml/minimum-wage?${params.toString()}`);
}

export function computeSalary(input: {
  monthly_wage: number;
  region: RegionCode;
  area_class?: AreaClass;
  authorized_deductions?: number;
  days_in_month?: number;
  pay_date?: string;
  tenure_months?: number;
}): Promise<SalaryBreakdown> {
  return request<SalaryBreakdown>('/api/ml/compute-salary', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function computeContributions(
  monthlyWage: number,
  authorizedDeductions = 0
): Promise<ContributionsBreakdown> {
  return request<ContributionsBreakdown>('/api/ml/contributions', {
    method: 'POST',
    body: JSON.stringify({
      monthly_wage: monthlyWage,
      authorized_deductions: authorizedDeductions,
    }),
  });
}

export function evaluateRules(
  submission: Omit<PayoutSubmission, 'to_address'>
): Promise<RuleEvaluation> {
  return request<RuleEvaluation>('/api/ml/evaluate-rules', {
    method: 'POST',
    body: JSON.stringify(submission),
  });
}

export function validatePayout(
  submission: PayoutSubmission
): Promise<PayoutValidation> {
  return request<PayoutValidation>('/api/ml/validate-payout', {
    method: 'POST',
    body: JSON.stringify(submission),
  });
}
