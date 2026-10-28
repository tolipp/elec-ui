import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { CaseApi } from '../core/case-api.service';
import { Case, CaseStatus } from '../core/model';
import { CasePanel } from '../shared/case-panel';
import { ForwardDialog, MergeDialog, NewCaseDialog } from '../shared/dialogs';

type SortKey = 'opened' | 'priority' | 'member';

@Component({
  selector: 'elec-inbox-page',
  imports: [DatePipe, FormsModule, RouterLink, MatIconModule, MatButtonModule, MatCheckboxModule, MatMenuModule, MatTooltipModule, CasePanel],
  templateUrl: './inbox-page.html',
  styleUrl: './inbox-page.scss',
})
export class InboxPage {
  inboxId = input.required<string>();

  protected api = inject(CaseApi);
  private dialog = inject(MatDialog);
  private snack = inject(MatSnackBar);
  private router = inject(Router);

  protected q = signal('');
  protected statusFilter = signal<CaseStatus | null>(null);
  protected processFilter = signal<string | null>(null);
  protected sort = signal<SortKey>('opened');
  protected compact = signal(false);
  protected selected = signal<Set<string>>(new Set());
  protected focusId = signal<string | null>(null);
  protected statuses: CaseStatus[] = ['Neu', 'In Bearbeitung', 'Pendent', 'Abgelegt', 'Zusammengeführt'];

  protected inbox = computed(() => this.api.inboxes.find((i) => i.id === this.inboxId()));

  protected rows = computed(() => {
    const q = this.q().toLowerCase();
    const s = this.statusFilter();
    const p = this.processFilter();
    const key = this.sort();
    return this.api
      .casesIn(this.inboxId())
      .filter((c) => !s || c.status === s)
      .filter((c) => !p || c.processId === p)
      .filter((c) => !q || [c.id, c.member, c.person, c.accountNo, c.processId, this.processName(c)].some((v) => v?.toLowerCase().includes(q)))
      .sort((a, b) => (key === 'priority' ? a.priority - b.priority : key === 'member' ? a.member.localeCompare(b.member) : b.opened.localeCompare(a.opened)));
  });

  protected focus = computed(() => {
    const id = this.focusId();
    return (id && this.rows().find((c) => c.id === id)) || this.rows()[0];
  });

  protected selectedIds = computed(() => this.rows().filter((c) => this.selected().has(c.id)).map((c) => c.id));
  protected allSelected = computed(() => this.rows().length > 0 && this.selectedIds().length === this.rows().length);

  constructor() {
    // reset selection when switching inbox
    effect(() => {
      this.inboxId();
      this.selected.set(new Set());
      this.focusId.set(null);
    });
  }

  protected processName(c: Case) {
    return this.api.process(c.processId)?.name ?? c.processId;
  }

  protected toggle(id: string, on: boolean) {
    const s = new Set(this.selected());
    on ? s.add(id) : s.delete(id);
    this.selected.set(s);
  }

  protected toggleAll(on: boolean) {
    this.selected.set(new Set(on ? this.rows().map((c) => c.id) : []));
  }

  protected open(c: Case) {
    this.router.navigate(['/case', c.id]);
  }

  /** "Nächsten Fall holen": highest priority unassigned case of the team inboxes. */
  protected next() {
    const c = this.api.cases()
      .filter((c) => !c.assignee && c.status === 'Neu')
      .sort((a, b) => a.priority - b.priority || a.opened.localeCompare(b.opened))[0];
    if (!c) { this.snack.open('Kein offener Fall verfügbar', undefined, { duration: 2500 }); return; }
    this.api.claim(c.id);
    this.router.navigate(['/case', c.id]);
  }

  protected newCase() {
    this.dialog.open(NewCaseDialog, { width: '480px' }).afterClosed().subscribe((id) => {
      if (id) this.snack.open(`Fall ${id} erstellt`, 'Öffnen', { duration: 4000 }).onAction().subscribe(() => this.router.navigate(['/case', id]));
    });
  }

  protected forward() {
    this.dialog.open(ForwardDialog, { width: '480px', data: { ids: this.selectedIds() } }).afterClosed().subscribe((ok) => {
      if (ok) { this.snack.open('Weitergeleitet', undefined, { duration: 2500 }); this.selected.set(new Set()); }
    });
  }

  protected merge() {
    this.dialog.open(MergeDialog, { width: '520px', data: { ids: this.selectedIds() } }).afterClosed().subscribe((id) => {
      if (id) { this.snack.open(`In ${id} zusammengeführt`, undefined, { duration: 2500 }); this.selected.set(new Set()); this.focusId.set(id); }
    });
  }

  protected exportCsv() {
    const lines = [['Fall-ID', 'Prozess', 'Status', 'Mitglied', 'Abrechnungs-Nr.', 'Eröffnet'].join(';'),
      ...this.rows().map((c) => [c.id, c.processId, c.status, c.member, c.accountNo, c.opened].join(';'))];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    a.download = `${this.inboxId()}.csv`;
    a.click();
  }
}
