import correctUrl from '../assets/audio/MEMORA_Hallelujah_10a16.mp3';
import wrongUrl from '../assets/audio/MEMORA_Chopin_final_100ms.mp3';
import { StorageService } from './storageService';

export type FeedbackSound = 'correct' | 'wrong';
let player: HTMLAudioElement | undefined;

export function stopFeedbackSound(): void {
  try {
    if (player) {
      player.pause();
      player.currentTime = 0;
    }
  } catch {
    // Sound is optional and must never interrupt studying.
  }
}

export function playFeedbackSound(result: FeedbackSound): void {
  stopFeedbackSound();
  try {
    if (!StorageService.getSettings().soundEffects || typeof Audio === 'undefined') return;
    player ??= new Audio();
    player.preload = 'none';
    player.volume = 0.4;
    player.src = result === 'correct' ? correctUrl : wrongUrl;
    void player.play().catch(() => {});
  } catch {
    // Autoplay and decoding failures remain silent.
  }
}
