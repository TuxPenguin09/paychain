import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useThemeColor } from '@/hooks/use-theme-color';

export default function HomeScreen() {
  const router = useRouter();
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const mutedColor = useThemeColor({}, 'muted');
  const warningColor = useThemeColor({}, 'warning');
  const buttonColor = useThemeColor({}, 'button');

  return (
    <ThemedView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="title">PayChain</ThemedText>
        <ThemedText style={{ color: mutedColor }}>
          Transparent payroll records and statutory checks for Filipino
          kasambahay, built on Polygon Amoy.
        </ThemedText>

        <View style={[styles.card, { backgroundColor: cardColor, borderColor }]}>
          <ThemedText type="subtitle">Prototype status</ThemedText>
          <ThemedText style={{ color: warningColor }}>
            Validation only. The smart contract records salary entries but does
            not transfer funds yet.
          </ThemedText>
          <ThemedText style={{ color: mutedColor }}>
            Wage orders are verified NWPC domestic-worker rates as of
            2026-11-26. The rule engine is a thesis prototype, not legal advice.
          </ThemedText>
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/payroll')}
          style={[styles.action, { backgroundColor: buttonColor }]}>
          <ThemedText style={styles.actionText}>Compute payroll</ThemedText>
          <ThemedText style={styles.actionHint}>
            Run R1-R8 and the Naive Bayes payout gate
          </ThemedText>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/wallet')}
          style={[styles.action, { backgroundColor: cardColor, borderColor, borderWidth: 1 }]}>
          <ThemedText type="defaultSemiBold">Connect wallet</ThemedText>
          <ThemedText style={{ color: mutedColor }}>
            MetaMask on web; native wallet support is pending
          </ThemedText>
        </Pressable>

        <View style={[styles.card, { backgroundColor: cardColor, borderColor }]}>
          <ThemedText type="subtitle">What works today</ThemedText>
          <ThemedText style={{ color: mutedColor }}>
            Salary and contribution computation, regional minimum-wage lookup,
            R1-R8 evaluation, the dual-classifier gate, employer/worker
            accounts, and saved payroll runs. Backend tests cover 62 cases.
          </ThemedText>
        </View>
      </ScrollView>
    </ThemedView>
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
  action: {
    borderRadius: 12,
    padding: 16,
    gap: 4,
  },
  actionText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  actionHint: {
    color: '#EAF6FA',
    fontSize: 13,
  },
});
