export interface HistoricalEvent {
  id?: number | string;
  year: number;
  title: string;
  era: string;
  description: string;
  participants?: string;
  causes?: string;
  consequences?: string;
  imageUrl?: string;
}

export type UserRole = 'user' | 'admin';

export interface User {
  id?: number | string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
}
