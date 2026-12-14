import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { HistoricalEvent } from '../models/history.models';

@Injectable({ providedIn: 'root' })
export class TimelineService {
  private apiUrl = 'http://localhost:3000/events';

  constructor(private http: HttpClient) {}

  getEvents(): Observable<HistoricalEvent[]> {
    return this.http.get<HistoricalEvent[]>(this.apiUrl);
  }

  addEvent(event: HistoricalEvent): Observable<HistoricalEvent> {
    return this.http.post<HistoricalEvent>(this.apiUrl, event);
  }

  updateEvent(id: string | number, event: HistoricalEvent): Observable<HistoricalEvent> {
    return this.http.put<HistoricalEvent>(`${this.apiUrl}/${id}`, event);
  }

  deleteEvent(id: string | number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
