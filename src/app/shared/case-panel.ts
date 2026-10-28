import { Component, computed, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatTabsModule } from '@angular/material/tabs';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatBadgeModule } from '@angular/material/badge';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { Case } from '../core/model';
import { CaseApi } from '../core/case-api.service';
import { DocViewerDialog } from './dialogs';

/** Context panel: documents, partner data, case attributes, notes, history. */
@Component({
  selector: 'elec-case-panel',
  imports: [DatePipe, FormsModule, MatTabsModule, MatIconModule, MatButtonModule, MatBadgeModule, MatCheckboxModule, MatExpansionModule, MatFormFieldModule, MatInputModule, MatTooltipModule],
  template: `
    @let c = case();
    <mat-tab-group mat-stretch-tabs disablePagination [selectedIndex]="startTab()" animationDuration="0">
      <mat-tab aria-label="Dokumente">
        <ng-template mat-tab-label>
          <mat-icon aria-hidden="false" [matBadge]="c.documents.length || null" matBadgeSize="small" matTooltip="Dokumente">description</mat-icon>
        </ng-template>
        <div class="pane">
          <div class="pane-head"><h3>Dokumente</h3><span class="spacer"></span>
            <button mat-icon-button matTooltip="Sortieren" (click)="docAsc.set(!docAsc())"><mat-icon>swap_vert</mat-icon></button>
          </div>
          @for (d of docs(); track d.id) {
            <div class="doc" (click)="openDoc(d)">
              <mat-icon class="muted">picture_as_pdf</mat-icon>
              <div><div class="strong">{{ d.title }}</div><div class="muted">{{ d.date | date: 'dd.MM.yyyy' }} · Typ {{ d.type }} · {{ d.pages }} S.</div></div>
            </div>
          } @empty {
            <div class="info"><mat-icon>info</mat-icon> Keine Dokumente vorhanden.</div>
          }
        </div>
      </mat-tab>

      <mat-tab aria-label="Partnerdaten">
        <ng-template mat-tab-label><mat-icon matTooltip="Partnerdaten">person</mat-icon></ng-template>
        <div class="pane">
          <div class="pane-head"><h3>Partnerdaten</h3></div>
          <mat-accordion multi>
            @for (p of c.partners; track p.role) {
              <mat-expansion-panel expanded class="mat-elevation-z0">
                <mat-expansion-panel-header>{{ p.role }}</mat-expansion-panel-header>
                @for (kv of entries(p.data); track kv[0]) {
                  <div class="field"><label>{{ kv[0] }}</label><div>{{ kv[1] || '–' }}</div></div>
                }
              </mat-expansion-panel>
            }
          </mat-accordion>
        </div>
      </mat-tab>

      <mat-tab aria-label="Informationen zum Fall">
        <ng-template mat-tab-label><mat-icon matTooltip="Informationen zum Fall">assignment</mat-icon></ng-template>
        <div class="pane">
          <div class="pane-head"><h3>Informationen zum Fall</h3></div>
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="filter">
            <mat-icon matPrefix>search</mat-icon>
            <input matInput placeholder="Attribut suchen" [(ngModel)]="q" />
          </mat-form-field>
          @for (g of info(); track g.group) {
            <div class="group">{{ g.group }}</div>
            @for (f of g.fields; track f.label) {
              <div class="field"><label>{{ f.label }}</label><div>{{ f.value || '–' }}</div></div>
            }
          }
        </div>
      </mat-tab>

      <mat-tab aria-label="Notizen">
        <ng-template mat-tab-label>
          <mat-icon aria-hidden="false" [matBadge]="c.notes.length || null" matBadgeSize="small" matTooltip="Notizen">chat_bubble</mat-icon>
        </ng-template>
        <div class="pane">
          <div class="pane-head"><h3>Notizen</h3></div>
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="filter">
            <textarea matInput rows="2" placeholder="Notiz erfassen" [(ngModel)]="note"></textarea>
          </mat-form-field>
          <button mat-flat-button [disabled]="!note.trim()" (click)="addNote()">Speichern</button>
          @for (n of c.notes; track n.at) {
            <div class="entry"><div>{{ n.text }}</div><div class="muted small">{{ n.at | date: 'dd.MM.yyyy HH:mm' }}, {{ n.by }}</div></div>
          }
        </div>
      </mat-tab>

      <mat-tab aria-label="Fall-Historie">
        <ng-template mat-tab-label>
          <mat-icon aria-hidden="false" [matBadge]="c.history.length" matBadgeSize="small" matTooltip="Fall-Historie">history</mat-icon>
        </ng-template>
        <div class="pane">
          <div class="pane-head"><h3>Fall-Historie</h3></div>
          @for (h of c.history; track $index) {
            <div class="entry"><div class="strong">{{ h.title }}</div><div>{{ h.text }}</div>
              <div class="muted small">{{ h.at | date: 'dd.MM.yyyy HH:mm:ss' }}, {{ h.by }}</div></div>
          }
        </div>
      </mat-tab>
    </mat-tab-group>
  `,
  styles: `
    :host { display: block; background: #fff; height: 100%; overflow-y: auto; overflow-x: hidden; }
    :host ::ng-deep .mat-mdc-tab { min-width: 0; padding: 0 4px; }
    .pane { padding: 8px 20px 24px; }
    .pane-head { display: flex; align-items: center; min-height: 48px; }
    h3 { margin: 0; font-size: 17px; font-weight: 500; }
    .doc { display: flex; gap: 12px; padding: 10px 6px; border-radius: 6px; cursor: pointer; }
    .doc:hover { background: #f0f7f8; }
    .strong { font-weight: 500; }
    .info { display: flex; gap: 10px; align-items: center; padding: 12px; background: #eef5f6; border-radius: 4px; }
    .info mat-icon { color: var(--elec-accent); }
    .group { margin: 18px 0 6px; font-weight: 500; }
    .field { margin: 10px 0; }
    .field label { display: block; font-size: 13px; color: var(--elec-muted); }
    .filter { width: 100%; margin: 4px 0 8px; }
    .entry { padding: 10px 0; border-bottom: 1px solid var(--elec-line); }
    .small { font-size: 12px; margin-top: 4px; }
  `,
})
export class CasePanel {
  case = input.required<Case>();
  startTab = input(2);

  private api = inject(CaseApi);
  private dialog = inject(MatDialog);
  protected q = '';
  protected note = '';
  protected docAsc = signal(false);

  protected entries = (o: Record<string, string>) => Object.entries(o);

  protected docs = computed(() =>
    [...this.case().documents].sort((a, b) => (this.docAsc() ? 1 : -1) * a.date.localeCompare(b.date)),
  );

  protected info() {
    const c = this.case();
    const p = this.api.process(c.processId);
    const base = [
      ['Falleröffnung', c.opened.split('-').reverse().join('.')],
      ['Prozess', `${p?.name} [${c.processId}]`],
      ['Prozessschritt', c.step],
      ['Fall-Status', c.status + (c.pendingUntil ? ` bis ${c.pendingUntil.split('-').reverse().join('.')}` : '')],
      ['Zugewiesen an', c.assignee],
      ['Abrechnungs-Nr.', c.accountNo],
      ['Priorität', ['', '1 (hoch)', '2 (normal)', '3 (tief)'][c.priority]],
      ['Inbox', c.inbox],
      ['Fall-ID', c.id],
    ].map(([label, value]) => ({ label: label!, value, group: 'Basisdaten' }));
    const extra = (p?.fields ?? []).map((f) => ({ label: f.label, value: c.attributes[f.key], group: f.group }));
    const q = this.q.toLowerCase();
    const all = [...base, ...extra].filter((f) => !q || f.label.toLowerCase().includes(q) || (f.value ?? '').toLowerCase().includes(q));
    const groups = [...new Set(all.map((f) => f.group))];
    return groups.map((group) => ({ group, fields: all.filter((f) => f.group === group) }));
  }

  protected addNote() {
    this.api.addNote(this.case().id, this.note.trim());
    this.note = '';
  }

  protected openDoc(d: Case['documents'][number]) {
    this.dialog.open(DocViewerDialog, { data: { doc: d, caseId: this.case().id }, width: '760px' });
  }
}
