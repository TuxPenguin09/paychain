import { request } from './http';
import type {
  AreaClass,
  AuthResponse,
  EmployeeRecord,
  MeResponse,
  PayrollRunRecord,
  RegionCode,
  WalletAssociation,
} from './types';

export function registerAccount(input: {
  email: string;
  password: string;
  display_name: string;
  role: 'employer' | 'worker';
  region?: RegionCode;
  area_class?: AreaClass;
  employee_code?: string;
}): Promise<AuthResponse> {
  return request<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function loginAccount(
  email: string,
  password: string
): Promise<AuthResponse> {
  return request<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function getMe(token: string): Promise<MeResponse> {
  return request<MeResponse>('/api/auth/me', undefined, token);
}

export function getMyWallet(
  token: string
): Promise<{ wallet: WalletAssociation | null }> {
  return request<{ wallet: WalletAssociation | null }>(
    '/api/wallet',
    undefined,
    token
  );
}

/**
 * Sends only the public address. The encrypted keystore, password, and
 * recovery phrase never leave the client.
 */
export function upsertMyWallet(
  token: string,
  address: string
): Promise<{ wallet: WalletAssociation }> {
  return request<{ wallet: WalletAssociation }>(
    '/api/wallet',
    {
      method: 'PUT',
      body: JSON.stringify({ address }),
    },
    token
  );
}

export function linkEmployee(
  token: string,
  employeeCode: string
): Promise<{ employee_profile: EmployeeRecord }> {
  return request<{ employee_profile: EmployeeRecord }>(
    '/api/employees/link',
    {
      method: 'POST',
      body: JSON.stringify({ employee_code: employeeCode }),
    },
    token
  );
}

export function listEmployees(
  token: string
): Promise<{ employees: EmployeeRecord[] }> {
  return request<{ employees: EmployeeRecord[] }>(
    '/api/employees',
    undefined,
    token
  );
}

export function createEmployee(
  token: string,
  input: {
    display_name: string;
    region: RegionCode;
    area_class: AreaClass;
    monthly_wage: number;
    employment_status: 'live_in' | 'live_out';
    wallet_address?: string;
  }
): Promise<{ employee: EmployeeRecord }> {
  return request<{ employee: EmployeeRecord }>(
    '/api/employees',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token
  );
}

export function updateEmployee(
  token: string,
  employeeId: number,
  input: Partial<{
    display_name: string;
    region: RegionCode;
    area_class: AreaClass;
    monthly_wage: number;
    employment_status: 'live_in' | 'live_out';
    wallet_address: string;
  }>
): Promise<{ employee: EmployeeRecord }> {
  return request<{ employee: EmployeeRecord }>(
    `/api/employees/${employeeId}`,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
    token
  );
}

export function createPayrollRun(
  token: string,
  input: {
    employee_id: number;
    period_start?: string;
    period_end?: string;
    days_in_period?: number;
    hours_per_day?: number;
    authorized_deductions?: number;
    submitted_at?: string;
    remittances?: Record<string, string>;
  }
): Promise<{ payroll_run: PayrollRunRecord }> {
  return request<{ payroll_run: PayrollRunRecord }>(
    '/api/payroll-runs',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token
  );
}

export function listPayrollRuns(
  token: string
): Promise<{ payroll_runs: PayrollRunRecord[] }> {
  return request<{ payroll_runs: PayrollRunRecord[] }>(
    '/api/payroll-runs',
    undefined,
    token
  );
}

export function getPayrollRun(
  token: string,
  runId: number
): Promise<{ payroll_run: PayrollRunRecord }> {
  return request<{ payroll_run: PayrollRunRecord }>(
    `/api/payroll-runs/${runId}`,
    undefined,
    token
  );
}
