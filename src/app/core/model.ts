// Domain model. In the target architecture these types are generated from the
// OpenAPI contract of the case API (API-first), not written by hand.

/** How an action is executed. Mirrors the icons in the ELEC masks. */
export type ActionKind =
  | 'external' // opens a third-party app via WorkPerformer (icon: open_in_new)
  | 'dialog' // opens a dialog in this UI, e.g. set pending (icon: exit)
  | 'step' // completes the current step, BPMN moves on (icon: arrow)
  | 'subcase'; // starts a sub-process / new case (icon: library_add)

export type ActionStatus = 'open' | 'done' | 'failed';

export interface ActionDef {
  id: string;
  label: string;
  kind: ActionKind;
  /** Target system shown next to the action, e.g. IDC, LZ PV, BZ BW. */
  target?: string;
  /** Built-in UI function triggered by kind 'dialog' or 'step'. */
  fn?: 'pending' | 'forward' | 'archive' | 'complete';
}

export interface ActionGroupDef {
  title: string;
  actions: ActionDef[];
}

/** One field shown in "Informationen zum Fall" (process-specific context data). */
export interface FieldDef {
  key: string;
  label: string;
  group: string;
}

/**
 * Parameterised process definition. One per process (~180 + sub-processes).
 * The UI renders any case from this config; no process-specific code.
 */
export interface ProcessDef {
  id: string; // e.g. ik1060001
  name: string;
  steps: Record<string, ActionGroupDef[]>; // step name -> action groups
  fields: FieldDef[];
}

export type CaseStatus = 'Neu' | 'In Bearbeitung' | 'Pendent' | 'Abgelegt' | 'Zusammengeführt';

export interface Doc {
  id: string;
  title: string;
  date: string;
  type: string; // document type code, e.g. 014
  pages: number;
}

export interface HistoryEntry {
  title: string;
  text: string;
  at: string;
  by: string;
}

export interface Note {
  text: string;
  at: string;
  by: string;
}

export interface Partner {
  role: string; // Versicherte Person, Mitglied, ...
  data: Record<string, string>;
}

export interface Case {
  id: string; // Fall-ID, e.g. ZH-20240819-0037222
  processId: string;
  step: string;
  status: CaseStatus;
  inbox: string;
  assignee?: string;
  priority: 1 | 2 | 3;
  opened: string;
  pendingUntil?: string;
  locked?: boolean;
  member: string; // Mitglied (employer) display name
  person?: string; // insured person display name
  accountNo: string; // Abrechnungs-Nr.
  attributes: Record<string, string>;
  partners: Partner[];
  documents: Doc[];
  history: HistoryEntry[];
  notes: Note[];
  actionStatus: Record<string, ActionStatus>;
}

export interface Inbox {
  id: string;
  label: string;
  icon: string;
  kind: 'personal' | 'waiting' | 'team' | 'all';
}
