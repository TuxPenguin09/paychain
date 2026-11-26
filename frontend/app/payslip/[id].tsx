import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useThemeColor } from '@/hooks/use-theme-color';
import { getPayrollRun } from '@/lib/api/auth';
import type { PayrollRunRecord } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/provider';

const peso = new Intl.NumberFormat('en-PH', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatPeso(value: number | undefined): string {
  return `PHP ${peso.format(Number.isFinite(value) ? (value as number) : 0)}`;
}

export default function PayslipScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token } = useAuth();

  const mutedColor = useThemeColor({}, 'muted');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const successColor = useThemeColor({}, 'success');
  const warningColor = useThemeColor({}, 'warning');
  const dangerColor = useThemeColor({}, 'danger');

  const [run, setRun] = useState<PayrollRunRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (!token || !id) {
        setLoading(false);
        return;
      }
      try {
        const response = await getPayrollRun(token, Number(id));
        if (!cancelled) {
          setRun(response.payroll_run);
        }
      } catch (caught) {
        if (!cancelled) {
          setError(
            caught instanceof Error ? caught.message : 'Unable to load payslip.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [id, token]);

  if (loading) {
    return (
      <ThemedView style={styles.center}>
        <Stack.Screen options={{ title: 'Payslip' }} />
        <ActivityIndicator />
      </ThemedView>
    );
  }

  if (error || !run) {
    return (
      <ThemedView style={styles.center}>
        <Stack.Screen options={{ title: 'Payslip' }} />
        <ThemedText style={{ color: dangerColor }}>
          {error ?? 'Payslip not found.'}
        </ThemedText>
      </ThemedView>
    );
  }

  const salary = run.snapshot.salary;
  const employee = run.snapshot.employee;
  const decisionColor =
    run.decision === 'PASS'
      ? successColor
      : run.decision === 'MANUAL_REVIEW'
        ? warningColor
        : mutedColor;

  return (
    <ThemedView style={styles.screen}>
      <Stack.Screen options={{ title: 'Payslip' }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View>
          <ThemedText type="title">Payslip</ThemedText>
          <ThemedText style={{ color: mutedColor }}>
            {employee.display_name} · {employee.region} ·{' '}
            {employee.employment_status}
          </ThemedText>
          <ThemedText style={{ color: mutedColor }}>
            {run.period_start} to {run.period_end} · {run.days_in_period} days
          </ThemedText>
        </View>

        <View style={[styles.card, { backgroundColor: cardColor, borderColor }]}>
          <View style={styles.rowBetween}>
            <ThemedText type="subtitle">Decision</ThemedText>
            <ThemedText style={{ color: decisionColor }}>{run.decision}</ThemedText>
          </View>
          <ThemedText style={{ color: mutedColor }}>
            {run.gate_reason}
            {typeof run.anomaly_probability === 'number'
              ? ` · anomaly ${(run.anomaly_probability * 100).toFixed(1)}%`
              : ''}
          </ThemedText>
          <ThemedText style={{ color: warningColor }}>
            Not released on-chain. This payslip is a payroll validation record,
            not proof of payment.
          </ThemedText>
        </View>

        <View style={[styles.card, { backgroundColor: cardColor, borderColor }]}>
          <ThemedText type="subtitle">Earnings</ThemedText>
          <Row label="Monthly wage" value={formatPeso(salary.monthly_wage)} mutedColor={mutedColor} />
          <Row label="Daily rate" value={formatPeso(salary.daily_rate)} mutedColor={mutedColor} />
          <Row
            label="13th month accrual"
            value={`${formatPeso(salary.thirteenth_month.monthly_13th)}/month`}
            mutedColor={mutedColor}
          />
        </View>

        <View style={[styles.card, { backgroundColor: cardColor, borderColor }]}>
          <ThemedText type="subtitle">Deductions</ThemedText>
          <Row
            label="SSS (employee)"
            value={formatPeso(salary.statutory_deductions.sss.employee_share)}
            mutedColor={mutedColor}
          />
          <Row
            label="PhilHealth (employee)"
            value={formatPeso(salary.statutory_deductions.philhealth.employee_share)}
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
            label="Total deductions"
            value={formatPeso(salary.total_employee_deductions)}
            mutedColor={mutedColor}
            strong
          />
          <Row
            label="Net salary"
            value={formatPeso(salary.net_salary)}
            mutedColor={mutedColor}
            strong
          />
        </View>

        <View style={[styles.card, { backgroundColor: cardColor, borderColor }]}>
          <ThemedText type="subtitle">Compliance</ThemedText>
          <ThemedText style={{ color: mutedColor }}>
            {salary.wage_order} · effective {salary.wage_order_effective_from}
          </ThemedText>
          {run.snapshot.rule_evaluation.rules.map((rule) => (
            <View key={rule.rule} style={styles.ruleRow}>
              <ThemedText
                type="defaultSemiBold"
                style={{ color: rule.passed ? successColor : dangerColor }}>
                {rule.rule} {rule.status}
              </ThemedText>
              <ThemedText style={{ color: mutedColor }}>
                {rule.name}: {rule.detail}
              </ThemedText>
            </View>
          ))}
        </View>

        <ThemedText style={{ color: mutedColor }}>
          Statutory rules are a thesis prototype, not legal advice.
        </ThemedText>
      </ScrollView>
    </ThemedView>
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
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
  ruleRow: {
    gap: 2,
    marginTop: 4,
  },
});
