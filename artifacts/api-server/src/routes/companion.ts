import { json, Router, type IRouter } from "express";
import { answerCompanion } from "../lib/companion";
import { parseCompanionRequest } from "../lib/companion-intent";
import { takeCompanionRequest } from "../lib/companion-limits";

const router: IRouter = Router();
const appOrigins = new Set([
  "https://wird-al-quran.vercel.app",
  "https://wird-al-quran-api.vercel.app",
  ...(process.env.COMPANION_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
]);

router.post(
  "/ask",
  (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    const origin = req.get("origin");
    const local =
      process.env.VERCEL !== "1" &&
      /^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(origin ?? "");
    if (origin && !local && !appOrigins.has(origin)) {
      res
        .status(403)
        .json({ error: "Open Wird al-Quran to use the companion." });
      return;
    }
    if (!req.is("application/json") || Object.keys(req.query).length) {
      res.status(400).json({ error: "Send one Quran question as JSON." });
      return;
    }
    next();
  },
  json({ limit: "2kb" }),
  async (req, res) => {
    const input = parseCompanionRequest(req.body);
    if (!input) {
      res.status(400).json({
        error: "Enter a short Quran question or a valid ayah reference.",
      });
      return;
    }
    try {
      const wait = await takeCompanionRequest(req);
      if (wait) {
        res.setHeader("Retry-After", String(wait));
        res.status(429).json({
          error:
            "The companion has reached its message limit. Please try again later.",
        });
        return;
      }
    } catch {
      req.log?.warn("Companion rate limiter unavailable");
      res
        .status(503)
        .json({ error: "The Quran companion is temporarily unavailable." });
      return;
    }
    try {
      res.json(
        await answerCompanion(input.question, input.scope, input.experience),
      );
    } catch (error) {
      req.log?.warn(
        { name: error instanceof Error ? error.name : "Unknown" },
        "Companion source lookup failed",
      );
      res
        .status(502)
        .json({ error: "The Quran sources couldn’t load. Please try again." });
    }
  },
);

export default router;
