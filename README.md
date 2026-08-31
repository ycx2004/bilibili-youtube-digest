# YouTube Digest

[English](README.md) | [简体中文](README.zh-CN.md)

Turn every YouTube video into a resource for deep learning. YouTube Digest brings transcripts, bilingual translation, AI overviews, explanations, and timestamped notes into one Chrome side panel, so you can study ideas and language without losing your place.

This local remix also supports standard Bilibili `BV` video pages, including multi-part videos. Bilibili subtitle tracks are read directly from Bilibili with your signed-in browser session, so they do not consume Supadata credits.

- Turn captions into a readable, searchable learning resource.
- Learn languages with the original transcript, a Simplified Chinese translation, or an aligned bilingual view.
- Build understanding with an AI overview, chapters, key quotes, and selected-text explanations.
- Navigate long videos by clicking timestamps in the transcript, overview, or notes.
- Save polished timestamped notes for later study.
- Keep control of your data with your own API keys, local Chrome storage, and no analytics or telemetry.
- Use the same transcript, translation, overview, explanation, export, and timestamp navigation workflow on supported Bilibili videos.
- Open the Bilibili side panel from an in-page **Digest** control and capture the current moment from the player **Note** control.

YouTube Digest is a bring-your-own-key project installed locally from GitHub. It is not available through the Chrome Web Store, does not include API credits, and does not run a developer-operated server.

## Bilibili subtitle reliability in v1.3.4

Bilibili can occasionally return stale or mismatched player metadata while a video or multi-part page is loading. Version 1.3.4 protects against showing subtitles from the wrong video or part:

- It binds every subtitle request to the current `BV` ID, `?p=` part, and CID.
- It retries unstable player metadata up to 10 times and checks alternate subtitle tracks when needed.
- It validates AI subtitle URLs against the current CID and rejects subtitle timing that is suspiciously short or longer than the video.
- It automatically invalidates Bilibili caches created by older extraction policies.

Extraction can take several seconds while these checks run. If no track can be verified, the extension reports a subtitle mismatch or no-transcript error instead of displaying potentially incorrect subtitles.

## Install with your coding agent

You do not need to understand the code or use the command line. Send this message to your coding agent:

> Download or clone this project into a permanent folder I choose, tell me its exact full path, and use that same folder for Chrome's Load unpacked step. If I need a suggestion during this first installation, offer `~/Documents/youtube-digest` on macOS or Linux, or `%USERPROFILE%\Documents\youtube-digest` on Windows, but do not assume either path. Walk me through installation and setup in simple terms. https://github.com/ycx2004/bilibili-youtube-digest

Your agent should:

1. Ask where you want to keep the project, download or clone it there, and tell you the exact full path. If you want a suggestion, it can offer `~/Documents/youtube-digest` on macOS or Linux, or `%USERPROFILE%\Documents\youtube-digest` on Windows.
2. Open the Supadata or AI provider pages below if you want the YouTube or AI features that use them.
3. Walk you through selecting the exact project folder you chose in Chrome with **Load unpacked**.
4. Show you where to enter your API keys in the extension's **Settings** page.
5. Open a YouTube video with captions and a signed-in Bilibili `BV` video with a subtitle track, then confirm both workflows.

Keep this folder in the same place after installation. If you move or delete it, Chrome's unpacked extension stops working until you load the extension again from its new permanent folder.

Never paste an API key into an AI chat, source file, screenshot, or public message. Enter keys yourself, directly in the YouTube Digest Settings page. Your coding agent can point to the correct field without seeing the key.

## Install manually

If you prefer to do it yourself:

1. Open [github.com/ycx2004/bilibili-youtube-digest](https://github.com/ycx2004/bilibili-youtube-digest).
2. Choose **Code**, then **Download ZIP**.
3. Choose a permanent folder and unzip the project there. Optional suggestions are `~/Documents/youtube-digest` on macOS or Linux, or `%USERPROFILE%\Documents\youtube-digest` on Windows. You may use a different folder.
4. In Chrome, open `chrome://extensions`.
5. Turn on **Developer mode**.
6. Click **Load unpacked**.
7. Select the exact project folder you chose, which must contain `manifest.json`.
8. Pin YouTube Digest from Chrome's Extensions menu if you want quick access.

Because this is an unpacked extension, it does not update automatically. After downloading an update or changing local files, click **Reload** on the YouTube Digest card at `chrome://extensions`, then refresh open YouTube and Bilibili tabs. Moving or deleting the source folder breaks the unpacked extension until you load it again from the new location.

## Set up your API keys

YouTube Digest can use two keys under your own provider accounts:

1. A **Supadata API key** to retrieve YouTube transcripts. It is not used for Bilibili.
2. An **AI provider API key** for overviews, explanations, translation, and automatic note polishing on either platform.

Both fields can be left blank until you use the matching feature. Reading an original Bilibili subtitle track does not require either key, but Bilibili may require you to be signed in on its website before it lists subtitle tracks.

### Get a Supadata API key

1. Open the official [Supadata sign-up page](https://dash.supadata.ai/auth/sign-up).
2. Create an account and complete the short onboarding flow.
3. Supadata generates an API key automatically during onboarding.
4. Open the [Supadata dashboard](https://dash.supadata.ai/) whenever you need to find or manage the key.
5. Copy the key and paste it into **Supadata API key** in YouTube Digest Settings.

See the [official Supadata documentation](https://docs.supadata.ai/) if the dashboard flow changes.

### Configure an AI provider

1. Open **Settings** and choose a provider preset: the default GPT-5.6 SOL gateway, OpenAI, DeepSeek, or OpenRouter.
2. For another OpenAI-compatible service, choose **Custom OpenAI-compatible provider** and enter its HTTPS API base URL and model name.
3. Create or rotate an API key in that provider's dashboard. If a key was ever pasted into a chat, screenshot, log, or source file, revoke it and create a new one.
4. Paste the key into **AI provider API key** and save. Chrome will ask for access to the selected provider domain; allow it to enable requests.
5. Check the provider's quota, rate limits, terms, retention policy, and pricing before using AI features.

Open **Settings** from the side panel. You can also open the YouTube Digest **Options** page from its card at `chrome://extensions` or by right-clicking its toolbar icon. Paste keys only into these Settings fields. Never paste a key into an AI chat, repository file, screenshot, or public message.

The default preset uses this OpenAI-compatible gateway and model:

```text
Endpoint: https://aws2.vling.org/v1/chat/completions
Model: gpt-5.6-sol
```

The provider, base URL, model, and API key are editable in Settings. Requests use the OpenAI-compatible Chat Completions format. The extension requests only the selected provider origin through Chrome's optional host permission flow. Never add an API key to a customization prompt or chat.

Keys and settings are stored in Chrome's local extension storage on your device. Release builds do not include or use `config.js`.

## Use YouTube Digest

### YouTube

1. Open a standard YouTube watch page with captions.
2. Click the YouTube Digest extension icon to open the side panel.
3. Read the timestamped transcript, or choose **Original**, **中文**, or **双语**.
4. Open **Overview** when you want AI-generated chapters and key quotes.
5. Select transcript text when you want an AI explanation.
6. Save a note from the player or a key quote, then revisit it from **Notes**.

### Bilibili

1. Sign in to Bilibili in Chrome, then open a standard `https://www.bilibili.com/video/BV...` page with a native or AI subtitle track.
2. If it is a multi-part video, open the part you want first. Each `?p=` part has its own transcript, cache, translation, and notes.
3. Click **Digest** in the Bilibili video toolbar, or click the YouTube Digest extension icon, to open the side panel.
4. Read, translate, search, export, or analyze the transcript just as you would on YouTube. Clicking a timestamp seeks the Bilibili player.
5. Move the pointer over the player and click **Note**, or press `n` while you are not typing, to save the current moment. The note is attached to the exact `BV` video and `?p=` part.

## What works today

- Google Chrome 116 or newer, using the Side Panel API.
- Standard `youtube.com/watch` video pages.
- Standard desktop `www.bilibili.com/video/BV...` pages, including `?p=` multi-part videos.
- Native subtitle tracks returned by Supadata. YouTube Digest prefers English when available, but may show another native language.
- Native or AI subtitle tracks listed by Bilibili. The extension prefers the active subtitle language. When no active track is available, it avoids translated tracks first, then prefers Chinese, English, and other available languages. Version 1.3.4 verifies the current `BV` ID, `?p=` part, CID, subtitle URL, and timing before accepting a track, and automatically discards older Bilibili digest caches.
- Original, Simplified Chinese, and aligned bilingual transcript views.
- AI overviews, selected-text explanations, translation, and automatic note polishing.
- Local notes and a local cache for recent transcript and digest results.
- GPT-5.6 SOL through `aws2.vling.org` by default, plus OpenAI, DeepSeek, OpenRouter, and custom OpenAI-compatible providers configured in Settings.

YouTube Shorts, live streams, private or access-restricted videos, and videos without an available native transcript may not work. On Bilibili, bangumi pages, paid courses, live streams, mobile pages, and subtitles burned into the picture are not supported. Firefox, Safari, mobile browsers, and other Chromium browsers are not currently tested or supported.

Bilibili may hide its subtitle list when you are signed out. A visible subtitle in the picture is not necessarily an extractable subtitle track. If the extension asks you to sign in, sign in to Bilibili, refresh the video tab, and retry.

YouTube Digest forces Supadata's `mode=native`. It does not request AI-generated transcripts or perform local audio transcription when native captions are unavailable.

## Supadata free tier and request costs

Current as of August 9, 2026, the [Supadata pricing page](https://supadata.ai/pricing) lists a free tier with **100 credits per month**, no credit card required. Unused credits do not roll over. Supadata pricing can change, so check the current page before relying on these numbers.

The [Supadata transcript documentation](https://docs.supadata.ai/get-transcript) describes the transcript request modes and credit behavior:

- A native transcript request uses **1 credit**, regardless of video duration.
- A generated transcript costs **2 credits per video minute**. YouTube Digest does not use this path because it forces `mode=native`.
- An unavailable native lookup returned as HTTP `206` still uses **1 credit**.

With the current native-only behavior, the free tier can cover roughly 100 transcript lookups per month when each request succeeds once. Retries and unavailable-caption lookups also consume credits, so actual successful-video coverage can be lower.

AI provider usage is separate from Supadata. Each provider may apply its own quota, rate limits, subscription rules, or charges. YouTube Digest does not collect payments or resell access. Check the selected provider's dashboard for current pricing.

Translation is lazy and progressive. Cached segments are reused, and only rows you request by scrolling into them incur calls. Retries, provider behavior, and pricing changes can increase the final cost.

## Remix it with your coding agent

This is a personal remix project. Upstream issues and pull requests are not accepted. If something breaks or you want a new feature, download or fork your own copy and ask your coding agent to fix, remix, or personalize it for you.

YouTube Digest uses plain HTML, CSS, and JavaScript with no build step, so it is a friendly starting point for agent-assisted projects. Ideas to try:

- Add more translation languages and let each person choose a learning language.
- Create customized summary templates for lectures, interviews, tutorials, reviews, or research talks.
- Build a vocabulary notebook that saves a word, its sentence, meaning, and video timestamp.
- Export notes and vocabulary to Markdown, CSV, Anki, or another study tool.
- Add personal topic filters that highlight the chapters most relevant to a goal.
- Add optional local-model support for a different privacy and cost tradeoff.
- Improve accessibility with keyboard navigation, font controls, and higher-contrast themes.

Ask your agent to preserve the bring-your-own-key model, keep secrets out of source files, run the checks below, and test the remix on real videos.

If you want another AI provider or model, first open the exact YouTube Digest project folder that Chrome loaded through **Load unpacked** in your coding agent. Then open YouTube Digest Settings and use **Copy customization prompt**. Replace the `[PROVIDER]` and `[MODEL]` placeholders before sending it. Do not include any API key in the prompt or chat. After the agent updates your local copy, enter the key yourself in the Settings field it identifies.

## Privacy and data flow

YouTube Digest makes provider requests directly from the extension:

1. For YouTube, it sends a canonical watch URL to Supadata to request the native transcript.
2. For Bilibili, the content script requests video metadata, the available subtitle list, and the selected subtitle document directly from Bilibili using the browser-managed Bilibili session. It never reads or stores your Bilibili cookie.
3. It sends the transcript and relevant video metadata directly to the AI provider selected in Settings only when you request AI features.
4. Focused features send only the content they need, such as selected text with context or small transcript batches for translation.
5. It stores keys, settings, notes, and recent cache entries locally in Chrome.

There is no YouTube Digest account system, advertising, analytics, or telemetry. Supadata and the selected AI provider receive data under their own terms and privacy policies. See [PRIVACY.md](PRIVACY.md) for details.

## Troubleshooting

### The Digest button is missing on a YouTube video

- At `chrome://extensions`, find YouTube Digest and click **Reload**, then refresh the YouTube tab.
- Confirm that you are on a standard `https://www.youtube.com/watch?...` page, not a Short, embed, or live page.
- The current version automatically follows YouTube when its responsive action bar changes. Wait a moment after the page finishes loading.
- If you have an older downloaded copy, resizing the YouTube window horizontally once may reveal the button. Then download the latest version so resizing is no longer required.
- If it is still missing, ask your coding agent to inspect the content script on that exact video page.

### The Digest or Note button is missing on a Bilibili video

- At `chrome://extensions`, find YouTube Digest and click **Reload**, then refresh the Bilibili tab. Reloading the extension alone does not update an already-open page.
- Confirm that the page uses the standard desktop `https://www.bilibili.com/video/BV...` format. Bangumi, live, course, and mobile pages are not supported.
- Wait for the Bilibili toolbar and player to finish loading after opening a video or changing `?p=`. The **Digest** control appears in the video toolbar.
- Move the pointer inside the video player to reveal **Note**. It stays hidden while the player is idle so it does not cover the video.
- If Bilibili replaced its page controls but a button did not move, resize the window once. If the problem continues, ask your coding agent to inspect that exact page.

### The side panel does not open

- Confirm that you are on a standard `https://www.youtube.com/watch?...` or `https://www.bilibili.com/video/BV...` page.
- At `chrome://extensions`, confirm YouTube Digest is enabled and click **Reload**.
- Refresh the YouTube tab after reloading the extension.
- Ask your coding agent to inspect the extension if the problem continues.

### YouTube Digest asks for setup

- Add a Supadata key before retrieving YouTube transcripts.
- Add an AI provider key before using overviews, explanations, translation, or automatic note polishing.
- Original Bilibili transcripts do not require either API key, but Bilibili may require a signed-in website session.
- Choose the intended provider and confirm its base URL, model, and API key. Chrome may show a permission prompt for a new provider domain.
- When changing the provider destination, the extension clears the previous key unless you enter a new key in the same save action, so it cannot be sent to the wrong provider.

### No transcript is found

- Confirm the video is public and has native captions.
- Check your Supadata key, remaining credits, rate limit, and account status.
- Remember that unavailable native lookups and manual retries may still consume credits.

YouTube Digest will not fall back to generated transcription.

### Bilibili asks you to sign in or finds no subtitle

- Sign in at `www.bilibili.com`, refresh the video tab, and click the extension icon again.
- Confirm the page is a standard `/video/BV...` URL rather than bangumi, live, course, or mobile content.
- Switch to the intended `?p=` part before opening the digest.
- Confirm the player offers a selectable native or AI subtitle track. Text burned into the video image cannot be extracted.
- Allow several seconds for the extension to retry and verify Bilibili metadata. It can make up to 10 attempts before reporting an error.
- A subtitle mismatch error means Bilibili did not return a track that could be safely matched to the current video and part. Refresh the page and retry; the extension deliberately does not display the unverified track.
- After reloading this unpacked extension, refresh already-open Bilibili tabs so the new content script is installed.

### AI requests fail

- A `401` or `403` usually means the selected provider key or model access is invalid.
- A `429` usually means the selected provider account reached a rate or quota limit.
- Confirm the key was newly generated in the selected provider account and that the account can access the configured model.
- If you adapted a local copy for another model, use the Settings customization prompt again and ask your coding agent to inspect that local implementation.

Never share API keys, private transcripts, or personal notes in chats, screenshots, or logs.

## Checks for coding agents

Ask your coding agent to run these commands after changing the project:

```bash
npm test
npm run check
npm run package
```

The agent should also reload the unpacked extension in Chrome and test real YouTube and Bilibili videos. Automated checks do not prove that live provider requests and page interactions work.

## License

MIT. See [LICENSE](LICENSE).
