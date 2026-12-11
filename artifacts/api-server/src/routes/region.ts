import { Router, type IRouter, type Request } from "express";

const router: IRouter = Router();

const LOCAL_SIGHTING_COUNTRIES = new Set([
  "PK",
  "IN",
  "BD",
  "LK",
  "NP",
  "OM",
  "MA",
  "MY",
  "ID",
  "SG",
  "BN",
  "ZA",
]);

const REGION_DISPLAY = new Intl.DisplayNames(["en"], { type: "region" });

function resolveCountryName(code: string): string {
  try {
    return REGION_DISPLAY.of(code) ?? code;
  } catch {
    return code;
  }
}

function getDefaultHijriOffset(countryCode: string | null): -1 | 0 {
  if (!countryCode) return 0;
  return LOCAL_SIGHTING_COUNTRIES.has(countryCode.toUpperCase()) ? -1 : 0;
}

function isPrivateOrLocalIp(ip: string): boolean {
  const clean = ip.replace(/^::ffff:/i, "").trim();
  if (!clean || clean === "::1" || clean === "localhost") return true;
  if (
    clean.startsWith("127.") ||
    clean.startsWith("10.") ||
    clean.startsWith("192.168.") ||
    clean.startsWith("169.254.") ||
    clean.startsWith("fc") ||
    clean.startsWith("fd") ||
    clean.startsWith("fe80:")
  ) {
    return true;
  }
  const match172 = /^172\.(\d+)\./.exec(clean);
  if (match172) {
    const second = Number(match172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

function extractTransientClientIp(req: Request): string | null {
  const forwarded = req.headers["x-forwarded-for"];
  const raw = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === "string"
      ? forwarded.split(",")[0]
      : req.ip;
  const candidate = raw?.trim().replace(/^::ffff:/i, "") ?? "";
  if (!candidate || isPrivateOrLocalIp(candidate)) return null;
  if (!/^[0-9a-fA-F:.]{3,45}$/.test(candidate)) return null;
  return candidate;
}

router.get("/region", async (req, res): Promise<void> => {
  res.setHeader("Cache-Control", "private, max-age=3600");

  // 1. Check standard proxy country headers first (zero external call)
  const headerCandidates = [
    req.headers["cf-ipcountry"],
    req.headers["x-vercel-ip-country"],
    req.headers["x-country-code"],
    req.headers["x-appengine-country"],
  ];

  for (const h of headerCandidates) {
    const val = (Array.isArray(h) ? h[0] : h)?.trim().toUpperCase();
    if (val && /^[A-Z]{2}$/.test(val) && val !== "XX" && val !== "T1") {
      res.json({
        countryCode: val,
        countryName: resolveCountryName(val),
        defaultHijriOffset: getDefaultHijriOffset(val),
      });
      return;
    }
  }

  // 2. Fallback: lightweight server-side lookup with 2s timeout (IP is never logged or stored)
  const clientIp = extractTransientClientIp(req);
  if (clientIp) {
    try {
      const lookupUrl = `https://ipwho.is/${encodeURIComponent(clientIp)}`;
      const upstream = await fetch(lookupUrl, {
        signal: AbortSignal.timeout(2000),
        headers: { Accept: "application/json" },
      });
      if (upstream.ok) {
        const data = (await upstream.json()) as {
          success?: boolean;
          country_code?: string;
          country?: string;
        };
        const code = data.country_code?.trim().toUpperCase();
        if (data.success !== false && code && /^[A-Z]{2}$/.test(code)) {
          res.json({
            countryCode: code,
            countryName: data.country?.trim() || resolveCountryName(code),
            defaultHijriOffset: getDefaultHijriOffset(code),
          });
          return;
        }
      }
    } catch {
      // Graceful fallback on timeout or network error
    }
  }

  // 3. Graceful default when running locally or lookup unavailable
  res.json({
    countryCode: null,
    countryName: null,
    defaultHijriOffset: 0,
  });
});

export default router;
