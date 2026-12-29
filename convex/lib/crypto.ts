/**
 * Runtime-agnostic HMAC-SHA256 signing & constant-time verification
 * using the Web Crypto API (compatible with Convex default runtime & edge).
 */

function toHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

export async function signHmacSha256(
  secret: string,
  timestamp: string,
  body: string
): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const message = encoder.encode(`${timestamp}.${body}`);
  const sig = await crypto.subtle.sign("HMAC", key, message);
  return `sha256=${toHex(sig)}`;
}

export async function verifyHmacSha256(
  secret: string,
  timestamp: string,
  body: string,
  providedSignature: string,
  maxAgeSeconds = 300
): Promise<{ valid: boolean; reason?: string }> {
  if (!secret || !timestamp || !providedSignature) {
    return { valid: false, reason: "Missing signature or timestamp header." };
  }

  const ts = Number(timestamp);
  if (!Number.isFinite(ts)) {
    return { valid: false, reason: "Invalid timestamp format." };
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSeconds - ts) > maxAgeSeconds) {
    return { valid: false, reason: "Webhook timestamp outside tolerance window." };
  }

  const expected = await signHmacSha256(secret, timestamp, body);
  if (!timingSafeEqualHex(expected, providedSignature.trim())) {
    return { valid: false, reason: "Invalid HMAC signature." };
  }

  return { valid: true };
}
