import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  NgZone,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
  inject,
  signal,
} from '@angular/core';

const DEFAULT_CENTER: [number, number] = [29.575312, 52.480246];

interface LeafletPoint {
  lat: number;
  lng: number;
}

interface LeafletMouseEvent {
  latlng: LeafletPoint;
}

interface LeafletMap {
  on(event: 'click', handler: (event: LeafletMouseEvent) => void): void;
  panTo(latlng: [number, number] | LeafletPoint): void;
  remove(): void;
  setView(latlng: [number, number] | LeafletPoint, zoom: number): void;
}

interface LeafletTileLayer {
  addTo(map: LeafletMap): LeafletTileLayer;
  on(event: 'tileerror', handler: () => void): void;
}

interface LeafletMarker {
  addTo(map: LeafletMap): LeafletMarker;
  getLatLng(): LeafletPoint;
  on(event: 'dragend', handler: () => void): void;
  remove(): void;
  setLatLng(latlng: [number, number] | LeafletPoint): void;
}

interface LeafletNamespace {
  divIcon(options: {
    className?: string;
    html?: string;
    iconAnchor?: [number, number];
    iconSize?: [number, number];
  }): unknown;
  map(
    host: HTMLElement,
    options: { center: [number, number]; scrollWheelZoom?: boolean; zoom: number },
  ): LeafletMap;
  marker(latlng: [number, number], options: { draggable?: boolean; icon?: unknown }): LeafletMarker;
  tileLayer(url: string, options: { attribution?: string; maxZoom?: number }): LeafletTileLayer;
}

declare global {
  interface Window {
    L?: LeafletNamespace;
  }
}

/**
 * Click-to-pick Leaflet map for the store location. Leaflet is keyless and this
 * uses CARTO's OSM-based basemap instead of the OSM tile server that blocked the
 * storefront. The public contact page renders a keyless Google Maps embed from
 * the coordinates saved here.
 */
@Component({
  selector: 'app-location-picker',
  templateUrl: './location-picker.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LocationPicker implements AfterViewInit, OnChanges, OnDestroy {
  @Input() latitude: number | null = null;
  @Input() longitude: number | null = null;
  @Output() readonly picked = new EventEmitter<{ latitude: number; longitude: number }>();
  @ViewChild('host') private host?: ElementRef<HTMLElement>;

  readonly error = signal<string | null>(null);

  private readonly zone = inject(NgZone);
  private map: LeafletMap | null = null;
  private marker: LeafletMarker | null = null;
  private destroyed = false;
  private loading = false;

  ngAfterViewInit(): void {
    this.loadLeaflet();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['latitude'] || changes['longitude']) {
      this.syncMarker();
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.marker?.remove();
    this.marker = null;
    this.map?.remove();
    this.map = null;
  }

  private loadLeaflet(): void {
    if (this.loading || this.destroyed) {
      return;
    }

    if (window.L) {
      this.initMap();
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>('script[data-digibit-leaflet]');

    if (existing) {
      existing.addEventListener('load', () => this.initMap(), { once: true });
      existing.addEventListener(
        'error',
        () => this.fail('بارگذاری نقشه ناموفق بود؛ اتصال شبکه را بررسی کن.'),
        { once: true },
      );
      return;
    }

    this.loading = true;

    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(css);

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.async = true;
    script.dataset['digibitLeaflet'] = 'true';
    script.addEventListener(
      'load',
      () => {
        this.loading = false;
        this.initMap();
      },
      { once: true },
    );
    script.addEventListener(
      'error',
      () => {
        this.loading = false;
        this.fail('بارگذاری نقشه ناموفق بود؛ اتصال شبکه را بررسی کن.');
      },
      { once: true },
    );
    document.head.appendChild(script);
  }

  private initMap(): void {
    const L = window.L;
    const host = this.host?.nativeElement;

    if (!L || !host || this.map || this.destroyed) {
      return;
    }

    const point = this.position();
    const start: [number, number] = point ? [point.lat, point.lng] : DEFAULT_CENTER;

    this.map = L.map(host, {
      center: start,
      zoom: point ? 15 : 12,
      scrollWheelZoom: false,
    });

    const tiles = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 19,
        attribution:
          'Tiles &copy; <a href="https://www.esri.com/" target="_blank" rel="noopener">Esri</a>',
      },
    );

    let tileErrors = 0;
    tiles.on('tileerror', () => {
      tileErrors += 1;

      if (tileErrors > 3) {
        this.fail('بارگذاری کاشی‌های نقشه ناموفق بود؛ عرض و طول را دستی وارد کن.');
      }
    });
    tiles.addTo(this.map);

    this.map.on('click', (event) => {
      this.choose({ lat: event.latlng.lat, lng: event.latlng.lng });
    });

    this.syncMarker();
  }

  private syncMarker(): void {
    if (!this.map) {
      return;
    }

    const point = this.position();

    if (!point) {
      this.marker?.remove();
      this.marker = null;
      return;
    }

    this.placeMarker(point, false);
  }

  private placeMarker(point: LeafletPoint, pan: boolean): void {
    const L = window.L;

    if (!L || !this.map) {
      return;
    }

    if (!this.marker) {
      this.marker = L.marker([point.lat, point.lng], {
        draggable: true,
        icon: this.pinIcon(),
      }).addTo(this.map);
      this.marker.on('dragend', () => {
        const next = this.marker?.getLatLng();

        if (next) {
          this.choose({ lat: next.lat, lng: next.lng });
        }
      });
      return;
    }

    const current = this.marker.getLatLng();
    const moved =
      Math.abs(current.lat - point.lat) > 1e-9 || Math.abs(current.lng - point.lng) > 1e-9;

    if (moved) {
      this.marker.setLatLng([point.lat, point.lng]);

      if (pan) {
        this.map.panTo([point.lat, point.lng]);
      }
    }
  }

  private choose(point: LeafletPoint): void {
    this.placeMarker(point, true);
    this.zone.run(() => this.picked.emit({ latitude: point.lat, longitude: point.lng }));
  }

  private position(): LeafletPoint | null {
    const latitude = this.latitude;
    const longitude = this.longitude;

    if (
      latitude === null ||
      longitude === null ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude)
    ) {
      return null;
    }

    return { lat: latitude, lng: longitude };
  }

  private pinIcon(): unknown {
    return window.L?.divIcon({
      className: 'contact-map-pin',
      html: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 40" width="32" height="40" aria-hidden="true"><path fill="#ef4444" d="M16 0C7.163 0 0 7.163 0 16c0 12 16 24 16 24s16-12 16-24C32 7.163 24.837 0 16 0Z"/><circle cx="16" cy="16" r="6" fill="#fff"/></svg>',
      iconSize: [32, 40],
      iconAnchor: [16, 40],
    });
  }

  private fail(message: string): void {
    this.zone.run(() => this.error.set(message));
  }
}
