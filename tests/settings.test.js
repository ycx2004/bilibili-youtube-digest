const test = require("node:test");
const assert = require("node:assert/strict");

const settings = require("../settings.js");

test("AI defaults use the GPT-5.6 SOL gateway", () => {
  const normalized = settings.normalize({
    provider: "unexpected",
    aiApiKey: "  example-key  ",
    aiBaseUrl: "https://api.example.com/v1",
    aiModel: "example-model",
    supadataApiKey: "  example-supadata  ",
  });

  assert.equal(normalized.provider, "custom");
  assert.equal(normalized.aiBaseUrl, "https://api.example.com/v1");
  assert.equal(normalized.aiModel, "example-model");
  assert.equal(normalized.aiApiKey, "example-key");
  assert.equal(normalized.supadataApiKey, "example-supadata");
  assert.equal(
    settings.chatCompletionsUrl(settings.DEFAULTS),
    "https://aws2.vling.org/v1/chat/completions",
  );
});

test("provider presets and custom base URLs normalize safely", () => {
  assert.equal(
    settings.getProviderPreset("openai").baseUrl,
    "https://api.openai.com/v1",
  );
  assert.deepEqual(
    settings.normalize({
      provider: "openai",
      aiBaseUrl: "https://api.openai.com/v1/chat/completions",
      aiModel: " gpt-4o-mini ",
    }),
    {
      provider: "openai",
      aiApiKey: "",
      aiBaseUrl: "https://api.openai.com/v1",
      aiModel: "gpt-4o-mini",
      supadataApiKey: "",
    },
  );
  assert.equal(
    settings.normalizeBaseUrl("https://user:pass@example.com/v1?key=secret"),
    "",
  );
  assert.equal(
    settings.normalizeBaseUrl("http://localhost:8080/v1"),
    "http://localhost:8080/v1",
  );
  assert.equal(
    settings.providerOriginPermission("https://api.openai.com/v1"),
    "https://api.openai.com/*",
  );
});

test("provider validation requires a destination and model", () => {
  assert.throws(
    () =>
      settings.validateProviderConfig({
        provider: "custom",
        aiBaseUrl: "",
        aiModel: "model",
      }),
    /HTTPS AI base URL/,
  );
  assert.throws(
    () =>
      settings.validateProviderConfig({
        provider: "custom",
        aiBaseUrl: "https://example.com/v1",
        aiModel: "",
      }),
    /AI model name/,
  );
  assert.equal(
    settings.validateProviderConfig({
      provider: "custom",
      aiBaseUrl: "https://example.com/v1",
      aiModel: "model",
    }).provider,
    "custom",
  );
});

test("provider migration clears only the old AI key and is idempotent", () => {
  const previousProvider = {
    provider: "deepseek",
    aiApiKey: "old-key",
    aiBaseUrl: "https://api.deepseek.com",
    aiModel: "deepseek-v4-flash",
    supadataApiKey: " supadata-secret ",
  };
  const first = settings.migrateProvider(previousProvider);

  assert.equal(first.migrated, true);
  assert.equal(first.settings.provider, "vling-openai-compatible");
  assert.equal(first.settings.aiBaseUrl, settings.DEFAULTS.aiBaseUrl);
  assert.equal(first.settings.aiModel, settings.DEFAULTS.aiModel);
  assert.equal(first.settings.aiApiKey, "");
  assert.equal(first.settings.supadataApiKey, "supadata-secret");

  const second = settings.migrateProvider(first.settings);
  assert.equal(second.migrated, false);
  assert.deepEqual(second.settings, first.settings);

  const configuredGateway = settings.normalize({
    ...first.settings,
    aiApiKey: "new-key",
  });
  assert.equal(configuredGateway.aiApiKey, "new-key");
});

test("provider migration clears an AI key with missing origin metadata", () => {
  const migration = settings.migrateProvider({
    aiApiKey: "unknown-origin-key",
    supadataApiKey: "supadata-key",
  });

  assert.equal(migration.migrated, true);
  assert.equal(migration.settings.aiApiKey, "");
  assert.equal(migration.settings.supadataApiKey, "supadata-key");
});

test("provider migration preserves valid configurable provider settings", () => {
  const configured = {
    provider: "openrouter",
    aiApiKey: "router-key",
    aiBaseUrl: "https://openrouter.ai/api/v1",
    aiModel: "openai/gpt-4o-mini",
    supadataApiKey: "supadata-key",
  };
  const migration = settings.migrateProvider(configured);
  assert.equal(migration.migrated, false);
  assert.deepEqual(migration.settings, configured);
});

test("Supadata receives a canonical YouTube URL", () => {
  assert.equal(
    settings.canonicalYouTubeUrl("ydTeb_I0b94"),
    "https://www.youtube.com/watch?v=ydTeb_I0b94",
  );
  assert.throws(
    () => settings.canonicalYouTubeUrl('"><script>'),
    /Invalid YouTube video ID/,
  );
});
