/**
 * Bilibili page controls.
 *
 * This module owns only Bilibili DOM integration. Transcript retrieval stays
 * in bilibili-content.js, while note storage and side-panel opening continue
 * through the existing background message contracts.
 */
var YTD_BILIBILI_BUTTONS = (() => {
  const DIGEST_BUTTON_ID = "ytd-bilibili-digest-button";
  const NOTE_BUTTON_ID = "ytd-bilibili-note-button";
  const TOAST_ID = "ytd-bilibili-note-toast";
  const TOOLBAR_SELECTOR =
    "#arc_toolbar_report.video-toolbar-container, .video-toolbar-container";
  const PLAYER_HOST_SELECTOR =
    ".bpx-player-container .bpx-player-primary-area, " +
    "#bilibili-player .bpx-player-primary-area, " +
    ".bpx-player-primary-area";
  const RELEVANT_HOST_SELECTOR =
    "#arc_toolbar_report, .video-toolbar-container, #bilibili-player, " +
    ".bpx-player-container, .bpx-player-primary-area";

  let digestButton = null;
  let noteButton = null;
  let noteHost = null;
  let noteHostHandlers = null;
  let noteHideTimer = null;
  let noteRestoreTimer = null;
  let toastTimer = null;
  let reconcileTimer = null;
  let navigationTimer = null;
  let pageObserver = null;
  let hostResizeObserver = null;
  let playerTransition = null;
  let boundPlayerVideo = null;
  let boundPlayerSignature = "";
  let activeRefPlayerSignature = "";
  let initialized = false;
  let waitingForDomReady = false;
  let activeCacheKey = "";
  let lastUrl = "";
  let uiGeneration = 0;
  let noteSaveInFlight = null;

  const handleResize = () => scheduleReconciliation(120);

  function mediaSignature(video) {
    if (!video) return "";
    const source =
      video.currentSrc || video.src || video.getAttribute?.("src") || "";
    const duration = Number(video.duration);
    return `${String(source)}|${Number.isFinite(duration) ? duration : ""}`;
  }

  function videoElementForHost(host) {
    if (!host) return null;
    const playerRoot =
      host.closest?.(".bpx-player-container, #bilibili-player") || host;
    return (
      host.querySelector?.("video") || playerRoot.querySelector?.("video") || null
    );
  }

  function clearPlayerTransition() {
    if (!playerTransition) return;
    const { video, handleMediaChange } = playerTransition;
    for (const eventName of ["emptied", "loadedmetadata", "durationchange"]) {
      video?.removeEventListener?.(eventName, handleMediaChange);
    }
    playerTransition = null;
  }

  function beginPlayerTransition(previousVideo, previousSignature = "") {
    clearPlayerTransition();
    if (!previousVideo) return;
    const transition = {
      video: previousVideo,
      signature: previousSignature || mediaSignature(previousVideo),
      mediaEventObserved: false,
      handleMediaChange: null,
    };
    transition.handleMediaChange = () => {
      if (playerTransition !== transition) return;
      transition.mediaEventObserved = true;
      scheduleReconciliation(40);
    };
    for (const eventName of ["emptied", "loadedmetadata", "durationchange"]) {
      previousVideo.addEventListener?.(eventName, transition.handleMediaChange);
    }
    playerTransition = transition;
  }

  function playerReadyForActiveRef(video) {
    if (!video) return false;
    if (!playerTransition) return true;
    if (
      video !== playerTransition.video ||
      playerTransition.mediaEventObserved ||
      mediaSignature(video) !== playerTransition.signature
    ) {
      clearPlayerTransition();
      return true;
    }
    return false;
  }

  function activeVideoRef() {
    const href = String(window.location?.href || "");
    if (!YTD_VIDEO.isSupportedVideoUrl(href)) return null;
    const ref = YTD_VIDEO.parseVideoUrl(href);
    return ref?.platform === "bilibili" ? ref : null;
  }

  function isVisible(element) {
    if (!element || !element.isConnected) return false;
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    const style = window.getComputedStyle(element);
    return style.display !== "none" && style.visibility !== "hidden";
  }

  function findDigestButtonHost() {
    return (
      Array.from(document.querySelectorAll(TOOLBAR_SELECTOR)).find(
        (toolbar) =>
          isVisible(toolbar) &&
          toolbar.querySelector(".video-toolbar-left") &&
          toolbar.querySelector(".video-toolbar-right"),
      ) || null
    );
  }

  function findNoteButtonHost() {
    return (
      Array.from(document.querySelectorAll(PLAYER_HOST_SELECTOR)).find(
        (host) => isVisible(host) && !!videoElementForHost(host),
      ) || null
    );
  }

  function setDigestCompactMode(button, toolbar) {
    const label = button.querySelector(".ytd-bilibili-digest-label");
    const compact = toolbar.getBoundingClientRect().width < 700;
    if (label) label.style.display = compact ? "none" : "inline";
    button.style.width = compact ? "32px" : "90px";
    button.style.padding = compact ? "0" : "0 10px";
    button.style.gap = compact ? "0" : "6px";
  }

  function createDigestButton() {
    const button = document.createElement("button");
    button.id = DIGEST_BUTTON_ID;
    button.type = "button";
    button.title = "Open YouTube Digest";
    button.setAttribute("aria-label", "Open YouTube Digest");
    button.style.cssText = `
      align-self: center;
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: 0 0 auto;
      height: 28px;
      width: 90px;
      padding: 0 10px;
      gap: 6px;
      border: 0;
      border-radius: 6px;
      background: #c8674f;
      color: #ffffff;
      font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
      font-size: 13px;
      font-weight: 650;
      letter-spacing: 0;
      line-height: 1;
      white-space: nowrap;
      cursor: pointer;
      box-shadow: 0 2px 7px rgba(200, 103, 79, 0.25);
      transition: background 0.16s ease, box-shadow 0.16s ease, transform 0.16s ease;
    `;

    const mark = document.createElement("span");
    mark.textContent = "D";
    mark.setAttribute("aria-hidden", "true");
    mark.style.cssText = `
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 16px;
      height: 16px;
      flex: 0 0 16px;
      border: 1px solid rgba(255, 255, 255, 0.72);
      border-radius: 3px;
      font-size: 10px;
      font-weight: 750;
      letter-spacing: 0;
    `;

    const label = document.createElement("span");
    label.className = "ytd-bilibili-digest-label";
    label.textContent = "Digest";
    button.appendChild(mark);
    button.appendChild(label);

    button.addEventListener("mouseenter", () => {
      button.style.background = "#b25742";
      button.style.boxShadow = "0 3px 10px rgba(200, 103, 79, 0.32)";
      button.style.transform = "translateY(-1px)";
    });
    button.addEventListener("mouseleave", () => {
      button.style.background = "#c8674f";
      button.style.boxShadow = "0 2px 7px rgba(200, 103, 79, 0.25)";
      button.style.transform = "translateY(0)";
    });
    button.addEventListener("click", async (event) => {
      event.preventDefault();
      event.stopPropagation();
      button.disabled = true;
      button.setAttribute("aria-busy", "true");
      try {
        const result = await chrome.runtime.sendMessage({
          action: "openSidePanel",
        });
        if (!result?.success) {
          throw new Error(result?.error || "Could not open the side panel.");
        }
      } catch (error) {
        showStatusToast(
          "Could not open YouTube Digest",
          error?.message || "Please use the Chrome extension icon.",
          true,
        );
      } finally {
        if (button.isConnected) {
          button.disabled = false;
          button.removeAttribute("aria-busy");
        }
      }
    });

    digestButton = button;
    return button;
  }

  function reconcileDigestButton() {
    const existing = Array.from(
      document.querySelectorAll(`#${DIGEST_BUTTON_ID}`),
    );
    const toolbar = findDigestButtonHost();
    if (!toolbar) return false;

    let button = existing.find((candidate) => candidate === digestButton);
    if (!button) {
      existing.forEach((candidate) => candidate.remove());
      button = createDigestButton();
    }
    existing.forEach((candidate) => {
      if (candidate !== button) candidate.remove();
    });

    const rightGroup = toolbar.querySelector(".video-toolbar-right");
    if (button.parentElement !== toolbar) {
      toolbar.insertBefore(button, rightGroup || null);
    } else if (rightGroup && button.nextElementSibling !== rightGroup) {
      toolbar.insertBefore(button, rightGroup);
    }
    setDigestCompactMode(button, toolbar);
    return true;
  }

  function createNoteButton() {
    const button = document.createElement("button");
    button.id = NOTE_BUTTON_ID;
    button.type = "button";
    button.title = "Save a timestamped note";
    button.setAttribute("aria-label", "Save a timestamped note");
    button.setAttribute("aria-hidden", "true");
    button.tabIndex = -1;
    button.style.cssText = `
      position: absolute;
      top: 14px;
      right: 14px;
      z-index: 80;
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 82px;
      height: 34px;
      padding: 0 12px;
      gap: 6px;
      border: 1px solid rgba(255, 255, 255, 0.22);
      border-radius: 6px;
      background: rgba(200, 103, 79, 0.96);
      color: #ffffff;
      font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
      font-size: 13px;
      font-weight: 650;
      letter-spacing: 0;
      line-height: 1;
      white-space: nowrap;
      cursor: pointer;
      opacity: 0;
      pointer-events: none;
      transform: translateY(-4px);
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
      transition: opacity 0.16s ease, transform 0.16s ease, background 0.16s ease, box-shadow 0.16s ease;
    `;

    const mark = document.createElement("span");
    mark.textContent = "+";
    mark.setAttribute("aria-hidden", "true");
    mark.style.cssText = `
      font-size: 17px;
      font-weight: 500;
      line-height: 1;
      letter-spacing: 0;
    `;
    const label = document.createElement("span");
    label.className = "ytd-bilibili-note-label";
    label.textContent = "Note";
    button.appendChild(mark);
    button.appendChild(label);

    button.addEventListener("mouseenter", () => {
      button.style.background = "#b25742";
      button.style.boxShadow = "0 6px 18px rgba(0, 0, 0, 0.34)";
      showNoteButton();
      resetNoteHideTimer();
    });
    button.addEventListener("mouseleave", () => {
      button.style.background = "rgba(200, 103, 79, 0.96)";
      button.style.boxShadow = "0 4px 14px rgba(0, 0, 0, 0.28)";
    });
    button.addEventListener("focus", showNoteButton);
    button.addEventListener("blur", resetNoteHideTimer);
    button.addEventListener("click", async (event) => {
      event.preventDefault();
      event.stopPropagation();
      await saveCurrentNote();
    });

    noteButton = button;
    return button;
  }

  function showNoteButton() {
    if (!noteButton?.isConnected) return;
    noteButton.style.opacity = "1";
    noteButton.style.pointerEvents = "auto";
    noteButton.style.transform = "translateY(0)";
    noteButton.setAttribute("aria-hidden", "false");
    noteButton.tabIndex = 0;
  }

  function hideNoteButton() {
    if (!noteButton?.isConnected || noteSaveInFlight) return;
    noteButton.style.opacity = "0";
    noteButton.style.pointerEvents = "none";
    noteButton.style.transform = "translateY(-4px)";
    noteButton.setAttribute("aria-hidden", "true");
    noteButton.tabIndex = -1;
  }

  function resetNoteHideTimer() {
    clearTimeout(noteHideTimer);
    noteHideTimer = setTimeout(() => {
      noteHideTimer = null;
      hideNoteButton();
    }, 2200);
  }

  function unbindNoteHost() {
    if (!noteHost || !noteHostHandlers) return;
    noteHost.removeEventListener("mouseenter", noteHostHandlers.enter);
    noteHost.removeEventListener("mousemove", noteHostHandlers.move);
    noteHost.removeEventListener("mouseleave", noteHostHandlers.leave);
    noteHost = null;
    noteHostHandlers = null;
  }

  function bindNoteHost(host) {
    if (host === noteHost && noteHostHandlers) return;
    unbindNoteHost();
    noteHost = host;
    noteHostHandlers = {
      enter: () => {
        showNoteButton();
        resetNoteHideTimer();
      },
      move: () => {
        showNoteButton();
        resetNoteHideTimer();
      },
      leave: () => {
        clearTimeout(noteHideTimer);
        noteHideTimer = null;
        hideNoteButton();
      },
    };
    host.addEventListener("mouseenter", noteHostHandlers.enter);
    host.addEventListener("mousemove", noteHostHandlers.move);
    host.addEventListener("mouseleave", noteHostHandlers.leave);
  }

  function reconcileNoteButton() {
    const existing = Array.from(
      document.querySelectorAll(`#${NOTE_BUTTON_ID}`),
    );
    const host = findNoteButtonHost();
    if (!host) return false;
    const video = videoElementForHost(host);
    if (!playerReadyForActiveRef(video)) {
      existing.forEach((candidate) => candidate.remove());
      noteButton = null;
      boundPlayerVideo = null;
      boundPlayerSignature = "";
      unbindNoteHost();
      return false;
    }

    let button = existing.find((candidate) => candidate === noteButton);
    if (!button) {
      existing.forEach((candidate) => candidate.remove());
      button = createNoteButton();
    }
    existing.forEach((candidate) => {
      if (candidate !== button) candidate.remove();
    });
    if (button.parentElement !== host) host.appendChild(button);
    bindNoteHost(host);
    boundPlayerVideo = video;
    boundPlayerSignature = mediaSignature(video);
    if (!activeRefPlayerSignature) {
      activeRefPlayerSignature = boundPlayerSignature;
    }
    return true;
  }

  function extractPageVideoInfo() {
    const title = document.querySelector(
      "h1.video-title, .video-info-title h1, h1",
    );
    const channel = document.querySelector(
      "a.up-name, .up-name, .up-info-container a[href*='space.bilibili.com']",
    );
    return {
      title: title?.textContent?.trim() || "Untitled Bilibili video",
      channelName: channel?.textContent?.trim() || "",
    };
  }

  function setNoteButtonState(state) {
    if (!noteButton?.isConnected) return;
    const label = noteButton.querySelector(".ytd-bilibili-note-label");
    const values = {
      idle: { text: "Note", background: "rgba(200, 103, 79, 0.96)" },
      saving: { text: "Saving", background: "#9d513f" },
      saved: { text: "Saved", background: "#3f7652" },
      error: { text: "Retry", background: "#a5413f" },
    };
    const value = values[state] || values.idle;
    if (label) label.textContent = value.text;
    noteButton.style.background = value.background;
    noteButton.disabled = state === "saving";
    noteButton.setAttribute("aria-busy", String(state === "saving"));
    showNoteButton();
  }

  function showStatusToast(title, message, isError = false, note = null) {
    document.getElementById(TOAST_ID)?.remove();
    clearTimeout(toastTimer);

    const toast = document.createElement("div");
    toast.id = TOAST_ID;
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    toast.style.cssText = `
      position: fixed;
      right: 22px;
      bottom: 22px;
      z-index: 999999;
      box-sizing: border-box;
      width: min(360px, calc(100vw - 44px));
      padding: 14px 16px;
      border: 1px solid ${isError ? "#e6b8b5" : "#e5ddd2"};
      border-radius: 8px;
      background: #ffffff;
      color: #29251f;
      box-shadow: 0 12px 30px rgba(35, 30, 24, 0.2);
      font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
      letter-spacing: 0;
    `;

    const heading = document.createElement("div");
    heading.textContent = title;
    heading.style.cssText = `
      margin: 0 0 5px;
      color: ${isError ? "#a5413f" : "#3f7652"};
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0;
    `;
    const body = document.createElement("div");
    body.textContent = String(message || "").slice(0, 500);
    body.style.cssText = `
      font-size: 12px;
      line-height: 1.5;
      letter-spacing: 0;
    `;
    toast.appendChild(heading);
    toast.appendChild(body);

    if (note?.timestampedUrl) {
      const copyButton = document.createElement("button");
      copyButton.type = "button";
      copyButton.textContent = "Copy timestamped link";
      copyButton.style.cssText = `
        margin: 10px 0 0;
        padding: 0;
        border: 0;
        background: transparent;
        color: #c8674f;
        font: inherit;
        font-size: 12px;
        font-weight: 650;
        letter-spacing: 0;
        cursor: pointer;
      `;
      copyButton.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(note.timestampedUrl);
          copyButton.textContent = "Link copied";
        } catch (_error) {
          copyButton.textContent = "Could not copy link";
        }
      });
      toast.appendChild(copyButton);
    }

    document.body.appendChild(toast);
    toastTimer = setTimeout(() => {
      toastTimer = null;
      toast.remove();
    }, 5000);
  }

  async function saveCurrentNote() {
    if (noteSaveInFlight) return noteSaveInFlight;

    const ref = activeVideoRef();
    const video = videoElementForHost(noteHost);
    if (!ref || !video || !playerReadyForActiveRef(video)) {
      showStatusToast(
        "Could not save note",
        "The Bilibili player is not ready. Refresh this video and try again.",
        true,
      );
      return { success: false, error: "Bilibili player unavailable" };
    }

    const generation = uiGeneration;
    const initialMediaSignature = mediaSignature(video);
    const timestamp = Math.max(0, Math.floor(Number(video.currentTime) || 0) - 3);
    const fallbackInfo = extractPageVideoInfo();
    clearTimeout(noteRestoreTimer);
    noteRestoreTimer = null;
    setNoteButtonState("saving");

    let savePromise;
    savePromise = (async () => {
      let videoInfo = fallbackInfo;
      try {
        videoInfo = {
          ...fallbackInfo,
          ...(await YTD_BILIBILI.getVideoInfo(ref)),
        };
      } catch (_error) {
        // DOM metadata is enough when the public view endpoint is unavailable.
      }

      const current = activeVideoRef();
      const currentVideo = videoElementForHost(noteHost);
      if (
        generation !== uiGeneration ||
        current?.cacheKey !== ref.cacheKey ||
        currentVideo !== video ||
        mediaSignature(video) !== initialMediaSignature
      ) {
        throw new Error(
          "The Bilibili player changed before the note could be saved.",
        );
      }

      YTD_BILIBILI.currentRef(ref);
      const result = await chrome.runtime.sendMessage({
        action: "saveNote",
        video: ref,
        timestamp,
        videoTitle: videoInfo.title,
        channelName: videoInfo.channelName,
      });
      if (!result?.success) {
        throw new Error(result?.error || "Could not save this note.");
      }

      const savedRef = activeVideoRef();
      if (generation === uiGeneration && savedRef?.cacheKey === ref.cacheKey) {
        setNoteButtonState("saved");
        showStatusToast(
          "Note saved",
          `${result.note.timestamp} - ${result.note.text}`,
          false,
          result.note,
        );
      }
      return result;
    })()
      .catch((error) => {
        if (generation === uiGeneration) {
          setNoteButtonState("error");
          showStatusToast(
            "Could not save note",
            error?.message || "Please try again.",
            true,
          );
        }
        return { success: false, error: error?.message || "Note save failed" };
      })
      .finally(() => {
        if (noteSaveInFlight !== savePromise) return;
        noteSaveInFlight = null;
        noteRestoreTimer = setTimeout(() => {
          noteRestoreTimer = null;
          if (generation === uiGeneration) {
            setNoteButtonState("idle");
            resetNoteHideTimer();
          }
        }, 1800);
      });

    noteSaveInFlight = savePromise;
    return savePromise;
  }

  function cleanupInjectedUi() {
    uiGeneration += 1;
    document
      .querySelectorAll(`#${DIGEST_BUTTON_ID}, #${NOTE_BUTTON_ID}`)
      .forEach((element) => element.remove());
    document.getElementById(TOAST_ID)?.remove();
    digestButton = null;
    noteButton = null;
    noteSaveInFlight = null;
    boundPlayerVideo = null;
    boundPlayerSignature = "";
    activeRefPlayerSignature = "";
    unbindNoteHost();
    clearTimeout(noteHideTimer);
    clearTimeout(noteRestoreTimer);
    clearTimeout(toastTimer);
    noteHideTimer = null;
    noteRestoreTimer = null;
    toastTimer = null;
  }

  function reconcilePageButtons() {
    const ref = activeVideoRef();
    const nextCacheKey = ref?.cacheKey || "";
    if (nextCacheKey !== activeCacheKey) {
      const previousHost = findNoteButtonHost();
      const currentDomVideo = videoElementForHost(previousHost);
      const previousVideo = boundPlayerVideo;
      const previousSignature = activeRefPlayerSignature;
      const shouldWaitForPlayer = !!activeCacheKey && !!nextCacheKey;
      const playerAlreadyChanged =
        !!previousSignature &&
        mediaSignature(currentDomVideo) !== previousSignature;
      cleanupInjectedUi();
      if (shouldWaitForPlayer && !playerAlreadyChanged) {
        beginPlayerTransition(previousVideo, previousSignature);
      }
      else clearPlayerTransition();
      activeCacheKey = nextCacheKey;
    }
    if (!ref) {
      clearPlayerTransition();
      refreshObservedHosts();
      return { digest: false, note: false };
    }
    const result = {
      digest: reconcileDigestButton(),
      note: reconcileNoteButton(),
    };
    refreshObservedHosts();
    return result;
  }

  function refreshObservedHosts() {
    if (!hostResizeObserver) return;
    hostResizeObserver.disconnect();
    const candidates = document.querySelectorAll(
      `${TOOLBAR_SELECTOR}, ${PLAYER_HOST_SELECTOR}`,
    );
    Array.from(candidates).forEach((host) => hostResizeObserver.observe(host));
  }

  function scheduleReconciliation(delay = 100) {
    if (reconcileTimer) return;
    reconcileTimer = setTimeout(() => {
      reconcileTimer = null;
      reconcilePageButtons();
    }, delay);
  }

  function mutationTouchesRelevantHost(records) {
    return records.some((record) => {
      const candidates = [
        record.target,
        ...Array.from(record.addedNodes || []),
        ...Array.from(record.removedNodes || []),
      ];
      return candidates.some(
        (node) =>
          node?.nodeType === 1 &&
          (node.matches?.(RELEVANT_HOST_SELECTOR) ||
            node.querySelector?.(RELEVANT_HOST_SELECTOR)),
      );
    });
  }

  function handlePageMutation(records) {
    const currentUrl = String(window.location?.href || "");
    const urlChanged = currentUrl !== lastUrl;
    const buttonMissing =
      !digestButton?.isConnected || !noteButton?.isConnected;
    if (urlChanged) lastUrl = currentUrl;
    if (urlChanged || buttonMissing || mutationTouchesRelevantHost(records)) {
      scheduleReconciliation(urlChanged ? 80 : 120);
    }
  }

  function handlePossibleNavigation() {
    const currentUrl = String(window.location?.href || "");
    if (currentUrl === lastUrl) {
      if (playerTransition) scheduleReconciliation(40);
      return;
    }
    lastUrl = currentUrl;
    scheduleReconciliation(80);
  }

  function handleNoteKeyboardShortcut(event) {
    if (!activeVideoRef() || (event.key !== "n" && event.key !== "N")) return;
    const active = document.activeElement;
    if (
      active &&
      (active.tagName === "INPUT" ||
        active.tagName === "TEXTAREA" ||
        active.isContentEditable)
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    showNoteButton();
    resetNoteHideTimer();
    saveCurrentNote();
  }

  function init() {
    if (initialized) return;
    initialized = true;
    lastUrl = String(window.location?.href || "");
    reconcilePageButtons();

    pageObserver = new MutationObserver(handlePageMutation);
    pageObserver.observe(document.body, { childList: true, subtree: true });
    if (typeof ResizeObserver !== "undefined") {
      hostResizeObserver = new ResizeObserver(() => scheduleReconciliation(120));
      refreshObservedHosts();
    }
    navigationTimer = setInterval(handlePossibleNavigation, 500);
    window.addEventListener("resize", handleResize);
    window.addEventListener("popstate", handlePossibleNavigation);
    document.addEventListener("keydown", handleNoteKeyboardShortcut);
  }

  function destroy() {
    if (waitingForDomReady) {
      document.removeEventListener("DOMContentLoaded", handleDomReady);
      waitingForDomReady = false;
    }
    if (!initialized) {
      clearPlayerTransition();
      return;
    }
    initialized = false;
    pageObserver?.disconnect();
    pageObserver = null;
    hostResizeObserver?.disconnect();
    hostResizeObserver = null;
    clearInterval(navigationTimer);
    clearTimeout(reconcileTimer);
    navigationTimer = null;
    reconcileTimer = null;
    window.removeEventListener("resize", handleResize);
    window.removeEventListener("popstate", handlePossibleNavigation);
    document.removeEventListener("keydown", handleNoteKeyboardShortcut);
    cleanupInjectedUi();
    clearPlayerTransition();
    activeCacheKey = "";
    lastUrl = "";
  }

  function handleDomReady() {
    waitingForDomReady = false;
    init();
  }

  function start() {
    if (document.readyState === "loading") {
      if (waitingForDomReady) return;
      waitingForDomReady = true;
      document.addEventListener("DOMContentLoaded", handleDomReady, {
        once: true,
      });
      return;
    }
    init();
  }

  return {
    DIGEST_BUTTON_ID,
    NOTE_BUTTON_ID,
    activeVideoRef,
    cleanupInjectedUi,
    createDigestButton,
    createNoteButton,
    destroy,
    findDigestButtonHost,
    findNoteButtonHost,
    handlePageMutation,
    init,
    reconcileDigestButton,
    reconcileNoteButton,
    reconcilePageButtons,
    saveCurrentNote,
    setDigestCompactMode,
    start,
    videoElementForHost,
  };
})();

if (
  typeof chrome !== "undefined" &&
  chrome.runtime?.sendMessage &&
  typeof document !== "undefined"
) {
  YTD_BILIBILI_BUTTONS.start();
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = YTD_BILIBILI_BUTTONS;
}
