// Keccak-256: Ethereum's hash function.
//
// This is the "original" Keccak, NOT the NIST-standardized SHA-3.
// Ethereum adopted Keccak before NIST finalized the standard, so the two
// differ in padding: Keccak uses 0x01, SHA-3 uses 0x06. The sponge
// construction, permutation, and constants are identical.
//
// Parameters: rate = 136 bytes (1088 bits), capacity = 64 bytes (512 bits),
// output = 32 bytes (256 bits). State is a 5x5 matrix of 64-bit lanes.

/** 64-bit mask for lane arithmetic. */
const MASK_64 = 0xFFFFFFFFFFFFFFFFn;

/** Rotate a 64-bit lane left by n bits. */
const rotateLeft = (x: bigint, n: bigint) =>
  ((x << n) | (x >> (64n - n))) & MASK_64;

/** Round constants for the iota step (one per round, 24 total). */
const ROUND_CONSTANTS = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808An,
  0x8000000080008000n, 0x000000000000808Bn, 0x0000000080000001n,
  0x8000000080008081n, 0x8000000000008009n, 0x000000000000008An,
  0x0000000000000088n, 0x0000000080008009n, 0x000000008000000An,
  0x000000008000808Bn, 0x800000000000008Bn, 0x8000000000008089n,
  0x8000000000008003n, 0x8000000000008002n, 0x8000000000000080n,
  0x000000000000800An, 0x800000008000000An, 0x8000000080008081n,
  0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];

/** Pi step permutation indices: maps lane positions for diffusion. */
const PI_INDICES = [
  10, 7, 11, 17, 18, 3, 5, 16, 8, 21, 24, 4,
  15, 23, 19, 13, 12, 2, 20, 14, 22, 9, 6, 1,
];

/** Rho step rotation offsets: each lane gets a different rotation amount. */
const RHO_OFFSETS = [
  1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 2, 14,
  27, 41, 56, 8, 25, 43, 62, 18, 39, 61, 20, 44,
];

/**
 * The Keccak-f[1600] permutation: 24 rounds of theta/rho/pi/chi/iota.
 * Operates in-place on 25 lanes (5x5 state matrix stored as flat array).
 */
function keccakF(state: bigint[]) {
  for (let round = 0; round < 24; round++) {
    // Theta: XOR each column, then mix columns with neighbors
    const columnParities = [0, 1, 2, 3, 4].map((x) =>
      state[x] ^ state[x + 5] ^ state[x + 10] ^ state[x + 15] ^ state[x + 20]
    );
    const thetaEffect = [0, 1, 2, 3, 4].map((x) =>
      columnParities[(x + 4) % 5] ^ rotateLeft(columnParities[(x + 1) % 5], 1n)
    );
    for (let i = 0; i < 25; i++) state[i] ^= thetaEffect[i % 5];

    // Rho + Pi: rotate each lane, then permute lane positions
    let last = state[1];
    for (let i = 0; i < 24; i++) {
      const target = PI_INDICES[i];
      const prev = state[target];
      state[target] = rotateLeft(last, BigInt(RHO_OFFSETS[i]));
      last = prev;
    }

    // Chi: non-linear mixing within each row
    for (let y = 0; y < 5; y++) {
      const row = [0, 1, 2, 3, 4].map((x) => state[y * 5 + x]);
      for (let x = 0; x < 5; x++) {
        state[y * 5 + x] = row[x] ^ (~row[(x + 1) % 5] & row[(x + 2) % 5]);
      }
    }

    // Iota: break symmetry by XORing a round constant into lane 0
    state[0] ^= ROUND_CONSTANTS[round];
  }
}

/**
 * Compute the Keccak-256 hash of a message.
 *
 * Padding: append 0x01 byte, zero-pad to rate boundary, set high bit of
 * last byte. This is the Ethereum/pre-NIST padding (domain separation 0x01).
 * If the message is exactly a multiple of the rate, a full extra block of
 * padding is added.
 */
export function keccak256(msg: Uint8Array): Uint8Array {
  const state = new Array(25).fill(0n);
  const RATE = 136; // bytes absorbed per block

  // Pad message: 0x01 || 0x00... || 0x80 (filling to next rate boundary)
  const padded = new Uint8Array(Math.ceil((msg.length + 1) / RATE) * RATE);
  padded.set(msg);
  padded[msg.length] = 0x01;
  padded[padded.length - 1] |= 0x80;

  // Absorb: XOR each rate-sized block into the state, then permute
  for (let blockStart = 0; blockStart < padded.length; blockStart += RATE) {
    for (let j = 0; j < RATE; j += 8) {
      // Read 8 bytes as a little-endian 64-bit lane
      let lane = 0n;
      for (let k = 0; k < 8; k++) {
        lane |= BigInt(padded[blockStart + j + k]) << BigInt(k * 8);
      }
      state[j >> 3] ^= lane;
    }
    keccakF(state);
  }

  // Squeeze: extract 32 bytes (4 lanes) from the state
  const output = new Uint8Array(32);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 8; j++) {
      output[i * 8 + j] = Number((state[i] >> BigInt(j * 8)) & 0xffn);
    }
  }
  return output;
}
