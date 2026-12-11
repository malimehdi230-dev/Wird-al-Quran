import { Router, type IRouter } from "express";
import {
  ListQuranChaptersResponse,
  GetQuranChapterParams,
  GetQuranChapterResponse,
  GetQuranRukuParams,
  GetQuranRukuResponse,
  GetQuranPageParams,
  GetQuranPageResponse,
  GetSurahContextParams,
  GetSurahContextResponse,
} from "@workspace/api-zod";
import {
  QuranApiError,
  getQuranChapters,
  getQuranChapterById,
  getQuranRukuByNumber,
  getQuranPageByNumber,
  getSurahContextCard,
} from "../lib/quranFoundation";

const router: IRouter = Router();
const STRICT_INT_REGEX = /^\d+$/;

function isStrictIntParam(raw: string | string[] | undefined): boolean {
  const val = Array.isArray(raw) ? raw[0] : raw;
  return typeof val === "string" && STRICT_INT_REGEX.test(val);
}

router.get("/quran/chapters", async (req, res): Promise<void> => {
  try {
    const data = await getQuranChapters();
    res.json(ListQuranChaptersResponse.parse(data));
  } catch (err) {
    if (err instanceof QuranApiError) {
      req.log.error({ status: err.status }, "Chapters fetch failed");
      res.status(err.status === 404 ? 404 : 502).json({
        error: "Unable to load Quran chapters right now.",
      });
      return;
    }
    req.log.error("Unexpected error fetching chapters");
    res.status(502).json({ error: "Unable to load Quran chapters right now." });
  }
});

router.get("/quran/chapter/:id", async (req, res): Promise<void> => {
  if (!isStrictIntParam(req.params.id)) {
    res.status(400).json({ error: "Chapter ID must be an integer between 1 and 114." });
    return;
  }
  const parsedParams = GetQuranChapterParams.safeParse(req.params);
  if (!parsedParams.success) {
    res.status(400).json({ error: "Chapter ID must be an integer between 1 and 114." });
    return;
  }

  try {
    const data = await getQuranChapterById(parsedParams.data.id);
    res.json(GetQuranChapterResponse.parse(data));
  } catch (err) {
    if (err instanceof QuranApiError) {
      req.log.error(
        { chapterId: parsedParams.data.id, status: err.status },
        "Chapter fetch failed",
      );
      res.status(err.status === 404 ? 404 : 502).json({
        error: "Unable to load this Surah right now.",
      });
      return;
    }
    req.log.error({ chapterId: parsedParams.data.id }, "Unexpected error fetching chapter");
    res.status(502).json({ error: "Unable to load this Surah right now." });
  }
});

router.get("/quran/ruku/:rukuNumber", async (req, res): Promise<void> => {
  if (!isStrictIntParam(req.params.rukuNumber)) {
    res.status(400).json({ error: "Ruku number must be an integer between 1 and 556." });
    return;
  }
  const parsedParams = GetQuranRukuParams.safeParse(req.params);
  if (!parsedParams.success) {
    res.status(400).json({ error: "Ruku number must be an integer between 1 and 556." });
    return;
  }

  try {
    const data = await getQuranRukuByNumber(parsedParams.data.rukuNumber);
    res.json(GetQuranRukuResponse.parse(data));
  } catch (err) {
    if (err instanceof QuranApiError) {
      req.log.error(
        { rukuNumber: parsedParams.data.rukuNumber, status: err.status },
        "Ruku fetch failed",
      );
      res.status(err.status === 404 ? 404 : 502).json({
        error: "Unable to load this Ruku right now.",
      });
      return;
    }
    req.log.error({ rukuNumber: parsedParams.data.rukuNumber }, "Unexpected error fetching ruku");
    res.status(502).json({ error: "Unable to load this Ruku right now." });
  }
});

router.get("/quran/page/:pageNumber", async (req, res): Promise<void> => {
  if (!isStrictIntParam(req.params.pageNumber)) {
    res.status(400).json({ error: "Page number must be an integer between 1 and 604." });
    return;
  }
  const parsedParams = GetQuranPageParams.safeParse(req.params);
  if (!parsedParams.success) {
    res.status(400).json({ error: "Page number must be an integer between 1 and 604." });
    return;
  }

  try {
    const data = await getQuranPageByNumber(parsedParams.data.pageNumber);
    res.json(GetQuranPageResponse.parse(data));
  } catch (err) {
    if (err instanceof QuranApiError) {
      req.log.error(
        { pageNumber: parsedParams.data.pageNumber, status: err.status },
        "Page fetch failed",
      );
      res.status(err.status === 404 ? 404 : 502).json({
        error: "Unable to load this Mushaf page right now.",
      });
      return;
    }
    req.log.error({ pageNumber: parsedParams.data.pageNumber }, "Unexpected error fetching page");
    res.status(502).json({ error: "Unable to load this Mushaf page right now." });
  }
});

router.get("/quran/context/:chapterId", async (req, res): Promise<void> => {
  if (!isStrictIntParam(req.params.chapterId)) {
    res.status(400).json({ error: "Chapter ID must be an integer between 1 and 114." });
    return;
  }
  const parsedParams = GetSurahContextParams.safeParse(req.params);
  if (!parsedParams.success) {
    res.status(400).json({ error: "Chapter ID must be an integer between 1 and 114." });
    return;
  }

  try {
    const data = await getSurahContextCard(parsedParams.data.chapterId);
    res.json(GetSurahContextResponse.parse(data));
  } catch (err) {
    if (err instanceof QuranApiError) {
      req.log.error(
        { chapterId: parsedParams.data.chapterId, status: err.status },
        "Surah context fetch failed",
      );
      res.status(err.status === 404 ? 404 : 502).json({
        error: "Unable to load Surah context right now.",
      });
      return;
    }
    req.log.error({ chapterId: parsedParams.data.chapterId }, "Unexpected error fetching surah context");
    res.status(502).json({ error: "Unable to load Surah context right now." });
  }
});

export default router;
