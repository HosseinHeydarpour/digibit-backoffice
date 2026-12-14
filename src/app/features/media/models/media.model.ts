/** One row of `GET /media` (UI-008). */
export interface MediaAsset {
  readonly id: string;
  readonly fileName: string;
  readonly contentType: string;
  readonly size: number;
  readonly url: string;
  readonly title: string | null;
  readonly alt: string | null;
  readonly context: string;
  readonly width: number;
  readonly height: number;
  readonly createdAt: number;
}

export interface MediaQuery {
  readonly query?: string;
  readonly context?: string;
  readonly page?: number;
  readonly pageSize?: number;
}
