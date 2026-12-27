import fs from 'node:fs';
import path from 'node:path';
import { BloomFilter } from './bloomFilter.mjs';

export class LSMStorageEngine {
  constructor({ dataDir, memtableLimit = 8, compactThreshold = 3 } = {}) {
    this.dataDir = dataDir;
    this.memtableLimit = memtableLimit;
    this.compactThreshold = compactThreshold;
    this.memtable = new Map();
    this.sstables = [];
    this.seq = 0;
    this.stats = { bloomSkips: 0, diskReads: 0, flushes: 0, compactions: 0 };
    fs.mkdirSync(dataDir, { recursive: true });
  }
  put(key, value) {
    this.memtable.set(key, { value, deleted: false, ts: ++this.seq });
    if (this.memtable.size >= this.memtableLimit) this.flush();
  }
  delete(key) {
    this.memtable.set(key, { value: null, deleted: true, ts: ++this.seq });
    if (this.memtable.size >= this.memtableLimit) this.flush();
  }
  flush() {
    if (this.memtable.size === 0) return;
    const sorted = [...this.memtable.entries()].sort(([a], [b]) => a.localeCompare(b));
    this.memtable.clear();
    const id = ++this.seq;
    const file = path.join(this.dataDir, `sst_${id}.json`);
    const bloom = new BloomFilter(512, 4);
    for (const [k] of sorted) bloom.add(k);
    fs.writeFileSync(file, JSON.stringify(sorted), 'utf8');
    this.sstables.unshift({ id, file, minKey: sorted[0][0], maxKey: sorted[sorted.length - 1][0], bloom, count: sorted.length });
    this.stats.flushes++;
    if (this.sstables.length >= this.compactThreshold) this.compact();
  }
  compact() {
    if (this.sstables.length < 2) return;
    const merged = new Map();
    for (let i = this.sstables.length - 1; i >= 0; i--) {
      const sst = this.sstables[i];
      for (const [k, rec] of JSON.parse(fs.readFileSync(sst.file, 'utf8'))) merged.set(k, rec);
      fs.unlinkSync(sst.file);
    }
    const sorted = [...merged.entries()].filter(([, rec]) => !rec.deleted).sort(([a], [b]) => a.localeCompare(b));
    this.sstables = [];
    if (sorted.length > 0) {
      const id = ++this.seq;
      const file = path.join(this.dataDir, `sst_compacted_${id}.json`);
      const bloom = new BloomFilter(1024, 4);
      for (const [k] of sorted) bloom.add(k);
      fs.writeFileSync(file, JSON.stringify(sorted), 'utf8');
      this.sstables.push({ id, file, minKey: sorted[0][0], maxKey: sorted[sorted.length - 1][0], bloom, count: sorted.length });
    }
    this.stats.compactions++;
  }
  get(key) {
    if (this.memtable.has(key)) {
      const rec = this.memtable.get(key);
      return rec.deleted ? undefined : rec.value;
    }
    for (const sst of this.sstables) {
      if (key < sst.minKey || key > sst.maxKey || !sst.bloom.mightContain(key)) { this.stats.bloomSkips++; continue; }
      this.stats.diskReads++;
      const found = JSON.parse(fs.readFileSync(sst.file, 'utf8')).find(([k]) => k === key);
      if (found) return found[1].deleted ? undefined : found[1].value;
    }
    return undefined;
  }
}
