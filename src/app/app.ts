import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { CaseApi } from './core/case-api.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatIconModule, MatButtonModule, MatSidenavModule, MatListModule, MatMenuModule, MatSelectModule, MatTooltipModule],
  template: `
    <header class="top">
      <mat-select class="tenant" [value]="'ZH'" aria-label="Kunde">
        <mat-option value="ZH">SVA Zürich</mat-option>
        <mat-option value="BE" disabled>AK Bern (Rollout später)</mat-option>
      </mat-select>
      <span class="app-name">ELEC Next <span class="muted">· Fallbearbeitung</span></span>
      <span class="env">DEV</span>
      <span class="spacer"></span>
      <button mat-icon-button [matMenuTriggerFor]="apps" matTooltip="Applikationen"><mat-icon>apps</mat-icon></button>
      <mat-menu #apps>
        <button mat-menu-item><mat-icon>description</mat-icon>DMS</button>
        <button mat-menu-item><mat-icon>account_tree</mat-icon>BZ BW</button>
        <button mat-menu-item><mat-icon>badge</mat-icon>LZ PV</button>
      </mat-menu>
      <button mat-icon-button [matTooltip]="'Angemeldet via SSO als ' + api.user"><mat-icon class="user">how_to_reg</mat-icon></button>
    </header>

    <mat-sidenav-container class="body">
      <mat-sidenav mode="side" [opened]="navOpen()" class="nav">
        <div class="nav-head">
          <button mat-icon-button (click)="navOpen.set(false)" aria-label="Navigation schliessen"><mat-icon>arrow_back</mat-icon></button>
        </div>
        <div class="nav-title"><mat-icon>inbox</mat-icon> Inbox</div>
        <mat-nav-list>
          @for (i of api.inboxes; track i.id) {
            <a mat-list-item [routerLink]="['/inbox', i.id]" routerLinkActive="active">
              <mat-icon matListItemIcon>{{ i.icon }}</mat-icon>
              <span matListItemTitle>{{ i.label }}</span>
              <span matListItemMeta class="count">{{ api.counts()[i.id] }}</span>
            </a>
          }
        </mat-nav-list>
      </mat-sidenav>
      <mat-sidenav-content>
        @if (!navOpen()) {
          <button mat-icon-button class="nav-open" (click)="navOpen.set(true)" aria-label="Navigation öffnen"><mat-icon>menu</mat-icon></button>
        }
        <router-outlet />
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: `
    :host { display: flex; flex-direction: column; height: 100vh; }
    .top { height: 56px; display: flex; align-items: center; gap: 16px; padding: 0 12px 0 16px; background: #fff; border-bottom: 1px solid var(--elec-line); }
    .tenant { width: 150px; font-weight: 500; }
    .app-name { font-size: 18px; font-weight: 500; }
    .env { font-size: 11px; font-weight: 500; padding: 2px 8px; border-radius: 10px; background: #fff3c4; color: #7a5b00; }
    .user { color: var(--elec-ok); }
    .body { flex: 1; background: var(--elec-bg); }
    .nav { width: 300px; border-right: 1px solid var(--elec-line); }
    .nav-head { height: 52px; display: flex; justify-content: flex-end; align-items: center; padding-right: 8px; color: #fff;
      background: linear-gradient(90deg, #12909f, #1b5f78); }
    .nav-head button { color: #fff; }
    .nav-title { display: flex; align-items: center; gap: 8px; padding: 16px; font-size: 20px; border-bottom: 1px solid var(--elec-line); }
    .active { background: #e7f4f5; }
    .count { font-size: 12px; color: var(--elec-muted); }
    .nav-open { position: absolute; top: 8px; left: 8px; z-index: 2; }
  `,
})
export class App {
  protected api = inject(CaseApi);
  protected navOpen = signal(true);
}
