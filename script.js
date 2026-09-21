const giftData = {
  message: "Happy Birthday from Silva and Nume",
  gameTitles: [
    "Hollow Knight: Silksong",
    "Control Ultimate Edition",
    "Resident Evil 4 Gold Edition"
  ],
  key: "G4JGG-4LT5T-FNDR2",
  keys: ["FJJ2V-KFXCF-4MK69-3HG2P-6WX2Z", "DE623-QMTMV-JF8A0", "4MYQJ-J5K63-Z6GQK"],
  trailerSrc: ["background_video.mp4", "background_video_2.mp4", "background_video_3.mp4"],
  initialVolume: 0.15
};

const giftScreen = document.querySelector('[data-screen="gift"]');
const revealScreen = document.querySelector('[data-screen="reveal"]');
const unwrapButton = document.getElementById('unwrapButton');
const giftVideos = [...document.querySelectorAll('.gift-video')];
const messageLine = document.getElementById('messageLine');
const revealTitle = document.getElementById('reveal-title');
const gameList = document.getElementById('gameList');
const keyList = document.getElementById('keyList');
const copyFeedback = document.getElementById('copyFeedback');
const audioButton = document.getElementById('audioButton');
const volumeSlider = document.getElementById('volumeSlider');
const videoOverlay = document.querySelector('.video-overlay');
let activeAudioIndex = 0;
let audioEnabled = false;
let audioRotationTimer;

function setActiveAudio(index) {
  activeAudioIndex = index % giftVideos.length;
  giftVideos.forEach((video, videoIndex) => {
    video.muted = !audioEnabled || videoIndex !== activeAudioIndex;
  });
}

function updateAudioButton() {
  if (!audioButton) return;
  audioButton.textContent = audioEnabled ? '🔊' : '🔈';
  audioButton.title = audioEnabled ? 'Mute' : 'Unmute';
  audioButton.setAttribute('aria-pressed', String(audioEnabled));
}

messageLine.textContent = giftData.message;
giftData.gameTitles.forEach((gameTitle, index) => {
  const gameKey = giftData.keys[index] || giftData.key;
  const listItem = document.createElement('li');
  listItem.textContent = gameTitle;
  gameList.appendChild(listItem);

  const keyRow = document.createElement('div');
  keyRow.className = 'key-row';
  const platformLabel = index === 0 ? '<small>Xbox activation code</small>' : '';
  const ariaLabel = index === 0 ? `${gameTitle} Xbox activation code` : `${gameTitle} key`;
  keyRow.innerHTML = `<span class="key-game-title">${gameTitle}${platformLabel}</span><input class="key-input" type="text" value="${gameKey}" readonly aria-label="${ariaLabel}"><button class="secondary-button copy-button" type="button">Copy key</button>`;
  keyRow.querySelector('.copy-button').addEventListener('click', () => copyKey(gameKey));
  keyList.appendChild(keyRow);
});

if (giftData.trailerSrc.length) {
  giftVideos.forEach((video, index) => {
    video.src = giftData.trailerSrc[index];
  });
}

function showRevealScreen() {
  giftScreen.hidden = true;
  giftScreen.classList.remove('is-active');
  revealScreen.hidden = false;

  requestAnimationFrame(() => {
    revealScreen.classList.add('is-active');
  });

  if (giftData.trailerSrc.length) {
    if (audioButton) audioButton.hidden = false;
    if (volumeSlider) {
      volumeSlider.hidden = false;
      volumeSlider.value = String(Math.round((giftData.initialVolume || 0.15) * 100));
    }
    giftVideos.forEach((video) => {
      video.volume = giftData.initialVolume || 0.15;
    });
    audioEnabled = true;
    setActiveAudio(0);
    clearInterval(audioRotationTimer);
    audioRotationTimer = setInterval(() => {
      if (audioEnabled && giftVideos.length) setActiveAudio(activeAudioIndex + 1);
    }, 15000);

    Promise.allSettled(giftVideos.map((video) => video.play())).then(() => {
      updateAudioButton();
      if (videoOverlay) {
        videoOverlay.classList.add('overlay-removed');
      }
    }).catch(() => {
      if (audioButton) {
        audioButton.textContent = '🔈';
        audioButton.title = 'Play sound';
      }
      copyFeedback.textContent = 'Autoplay was blocked — tap the sound button to enable audio.';
    });
  }
}

if (audioButton) {
  audioButton.addEventListener('click', async () => {
    try {
      if (giftVideos.some((video) => video.paused)) {
        await Promise.allSettled(giftVideos.map((video) => video.play()));
        audioEnabled = true;
        setActiveAudio(activeAudioIndex);
      } else {
        audioEnabled = !audioEnabled;
        setActiveAudio(activeAudioIndex);
      }
      updateAudioButton();
    } catch (e) {
      copyFeedback.textContent = 'Interaction required to enable audio.';
    }
  });
}

if (volumeSlider) {
  volumeSlider.addEventListener('input', async (e) => {
    const val = Number(volumeSlider.value) / 100;
    giftVideos.forEach((video) => {
      video.volume = val;
    });
    if (audioButton && val > 0) {
      audioEnabled = true;
      setActiveAudio(activeAudioIndex);
      updateAudioButton();
    }
    try {
      await Promise.allSettled(giftVideos.map((video) => video.play()));
    } catch {}
  });
}

async function copyKey(key) {

  try {
    await navigator.clipboard.writeText(key);
    copyFeedback.textContent = 'Key copied to clipboard.';
  } catch {
    copyFeedback.textContent = 'Clipboard access was blocked, so the key has been selected for manual copy.';
  }
}

unwrapButton.addEventListener('click', showRevealScreen);
