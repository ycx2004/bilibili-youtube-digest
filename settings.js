/**
 * Shared, non-secret configuration helpers.
 *
 * API keys are stored in chrome.storage.local by options.js. This file contains
 * defaults and validation only, so it is safe to publish.
 */
var YTD_SETTINGS = (() => {
  const STORAGE_KEY = "ytd_settings";
  const DEFAULTS = Object.freeze({
    provider: "vling-openai-compatible",
    aiApiKey: "",
    aiBaseUrl: "https://aws2.vling.org/v1",
    aiModel: "gpt-5.6-sol",
    supadataApiKey: "",
  });

  function needsProviderMigration(input) {
    if (!input || typeof input !== "object") return false;
    const hasAiKey =
      typeof input.aiApiKey === "string" && Boolean(input.aiApiKey.trim());
    const providerMismatch =
      input.provider !== undefined && input.provider !== DEFAULTS.provider;
    const baseUrlMismatch =
      input.aiBaseUrl !== undefined &&
      (typeof input.aiBaseUrl !== "string" ||
        input.aiBaseUrl.trim() !== DEFAULTS.aiBaseUrl);
    const modelMismatch =
      input.aiModel !== undefined &&
      (typeof input.aiModel !== "string" ||
        input.aiModel.trim() !== DEFAULTS.aiModel);
    const missingProviderMetadata =
      hasAiKey &&
      (input.provider !== DEFAULTS.provider ||
        input.aiBaseUrl !== DEFAULTS.aiBaseUrl ||
        input.aiModel !== DEFAULTS.aiModel);
    return (
      providerMismatch ||
      baseUrlMismatch ||
      modelMismatch ||
      missingProviderMetadata
    );
  }

  function normalize(input = {}) {
    return {
      provider: DEFAULTS.provider,
      aiApiKey:
        typeof input.aiApiKey === "string" ? input.aiApiKey.trim() : "",
      aiBaseUrl: DEFAULTS.aiBaseUrl,
      aiModel: DEFAULTS.aiModel,
      supadataApiKey:
        typeof input.supadataApiKey === "string"
          ? input.supadataApiKey.trim()
          : "",
    };
  }

  function migrateProvider(input = {}) {
    const migrated = needsProviderMigration(input);
    return {
      settings: normalize({
        ...input,
        aiApiKey: migrated ? "" : input.aiApiKey,
      }),
      migrated,
    };
  }

  function chatCompletionsUrl() {
    return `${DEFAULTS.aiBaseUrl}/chat/completions`;
  }

  function canonicalYouTubeUrl(videoId) {
    const normalized = String(videoId || "").trim();
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(normalized)) {
      throw new Error("Invalid YouTube video ID.");
    }
    return `https://www.youtube.com/watch?v=${normalized}`;
  }

  return {
    STORAGE_KEY,
    DEFAULTS,
    needsProviderMigration,
    normalize,
    migrateProvider,
    chatCompletionsUrl,
    canonicalYouTubeUrl,
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = YTD_SETTINGS;
}
