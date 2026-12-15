import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, map, tap, catchError } from 'rxjs';
import { HistoricalEvent } from '../models/history.models';

interface DbSeed {
  events?: HistoricalEvent[];
}

@Injectable({ providedIn: 'root' })
export class TimelineService {
  private readonly seedUrl = 'db.json';
  private readonly storageKey = 'chronology_events_db';

  constructor(private http: HttpClient) {}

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
        return updated;
      })
    );
  }

  deleteEvent(id: string | number): Observable<void> {
    return this.getEvents().pipe(
      map((events) => {
        const next = events.filter((item) => String(item.id) !== String(id));
        this.writeStorage(next);
        return undefined;
      })
    );
  }
}
