const player = new Audio();
player.preload = 'metadata';

const tracks = Array.from(document.querySelectorAll('.playlist__artwork[data-audio]'), button => {
  const row = button.closest('tr');
  return {
    button,
    cover: button.querySelector('img').src,
    song: row.querySelector('.playlist__song').textContent,
    artist: row.querySelector('.playlist__artist').textContent,
    duration: row.lastElementChild.textContent,
  };
});

const playbackStatus = document.querySelector('.playlist__playback-status');
const playbackBar = document.querySelector('.playlist-player');
const cover = playbackBar.querySelector('.playlist-player__cover');
const song = playbackBar.querySelector('.playlist-player__song');
const artist = playbackBar.querySelector('.playlist-player__artist');
const elapsed = playbackBar.querySelector('.playlist-player__elapsed');
const duration = playbackBar.querySelector('.playlist-player__duration');
const seek = playbackBar.querySelector('.playlist-player__seek');
const volume = playbackBar.querySelector('.playlist-player__volume input');
const previous = playbackBar.querySelector('.playlist-player__skip--previous');
const next = playbackBar.querySelector('.playlist-player__skip--next');
const toggle = playbackBar.querySelector('.playlist-player__toggle');
const playlist = document.querySelector('.playlist');
const lyricsFrame = document.querySelector('.playlist-lyrics-frame');
const lyricsHash = lyricsFrame.dataset.lyricsHash;
const lyricsToggle = playbackBar.querySelector('.playlist-player__lyrics-toggle');
const lyricsOrigin = window.location.protocol === 'file:' ? '*' : window.location.origin;
let currentIndex = 0;

function updateLyricsTrack() {
  if (lyricsFrame.hidden) return;
  const { song, artist, cover } = tracks[currentIndex];
  lyricsFrame.contentWindow.postMessage({ type: 'playlist-track', song, artist, cover }, lyricsOrigin);
}

function showLyricsPage() {
  const isOpen = window.location.hash === lyricsHash;
  playlist.hidden = isOpen;
  lyricsFrame.hidden = !isOpen;
  lyricsToggle.setAttribute('aria-expanded', String(isOpen));
  lyricsToggle.setAttribute('aria-label', isOpen ? '返回歌单' : '打开歌词页');
  updateLyricsTrack();
}

function formatTime(seconds) {
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
  const remainder = String(seconds % 60).padStart(2, '0');
  return `${minutes}:${remainder}`;
}

function updateProgress() {
  const canSeek = Number.isFinite(player.duration) && player.duration > 0 && !player.error;
  seek.disabled = !canSeek;
  seek.max = canSeek ? player.duration : 1;
  seek.value = canSeek ? player.currentTime : 0;
  elapsed.textContent = formatTime(0);
  if (canSeek) {
    duration.textContent = formatTime(Math.round(player.duration));
    elapsed.textContent = formatTime(player.ended ? Math.round(player.duration) : Math.floor(player.currentTime));
  }
  seek.setAttribute('aria-valuetext', elapsed.textContent);
}

function updatePlayback() {
  const isPlaying = !player.paused && !player.ended && !player.error;
  tracks[currentIndex].button.setAttribute('aria-pressed', String(isPlaying));
  toggle.dataset.playing = String(isPlaying);
  toggle.setAttribute('aria-label', isPlaying ? '暂停' : '播放');
  updateProgress();
}

function selectTrack(index) {
  player.pause();
  tracks[currentIndex].button.setAttribute('aria-pressed', 'false');
  currentIndex = index;
  const track = tracks[index];

  playbackStatus.textContent = '';
  player.src = track.button.dataset.audio;
  cover.src = track.cover;
  song.textContent = track.song;
  artist.textContent = track.artist;
  duration.textContent = track.duration;
  previous.disabled = index === 0;
  next.disabled = index === tracks.length - 1;
  updatePlayback();
  updateLyricsTrack();
}

function reportPlaybackError() {
  playbackStatus.textContent = '无法播放这首歌，请再试一次。';
  updatePlayback();
}

async function playTrack(index) {
  if (index !== currentIndex || player.error) {
    selectTrack(index);
  }

  playbackStatus.textContent = '';
  try {
    await player.play();
  } catch (error) {
    if (index === currentIndex && error.name !== 'AbortError') {
      reportPlaybackError();
    }
  }
}

function toggleTrack(index) {
  if (index === currentIndex && !player.paused && !player.ended && !player.error) {
    player.pause();
    return;
  }
  playTrack(index);
}

for (const event of ['play', 'pause', 'ended']) {
  player.addEventListener(event, updatePlayback);
}

for (const event of ['durationchange', 'timeupdate']) {
  player.addEventListener(event, updateProgress);
}

player.addEventListener('error', reportPlaybackError);

tracks.forEach((track, index) => {
  track.button.addEventListener('click', () => toggleTrack(index));
});

toggle.addEventListener('click', () => toggleTrack(currentIndex));
lyricsToggle.addEventListener('click', () => {
  if (lyricsFrame.hidden) {
    window.location.hash = lyricsHash;
  } else {
    const page = new URL(window.location.href);
    page.hash = '';
    window.history.replaceState(null, '', page);
    showLyricsPage();
  }
});
lyricsFrame.addEventListener('load', updateLyricsTrack);
window.addEventListener('hashchange', showLyricsPage);
previous.addEventListener('click', () => playTrack(currentIndex - 1));
next.addEventListener('click', () => playTrack(currentIndex + 1));
seek.addEventListener('input', () => {
  player.currentTime = seek.valueAsNumber;
  updateProgress();
});
volume.addEventListener('input', () => {
  player.volume = volume.valueAsNumber;
});
playbackBar.querySelector('.playlist-player__letter')?.addEventListener('click', () => {
  const dialog = document.querySelector('#playlist-letter');
  const track = tracks[currentIndex];
  const letterId = track.button.dataset.letter;
  const articles = dialog.querySelectorAll('article');
  let hasLetter = false;

  for (const article of articles) {
    article.hidden = article.id !== letterId;
    hasLetter ||= !article.hidden;
  }

  dialog.querySelector('.playlist-letter__empty').hidden = hasLetter;
  dialog.querySelector('#playlist-letter-title').textContent = hasLetter ? track.song : '信件';
  dialog.showModal();
  dialog.querySelector('.playlist-letter__body').scrollTop = 0;
});

selectTrack(0);
showLyricsPage();
