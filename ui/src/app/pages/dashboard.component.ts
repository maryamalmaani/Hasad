import { Component } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../api.service';
import { AuthService } from '../auth.service';
import { I18nService, TPipe } from '../i18n/i18n.service';

@Component({
  standalone: true, imports: [RouterLink, DatePipe, TPipe],
  template: `
  <header class="page-head">
    <div>
      <h1>{{ 'dash.welcome' | t:{ name: firstName } }}</h1>
      <p>{{ (auth.isStaff ? 'dash.subStaff' : 'dash.subStudent') | t }}</p>
    </div>
    @if (auth.isStudent) { <a class="btn primary" routerLink="/exams">{{ 'dash.takeExam' | t }}</a> }
  </header>

  @if (loadError) { <div class="alert" style="margin-bottom:16px" role="alert">{{ loadError }}</div> }

  @if (d) {
    <div class="stats">
      @if (d.counts) {
        <div class="stat"><b>{{ d.counts.students }}</b><span>{{ 'dash.students' | t }}</span></div>
        <div class="stat"><b>{{ d.counts.subjects }}</b><span>{{ 'dash.subjects' | t }}</span></div>
        <div class="stat"><b>{{ d.counts.questions }}</b><span>{{ 'dash.questions' | t }}</span></div>
        <div class="stat"><b>{{ d.counts.exams }}</b><span>{{ 'dash.exams' | t }}</span></div>
        @if (d.counts.users !== null) { <div class="stat"><b>{{ d.counts.users }}</b><span>{{ 'dash.users' | t }}</span></div> }
      }
      <div class="stat gold"><b>{{ d.attempts }}</b><span>{{ 'dash.attempts' | t }}</span></div>
      <div class="stat gold"><b>{{ d.average }}%</b><span>{{ 'dash.avg' | t }}</span></div>
      @if (auth.isStudent) {
        <div class="stat gold"><b>{{ d.best }}%</b><span>{{ 'dash.best' | t }}</span></div>
        <div class="stat gold"><b>{{ d.passed }}</b><span>{{ 'dash.passed' | t }}</span></div>
      } @else {
        <div class="stat gold"><b>{{ d.passRate }}%</b><span>{{ 'dash.passRate' | t }}</span></div>
      }
    </div>

    <div class="grid2">
      <section class="panel">
        <h2>{{ 'dash.distribution' | t }}</h2>
        @for (r of distRows; track r.i) {
          <div class="hbar" [class]="'hbar l' + r.i">
            <span>{{ buckets[r.i] | t }}</span>
            <div class="bar"><i [style.width.%]="r.count / maxDist * 100"></i></div>
            <b>{{ r.count }}</b>
          </div>
        }
      </section>
      <section class="panel">
        <h2>{{ 'dash.last7' | t }}</h2>
        <div class="vbars">
          @for (x of d.last7; track x.date) {
            <div><b>{{ x.count }}</b><i [class.zero]="!x.count" [style.height.px]="h(x.count)"></i>
              <span>{{ x.date | date:'EEE':undefined:i18n.lang }}</span></div>
          }
        </div>
      </section>
    </div>

    <div class="grid2">
      <section class="panel flush">
        <div class="filters"><h2 style="margin:0">{{ 'dash.recent' | t }}</h2></div>
        @if (d.recent.length) {
          <div class="table-wrap"><table class="data">
            <thead><tr>
              @if (auth.isStaff) { <th>{{ 'th.student' | t }}</th> }
              <th>{{ 'th.exam' | t }}</th><th>{{ 'th.score' | t }}</th><th>{{ 'th.result' | t }}</th>
            </tr></thead>
            <tbody>
            @for (r of d.recent; track r.id) {
              <tr>
                @if (auth.isStaff) { <td>{{ r.student }}</td> }
                <td>{{ r.exam }}<div class="sub">{{ r.takenAt | date:'mediumDate':undefined:i18n.lang }}</div></td>
                <td><div class="cell-bar"><div class="bar"><i [style.width.%]="r.percent"></i></div>{{ r.score }}/{{ r.total }}</div></td>
                <td><span class="tag" [class.pass]="r.passed" [class.fail]="!r.passed">{{ (r.passed ? 'common.pass' : 'common.fail') | t }}</span></td>
              </tr>
            }
            </tbody>
          </table></div>
        } @else { <div class="empty">{{ 'dash.noData' | t }}</div> }
      </section>

      @if (auth.isStaff) {
        <section class="panel">
          <h2>{{ 'dash.topExams' | t }}</h2>
          @for (e of d.topExams; track e.exam) {
            <div class="toprow"><div><b>{{ e.exam }}</b><div class="sub">{{ 'dash.attemptsN' | t:{ n: e.attempts } }}</div></div>
              <span class="tag">{{ e.average }}%</span></div>
          } @empty { <div class="empty" style="padding:20px">{{ 'dash.noData' | t }}</div> }
        </section>
      }
    </div>
  }`
})
export class DashboardComponent {
  d: any;
  loadError = '';
  buckets = ['dash.b0', 'dash.b1', 'dash.b2', 'dash.b3'];
  constructor(private api: ApiService, public auth: AuthService, public i18n: I18nService) {
    this.api.get<any>('dashboard').subscribe({
      next: x => this.d = x,
      error: e => this.loadError = this.i18n.loadError(e)
    });
  }
  get firstName() { return (this.auth.user?.fullName ?? '').split(' ')[0]; }
  get distRows() { return this.d.distribution.map((count: number, i: number) => ({ i, count })); }
  get maxDist() { return Math.max(1, ...this.d.distribution); }
  get maxDay() { return Math.max(1, ...this.d.last7.map((x: any) => x.count)); }
  h(c: number) { return Math.max(4, Math.round(c / this.maxDay * 100)); }
}
