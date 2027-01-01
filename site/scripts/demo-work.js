// The work a demo asks of a browser before it says this week's password: a
// worker that demo.js starts after the visitor's press and that ends with
// its answer. It is told [challenge, zero bits, how many numbers], says how
// many it has found after each, and at last the numbers.
//
// solve() is the function of the same name in the demo's own door, in the
// homesm repository (crates/homesm-core/src/demo/door/page.js): the two
// belong together, and a change to one is a change to both.
//
// It finds `count` numbers, each larger than the last, whose SHA-256 with
// the challenge starts with `bits` zero bits. The challenge fills one block
// of SHA-256; a number, in eight hexadecimal digits, stands alone in the
// second.
'use strict';

function solve(challenge, bits, count, found) {
  const K = Int32Array.of(
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2);
  const w = new Int32Array(64);
  const block = (s, out) => {
    for (let i = 16; i < 64; i++) {
      const x = w[i - 15], y = w[i - 2];
      w[i] = w[i - 16] + w[i - 7]
        + ((x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ x >>> 3)
        + ((y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ y >>> 10);
    }
    let a = s[0], b = s[1], c = s[2], d = s[3], e = s[4], f = s[5], g = s[6], h = s[7];
    for (let i = 0; i < 64; i++) {
      const t = h + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + (g ^ e & (f ^ g)) + K[i] + w[i] | 0;
      const u = ((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + (a & b | c & (a | b)) | 0;
      h = g; g = f; f = e; e = d + t | 0; d = c; c = b; b = a; a = t + u | 0;
    }
    out[0] = s[0] + a; out[1] = s[1] + b; out[2] = s[2] + c; out[3] = s[3] + d;
    out[4] = s[4] + e; out[5] = s[5] + f; out[6] = s[6] + g; out[7] = s[7] + h;
  };
  const first = Int32Array.of(0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19);
  const half = new Int32Array(8), out = new Int32Array(8);
  for (let i = 0; i < 64; i++) w[i >> 2] = w[i >> 2] << 8 | challenge.charCodeAt(i);
  block(first, half);
  w.fill(0);
  w[2] = 0x80000000;
  w[15] = 72 * 8;
  const digits = Array.from({ length: 256 }, (_, i) => {
    const s = i.toString(16).padStart(2, '0');
    return s.charCodeAt(0) << 8 | s.charCodeAt(1);
  });
  const numbers = [];
  for (let n = 0; numbers.length < count; n++) {
    w[0] = digits[n >>> 24] << 16 | digits[n >>> 16 & 255];
    w[1] = digits[n >>> 8 & 255] << 16 | digits[n & 255];
    block(half, out);
    if (out[0] >>> 32 - bits === 0) {
      numbers.push(n);
      found(numbers.length);
    }
  }
  return numbers;
}

onmessage = (event) => postMessage(solve(...event.data, (found) => postMessage(found)));
