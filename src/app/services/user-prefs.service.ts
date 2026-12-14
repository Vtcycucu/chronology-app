import { Injectable } from '@angular/core';
import { AuthService } from './auth.service';

interface UserPrefs {
  favoriteIds: (string | number)[];
  preferredEra: string;
}

@Injectable({
  providedIn: 'root'
})
export class UserPrefsService {
  constructor(private authService: AuthService) {}

  private getKey(): string {
    const user = this.authService.getCurrentUser();
    const suffix = user?.id ?? user?.email ?? 'guest';
    return `chronology_prefs_${suffix}`;
  }

  getPrefs(): UserPrefs {
    const raw = localStorage.getItem(this.getKey());
    if (!raw) {
      return { favoriteIds: [], preferredEra: 'Все' };
    }
    try {
      const parsed = JSON.parse(raw) as Partial<UserPrefs>;
      return {
        favoriteIds: Array.isArray(parsed.favoriteIds) ? parsed.favoriteIds : [],
        preferredEra: parsed.preferredEra || 'Все'
      };
    } catch {
      return { favoriteIds: [], preferredEra: 'Все' };
    }
  }

  private savePrefs(prefs: UserPrefs): void {
    localStorage.setItem(this.getKey(), JSON.stringify(prefs));
  }

  isFavorite(eventId: string | number | undefined): boolean {
    if (eventId === undefined) return false;
    return this.getPrefs().favoriteIds.some((id) => String(id) === String(eventId));
  }

  toggleFavorite(eventId: string | number | undefined): void {
    if (eventId === undefined) return;
    const prefs = this.getPrefs();
    const exists = prefs.favoriteIds.some((id) => String(id) === String(eventId));
    prefs.favoriteIds = exists
      ? prefs.favoriteIds.filter((id) => String(id) !== String(eventId))
      : [...prefs.favoriteIds, eventId];
    this.savePrefs(prefs);
  }

  setPreferredEra(era: string): void {
    const prefs = this.getPrefs();
    prefs.preferredEra = era;
    this.savePrefs(prefs);
  }
}
