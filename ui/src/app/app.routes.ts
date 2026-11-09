import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './auth.guard';
import { LoginComponent } from './pages/login.component';
import { RegisterComponent } from './pages/register.component';
import { ForgotPasswordComponent } from './pages/forgot-password.component';
import { ResetPasswordComponent } from './pages/reset-password.component';
import { DashboardComponent } from './pages/dashboard.component';
import { StudentsComponent } from './pages/students.component';
import { SubjectsComponent } from './pages/subjects.component';
import { QuestionsComponent } from './pages/questions.component';
import { ExamsComponent } from './pages/exams.component';
import { TakeExamComponent } from './pages/take-exam.component';
import { ReportsComponent } from './pages/reports.component';
import { UsersComponent } from './pages/users.component';
import { AccountComponent } from './pages/account.component';

const staff = ['Admin', 'Teacher'];
const members = ['Admin', 'Teacher', 'Student'];   // a plain "User" has no access until an admin assigns a role

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },
  { path: 'forgot-password', component: ForgotPasswordComponent },
  { path: 'reset-password', component: ResetPasswordComponent },
  {
    path: '',
    canActivate: [authGuard],
    children: [
      { path: 'account', component: AccountComponent },
      {
        path: '',
        canActivate: [roleGuard(members)],
        children: [
          { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
          { path: 'dashboard', component: DashboardComponent },
          { path: 'students', component: StudentsComponent, canActivate: [roleGuard(staff)] },
          { path: 'subjects', component: SubjectsComponent, canActivate: [roleGuard(staff)] },
          { path: 'questions', component: QuestionsComponent, canActivate: [roleGuard(staff)] },
          { path: 'exams', component: ExamsComponent },
          { path: 'take/:id', component: TakeExamComponent },
          { path: 'reports', component: ReportsComponent },
          { path: 'users', component: UsersComponent, canActivate: [roleGuard(['Admin'])] },
        ]
      },
    ]
  },
  { path: '**', redirectTo: '' }
];
