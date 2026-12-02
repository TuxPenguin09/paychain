import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const root = process.cwd();

function read(...segments: string[]): string {
  return readFileSync(path.join(root, ...segments), 'utf8');
}

function filesUnder(...segments: string[]): string[] {
  const directory = path.join(root, ...segments);
  if (!existsSync(directory)) {
    return [];
  }
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const relative = path.join(...segments, entry.name);
    if (entry.isDirectory()) {
      return filesUnder(relative);
    }
    return /\.(ts|tsx)$/.test(entry.name) ? [relative] : [];
  });
}

test('the tab bar exposes only Home, Payroll, Account, and Wallet', () => {
  const layout = read('app', '(tabs)', '_layout.tsx');
  const names = Array.from(
    layout.matchAll(/<Tabs\.Screen\s+name="([^"]+)"/g),
    (match) => match[1]
  );

  assert.deepEqual(names, ['index', 'payroll', 'account', 'wallet']);
  assert.equal(layout.includes('explore'), false);
  assert.equal(layout.includes('Explore'), false);
});

test('the starter Explore route and unused starter components are gone', () => {
  for (const removed of [
    path.join('app', '(tabs)', 'explore.tsx'),
    path.join('components', 'external-link.tsx'),
    path.join('components', 'hello-wave.tsx'),
    path.join('components', 'parallax-scroll-view.tsx'),
    path.join('components', 'ui', 'collapsible.tsx'),
  ]) {
    assert.equal(existsSync(path.join(root, removed)), false, removed);
  }
});

test('wallet code never depends on an injected browser wallet', () => {
  const files = [
    ...filesUnder('app'),
    ...filesUnder('lib', 'web3'),
  ];
  for (const file of files) {
    const source = read(file);
    assert.equal(source.includes('window.ethereum'), false, file);
    assert.equal(source.includes('ethereum.request'), false, file);
  }
});

test('wallet code does not log secrets or send them to the API', () => {
  const files = [
    ...filesUnder('lib', 'web3'),
    path.join('app', '(tabs)', 'wallet.tsx'),
  ];
  for (const file of files) {
    const source = read(file);
    assert.equal(source.includes('console.log'), false, file);
    assert.equal(source.includes('console.debug'), false, file);
  }

  const api = read('lib', 'api', 'auth.ts');
  const start = api.indexOf('export function upsertMyWallet');
  const end = api.indexOf('export function linkEmployee');
  assert.ok(start >= 0 && end > start);
  const walletRequest = api.slice(start, end);
  assert.equal(/keystore|mnemonic|privateKey/i.test(walletRequest), false);
  assert.equal(walletRequest.includes('address'), true);
});
