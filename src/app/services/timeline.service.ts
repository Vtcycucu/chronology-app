import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, map, tap, catchError, switchMap } from 'rxjs';
import { HistoricalEvent } from '../models/history.models';
import { AuthService } from './auth.service';

interface DbSeed {
  events?: HistoricalEvent[];
  auditLog?: AuditLogEntry[];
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
  private readonly apiUrl = '/.netlify/functions/db';
  private readonly storageKey = 'chronology_events_db';
  private readonly auditStorageKey = 'chronology_audit_log';

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {}

  private readLocalEvents(): HistoricalEvent[] | null {
    const raw = localStorage.getItem(this.storageKey);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  private writeLocalEvents(events: HistoricalEvent[]): void {
    localStorage.setItem(this.storageKey, JSON.stringify(events));
  }

  private writeLocalAudit(log: AuditLogEntry[]): void {
    localStorage.setItem(this.auditStorageKey, JSON.stringify(log.slice(0, 100)));
  }

  private createAuditEntry(
    action: 'create' | 'update' | 'delete',
    actionLabel: string,
    eventTitle: string,
    eventYear: number
  ): AuditLogEntry {
    const currentUser = this.authService.getCurrentUser();
    return {
      id: String(Date.now()) + '-' + Math.random().toString(36).slice(2, 6),
      timestamp: new Date().toLocaleString('ru-RU'),
      actorName: currentUser?.name || 'Гость',
      actorEmail: currentUser?.email || 'guest@local',
      action,
      actionLabel,
      eventTitle,
      eventYear
    };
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
    const events = this.readLocalEvents() ?? [];
    this.http.put(this.apiUrl, { events, auditLog: [] }).pipe(catchError(() => of(null))).subscribe();
  }

  private loadSeedEvents(): Observable<HistoricalEvent[]> {
    return this.http.get<DbSeed | HistoricalEvent[]>(this.seedUrl).pipe(
      map((res) => {
        if (Array.isArray(res)) return res;
        return Array.isArray(res?.events) ? res.events : [];
      }),
      catchError(() => of([]))
    );
  }

  private syncRemote(events: HistoricalEvent[], auditLog: AuditLogEntry[]): Observable<void> {
    this.writeLocalEvents(events);
    this.writeLocalAudit(auditLog);
    return this.http.put(this.apiUrl, { events, auditLog }).pipe(
      map(() => undefined),
      catchError(() => of(undefined))
    );
  }

  getEvents(): Observable<HistoricalEvent[]> {
    return this.http.get<DbSeed>(this.apiUrl).pipe(
      switchMap((remote) => {
        const remoteEvents = Array.isArray(remote?.events) ? remote.events : [];
        const remoteAudit = Array.isArray(remote?.auditLog) ? remote.auditLog : [];

        if (remoteEvents.length > 0) {
          this.writeLocalEvents(remoteEvents);
          this.writeLocalAudit(remoteAudit);
          return of(remoteEvents);
        }

        return this.loadSeedEvents().pipe(
          switchMap((seedEvents) => {
            if (seedEvents.length > 0) {
              return this.syncRemote(seedEvents, remoteAudit).pipe(map(() => seedEvents));
            }
            const local = this.readLocalEvents() ?? [];
            return of(local);
          })
        );
      }),
      catchError(() => {
        const local = this.readLocalEvents();
        if (local) return of(local);
        return this.loadSeedEvents().pipe(tap((seed) => this.writeLocalEvents(seed)));
      })
    );
  }

  addEvent(event: HistoricalEvent): Observable<HistoricalEvent> {
    return this.getEvents().pipe(
      switchMap((events) => {
        const nextId =
          event.id ??
          String(Date.now()) + '-' + Math.random().toString(36).slice(2, 6);
        const created: HistoricalEvent = {
          ...event,
          id: nextId,
          year: Number(event.year)
        };
        const nextEvents = [...events, created];
        const entry = this.createAuditEntry('create', 'Добавил событие', created.title, created.year);
        const nextAudit = [entry, ...this.getAuditLog()].slice(0, 100);

        return this.syncRemote(nextEvents, nextAudit).pipe(map(() => created));
      })
    );
  }

  updateEvent(id: string | number, event: HistoricalEvent): Observable<HistoricalEvent> {
    return this.getEvents().pipe(
      switchMap((events) => {
        const updated: HistoricalEvent = {
          ...event,
          id,
          year: Number(event.year)
        };
        const nextEvents = events.map((item) =>
          String(item.id) === String(id) ? updated : item
        );
        const entry = this.createAuditEntry('update', 'Изменил событие', updated.title, updated.year);
        const nextAudit = [entry, ...this.getAuditLog()].slice(0, 100);

        return this.syncRemote(nextEvents, nextAudit).pipe(map(() => updated));
      })
    );
  }

  deleteEvent(id: string | number): Observable<void> {
    return this.getEvents().pipe(
      switchMap((events) => {
        const target = events.find((item) => String(item.id) === String(id));
        const nextEvents = events.filter((item) => String(item.id) !== String(id));
        const nextAudit = target
          ? [this.createAuditEntry('delete', 'Удалил событие', target.title, target.year), ...this.getAuditLog()].slice(0, 100)
          : this.getAuditLog();

        return this.syncRemote(nextEvents, nextAudit);
      })
    );
  }
}
