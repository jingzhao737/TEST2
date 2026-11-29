const trackPaths = ['01', '02', '03', '04'].map(track => `sound/${track}.mp3`);

export const backgroundAudios = trackPaths.map(() => {
  const audio = new Audio();
  audio.crossOrigin = 'anonymous';
  audio.preload = 'none';
  audio.loop = true;
  audio.volume = 0.6;
  return audio;
});

export function fadeOutAndPause(audio, duration = 300, resetTime = false) {
  if (!audio?.hasAttribute('src')) return;
  if (audio.paused) {
    if (resetTime) audio.currentTime = 0;
    return;
  }
  clearInterval(audio.__fadeTimer);
  const startVolume = audio.__originalVolume ?? audio.volume;
  audio.__originalVolume = startVolume;
  const steps = 15;
  let step = 0;
  audio.__fadeTimer = setInterval(() => {
    step += 1;
    if (step === steps) {
      clearInterval(audio.__fadeTimer);
      audio.__fadeTimer = null;
      audio.pause();
      audio.volume = startVolume;
      if (resetTime) audio.currentTime = 0;
      return;
    }
    audio.volume = startVolume * (1 - step / steps);
  }, duration / steps);
}

export function playAudioWithFade(audio) {
  if (!audio) return;
  clearInterval(audio.__fadeTimer);
  audio.__fadeTimer = null;
  audio.__originalVolume ??= audio.volume;
  audio.volume = audio.__originalVolume;
  if (!audio.hasAttribute('src')) audio.src = trackPaths[backgroundAudios.indexOf(audio)];
  audio.play().catch(() => {});
}
