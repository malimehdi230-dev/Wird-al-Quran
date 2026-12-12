import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { pool } from "@workspace/db";
import type { Request } from "express";

const MINUTE = 60;
const DAY = 24 * 60 * MINUTE;
let cleanupAfter = 0;

function networkFor(req: Request) {
  // Vercel sets this at its ingress. Outside Vercel use the actual socket.
  const address =
    process.env.VERCEL === "1"
      ? req.get("x-vercel-forwarded-for")
      : req.socket.remoteAddress;
  if (!address) return "unknown";
  const ip = address.toLowerCase().replace(/^::ffff:(?=\d+\.)/, "");
  if (isIP(ip) === 4) return ip;
  if (isIP(ip) !== 6) return "unknown";

  // Aggregate IPv6 privacy addresses on the same /64.
  const canonical = new URL(`http://[${ip}]`).hostname.slice(1, -1);
  const [head, tail] = canonical.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups =
    tail === undefined
      ? left
      : [
          ...left,
          ...Array<string>(8 - left.length - right.length).fill("0"),
          ...right,
        ];
  return groups.slice(0, 4).join(":");
}

interface Limit {
  bucket: string;
  window: number;
  maximum: number;
}

async function takeLimits(limits: Limit[]) {
  const now = Math.floor(Date.now() / 1000);
  const entries = limits.map(({ bucket, window, maximum }) => ({
    bucket,
    maximum,
    expiration: (Math.floor(now / window) + 1) * window,
  }));
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<{ bucket: string }>(
      `
    INSERT INTO companion_rate_limits AS existing (bucket, requests, expires_at)
    SELECT bucket, 1, to_timestamp(expiration)
    FROM jsonb_to_recordset($1::jsonb) AS budget(bucket text, maximum integer, expiration bigint)
    ORDER BY bucket
    ON CONFLICT (bucket) DO UPDATE SET
      requests = CASE WHEN existing.expires_at < EXCLUDED.expires_at THEN 1 ELSE existing.requests + 1 END,
      expires_at = EXCLUDED.expires_at
    WHERE existing.expires_at < EXCLUDED.expires_at
      OR (existing.expires_at = EXCLUDED.expires_at AND existing.requests <
        (SELECT (entry->>'maximum')::integer FROM jsonb_array_elements($1::jsonb) AS entry
         WHERE entry->>'bucket' = EXCLUDED.bucket))
    RETURNING bucket
  `,
      [JSON.stringify(entries)],
    );
    const accepted = new Set(result.rows.map(({ bucket }) => bucket));
    const blocked = entries
      .filter(({ bucket }) => !accepted.has(bucket))
      .sort((a, b) => b.expiration - a.expiration)[0];
    // Charge the question only if it fits every applicable budget.
    await client.query(blocked ? "ROLLBACK" : "COMMIT");
    client.release();
    return blocked
      ? {
          bucket: blocked.bucket,
          seconds: Math.max(
            1,
            blocked.expiration - Math.floor(Date.now() / 1000),
          ),
        }
      : null;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    client.release(true);
    throw error;
  }
}

export async function takeCompanionRequest(req: Request, demo = false) {
  const secret = process.env.COMPANION_RATE_SECRET || process.env.DATABASE_URL;
  if (!secret) throw new Error("Companion rate limit secret missing.");
  const client = createHmac("sha256", secret)
    .update(networkFor(req))
    .digest("hex");
  const blocked = await takeLimits([
    { bucket: `client-minute:${client}`, window: MINUTE, maximum: 8 },
    ...(demo ? [] : [{ bucket: `client-day:${client}`, window: DAY, maximum: 45 }]),
    { bucket: "app-minute", window: MINUTE, maximum: 60 },
    { bucket: "app-day", window: DAY, maximum: 900 },
  ]);
  if (blocked) {
    return {
      seconds: blocked.seconds,
      scope: blocked.bucket.startsWith("client-")
        ? ("network" as const)
        : ("app" as const),
      period: blocked.bucket.split(":")[0].endsWith("-day")
        ? ("day" as const)
        : ("minute" as const),
    };
  }

  if (Date.now() >= cleanupAfter) {
    cleanupAfter = Date.now() + 60 * 60_000;
    await pool.query(
      "DELETE FROM companion_rate_limits WHERE expires_at < now() - interval '1 day'",
    );
  }
  return null;
}

export async function takeGeminiRequest() {
  const paused = await pool.query(
    "SELECT 1 FROM companion_rate_limits WHERE bucket = 'gemini-provider' AND expires_at > now()",
  );
  if (paused.rows.length) return false;
  const blocked = await takeLimits([
    { bucket: "gemini-minute", window: MINUTE, maximum: 5 },
    { bucket: "gemini-day", window: DAY, maximum: 100 },
  ]);
  return blocked === null;
}

export async function pauseGeminiRequests(seconds: number) {
  await pool.query(
    `INSERT INTO companion_rate_limits AS existing (bucket, requests, expires_at)
     VALUES ('gemini-provider', 1, now() + $1::int * interval '1 second')
     ON CONFLICT (bucket) DO UPDATE SET expires_at = GREATEST(existing.expires_at, EXCLUDED.expires_at)`,
    [Math.min(DAY, Math.max(1, Math.ceil(seconds)))],
  );
}
