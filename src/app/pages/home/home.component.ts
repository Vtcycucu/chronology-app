import { ChangeDetectorRef, Component, HostListener, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TimelineService } from '../../services/timeline.service';
import { UserPrefsService } from '../../services/user-prefs.service';
import { AuthService } from '../../services/auth.service';
import { HistoricalEvent, User } from '../../models/history.models';

export interface EraStatItem {
  era: string;
  count: number;
  percent: number;
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent implements OnInit {
  events: HistoricalEvent[] = [];
  selectedEra: string = 'Все';
  searchQuery: string = '';
  selectedEvent: HistoricalEvent | null = null;
  errorMessage: string = '';

  private readonly eras = ['Древний мир', 'Средневековье', 'Новое время'];

  constructor(
    private timelineService: TimelineService,
    private prefsService: UserPrefsService,
    private authService: AuthService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  get currentUser(): User | null {
    return this.authService.getCurrentUser();
  }

  get isAdmin(): boolean {
    return this.authService.isAdmin();
  }

  ngOnInit(): void {
    this.errorMessage = '';

    if (this.authService.isLoggedIn()) {
      const prefs = this.prefsService.getPrefs();
      if (prefs.preferredEra && (prefs.preferredEra === 'Все' || this.eras.includes(prefs.preferredEra))) {
        this.selectedEra = prefs.preferredEra;
      }
    }

    this.timelineService.getEvents().subscribe({
      next: (data) => {
        this.events = [...data].sort((a, b) => a.year - b.year);
        this.cdr.markForCheck();
      },
      error: () => {
        this.errorMessage = 'Не удалось загрузить события. Проверьте, запущен ли сервер.';
        this.cdr.markForCheck();
      }
    });
  }

  get eraStats(): EraStatItem[] {
    const total = this.events.length;
    return this.eras.map((era) => {
      const count = this.events.filter((e) => e.era === era).length;
      const percent = total > 0 ? Math.round((count / total) * 100) : 0;
      return { era, count, percent };
    });
  }

  get filteredEvents(): HistoricalEvent[] {
    const query = this.searchQuery.trim().toLowerCase();

    return this.events.filter((item) => {
      const matchesEra = this.selectedEra === 'Все' || item.era === this.selectedEra;
      if (!matchesEra) return false;

      if (!query) return true;
      const inTitle = item.title?.toLowerCase().includes(query) ?? false;
      const inDesc = item.description?.toLowerCase().includes(query) ?? false;
      const inParticipants = item.participants?.toLowerCase().includes(query) ?? false;
      const inYear = String(item.year).includes(query);
      return inTitle || inDesc || inParticipants || inYear;
    });
  }

  selectEra(era: string): void {
    this.selectedEra = era;
  }

  resetFilters(): void {
    this.selectedEra = 'Все';
    this.searchQuery = '';
  }

  isFavorite(item: HistoricalEvent): boolean {
    return this.prefsService.isFavorite(item.id);
  }

  toggleFavorite(event: MouseEvent, item: HistoricalEvent): void {
    event.stopPropagation();
    if (!this.authService.isLoggedIn()) {
      this.router.navigate(['/auth']);
      return;
    }
    this.prefsService.toggleFavorite(item.id);
    this.cdr.markForCheck();
  }

  logout(): void {
    this.authService.logout();
    this.selectedEra = 'Все';
    this.cdr.markForCheck();
  }

  openDetails(event: HistoricalEvent): void {
    this.selectedEvent = event;
  }

  closeDetails(): void {
    this.selectedEvent = null;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeDetails();
  }
}
