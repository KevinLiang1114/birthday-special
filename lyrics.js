const song = document.querySelector('#lyrics-song');
const artist = document.querySelector('.lyrics-page__artist');
const cover = document.querySelector('.lyrics-page__cover');
const lyrics = document.querySelector('.lyrics-page__scroll');
const empty = document.querySelector('.lyrics-page__empty');
const lyricsText = lyrics.querySelector('pre');
const lyricsBySong = new Map([[song.textContent, lyricsText.textContent]]);
for (const template of document.querySelectorAll('template[data-song]')) {
  lyricsBySong.set(template.dataset.song, template.content.textContent);
}

window.addEventListener('message', event => {
  if (event.source !== window.parent) return;
  if (window.location.protocol !== 'file:' && event.origin !== window.location.origin) return;
  const track = event.data;
  if (track?.type !== 'playlist-track' || typeof track.song !== 'string' || typeof track.artist !== 'string'
    || typeof track.cover !== 'string') return;
  if (track.song === song.textContent && track.artist === artist.textContent) return;

  song.textContent = track.song;
  artist.textContent = track.artist;
  cover.src = track.cover;
  const text = lyricsBySong.get(track.song);
  lyricsText.textContent = text ?? '';
  lyrics.hidden = text === undefined;
  empty.hidden = !lyrics.hidden;
  lyrics.scrollTop = 0;
});
