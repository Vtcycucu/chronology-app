import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { TimelineService } from '../../services/timeline.service';
import { UserPrefsService } from '../../services/user-prefs.service';
import { HistoricalEvent, User } from '../../models/history.models';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.css']
})
export class ProfileComponent implements OnInit {
  user: User | null = null;
  allEvents: HistoricalEvent[] = [];
  favoriteIds: (string | number)[] = [];
  preferredEra = 'Все';
  readonly eras = ['Все', 'Древний мир', 'Средневековье', 'Новое время'];

  constructor(
    private authService: AuthService,
    private timelineService: TimelineService,
    private prefsService: UserPrefsService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.user = this.authService.getCurrentUser();
    const prefs = this.prefsService.getPrefs();
    this.favoriteIds = prefs.favoriteIds;
    this.preferredEra = prefs.preferredEra;

    this.timelineService.getEvents().subscribe({
      next: (events) => {
        this.allEvents = [...events].sort((a, b) => a.year - b.year);
        this.cdr.markForCheck();
      }
    });
  }

  get favoriteEvents(): HistoricalEvent[] {
    return this.allEvents.filter((ev) =>
      ev.id !== undefined && this.favoriteIds.some((id) => String(id) === String(ev.id))
    );
  }

  onEraChange(era: string): void {
    this.preferredEra = era;
    this.prefsService.setPreferredEra(era);
  }

  removeFavorite(id: string | number | undefined): void {
    this.prefsService.toggleFavorite(id);
    this.favoriteIds = this.prefsService.getPrefs().favoriteIds;
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/']);
  }
}
