import { logger } from "./logger";

type QfEnvironment = "production" | "prelive";

const ENV_URLS: Record<
  QfEnvironment,
  { auth: string; api: string; search: string }
> = {
  production: {
    auth: "https://oauth2.quran.foundation/oauth2/token",
    api: "https://apis.quran.foundation/content/api/v4",
    search: "https://apis.quran.foundation/search/api/v1",
  },
  prelive: {
    auth: "https://prelive-oauth2.quran.foundation/oauth2/token",
    api: "https://apis-prelive.quran.foundation/content/api/v4",
    search: "https://apis-prelive.quran.foundation/search/api/v1",
  },
};

const GRANULAR_SCOPES =
  "content.quran.read content.translations.read content.audio.read content.metadata.read";
const TAFSIR_SCOPE = "content.tafsirs.read";
const SEARCH_SCOPE = "search";
const LEGACY_SCOPE = "content";

const VERSE_AUDIO_CDN = "https://verses.quran.foundation/";
const WORD_AUDIO_CDN = "https://audio.qurancdn.com/";
const PRIMARY_TRANSLATION_ID = 131; // Dr. Mustafa Khattab, The Clear Quran
const FALLBACK_TRANSLATION_ID = 85; // M.A.S. Abdel Haleem (available on prelive)
const DEFAULT_RECITER_ID = 7; // Mishary Rashid Alafasy

interface TokenCache {
  accessToken: string;
  expiresAt: number;
  env: QfEnvironment;
}

let cachedToken: TokenCache | null = null;
let inFlightTokenPromise: Promise<TokenCache> | null = null;

export class QuranApiError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.name = "QuranApiError";
    this.status = status;
  }
}

function getCredentials(): { clientId: string; clientSecret: string } {
  const clientId = process.env["QF_CLIENT_ID"]?.trim();
  const clientSecret = process.env["QF_CLIENT_SECRET"]?.trim();

  if (!clientId || !clientSecret) {
    throw new QuranApiError(
      "Quran Foundation API credentials are not configured on the server.",
      503,
    );
  }

  return { clientId, clientSecret };
}

async function requestTokenForEnv(
  env: QfEnvironment,
  clientId: string,
  clientSecret: string,
  scope: string,
): Promise<{
  ok: boolean;
  status: number;
  accessToken?: string;
  expiresIn?: number;
  errorCode?: string;
}> {
  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString(
    "base64",
  );

  const response = await fetch(ENV_URLS[env].auth, {
    method: "POST",
    signal: AbortSignal.timeout(8_000),
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      scope,
    }).toString(),
  });

  const data = (await response.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
  };

  if (response.ok && data.access_token) {
    return {
      ok: true,
      status: response.status,
      accessToken: data.access_token,
      expiresIn: data.expires_in,
    };
  }

  return {
    ok: false,
    status: response.status,
    errorCode: data.error,
  };
}

async function acquireTokenForEnv(
  env: QfEnvironment,
  clientId: string,
  clientSecret: string,
): Promise<{
  ok: boolean;
  status: number;
  accessToken?: string;
  expiresIn?: number;
  errorCode?: string;
}> {
  const granularAttempt = await requestTokenForEnv(
    env,
    clientId,
    clientSecret,
    `${GRANULAR_SCOPES} ${TAFSIR_SCOPE}`,
  );
  if (granularAttempt.ok) {
    return granularAttempt;
  }

  if (granularAttempt.errorCode === "invalid_scope") {
    const legacyAttempt = await requestTokenForEnv(env, clientId, clientSecret, LEGACY_SCOPE);
    if (legacyAttempt.errorCode === "invalid_scope") {
      return requestTokenForEnv(env, clientId, clientSecret, GRANULAR_SCOPES);
    }
    return legacyAttempt;
  }

  return granularAttempt;
}

async function fetchAccessToken(forceRefresh = false): Promise<TokenCache> {
  const now = Date.now();
  if (!forceRefresh && cachedToken && now < cachedToken.expiresAt) {
    return cachedToken;
  }

  if (inFlightTokenPromise) {
    return inFlightTokenPromise;
  }

  const { clientId, clientSecret } = getCredentials();
  const configuredEnv = process.env["QF_ENV"]?.trim().toLowerCase();
  const candidateEnvs: QfEnvironment[] =
    configuredEnv === "prelive"
      ? ["prelive"]
      : configuredEnv === "production"
        ? ["production"]
        : ["production", "prelive"];

  inFlightTokenPromise = (async () => {
    let lastStatus = 502;

    for (const env of candidateEnvs) {
      const attempt = await acquireTokenForEnv(env, clientId, clientSecret);
      if (attempt.ok && attempt.accessToken) {
        const expiresInSeconds =
          typeof attempt.expiresIn === "number" && attempt.expiresIn > 0
            ? attempt.expiresIn
            : 3600;
        const ttlMs = Math.max(expiresInSeconds - 60, 10) * 1000;

        cachedToken = {
          accessToken: attempt.accessToken,
          expiresAt: Date.now() + ttlMs,
          env,
        };

        logger.info(
          { env, expiresInSeconds },
          "Cached new Quran Foundation OAuth2 access token",
        );

        return cachedToken;
      }

      lastStatus = attempt.status;
      logger.warn(
        { env, status: attempt.status, errorCode: attempt.errorCode },
        "Quran Foundation OAuth2 token attempt failed",
      );
    }

    throw new QuranApiError(
      `Quran Foundation OAuth2 token request failed (${lastStatus})`,
      502,
    );
  })();

  try {
    return await inFlightTokenPromise;
  } finally {
    inFlightTokenPromise = null;
  }
}

let cachedSearchToken: TokenCache | null = null;
let inFlightSearchTokenPromise: Promise<TokenCache | null> | null = null;

async function fetchSearchAccessToken(): Promise<TokenCache | null> {
  const now = Date.now();
  if (cachedSearchToken && now < cachedSearchToken.expiresAt)
    return cachedSearchToken;
  if (inFlightSearchTokenPromise) return inFlightSearchTokenPromise;

  const { clientId, clientSecret } = getCredentials();
  const configuredEnv = process.env["QF_ENV"]?.trim().toLowerCase();
  const candidateEnvs: QfEnvironment[] =
    configuredEnv === "prelive"
      ? ["prelive"]
      : configuredEnv === "production"
        ? ["production"]
        : ["production", "prelive"];

  inFlightSearchTokenPromise = (async () => {
    for (const env of candidateEnvs) {
      const attempt = await requestTokenForEnv(
        env,
        clientId,
        clientSecret,
        SEARCH_SCOPE,
      );
      if (attempt.ok && attempt.accessToken) {
        const expiresInSeconds =
          typeof attempt.expiresIn === "number" && attempt.expiresIn > 0
            ? attempt.expiresIn
            : 3600;
        const token: TokenCache = {
          accessToken: attempt.accessToken,
          expiresAt: Date.now() + Math.max(expiresInSeconds - 60, 10) * 1000,
          env,
        };
        cachedSearchToken = token;
        return token;
      }
    }
    return null;
  })();

  try {
    return await inFlightSearchTokenPromise;
  } finally {
    inFlightSearchTokenPromise = null;
  }
}

async function qfFetch<T>(path: string, hasRetried = false): Promise<T> {
  const { clientId } = getCredentials();
  const token = await fetchAccessToken(hasRetried);

  const url = `${ENV_URLS[token.env].api}${path}`;
  const response = await fetch(url, {
    method: "GET",
    signal: AbortSignal.timeout(8_000),
    headers: {
      "x-auth-token": token.accessToken,
      "x-client-id": clientId,
      Accept: "application/json",
    },
  });

  if (response.status === 401 && !hasRetried) {
    logger.warn(
      { path, env: token.env },
      "Quran Foundation API returned 401; refreshing token and retrying once",
    );
    cachedToken = null;
    return qfFetch<T>(path, true);
  }

  if (!response.ok) {
    logger.error(
      { status: response.status, path, env: token.env },
      "Quran Foundation Content API request failed",
    );
    throw new QuranApiError(
      `Quran Foundation API error (${response.status})`,
      response.status === 404 ? 404 : 502,
    );
  }

  return (await response.json()) as T;
}

function normalizeAudioUrl(
  rawUrl: string | null | undefined,
  baseUrl: string,
): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  if (trimmed.startsWith("//")) {
    return `https:${trimmed}`;
  }
  return `${baseUrl}${trimmed.replace(/^\/+/, "")}`;
}

function cleanTranslationText(rawText: string): string {
  return rawText
    .replace(/<sup[^>]*>.*?<\/sup>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

interface RawChapter {
  id: number;
  revelation_place: string;
  revelation_order: number;
  bismillah_pre: boolean;
  name_simple: string;
  name_complex: string;
  name_arabic: string;
  verses_count: number;
  pages: number[];
  translated_name?: {
    language_name?: string;
    name?: string;
  };
}

interface RawWord {
  id: number;
  position: number;
  char_type_name?: string;
  text_uthmani?: string;
  text?: string;
  audio_url?: string | null;
  translation?: {
    text?: string | null;
  } | null;
  transliteration?: {
    text?: string | null;
  } | null;
}

interface RawVerse {
  id: number;
  verse_number: number;
  verse_key: string;
  chapter_id?: number;
  juz_number?: number;
  hizb_number?: number;
  ruku_number?: number;
  page_number?: number;
  text_uthmani?: string;
  audio?: {
    url?: string | null;
  } | null;
  translations?: Array<{
    resource_id?: number;
    text?: string;
    resource_name?: string;
  }>;
  words?: RawWord[];
}

interface RawPagination {
  current_page?: number;
  next_page?: number | null;
  total_pages?: number;
  total_records?: number;
}

export interface NormalizedChapterSummary {
  id: number;
  nameSimple: string;
  nameComplex: string;
  nameArabic: string;
  translatedName: string;
  revelationPlace: string;
  revelationOrder: number;
  versesCount: number;
  bismillahPre: boolean;
  pages: number[];
}

export interface NormalizedWord {
  id: number;
  position: number;
  charTypeName: string;
  textUthmani: string;
  translation: string | null;
  transliteration: string | null;
  audioUrl: string | null;
}

export interface NormalizedVerse {
  id: number;
  verseNumber: number;
  verseKey: string;
  chapterId: number;
  juzNumber: number;
  hizbNumber: number;
  rukuNumber: number;
  pageNumber: number;
  textUthmani: string;
  translation: string;
  translationName: string;
  audioUrl: string | null;
  words: NormalizedWord[];
}

export interface NormalizedPagination {
  currentPage: number;
  nextPage: number | null;
  totalPages: number;
  totalRecords: number;
}

function mapChapter(raw: RawChapter): NormalizedChapterSummary {
  return {
    id: raw.id,
    nameSimple: raw.name_simple,
    nameComplex: raw.name_complex,
    nameArabic: raw.name_arabic,
    translatedName: raw.translated_name?.name ?? raw.name_simple,
    revelationPlace: raw.revelation_place,
    revelationOrder: raw.revelation_order,
    versesCount: raw.verses_count,
    bismillahPre: Boolean(raw.bismillah_pre),
    pages: Array.isArray(raw.pages) ? raw.pages : [],
  };
}

function mapVerse(raw: RawVerse, fallbackChapterId?: number): NormalizedVerse {
  const parsedChapterFromKey = Number(raw.verse_key?.split(":")[0]);
  const chapterId =
    raw.chapter_id ??
    (Number.isFinite(parsedChapterFromKey) && parsedChapterFromKey > 0
      ? parsedChapterFromKey
      : fallbackChapterId ?? 1);

  const translations = raw.translations ?? [];
  const primaryTranslation =
    translations.find((t) => t.resource_id === PRIMARY_TRANSLATION_ID) ??
    translations[0];

  const defaultTranslationName =
    primaryTranslation?.resource_id === FALLBACK_TRANSLATION_ID
      ? "M.A.S. Abdel Haleem"
      : "Dr. Mustafa Khattab, The Clear Quran";

  const words: NormalizedWord[] = (raw.words ?? []).map((w) => ({
    id: w.id,
    position: w.position,
    charTypeName: w.char_type_name ?? "word",
    textUthmani: w.text_uthmani ?? w.text ?? "",
    translation: w.translation?.text ?? null,
    transliteration: w.transliteration?.text ?? null,
    audioUrl: normalizeAudioUrl(w.audio_url, WORD_AUDIO_CDN),
  }));

  const textUthmani =
    raw.text_uthmani ??
    words
      .map((w) => w.textUthmani)
      .filter(Boolean)
      .join(" ");

  return {
    id: raw.id,
    verseNumber: raw.verse_number,
    verseKey: raw.verse_key,
    chapterId,
    juzNumber: raw.juz_number ?? 1,
    hizbNumber: raw.hizb_number ?? 1,
    rukuNumber: raw.ruku_number ?? 1,
    pageNumber: raw.page_number ?? 1,
    textUthmani,
    translation: cleanTranslationText(primaryTranslation?.text ?? ""),
    translationName:
      primaryTranslation?.resource_name ?? defaultTranslationName,
    audioUrl: normalizeAudioUrl(raw.audio?.url, VERSE_AUDIO_CDN),
    words,
  };
}

function mapPagination(
  raw: RawPagination | undefined,
  fallbackCount: number,
): NormalizedPagination {
  return {
    currentPage: raw?.current_page ?? 1,
    nextPage: raw?.next_page ?? null,
    totalPages: raw?.total_pages ?? 1,
    totalRecords: raw?.total_records ?? fallbackCount,
  };
}

export async function getQuranChapters(): Promise<{
  chapters: NormalizedChapterSummary[];
}> {
  const data = await qfFetch<{ chapters: RawChapter[] }>(
    "/chapters?language=en",
  );
  return {
    chapters: (data.chapters ?? []).map(mapChapter),
  };
}

async function fetchVerses(path: string, page: number, perPage: number, chapterId?: number) {
  const verseQuery = new URLSearchParams({
    language: "en",
    words: "true",
    translations: `${PRIMARY_TRANSLATION_ID},${FALLBACK_TRANSLATION_ID}`,
    audio: String(DEFAULT_RECITER_ID),
    fields: "text_uthmani,chapter_id,juz_number,ruku_number,page_number,hizb_number",
    word_fields: "text_uthmani,audio_url,translation,transliteration",
    translation_fields: "resource_name,resource_id,text",
    per_page: String(perPage),
    page: String(page),
  }).toString();

  const data = await qfFetch<{ verses: RawVerse[]; pagination?: RawPagination }>(
    `${path}?${verseQuery}`,
  );
  const verses = (data.verses ?? []).map((verse) => mapVerse(verse, chapterId));
  return { verses, pagination: mapPagination(data.pagination, verses.length) };
}

export async function getQuranJuzs() {
  const { juzs } = await qfFetch<{ juzs: {
    juz_number: number;
    verses_count: number;
    first_verse_id: number;
    last_verse_id: number;
    verse_mapping: Record<string, string>;
  }[] }>("/juzs");
  return {
    juzs: juzs.map(({ juz_number, verses_count, first_verse_id, last_verse_id, verse_mapping }) => {
      const ranges = Object.entries(verse_mapping).sort(([a], [b]) => Number(a) - Number(b));
      const [firstSurah, firstRange] = ranges[0];
      const [lastSurah, lastRange] = ranges[ranges.length - 1];
      return {
        juzNumber: juz_number,
        firstVerseKey: `${firstSurah}:${firstRange.split("-")[0]}`,
        lastVerseKey: `${lastSurah}:${lastRange.split("-").at(-1)}`,
        firstVerseId: first_verse_id,
        lastVerseId: last_verse_id,
        versesCount: verses_count,
      };
    }).sort((a, b) => a.juzNumber - b.juzNumber),
  };
}

interface ReadingRange {
  unit: "ruku" | "page";
  number: number;
  firstVerseId: number;
  versesCount: number;
}

let readingIndex: Promise<{ portions: ReadingRange[] }> | undefined;
const MUSHAF_PAGES = 604;
const QURAN_RUKUS = 558;
const PAGE_LOOKUP_CONCURRENCY = 4;

export function getQuranReadingIndex() {
  return (readingIndex ??= loadQuranReadingIndex().then((result) => {
    // The index is static for a Mushaf. A partial response can be retried.
    if (result.portions.length !== MUSHAF_PAGES + QURAN_RUKUS) readingIndex = undefined;
    return result;
  }, (error) => {
    readingIndex = undefined;
    throw error;
  }));
}

async function getPageRanges(): Promise<ReadingRange[]> {
  const { chapters } = await getQuranChapters();
  let totalVerses = 0;
  const offsets = new Map<number, number>();
  for (const chapter of [...chapters].sort((a, b) => a.id - b.id)) {
    offsets.set(chapter.id, totalVerses);
    totalVerses += chapter.versesCount;
  }
  const verseId = (key: string) => {
    const [chapter, verse] = key.split(":").map(Number);
    return verse === undefined ? chapter : (offsets.get(chapter) ?? NaN) + verse;
  };

  // Large verse ranges return a truncated page map. Query each Para and merge
  // page boundaries that appear in more than one result.
  const juzNumbers = Array.from({ length: 30 }, (_, index) => index + 1);
  const pages = new Map<number, { first: number; last: number }>();
  for (let index = 0; index < juzNumbers.length; index += PAGE_LOOKUP_CONCURRENCY) {
    const batch = juzNumbers.slice(index, index + PAGE_LOOKUP_CONCURRENCY);
    const layouts = await Promise.all(batch.map((juzNumber) =>
      qfFetch<{ pages: Record<string, { from: string; to: string }> }>(
        `/pages/lookup?mushaf=1&juz_number=${juzNumber}`,
      ),
    ));
    for (const layout of layouts) {
      for (const [page, range] of Object.entries(layout.pages)) {
        const number = Number(page);
        const first = verseId(range.from);
        const last = verseId(range.to);
        if (!Number.isInteger(number) || number < 1 || number > MUSHAF_PAGES ||
            !Number.isInteger(first) || !Number.isInteger(last) || first < 1 || last < first) continue;
        const previous = pages.get(number);
        pages.set(number, previous ? { first: Math.min(first, previous.first), last: Math.max(last, previous.last) } : { first, last });
      }
    }
  }

  return [...pages.entries()].sort(([a], [b]) => a - b).map(([number, { first, last }]) => ({
    unit: "page", number, firstVerseId: first, versesCount: last - first + 1,
  }));
}

async function getRukuRanges(): Promise<ReadingRange[]> {
  const data = await qfFetch<{ rukus: { ruku_number: number; first_verse_id: number; verses_count: number }[] }>("/rukus");
  return data.rukus.map((ruku) => ({
    unit: "ruku", number: ruku.ruku_number, firstVerseId: ruku.first_verse_id, versesCount: ruku.verses_count,
  }));
}

async function loadQuranReadingIndex() {
  const responses = await Promise.allSettled([getPageRanges(), getRukuRanges()]);
  const portions = responses.flatMap((response) => response.status === "fulfilled" ? response.value : []);
  if (!portions.length) throw new QuranApiError("Quran reading index is unavailable.");
  return { portions };
}

export async function getQuranJuzByNumber(juzNumber: number, page = 1, perPage = 50) {
  return { juzNumber, ...await fetchVerses(`/verses/by_juz/${juzNumber}`, page, perPage) };
}

export async function getQuranChapterById(id: number, page = 1, perPage = 50): Promise<{
  chapter: NormalizedChapterSummary;
  verses: NormalizedVerse[];
  chapterAudioUrl: string | null;
  pagination: NormalizedPagination;
}> {
  const [chapterData, versesData, audioData] = await Promise.all([
    qfFetch<{ chapter: RawChapter }>(`/chapters/${id}?language=en`),
    fetchVerses(`/verses/by_chapter/${id}`, page, perPage, id),
    qfFetch<{ audio_file?: { audio_url?: string | null } }>(
      `/chapter_recitations/${DEFAULT_RECITER_ID}/${id}`,
    ).catch((err) => {
      logger.warn(
        {
          chapterId: id,
          err: err instanceof Error ? err.message : String(err),
        },
        "Optional chapter audio recitation fetch failed",
      );
      return { audio_file: undefined };
    }),
  ]);

  const chapterAudioUrl = normalizeAudioUrl(
    audioData.audio_file?.audio_url,
    VERSE_AUDIO_CDN,
  );

  return {
    chapter: mapChapter(chapterData.chapter),
    ...versesData,
    chapterAudioUrl,
  };
}

export async function getQuranRukuByNumber(rukuNumber: number, page = 1, perPage = 50): Promise<{
  rukuNumber: number;
  verses: NormalizedVerse[];
  pagination: NormalizedPagination;
}> {
  return { rukuNumber, ...await fetchVerses(`/verses/by_ruku/${rukuNumber}`, page, perPage) };
}

export async function getQuranPageByNumber(pageNumber: number, page = 1, perPage = 50): Promise<{
  pageNumber: number;
  verses: NormalizedVerse[];
  pagination: NormalizedPagination;
}> {
  return { pageNumber, ...await fetchVerses(`/verses/by_page/${pageNumber}`, page, perPage) };
}

const companionVerseParams = {
  translations: `${PRIMARY_TRANSLATION_ID},${FALLBACK_TRANSLATION_ID}`,
  fields: "text_uthmani,chapter_id,juz_number,ruku_number,page_number",
  translation_fields: "resource_name,resource_id,text",
};

export interface QuranCompanionTafsir {
  text: string;
  source: string;
  verseKey: string;
  groupKey?: string;
  lang?: "en" | "ar";
  sourceUrl?: string;
}

export async function searchQuranVerses(query: string): Promise<string[]> {
  const { clientId } = getCredentials();
  const token = await fetchSearchAccessToken();
  if (!token) throw new QuranApiError("Quran Foundation Search is unavailable.");
  const url = new URL(`${ENV_URLS[token.env].search}/search`);
  url.searchParams.set("mode", "advanced");
  url.searchParams.set("query", query);
  url.searchParams.set("size", "10");
  url.searchParams.set("get_text", "0");
  url.searchParams.set("highlight", "0");
  url.searchParams.set("translation_ids", `${PRIMARY_TRANSLATION_ID},${FALLBACK_TRANSLATION_ID}`);

  const response = await fetch(url, {
    method: "GET",
    redirect: "error",
    signal: AbortSignal.timeout(8_000),
    headers: {
      "x-auth-token": token.accessToken,
      "x-client-id": clientId,
      Accept: "application/json",
    },
  });

  if (!response.ok) throw new QuranApiError(`Quran Foundation Search failed (${response.status}).`);
  const data = (await response.json()) as {
    result?: { verses?: { key?: string | number }[] };
  };
  return [...new Set((data.result?.verses ?? [])
    .map((verse) => verse.key)
    .filter((key): key is string => typeof key === "string" && /^\d{1,3}:[1-9]\d{0,2}$/.test(key)))].slice(0, 10);
}

const IBN_KATHIR = 169;
const IBN_KATHIR_NAME = "Tafsir Ibn Kathir";

function formatCommentary(raw: string | undefined, verseKey: string): QuranCompanionTafsir | undefined {
  if (!raw) return undefined;
  const text = raw
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .split(/<\/(?:p|h[1-6]|li|div)>|<br\s*\/?\s*>/gi)
    .map((part) => cleanTranslationText(part)
      .replace(/&(?:nbsp|#160);/g, " ")
      .replace(/&(?:apos|#39);/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, "&")
      .trim())
    .filter(Boolean)
    .join("\n\n");
  if (!text) return undefined;
  const limit = 1800;
  const boundary = text.lastIndexOf(" ", limit);
  return {
    text: text.length > limit ? text.slice(0, boundary > limit / 2 ? boundary : limit) + "…" : text,
    source: IBN_KATHIR_NAME,
    verseKey,
  };
}

export async function getQuranCompanionTafsir(verseKey: string) {
  const { tafsir } = await qfFetch<{
    tafsir?: { resource_id: number; text: string; verses?: Record<string, unknown> };
  }>(`/tafsirs/${IBN_KATHIR}/by_ayah/${verseKey}`);
  return tafsir?.resource_id === IBN_KATHIR && tafsir.verses && Object.hasOwn(tafsir.verses, verseKey)
    ? formatCommentary(tafsir.text, verseKey)
    : undefined;
}

export async function getQuranCompanionVerse(verseKey: string, includeTafsir = false) {
  const query = new URLSearchParams(companionVerseParams);
  if (includeTafsir) query.set("tafsirs", String(IBN_KATHIR));
  const { verse } = await qfFetch<{
    verse?: RawVerse & { tafsirs?: { resource_id?: number; name?: string; text?: string }[] };
  }>(`/verses/by_key/${verseKey}?${query}`);
  if (!verse) return null;
  const raw = verse.tafsirs?.find((entry) => entry.resource_id === IBN_KATHIR || entry.name === IBN_KATHIR_NAME)?.text;
  const tafsir = formatCommentary(raw, verse.verse_key);
  return { ...mapVerse(verse), tafsir };
}

export async function getQuranCompanionPassagePage(
  mode: "surah" | "para" | "ruku" | "page",
  number: number,
  page: number,
) {
  const resource = { surah: "chapter", para: "juz", ruku: "ruku", page: "page" }[mode];
  const query = new URLSearchParams({
    ...companionVerseParams,
    page: String(page),
    per_page: "50",
  });
  const data = await qfFetch<{ verses: RawVerse[]; pagination?: RawPagination }>(
    `/verses/by_${resource}/${number}?${query}`,
  );
  return {
    verses: (data.verses ?? []).map((verse) => mapVerse(verse)),
    pagination: mapPagination(data.pagination, data.verses?.length ?? 0),
  };
}

interface CuratedContext {
  keyTheme: string;
  historicalContext: string;
  reflectionPrompt: string;
}

const CURATED_SURAH_CONTEXT: Record<number, CuratedContext> = {
  1: {
    keyTheme: "Covenant of Mercy & Guided Presence",
    historicalContext:
      "Revealed early in Makkah as the first complete Surah, Al-Fatihah is called Umm al-Kitab (the Mother of the Book). It shifts gracefully from third-person praise of Allah's mercy to an intimate second-person conversation: 'You alone we worship, and You alone we ask for help.'",
    reflectionPrompt:
      "Notice the shift from 'I' to 'We' in verse 5 — even when you pray alone, you stand in a living circle of believers asking for guidance together.",
  },
  2: {
    keyTheme: "Steadfastness, Responsibility & Community",
    historicalContext:
      "Revealed in Madinah over several years as the Muslim community formed its first society, Al-Baqarah establishes spiritual, ethical, and communal foundations — moving from the inner posture of God-consciousness (taqwa) to practical mercy, justice, and resilience.",
    reflectionPrompt:
      "Where in your week is Allah inviting you to move from knowing what is right to quietly practicing it?",
  },
  18: {
    keyTheme: "Refuge from Four Trials: Faith, Wealth, Knowledge & Power",
    historicalContext:
      "Revealed in Makkah during intense social pressure, Al-Kahf opens with young believers who stepped away from conformity to protect their hearts. Its four narratives offer an anchor whenever material status or noise competes with conviction.",
    reflectionPrompt:
      "Which noise in your day pulls hardest at your stillness, and what small refuge can you protect before sunset?",
  },
  36: {
    keyTheme: "Awakening the Heart to Signs of Life",
    historicalContext:
      "Revealed in middle Makkah, Surah Ya-Sin invites the listener to see revival everywhere — in barren earth made green, in the precision of night and day, and in the quiet certainty that no sincere step toward good is ever lost.",
    reflectionPrompt:
      "What ordinary sign around you today reminds you that renewal is always possible?",
  },
  55: {
    keyTheme: "Proportion, Beauty & Uncounted Favors",
    historicalContext:
      "Revealed in Makkah, Ar-Rahman pairs cosmic balance with intimate tenderness. Its recurring refrain asks the listener to pause and recognize mercy woven into both the visible world and the unseen hereafter.",
    reflectionPrompt:
      "Name one quiet favor from today that you almost walked past without noticing.",
  },
  67: {
    keyTheme: "Seeing Purpose Beneath Every Moment",
    historicalContext:
      "Revealed in Makkah, Surah Al-Mulk redirects attention upward to the perfection of the skies and inward to the purpose of life and death: not who produces the most, but who acts with the greatest excellence (ahsanu 'amala).",
    reflectionPrompt:
      "What is one small action you can do today with ihsan — quiet excellence — simply because Allah sees it?",
  },
  93: {
    keyTheme: "Consolation After Silence",
    historicalContext:
      "Revealed in Makkah after a pause in revelation that deeply grieved the Prophet (peace be upon him), Ad-Duha swears by the morning light and the stillness of night to reassure the heart: your Lord has neither abandoned you nor grown displeased.",
    reflectionPrompt:
      "When a season feels quiet or slow, how can you read stillness as preparation rather than absence?",
  },
  94: {
    keyTheme: "Ease Woven Inside Difficulty",
    historicalContext:
      "Paired closely with Ad-Duha in early Makkah, Ash-Sharh uses the Arabic definite article for hardship once and indefinite ease twice — classical scholars note that a single hardship can never overpower two eases.",
    reflectionPrompt:
      "Look at the heaviest responsibility on your plate today: where is a thread of ease already present inside it?",
  },
  103: {
    keyTheme: "Time, Truth & Patient Companionship",
    historicalContext:
      "One of the earliest Makkan Surahs, Al-Asr compresses an entire life ethic into three verses. Imam al-Shafi'i remarked that if people reflected on this Surah alone, it would suffice them — anchoring salvation in faith, righteous action, and mutual encouragement.",
    reflectionPrompt:
      "Who in your circle could use a quiet word of patience or encouragement from you today?",
  },
  108: {
    keyTheme: "Abundance Beyond Appearances",
    historicalContext:
      "Revealed in Makkah when critics mocked the Prophet (peace be upon him) as cut off after the loss of his sons, Al-Kawthar answers with brevity and permanence: true abundance belongs to those who turn to Allah in prayer and generosity.",
    reflectionPrompt:
      "Where can you choose gratitude and quiet generosity over comparison today?",
  },
  112: {
    keyTheme: "Pure Oneness & Self-Sufficiency",
    historicalContext:
      "Revealed in Makkah in response to questions about Allah's nature, Al-Ikhlas distills pure tawhid into four rhythmic lines. The Prophet (peace be upon him) described it as equal to a third of the Quran's message.",
    reflectionPrompt:
      "Because Allah is Al-Samad — the Eternal Refuge — what worry can you set down in His hands right now?",
  },
  113: {
    keyTheme: "Seeking Shelter Before Dawn",
    historicalContext:
      "Revealed alongside An-Nas as the Mu'awwidhatayn (the two Surahs of refuge), Al-Falaq teaches the believer to turn to the Lord of the breaking dawn against outer harms, envy, and the uncertainties of night.",
    reflectionPrompt:
      "Begin or close your day by consciously placing what you cannot control under the care of the Lord of Daybreak.",
  },
  114: {
    keyTheme: "Guarding the Inner Whisper",
    historicalContext:
      "The closing Surah of the Mushaf invokes Allah as Lord, Sovereign, and God of humanity — seeking refuge not from distant enemies, but from the retreating whisper (al-waswas) that unsettles the chest from within.",
    reflectionPrompt:
      "Notice one anxious or distracting inner whisper today and answer it with calm remembrance of Allah.",
  },
};

function stripHtmlToPlainText(html: string): string {
  return html
    .replace(/<h[1-6][^>]*>.*?<\/h[1-6]>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function summarizeToTwoSentences(text: string, maxChars = 340): string {
  const cleaned = stripHtmlToPlainText(text);
  if (!cleaned) return "";
  const sentences = cleaned.match(/[^.!?]+[.!?]+/g) ?? [cleaned];
  let out = "";
  for (const s of sentences) {
    const candidate = out ? `${out} ${s.trim()}` : s.trim();
    if (candidate.length > maxChars && out) break;
    out = candidate;
    if (out.length >= 180) break;
  }
  return out.length > maxChars ? `${out.slice(0, maxChars - 1).trim()}…` : out;
}

export interface NormalizedSurahContext {
  chapterId: number;
  surahName: string;
  surahNameArabic: string;
  revelationPlace: string;
  keyTheme: string;
  historicalContext: string;
  reflectionPrompt: string;
  source: string;
}

function getQuranChapterInfo(chapterId: number) {
  return qfFetch<{
    chapter_info?: { short_text?: string; text?: string; source?: string } | null;
  }>(`/chapters/${chapterId}/info?language=en`);
}

export function summarizeBundledSurahTheme(text: string) {
  return summarizeToTwoSentences(text, 420);
}

export async function getQuranCompanionSurahInfo(chapterId: number) {
  const info = (await getQuranChapterInfo(chapterId)).chapter_info;
  if (!info) return null;

  const longText = info.text ?? "";
  const headings = [...longText.matchAll(/<h([1-6])\b[^>]*>(.*?)<\/h\1>/gis)];
  const themeIndex = headings.findIndex((heading) =>
    /\b(?:theme|themes|purpose|subject matter|main topics)\b/i.test(stripHtmlToPlainText(heading[2])),
  );
  const theme = headings[themeIndex];
  const themeText = theme
    ? longText.slice(theme.index + theme[0].length, headings[themeIndex + 1]?.index)
    : "";
  const text = summarizeToTwoSentences(themeText || info.short_text || longText, 420);
  return text ? { text, source: info.source?.trim() || "Quran Foundation Surah information" } : null;
}

export async function getSurahContextCard(
  chapterId: number,
): Promise<NormalizedSurahContext> {
  const [chapterData, infoData] = await Promise.all([
    qfFetch<{ chapter: RawChapter }>(`/chapters/${chapterId}?language=en`),
    getQuranChapterInfo(chapterId).catch(() => ({
      chapter_info: undefined,
    })),
  ]);

  const chapter = mapChapter(chapterData.chapter);
  const curated = CURATED_SURAH_CONTEXT[chapterId];
  const liveInfo = infoData.chapter_info;
  const liveSummary = summarizeToTwoSentences(
    liveInfo?.short_text || liveInfo?.text || "",
  );

  const revelationLabel =
    chapter.revelationPlace.toLowerCase() === "madinah"
      ? "Madinan Revelation"
      : "Makkan Revelation";

  return {
    chapterId: chapter.id,
    surahName: chapter.nameSimple,
    surahNameArabic: chapter.nameArabic,
    revelationPlace: revelationLabel,
    keyTheme: curated?.keyTheme ?? `${chapter.translatedName} — Core Message`,
    historicalContext:
      curated?.historicalContext ??
      (liveSummary ||
        `Surah ${chapter.nameSimple} (${chapter.translatedName}) is a ${revelationLabel.toLowerCase()} of ${chapter.versesCount} verses inviting stillness, reflection, and steadiness in faith.`),
    reflectionPrompt:
      curated?.reflectionPrompt ??
      `Pause for 30 seconds after reciting ${chapter.nameSimple}: which single phrase stayed with your heart, and how can you carry it into your next prayer?`,
    source: liveInfo?.source?.trim() || "Quran Foundation · Adapted from Tafsir Ibn Ashur",
  };
}
