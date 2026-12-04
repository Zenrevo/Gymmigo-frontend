import { useEffect } from 'react';
import { createStore } from './store';

/** One track plays at a time across Community (feed, post, stories). */
export const nowPlaying = createStore<{ id: string | null }>({ id: null });

let audio: HTMLAudioElement | null = null;
/** The one shared <audio>: starts at the post's chosen second and loops. */
export function playTrack(id: string | null, url?: string, start = 0) {
  if (!audio && typeof Audio !== 'undefined') {
    audio = new Audio();
    audio.loop = true;
  }
  if (!audio) return;
  if (!id || !url) {
    audio.pause();
    nowPlaying.set({ id: null });
    return;
  }
  if (audio.src !== url) {
    audio.src = url;
    audio.currentTime = 0;
    audio.addEventListener('loadedmetadata', () => audio && start && (audio.currentTime = start), { once: true });
  }
  audio.play().then(() => nowPlaying.set({ id })).catch(() => nowPlaying.set({ id: null }));
}

/** Stop the music when the component that started it goes away (leaving the page or the story). */
export function useStopMusicOnLeave(id: string) {
  useEffect(() => () => {
    if (nowPlaying.get().id === id) playTrack(null);
  }, [id]);
}
