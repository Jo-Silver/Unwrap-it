const giftData = {
  message: "Happy birthday",
  gameTitle: "The Elder Scrolls IV: Oblivion Remastered",
  key: "XXXX-XXXX-XXXX-XXXX",
  trailerSrc: "The-Elder-Scrolls-IV-Oblivion-Remastered_Media.mp4",
  initialVolume: 0.2
};

const giftScreen = document.querySelector('[data-screen="gift"]');
const revealScreen = document.querySelector('[data-screen="reveal"]');
const unwrapButton = document.getElementById('unwrapButton');
const backgroundVideo = document.getElementById('backgroundVideo');
const messageLine = document.getElementById('messageLine');
const revealTitle = document.getElementById('reveal-title');
const gameKey = document.getElementById('gameKey');
const copyButton = document.getElementById('copyButton');
const copyFeedback = document.getElementById('copyFeedback');
const audioButton = document.getElementById('audioButton');
const volumeSlider = document.getElementById('volumeSlider');
const videoOverlay = document.querySelector('.video-overlay');

messageLine.textContent = giftData.message;
revealTitle.textContent = `You received ${giftData.gameTitle}`;
gameKey.value = giftData.key;

if (giftData.trailerSrc) {
  backgroundVideo.src = giftData.trailerSrc;
}

function showRevealScreen() {
  giftScreen.hidden = true;
  giftScreen.classList.remove('is-active');
  revealScreen.hidden = false;

  requestAnimationFrame(() => {
    revealScreen.classList.add('is-active');
  });

  if (giftData.trailerSrc) {
    if (audioButton) audioButton.hidden = false;
    if (volumeSlider) {
      volumeSlider.hidden = false;
      volumeSlider.value = String(Math.round((giftData.initialVolume || 0.15) * 100));
      backgroundVideo.volume = giftData.initialVolume || 0.15;
    } else {
      backgroundVideo.volume = giftData.initialVolume || 0.15;
    }

    backgroundVideo.play().then(() => {
      if (audioButton) {
        audioButton.textContent = backgroundVideo.muted ? '🔈' : '🔊';
        audioButton.title = backgroundVideo.muted ? 'Unmute' : 'Mute';
        audioButton.setAttribute('aria-pressed', String(!backgroundVideo.muted));
      }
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
      if (backgroundVideo.paused) {
        await backgroundVideo.play();
        backgroundVideo.muted = false;
        audioButton.textContent = '🔊';
        audioButton.title = 'Mute';
        audioButton.setAttribute('aria-pressed', 'true');
      } else {
        backgroundVideo.muted = !backgroundVideo.muted;
        audioButton.textContent = backgroundVideo.muted ? '🔈' : '🔊';
        audioButton.title = backgroundVideo.muted ? 'Unmute' : 'Mute';
        audioButton.setAttribute('aria-pressed', String(!backgroundVideo.muted));
      }
    } catch (e) {
      copyFeedback.textContent = 'Interaction required to enable audio.';
    }
  });
}

if (volumeSlider) {
  volumeSlider.addEventListener('input', async (e) => {
    const val = Number(volumeSlider.value) / 100;
    backgroundVideo.volume = val;
    if (backgroundVideo.muted && val > 0) {
      backgroundVideo.muted = false;
      if (audioButton) {
        audioButton.textContent = '🔊';
        audioButton.title = 'Mute';
        audioButton.setAttribute('aria-pressed', 'true');
      }
    }
    try {
      if (backgroundVideo.paused) await backgroundVideo.play();
    } catch {}
  });
}

async function copyKey() {
  const key = gameKey.value;

  try {
    await navigator.clipboard.writeText(key);
    copyFeedback.textContent = 'Key copied to clipboard.';
  } catch {
    gameKey.focus();
    gameKey.select();
    copyFeedback.textContent = 'Clipboard access was blocked, so the key has been selected for manual copy.';
  }
}

unwrapButton.addEventListener('click', showRevealScreen);
copyButton.addEventListener('click', copyKey);

gameKey.addEventListener('click', () => {
  gameKey.select();
});
