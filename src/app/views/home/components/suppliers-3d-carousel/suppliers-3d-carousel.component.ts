import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  input,
  NgZone,
  PLATFORM_ID,
  ViewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import gsap from 'gsap';
import { SupplierRes } from '../../../../types/suppliers/SupplierRes.interface';

@Component({
  selector: 'app-suppliers-3d-carousel',
  standalone: true,
  imports: [],
  templateUrl: './suppliers-3d-carousel.component.html',
  styleUrl: './suppliers-3d-carousel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Suppliers3dCarouselComponent implements AfterViewInit {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly ngZone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly host = inject(ElementRef);

  suppliers = input<SupplierRes[]>([]);

  @ViewChild('stageRef') stageRef?: ElementRef<HTMLElement>;
  @ViewChild('ringRef') ringRef?: ElementRef<HTMLElement>;

  readonly fallbackImage = '/assets/images/fitoherb-leaf-icon.png';

  private readonly REF_RING_COUNT = 14;
  private readonly MOBILE_BREAKPOINT = 768;
  private readonly MOBILE_REF_RING_COUNT = 10;
  private readonly MOBILE_RADIUS_FACTOR = 1.06;
  private readonly MOBILE_MIN_CARD_W = 185;
  private readonly MOBILE_MAX_CARD_W = 220;
  private readonly RADIUS_FACTOR = 1.14;
  private readonly AUTO_CARDS_PER_SEC = 0.086; // mesma velocidade angular do anel original de 14 cards (2.2 deg/s)
  private readonly IDLE_RESUME_SECONDS = 2.5; // pausa após arrastar antes de voltar a rodar
  private readonly LUT_SIZE = 512;

  private st = { offset: 0 };
  private radius = 420;
  private rx = 420;
  private cardSpacing = 240;
  private extraDepth = 0;
  private lutX = new Float32Array(this.LUT_SIZE);
  private lutZ = new Float32Array(this.LUT_SIZE);
  private lutRotY = new Float32Array(this.LUT_SIZE);
  private cachedCards: HTMLElement[] = [];
  private cachedDims: (HTMLElement | null)[] = [];
  private lastDims: string[] = [];
  private isInViewport = true;
  private intersectionObserver: IntersectionObserver | null = null;
  private dragging = false;
  private didDrag = false;
  private pointerCaptured = false;
  private lastX = 0;
  private totalDx = 0;
  private vel = 0;
  private idle = this.IDLE_RESUME_SECONDS;
  private lastTime = 0;
  private rafId: number | null = null;
  private layoutRafId: number | null = null;
  private viewReady = false;
  private reduceMotion = false;
  private boundStage: HTMLElement | null = null;
  private cleanupStageListeners: (() => void) | null = null;

  constructor() {
    effect(() => {
      // Track suppliers signal so layout recomputes whenever data arrives
      const list = this.suppliers();
      if (!this.viewReady || !isPlatformBrowser(this.platformId)) return;
      if (list.length === 0) return;

      this.ngZone.runOutsideAngular(() => {
        if (this.layoutRafId !== null) {
          cancelAnimationFrame(this.layoutRafId);
        }
        this.layoutRafId = requestAnimationFrame(() => {
          this.layoutRafId = null;
          this.layout();
        });
      });
    });
  }

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    this.viewReady = true;
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.ngZone.runOutsideAngular(() => {
      const onKeyDown = (e: KeyboardEvent) => {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName;
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          target?.isContentEditable
        ) {
          return;
        }
        if (e.key === 'ArrowRight') {
          this.go(1);
        } else if (e.key === 'ArrowLeft') {
          this.go(-1);
        }
      };

      const onResize = () => this.layout();

      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('resize', onResize);

      this.ensureStageListeners();
      this.layout();

      if (typeof IntersectionObserver !== 'undefined') {
        this.intersectionObserver = new IntersectionObserver(
          entries => {
            this.isInViewport = entries[0]?.isIntersecting ?? true;
            if (this.isInViewport) {
              this.lastTime = performance.now();
            }
          },
          { rootMargin: '120px 0px' }
        );
        this.intersectionObserver.observe(this.host.nativeElement as HTMLElement);
      }

      if (!this.reduceMotion) {
        this.lastTime = performance.now();
        const tick = (now: number) => {
          const dt = Math.min((now - this.lastTime) / 1000, 0.1);
          this.lastTime = now;
          if (this.isInViewport) {
            this.idle += dt;
            if (!this.dragging && !gsap.isTweening(this.st) && this.idle >= this.IDLE_RESUME_SECONDS) {
              this.st.offset -= this.AUTO_CARDS_PER_SEC * dt;
              this.apply();
            }
          }
          this.rafId = requestAnimationFrame(tick);
        };
        this.rafId = requestAnimationFrame(tick);
      }

      this.destroyRef.onDestroy(() => {
        if (this.rafId !== null) {
          cancelAnimationFrame(this.rafId);
          this.rafId = null;
        }
        if (this.layoutRafId !== null) {
          cancelAnimationFrame(this.layoutRafId);
          this.layoutRafId = null;
        }
        this.intersectionObserver?.disconnect();
        this.intersectionObserver = null;
        gsap.killTweensOf(this.st);
        this.cleanupStageListeners?.();
        this.cleanupStageListeners = null;
        this.boundStage = null;
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('resize', onResize);
      });
    });
  }

  private ensureStageListeners(): void {
    const stage = this.stageRef?.nativeElement;
    if (!stage || this.boundStage === stage) return;

    this.cleanupStageListeners?.();
    this.boundStage = stage;

    const onPointerDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('button')) return;

      this.dragging = true;
      this.didDrag = false;
      this.pointerCaptured = false;
      this.lastX = e.clientX;
      this.totalDx = 0;
      this.vel = 0;
      this.idle = 0;
      gsap.killTweensOf(this.st);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      this.lastX = e.clientX;
      this.totalDx += Math.abs(dx);

      if (!this.didDrag && this.totalDx >= 6) {
        this.didDrag = true;
        stage.classList.add('drag');
        try {
          stage.setPointerCapture(e.pointerId);
          this.pointerCaptured = true;
        } catch {
          // Ignore if pointer capture is unavailable
        }
      }

      if (this.didDrag) {
        const deltaCards = (dx * 1.15) / Math.max(this.cardSpacing, 1);
        this.vel = deltaCards;
        this.st.offset += deltaCards;
        this.idle = 0;
        this.apply();
      }
    };

    const onPointerEnd = (e: PointerEvent) => {
      if (!this.dragging) return;
      this.dragging = false;
      stage.classList.remove('drag');

      if (this.pointerCaptured) {
        this.pointerCaptured = false;
        try {
          if (stage.hasPointerCapture(e.pointerId)) {
            stage.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore release errors
        }
      }

      if (!this.didDrag) {
        this.idle = 0;
        return;
      }

      setTimeout(() => {
        this.didDrag = false;
      }, 0);

      if (this.reduceMotion) {
        this.snap();
        return;
      }

      const cards = this.getCards();
      if (cards.length > 0) {
        const inertia = this.vel * 14;
        gsap.to(this.st, {
          offset: Math.round(this.st.offset + inertia),
          duration: 1.2,
          ease: 'power3.out',
          onUpdate: () => this.apply(),
          onComplete: () => {
            this.apply();
            this.idle = 0;
          },
        });
      }
      this.idle = 0;
    };

    stage.addEventListener('pointerdown', onPointerDown);
    stage.addEventListener('pointermove', onPointerMove);
    stage.addEventListener('pointerup', onPointerEnd);
    stage.addEventListener('pointercancel', onPointerEnd);

    this.cleanupStageListeners = () => {
      stage.removeEventListener('pointerdown', onPointerDown);
      stage.removeEventListener('pointermove', onPointerMove);
      stage.removeEventListener('pointerup', onPointerEnd);
      stage.removeEventListener('pointercancel', onPointerEnd);
    };
  }

  step(dir: -1 | 1): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.ngZone.runOutsideAngular(() => this.go(dir));
  }

  onCardClick(slug: string): void {
    if (this.didDrag) return;
    this.navigateToSupplier(slug);
  }

  onCardKeydown(event: KeyboardEvent, slug: string): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.navigateToSupplier(slug);
    }
  }

  onImageError(event: Event): void {
    const img = event.target as HTMLImageElement | null;
    if (!img || img.src.endsWith(this.fallbackImage)) return;
    img.src = this.fallbackImage;
  }

  private navigateToSupplier(slug: string): void {
    this.ngZone.run(() => {
      this.router.navigate(['/produtos'], { queryParams: { supplier: slug } });
    });
  }

  private getCards(): HTMLElement[] {
    const ring = this.ringRef?.nativeElement;
    if (!ring) return [];
    return Array.from(ring.children) as HTMLElement[];
  }

  private layout(): void {
    this.ensureStageListeners();
    const ring = this.ringRef?.nativeElement;
    if (!ring) return;

    this.cachedCards = this.getCards();
    this.cachedDims = this.cachedCards.map(c => c.querySelector('.card-dim') as HTMLElement | null);
    this.lastDims = new Array(this.cachedCards.length).fill('');

    const n = this.cachedCards.length;
    if (n === 0) return;

    ring.style.transform = 'none';

    const stage = this.stageRef?.nativeElement;
    const stageW = stage?.clientWidth || window.innerWidth;
    const p = parseFloat(stage ? getComputedStyle(stage).perspective : '') || 2600;

    // No desktop (> 768px), preserva exatamente o anel de referência de 14 cards.
    // No mobile (<= 768px), mantém o card frontal grande e usa um arco mais aberto (8 cards
    // de referência) sem achatar rx, evitando que os cards laterais fiquem espremidos a ~75deg.
    const isMobile = window.innerWidth <= this.MOBILE_BREAKPOINT;
    const refRingCount = isMobile ? this.MOBILE_REF_RING_COUNT : this.REF_RING_COUNT;
    const radiusFactor = isMobile ? this.MOBILE_RADIUS_FACTOR : this.RADIUS_FACTOR;
    const refN = Math.min(n, refRingCount);
    const refTan = Math.tan(Math.PI / Math.max(refN, 2));

    const ringR = (w: number) => (w / 2 / refTan) * radiusFactor;
    let w: number;
    if (isMobile) {
      w = Math.round(
        Math.min(this.MOBILE_MAX_CARD_W, Math.max(this.MOBILE_MIN_CARD_W, stageW * 0.58))
      );
    } else {
      const fitR = (cardW: number) => {
        const half = Math.max(stageW / 2 - cardW * 0.1, 1);
        return (half * p) / (p - half);
      };
      let lo = 90;
      let hi = 340;
      for (let k = 0; k < 24; k++) {
        const mid = (lo + hi) / 2;
        if (ringR(mid) < fitR(mid)) lo = mid;
        else hi = mid;
      }
      w = Math.round((lo + hi) / 2);
    }
    (this.host.nativeElement as HTMLElement).style.setProperty('--w', `${w}px`);

    this.radius = Math.round(ringR(w));
    const circlePerimeter = 2 * Math.PI * this.radius;

    // Quando há mais fornecedores que o anel de referência, mantém o tamanho dos cards e o arco
    // frontal, alongando a profundidade em um oval arredondado. No desktop, ajusta rx para alinhar
    // a projeção horizontal ao palco; no mobile, preserva rx = radius para manter a curva suave.
    const desiredSpacing = circlePerimeter / refN;
    const targetPerimeter = Math.max(circlePerimeter, n * desiredSpacing);
    const targetHalfW = stageW / 2;

    let rx = this.radius;
    let extraDepth = 0;

    const passes = isMobile ? 1 : 3;
    for (let pass = 0; pass < passes; pass++) {
      const basePerimeter = this.measureOvalPerimeter(rx, this.radius, 0);
      if (targetPerimeter <= basePerimeter + 1) {
        extraDepth = 0;
      } else {
        let eLo = 0;
        let eHi = targetPerimeter;
        for (let k = 0; k < 20; k++) {
          const eMid = (eLo + eHi) / 2;
          if (this.measureOvalPerimeter(rx, this.radius, eMid) < targetPerimeter) eLo = eMid;
          else eHi = eMid;
        }
        extraDepth = (eLo + eHi) / 2;
      }

      if (!isMobile) {
        const maxProjX = this.measureMaxProjX(rx, this.radius, extraDepth, w, p);
        if (maxProjX > 0) {
          rx *= targetHalfW / maxProjX;
        }
      }
    }

    this.rx = rx;
    this.extraDepth = extraDepth;

    const actualPerimeter = this.buildOvalLut(this.rx, this.radius, this.extraDepth);
    this.cardSpacing = actualPerimeter / n;

    this.apply();
  }

  private sampleOvalPoint(
    rx: number,
    R: number,
    E: number,
    t: number
  ): { x: number; z: number; rotY: number } {
    const c = Math.cos(t);
    const s = Math.sin(t);
    const u = (1 - c) * 0.5;
    const x = rx * s;
    const z = -2 * R * u - E * u * u;
    const dx = rx * c;
    const dz = -(R + E * u) * s;
    let rotY = (Math.atan2(-dz, dx) * 180) / Math.PI;
    if (rotY < 0) rotY += 360;
    return { x, z, rotY };
  }

  private measureMaxProjX(rx: number, R: number, E: number, w: number, p: number): number {
    const steps = 96;
    const halfW = w * 0.5;
    let maxX = 0;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI;
      const c = Math.cos(t);
      const s = Math.sin(t);
      const u = (1 - c) * 0.5;
      const x = rx * s;
      const z = -2 * R * u - E * u * u;
      const dx = rx * c;
      const dz = -(R + E * u) * s;
      const rotRad = Math.atan2(-dz, dx);
      const edgeX = x + halfW * Math.abs(Math.cos(rotRad));
      const edgeZ = z - halfW * Math.abs(Math.sin(rotRad));
      const projX = (edgeX * p) / Math.max(p - edgeZ, 1);
      if (projX > maxX) maxX = projX;
    }
    return maxX;
  }

  private measureOvalPerimeter(rx: number, R: number, E: number): number {
    const steps = 160;
    let total = 0;
    let prevX = 0;
    let prevZ = 0;
    for (let i = 1; i <= steps; i++) {
      const t = (i / steps) * Math.PI;
      const c = Math.cos(t);
      const u = (1 - c) * 0.5;
      const x = rx * Math.sin(t);
      const z = -2 * R * u - E * u * u;
      total += Math.hypot(x - prevX, z - prevZ);
      prevX = x;
      prevZ = z;
    }
    return total * 2;
  }

  private buildOvalLut(rx: number, R: number, E: number): number {
    const samples = this.LUT_SIZE * 2;
    const rawT = new Float32Array(samples + 1);
    const cumLen = new Float32Array(samples + 1);
    let prevX = 0;
    let prevZ = 0;

    for (let i = 1; i <= samples; i++) {
      const t = (i / samples) * Math.PI * 2;
      const c = Math.cos(t);
      const u = (1 - c) * 0.5;
      const x = rx * Math.sin(t);
      const z = -2 * R * u - E * u * u;
      rawT[i] = t;
      cumLen[i] = cumLen[i - 1] + Math.hypot(x - prevX, z - prevZ);
      prevX = x;
      prevZ = z;
    }

    const totalLen = cumLen[samples];
    let cursor = 0;

    for (let i = 0; i < this.LUT_SIZE; i++) {
      const targetS = (i / this.LUT_SIZE) * totalLen;
      while (cursor < samples - 1 && cumLen[cursor + 1] < targetS) {
        cursor++;
      }
      const segLen = cumLen[cursor + 1] - cumLen[cursor];
      const frac = segLen > 0 ? (targetS - cumLen[cursor]) / segLen : 0;
      const t = rawT[cursor] + frac * (rawT[cursor + 1] - rawT[cursor]);
      const pt = this.sampleOvalPoint(rx, R, E, t);
      this.lutX[i] = pt.x;
      this.lutZ[i] = pt.z;
      this.lutRotY[i] = pt.rotY;
    }

    return totalLen;
  }

  private apply(): void {
    const cards = this.cachedCards;
    const n = cards.length;
    if (n === 0) return;

    const lutSize = this.LUT_SIZE;
    const invTwoR = 1 / Math.max(2 * this.radius, 1);

    for (let i = 0; i < n; i++) {
      const norm = (((i + this.st.offset) / n) % 1 + 1) % 1;
      const f = norm * lutSize;
      const idx0 = Math.floor(f) % lutSize;
      const idx1 = (idx0 + 1) % lutSize;
      const frac = f - Math.floor(f);

      const x = this.lutX[idx0] + (this.lutX[idx1] - this.lutX[idx0]) * frac;
      const z = this.lutZ[idx0] + (this.lutZ[idx1] - this.lutZ[idx0]) * frac;
      const r0 = this.lutRotY[idx0];
      const r1 = idx1 === 0 ? 360 : this.lutRotY[idx1];
      const rotY = r0 + (r1 - r0) * frac;

      cards[i].style.transform = `translate3d(${x.toFixed(1)}px,0px,${z.toFixed(1)}px) rotateY(${rotY.toFixed(1)}deg)`;

      const depthRatio = Math.min(1, Math.max(0, -z) * invTwoR);
      const dim = Math.min(0.65, depthRatio * 0.85).toFixed(2);
      if (this.lastDims[i] !== dim) {
        this.lastDims[i] = dim;
        const dimEl = this.cachedDims[i];
        if (dimEl) {
          dimEl.style.opacity = dim;
        }
      }
    }
  }

  private snap(): void {
    const cards = this.getCards();
    if (cards.length === 0) return;
    const target = Math.round(this.st.offset);
    gsap.to(this.st, {
      offset: target,
      duration: this.reduceMotion ? 0 : 0.8,
      ease: 'power3.out',
      onUpdate: () => this.apply(),
      onComplete: () => this.apply(),
    });
  }

  private go(dir: number): void {
    const cards = this.getCards();
    if (cards.length === 0) return;
    gsap.killTweensOf(this.st);
    this.st.offset = Math.round(this.st.offset);
    gsap.to(this.st, {
      offset: this.st.offset - dir,
      duration: this.reduceMotion ? 0 : 0.8,
      ease: 'power3.inOut',
      onUpdate: () => this.apply(),
      onComplete: () => this.apply(),
    });
    this.idle = 0;
  }
}
