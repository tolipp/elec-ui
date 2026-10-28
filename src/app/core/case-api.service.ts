import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActionDef, Case, ProcessDef } from './model';
import { CASES, CURRENT_USER, INBOXES } from './mock-data';

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
const now = () => new Date().toISOString().slice(0, 19);

/**
 * Mock of the case API. Each public method maps to one REST endpoint of the
 * planned backend (comment above each). State lives in memory; a reload resets it.
 */
@Injectable({ providedIn: 'root' })
export class CaseApi {
  private http = inject(HttpClient);

  readonly user = CURRENT_USER;
  readonly inboxes = INBOXES;

  // GET /config/processes  (process definitions drive the whole case UI)
  readonly processes = toSignal(this.http.get<ProcessDef[]>('config/processes.json'), { initialValue: [] });

  private readonly _cases = signal<Case[]>(structuredClone(CASES));
  readonly cases = this._cases.asReadonly();

  readonly counts = computed(() => {
    const c: Record<string, number> = {};
    for (const i of this.inboxes) c[i.id] = this.casesIn(i.id).length;
    return c;
  });

  process(id: string) {
    return this.processes().find((p) => p.id === id);
  }

  // GET /inboxes/{id}/cases
  casesIn(inboxId: string): Case[] {
    const active = this._cases().filter((c) => c.status !== 'Abgelegt' && c.status !== 'Zusammengeführt');
    switch (inboxId) {
      case 'me':
        return active.filter((c) => c.assignee === this.user && c.status !== 'Pendent');
      case 'waiting':
        return active.filter((c) => c.status === 'Pendent');
      case 'all':
        return this._cases();
      default:
        return active.filter((c) => c.inbox === inboxId && c.status !== 'Pendent');
    }
  }

  // GET /cases/{id}
  get(id: string) {
    return this._cases().find((c) => c.id === id);
  }

  // POST /cases/{id}/claim
  claim(id: string) {
    this.update(id, (c) => {
      c.assignee = this.user;
      if (c.status === 'Neu') c.status = 'In Bearbeitung';
    }, 'Fall übernommen', `Fall an ${this.user} zugewiesen`);
  }

  // POST /cases/{id}/forward
  forward(id: string, inbox: string, assignee: string | undefined, comment: string) {
    const label = this.inboxes.find((i) => i.id === inbox)?.label ?? inbox;
    this.update(id, (c) => {
      c.inbox = inbox;
      c.assignee = assignee;
    }, 'Fall weitergeleitet', `An ${label}${assignee ? ' / ' + assignee : ''}${comment ? ': ' + comment : ''}`);
  }

  // POST /cases/{id}/pending
  setPending(id: string, until: string, reason: string) {
    this.update(id, (c) => {
      c.status = 'Pendent';
      c.pendingUntil = until;
    }, 'Fall pendent gesetzt', `Pendent bis ${until.split('-').reverse().join('.')}: ${reason}`);
  }

  // POST /cases/{id}/resume
  resume(id: string) {
    this.update(id, (c) => {
      c.status = 'In Bearbeitung';
      c.pendingUntil = undefined;
    }, 'Pendenz aufgehoben', 'Fall wieder in Bearbeitung');
  }

  // POST /cases/{targetId}/merge  { sourceIds }
  merge(targetId: string, sourceIds: string[]) {
    for (const s of sourceIds) {
      const src = this.get(s)!;
      this.update(targetId, (c) => {
        c.documents.push(...src.documents);
        c.notes.push(...src.notes);
      }, 'Fall zusammengeführt', `${s} in diesen Fall übernommen (${src.documents.length} Dokumente)`);
      this.update(s, (c) => (c.status = 'Zusammengeführt'), 'Fall zusammengeführt', `In ${targetId} übernommen`);
    }
  }

  // POST /cases
  create(processId: string, inbox: string, member: string, accountNo: string, note: string): string {
    const p = this.process(processId)!;
    const d = new Date();
    const id = `ZH-${d.toISOString().slice(0, 10).replaceAll('-', '')}-${String(37500 + this._cases().length).padStart(7, '0')}`;
    const c: Case = {
      id,
      processId,
      step: Object.keys(p.steps)[0],
      status: 'Neu',
      inbox,
      priority: 2,
      opened: d.toISOString().slice(0, 10),
      member,
      accountNo,
      attributes: {},
      partners: [{ role: 'Mitglied', data: { Name: member } }],
      documents: [],
      history: [{ title: 'Fall erstellt', text: `Fall ${processId} manuell erstellt`, at: now(), by: this.user }],
      notes: note ? [{ text: note, at: now(), by: this.user }] : [],
      actionStatus: {},
    };
    this._cases.update((cs) => [c, ...cs]);
    return id;
  }

  // POST /cases/{id}/notes
  addNote(id: string, text: string) {
    this.update(id, (c) => c.notes.unshift({ text, at: now(), by: this.user }));
  }

  // POST /cases/{id}/archive
  archive(id: string) {
    this.update(id, (c) => (c.status = 'Abgelegt'), 'Fall abgelegt', 'Prozess beendet');
  }

  // POST /cases/{id}/actions/{actionId}
  // External actions go through WorkPerformer to the target system. The mock fails
  // on the first call of an action already marked 'failed', then succeeds on retry.
  async execute(id: string, a: ActionDef): Promise<boolean> {
    await delay(a.kind === 'external' ? 900 : 300);
    const failed = this.get(id)?.actionStatus[a.id] === 'failed' && !this.retried.has(id + a.id);
    if (failed) this.retried.add(id + a.id);
    this.update(id, (c) => {
      c.actionStatus[a.id] = failed ? 'failed' : 'done';
      if (c.status === 'Neu') c.status = 'In Bearbeitung';
    },
      failed ? 'Aktion fehlgeschlagen' : 'Aktion ausgeführt',
      `${a.label}${a.target ? ' (' + a.target + ' via WorkPerformer)' : ''}${failed ? ': Zielsystem nicht erreichbar' : ''}`);
    return !failed;
  }
  private retried = new Set<string>();

  private update(id: string, fn: (c: Case) => void, title?: string, text?: string) {
    this._cases.update((cs) =>
      cs.map((c) => {
        if (c.id !== id) return c;
        const copy = structuredClone(c);
        fn(copy);
        if (title) copy.history.unshift({ title, text: text ?? '', at: now(), by: this.user });
        return copy;
      }),
    );
  }
}
