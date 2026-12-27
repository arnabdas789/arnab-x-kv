import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { LSMStorageEngine } from '../storage/lsmEngine.mjs';

test('LSMStorageEngine flushes MemTables to SSTables, skips misses via BloomFilter, and compacts tombstones', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arnab-kv-'));
  const kv = new LSMStorageEngine({ dataDir: dir, memtableLimit: 4, compactThreshold: 3 });
  for (let i = 0; i < 10; i++) kv.put(`user:${i}`, { score: i * 10 });
  kv.put('user:2', { score: 999 });
  kv.delete('user:5');
  kv.flush();
  assert.deepEqual(kv.get('user:2'), { score: 999 });
  assert.equal(kv.get('user:5'), undefined);
  assert.equal(kv.get('nonexistent:key'), undefined);
  assert.ok(kv.stats.bloomSkips >= 1);
  assert.ok(kv.stats.compactions >= 1);
  fs.rmSync(dir, { recursive: true, force: true });
});
