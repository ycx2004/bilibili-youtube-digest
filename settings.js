/**
 * Shared, non-secret configuration helpers.
 *
 * API keys are stored in chrome.storage.local by options.js. This file contains
 * defaults and validation only, so it is safe to publish.
 */
var YTD_SETTINGS = (() => {
  const STORAGE_KEY = "ytd_settings";
  const CUSTOM_PROVIDER_ID = "custom";
  const PROVIDER_PRESETS = Object.freeze([
    Object.freeze({
      id: "vling-openai-compatible",
      label: "GPT-5.6 SOL via aws2.vling.org",
      baseUrl: "https://aws2.vling.org/v1",
      model: "gpt-5.6-sol",
    }),
    Object.freeze({
      id: "openai",
      label: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      model: "gpt-4o-mini",
    }),
    Object.freeze({
      id: "deepseek",
      label: "DeepSeek",
      baseUrl: "https://api.deepseek.com/v1",
      model: "deepseek-chat",
    }),
    Object.freeze({
      id: "openrouter",
      label: "OpenRouter",
      baseUrl: "https://openrouter.ai/api/v1",
      model: "openai/gpt-4o-mini",
    }),
    Object.freeze({
      id: CUSTOM_PROVIDER_ID,
      label: "Custom OpenAI-compatible provider",
      baseUrl: "",
      model: "",
    }),
  ]);
  const PRESETS_BY_ID = new Map(
    PROVIDER_PRESETS.map((preset) => [preset.id, preset]),
  );
  const DEFAULTS = Object.freeze({
    provider: "vling-openai-compatible",
    aiApiKey: "",
    aiBaseUrl: "https://aws2.vling.org/v1",
    aiModel: "gpt-5.6-sol",
    supadataApiKey: "",
  });

  function getProviderPreset(provider) {
    return PRESETS_BY_ID.get(provider) || null;
  }

  function normalizeBaseUrl(value, fallback = "") {
    const raw = typeof value === "string" ? value.trim() : "";
    if (!raw) return fallback;

    let parsed;
    try {
      parsed = new URL(raw);
    } catch (_error) {
      return fallback;
    }

    const localHttp =
      parsed.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(parsed.hostname);
    if (parsed.protocol !== "https:" && !localHttp) return fallback;
    if (parsed.username || parsed.password || parsed.search || parsed.hash) {
      return fallback;
    }

    let pathname = parsed.pathname.replace(/\/+$/, "");
    if (pathname.endsWith("/chat/completions")) {
      pathname = pathname.slice(0, -"/chat/completions".length);
    }
    return `${parsed.origin}${pathname}`;
  }

  function providerOriginPermission(baseUrl) {
    const normalized = normalizeBaseUrl(baseUrl);
    if (!normalized) throw new Error("Enter a valid HTTPS AI base URL.");
    const parsed = new URL(normalized);
    return `${parsed.origin}/*`;
  }

  function validateProviderConfig(input = {}) {
    const normalized = normalize(input);
    if (!normalized.aiBaseUrl) {
      throw new Error("Enter an HTTPS AI base URL.");
    }
    if (!normalized.aiModel) {
      throw new Error("Enter an AI model name.");
    }
    if (normalized.aiModel.length > 200) {
      throw new Error("AI model name is too long.");
    }
    return normalized;
  }

  function normalize(input = {}) {
    const requestedProvider =
      typeof input.provider === "string"
        ? input.provider.trim() || DEFAULTS.provider
        : DEFAULTS.provider;
    const provider = PRESETS_BY_ID.has(requestedProvider)
      ? requestedProvider
      : CUSTOM_PROVIDER_ID;
    const preset = getProviderPreset(provider);
    const presetBaseUrl = preset?.baseUrl || "";
    const presetModel = preset?.model || "";
    const hasBaseUrl = Object.hasOwn(input, "aiBaseUrl");
    const hasModel = Object.hasOwn(input, "aiModel");
    const aiBaseUrl = normalizeBaseUrl(
      input.aiBaseUrl,
      hasBaseUrl ? "" : presetBaseUrl,
    );
    const aiModel = hasModel
      ? typeof input.aiModel === "string"
        ? input.aiModel.trim().slice(0, 200)
        : ""
      : presetModel;

    return {
      provider,
      aiApiKey:
        typeof input.aiApiKey === "string" ? input.aiApiKey.trim() : "",
      aiBaseUrl,
      aiModel,
      supadataApiKey:
        typeof input.supadataApiKey === "string"
          ? input.supadataApiKey.trim()
          : "",
    };
  }

  function needsProviderMigration(input) {
    if (!input || typeof input !== "object") return false;
    const hasProviderMetadata =
      typeof input.provider === "string" &&
      typeof input.aiBaseUrl === "string" &&
      typeof input.aiModel === "string";
    if (!hasProviderMetadata || !normalizeBaseUrl(input.aiBaseUrl)) return true;

    // Versions before configurable providers stored DeepSeek credentials with
    // an endpoint/model that this extension did not support as a selectable
    // provider. Clear that key before switching it to the safe default.
    if (
      input.provider === "deepseek" &&
      (String(input.aiModel || "").startsWith("deepseek-v4-") ||
        input.aiBaseUrl.replace(/\/+$/, "") === "https://api.deepseek.com")
    ) {
      return true;
    }
    return false;
  }

  function migrateProvider(input = {}) {
    if (!input || typeof input !== "object" || !Object.keys(input).length) {
      return { settings: normalize(DEFAULTS), migrated: false };
    }

    const migrated = needsProviderMigration(input);
    const legacyRetiredProvider =
      input.provider === "deepseek" &&
      (String(input.aiModel || "").startsWith("deepseek-v4-") ||
        String(input.aiBaseUrl || "").replace(/\/+$/, "") ===
          "https://api.deepseek.com");
    if (migrated) {
      return {
        settings: normalize({
          ...DEFAULTS,
          aiApiKey: "",
          supadataApiKey: input.supadataApiKey,
        }),
        migrated: true,
        keyCleared: Boolean(input.aiApiKey),
      };
    }

    const settings = normalize(input);
    return {
      settings: legacyRetiredProvider ? normalize(DEFAULTS) : settings,
      migrated: legacyRetiredProvider,
      keyCleared: legacyRetiredProvider && Boolean(input.aiApiKey),
    };
  }

  function chatCompletionsUrl(settings = DEFAULTS) {
    const baseUrl = normalizeBaseUrl(settings.aiBaseUrl, DEFAULTS.aiBaseUrl);
    return `${baseUrl}/chat/completions`;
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
    CUSTOM_PROVIDER_ID,
    PROVIDER_PRESETS,
    DEFAULTS,
    getProviderPreset,
    normalizeBaseUrl,
    providerOriginPermission,
    validateProviderConfig,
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
