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
      const limit = await takeCompanionRequest(req, input.demo);
      if (limit) {
        res.setHeader("Retry-After", String(limit.seconds));
        const error =
          limit.scope === "network"
            ? limit.period === "day"
              ? "This network has reached its daily Companion message limit."
              : "Too many Companion messages from this network in a short time."
            : limit.period === "day"
              ? "The Companion has reached its daily message limit across the app."
              : "The Companion is busy right now.";
        res.status(429).json({
          error,
          retryAfter: limit.seconds,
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
        await answerCompanion(input.question, input.scope, input.context),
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
