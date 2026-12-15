const defaultGift = {
  smallMessage: "",
  message: "",
  accent: "#ff465f",
  initialVolume: 0.15,
  gifts: []
};

const builderScreen = document.querySelector('[data-screen="builder"]');
const giftScreen = document.querySelector('[data-screen="gift"]');
const revealScreen = document.querySelector('[data-screen="reveal"]');
const giftForm = document.getElementById("giftForm");
const unwrapButton = document.getElementById("unwrapButton");
const giftVideos = [...document.querySelectorAll(".gift-video")];
const videoSlices = [...document.querySelectorAll(".video-slice")];
const videoGrid = document.querySelector(".video-grid");
const layoutSection = document.getElementById("layoutSection");
const videoLayout = document.getElementById("videoLayout");
const messageLine = document.getElementById("messageLine");
const revealTitle = document.getElementById("reveal-title");
const coverEyebrow = document.getElementById("cover-eyebrow");
const coverTitle = document.getElementById("cover-title");
const gameList = document.getElementById("gameList");
const keyList = document.getElementById("keyList");
const copyFeedback = document.getElementById("copyFeedback");
const formFeedback = document.getElementById("formFeedback");
const linkFeedback = document.getElementById("linkFeedback");
const audioButton = document.getElementById("audioButton");
const volumeSlider = document.getElementById("volumeSlider");
const videoOverlay = document.querySelector(".video-overlay");
const accentColor = document.getElementById("accentColor");
let giftData = defaultGift;
let activeAudioIndex = 0;
let activeVideoCount = 0;
let audioEnabled = false;
let audioRotationTimer;
let youtubeApiPromise;
const youtubePlayers = Array(giftVideos.length).fill(null);
const youtubeReady = Array(giftVideos.length).fill(false);

function updateLayoutOptions(preferredLayout) {
  const giftCount = [...document.querySelectorAll(".game-title-input")]
    .filter((input) => input.value.trim()).length;
  const currentLayout = preferredLayout || videoLayout.value;
  const options = giftCount === 3
    ? [["circle", "Pie slices"], ["vertical", "Side-by-side panels"], ["horizontal", "Stacked panels"]]
    : giftCount === 2
      ? [["vertical", "Side-by-side panels"], ["horizontal", "Stacked panels"]]
      : [];

  layoutSection.hidden = giftCount < 2;
  videoLayout.replaceChildren();
  options.forEach(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    videoLayout.appendChild(option);
  });
  if (options.length) {
    const fallbackLayout = giftCount === 3 ? "circle" : "vertical";
    videoLayout.value = options.some(([value]) => value === currentLayout) ? currentLayout : fallbackLayout;
  }
}

function isYouTubeLink(source) {
  return /^(?:https?:\/\/)?(?:www\.)?(?:youtube\.com|youtu\.be|m\.youtube\.com|youtube-nocookie\.com)(?:\/|$)/i.test(source.trim());
}

function getYouTubeVideoId(source) {
  let url;
  try {
    const normalizedSource = /^https?:\/\//i.test(source) ? source : `https://${source}`;
    url = new URL(normalizedSource);
  } catch {
    return null;
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  let videoId = null;
  if (host === "youtu.be") {
    videoId = url.pathname.split("/").filter(Boolean)[0];
  } else if (["youtube.com", "m.youtube.com", "youtube-nocookie.com"].includes(host)) {
    videoId = url.pathname === "/watch"
      ? url.searchParams.get("v")
      : url.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?]+)/)?.[1];
  }
  return videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId) ? videoId : null;
}

function loadYouTubeApi() {
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (youtubeApiPromise) return youtubeApiPromise;

  youtubeApiPromise = new Promise((resolve, reject) => {
    const previousCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof previousCallback === "function") previousCallback();
      resolve();
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => reject(new Error("YouTube's player could not be loaded."));
    document.head.appendChild(script);
  });
  return youtubeApiPromise;
}

function destroyYouTubePlayers() {
  youtubePlayers.forEach((player) => {
    if (player) player.destroy();
  });
  youtubePlayers.fill(null);
  youtubeReady.fill(false);
  videoSlices.forEach((slice, index) => {
    slice.querySelector(".youtube-player")?.remove();
    giftVideos[index].hidden = false;
  });
}

function showScreen(screenToShow) {
  if (screenToShow !== revealScreen) {
    clearInterval(audioRotationTimer);
    destroyYouTubePlayers();
    giftVideos.forEach((video) => video.pause());
  }
  [builderScreen, giftScreen, revealScreen].forEach((screen) => {
    const isShown = screen === screenToShow;
    screen.hidden = !isShown;
    screen.classList.toggle("is-active", isShown);
  });
}

function setActiveAudio(index) {
  activeAudioIndex = activeVideoCount ? index % activeVideoCount : 0;
  giftVideos.forEach((video, videoIndex) => {
    if (videoIndex >= activeVideoCount) {
      video.muted = true;
      return;
    }
    const shouldPlayAudio = audioEnabled && videoIndex === activeAudioIndex;
    if (youtubePlayers[videoIndex] && youtubeReady[videoIndex]) {
      youtubePlayers[videoIndex].setVolume(Math.round(video.volume * 100));
      if (shouldPlayAudio) youtubePlayers[videoIndex].unMute();
      else youtubePlayers[videoIndex].mute();
    } else {
      video.muted = !shouldPlayAudio;
    }
  });
}

function updateAudioButton() {
  audioButton.textContent = audioEnabled ? "🔊" : "🔈";
  audioButton.title = audioEnabled ? "Mute" : "Unmute";
  audioButton.setAttribute("aria-pressed", String(audioEnabled));
}

function makeKeyRow(gift) {
  const row = document.createElement("div");
  row.className = "key-row";

  const title = document.createElement("span");
  title.className = "key-game-title";
  title.textContent = gift.title;

  const input = document.createElement("input");
  input.className = "key-input";
  input.type = "text";
  input.value = gift.key;
  input.readOnly = true;
  input.setAttribute("aria-label", `${gift.title} gift code`);

  const button = document.createElement("button");
  button.className = "secondary-button copy-button";
  button.type = "button";
  button.textContent = "Copy code";
  button.addEventListener("click", () => copyKey(gift.key, input));

  row.append(title, input, button);
  return row;
}

function renderGift(data) {
  destroyYouTubePlayers();
  giftData = data;
  document.getElementById("smallMessage").value = data.smallMessage;
  document.getElementById("mainMessage").value = data.message;
  coverEyebrow.textContent = data.smallMessage;
  coverTitle.textContent = data.message;
  messageLine.textContent = data.smallMessage;
  revealTitle.textContent = data.message;
  document.documentElement.style.setProperty("--accent", data.accent);
  accentColor.value = data.accent;
  document.querySelectorAll(".gift-option").forEach((option, index) => {
    const gift = data.gifts[index] || { title: "", key: "", video: "" };
    option.querySelector(".game-title-input").value = gift.title;
    option.querySelector(".game-key-input").value = gift.key;
    option.querySelector(".video-src-input").value = gift.video;
  });
  updateLayoutOptions(data.layout);
  activeVideoCount = data.gifts.length;
  videoGrid.dataset.layout = activeVideoCount > 1 ? data.layout : "none";
  videoGrid.dataset.sliceCount = String(activeVideoCount);
  gameList.replaceChildren();
  keyList.replaceChildren();

  data.gifts.forEach((gift) => {
    if (!gift.title.trim()) return;

    const listItem = document.createElement("li");
    listItem.textContent = gift.title;
    gameList.appendChild(listItem);
    if (gift.key.trim()) keyList.appendChild(makeKeyRow(gift));
  });

  giftVideos.forEach((video, index) => {
    const source = data.gifts[index] && data.gifts[index].video;
    videoSlices[index].hidden = index >= activeVideoCount;
    video.hidden = false;
    if (!source || isYouTubeLink(source)) video.removeAttribute("src");
    else video.src = source;
    video.load();
  });
  if (videoOverlay) videoOverlay.classList.remove("overlay-removed");
}

function getGiftFromForm() {
  const gifts = [...document.querySelectorAll(".gift-option")].map((option) => ({
    title: option.querySelector(".game-title-input").value.trim(),
    key: option.querySelector(".game-key-input").value.trim(),
    video: option.querySelector(".video-src-input").value.trim()
  }));
  const activeGifts = gifts.filter((gift) => gift.title);

  if (!activeGifts.length) {
    throw new Error("Add at least one game to your gift.");
  }
  if (activeGifts.some((gift) => !gift.video)) {
    throw new Error("Add a video URL or file path for each game you include.");
  }
  if (activeGifts.some((gift) => isYouTubeLink(gift.video) && !getYouTubeVideoId(gift.video))) {
    throw new Error("Enter a valid YouTube video link (youtube.com or youtu.be).");
  }
  const layout = activeGifts.length === 1 ? "none" : videoLayout.value;

  return {
    smallMessage: document.getElementById("smallMessage").value.trim(),
    message: document.getElementById("mainMessage").value.trim(),
    accent: accentColor.value,
    initialVolume: defaultGift.initialVolume,
    layout,
    gifts: activeGifts
  };
}

function encodeGift(data) {
  return btoa(unescape(encodeURIComponent(JSON.stringify(data))))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function decodeGift(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const parsed = JSON.parse(decodeURIComponent(escape(atob(padded))));
  if (
    typeof parsed.smallMessage !== "string" ||
    typeof parsed.message !== "string" ||
    !/^#[0-9a-f]{6}$/i.test(parsed.accent) ||
    !Array.isArray(parsed.gifts) ||
    parsed.gifts.length < 1 ||
    parsed.gifts.length > 3 ||
    parsed.gifts.some((gift) =>
      !gift ||
      typeof gift.title !== "string" ||
      typeof gift.key !== "string" ||
      typeof gift.video !== "string" ||
      (isYouTubeLink(gift.video) && !getYouTubeVideoId(gift.video))
    )
  ) {
    throw new Error("Invalid gift link.");
  }
  parsed.gifts = parsed.gifts.filter((gift) => gift.title.trim());
  if (!parsed.gifts.length) throw new Error("Invalid gift link.");
  if (!parsed.layout) {
    parsed.layout = parsed.gifts.length === 3 ? "circle" : parsed.gifts.length === 2 ? "vertical" : "none";
  }
  const validLayouts = parsed.gifts.length === 3
    ? ["circle", "vertical", "horizontal"]
    : parsed.gifts.length === 2
      ? ["vertical", "horizontal"]
      : ["none"];
  if (!validLayouts.includes(parsed.layout)) throw new Error("Invalid gift link.");
  return parsed;
}

async function copyGiftLink() {
  const url = new URL(window.location.href);
  url.searchParams.set("gift", encodeGift(giftData));
  try {
    await navigator.clipboard.writeText(url.toString());
    linkFeedback.textContent = "Gift link copied. Share it with your recipient!";
  } catch {
    linkFeedback.textContent = "Could not access the clipboard. Copy the page address from your browser.";
  }
}

function createYouTubePlayer(index, videoId) {
  const playerContainer = document.createElement("div");
  playerContainer.className = "youtube-player";
  const playerTarget = document.createElement("div");
  playerTarget.id = `youtube-player-${index}`;
  playerContainer.appendChild(playerTarget);
  videoSlices[index].appendChild(playerContainer);
  giftVideos[index].hidden = true;

  const playerVars = {
    autoplay: 1,
    controls: 0,
    disablekb: 1,
    fs: 0,
    loop: 1,
    mute: 1,
    playsinline: 1,
    playlist: videoId,
    rel: 0
  };
  if (window.location.origin !== "null") playerVars.origin = window.location.origin;

  youtubePlayers[index] = new window.YT.Player(playerTarget.id, {
    height: "100%",
    width: "100%",
    videoId,
    playerVars,
    events: {
      onReady(event) {
        youtubeReady[index] = true;
        event.target.setVolume(Math.round(giftVideos[index].volume * 100));
        if (audioEnabled && index === activeAudioIndex) event.target.unMute();
        else event.target.mute();
        event.target.playVideo();
        if (videoOverlay) videoOverlay.classList.add("overlay-removed");
      },
      onError() {
        copyFeedback.textContent = "A YouTube video could not be embedded. Check its link and embedding settings.";
      }
    }
  });
}

async function showRevealScreen() {
  const youtubeVideoIds = giftData.gifts.map((gift) => getYouTubeVideoId(gift.video));
  showScreen(revealScreen);
  audioButton.hidden = false;
  volumeSlider.hidden = false;
  volumeSlider.value = String(Math.round((giftData.initialVolume || 0.15) * 100));
  copyFeedback.textContent = "";
  audioEnabled = !youtubeVideoIds.some(Boolean);
  giftVideos.forEach((video) => {
    video.volume = giftData.initialVolume || 0.15;
  });
  setActiveAudio(0);
  clearInterval(audioRotationTimer);
  audioRotationTimer = setInterval(() => {
    if (giftVideos.length) setActiveAudio(activeAudioIndex + 1);
  }, 15000);

  if (youtubeVideoIds.some(Boolean)) {
    try {
      await loadYouTubeApi();
    } catch (error) {
      copyFeedback.textContent = `${error.message} Check your internet connection and try again.`;
    }
  }

  const nativePlayback = [];
  youtubeVideoIds.forEach((videoId, index) => {
    if (videoId) {
      if (window.YT && window.YT.Player) {
        try {
          createYouTubePlayer(index, videoId);
        } catch {
          copyFeedback.textContent = "A YouTube video could not be started. Check that embedding is allowed.";
        }
      }
      return;
    }

    if (giftData.gifts[index].video) nativePlayback.push(giftVideos[index].play());
  });

  const results = await Promise.allSettled(nativePlayback);
  updateAudioButton();
  if (videoOverlay && results.some((result) => result.status === "fulfilled")) {
    videoOverlay.classList.add("overlay-removed");
  }
  if (nativePlayback.length && results.every((result) => result.status === "rejected") && !youtubeVideoIds.some(Boolean)) {
    copyFeedback.textContent = "Video playback was blocked. Tap the sound button to try again.";
  }
}

async function copyKey(key, input) {
  try {
    await navigator.clipboard.writeText(key);
    copyFeedback.textContent = "Gift code copied to clipboard.";
  } catch {
    input.focus();
    input.select();
    copyFeedback.textContent = "Clipboard access was blocked. The code is selected for you to copy.";
  }
}

giftForm.addEventListener("submit", (event) => {
  event.preventDefault();
  formFeedback.textContent = "";
  try {
    const data = getGiftFromForm();
    const url = new URL(window.location.href);
    url.searchParams.set("gift", encodeGift(data));
    window.history.replaceState(null, "", url);
    renderGift(data);
    linkFeedback.textContent = "";
    showScreen(giftScreen);
  } catch (error) {
    formFeedback.textContent = error.message;
  }
});

document.getElementById("copyLinkButton").addEventListener("click", copyGiftLink);
document.getElementById("editGiftButton").addEventListener("click", () => showScreen(builderScreen));
document.getElementById("editGiftFromReveal").addEventListener("click", () => showScreen(builderScreen));
unwrapButton.addEventListener("click", showRevealScreen);
document.querySelectorAll(".game-title-input").forEach((input) => {
  input.addEventListener("input", () => updateLayoutOptions());
});

audioButton.addEventListener("click", () => {
  audioEnabled = !audioEnabled;
  if (audioEnabled) {
    giftVideos.forEach((video, index) => {
      const gift = giftData.gifts[index];
      if (gift && gift.video && !isYouTubeLink(gift.video)) {
        video.play();
      }
    });
    youtubePlayers.forEach((player, index) => {
      if (player && youtubeReady[index]) player.playVideo();
    });
  }
  setActiveAudio(activeAudioIndex);
  updateAudioButton();
});

volumeSlider.addEventListener("input", () => {
  const volume = Number(volumeSlider.value) / 100;
  giftVideos.forEach((video) => {
    video.volume = volume;
  });
  audioEnabled = volume > 0;
  setActiveAudio(activeAudioIndex);
  updateAudioButton();
});

const params = new URLSearchParams(window.location.search);
if (params.has("gift")) {
  try {
    const sharedGift = decodeGift(params.get("gift"));
    renderGift(sharedGift);
    showScreen(giftScreen);
  } catch {
    formFeedback.textContent = "This gift link is invalid. You can create a new gift below.";
  }
} else {
  renderGift(defaultGift);
}
