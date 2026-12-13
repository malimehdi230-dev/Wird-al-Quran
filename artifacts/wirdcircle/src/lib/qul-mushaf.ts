import { useEffect, useRef, useState } from "react";

const assetRoot = import.meta.env.BASE_URL + "qul/v4-20260106/";
type PageGlyphs = Record<string, string[]>;
const pageLoads = new Map<number, Promise<PageGlyphs>>();
const pageFonts = new Map<string, Promise<void>>();
let paletteStylesheet: CSSStyleSheet | null = null;

function loadFont(family: string, filename: string, page?: number) {
  let pending = pageFonts.get(family);
  if (pending) return pending;
  const font = new FontFace(family, "url(" + assetRoot + filename + ") format('woff2')");
  pending = font.load().then((loaded) => {
    document.fonts.add(loaded);
    if (page === undefined) return;
    if (!paletteStylesheet) {
      const style = document.createElement("style");
      document.head.append(style);
      paletteStylesheet = style.sheet;
    }
    paletteStylesheet?.insertRule(
      "@font-palette-values --wird-qpc-night-" + page +
        " { font-family: '" + family + "'; base-palette: 1; }",
    );
  }).catch((error: unknown) => {
    pageFonts.delete(family);
    throw error;
  });
  pageFonts.set(family, pending);
  return pending;
}

export function mushafFont(page: number) {
  return "WirdQpcV4-" + page;
}

function loadPage(page: number) {
  let pending = pageLoads.get(page);
  if (pending) return pending;
  pending = Promise.all([
    fetch(assetRoot + "p" + page + ".json").then(async (response) => {
      if (!response.ok) throw new Error("Mushaf glyphs are unavailable.");
      return await response.json() as PageGlyphs;
    }),
    loadFont(mushafFont(page), "p" + page + ".woff2", page),
  ]).then(([glyphs]) => glyphs).catch((error: unknown) => {
    pageLoads.delete(page);
    throw error;
  });
  pageLoads.set(page, pending);
  return pending;
}

export function useMushafPage(page: number) {
  const ref = useRef<HTMLSpanElement>(null);
  const [asset, setAsset] = useState<{ page: number; glyphs: PageGlyphs } | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || page < 1 || page > 604 || typeof FontFace === "undefined") return;
    let active = true;
    const start = () => {
      void loadPage(page).then((glyphs) => {
        if (active) setAsset({ page, glyphs });
      }).catch(() => {
        // Canonical Unicode remains visible if either page asset fails.
      });
    };
    const observer = typeof IntersectionObserver === "undefined" ? null
      : new IntersectionObserver((entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          observer?.disconnect();
          start();
        }, { rootMargin: "360px 0px" });

    if (observer) observer.observe(element);
    else start();
    return () => {
      active = false;
      observer?.disconnect();
    };
  }, [page]);

  return { ref, glyphs: asset?.page === page ? asset.glyphs : undefined };
}

export function useSurahCalligraphy() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (typeof FontFace === "undefined") return;
    let active = true;
    void loadFont("WirdSurahV4", "surah-name-v4.woff2")
      .then(() => { if (active) setReady(true); })
      .catch(() => {});
    return () => { active = false; };
  }, []);
  return ready;
}
