export interface MobileControlsCallbacks {
  onInteract: () => void;
  onJump: () => void;
  onBell: () => void;
}

export interface MobileControlsState {
  visible: boolean;
  interactLabel: string | null;
  onBike: boolean;
}

export interface MobileInput {
  forward: number;
  right: number;
  sprint: boolean;
}

/**
 * Returns true only on touch-first mobile/tablet viewports (including all iPads
 * running iPadOS Safari, or when `?mobile=1` is explicitly passed for QA testing),
 * keeping desktop completely clean.
 */
export function isMobileTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  if (new URLSearchParams(window.location.search).get('mobile') === '1') return true;
  const coarseNoHover = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  const isIPadOS =
    /iPad/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const anyCoarseTouch =
    window.matchMedia('(any-pointer: coarse)').matches && navigator.maxTouchPoints > 0;
  const touchTabletOrPhone =
    navigator.maxTouchPoints > 0 && Math.min(window.innerWidth, window.innerHeight) <= 1100;
  return coarseNoHover || isIPadOS || anyCoarseTouch || touchTabletOrPhone;
}

function getShortInteractVerb(label: string): string {
  const lower = label.toLowerCase();
  if (lower.startsWith('stand up')) return 'Stand';
  if (lower.startsWith('sit')) return 'Sit';
  if (lower.startsWith('join')) return 'Join';
  if (lower.startsWith('chat') || lower.startsWith('talk')) return 'Chat';
  if (lower.includes('tram')) return 'Tram';
  if (lower.includes('selfie')) return 'Photo';
  if (lower.includes('kick')) return 'Kick';
  if (lower.includes('grab') || lower.includes('check') || lower.includes('read') || lower.includes('browse')) {
    return 'Use';
  }
  return 'Use';
}

export class MobileControls {
  public readonly enabled: boolean;

  private readonly mountEl: HTMLElement;
  private readonly root: HTMLElement | null = null;
  private readonly stickEl: HTMLElement | null = null;
  private readonly knobEl: HTMLElement | null = null;
  private readonly interactBtn: HTMLButtonElement | null = null;
  private readonly interactLabelEl: HTMLElement | null = null;
  private readonly jumpBtn: HTMLButtonElement | null = null;
  private readonly bellBtn: HTMLButtonElement | null = null;

  private stickPointerId: number | null = null;
  private stickCenterX = 0;
  private stickCenterY = 0;
  private maxRadius = 38;
  private forward = 0;
  private right = 0;
  private sprint = false;
  private isVisible = false;

  constructor(mountEl: HTMLElement, callbacks: MobileControlsCallbacks) {
    this.mountEl = mountEl;
    this.enabled = isMobileTouchDevice();
    if (!this.enabled) {
      return;
    }

    const root = document.createElement('div');
    root.className = 'mobile-controls hidden';
    root.setAttribute('aria-label', 'Mobile touch controls');
    root.innerHTML = `
      <div class="mobile-joystick" data-el="stick" role="application" aria-label="Move joystick">
        <div class="mobile-joystick-ring"></div>
        <div class="mobile-joystick-knob" data-el="knob"></div>
      </div>
      <div class="mobile-actions">
        <button type="button" class="mobile-btn mobile-btn-interact hidden" data-el="interact" aria-label="Interact">
          <span class="mobile-btn-icon" aria-hidden="true">E</span>
          <span class="mobile-btn-text" data-el="interact-text">Use</span>
        </button>
        <button type="button" class="mobile-btn mobile-btn-bell hidden" data-el="bell" aria-label="Ring bike bell">
          <span class="mobile-btn-text">Bell</span>
        </button>
        <button type="button" class="mobile-btn mobile-btn-jump" data-el="jump" aria-label="Jump">
          <span class="mobile-btn-text">Jump</span>
        </button>
      </div>
    `;
    mountEl.appendChild(root);

    this.root = root;
    this.stickEl = root.querySelector('[data-el="stick"]');
    this.knobEl = root.querySelector('[data-el="knob"]');
    this.interactBtn = root.querySelector('[data-el="interact"]');
    this.interactLabelEl = root.querySelector('[data-el="interact-text"]');
    this.jumpBtn = root.querySelector('[data-el="jump"]');
    this.bellBtn = root.querySelector('[data-el="bell"]');

    if (this.stickEl) {
      this.stickEl.addEventListener('pointerdown', this.handleStickDown);
      this.stickEl.addEventListener('pointermove', this.handleStickMove);
      this.stickEl.addEventListener('pointerup', this.handleStickUp);
      this.stickEl.addEventListener('pointercancel', this.handleStickUp);
    }

    const bindTap = (el: HTMLElement | null, fn: () => void) => {
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        el.classList.add('pressed');
        fn();
      });
      const release = (e: PointerEvent) => {
        e.stopPropagation();
        el.classList.remove('pressed');
      };
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
      el.addEventListener('pointerleave', release);
    };

    bindTap(this.interactBtn, callbacks.onInteract);
    bindTap(this.jumpBtn, callbacks.onJump);
    bindTap(this.bellBtn, callbacks.onBell);
  }

  public getInput(): MobileInput {
    return {
      forward: this.forward,
      right: this.right,
      sprint: this.sprint,
    };
  }

  public update(state: MobileControlsState): void {
    if (!this.enabled || !this.root) return;

    if (this.isVisible !== state.visible) {
      this.isVisible = state.visible;
      this.root.classList.toggle('hidden', !state.visible);
      this.mountEl.classList.toggle('touch-controls-active', state.visible);
      if (!state.visible) {
        this.resetStick();
      }
    }

    if (this.interactBtn && this.interactLabelEl) {
      const hasInteract = Boolean(state.interactLabel);
      this.interactBtn.classList.toggle('hidden', !hasInteract);
      if (state.interactLabel) {
        this.interactLabelEl.textContent = getShortInteractVerb(state.interactLabel);
      }
    }

    if (this.bellBtn) {
      this.bellBtn.classList.toggle('hidden', !state.onBike);
    }
  }

  private resetStick(): void {
    this.stickPointerId = null;
    this.forward = 0;
    this.right = 0;
    this.sprint = false;
    if (this.knobEl) {
      this.knobEl.style.transform = 'translate(-50%, -50%)';
    }
    this.stickEl?.classList.remove('active');
  }

  private updateStickFromPointer(clientX: number, clientY: number): void {
    const dx = clientX - this.stickCenterX;
    const dy = clientY - this.stickCenterY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, this.maxRadius);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0.001 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0.001 ? Math.sin(angle) * clamped : 0;

    if (this.knobEl) {
      this.knobEl.style.transform = `translate(calc(-50% + ${kx.toFixed(1)}px), calc(-50% + ${ky.toFixed(1)}px))`;
    }

    const norm = clamped / this.maxRadius;
    if (norm < 0.14) {
      this.forward = 0;
      this.right = 0;
      this.sprint = false;
    } else {
      this.right = kx / this.maxRadius;
      this.forward = -ky / this.maxRadius;
      this.sprint = norm > 0.82;
    }
  }

  private readonly handleStickDown = (e: PointerEvent): void => {
    if (!this.stickEl || this.stickPointerId !== null) return;
    e.stopPropagation();
    e.preventDefault();
    const rect = this.stickEl.getBoundingClientRect();
    this.stickCenterX = rect.left + rect.width * 0.5;
    this.stickCenterY = rect.top + rect.height * 0.5;
    this.maxRadius = Math.max(28, rect.width * 0.34);
    this.stickPointerId = e.pointerId;
    this.stickEl.classList.add('active');
    try {
      this.stickEl.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
    this.updateStickFromPointer(e.clientX, e.clientY);
  };

  private readonly handleStickMove = (e: PointerEvent): void => {
    if (e.pointerId !== this.stickPointerId) return;
    e.stopPropagation();
    e.preventDefault();
    this.updateStickFromPointer(e.clientX, e.clientY);
  };

  private readonly handleStickUp = (e: PointerEvent): void => {
    if (e.pointerId !== this.stickPointerId) return;
    e.stopPropagation();
    try {
      this.stickEl?.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer was not captured
    }
    this.resetStick();
  };
}
