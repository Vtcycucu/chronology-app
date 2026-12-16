import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuditLogEntry, TimelineService } from '../../services/timeline.service';
import { AuthService } from '../../services/auth.service';
import { HistoricalEvent } from '../../models/history.models';

export interface UserSummary {
  name: string;
  email: string;
}

@Component({
  selector: 'app-system',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './system.component.html',
  styleUrls: ['./system.component.css']
})
export class SystemComponent implements OnInit {
  events: HistoricalEvent[] = [];
  users: UserSummary[] = [];
  auditLog: AuditLogEntry[] = [];
  eventForm: FormGroup;
  editingId: string | number | null = null;
  errorMessage: string = '';
  successMessage: string = '';
  private successTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private fb: FormBuilder,
    private timelineService: TimelineService,
    private authService: AuthService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {
    this.eventForm = this.fb.group({
      year: ['', [Validators.required]],
      title: ['', [Validators.required, Validators.maxLength(150)]],
      era: ['Древний мир', [Validators.required]],
      description: ['', [Validators.required, Validators.maxLength(500)]],
      participants: [''],
      causes: [''],
      consequences: [''],
      imageUrl: ['']
    });
  }

  ngOnInit(): void {
    this.loadEvents();
    this.loadUsers();
    this.loadAuditLog();
  }

  loadUsers(): void {
    this.authService.getUsers().subscribe({
      next: (list) => {
        this.users = list;
        this.cdr.markForCheck();
      }
    });
  }

  loadAuditLog(): void {
    this.auditLog = this.timelineService.getAuditLog();
  }

  clearAudit(): void {
    this.timelineService.clearAuditLog();
    this.loadAuditLog();
    this.showSuccess('Журнал изменений очищен.');
  }

  private showSuccess(msg: string): void {
    this.successMessage = msg;
    this.errorMessage = '';
    if (this.successTimer) {
      clearTimeout(this.successTimer);
    }
    this.successTimer = setTimeout(() => {
      this.successMessage = '';
      this.cdr.markForCheck();
    }, 3500);
    this.cdr.markForCheck();
  }

  get eraStats(): { era: string; count: number; percent: number }[] {
    const eras = ['Древний мир', 'Средневековье', 'Новое время'];
    const total = this.events.length;
    return eras.map((era) => {
      const count = this.events.filter((e) => e.era === era).length;
      const percent = total > 0 ? Math.round((count / total) * 100) : 0;
      return { era, count, percent };
    });
  }

  loadEvents(): void {
    this.errorMessage = '';
    this.timelineService.getEvents().subscribe({
      next: (data) => {
        this.events = [...data].sort((a, b) => a.year - b.year);
        this.cdr.markForCheck();
      },
      error: () => {
        this.errorMessage = 'Не удалось загрузить события. Проверьте работу сервера.';
        this.cdr.markForCheck();
      }
    });
  }

  saveEvent(): void {
    if (this.eventForm.invalid) return;
    this.errorMessage = '';
    const payload: HistoricalEvent = this.eventForm.value;
    const wasEditing = this.editingId !== null;

    const request$ = wasEditing
      ? this.timelineService.updateEvent(this.editingId!, payload)
      : this.timelineService.addEvent(payload);

    request$.subscribe({
      next: () => {
        this.resetForm();
        this.loadEvents();
        this.loadAuditLog();
        this.showSuccess(wasEditing ? 'Событие успешно обновлено.' : 'Событие успешно добавлено.');
      },
      error: () => {
        this.errorMessage = 'Ошибка при сохранении события на сервере.';
        this.cdr.markForCheck();
      }
    });
  }

  editEvent(event: HistoricalEvent): void {
    this.editingId = event.id ?? null;
    this.eventForm.patchValue(event);
  }

  deleteEvent(id: string | number): void {
    this.errorMessage = '';
    this.timelineService.deleteEvent(id).subscribe({
      next: () => {
        this.loadEvents();
        this.loadAuditLog();
        this.showSuccess('Событие удалено.');
      },
      error: () => {
        this.errorMessage = 'Ошибка при удалении события.';
        this.cdr.markForCheck();
      }
    });
  }

  resetForm(): void {
    this.editingId = null;
    this.eventForm.reset({ era: 'Древний мир' });
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/']);
  }
}
