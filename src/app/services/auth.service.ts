import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';
import { User, UserRole } from '../models/history.models';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly apiUrl = 'http://localhost:3000/users';
  private readonly storageKey = 'currentUser';

  constructor(private http: HttpClient) {}

  login(email: string, password: string): Observable<User | null> {
    const normalizedEmail = email.trim().toLowerCase();
    return this.http.get<User[]>(this.apiUrl).pipe(
      map((users) => {
        const found = users.find(
          (u) => u.email.toLowerCase() === normalizedEmail && u.password === password
        );
        return found ?? null;
      }),
      tap((user) => {
        if (user) {
          localStorage.setItem(this.storageKey, JSON.stringify(user));
        }
      })
    );
  }

  checkEmailExists(email: string): Observable<boolean> {
    const normalizedEmail = email.trim().toLowerCase();
    return this.http.get<User[]>(this.apiUrl).pipe(
      map((users) => users.some((u) => u.email.toLowerCase() === normalizedEmail))
    );
  }

  register(payload: { name: string; email: string; password: string; role?: UserRole }): Observable<User> {
    const newUser: User = {
      name: payload.name.trim(),
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
      role: payload.role ?? 'user'
    };

    return this.http.post<User>(this.apiUrl, newUser).pipe(
      tap((created) => {
        localStorage.setItem(this.storageKey, JSON.stringify(created));
      })
    );
  }

  logout(): void {
    localStorage.removeItem(this.storageKey);
  }

  getCurrentUser(): User | null {
    const raw = localStorage.getItem(this.storageKey);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as User;
    } catch {
      return null;
    }
  }

  isLoggedIn(): boolean {
    return this.getCurrentUser() !== null;
  }

  hasRole(role: UserRole): boolean {
    return this.getCurrentUser()?.role === role;
  }

  isAdmin(): boolean {
    return this.hasRole('admin');
  }
}
