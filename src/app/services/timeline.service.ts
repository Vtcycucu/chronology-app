import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, map, tap, catchError } from 'rxjs';
import { HistoricalEvent } from '../models/history.models';
import { AuthService } from './auth.service';

interface DbSeed {
  events?: HistoricalEvent[];
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorEmail: string;
  action: 'create' | 'update' | 'delete';
  actionLabel: string;
  eventTitle: string;
  eventYear: number;
}

@Injectable({ providedIn: 'root' })
export class TimelineService {
  private readonly seedUrl = 'db.json';
  private readonly storageKey = 'chronology_events_db';
  private readonly auditStorageKey = 'chronology_audit_log';

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {}

  private readStorage(): HistoricalEvent[] | null {
    const raw = localStorage.getItem(this.storageKey);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  private writeStorage(events: HistoricalEvent[]): void {
    localStorage.setItem(this.storageKey, JSON.stringify(events));
  }

  private appendAuditLog(
    action: 'create' | 'update' | 'delete',
    actionLabel: string,
    eventTitle: string,
    eventYear: number
  ): void {
    const currentUser = this.authService.getCurrentUser();
    const entry: AuditLogEntry = {
      id: String(Date.now()) + '-' + Math.random().toString(36).slice(2, 6),
      timestamp: new Date().toLocaleString('ru-RU'),
      actorName: currentUser?.name || 'Гость',
      actorEmail: currentUser?.email || 'guest@local',
      action,
      actionLabel,
      eventTitle,
      eventYear
    };

    const existing = this.getAuditLog();
    localStorage.setItem(this.auditStorageKey, JSON.stringify([entry, ...existing].slice(0, 100)));
  }

  getAuditLog(): AuditLogEntry[] {
    const raw = localStorage.getItem(this.auditStorageKey);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  clearAuditLog(): void {
    localStorage.removeItem(this.auditStorageKey);
  }

  getEvents(): Observable<HistoricalEvent[]> {
    const cached = this.readStorage();
    if (cached) {
      return of(cached);
    }

    return this.http.get<DbSeed | HistoricalEvent[]>(this.seedUrl).pipe(
      map((res) => {
        if (Array.isArray(res)) return res;
        return Array.isArray(res?.events) ? res.events : [];
      }),
      tap((events) => this.writeStorage(events)),
      catchError(() => {
        this.writeStorage([]);
        return of([]);
      })
    );
  }

  addEvent(event: HistoricalEvent): Observable<HistoricalEvent> {
    return this.getEvents().pipe(
      map((events) => {
        const nextId =
          event.id ??
          String(Date.now()) + '-' + Math.random().toString(36).slice(2, 6);
        const created: HistoricalEvent = {
          ...event,
          id: nextId,
          year: Number(event.year)
        };
        this.writeStorage([...events, created]);
        this.appendAuditLog('create', 'Добавил событие', created.title, created.year);
        return created;
      })
    );
  }

  updateEvent(id: string | number, event: HistoricalEvent): Observable<HistoricalEvent> {
    return this.getEvents().pipe(
      map((events) => {
        const updated: HistoricalEvent = {
          ...event,
          id,
          year: Number(event.year)
        };
        const next = events.map((item) =>
          String(item.id) === String(id) ? updated : item
        );
        this.writeStorage(next);
        this.appendAuditLog('update', 'Изменил событие', updated.title, updated.year);
        return updated;
      })
    );
  }

  deleteEvent(id: string | number): Observable<void> {
    return this.getEvents().pipe(
      map((events) => {
        const target = events.find((item) => String(item.id) === String(id));
        const next = events.filter((item) => String(item.id) !== String(id));
        this.writeStorage(next);
        if (target) {
          this.appendAuditLog('delete', 'Удалил событие', target.title, target.year);
        }
        return undefined;
      })
    );
  }
}
