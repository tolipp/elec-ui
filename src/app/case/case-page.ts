import { Component, computed, inject, input, signal } from '@angular/core';
import { Location } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { CaseApi } from '../core/case-api.service';
import { ActionDef, ActionKind } from '../core/model';
import { CasePanel } from '../shared/case-panel';
import { ForwardDialog, MergeDialog, NewCaseDialog, PendingDialog } from '../shared/dialogs';

const KIND_ICON: Record<ActionKind, string> = { external: 'open_in_new', dialog: 'exit_to_app', step: 'arrow_forward', subcase: 'library_add' };

@Component({
  selector: 'elec-case-page',
  imports: [RouterLink, MatIconModule, MatButtonModule, MatMenuModule, MatTooltipModule, MatProgressSpinnerModule, CasePanel],
  templateUrl: './case-page.html',
  styleUrl: './case-page.scss',
})
export class CasePage {
  caseId = input.required<string>();

  protected api = inject(CaseApi);
  private dialog = inject(MatDialog);
  private snack = inject(MatSnackBar);
  private router = inject(Router);
  private location = inject(Location);

  protected kindIcon = KIND_ICON;
  protected collapsed = signal<Set<string>>(new Set());
  protected running = signal<string | null>(null);
  protected panelOpen = signal(true);

  protected c = computed(() => this.api.get(this.caseId()));
  protected process = computed(() => this.c() && this.api.process(this.c()!.processId));
  protected groups = computed(() => this.process()?.steps[this.c()!.step] ?? []);
  protected inboxLabel = computed(() => this.api.inboxes.find((i) => i.id === this.c()?.inbox)?.label);
  /** Only the assignee can execute actions; others see the case read-only. */
  protected editable = computed(() => this.c()?.assignee === this.api.user && this.c()?.status !== 'Pendent' && !this.closed());
  protected closed = computed(() => ['Abgelegt', 'Zusammengeführt'].includes(this.c()?.status ?? ''));

  protected toggleGroup(t: string) {
    const s = new Set(this.collapsed());
    s.has(t) ? s.delete(t) : s.add(t);
    this.collapsed.set(s);
  }

  protected statusIcon(a: ActionDef) {
    return { done: 'check_circle', failed: 'cancel', open: 'visibility_off' }[this.c()!.actionStatus[a.id] ?? 'open'];
  }

  async run(a: ActionDef) {
    const id = this.caseId();
    switch (a.fn) {
      case 'pending': return this.pending();
      case 'forward': return this.forward();
      case 'archive':
        this.api.archive(id);
        this.snack.open('Fall abgelegt', undefined, { duration: 2500 });
        return this.router.navigate(['/inbox/me']);
    }
    if (a.kind === 'subcase') {
      const c = this.c()!;
      return this.dialog.open(NewCaseDialog, { width: '480px', data: { member: c.member, accountNo: c.accountNo } }).afterClosed()
        .subscribe((nid) => nid && this.snack.open(`Folgefall ${nid} erstellt`, undefined, { duration: 3000 }));
    }
    this.running.set(a.id);
    const ok = await this.api.execute(id, a);
    this.running.set(null);
    this.snack.open(ok ? `${a.label}: ausgeführt` : `${a.label}: ${a.target} nicht erreichbar, bitte erneut versuchen`, undefined, { duration: 3500 });
  }

  protected claim() {
    this.api.claim(this.caseId());
  }

  protected pending() {
    this.dialog.open(PendingDialog, { width: '420px', data: { id: this.caseId() } });
  }

  protected resume() {
    this.api.resume(this.caseId());
  }

  protected forward() {
    this.dialog.open(ForwardDialog, { width: '480px', data: { ids: [this.caseId()] } }).afterClosed()
      .subscribe((ok) => ok && this.router.navigate(['/inbox/me']));
  }

  protected merge() {
    const c = this.c()!;
    const others = this.api.cases().filter((o) => o.id !== c.id && o.accountNo === c.accountNo && !['Abgelegt', 'Zusammengeführt'].includes(o.status));
    if (!others.length) { this.snack.open('Keine weiteren offenen Fälle zu diesem Mitglied', undefined, { duration: 3000 }); return; }
    this.dialog.open(MergeDialog, { width: '520px', data: { ids: [c.id, ...others.map((o) => o.id)] } }).afterClosed()
      .subscribe((id) => id && id !== c.id && this.router.navigate(['/case', id]));
  }

  protected close() {
    this.location.back();
  }
}
