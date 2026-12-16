import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, map, tap, catchError } from 'rxjs';
import { User, UserRole } from '../models/history.models';

interface DbUsersSeed {
  users?: User[];
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly seedUrl = 'db.json';
  private readonly usersStorageKey = 'chronology_users_db';
  private readonly currentUserKey = 'currentUser';

  constructor(private http: HttpClient) {}

  private readUsersFromStorage(): User[] | null {
    const raw = localStorage.getItem(this.usersStorageKey);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  private writeUsersToStorage(users: User[]): void {
    localStorage.setItem(this.usersStorageKey, JSON.stringify(users));
  }

  private getAllUsers(): Observable<User[]> {
    const cached = this.readUsersFromStorage();
    if (cached) {
      return of(cached);
    }

    return this.http.get<DbUsersSeed>(this.seedUrl).pipe(
      map((res) => (Array.isArray(res?.users) ? res.users : [])),
      tap((users) => this.writeUsersToStorage(users)),
      catchError(() => {
        this.writeUsersToStorage([]);
        return of([]);
      })
    );
  }

  getUsers(): Observable<{ name: string; email: string }[]> {
    return this.getAllUsers().pipe(
      map((users) =>
        users.map((u) => ({
          name: u.name || 'Без имени',
          email: u.email
        }))
      )
    );
  }

  login(email: string, password: string): Observable<User | null> {
    const normalizedEmail = email.trim().toLowerCase();
    return this.getAllUsers().pipe(
      map((users) => {
        const found = users.find(
          (u) => u.email.toLowerCase() === normalizedEmail && u.password === password
        );
        if (!found) {
          return null;
        }

        const adminUser: User = { ...found, role: 'admin' };
        const updatedUsers = users.map((u) => (u.id === found.id ? adminUser : u));
        this.writeUsersToStorage(updatedUsers);
        return adminUser;
      }),
      tap((user) => {
        if (user) {
          localStorage.setItem(this.currentUserKey, JSON.stringify(user));
        }
      })
    );
  }

  checkEmailExists(email: string): Observable<boolean> {
    const normalizedEmail = email.trim().toLowerCase();
    return this.getAllUsers().pipe(
      map((users) => users.some((u) => u.email.toLowerCase() === normalizedEmail))
    );
  }

  register(payload: { name: string; email: string; password: string; role?: UserRole }): Observable<User> {
    const newUser: User = {
      id: String(Date.now()),
      name: payload.name.trim(),
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
      role: 'admin'
    };

    return this.getAllUsers().pipe(
      map((users) => {
        this.writeUsersToStorage([...users, newUser]);
        return newUser;
      }),
      tap((created) => {
        localStorage.setItem(this.currentUserKey, JSON.stringify(created));
      })
    );
  }

  logout(): void {
    localStorage.removeItem(this.currentUserKey);
  }

  getCurrentUser(): User | null {
    const raw = localStorage.getItem(this.currentUserKey);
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
