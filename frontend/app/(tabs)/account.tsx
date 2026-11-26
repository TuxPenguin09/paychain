import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';

import { FormField } from '@/components/form-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useThemeColor } from '@/hooks/use-theme-color';
import {
  createEmployee,
  createPayrollRun,
  linkEmployee,
  listEmployees,
  listPayrollRuns,
} from '@/lib/api/auth';
import type {
  AreaClass,
  EmployeeRecord,
  PayrollRunRecord,
  RegionCode,
} from '@/lib/api/types';
import { REGIONS } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/provider';

const peso = new Intl.NumberFormat('en-PH', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatPeso(value: number): string {
  return `PHP ${peso.format(Number.isFinite(value) ? value : 0)}`;
}

function isoDate(value: Date): string {
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${value.getFullYear()}-${month}-${day}`;
}

export default function AccountScreen() {
  const router = useRouter();
  const {
    token,
    user,
    employerProfile,
    employeeProfile,
    loading,
    error,
    signIn,
    signUp,
    signOut,
    refresh,
    clearError,
  } = useAuth();

  const mutedColor = useThemeColor({}, 'muted');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const buttonColor = useThemeColor({}, 'button');
  const successColor = useThemeColor({}, 'success');
  const warningColor = useThemeColor({}, 'warning');
  const dangerColor = useThemeColor({}, 'danger');

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [role, setRole] = useState<'employer' | 'worker'>('employer');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [region, setRegion] = useState<RegionCode>('NCR');
  const [areaClass, setAreaClass] = useState<AreaClass>('cities');

  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [runs, setRuns] = useState<PayrollRunRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [newName, setNewName] = useState('');
  const [newWage, setNewWage] = useState('7800');
  const [newStatus, setNewStatus] = useState<'live_in' | 'live_out'>('live_out');

  const [sssRef, setSssRef] = useState('');
  const [philhealthRef, setPhilhealthRef] = useState('');
  const [pagibigRef, setPagibigRef] = useState('');

  const [linkCode, setLinkCode] = useState('');

  const loadData = useCallback(async () => {
    if (!token || !user) {
      return;
    }
    setDataLoading(true);
    setDataError(null);
    try {
      const runResponse = await listPayrollRuns(token);
      setRuns(runResponse.payroll_runs);
      if (user.role === 'employer') {
        const employeeResponse = await listEmployees(token);
        setEmployees(employeeResponse.employees);
      }
    } catch (caught) {
      setDataError(
        caught instanceof Error ? caught.message : 'Unable to load account data.'
      );
    } finally {
      setDataLoading(false);
    }
  }, [token, user]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  async function handleAuthSubmit() {
    clearError();
    try {
      if (mode === 'signin') {
        await signIn(email.trim(), password);
      } else {
        await signUp({
          email: email.trim(),
          password,
          display_name: displayName.trim(),
          role,
          region,
          area_class: areaClass,
          employee_code: role === 'worker' ? employeeCode.trim() : undefined,
        });
      }
      setPassword('');
    } catch {
      // The provider exposes the error message.
    }
  }

  async function handleCreateEmployee() {
    if (!token) {
      return;
    }
    setBusyId(-1);
    setDataError(null);
    try {
      await createEmployee(token, {
        display_name: newName.trim(),
        region,
        area_class: areaClass,
        monthly_wage: Number(newWage),
        employment_status: newStatus,
      });
      setNewName('');
      await loadData();
    } catch (caught) {
      setDataError(
        caught instanceof Error ? caught.message : 'Unable to add employee.'
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleRunPayroll(employee: EmployeeRecord) {
    if (!token) {
      return;
    }
    setBusyId(employee.id);
    setDataError(null);
    try {
      const now = new Date();
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      await createPayrollRun(token, {
        employee_id: employee.id,
        period_start: isoDate(start),
        period_end: isoDate(end),
        days_in_period: 26,
        hours_per_day: 8,
        submitted_at: now.toISOString(),
        remittances: {
          sss: sssRef.trim(),
          philhealth: philhealthRef.trim(),
          pagibig: pagibigRef.trim(),
        },
      });
      await loadData();
    } catch (caught) {
      setDataError(
        caught instanceof Error ? caught.message : 'Unable to run payroll.'
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleLink() {
    if (!token) {
      return;
    }
    setDataError(null);
    try {
      await linkEmployee(token, linkCode.trim());
      await refresh();
      await loadData();
    } catch (caught) {
      setDataError(
        caught instanceof Error ? caught.message : 'Unable to link employee code.'
      );
    }
  }

  if (loading) {
    return (
      <ThemedView style={styles.center}>
        <ActivityIndicator />
        <ThemedText style={{ color: mutedColor }}>Loading account...</ThemedText>
      </ThemedView>
    );
  }

  if (!user) {
    return (
      <ThemedView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ThemedText type="title">Account</ThemedText>
          <ThemedText style={{ color: mutedColor }}>
            Sign in to save employees and payroll runs. Accounts are stored in
            the local Flask database; no funds move.
          </ThemedText>

          <View style={[styles.card, { backgroundColor: cardColor, borderColor }]}>
            <View style={styles.row}>
              {(['signin', 'signup'] as const).map((option) => (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  onPress={() => setMode(option)}
                  style={[
                    styles.segment,
                    {
                      borderColor: mode === option ? buttonColor : borderColor,
                      backgroundColor:
                        mode === option ? buttonColor : 'transparent',
                    },
                  ]}>
                  <ThemedText
                    style={[
                      styles.segmentText,
                      { color: mode === option ? '#fff' : undefined },
                    ]}>
                    {option === 'signin' ? 'Sign in' : 'Create account'}
                  </ThemedText>
                </Pressable>
              ))}
            </View>

            {mode === 'signup' ? (
              <>
                <ThemedText style={[styles.label, { color: mutedColor }]}>Role</ThemedText>
                <View style={styles.row}>
                  {(['employer', 'worker'] as const).map((option) => (
                    <Pressable
                      key={option}
                      accessibilityRole="button"
                      onPress={() => setRole(option)}
                      style={[
                        styles.segment,
                        {
                          borderColor: role === option ? buttonColor : borderColor,
                          backgroundColor:
                            role === option ? buttonColor : 'transparent',
                        },
                      ]}>
                      <ThemedText
                        style={[
                          styles.segmentText,
                          { color: role === option ? '#fff' : undefined },
                        ]}>
                        {option === 'employer' ? 'Employer' : 'Worker'}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>
                <FormField
                  label="Display name"
                  value={displayName}
                  onChangeText={setDisplayName}
                  placeholder="Juan Dela Cruz"
                />
                {role === 'worker' ? (
                  <FormField
                    label="Employee code (optional, from your employer)"
                    value={employeeCode}
                    onChangeText={setEmployeeCode}
                    autoCapitalize="none"
                    placeholder="A1B2C3D4"
                  />
                ) : null}
              </>
            ) : null}

            <FormField
              label="Email"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="you@example.com"
            />
            <FormField
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="At least 8 characters"
            />

            {error ? (
              <ThemedText style={{ color: dangerColor }}>{error}</ThemedText>
            ) : null}

            <Pressable
              accessibilityRole="button"
              onPress={handleAuthSubmit}
              style={[styles.button, { backgroundColor: buttonColor }]}>
              <ThemedText style={styles.buttonText}>
                {mode === 'signin' ? 'Sign in' : 'Create account'}
              </ThemedText>
            </Pressable>
          </View>
        </ScrollView>
      </ThemedView>
    );
  }

  const isEmployer = user.role === 'employer';

  return (
    <ThemedView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.rowBetween}>
          <View>
            <ThemedText type="title">Account</ThemedText>
            <ThemedText style={{ color: mutedColor }}>
              {user.display_name} · {user.role}
              {employerProfile ? ` · ${employerProfile.region}` : ''}
            </ThemedText>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={signOut}
            style={[styles.outlineButton, { borderColor }]}>
            <ThemedText>Sign out</ThemedText>
          </Pressable>
        </View>

        {dataError ? (
          <ThemedText style={{ color: dangerColor }}>{dataError}</ThemedText>
        ) : null}

        {!isEmployer ? (
          <View style={[styles.card, { backgroundColor: cardColor, borderColor }]}>
            <ThemedText type="subtitle">Worker profile</ThemedText>
            {employeeProfile ? (
              <>
                <ThemedText>
                  {employeeProfile.display_name} · {employeeProfile.region} ·{' '}
                  {employeeProfile.area_class}
                </ThemedText>
                <ThemedText style={{ color: mutedColor }}>
                  Monthly wage {formatPeso(employeeProfile.monthly_wage)} ·
                  employee code {employeeProfile.employee_code}
                </ThemedText>
              </>
            ) : (
              <>
                <ThemedText style={{ color: mutedColor }}>
                  This account is not linked to an employer record yet. Enter the
                  employee code your employer gave you.
                </ThemedText>
                <FormField
                  label="Employee code"
                  value={linkCode}
                  onChangeText={setLinkCode}
                  autoCapitalize="none"
                />
                <Pressable
                  accessibilityRole="button"
                  onPress={handleLink}
                  style={[styles.button, { backgroundColor: buttonColor }]}>
                  <ThemedText style={styles.buttonText}>Link account</ThemedText>
                </Pressable>
              </>
            )}
          </View>
        ) : (
          <>
            <View style={[styles.card, { backgroundColor: cardColor, borderColor }]}>
              <ThemedText type="subtitle">Remittance references</ThemedText>
              <ThemedText style={[styles.hint, { color: mutedColor }]}>
                Used for the R8 check on new runs. Empty references produce
                MANUAL_REVIEW rather than a PASS.
              </ThemedText>
              <FormField label="SSS" value={sssRef} onChangeText={setSssRef} autoCapitalize="none" />
              <FormField
                label="PhilHealth"
                value={philhealthRef}
                onChangeText={setPhilhealthRef}
                autoCapitalize="none"
              />
              <FormField
                label="Pag-IBIG"
                value={pagibigRef}
                onChangeText={setPagibigRef}
                autoCapitalize="none"
              />
            </View>

            <View style={[styles.card, { backgroundColor: cardColor, borderColor }]}>
              <ThemedText type="subtitle">Add employee</ThemedText>
              <FormField label="Name" value={newName} onChangeText={setNewName} />
              <ThemedText style={[styles.label, { color: mutedColor }]}>Region</ThemedText>
              <RegionChips region={region} onChange={setRegion} buttonColor={buttonColor} borderColor={borderColor} />
              <ThemedText style={[styles.label, { color: mutedColor }]}>Area class</ThemedText>
              <View style={styles.row}>
                {(['cities', 'other'] as AreaClass[]).map((option) => (
                  <Pressable
                    key={option}
                    accessibilityRole="button"
                    onPress={() => setAreaClass(option)}
                    style={[
                      styles.segment,
                      {
                        borderColor: areaClass === option ? buttonColor : borderColor,
                        backgroundColor:
                          areaClass === option ? buttonColor : 'transparent',
                      },
                    ]}>
                    <ThemedText
                      style={[
                        styles.segmentText,
                        { color: areaClass === option ? '#fff' : undefined },
                      ]}>
                      {option === 'cities' ? 'Cities' : 'Other'}
                    </ThemedText>
                  </Pressable>
                ))}
              </View>
              <FormField
                label="Monthly wage (PHP)"
                value={newWage}
                onChangeText={setNewWage}
                keyboardType="decimal-pad"
              />
              <View style={styles.row}>
                {(['live_out', 'live_in'] as const).map((option) => (
                  <Pressable
                    key={option}
                    accessibilityRole="button"
                    onPress={() => setNewStatus(option)}
                    style={[
                      styles.segment,
                      {
                        borderColor: newStatus === option ? buttonColor : borderColor,
                        backgroundColor:
                          newStatus === option ? buttonColor : 'transparent',
                      },
                    ]}>
                    <ThemedText
                      style={[
                        styles.segmentText,
                        { color: newStatus === option ? '#fff' : undefined },
                      ]}>
                      {option === 'live_out' ? 'Live-out' : 'Live-in'}
                    </ThemedText>
                  </Pressable>
                ))}
              </View>
              <Pressable
                accessibilityRole="button"
                disabled={busyId === -1}
                onPress={handleCreateEmployee}
                style={[
                  styles.button,
                  { backgroundColor: buttonColor, opacity: busyId === -1 ? 0.6 : 1 },
                ]}>
                <ThemedText style={styles.buttonText}>Add employee</ThemedText>
              </Pressable>
            </View>

            <View style={[styles.card, { backgroundColor: cardColor, borderColor }]}>
              <ThemedText type="subtitle">Employees</ThemedText>
              {dataLoading ? <ActivityIndicator /> : null}
              {!dataLoading && employees.length === 0 ? (
                <ThemedText style={{ color: mutedColor }}>No employees yet.</ThemedText>
              ) : null}
              {employees.map((employee) => (
                <View key={employee.id} style={[styles.listRow, { borderColor }]}>
                  <View style={styles.listInfo}>
                    <ThemedText type="defaultSemiBold">{employee.display_name}</ThemedText>
                    <ThemedText style={{ color: mutedColor }}>
                      {employee.employee_code} · {employee.region} ·{' '}
                      {formatPeso(employee.monthly_wage)}
                    </ThemedText>
                    <ThemedText style={{ color: mutedColor }}>
                      {employee.linked_user_id ? 'Account linked' : 'No worker account'}
                    </ThemedText>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    disabled={busyId === employee.id}
                    onPress={() => handleRunPayroll(employee)}
                    style={[
                      styles.smallButton,
                      { backgroundColor: buttonColor, opacity: busyId === employee.id ? 0.6 : 1 },
                    ]}>
                    <ThemedText style={styles.buttonText}>Run payroll</ThemedText>
                  </Pressable>
                </View>
              ))}
            </View>
          </>
        )}

        <View style={[styles.card, { backgroundColor: cardColor, borderColor }]}>
          <ThemedText type="subtitle">Payroll runs</ThemedText>
          {dataLoading ? <ActivityIndicator /> : null}
          {!dataLoading && runs.length === 0 ? (
            <ThemedText style={{ color: mutedColor }}>No payroll runs yet.</ThemedText>
          ) : null}
          {runs.map((run) => {
            const decisionColor =
              run.decision === 'PASS'
                ? successColor
                : run.decision === 'MANUAL_REVIEW'
                  ? warningColor
                  : mutedColor;
            return (
              <Pressable
                key={run.id}
                accessibilityRole="button"
                onPress={() => router.push(`/payslip/${run.id}`)}
                style={[styles.runRow, { borderColor }]}>
                <View style={styles.rowBetween}>
                  <ThemedText type="defaultSemiBold">
                    {run.period_start} to {run.period_end}
                  </ThemedText>
                  <ThemedText style={{ color: decisionColor }}>
                    {run.decision}
                  </ThemedText>
                </View>
                <ThemedText style={{ color: mutedColor }}>
                  Employee #{run.employee_id} · net {formatPeso(run.net_salary)} ·{' '}
                  {run.status}
                </ThemedText>
                <ThemedText style={{ color: mutedColor }}>
                  {run.gate_reason}
                  {typeof run.anomaly_probability === 'number'
                    ? ` · anomaly ${(run.anomaly_probability * 100).toFixed(1)}%`
                    : ''}
                </ThemedText>
                {!run.snapshot.release.executed ? (
                  <ThemedText style={{ color: warningColor }}>
                    Not released on-chain.
                  </ThemedText>
                ) : null}
                <ThemedText style={{ color: buttonColor }}>
                  View payslip
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </ThemedView>
  );
}

function RegionChips({
  region,
  onChange,
  buttonColor,
  borderColor,
}: {
  region: RegionCode;
  onChange: (region: RegionCode) => void;
  buttonColor: string;
  borderColor: string;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      {REGIONS.map((item) => {
        const active = item.code === region;
        return (
          <Pressable
            key={item.code}
            accessibilityRole="button"
            onPress={() => onChange(item.code)}
            style={[
              styles.chip,
              {
                borderColor: active ? buttonColor : borderColor,
                backgroundColor: active ? buttonColor : 'transparent',
              },
            ]}>
            <ThemedText style={[styles.chipText, active ? { color: '#fff' } : undefined]}>
              {item.code}
            </ThemedText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  content: {
    padding: 16,
    gap: 16,
    paddingBottom: 48,
  },
  card: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  segment: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
  },
  label: {
    fontSize: 13,
    marginTop: 4,
  },
  hint: {
    fontSize: 13,
    lineHeight: 19,
  },
  button: {
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  outlineButton: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  smallButton: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignSelf: 'center',
  },
  buttonText: {
    color: '#fff',
    fontWeight: '700',
  },
  listRow: {
    borderTopWidth: 1,
    paddingTop: 8,
    marginTop: 8,
    flexDirection: 'row',
    gap: 8,
  },
  listInfo: {
    flex: 1,
    gap: 2,
  },
  runRow: {
    borderTopWidth: 1,
    paddingTop: 8,
    marginTop: 8,
    gap: 2,
  },
  chips: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
