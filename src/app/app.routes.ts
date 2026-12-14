import { Routes } from '@angular/router';
import { HomeComponent } from './pages/home/home.component';
import { AuthComponent } from './pages/auth/auth.component';
import { SystemComponent } from './pages/system/system.component';
import { ProfileComponent } from './pages/profile/profile.component';
import { adminGuard, authGuard } from './guards/auth.guard';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'auth', component: AuthComponent },
  { path: 'profile', component: ProfileComponent, canActivate: [authGuard] },
  { path: 'system', component: SystemComponent, canActivate: [adminGuard] },
  { path: '**', redirectTo: '' }
];
