import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

// Passwords are hashed with scrypt from Node's standard library (no custom
// cryptography). Parameters follow the OWASP Password Storage Cheat Sheet's
// minimum for scrypt: N = 2^17, r = 8, p = 1. Each hash stores its own
// parameters and salt, so the cost can be raised later without a migration.

const R = 8;
const P = 1;
const KEY_LENGTH = 32;

function derive(password: string, salt: Buffer, n: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password.normalize("NFKC"),
      salt,
      KEY_LENGTH,
      { N: n, r: R, p: P, maxmem: 256 * n * R },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}

export async function hashPassword(password: string, n: number): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, n);
  return ["scrypt", n, R, P, salt.toString("base64"), key.toString("base64")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, n, r, p, salt, key] = stored.split("$");
  if (scheme !== "scrypt" || !n || !salt || !key || Number(r) !== R || Number(p) !== P) {
    return false;
  }
  const expected = Buffer.from(key, "base64");
  const actual = await derive(password, Buffer.from(salt, "base64"), Number(n));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** A hash no password can match: used for sample members, who never sign in. */
export const UNUSABLE_PASSWORD = "locked";
