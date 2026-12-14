import { ChangeDetectorRef, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './auth.component.html',
  styleUrls: ['./auth.component.css']
})
export class AuthComponent {
  isLoginMode = true;
  authForm: FormGroup;
  errorMessage = '';

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {
    this.authForm = this.fb.group({
      name: ['', [Validators.maxLength(50)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(100)]],
      password: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(50)]]
    });
  }

  toggleMode(): void {
    this.isLoginMode = !this.isLoginMode;
    this.errorMessage = '';

    const nameControl = this.authForm.get('name');
    if (!this.isLoginMode) {
      nameControl?.setValidators([Validators.required, Validators.maxLength(50)]);
    } else {
      nameControl?.setValidators([Validators.maxLength(50)]);
    }
    nameControl?.updateValueAndValidity();
  }

  onSubmit(): void {
    if (this.authForm.invalid) {
      this.authForm.markAllAsTouched();
      return;
    }

    this.errorMessage = '';
    const { name, email, password } = this.authForm.value;

    if (this.isLoginMode) {
      this.authService.login(email, password).subscribe({
        next: (user) => {
          if (!user) {
            this.errorMessage = 'Неверный email или пароль';
            this.cdr.markForCheck();
            return;
          }

          if (user.role === 'admin') {
            this.router.navigate(['/system']);
          } else {
            this.router.navigate(['/profile']);
          }
        },
        error: () => {
          this.errorMessage = 'Ошибка соединения с сервером. Попробуйте позже.';
          this.cdr.markForCheck();
        }
      });
    } else {
      this.authService.checkEmailExists(email).subscribe({
        next: (exists) => {
          if (exists) {
            this.errorMessage = 'Пользователь с таким email уже существует';
            this.cdr.markForCheck();
            return;
          }

          this.authService.register({ name, email, password, role: 'user' }).subscribe({
            next: () => this.router.navigate(['/profile']),
            error: () => {
              this.errorMessage = 'Не удалось зарегистрировать пользователя. Проверьте сервер.';
              this.cdr.markForCheck();
            }
          });
        },
        error: () => {
          this.errorMessage = 'Ошибка соединения с сервером. Попробуйте позже.';
          this.cdr.markForCheck();
        }
      });
    }
  }
}
