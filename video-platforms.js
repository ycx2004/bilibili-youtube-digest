/**
 * Shared video URL parsing and canonical link helpers.
 *
 * This file contains no credentials and is safe to load in every extension
 * context. Keep platform identity centralized so cache, notes, and navigation
 * cannot accidentally mix videos from different sites or Bilibili parts.
 */
var YTD_VIDEO = (() => {
  // Bilibili transcript identity, two-sided duration validation, and player
  // metadata retries changed in v6. Refetch old entries so a short mismatched
  // response cannot survive under an otherwise correct BVID cache key.
  const BILIBILI_TRANSCRIPT_CACHE_VERSION = 6;
  const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{6,20}$/;
  const BILIBILI_BVID_RE = /^BV[A-Za-z0-9]{10}$/;
  const YOUTUBE_HOSTS = new Set([
    "youtube.com",
    "www.youtube.com",
    "m.youtube.com",
    "music.youtube.com",
  ]);
  const BILIBILI_HOSTS = new Set(["www.bilibili.com"]);
  const TAB_URL_PATTERNS = Object.freeze([
    "https://www.youtube.com/*",
    "https://www.bilibili.com/video/*",
  ]);

  function parsePositivePart(value) {
    if (value === null || value === undefined || value === "") return 1;
    const normalized = String(value);
    if (!/^\d{1,4}$/.test(normalized)) return 1;
    const part = Number(normalized);
    return part >= 1 && part <= 9999 ? part : 1;
  }

  function youtubeRef(videoId) {
    const id = String(videoId || "").trim();
    if (!YOUTUBE_ID_RE.test(id)) {
      throw new Error("Invalid YouTube video ID.");
    }
    return Object.freeze({
      platform: "youtube",
      id,
      part: 1,
      cacheKey: id,
      canonicalUrl: `https://www.youtube.com/watch?v=${id}`,
    });
  }

  function bilibiliRef(bvid, part = 1) {
    const id = String(bvid || "").trim();
    if (!BILIBILI_BVID_RE.test(id)) {
      throw new Error("Invalid Bilibili BV ID.");
    }
    const normalizedPart = parsePositivePart(part);
    const partQuery = normalizedPart > 1 ? `?p=${normalizedPart}` : "";
    return Object.freeze({
      platform: "bilibili",
      id,
      part: normalizedPart,
      cacheKey: `bilibili:${id}:p${normalizedPart}`,
      canonicalUrl: `https://www.bilibili.com/video/${id}${partQuery}`,
    });
  }

  function parseVideoUrl(url) {
    try {
      const parsed = new URL(String(url || ""));
      if (parsed.protocol !== "https:") return null;
      const hostname = parsed.hostname.toLowerCase();

      if (YOUTUBE_HOSTS.has(hostname)) {
        if (parsed.pathname === "/watch" && parsed.searchParams.has("v")) {
          return youtubeRef(parsed.searchParams.get("v"));
        }
        if (parsed.pathname.startsWith("/embed/")) {
          return youtubeRef(parsed.pathname.split("/")[2]);
        }
        return null;
      }

      if (hostname === "youtu.be") {
        return youtubeRef(parsed.pathname.split("/").filter(Boolean)[0]);
      }

      if (BILIBILI_HOSTS.has(hostname)) {
        const match = parsed.pathname.match(/^\/video\/(BV[A-Za-z0-9]{10})(?:\/|$)/);
        if (!match) return null;
        return bilibiliRef(match[1], parsed.searchParams.get("p"));
      }

      return null;
    } catch (_error) {
      return null;
    }
  }

  function normalizeVideoRef(input) {
    if (typeof input === "string") return youtubeRef(input);
    if (!input || typeof input !== "object") {
      throw new Error("Invalid video reference.");
    }
    if (input.platform === "youtube") return youtubeRef(input.id);
    if (input.platform === "bilibili") {
      return bilibiliRef(input.id, input.part);
    }
    throw new Error("Unsupported video platform.");
  }

  function transcriptEndTime(transcript) {
    if (!Array.isArray(transcript)) return 0;
    return transcript.reduce((maxEnd, item) => {
      const start = Number(item?.start);
      if (!Number.isFinite(start)) return maxEnd;
      const duration = Number(item?.duration);
      const safeDuration = Number.isFinite(duration) ? Math.max(0, duration) : 0;
      return Math.max(maxEnd, Math.max(0, start) + safeDuration);
    }, 0);
  }

  function isTranscriptDurationCompatible(transcript, videoDuration) {
    const duration = Number(videoDuration);
    if (!Number.isFinite(duration) || duration <= 0) return true;
    const allowedDrift = Math.max(30, duration * 0.25);
    const lastEnd = transcriptEndTime(transcript);
    return (
      lastEnd >= Math.max(0, duration - allowedDrift) &&
      lastEnd <= duration + allowedDrift
    );
  }

  function isDigestCacheCompatible(input, cached) {
    const ref = normalizeVideoRef(input);
    if (ref.platform !== "bilibili") return true;
    return (
      cached?.transcriptCacheVersion === BILIBILI_TRANSCRIPT_CACHE_VERSION &&
      cached?.video?.platform === "bilibili" &&
      cached?.video?.cacheKey === ref.cacheKey &&
      isTranscriptSourceCompatible(ref, cached?.transcriptSource) &&
      Number.isFinite(Number(cached?.videoDuration)) &&
      Number(cached.videoDuration) > 0 &&
      isTranscriptDurationCompatible(cached?.transcript, cached?.videoDuration)
    );
  }

  function isTranscriptSourceCompatible(input, source) {
    const ref = normalizeVideoRef(input);
    if (ref.platform !== "bilibili") return true;
    return Boolean(
      source &&
        source.platform === "bilibili" &&
        source.id === ref.id &&
        Number(source.part) === ref.part &&
        source.cacheKey === ref.cacheKey &&
        Number.isSafeInteger(Number(source.cid)) &&
        Number(source.cid) > 0,
    );
  }

  function timestampUrl(input, seconds) {
    const ref = normalizeVideoRef(input);
    const safeSeconds = Math.max(0, Math.floor(Number(seconds) || 0));
    const separator = ref.canonicalUrl.includes("?") ? "&" : "?";
    const timestamp =
      ref.platform === "bilibili" ? String(safeSeconds) : `${safeSeconds}s`;
    return `${ref.canonicalUrl}${separator}t=${timestamp}`;
  }

  function isSupportedVideoUrl(url) {
    const ref = parseVideoUrl(url);
    if (!ref) return false;
    try {
      const parsed = new URL(String(url || ""));
      if (ref.platform === "youtube") {
        return parsed.hostname === "www.youtube.com" && parsed.pathname === "/watch";
      }
      return parsed.hostname === "www.bilibili.com";
    } catch (_error) {
      return false;
    }
  }

  return {
    BILIBILI_TRANSCRIPT_CACHE_VERSION,
    TAB_URL_PATTERNS,
    bilibiliRef,
    isDigestCacheCompatible,
    isTranscriptDurationCompatible,
    isTranscriptSourceCompatible,
    isSupportedVideoUrl,
    normalizeVideoRef,
    parseVideoUrl,
    timestampUrl,
    transcriptEndTime,
    youtubeRef,
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = YTD_VIDEO;
}
