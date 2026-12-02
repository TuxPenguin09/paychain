import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from 'react-native';

import { FormField } from '@/components/form-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useThemeColor } from '@/hooks/use-theme-color';
import { MIN_WALLET_PASSWORD_LENGTH } from '@/lib/web3/keystore';
import { toWalletMessage } from '@/lib/web3/network';
import { useWallet } from '@/lib/web3/provider';

type SetupPanel = 'create' | 'restore' | 'import';

function shortenAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

function Banner({
  tone,
  children,
}: {
  tone: 'success' | 'warning' | 'danger';
  children: React.ReactNode;
}) {
  const cardColor = useThemeColor({}, 'card');
  const successColor = useThemeColor({}, 'success');
  const warningColor = useThemeColor({}, 'warning');
  const dangerColor = useThemeColor({}, 'danger');
  const color =
    tone === 'success' ? successColor : tone === 'warning' ? warningColor : dangerColor;

  return (
    <View
      style={[
        styles.banner,
        { backgroundColor: cardColor, borderLeftColor: color },
      ]}>
      <ThemedText style={[styles.bannerText, { color }]}>{children}</ThemedText>
    </View>
  );
}

function Badge({
  tone,
  children,
}: {
  tone: 'success' | 'warning' | 'muted';
  children: React.ReactNode;
}) {
  const successColor = useThemeColor({}, 'success');
  const warningColor = useThemeColor({}, 'warning');
  const mutedColor = useThemeColor({}, 'muted');
  const color =
    tone === 'success' ? successColor : tone === 'warning' ? warningColor : mutedColor;

  return (
    <View style={[styles.badge, { borderColor: color }]}>
      <ThemedText style={[styles.badgeText, { color }]}>{children}</ThemedText>
    </View>
  );
}

function WalletButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
}) {
  const buttonColor = useThemeColor({}, 'button');
  const onButtonColor = useThemeColor({}, 'onButton');
  const borderColor = useThemeColor({}, 'border');
  const dangerColor = useThemeColor({}, 'danger');
  const textColor = useThemeColor({}, 'text');

  const isPrimary = variant === 'primary';
  const color =
    variant === 'danger' ? dangerColor : isPrimary ? onButtonColor : textColor;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: isPrimary ? buttonColor : 'transparent',
          borderColor: variant === 'danger' ? dangerColor : borderColor,
          opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
        },
      ]}>
      <ThemedText style={[styles.buttonText, { color }]}>{label}</ThemedText>
    </Pressable>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  const mutedColor = useThemeColor({}, 'muted');

  return (
    <View style={styles.infoRow}>
      <ThemedText style={[styles.infoLabel, { color: mutedColor }]}>
        {label}
      </ThemedText>
      <ThemedText style={styles.infoValue} selectable>
        {value}
      </ThemedText>
    </View>
  );
}

function SetupCard({
  mode,
  createWallet,
  restoreWallet,
  importKeystore,
  onCreated,
  onNotice,
  onError,
}: {
  mode: 'missing' | 'recovery';
  createWallet: (password: string) => Promise<{ address: string; mnemonic: string }>;
  restoreWallet: (
    phrase: string,
    password: string
  ) => Promise<{ address: string }>;
  importKeystore: (
    rawKeystore: string,
    currentPassword: string,
    newPassword: string
  ) => Promise<{ address: string }>;
  onCreated: (mnemonic: string) => void;
  onNotice: (text: string) => void;
  onError: (text: string | null) => void;
}) {
  const borderColor = useThemeColor({}, 'border');
  const buttonColor = useThemeColor({}, 'button');
  const mutedColor = useThemeColor({}, 'muted');

  const [panel, setPanel] = useState<SetupPanel>('create');
  const [busy, setBusy] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [phrase, setPhrase] = useState('');
  const [importText, setImportText] = useState('');
  const [importCurrent, setImportCurrent] = useState('');
  const [importNew, setImportNew] = useState('');
  const [importConfirm, setImportConfirm] = useState('');

  const resetFields = () => {
    setPassword('');
    setConfirm('');
    setPhrase('');
    setImportText('');
    setImportCurrent('');
    setImportNew('');
    setImportConfirm('');
  };

  const selectPanel = (next: SetupPanel) => {
    setPanel(next);
    resetFields();
    onError(null);
  };

  const handleCreate = async () => {
    if (busy) {
      return;
    }
    if (password !== confirm) {
      onError('The wallet passwords do not match.');
      return;
    }
    onError(null);
    setBusy('Creating your encrypted wallet…');
    try {
      const created = await createWallet(password);
      resetFields();
      onCreated(created.mnemonic);
    } catch (caught) {
      onError(toWalletMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const handleRestore = async () => {
    if (busy) {
      return;
    }
    if (!phrase.trim()) {
      onError('Enter your 12, 15, 18, 21, or 24-word recovery phrase.');
      return;
    }
    if (password !== confirm) {
      onError('The wallet passwords do not match.');
      return;
    }
    onError(null);
    setBusy('Restoring your wallet…');
    try {
      const restored = await restoreWallet(phrase, password);
      resetFields();
      onNotice(`Wallet ${shortenAddress(restored.address)} restored and unlocked.`);
    } catch (caught) {
      onError(toWalletMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const handleImport = async () => {
    if (busy) {
      return;
    }
    if (!importText.trim()) {
      onError('Paste the encrypted PayChain backup JSON.');
      return;
    }
    if (importNew !== importConfirm) {
      onError('The new wallet passwords do not match.');
      return;
    }
    onError(null);
    setBusy('Importing your encrypted backup…');
    try {
      const imported = await importKeystore(
        importText,
        importCurrent,
        importNew
      );
      resetFields();
      onNotice(
        `Wallet ${shortenAddress(imported.address)} imported and encrypted with your new password.`
      );
    } catch (caught) {
      onError(toWalletMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={styles.form}>
      {mode === 'recovery' ? (
        <Banner tone="warning">
          Restoring or importing a different wallet replaces the encrypted
          wallet saved for this account on this device. Make sure you have a
          backup of the current wallet first.
        </Banner>
      ) : null}

      <View style={styles.segmentedRow}>
        {(
          [
            ['create', 'Create'],
            ['restore', 'Recovery phrase'],
            ['import', 'Backup file'],
          ] as const
        ).map(([value, label]) => {
          const selected = panel === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => selectPanel(value)}
              style={[
                styles.segment,
                {
                  backgroundColor: selected ? buttonColor : 'transparent',
                  borderColor,
                },
              ]}>
              <ThemedText
                style={[
                  styles.segmentText,
                  { color: selected ? '#FFFFFF' : undefined },
                ]}>
                {label}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>

      {panel === 'create' ? (
        <>
          <ThemedText style={[styles.formHelp, { color: mutedColor }]}>
            PayChain creates a new wallet on this device and encrypts it with
            your password. Only the public address is shared with the PayChain
            API. The recovery phrase is shown once and never stored.
          </ThemedText>
          <FormField
            label={`Wallet password (at least ${MIN_WALLET_PASSWORD_LENGTH} characters)`}
            value={password}
            onChangeText={setPassword}
            placeholder="Choose a strong password"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          <FormField
            label="Confirm wallet password"
            value={confirm}
            onChangeText={setConfirm}
            placeholder="Repeat the password"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          <ThemedText style={[styles.footnote, { color: mutedColor }]}>
            This password cannot be reset. If you forget it, restore the wallet
            with your recovery phrase or encrypted backup.
          </ThemedText>
          <WalletButton
            label={busy ?? 'Create encrypted wallet'}
            onPress={() => void handleCreate()}
            disabled={busy !== null}
          />
        </>
      ) : null}

      {panel === 'restore' ? (
        <>
          <ThemedText style={[styles.formHelp, { color: mutedColor }]}>
            Restore an existing PayChain wallet from its recovery phrase.
          </ThemedText>
          <FormField
            label="Recovery phrase"
            value={phrase}
            onChangeText={setPhrase}
            placeholder="word1 word2 word3 …"
            multiline
            numberOfLines={4}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <FormField
            label={`New wallet password (at least ${MIN_WALLET_PASSWORD_LENGTH} characters)`}
            value={password}
            onChangeText={setPassword}
            placeholder="Encrypt the restored wallet"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          <FormField
            label="Confirm new wallet password"
            value={confirm}
            onChangeText={setConfirm}
            placeholder="Repeat the password"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          <WalletButton
            label={busy ?? 'Restore wallet'}
            onPress={() => void handleRestore()}
            disabled={busy !== null}
          />
        </>
      ) : null}

      {panel === 'import' ? (
        <>
          <ThemedText style={[styles.formHelp, { color: mutedColor }]}>
            Import an encrypted Ethereum/PayChain keystore JSON file. You need
            the password that was used when that backup was created.
          </ThemedText>
          <FormField
            label="Encrypted backup JSON"
            value={importText}
            onChangeText={setImportText}
            placeholder='{"version":3,"address":"…"}'
            multiline
            numberOfLines={5}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <FormField
            label="Password for the backup"
            value={importCurrent}
            onChangeText={setImportCurrent}
            placeholder="Original backup password"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          <FormField
            label={`New wallet password (at least ${MIN_WALLET_PASSWORD_LENGTH} characters)`}
            value={importNew}
            onChangeText={setImportNew}
            placeholder="Encrypt this device's copy"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          <FormField
            label="Confirm new wallet password"
            value={importConfirm}
            onChangeText={setImportConfirm}
            placeholder="Repeat the new password"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          <WalletButton
            label={busy ?? 'Import encrypted backup'}
            onPress={() => void handleImport()}
            disabled={busy !== null}
          />
        </>
      ) : null}
    </View>
  );
}

function UnlockForm({
  onUnlock,
  onNotice,
  onError,
  recovery,
}: {
  onUnlock: (password: string) => Promise<void>;
  onNotice: (text: string) => void;
  onError: (text: string | null) => void;
  recovery: React.ReactNode;
}) {
  const buttonColor = useThemeColor({}, 'button');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false);

  const handleUnlock = async () => {
    if (busy) {
      return;
    }
    if (!password) {
      onError('Enter your wallet password.');
      return;
    }
    onError(null);
    setBusy(true);
    try {
      await onUnlock(password);
      setPassword('');
      onNotice('Wallet unlocked for this session.');
    } catch (caught) {
      onError(toWalletMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.form}>
      <FormField
        label="Wallet password"
        value={password}
        onChangeText={setPassword}
        placeholder="Enter your wallet password"
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
      />
      <WalletButton
        label={busy ? 'Unlocking your wallet…' : 'Unlock wallet'}
        onPress={() => void handleUnlock()}
        disabled={busy}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: recoveryOpen }}
        onPress={() => {
          setRecoveryOpen((open) => !open);
          onError(null);
        }}
        style={({ pressed }) => [styles.linkButton, { opacity: pressed ? 0.6 : 1 }]}>
        <ThemedText style={[styles.linkText, { color: buttonColor }]}>
          {recoveryOpen
            ? 'Hide recovery options'
            : 'Forgot your password? Restore or replace this wallet'}
        </ThemedText>
      </Pressable>
      {recoveryOpen ? recovery : null}
    </View>
  );
}

export default function WalletScreen() {
  const router = useRouter();
  const {
    status,
    address,
    balance,
    balanceLoading,
    networkVerified,
    loading,
    error,
    associationError,
    network,
    contractAddress,
    contractConfigured,
    createWallet,
    restoreWallet,
    importKeystore,
    unlock,
    lock,
    refreshBalance,
    exportKeystore,
    clearError,
  } = useWallet();

  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const mutedColor = useThemeColor({}, 'muted');
  const buttonColor = useThemeColor({}, 'button');

  const [busy, setBusy] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [backupMnemonic, setBackupMnemonic] = useState<string | null>(null);
  const [mnemonicVisible, setMnemonicVisible] = useState(false);

  const run = useCallback(
    async (label: string, action: () => Promise<void>) => {
      setFormError(null);
      setNotice(null);
      setBusy(label);
      try {
        await action();
      } catch (caught) {
        setFormError(toWalletMessage(caught));
      } finally {
        setBusy(null);
      }
    },
    []
  );

  const handleCreated = (mnemonic: string) => {
    setFormError(null);
    setNotice(null);
    setMnemonicVisible(false);
    setBackupMnemonic(mnemonic);
  };

  const handleCopy = async (value: string, label: string) => {
    try {
      await Clipboard.setStringAsync(value);
      setNotice(`${label} copied to the clipboard.`);
      setFormError(null);
    } catch {
      setFormError('Could not copy to the clipboard on this device.');
    }
  };

  const handleBackup = () => {
    if (!address || busy) {
      return;
    }
    void run('Preparing your encrypted backup…', async () => {
      const keystore = await exportKeystore();
      if (Platform.OS === 'web') {
        const blob = new Blob([keystore], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `paychain-wallet-${address.slice(2, 10)}.json`;
        anchor.click();
        URL.revokeObjectURL(url);
        setNotice(
          'Encrypted backup downloaded. Keep it with your wallet password.'
        );
        return;
      }

      await Share.share({
        title: 'PayChain encrypted wallet backup',
        message: keystore,
      });
      setNotice('Encrypted backup shared. Keep it with your wallet password.');
    });
  };

  const handleExplorer = () => {
    if (!address) {
      return;
    }
    void Linking.openURL(
      `${network.blockExplorerUrl}/address/${address}`
    ).catch(() => {
      setFormError('Could not open the Polygon Amoy explorer.');
    });
  };

  const handleRefresh = () => {
    if (busy) {
      return;
    }
    void run('Refreshing the MATIC balance…', async () => {
      await refreshBalance();
    });
  };

  const handleLock = () => {
    lock();
    setNotice('Wallet locked. Enter your password to unlock it again.');
  };

  const handleSavedPhrase = () => {
    setBackupMnemonic(null);
    setMnemonicVisible(false);
    setNotice('Recovery phrase hidden. Keep your written copy somewhere safe.');
  };

  const setupCard = (mode: 'missing' | 'recovery') => (
    <SetupCard
      mode={mode}
      createWallet={createWallet}
      restoreWallet={restoreWallet}
      importKeystore={importKeystore}
      onCreated={handleCreated}
      onNotice={setNotice}
      onError={setFormError}
    />
  );

  const renderAddress = (value: string) => (
    <View style={[styles.addressBox, { borderColor }]}>
      <ThemedText style={styles.addressText} selectable>
        {value}
      </ThemedText>
      <Pressable
        accessibilityRole="button"
        onPress={() => void handleCopy(value, 'Wallet address')}
        style={({ pressed }) => [styles.copyButton, { opacity: pressed ? 0.6 : 1 }]}>
        <ThemedText style={[styles.copyButtonText, { color: buttonColor }]}>
          Copy
        </ThemedText>
      </Pressable>
    </View>
  );

  const renderBalance = () => (
    <View style={styles.balanceRow}>
      <View>
        <ThemedText style={[styles.balanceLabel, { color: mutedColor }]}>
          MATIC balance
        </ThemedText>
        <View style={styles.balanceValueRow}>
          <ThemedText type="subtitle" style={styles.balanceValue}>
            {balance}
          </ThemedText>
          <ThemedText style={[styles.balanceUnit, { color: mutedColor }]}>
            MATIC
          </ThemedText>
          {balanceLoading ? (
            <ActivityIndicator size="small" color={buttonColor} />
          ) : null}
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={handleRefresh}
        style={({ pressed }) => [styles.refreshButton, { opacity: pressed ? 0.6 : 1 }]}>
        <ThemedText style={[styles.refreshText, { color: buttonColor }]}>
          Refresh
        </ThemedText>
      </Pressable>
    </View>
  );

  const renderNetwork = () => (
    <View style={[styles.section, { borderTopColor: borderColor }]}>
      <View style={styles.networkHeader}>
        <ThemedText type="defaultSemiBold">Network</ThemedText>
        {networkVerified ? (
          <Badge tone="success">RPC verified</Badge>
        ) : (
          <Badge tone="muted">Not verified</Badge>
        )}
      </View>
      <InfoRow label="Network" value={network.name} />
      <InfoRow label="Chain ID" value={String(network.chainId)} />
      <InfoRow label="RPC" value={network.rpcUrl} />
      <InfoRow
        label="Salary ledger contract"
        value={contractConfigured && contractAddress ? contractAddress : 'Not configured'}
      />
      <Pressable
        accessibilityRole="button"
        onPress={handleExplorer}
        style={({ pressed }) => [styles.linkButton, { opacity: pressed ? 0.6 : 1 }]}>
        <ThemedText style={[styles.linkText, { color: buttonColor }]}>
          View this address on Polygonscan
        </ThemedText>
      </Pressable>
      <ThemedText style={[styles.footnote, { color: mutedColor }]}>
        {network.currency} is used for testnet fees only. PayChain salary records
        do not move MATIC automatically.
      </ThemedText>
    </View>
  );

  const renderWalletDetails = (unlocked: boolean) => {
    if (!address) {
      return null;
    }

    return (
      <View style={[styles.card, { backgroundColor: cardColor, borderColor }]}>
        <View style={styles.cardHeader}>
          <ThemedText type="subtitle">
            {unlocked ? 'Unlocked wallet' : 'Wallet locked'}
          </ThemedText>
          {unlocked ? (
            <Badge tone="success">Unlocked</Badge>
          ) : (
            <Badge tone="warning">Locked</Badge>
          )}
        </View>
        <ThemedText style={[styles.addressLabel, { color: mutedColor }]}>
          Internal PayChain address
        </ThemedText>
        {renderAddress(address)}
        {renderBalance()}
        {renderNetwork()}

        {unlocked ? (
          <View style={styles.actions}>
            <WalletButton label="Encrypted backup" onPress={handleBackup} />
            <WalletButton label="Lock wallet" onPress={handleLock} variant="secondary" />
          </View>
        ) : (
          <UnlockForm
            onUnlock={unlock}
            onNotice={setNotice}
            onError={setFormError}
            recovery={setupCard('recovery')}
          />
        )}
      </View>
    );
  };

  return (
    <ThemedView style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <ThemedText type="title">Wallet</ThemedText>
          <ThemedText style={[styles.subtitle, { color: mutedColor }]}>
            A self-custodial PayChain wallet encrypted on this device. No
            browser extension or external wallet is required.
          </ThemedText>
        </View>

        {notice ? <Banner tone="success">{notice}</Banner> : null}
        {error ? <Banner tone="danger">{error}</Banner> : null}
        {formError ? <Banner tone="danger">{formError}</Banner> : null}
        {associationError ? (
          <Banner tone="warning">
            The wallet is safe on this device, but its public address could not
            be linked to your PayChain account: {associationError}
          </Banner>
        ) : null}

        {backupMnemonic ? (
          <View style={[styles.card, { backgroundColor: cardColor, borderColor }]}>
            <View style={styles.cardHeader}>
              <ThemedText type="subtitle">Save your recovery phrase</ThemedText>
              <Badge tone="warning">Shown once</Badge>
            </View>
            <ThemedText style={[styles.formHelp, { color: mutedColor }]}>
              These words are the only way to recover this wallet if you forget
              the password or lose this device. Write them down in order and keep
              them offline. Never share them with anyone, including support.
            </ThemedText>

            {mnemonicVisible ? (
              <View style={[styles.mnemonicGrid, { borderColor }]}>
                {backupMnemonic.split(' ').map((word, index) => (
                  <View key={`${word}-${index}`} style={styles.mnemonicWord}>
                    <ThemedText style={[styles.mnemonicIndex, { color: mutedColor }]}>
                      {index + 1}
                    </ThemedText>
                    <ThemedText style={styles.mnemonicText}>{word}</ThemedText>
                  </View>
                ))}
              </View>
            ) : (
              <View style={[styles.hiddenMnemonic, { borderColor }]}>
                <ThemedText style={[styles.formHelp, { color: mutedColor }]}>
                  The phrase is hidden so it is not captured by someone looking
                  at your screen.
                </ThemedText>
              </View>
            )}

            <View style={styles.actions}>
              <WalletButton
                label={mnemonicVisible ? 'Hide phrase' : 'Reveal phrase'}
                onPress={() => setMnemonicVisible((visible) => !visible)}
                variant="secondary"
              />
              {mnemonicVisible ? (
                <WalletButton
                  label="Copy phrase"
                  onPress={() => void handleCopy(backupMnemonic, 'Recovery phrase')}
                  variant="secondary"
                />
              ) : null}
            </View>
            {mnemonicVisible ? (
              <ThemedText style={[styles.footnote, { color: mutedColor }]}>
                Copying places the phrase on the system clipboard. Clear the
                clipboard after you finish writing it down.
              </ThemedText>
            ) : null}

            <WalletButton label="I saved my recovery phrase" onPress={handleSavedPhrase} />
          </View>
        ) : null}

        {!backupMnemonic && loading ? (
          <View style={[styles.card, styles.centered, { backgroundColor: cardColor, borderColor }]}>
            <ActivityIndicator size="large" color={buttonColor} />
            <ThemedText style={{ color: mutedColor }}>Loading your wallet…</ThemedText>
          </View>
        ) : null}

        {!backupMnemonic && !loading && status === 'auth-required' ? (
          <View style={[styles.card, { backgroundColor: cardColor, borderColor }]}>
            <ThemedText type="subtitle">Sign in to use your wallet</ThemedText>
            <ThemedText style={[styles.formHelp, { color: mutedColor }]}>
              The internal wallet is tied to your PayChain account so one
              account cannot see another account&apos;s wallet. Sign in, then
              create or restore a wallet on this device.
            </ThemedText>
            <WalletButton label="Go to Account" onPress={() => router.push('/account')} />
          </View>
        ) : null}

        {!backupMnemonic && !loading && (status === 'missing' || status === 'error') ? (
          <View style={[styles.card, { backgroundColor: cardColor, borderColor }]}>
            <ThemedText type="subtitle">Set up your internal wallet</ThemedText>
            <ThemedText style={[styles.formHelp, { color: mutedColor }]}>
              Create a new wallet, restore it from a recovery phrase, or import
              an encrypted backup. Private keys and recovery phrases never leave
              this device.
            </ThemedText>
            {status === 'error' ? (
              <Banner tone="warning">
                The saved wallet could not be read. You can restore it from a
                recovery phrase or encrypted backup.
                {error ? ` ${error}` : ''}
              </Banner>
            ) : null}
            {setupCard('missing')}
          </View>
        ) : null}

        {!backupMnemonic && !loading && status === 'locked'
          ? renderWalletDetails(false)
          : null}
        {!backupMnemonic && !loading && status === 'unlocked'
          ? renderWalletDetails(true)
          : null}

        {!backupMnemonic && status === 'error' ? (
          <Pressable
            accessibilityRole="button"
            onPress={clearError}
            style={({ pressed }) => [styles.linkButton, { opacity: pressed ? 0.6 : 1 }]}>
            <ThemedText style={[styles.linkText, { color: buttonColor }]}>
              Dismiss the wallet error
            </ThemedText>
          </Pressable>
        ) : null}

        <ThemedText style={[styles.securityNote, { color: mutedColor }]}>
          PayChain never asks for your recovery phrase or private key through
          the API. Anyone who has either one can control this wallet.
        </ThemedText>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingTop: 60,
    paddingBottom: 40,
    gap: 16,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    gap: 6,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
    gap: 14,
  },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 180,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap',
  },
  addressLabel: {
    fontSize: 13,
  },
  addressBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  addressText: {
    flex: 1,
    fontFamily: 'monospace',
    fontSize: 13,
    lineHeight: 19,
  },
  copyButton: {
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  copyButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  balanceLabel: {
    fontSize: 13,
  },
  balanceValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  balanceValue: {
    fontSize: 26,
  },
  balanceUnit: {
    fontSize: 14,
    marginTop: 6,
  },
  refreshButton: {
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  refreshText: {
    fontSize: 14,
    fontWeight: '600',
  },
  section: {
    borderTopWidth: 1,
    paddingTop: 14,
    gap: 8,
  },
  networkHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 16,
    paddingVertical: 2,
  },
  infoLabel: {
    fontSize: 13,
  },
  infoValue: {
    fontSize: 13,
    flexShrink: 1,
    textAlign: 'right',
  },
  linkButton: {
    paddingVertical: 6,
  },
  linkText: {
    fontSize: 14,
    fontWeight: '600',
  },
  footnote: {
    fontSize: 12,
    lineHeight: 17,
  },
  form: {
    gap: 10,
  },
  formHelp: {
    fontSize: 14,
    lineHeight: 20,
  },
  segmentedRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  segment: {
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
  },
  actions: {
    gap: 10,
  },
  button: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '600',
  },
  badge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 3,
    paddingHorizontal: 9,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  banner: {
    borderLeftWidth: 4,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  bannerText: {
    fontSize: 13,
    lineHeight: 19,
  },
  mnemonicGrid: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  mnemonicWord: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    width: '46%',
    paddingVertical: 2,
  },
  mnemonicIndex: {
    fontSize: 11,
    minWidth: 18,
  },
  mnemonicText: {
    fontFamily: 'monospace',
    fontSize: 14,
  },
  hiddenMnemonic: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
  },
  securityNote: {
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
});
