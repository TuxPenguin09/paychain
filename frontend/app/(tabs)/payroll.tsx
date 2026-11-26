import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useThemeColor } from '@/hooks/use-theme-color';
import {
  computeSalary,
  validatePayout,
} from '@/lib/api/paychain';
import { ApiError } from '@/lib/api/http';
import {
  REGIONS,
  type AreaClass,
  type AttendanceDay,
  type PayoutValidation,
  type RegionCode,
  type SalaryBreakdown,
} from '@/lib/api/types';

const peso = new Intl.NumberFormat('en-PH', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatPeso(value: number | null | undefined): string {
  return `PHP ${peso.format(Number.isFinite(value ?? NaN) ? (value as number) : 0)}`;
}

function toNumber(value: string): number {
  return Number(value.replace(/,/g, '').trim());
}

function buildAttendance(days: number, hours: number): AttendanceDay[] {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const lastDay = new Date(year, month + 1, 0).getDate();
  const count = Math.max(0, Math.min(Math.trunc(days), lastDay));

  return Array.from({ length: count }, (_, index) => {
    const day = index + 1;
    return {
      date: `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      hours_worked: hours,
      overtime_hours: 0,
    };
  });
}

export default function PayrollScreen() {
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'muted');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const buttonColor = useThemeColor({}, 'button');
  const successColor = useThemeColor({}, 'success');
  const warningColor = useThemeColor({}, 'warning');
  const dangerColor = useThemeColor({}, 'danger');

  const [region, setRegion] = useState<RegionCode>('NCR');
  const [areaClass, setAreaClass] = useState<AreaClass>('cities');
  const [wage, setWage] = useState('7800');
  const [days, setDays] = useState('26');
  const [hours, setHours] = useState('8');
  const [authorizedDeductions, setAuthorizedDeductions] = useState('0');
  const [wallet, setWallet] = useState('');
  const [sssRef, setSssRef] = useState('');
  const [philhealthRef, setPhilhealthRef] = useState('');
  const [pagibigRef, setPagibigRef] = useState('');

  const [salary, setSalary] = useState<SalaryBreakdown | null>(null);
  const [validation, setValidation] = useState<PayoutValidation | null>(null);
  const [computing, setComputing] = useState(false);
  const [validating, setValidating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedRegionName = useMemo(
    () => REGIONS.find((item) => item.code === region)?.name ?? region,
    [region]
  );

  function clearResults() {
    setSalary(null);
    setValidation(null);
    setError(null);
  }

  async function handleCompute() {
    const monthlyWage = toNumber(wage);
    const daysInMonth = toNumber(days);
    const authorized = toNumber(authorizedDeductions);

    if (!Number.isFinite(monthlyWage) || monthlyWage <= 0) {
      setError('Enter a monthly wage greater than zero.');
      return;
    }
    if (!Number.isFinite(daysInMonth) || daysInMonth <= 0) {
      setError('Enter a valid number of paid days.');
      return;
    }

    setComputing(true);
    setError(null);
    setValidation(null);
    try {
      const result = await computeSalary({
        monthly_wage: monthlyWage,
        region,
        area_class: areaClass,
        authorized_deductions: Number.isFinite(authorized) ? authorized : 0,
        days_in_month: Math.trunc(daysInMonth),
      });
      setSalary(result);
    } catch (caught) {
      setSalary(null);
      setError(
        caught instanceof ApiError ? caught.message : 'Unable to compute salary.'
      );
    } finally {
      setComputing(false);
    }
  }

  async function handleValidate() {
    if (!salary) {
      setError('Compute the salary before validating the payout.');
      return;
    }

    const monthlyWage = toNumber(wage);
    const dayCount = Math.trunc(toNumber(days));
    const dailyHours = toNumber(hours);
    const address = wallet.trim();

    if (!address) {
      setError('Enter the worker wallet address for the payout.');
      return;
    }
    if (!Number.isFinite(dayCount) || dayCount <= 0) {
      setError('Enter a valid number of paid days.');
      return;
    }
    if (!Number.isFinite(dailyHours) || dailyHours <= 0) {
      setError('Enter valid working hours per day.');
      return;
    }

    setValidating(true);
    setError(null);
    try {
      const result = await validatePayout({
        monthly_wage: monthlyWage,
        region,
        area_class: areaClass,
        sss_deduction: salary.statutory_deductions.sss.employee_share,
        philhealth_deduction:
          salary.statutory_deductions.philhealth.employee_share,
        pagibig_deduction: salary.statutory_deductions.pagibig.employee_share,
        attendance: {
          days: buildAttendance(dayCount, dailyHours),
          period_days: dayCount,
        },
        submitted_at: new Date().toISOString(),
        remittances: {
          sss: sssRef.trim(),
          philhealth: philhealthRef.trim(),
          pagibig: pagibigRef.trim(),
        },
        to_address: address,
      });
      setValidation(result);
    } catch (caught) {
      setValidation(null);
      setError(
        caught instanceof ApiError ? caught.message : 'Unable to validate payout.'
      );
    } finally {
      setValidating(false);
    }
  }

  const decisionColor =
    validation?.decision === 'PASS'
      ? successColor
      : validation?.decision === 'MANUAL_REVIEW'
        ? warningColor
        : mutedColor;

  return (
    <ThemedView style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        <ThemedText type="title">Payroll</ThemedText>
        <ThemedText style={{ color: mutedColor }}>
          Compute statutory pay and run the R1-R8 plus Naive Bayes gate. This
          screen validates only; it does not move funds.
        </ThemedText>

        <View style={[styles.card, { backgroundColor: cardColor, borderColor }]}>
          <ThemedText type="subtitle">Worker and pay period</ThemedText>

          <ThemedText style={[styles.label, { color: mutedColor }]}>
            Region
          </ThemedText>
          <View style={styles.chips}>
            {REGIONS.map((item) => {
              const active = item.code === region;
              return (
                <Pressable
                  key={item.code}
                  accessibilityRole="button"
                  accessibilityLabel={item.name}
                  onPress={() => {
                    setRegion(item.code);
                    clearResults();
                  }}
                  style={[
                    styles.chip,
                    {
                      borderColor: active ? buttonColor : borderColor,
                      backgroundColor: active ? buttonColor : 'transparent',
                    },
                  ]}>
                  <ThemedText
                    style={[
                      styles.chipText,
                      active ? styles.chipTextActive : { color: textColor },
                    ]}>
                    {item.code}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
          <ThemedText style={[styles.hint, { color: mutedColor }]}>
            {selectedRegionName}
          </ThemedText>

          <ThemedText style={[styles.label, { color: mutedColor }]}>
            Area class (only Eastern Visayas and Zamboanga Peninsula split
            rates)
          </ThemedText>
          <View style={styles.row}>
            {(['cities', 'other'] as AreaClass[]).map((option) => {
              const active = option === areaClass;
              return (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  onPress={() => {
                    setAreaClass(option);
                    clearResults();
                  }}
                  style={[
                    styles.segment,
                    {
                      borderColor: active ? buttonColor : borderColor,
                      backgroundColor: active ? buttonColor : 'transparent',
                    },
                  ]}>
                  <ThemedText
                    style={[
                      styles.chipText,
                      active ? styles.chipTextActive : { color: textColor },
                    ]}>
                    {option === 'cities' ? 'Cities' : 'Other municipalities'}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>

          <Field
            label="Monthly wage (PHP)"
            value={wage}
            onChangeText={(value) => {
              setWage(value);
              clearResults();
            }}
            keyboardType="decimal-pad"
            textColor={textColor}
            mutedColor={mutedColor}
            borderColor={borderColor}
          />

          <View style={styles.row}>
            <Field
              label="Paid days"
              value={days}
              onChangeText={(value) => {
                setDays(value);
                clearResults();
              }}
              keyboardType="number-pad"
              textColor={textColor}
              mutedColor={mutedColor}
              borderColor={borderColor}
              style={styles.half}
            />
            <Field
              label="Hours per day"
              value={hours}
              onChangeText={(value) => {
                setHours(value);
                clearResults();
              }}
              keyboardType="decimal-pad"
              textColor={textColor}
              mutedColor={mutedColor}
              borderColor={borderColor}
              style={styles.half}
            />
          </View>

          <Field
            label="Authorized deductions (PHP, with written consent)"
            value={authorizedDeductions}
            onChangeText={(value) => {
              setAuthorizedDeductions(value);
              clearResults();
            }}
            keyboardType="decimal-pad"
            textColor={textColor}
            mutedColor={mutedColor}
            borderColor={borderColor}
          />

          <Pressable
            accessibilityRole="button"
            disabled={computing}
            onPress={handleCompute}
            style={[
              styles.button,
              { backgroundColor: buttonColor, opacity: computing ? 0.6 : 1 },
            ]}>
            {computing ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <ThemedText style={styles.buttonText}>Compute salary</ThemedText>
            )}
          </Pressable>
        </View>

        {error ? (
          <View style={[styles.card, { backgroundColor: cardColor, borderColor: dangerColor }]}>
            <ThemedText style={{ color: dangerColor }}>{error}</ThemedText>
          </View>
        ) : null}

        {salary ? (
          <View style={[styles.card, { backgroundColor: cardColor, borderColor }]}>
            <ThemedText type="subtitle">Computed pay</ThemedText>
            <View style={styles.rowBetween}>
              <ThemedText style={{ color: mutedColor }}>
                {salary.wage_order} minimum
              </ThemedText>
              <ThemedText type="defaultSemiBold">
                {formatPeso(salary.minimum_wage)}
              </ThemedText>
            </View>
            <ThemedText style={[styles.hint, { color: mutedColor }]}>
              Effective {salary.wage_order_effective_from}
            </ThemedText>

            {salary.below_minimum ? (
              <ThemedText style={[styles.flag, { color: dangerColor }]}>
                Declared wage is below the regional domestic-worker minimum.
              </ThemedText>
            ) : null}

            <View style={[styles.divider, { backgroundColor: borderColor }]} />

            <Row label="Gross wage" value={formatPeso(salary.monthly_wage)} mutedColor={mutedColor} />
            <Row
              label="SSS (employee)"
              value={formatPeso(salary.statutory_deductions.sss.employee_share)}
              mutedColor={mutedColor}
            />
            <Row
              label="PhilHealth (employee)"
              value={formatPeso(
                salary.statutory_deductions.philhealth.employee_share
              )}
              mutedColor={mutedColor}
            />
            <Row
              label="Pag-IBIG (employee)"
              value={formatPeso(salary.statutory_deductions.pagibig.employee_share)}
              mutedColor={mutedColor}
            />
            <Row
              label="Withholding tax"
              value={formatPeso(salary.withholding_tax)}
              mutedColor={mutedColor}
            />
            <Row
              label="Authorized deductions"
              value={formatPeso(salary.authorized_deductions.applied)}
              mutedColor={mutedColor}
            />
            <View style={[styles.divider, { backgroundColor: borderColor }]} />
            <Row
              label="Net salary"
              value={formatPeso(salary.net_salary)}
              mutedColor={mutedColor}
              strong
            />
            <Row
              label="Employer cost"
              value={formatPeso(salary.total_employer_cost)}
              mutedColor={mutedColor}
              strong
            />
            <ThemedText style={[styles.hint, { color: mutedColor }]}>
              Employer contributions: {formatPeso(salary.employer_statutory_contributions)}.
              13th month accrual: {formatPeso(salary.thirteenth_month.monthly_13th)}/month.
              SIL amount is informational only (unused SIL is not convertible to cash).
            </ThemedText>
          </View>
        ) : null}

        {salary ? (
          <View style={[styles.card, { backgroundColor: cardColor, borderColor }]}>
            <ThemedText type="subtitle">Payout gate</ThemedText>
            <ThemedText style={[styles.hint, { color: mutedColor }]}>
              Both R1-R8 and the Naive Bayes classifier must pass. Remittance
              references are required for R8.
            </ThemedText>

            <Field
              label="Worker wallet address"
              value={wallet}
              onChangeText={setWallet}
              autoCapitalize="none"
              placeholder="0x..."
              textColor={textColor}
              mutedColor={mutedColor}
              borderColor={borderColor}
            />
            <Field
              label="SSS remittance reference"
              value={sssRef}
              onChangeText={setSssRef}
              autoCapitalize="none"
              placeholder="e.g. SSS-2026-11"
              textColor={textColor}
              mutedColor={mutedColor}
              borderColor={borderColor}
            />
            <Field
              label="PhilHealth remittance reference"
              value={philhealthRef}
              onChangeText={setPhilhealthRef}
              autoCapitalize="none"
              placeholder="e.g. PH-2026-11"
              textColor={textColor}
              mutedColor={mutedColor}
              borderColor={borderColor}
            />
            <Field
              label="Pag-IBIG remittance reference"
              value={pagibigRef}
              onChangeText={setPagibigRef}
              autoCapitalize="none"
              placeholder="e.g. PI-2026-11"
              textColor={textColor}
              mutedColor={mutedColor}
              borderColor={borderColor}
            />

            <Pressable
              accessibilityRole="button"
              disabled={validating}
              onPress={handleValidate}
              style={[
                styles.button,
                { backgroundColor: buttonColor, opacity: validating ? 0.6 : 1 },
              ]}>
              {validating ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <ThemedText style={styles.buttonText}>Validate payout</ThemedText>
              )}
            </Pressable>
          </View>
        ) : null}

        {validation ? (
          <View style={[styles.card, { backgroundColor: cardColor, borderColor }]}>
            <View style={styles.rowBetween}>
              <ThemedText type="subtitle">Decision</ThemedText>
              <ThemedText
                type="defaultSemiBold"
                style={{ color: decisionColor }}>
                {validation.decision}
              </ThemedText>
            </View>
            <ThemedText style={[styles.hint, { color: mutedColor }]}>
              Reason: {validation.gate.reason}
              {typeof validation.ml_evaluation.anomaly_probability === 'number'
                ? ` | anomaly probability ${(
                    validation.ml_evaluation.anomaly_probability * 100
                  ).toFixed(1)}%`
                : ''}
            </ThemedText>

            {validation.rule_evaluation.rules.map((rule) => (
              <View key={rule.rule} style={styles.ruleRow}>
                <ThemedText
                  type="defaultSemiBold"
                  style={{ color: rule.passed ? successColor : dangerColor }}>
                  {rule.rule} {rule.status}
                </ThemedText>
                <ThemedText style={[styles.ruleDetail, { color: mutedColor }]}>
                  {rule.name}: {rule.detail}
                </ThemedText>
              </View>
            ))}

            {validation.approved ? (
              <ThemedText style={{ color: successColor }}>
                Gate passed. A later escrow release step would still need the
                contract and custody design.
              </ThemedText>
            ) : (
              <ThemedText style={{ color: warningColor }}>
                Not approved automatically. Nothing is transferred.
              </ThemedText>
            )}
          </View>
        ) : null}

        <ThemedText style={[styles.hint, { color: mutedColor }]}>
          Wage data: verified NWPC domestic-worker wage orders as of 2026-11-26.
          Rules are a thesis prototype, not legal advice.
        </ThemedText>
      </ScrollView>
    </ThemedView>
  );
}

function Field({
  label,
  value,
  onChangeText,
  keyboardType,
  autoCapitalize,
  placeholder,
  textColor,
  mutedColor,
  borderColor,
  style,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  keyboardType?: 'default' | 'decimal-pad' | 'number-pad';
  autoCapitalize?: 'none' | 'sentences';
  placeholder?: string;
  textColor: string;
  mutedColor: string;
  borderColor: string;
  style?: object;
}) {
  return (
    <View style={[styles.field, style]}>
      <ThemedText style={[styles.label, { color: mutedColor }]}>
        {label}
      </ThemedText>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        placeholder={placeholder}
        placeholderTextColor={mutedColor}
        style={[styles.input, { color: textColor, borderColor }]}
      />
    </View>
  );
}

function Row({
  label,
  value,
  mutedColor,
  strong,
}: {
  label: string;
  value: string;
  mutedColor: string;
  strong?: boolean;
}) {
  return (
    <View style={styles.rowBetween}>
      <ThemedText style={{ color: mutedColor }}>{label}</ThemedText>
      <ThemedText type={strong ? 'defaultSemiBold' : 'default'}>{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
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
  label: {
    fontSize: 13,
    marginTop: 4,
  },
  hint: {
    fontSize: 13,
    lineHeight: 19,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#fff',
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  segment: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  field: {
    gap: 4,
  },
  half: {
    flex: 1,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  button: {
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  divider: {
    height: 1,
    marginVertical: 4,
  },
  flag: {
    fontWeight: '600',
  },
  ruleRow: {
    gap: 2,
    marginTop: 4,
  },
  ruleDetail: {
    fontSize: 13,
    lineHeight: 18,
  },
});
