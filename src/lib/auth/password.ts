import "server-only";
import { hash, verify } from "@node-rs/argon2";

/**
 * Argon2id parameters following the OWASP password storage guidance
 * (19 MiB memory, 2 iterations, 1 degree of parallelism, 32-byte output).
 */
const ARGON_OPTIONS = {
  algorithm: 2, // Argon2id
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
} as const;

export function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON_OPTIONS);
}

export async function verifyPassword(
  passwordHash: string,
  password: string,
): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

/**
 * A constant, valid Argon2id hash used to spend comparable CPU time when an
 * account does not exist, reducing timing-based user enumeration.
 * Corresponds to a random throwaway value.
 */
export const DUMMY_PASSWORD_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$VZhKaJ0EUUITJ0itWNvR/w$GVW0SNEedWvOl8yRSLh1YIFMSW2qdRiU7H7GnO4P1Ck";
