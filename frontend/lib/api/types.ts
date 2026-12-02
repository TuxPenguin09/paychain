export type RegionCode =
  | 'NCR'
  | 'CAR'
  | 'I'
  | 'II'
  | 'III'
  | 'IV-A'
  | 'IV-B'
  | 'V'
  | 'VI'
  | 'VII'
  | 'VIII'
  | 'IX'
  | 'X'
  | 'XI'
  | 'XII'
  | 'XIII'
  | 'BARMM';

export type AreaClass = 'cities' | 'other';

export const REGIONS: { code: RegionCode; name: string }[] = [
  { code: 'NCR', name: 'National Capital Region' },
  { code: 'CAR', name: 'Cordillera Administrative Region' },
  { code: 'I', name: 'Ilocos Region' },
  { code: 'II', name: 'Cagayan Valley' },
  { code: 'III', name: 'Central Luzon' },
  { code: 'IV-A', name: 'CALABARZON' },
  { code: 'IV-B', name: 'MIMAROPA' },
  { code: 'V', name: 'Bicol Region' },
  { code: 'VI', name: 'Western Visayas' },
  { code: 'VII', name: 'Central Visayas' },
  { code: 'VIII', name: 'Eastern Visayas' },
  { code: 'IX', name: 'Zamboanga Peninsula' },
  { code: 'X', name: 'Northern Mindanao' },
  { code: 'XI', name: 'Davao Region' },
  { code: 'XII', name: 'SOCCSKSARGEN' },
  { code: 'XIII', name: 'Caraga' },
  { code: 'BARMM', name: 'Bangsamoro Autonomous Region' },
];

export interface MinimumWageInfo {
  region: string;
  area_class: string;
  as_of: string;
  monthly: number;
  wage_order: string;
  effective_from: string;
}

interface ContributionBase {
  employer_share: number;
  employee_share: number;
  employer_pays_all: boolean;
}

export interface SssContribution extends ContributionBase {
  msc: number;
  employer_rate: number;
  employee_rate: number;
  total: number;
}

export interface PhilHealthContribution extends ContributionBase {
  rate: number;
  income_base: number;
  total_premium: number;
}

export interface PagIbigContribution extends ContributionBase {
  fund_salary: number;
  employee_rate: number;
  employer_rate: number;
  note?: string;
}

export interface SalaryBreakdown {
  region: string;
  area_class: string;
  minimum_wage: number;
  wage_order: string;
  wage_order_effective_from: string;
  below_minimum: boolean;
  monthly_wage: number;
  daily_rate: number;
  statutory_deductions: {
    sss: SssContribution;
    philhealth: PhilHealthContribution;
    pagibig: PagIbigContribution;
  };
  employee_statutory_deductions: number;
  employer_statutory_contributions: number;
  withholding_tax: number;
  authorized_deductions: {
    original_deductions: number;
    max_allowed: number;
    applied: number;
    exceeded: boolean;
  };
  total_employee_deductions: number;
  net_salary: number;
  total_employer_cost: number;
  service_incentive_leave: {
    eligible: boolean;
    days: number;
    amount: number;
  };
  thirteenth_month: {
    annual_basic: number;
    monthly_13th: number;
    total_13th_month: number;
  };
  compliance: {
    minimum_wage_met: boolean;
    authorized_deduction_cap_exceeded: boolean;
    tax_exempt: boolean;
  };
}

export interface ContributionsBreakdown {
  monthly_wage: number;
  sss: SssContribution;
  philhealth: PhilHealthContribution;
  pagibig: PagIbigContribution;
  withholding_tax: Record<string, unknown>;
  authorized_deductions: SalaryBreakdown['authorized_deductions'];
  employee_statutory_total: number;
  employer_statutory_total: number;
}

export interface RuleResult {
  rule: string;
  name: string;
  status: 'PASS' | 'FLAG';
  passed: boolean;
  detail: string;
}

export interface RuleEvaluation {
  rule_set: string;
  classification: 'PASS' | 'FLAG';
  violations: string[];
  rules: RuleResult[];
  minimum_wage: MinimumWageInfo;
  computed_contributions: SalaryBreakdown['statutory_deductions'];
  monthly_hours_logged: number;
}

export interface AttendanceDay {
  date: string;
  hours_worked: number;
  overtime_hours: number;
}

export interface PayoutSubmission {
  monthly_wage: number;
  region: RegionCode;
  area_class?: AreaClass;
  as_of?: string;
  sss_deduction?: number;
  philhealth_deduction?: number;
  pagibig_deduction?: number;
  attendance?: {
    days: AttendanceDay[];
    period_days?: number;
    employment_status?: 'live_in' | 'live_out';
  };
  submitted_at?: string;
  remittances?: {
    sss?: string;
    philhealth?: string;
    pagibig?: string;
  };
  monthly_hour_limit?: number;
  to_address: string;
}

export interface PayoutValidation {
  approved: boolean;
  decision: 'PASS' | 'MANUAL_REVIEW' | 'PENDING_ML';
  gate: {
    decision: PayoutValidation['decision'];
    reason: string;
    detail?: string;
    rule_violations?: string[];
    anomaly_probability?: number;
  };
  rule_evaluation: RuleEvaluation;
  ml_evaluation: {
    is_anomaly?: boolean;
    anomaly_probability?: number;
    risk_level?: string;
    features?: Record<string, number | null>;
    error?: string;
  };
  to_address: string;
  compliance_flags: {
    minimum_wage_met: boolean;
    statutory_rules_passed: boolean;
  };
}

export type UserRole = 'employer' | 'worker' | 'admin' | 'dole' | 'barangay';

export interface AuthUser {
  id: number;
  email: string;
  role: UserRole;
  display_name: string;
  created_at: string | null;
}

export interface EmployerProfile {
  id: number;
  region: RegionCode;
  area_class: AreaClass;
}

export interface EmployeeRecord {
  id: number;
  employee_code: string;
  display_name: string;
  region: RegionCode;
  area_class: AreaClass;
  monthly_wage: number;
  employment_status: 'live_in' | 'live_out';
  wallet_address: string | null;
  linked_user_id: number | null;
  created_at: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
  employer_profile?: EmployerProfile;
  employee_profile?: EmployeeRecord;
}

export interface MeResponse extends Omit<AuthResponse, 'token'> {
  claims_role?: UserRole;
}

export interface WalletAssociation {
  address: string;
  created_at: string | null;
  updated_at: string | null;
}

export interface PayrollRunRecord {
  id: number;
  employee_id: number;
  period_start: string;
  period_end: string;
  days_in_period: number;
  hours_per_day: number;
  monthly_wage: number;
  net_salary: number;
  employee_deductions: number;
  employer_contributions: number;
  decision: 'PASS' | 'MANUAL_REVIEW' | 'PENDING_ML';
  gate_reason: string;
  status: 'APPROVED_PENDING_RELEASE' | 'MANUAL_REVIEW' | 'PENDING_ML';
  anomaly_probability: number | null;
  snapshot: {
    employee: EmployeeRecord;
    salary: SalaryBreakdown;
    rule_evaluation: RuleEvaluation;
    ml_evaluation: PayoutValidation['ml_evaluation'];
    gate: PayoutValidation['gate'];
    release: { executed: boolean; note: string };
  };
  remittances: Record<string, string>;
  submitted_at: string | null;
  created_at: string | null;
}

