import { Component, computed, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { CaseApi } from '../core/case-api.service';
import { Doc } from '../core/model';
import { USERS } from '../core/mock-data';

const COMMON = [FormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatIconModule];

/** Fall weiterleiten: to a team inbox and optionally a person. */
@Component({
  imports: COMMON,
  template: `
    <h2 mat-dialog-title>Fall weiterleiten</h2>
    <mat-dialog-content>
      <p class="muted">{{ data.ids.length }} Fall/Fälle: {{ data.ids.join(', ') }}</p>
      <mat-form-field><mat-label>Ziel-Inbox</mat-label>
        <mat-select [(ngModel)]="inbox" required>
          @for (i of teams; track i.id) { <mat-option [value]="i.id">{{ i.label }}</mat-option> }
        </mat-select>
      </mat-form-field>
      <mat-form-field><mat-label>Person (optional)</mat-label>
        <mat-select [(ngModel)]="user">
          <mat-option [value]="undefined">– Team –</mat-option>
          @for (u of users; track u) { <mat-option [value]="u">{{ u }}</mat-option> }
        </mat-select>
      </mat-form-field>
      <mat-form-field><mat-label>Bemerkung</mat-label><textarea matInput rows="2" [(ngModel)]="comment"></textarea></mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Abbrechen</button>
      <button mat-flat-button [disabled]="!inbox" (click)="ok()">Weiterleiten</button>
    </mat-dialog-actions>
  `,
})
export class ForwardDialog {
  protected data = inject<{ ids: string[] }>(MAT_DIALOG_DATA);
  private api = inject(CaseApi);
  private ref = inject(MatDialogRef);
  protected teams = this.api.inboxes.filter((i) => i.kind === 'team');
  protected users = USERS;
  protected inbox = '';
  protected user?: string;
  protected comment = '';
  ok() {
    this.data.ids.forEach((id) => this.api.forward(id, this.inbox, this.user, this.comment));
    this.ref.close(true);
  }
}

/** Fall pendent setzen: until a date, with a reason. */
@Component({
  imports: [...COMMON, MatDatepickerModule],
  template: `
    <h2 mat-dialog-title>Fall pendent setzen</h2>
    <mat-dialog-content>
      <mat-form-field><mat-label>Pendent bis</mat-label>
        <input matInput [matDatepicker]="dp" [(ngModel)]="until" [min]="today" required />
        <mat-datepicker-toggle matIconSuffix [for]="dp" /><mat-datepicker #dp />
      </mat-form-field>
      <mat-form-field><mat-label>Grund</mat-label>
        <mat-select [(ngModel)]="reason" required>
          @for (r of reasons; track r) { <mat-option [value]="r">{{ r }}</mat-option> }
        </mat-select>
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Abbrechen</button>
      <button mat-flat-button [disabled]="!until || !reason" (click)="ok()">Pendent setzen</button>
    </mat-dialog-actions>
  `,
})
export class PendingDialog {
  private data = inject<{ id: string }>(MAT_DIALOG_DATA);
  private api = inject(CaseApi);
  private ref = inject(MatDialogRef);
  protected today = new Date();
  protected until: Date | null = new Date(Date.now() + 14 * 864e5);
  protected reason = '';
  protected reasons = ['Antwort Mitglied abwarten', 'Antwort versicherte Person abwarten', 'ZAS-Auszug abwarten', 'Interne Abklärung'];
  ok() {
    const d = this.until!;
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    this.api.setPending(this.data.id, iso, this.reason);
    this.ref.close(true);
  }
}

/** Fälle zusammenführen: pick the leading case, the others are merged into it. */
@Component({
  imports: COMMON,
  template: `
    <h2 mat-dialog-title>Fälle zusammenführen</h2>
    <mat-dialog-content>
      <p>Dokumente und Notizen der übrigen Fälle werden in den führenden Fall übernommen.</p>
      <mat-form-field><mat-label>Führender Fall</mat-label>
        <mat-select [(ngModel)]="target">
          @for (c of cases(); track c.id) { <mat-option [value]="c.id">{{ c.id }} · {{ c.member }}</mat-option> }
        </mat-select>
      </mat-form-field>
      @if (mixed()) { <p class="warn"><mat-icon>warning</mat-icon> Die Fälle gehören zu verschiedenen Mitgliedern.</p> }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Abbrechen</button>
      <button mat-flat-button (click)="ok()">Zusammenführen</button>
    </mat-dialog-actions>
  `,
  styles: `.warn { display: flex; gap: 8px; align-items: center; color: #9a6200; }`,
})
export class MergeDialog {
  private data = inject<{ ids: string[] }>(MAT_DIALOG_DATA);
  private api = inject(CaseApi);
  private ref = inject(MatDialogRef);
  protected cases = computed(() => this.data.ids.map((id) => this.api.get(id)!));
  protected mixed = computed(() => new Set(this.cases().map((c) => c.accountNo)).size > 1);
  protected target = this.data.ids[0];
  ok() {
    this.api.merge(this.target, this.data.ids.filter((i) => i !== this.target));
    this.ref.close(this.target);
  }
}

/** Neuen Fall erstellen: process from the catalogue, team inbox, member. */
@Component({
  imports: COMMON,
  template: `
    <h2 mat-dialog-title>Neuen Fall erstellen</h2>
    <mat-dialog-content>
      <mat-form-field><mat-label>Prozess</mat-label>
        <mat-select [(ngModel)]="processId" required>
          @for (p of api.processes(); track p.id) { <mat-option [value]="p.id">{{ p.name }} [{{ p.id }}]</mat-option> }
        </mat-select>
      </mat-form-field>
      <mat-form-field><mat-label>Inbox</mat-label>
        <mat-select [(ngModel)]="inbox" required>
          @for (i of teams; track i.id) { <mat-option [value]="i.id">{{ i.label }}</mat-option> }
        </mat-select>
      </mat-form-field>
      <mat-form-field><mat-label>Mitglied</mat-label><input matInput [(ngModel)]="member" required /></mat-form-field>
      <mat-form-field><mat-label>Abrechnungs-Nr.</mat-label><input matInput [(ngModel)]="accountNo" placeholder="10.187.011" /></mat-form-field>
      <mat-form-field><mat-label>Notiz</mat-label><textarea matInput rows="2" [(ngModel)]="note"></textarea></mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Abbrechen</button>
      <button mat-flat-button [disabled]="!processId || !inbox || !member" (click)="ok()">Erstellen</button>
    </mat-dialog-actions>
  `,
})
export class NewCaseDialog {
  protected api = inject(CaseApi);
  private ref = inject(MatDialogRef);
  private data = inject<{ processId?: string; member?: string; accountNo?: string } | null>(MAT_DIALOG_DATA, { optional: true });
  protected teams = this.api.inboxes.filter((i) => i.kind === 'team');
  protected processId = this.data?.processId ?? '';
  protected inbox = 'AR_IB_VB_IK_TEAM';
  protected member = this.data?.member ?? '';
  protected accountNo = this.data?.accountNo ?? '';
  protected note = '';
  ok() {
    this.ref.close(this.api.create(this.processId, this.inbox, this.member, this.accountNo, this.note));
  }
}

/** Placeholder viewer. In the target system the document is streamed from the DMS. */
@Component({
  imports: [...COMMON, DatePipe, MatCheckboxModule],
  template: `
    <h2 mat-dialog-title>{{ data.doc.title }}</h2>
    <mat-dialog-content>
      <p class="muted">DMS-ID {{ data.doc.id }} · Typ {{ data.doc.type }} · {{ data.doc.date | date: 'dd.MM.yyyy' }}</p>
      <div class="pages">
        @for (p of pages; track p) {
          <div class="page"><div class="l w60"></div><div class="l w40"></div><div class="l"></div><div class="l"></div><div class="l w80"></div><span>Seite {{ p }}</span></div>
        }
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end"><button mat-button mat-dialog-close>Schliessen</button></mat-dialog-actions>
  `,
  styles: `
    .pages { display: flex; gap: 16px; overflow-x: auto; padding: 8px 0; }
    .page { flex: 0 0 220px; height: 300px; background: #fff; border: 1px solid #ddd; box-shadow: 0 1px 3px #0002; padding: 24px 18px; position: relative; box-sizing: border-box; }
    .l { height: 8px; background: #e6e8eb; margin-bottom: 12px; border-radius: 2px; }
    .w60 { width: 60%; } .w40 { width: 40%; } .w80 { width: 80%; }
    span { position: absolute; bottom: 8px; right: 12px; font-size: 11px; color: #999; }
  `,
})
export class DocViewerDialog {
  protected data = inject<{ doc: Doc; caseId: string }>(MAT_DIALOG_DATA);
  protected pages = Array.from({ length: this.data.doc.pages }, (_, i) => i + 1);
}
