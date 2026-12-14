/** One FAQ row as `/admin/faq` returns it. */
export interface FaqItem {
  readonly id: string;
  readonly category: string;
  readonly question: string;
  readonly answer: string;
  readonly displayOrder: number;
  readonly isActive: boolean;
}

/** The create/update body; the id and timestamps stay server-owned. */
export interface FaqInput {
  readonly category: string;
  readonly question: string;
  readonly answer: string;
  readonly displayOrder: number;
  readonly isActive: boolean;
}
