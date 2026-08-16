/**
 * Bilibili page adapter.
 *
 * Network requests run from the Bilibili tab so browser-managed Bilibili
 * session cookies can be used without exposing or copying them. The adapter
 * returns the same transcript shape as the existing YouTube/Supadata path.
 */
var YTD_BILIBILI = (() => {
  const REQUEST_TIMEOUT_MS = 30_000;
  const MAX_RESPONSE_BYTES = 10 * 1024 * 1024;
  const PLAYER_METADATA_ATTEMPTS = 10;
  const viewCache = new Map();

  function createError(code, message) {
    const error = new Error(message);
    error.code = code;
    return error;
  }

  async function fetchJson(url, { credentials = "include" } = {}) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(url, {
        method: "GET",
        credentials,
        cache: "no-store",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (!response.ok) {
        throw createError(
          "BILIBILI_HTTP_ERROR",
          `Bilibili request failed with HTTP ${response.status}.`,
        );
      }
      const contentLength = Number(response.headers?.get?.("content-length"));
      if (Number.isFinite(contentLength) && contentLength > MAX_RESPONSE_BYTES) {
        throw createError(
          "BILIBILI_RESPONSE_TOO_LARGE",
          "Bilibili returned an unexpectedly large response.",
        );
      }
      const responseText = await response.text();
      if (new TextEncoder().encode(responseText).byteLength > MAX_RESPONSE_BYTES) {
        throw createError(
          "BILIBILI_RESPONSE_TOO_LARGE",
          "Bilibili returned an unexpectedly large response.",
        );
      }
      try {
        return JSON.parse(responseText);
      } catch (_error) {
        throw createError(
          "BILIBILI_INVALID_RESPONSE",
          "Bilibili returned an invalid JSON response.",
        );
      }
    } catch (error) {
      if (error?.name === "AbortError") {
        throw createError(
          "BILIBILI_TIMEOUT",
          "Bilibili did not respond within 30 seconds. Please try again.",
        );
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  function unwrapApiResponse(payload, endpointName) {
    if (!payload || typeof payload !== "object") {
      throw createError(
        "BILIBILI_INVALID_RESPONSE",
        `Bilibili returned invalid ${endpointName} data.`,
      );
    }
    if (payload.code !== 0 || !payload.data) {
      const message =
        typeof payload.message === "string" && payload.message.trim()
          ? payload.message.trim()
          : `Bilibili ${endpointName} request failed.`;
      throw createError("BILIBILI_API_ERROR", message);
    }
    return payload.data;
  }

  async function getViewData(ref) {
    let request = viewCache.get(ref.id);
    if (!request) {
      const url = new URL("https://api.bilibili.com/x/web-interface/view");
      url.searchParams.set("bvid", ref.id);
      request = fetchJson(url.toString())
        .then((payload) => unwrapApiResponse(payload, "video"))
        .catch((error) => {
          viewCache.delete(ref.id);
          throw error;
        });
      viewCache.set(ref.id, request);
    }
    return request;
  }

  function resolveVideoPage(viewData, part) {
    const pages = Array.isArray(viewData?.pages) ? viewData.pages : [];
    const page = pages.find((item) => Number(item?.page) === Number(part));
    if (!page || !Number.isFinite(Number(page.cid))) {
      throw createError(
        "BILIBILI_PART_NOT_FOUND",
        `Bilibili video part P${part} was not found.`,
      );
    }
    return page;
  }

  function validateVideoIdentity(ref, viewData, page, playerData) {
    const viewBvid = String(viewData?.bvid || "").trim();
    const playerBvid = String(playerData?.bvid || "").trim();
    const playerCid = Number(playerData?.cid);
    const expectedCid = Number(page?.cid);
    if (
      viewBvid !== ref.id ||
      playerBvid !== ref.id ||
      !Number.isSafeInteger(playerCid) ||
      playerCid !== expectedCid
    ) {
      throw createError(
        "BILIBILI_VIDEO_MISMATCH",
        "Bilibili returned subtitle data for a different video. Please refresh the page and try again.",
      );
    }
  }

  function buildTranscriptSource(ref, page, track) {
    return {
      platform: "bilibili",
      id: ref.id,
      part: ref.part,
      cacheKey: ref.cacheKey,
      cid: Number(page.cid),
      trackId: String(track?.id_str || track?.id || "").slice(0, 200),
      language: String(track?.lan || "").slice(0, 40),
    };
  }

  function normalizeSubtitleLanguage(language) {
    return String(language || "")
      .trim()
      .toLowerCase()
      .replaceAll("_", "-");
  }

  function subtitleLanguageFamily(language, languageLabel = "") {
    const normalized = normalizeSubtitleLanguage(language).replace(/^ai-/, "");
    const family = normalized.split("-")[0];
    if (family === "zh" || family === "en") return family;

    const label = String(languageLabel || "").toLowerCase();
    if (/中文|汉语|简体|繁体|chinese/.test(label)) return "zh";
    if (/英文|英语|english/.test(label)) return "en";
    return family;
  }

  function isTranslatedSubtitleTrack(track) {
    if (track?.ai_type !== undefined && track?.ai_type !== null) {
      return Number(track.ai_type) === 1;
    }
    return /翻译|translat(?:e|ed|ion)/i.test(String(track?.lan_doc || ""));
  }

  function isAiGeneratedSubtitleTrack(track) {
    if (track?.type !== undefined && track?.type !== null) {
      return Number(track.type) === 1;
    }
    return (
      normalizeSubtitleLanguage(track?.lan).startsWith("ai-") ||
      /自动生成|auto(?:matically)? generated|\bai\b/i.test(
        String(track?.lan_doc || ""),
      )
    );
  }

  function subtitleTrackRank(track, activeLanguageFamily, activeLanguage) {
    const language = normalizeSubtitleLanguage(track?.lan);
    const active = normalizeSubtitleLanguage(activeLanguage);
    const family = subtitleLanguageFamily(language, track?.lan_doc);
    const languagePreference = family === "zh" ? 0 : family === "en" ? 1 : 2;
    const translated = isTranslatedSubtitleTrack(track) ? 1 : 0;
    const aiGenerated = isAiGeneratedSubtitleTrack(track) ? 1 : 0;

    if (activeLanguageFamily) {
      return [
        family === activeLanguageFamily ? 0 : 1,
        translated,
        aiGenerated,
        language === active ? 0 : 1,
        languagePreference,
      ];
    }

    return [translated, languagePreference, aiGenerated, 0, 0];
  }

  function compareSubtitleTrackRanks(left, right) {
    for (let index = 0; index < left.length; index += 1) {
      if (left[index] !== right[index]) return left[index] - right[index];
    }
    return 0;
  }

  function rankSubtitleTracks(tracks, activeLanguage = "") {
    if (!Array.isArray(tracks)) return [];
    const candidates = tracks.filter(
      (track) =>
        track &&
        typeof track.subtitle_url === "string" &&
        track.subtitle_url.trim(),
    );
    const requestedFamily = subtitleLanguageFamily(activeLanguage);
    const activeLanguageFamily = candidates.some(
      (track) =>
        subtitleLanguageFamily(track.lan, track.lan_doc) === requestedFamily,
    )
      ? requestedFamily
      : "";
    return candidates
      .map((track, index) => ({
        track,
        index,
        rank: subtitleTrackRank(track, activeLanguageFamily, activeLanguage),
      }))
      .sort(
        (a, b) =>
          compareSubtitleTrackRanks(a.rank, b.rank) || a.index - b.index,
      )
      .map(({ track }) => track);
  }

  function selectSubtitleTrack(tracks, activeLanguage = "") {
    return rankSubtitleTracks(tracks, activeLanguage)[0] || null;
  }

  function normalizeSubtitleUrl(rawUrl) {
    const raw = String(rawUrl || "").trim();
    const absolute = raw.startsWith("//") ? `https:${raw}` : raw;
    let parsed;
    try {
      parsed = new URL(absolute);
    } catch (_error) {
      throw createError(
        "BILIBILI_INVALID_SUBTITLE_URL",
        "Bilibili returned an invalid subtitle URL.",
      );
    }
    const hostname = parsed.hostname.toLowerCase();
    const allowedHost =
      hostname === "hdslb.com" ||
      hostname.endsWith(".hdslb.com") ||
      hostname === "bilibili.com" ||
      hostname.endsWith(".bilibili.com");
    if (parsed.protocol !== "https:" || !allowedHost) {
      throw createError(
        "BILIBILI_INVALID_SUBTITLE_URL",
        "Bilibili returned an untrusted subtitle URL.",
      );
    }
    parsed.hash = "";
    return parsed.toString();
  }

  function validateSubtitleTrackIdentity(page, track, subtitleUrl) {
    if (!isAiGeneratedSubtitleTrack(track)) return;

    const expectedCid = String(Number(page?.cid));
    const pathname = new URL(subtitleUrl).pathname;
    if (!expectedCid || pathname.includes(expectedCid)) return;

    throw createError(
      "BILIBILI_VIDEO_MISMATCH",
      "Bilibili returned an AI subtitle track for a different video part. Please refresh the page and try again.",
    );
  }

  function parseSubtitlePayload(payload, language) {
    const body = Array.isArray(payload?.body) ? payload.body : [];
    const transcript = [];
    let transcriptTextPlain = "";
    let transcriptTextTimestamped = "";

    for (const item of body.slice(0, 100_000)) {
      const text = String(item?.content || "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 10_000);
      const from = Number(item?.from);
      const to = Number(item?.to);
      if (!text || !Number.isFinite(from) || from < 0) continue;
      const duration = Number.isFinite(to) ? Math.max(0, to - from) : 0;
      const startSeconds = Math.max(0, from);
      const wholeSeconds = Math.floor(startSeconds);
      const minutes = Math.floor(wholeSeconds / 60);
      const seconds = wholeSeconds % 60;
      const timestamp = `${minutes}:${String(seconds).padStart(2, "0")}`;

      transcript.push({
        text,
        start: startSeconds,
        duration,
        language: language || null,
      });
      transcriptTextPlain += `${text} `;
      transcriptTextTimestamped += `[${timestamp}] ${text}\n`;
    }

    if (!transcript.length) {
      throw createError(
        "EMPTY_TRANSCRIPT",
        "Bilibili returned an empty subtitle track for this video.",
      );
    }

    return {
      success: true,
      transcript,
      transcriptText: transcriptTextPlain.trim(),
      transcriptTextTimestamped: transcriptTextTimestamped.trim(),
      language: language || null,
    };
  }

  function transcriptEndTime(transcript) {
    if (!Array.isArray(transcript)) return 0;
    return transcript.reduce((maxEnd, item) => {
      const start = Number(item?.start);
      const duration = Number(item?.duration);
      if (!Number.isFinite(start)) return maxEnd;
      const safeDuration = Number.isFinite(duration) ? Math.max(0, duration) : 0;
      return Math.max(maxEnd, Math.max(0, start) + safeDuration);
    }, 0);
  }

  function validateTranscriptDuration(transcript, videoDuration) {
    const duration = Number(videoDuration);
    if (!Number.isFinite(duration) || duration <= 0) return;

    const lastEnd = transcriptEndTime(transcript);
    const allowedDrift = Math.max(30, duration * 0.25);
    const minimumEnd = Math.max(0, duration - allowedDrift);
    const maximumEnd = duration + allowedDrift;
    if (lastEnd >= minimumEnd && lastEnd <= maximumEnd) return;

    const mismatch =
      lastEnd < minimumEnd
        ? `stop at ${lastEnd.toFixed(2)} seconds`
        : `extend to ${lastEnd.toFixed(2)} seconds`;

    throw createError(
      "BILIBILI_SUBTITLE_DURATION_MISMATCH",
      `Bilibili subtitles ${mismatch}, but this video part is ${duration.toFixed(2)} seconds. Please refresh the video page and try again.`,
    );
  }

  function buildVideoInfo(viewData, page) {
    const pages = Array.isArray(viewData?.pages) ? viewData.pages : [];
    const partTitle = String(page?.part || "").trim();
    const baseTitle = String(viewData?.title || "").trim();
    const pageDuration = Number(page?.duration);
    const fallbackDuration = pages.length <= 1 ? Number(viewData?.duration) : 0;
    return {
      title:
        pages.length > 1 && partTitle
          ? `${baseTitle} - P${page.page} ${partTitle}`
          : baseTitle,
      channelName: String(viewData?.owner?.name || "").trim(),
      description: String(viewData?.desc || "").trim(),
      duration: Math.max(0, pageDuration || fallbackDuration || 0),
    };
  }

  async function getVideoInfo(ref) {
    const viewData = await getViewData(ref);
    const page = resolveVideoPage(viewData, ref.part);
    return buildVideoInfo(viewData, page);
  }

  async function fetchTranscript(ref) {
    const viewData = await getViewData(ref);
    const page = resolveVideoPage(viewData, ref.part);
    const videoInfo = buildVideoInfo(viewData, page);
    let lastTrackError = null;
    let sawLoginRequired = false;
    let sawListedTrack = false;
    const attemptedSubtitleUrls = new Set();

    for (let attempt = 0; attempt < PLAYER_METADATA_ATTEMPTS; attempt += 1) {
      const playerUrl = new URL("https://api.bilibili.com/x/player/v2");
      playerUrl.searchParams.set("bvid", ref.id);
      playerUrl.searchParams.set("cid", String(page.cid));
      playerUrl.searchParams.set("ytd_attempt", `${Date.now()}-${attempt}`);

      let playerData;
      try {
        playerData = unwrapApiResponse(
          await fetchJson(playerUrl.toString()),
          "player",
        );
        validateVideoIdentity(ref, viewData, page, playerData);
      } catch (error) {
        if (error?.code !== "BILIBILI_VIDEO_MISMATCH") throw error;
        lastTrackError = error;
        continue;
      }

      const subtitleInfo = playerData.subtitle || {};
      const tracks = rankSubtitleTracks(
        subtitleInfo.subtitles,
        subtitleInfo.lan,
      );
      if (!tracks.length) {
        sawLoginRequired ||= Boolean(playerData.need_login_subtitle);
        continue;
      }
      sawListedTrack = true;

      for (const track of tracks) {
        try {
          const subtitleUrl = normalizeSubtitleUrl(track.subtitle_url);
          validateSubtitleTrackIdentity(page, track, subtitleUrl);
          const subtitleIdentity = new URL(subtitleUrl);
          subtitleIdentity.search = "";
          if (attemptedSubtitleUrls.has(subtitleIdentity.toString())) continue;
          attemptedSubtitleUrls.add(subtitleIdentity.toString());

          const subtitlePayload = await fetchJson(subtitleUrl, {
            credentials: "omit",
          });
          const parsedTranscript = parseSubtitlePayload(
            subtitlePayload,
            track.lan || subtitleInfo.lan,
          );
          validateTranscriptDuration(
            parsedTranscript.transcript,
            videoInfo.duration,
          );
          return {
            ...parsedTranscript,
            videoInfo,
            transcriptSource: buildTranscriptSource(ref, page, track),
          };
        } catch (error) {
          if (
            error?.code !== "BILIBILI_SUBTITLE_DURATION_MISMATCH" &&
            error?.code !== "BILIBILI_VIDEO_MISMATCH" &&
            error?.code !== "EMPTY_TRANSCRIPT"
          ) {
            throw error;
          }
          lastTrackError = error;
        }
      }
    }

    if (lastTrackError) throw lastTrackError;
    if (sawLoginRequired && !sawListedTrack) {
      throw createError(
        "BILIBILI_LOGIN_REQUIRED",
        "Sign in to Bilibili, refresh this video page, and try again. Bilibili requires a signed-in session to list subtitle tracks.",
      );
    }
    throw createError(
      "NO_TRANSCRIPT",
      "No native or AI subtitle track is available for this Bilibili video. Burned-in subtitles cannot be extracted.",
    );
  }

  function failureResult(error) {
    return {
      success: false,
      error: error?.code || "BILIBILI_TRANSCRIPT_ERROR",
      message: error?.message || "Could not fetch Bilibili subtitles.",
    };
  }

  function currentVideoElement() {
    return document.querySelector(
      ".bpx-player-video-wrap video, .bilibili-player-video video, #bilibili-player video, video",
    );
  }

  function currentRef(input) {
    const requested = YTD_VIDEO.normalizeVideoRef(
      input || YTD_VIDEO.parseVideoUrl(window.location.href),
    );
    const active = YTD_VIDEO.parseVideoUrl(window.location.href);
    if (!active || active.cacheKey !== requested.cacheKey) {
      throw createError(
        "BILIBILI_TAB_CHANGED",
        "The Bilibili video tab changed. Please try again.",
      );
    }
    return requested;
  }

  return {
    buildVideoInfo,
    buildTranscriptSource,
    currentRef,
    fetchTranscript,
    getVideoInfo,
    normalizeSubtitleUrl,
    parseSubtitlePayload,
    rankSubtitleTracks,
    transcriptEndTime,
    validateTranscriptDuration,
    validateSubtitleTrackIdentity,
    resolveVideoPage,
    selectSubtitleTrack,
    validateVideoIdentity,
    failureResult,
    currentVideoElement,
  };
})();

if (
  typeof chrome !== "undefined" &&
  chrome.runtime?.onMessage &&
  typeof document !== "undefined"
) {
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.action === "getVideoInfo") {
      let ref;
      try {
        ref = YTD_BILIBILI.currentRef(message.video);
      } catch (error) {
        sendResponse(YTD_BILIBILI.failureResult(error));
        return false;
      }
      YTD_BILIBILI.getVideoInfo(ref)
        .then(sendResponse)
        .catch((error) => sendResponse(YTD_BILIBILI.failureResult(error)));
      return true;
    }

    if (message.action === "fetchBilibiliTranscript") {
      let ref;
      try {
        ref = YTD_BILIBILI.currentRef(message.video);
      } catch (error) {
        sendResponse(YTD_BILIBILI.failureResult(error));
        return false;
      }
      YTD_BILIBILI.fetchTranscript(ref)
        .then((result) => {
          YTD_BILIBILI.currentRef(ref);
          sendResponse(result);
        })
        .catch((error) => sendResponse(YTD_BILIBILI.failureResult(error)));
      return true;
    }

    if (message.action === "getCurrentTime") {
      const video = YTD_BILIBILI.currentVideoElement();
      sendResponse({
        currentTime: video ? Math.floor(video.currentTime) : 0,
        paused: video ? video.paused : true,
      });
      return false;
    }

    if (message.action === "seekTo") {
      const video = YTD_BILIBILI.currentVideoElement();
      if (video) {
        video.currentTime = Math.max(0, Number(message.seconds) || 0);
        if (video.paused) video.play().catch(() => {});
      }
      sendResponse({ success: !!video });
      return false;
    }

    if (message.action === "highlightMoments") {
      sendResponse({ success: true });
      return false;
    }

    return false;
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = YTD_BILIBILI;
}
