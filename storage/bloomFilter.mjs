export class BloomFilter {
  constructor(sizeBits = 256, hashes = 3) {
    this.sizeBits = sizeBits;
    this.hashes = hashes;
    this.bits = new Uint8Array(Math.ceil(sizeBits / 8));
  }
  _hash(str, seed) {
    let h = 2166136261 ^ seed;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0) % this.sizeBits;
  }
  add(key) {
    for (let s = 0; s < this.hashes; s++) {
      const bit = this._hash(key, s + 1);
      this.bits[bit >> 3] |= 1 << (bit & 7);
    }
  }
  mightContain(key) {
    for (let s = 0; s < this.hashes; s++) {
      const bit = this._hash(key, s + 1);
      if ((this.bits[bit >> 3] & (1 << (bit & 7))) === 0) return false;
    }
    return true;
  }
}
