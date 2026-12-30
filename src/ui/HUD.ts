import type {
  GameState,
  HUDCallbacks,
  QuestSnapshot,
  QuickTravelTarget,
  ReunionFormation,
  SquadAction,
  TimePreset,
} from '../types';
import { REUNION_CREW_BIOS } from '../world/TheaterplatzFriends';
import { CAMPUS_SQUAD_BIOS } from '../world/CampusSquad';

export interface HUDRuntimeState {
  timePreset: TimePreset;
  onBike: boolean;
  glassesOn: boolean;
  muted: boolean;
  prompt: string | null;
  inSquadCircle: boolean;
  inTheaterplatz: boolean;
  reunionFormation: ReunionFormation;
  photoMode: boolean;
  activeLocation: QuickTravelTarget;
  squadStreetCount: number;
  reunionStreetCount: number;
}

const FORMATION_LABELS: Record<ReunionFormation, string> = {
  roam: 'Mingle',
  cafe: 'Table',
  photo: 'Photo',
};

const TIME_LABELS: Record<TimePreset, string> = {
  golden: 'Golden',
  day: 'Day',
  night: 'Night',
};

const TIME_ICONS: Record<TimePreset, string> = {
  golden: '🌅',
  day: '☀️',
  night: '🌙',
};

function formatTimer(seconds: number): string {
  const s = Math.max(0, seconds);
  const mins = Math.floor(s / 60);
  const rem = s - mins * 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole) * 10);
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenths}`;
}

function formatElapsed(seconds: number): string {
  const s = Math.max(0, seconds);
  const mins = Math.floor(s / 60);
  const whole = Math.floor(s - mins * 60);
  const tenths = Math.floor((s - Math.floor(s)) * 10);
  return `${mins}:${String(whole).padStart(2, '0')}.${tenths}`;
}

function gradeTierClass(grade: string): string {
  if (grade === '1.0') return 'grade-gold';
  if (grade === '1.3' || grade === '1.7' || grade === '2.0') return 'grade-teal';
  if (grade === '2.7') return 'grade-amber';
  return 'grade-red';
}

export class HUD {
  private readonly root: HTMLElement;
  private readonly callbacks: HUDCallbacks;

  private titleOverlay!: HTMLElement;
  private gameHud!: HTMLElement;
  private finishOverlay!: HTMLElement;

  // Objective rows
  private checkKiosk!: HTMLElement;
  private checkTram!: HTMLElement;
  private checkCampus!: HTMLElement;

  // Center timer / boost / coffee / compass
  private timerPill!: HTMLElement;
  private timerText!: HTMLElement;
  private coffeeText!: HTMLElement;
  private boostWrap!: HTMLElement;
  private boostFill!: HTMLElement;
  private compassArrow!: SVGElement;
  private compassText!: HTMLElement;

  // Top-right toggles
  private btnTime!: HTMLButtonElement;
  private btnBike!: HTMLButtonElement;
  private btnGlasses!: HTMLButtonElement;
  private btnMute!: HTMLButtonElement;
  private btnRestart!: HTMLButtonElement;
  private btnHelp!: HTMLButtonElement;
  private btnHelpClose!: HTMLButtonElement;
  private helpPopoverEl!: HTMLElement;

  // Bottom bar & quick-travel / reunion / photo mode
  private travelBarEl!: HTMLElement;
  private travelButtons!: NodeListOf<HTMLButtonElement>;
  private squadBarEl!: HTMLElement;
  private squadBeckonBtn!: HTMLButtonElement;
  private squadBeckonLabel!: HTMLElement;
  private btnSquadCrew!: HTMLButtonElement;
  private btnSquadCrewClose!: HTMLButtonElement;
  private squadPopoverEl!: HTMLElement;
  private reunionBarEl!: HTMLElement;
  private reunionFormationLabel!: HTMLElement;
  private reunionRecallBtn!: HTMLButtonElement;
  private reunionRecallLabel!: HTMLElement;
  private btnCrew!: HTMLButtonElement;
  private btnCrewClose!: HTMLButtonElement;
  private crewPopoverEl!: HTMLElement;
  private photoToolbarEl!: HTMLElement;
  private photoToastEl!: HTMLElement;
  private photoToastTitle!: HTMLElement;
  private photoToastMessage!: HTMLElement;
  private promptEl!: HTMLElement;
  private toastEl!: HTMLElement;
  private toastTitle!: HTMLElement;
  private toastMessage!: HTMLElement;
  private routeFill!: HTMLElement;
  private routeDot!: HTMLElement;
  private flashEl!: HTMLElement;

  // Finish modal fields
  private finishGradeBadge!: HTMLElement;
  private finishGradeLabel!: HTMLElement;
  private finishTime!: HTMLElement;
  private finishCheckpoints!: HTMLElement;
  private finishCoffees!: HTMLElement;

  private toastTimeout: number | null = null;
  private photoToastTimeout: number | null = null;
  private lastGameState: GameState | null = null;
  private inPhotoMode = false;
  private helpOpen = false;
  private crewOpen = false;
  private squadCrewOpen = false;

  constructor(root: HTMLElement, callbacks: HUDCallbacks) {
    this.root = root;
    this.callbacks = callbacks;
    this.buildDOM();
    this.bindEvents();
  }

  private buildDOM(): void {
    this.root.innerHTML = `
      <div class="hud-flash" data-el="flash" aria-hidden="true"></div>
      <!-- TITLE SCREEN -->
      <div class="hud-title-overlay" data-el="title-overlay">
        <div class="hud-title-card">
          <div class="hud-badge-line">CHEMNITZ • SAXONY • LIVE 3D</div>
          <h1 class="hud-title">CHEMNITZ RUSH</h1>
          <p class="hud-subtitle">
            Explore Chemnitz &bull; Meet the Campus Squad &amp; Theaterplatz Reunion (10 Friends!)
          </p>
          <div class="hud-key-pills">
            <span class="key-pill"><kbd>WASD</kbd> Move</span>
            <span class="key-pill"><kbd>Shift</kbd> Sprint</span>
            <span class="key-pill"><kbd>B</kbd> Bike</span>
            <span class="key-pill"><kbd>E</kbd> Interact</span>
            <span class="key-pill"><kbd>P</kbd> Photo</span>
            <span class="key-pill"><kbd>G</kbd> Glasses</span>
            <span class="key-pill"><kbd>T</kbd> Sky</span>
          </div>
          <div class="hud-title-actions hud-title-actions-hero">
            <div class="hud-title-actions-row">
              <button type="button" class="btn-primary" data-action="start-freeroam">
                Explore Chemnitz World
              </button>
              <button type="button" class="btn-reunion" data-action="title-theaterplatz">
                Theaterplatz Reunion
              </button>
            </div>
            <button type="button" class="btn-tertiary" data-action="start-rush">
              Lecture Rush (2:00)
            </button>
          </div>
        </div>
      </div>

      <!-- ACTIVE IN-GAME HUD -->
      <div class="hud-ingame hidden" data-el="game-hud">
        <!-- Top-Left: Objective Checklist + Compact Quick-Travel Bar -->
        <div class="hud-topleft-stack">
          <aside class="hud-panel hud-objectives">
            <div class="hud-panel-title">ROUTE OBJECTIVES</div>
            <ul class="obj-list">
              <li class="obj-item" data-el="check-kiosk">
                <span class="obj-check" aria-hidden="true"></span>
                <span class="obj-label">Grab Coffee &amp; Döner</span>
                <span class="obj-bonus">+15s</span>
              </li>
              <li class="obj-item" data-el="check-tram">
                <span class="obj-check" aria-hidden="true"></span>
                <span class="obj-label">Pass Haltestelle / Tram</span>
              </li>
              <li class="obj-item" data-el="check-campus">
                <span class="obj-check" aria-hidden="true"></span>
                <span class="obj-label">Reach Hörsaalgebäude</span>
              </li>
            </ul>
          </aside>

          <nav class="hud-panel hud-travel-bar" data-el="travel-bar" aria-label="Quick travel">
            <button type="button" class="travel-pill" data-travel-target="home">Home</button>
            <button type="button" class="travel-pill" data-travel-target="campus-circle">Campus Circle</button>
            <button type="button" class="travel-pill" data-travel-target="theaterplatz">Theaterplatz</button>
          </nav>
        </div>

        <!-- Top-Center: Timer, Boost, Coffee, Floating Compass -->
        <div class="hud-center-stack">
          <div class="hud-center-row">
            <div class="hud-panel hud-timer-pill" data-el="timer-pill">
              <span class="timer-value" data-el="timer-text">02:00.0</span>
            </div>
            <div class="hud-panel hud-coffee-pill">
              <span class="coffee-icon" aria-hidden="true">☕</span>
              <span class="coffee-value" data-el="coffee-text">0/8</span>
            </div>
          </div>

          <div class="hud-boost-wrap hidden" data-el="boost-wrap">
            <span class="boost-label">CAFFEINE BOOST</span>
            <div class="boost-track">
              <div class="boost-fill" data-el="boost-fill"></div>
            </div>
          </div>

          <div class="hud-compass-pill" data-el="compass-pill">
            <svg class="compass-arrow" data-el="compass-arrow" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path d="M12 2L19 20L12 16L5 20L12 2Z" fill="currentColor" />
            </svg>
            <span class="compass-text" data-el="compass-text">Kiosk &bull; 82 m</span>
          </div>
        </div>

        <!-- Top-Right: Toggles -->
        <div class="hud-controls">
          <button type="button" class="ctrl-btn" data-action="cycle-time" title="Cycle Time of Day (T)">
            <span class="ctrl-key">T</span>
            <span class="ctrl-label" data-el="lbl-time">🌅 Golden</span>
          </button>
          <button type="button" class="ctrl-btn" data-action="toggle-bike" title="Toggle Bike (B)">
            <span class="ctrl-key">B</span>
            <span class="ctrl-label" data-el="lbl-bike">Walk</span>
          </button>
          <button type="button" class="ctrl-btn active" data-action="toggle-glasses" title="Toggle Glasses (G)">
            <span class="ctrl-key">G</span>
            <span class="ctrl-label" data-el="lbl-glasses">Glasses ON</span>
          </button>
          <button type="button" class="ctrl-btn icon-only" data-action="toggle-mute" aria-label="Toggle audio" title="Mute / Unmute (M)">
            <span data-el="lbl-mute"></span>
          </button>
          <button type="button" class="ctrl-btn icon-only" data-action="restart" aria-label="Restart rush" title="Restart (R)">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </svg>
          </button>
          <button type="button" class="ctrl-btn icon-only ctrl-btn-help" data-action="toggle-help" aria-label="Toggle controls help" aria-expanded="false" title="Controls (H)">?</button>
        </div>

        <!-- Compact Controls Help Popover -->
        <div class="hud-help-popover hidden" data-el="help-popover" role="dialog" aria-label="Controls help">
          <div class="help-popover-header">
            <span class="help-popover-title">CONTROLS</span>
            <button type="button" class="help-popover-close" data-action="close-help" aria-label="Close controls">&times;</button>
          </div>
          <div class="help-popover-grid">
            <div class="help-row"><kbd>WASD</kbd><span>Move</span></div>
            <div class="help-row"><kbd>Shift</kbd><span>Sprint</span></div>
            <div class="help-row"><kbd>Space</kbd><span>Jump</span></div>
            <div class="help-row"><kbd>B</kbd><span>Bike</span></div>
            <div class="help-row"><kbd>F</kbd><span>Bell</span></div>
            <div class="help-row"><kbd>E</kbd><span>Interact</span></div>
            <div class="help-row"><kbd>1–4</kbd><span>Actions</span></div>
            <div class="help-row"><kbd>P</kbd><span>Photo Mode</span></div>
            <div class="help-row"><kbd>G</kbd><span>Glasses</span></div>
            <div class="help-row"><kbd>T</kbd><span>Sky</span></div>
            <div class="help-row"><kbd>M</kbd><span>Audio</span></div>
            <div class="help-row"><kbd>R</kbd><span>Reset</span></div>
            <div class="help-row help-row-wide"><kbd>Drag</kbd><span>Orbit</span></div>
          </div>
        </div>

        <!-- Bottom-Center: Toast, Prompt, Progress Bar, Keybind Hint -->
        <div class="hud-bottom-stack">
          <div class="hud-toast hidden" data-el="toast">
            <div class="toast-title" data-el="toast-title"></div>
            <div class="toast-message" data-el="toast-message"></div>
          </div>

          <div class="hud-squad-bar hidden" data-el="squad-bar" role="toolbar" aria-label="Campus Squad Hangout Actions">
            <span class="squad-bar-badge"><span class="bar-dot bar-dot-squad" aria-hidden="true"></span>SQUAD</span>
            <div class="squad-bar-actions">
              <button type="button" class="squad-btn" data-squad-action="joke">
                <kbd class="squad-key">1</kbd>
                <span class="squad-label">Joke</span>
              </button>
              <button type="button" class="squad-btn squad-btn-feuer" data-squad-action="feuer">
                <kbd class="squad-key">2</kbd>
                <span class="squad-label">Feuer</span>
              </button>
              <button type="button" class="squad-btn" data-squad-action="cheers">
                <kbd class="squad-key">3</kbd>
                <span class="squad-label">Cheers</span>
              </button>
              <button type="button" class="squad-btn" data-squad-action="beckon">
                <kbd class="squad-key">4</kbd>
                <span class="squad-label" data-el="squad-beckon-label">Call Over</span>
              </button>
              <button type="button" class="squad-btn squad-btn-crew" data-action="toggle-squad-crew" aria-expanded="false">
                <span class="squad-label">Squad</span>
              </button>
            </div>
          </div>

          <div class="hud-crew-popover hidden" data-el="squad-popover" role="dialog" aria-label="Campus Squad bios">
            <div class="crew-popover-header">
              <span class="crew-popover-title">CAMPUS SQUAD • CHEMNITZ, NUREMBERG &amp; DHAKA</span>
              <button type="button" class="help-popover-close" data-action="close-squad-crew" aria-label="Close squad bios">&times;</button>
            </div>
            <div class="crew-popover-grid">
              ${CAMPUS_SQUAD_BIOS.map(
                (entry) => `
                <div class="crew-bio-card">
                  <div class="crew-bio-top">
                    <span class="crew-bio-name">${entry.name}</span>
                    <span class="crew-bio-loc">${entry.location}</span>
                  </div>
                  <p class="crew-bio-fact">${entry.fact}</p>
                </div>`
              ).join('')}
            </div>
          </div>

          <div class="hud-reunion-bar hidden" data-el="reunion-bar" role="toolbar" aria-label="Theaterplatz Reunion Actions">
            <span class="reunion-bar-badge"><span class="bar-dot bar-dot-reunion" aria-hidden="true"></span>TABLE</span>
            <div class="reunion-bar-actions">
              <button type="button" class="reunion-btn" data-reunion-action="cycle-formation">
                <kbd class="reunion-key">1</kbd>
                <span class="reunion-label" data-el="reunion-formation-label">Mingle</span>
              </button>
              <button type="button" class="reunion-btn" data-reunion-action="wave">
                <kbd class="reunion-key">2</kbd>
                <span class="reunion-label">Wave</span>
              </button>
              <button type="button" class="reunion-btn" data-reunion-action="banter">
                <kbd class="reunion-key">3</kbd>
                <span class="reunion-label">Joke</span>
              </button>
              <button type="button" class="reunion-btn reunion-btn-photo" data-reunion-action="photo-mode">
                <kbd class="reunion-key">P</kbd>
                <span class="reunion-label">Photo Mode</span>
              </button>
              <button type="button" class="reunion-btn reunion-btn-recall hidden" data-reunion-action="recall">
                <span class="reunion-label" data-el="reunion-recall-label">Recall</span>
              </button>
              <button type="button" class="reunion-btn reunion-btn-crew" data-action="toggle-crew" aria-expanded="false">
                <span class="reunion-label">Crew</span>
              </button>
            </div>
          </div>

          <div class="hud-crew-popover hidden" data-el="crew-popover" role="dialog" aria-label="Our Crew bios">
            <div class="crew-popover-header">
              <span class="crew-popover-title">OUR CREW • BANGLADESH, USA &amp; CHEMNITZ</span>
              <button type="button" class="help-popover-close" data-action="close-crew" aria-label="Close crew bios">&times;</button>
            </div>
            <div class="crew-popover-grid">
              ${REUNION_CREW_BIOS.map(
                (entry) => `
                <div class="crew-bio-card">
                  <div class="crew-bio-top">
                    <span class="crew-bio-name">${entry.name}</span>
                    <span class="crew-bio-loc">${entry.location}</span>
                  </div>
                  <p class="crew-bio-fact">${entry.fact}</p>
                </div>`
              ).join('')}
            </div>
          </div>

          <div class="hud-prompt hidden" data-el="prompt"></div>

          <div class="hud-panel hud-route-bar">
            <div class="route-stops">
              <span style="left: 0%">Home</span>
              <span style="left: 14%">ALDI</span>
              <span style="left: 30%">Kiosk</span>
              <span style="left: 55%">Nischel / Tram</span>
              <span style="left: 100%">TU Chemnitz</span>
            </div>
            <div class="route-track">
              <div class="route-fill" data-el="route-fill"></div>
              <div class="route-marker" style="left: 0%"></div>
              <div class="route-marker" style="left: 14%"></div>
              <div class="route-marker" style="left: 30%"></div>
              <div class="route-marker" style="left: 55%"></div>
              <div class="route-marker goal" style="left: 100%"></div>
              <div class="route-dot" data-el="route-dot"></div>
            </div>
          </div>
        </div>

        <!-- Clean Photo Mode Toolbar (only visible in photoMode) -->
        <div class="hud-photo-toolbar hidden" data-el="photo-toolbar" role="toolbar" aria-label="Photo mode controls">
          <button type="button" class="photo-btn" data-photo-action="cycle-formation">Formation</button>
          <button type="button" class="photo-btn" data-photo-action="wave">Wave!</button>
          <button type="button" class="photo-btn" data-photo-action="cycle-time">Sky (T)</button>
          <button type="button" class="photo-btn photo-btn-snap" data-photo-action="snap-photo">Snap PNG</button>
          <button type="button" class="photo-btn photo-btn-exit" data-photo-action="exit-photo">Exit (P)</button>
        </div>

        <!-- Subtle temporary toast visible in Photo Mode -->
        <div class="hud-photo-toast hidden" data-el="photo-toast" role="status" aria-live="polite">
          <span class="photo-toast-title" data-el="photo-toast-title"></span>
          <span class="photo-toast-message" data-el="photo-toast-message"></span>
        </div>
      </div>

      <!-- FINISH MODAL -->
      <div class="hud-finish-overlay hidden" data-el="finish-overlay">
        <div class="hud-finish-card">
          <div class="hud-badge-line">TU CHEMNITZ &bull; EXAM RESULTS</div>
          <div class="finish-grade-wrap">
            <div class="finish-grade-badge" data-el="finish-grade-badge">1.0</div>
            <div class="finish-grade-meta">
              <div class="finish-heading">Note / Grade</div>
              <p class="finish-sub" data-el="finish-grade-label">Sehr gut!</p>
            </div>
          </div>

          <div class="finish-stats">
            <div class="stat-box">
              <span class="stat-label">Elapsed Time</span>
              <span class="stat-value" data-el="finish-time">1:12.4</span>
            </div>
            <div class="stat-box">
              <span class="stat-label">Checkpoints</span>
              <span class="stat-value" data-el="finish-checkpoints">3/3</span>
            </div>
            <div class="stat-box">
              <span class="stat-label">Coffee Cups</span>
              <span class="stat-value" data-el="finish-coffees">0/8</span>
            </div>
          </div>

          <div class="hud-title-actions">
            <button type="button" class="btn-primary" data-action="start-rush">
              Play Rush Again
            </button>
            <button type="button" class="btn-secondary" data-action="start-freeroam">
              Keep Exploring (Free-Roam)
            </button>
          </div>
        </div>
      </div>
    `;

    const q = <T extends HTMLElement = HTMLElement>(sel: string) =>
      this.root.querySelector(sel) as T;

    this.titleOverlay = q('[data-el="title-overlay"]');
    this.gameHud = q('[data-el="game-hud"]');
    this.finishOverlay = q('[data-el="finish-overlay"]');

    this.checkKiosk = q('[data-el="check-kiosk"]');
    this.checkTram = q('[data-el="check-tram"]');
    this.checkCampus = q('[data-el="check-campus"]');

    this.timerPill = q('[data-el="timer-pill"]');
    this.timerText = q('[data-el="timer-text"]');
    this.coffeeText = q('[data-el="coffee-text"]');
    this.boostWrap = q('[data-el="boost-wrap"]');
    this.boostFill = q('[data-el="boost-fill"]');
    this.compassArrow = this.root.querySelector('[data-el="compass-arrow"]') as SVGElement;
    this.compassText = q('[data-el="compass-text"]');

    this.btnTime = q<HTMLButtonElement>('[data-action="cycle-time"]');
    this.btnBike = q<HTMLButtonElement>('[data-action="toggle-bike"]');
    this.btnGlasses = q<HTMLButtonElement>('[data-action="toggle-glasses"]');
    this.btnMute = q<HTMLButtonElement>('[data-action="toggle-mute"]');
    this.btnRestart = q<HTMLButtonElement>('[data-action="restart"]');
    this.btnHelp = q<HTMLButtonElement>('[data-action="toggle-help"]');
    this.btnHelpClose = q<HTMLButtonElement>('[data-action="close-help"]');
    this.helpPopoverEl = q('[data-el="help-popover"]');

    this.travelBarEl = q('[data-el="travel-bar"]');
    this.travelButtons = this.root.querySelectorAll<HTMLButtonElement>('[data-travel-target]');
    this.squadBarEl = q('[data-el="squad-bar"]');
    this.squadBeckonBtn = q<HTMLButtonElement>('[data-squad-action="beckon"]');
    this.squadBeckonLabel = q('[data-el="squad-beckon-label"]');
    this.btnSquadCrew = q<HTMLButtonElement>('[data-action="toggle-squad-crew"]');
    this.btnSquadCrewClose = q<HTMLButtonElement>('[data-action="close-squad-crew"]');
    this.squadPopoverEl = q('[data-el="squad-popover"]');
    this.reunionBarEl = q('[data-el="reunion-bar"]');
    this.reunionFormationLabel = q('[data-el="reunion-formation-label"]');
    this.reunionRecallBtn = q<HTMLButtonElement>('[data-reunion-action="recall"]');
    this.reunionRecallLabel = q('[data-el="reunion-recall-label"]');
    this.btnCrew = q<HTMLButtonElement>('[data-action="toggle-crew"]');
    this.btnCrewClose = q<HTMLButtonElement>('[data-action="close-crew"]');
    this.crewPopoverEl = q('[data-el="crew-popover"]');
    this.photoToolbarEl = q('[data-el="photo-toolbar"]');
    this.photoToastEl = q('[data-el="photo-toast"]');
    this.photoToastTitle = q('[data-el="photo-toast-title"]');
    this.photoToastMessage = q('[data-el="photo-toast-message"]');
    this.promptEl = q('[data-el="prompt"]');
    this.toastEl = q('[data-el="toast"]');
    this.toastTitle = q('[data-el="toast-title"]');
    this.toastMessage = q('[data-el="toast-message"]');
    this.routeFill = q('[data-el="route-fill"]');
    this.routeDot = q('[data-el="route-dot"]');
    this.flashEl = q('[data-el="flash"]');

    this.finishGradeBadge = q('[data-el="finish-grade-badge"]');
    this.finishGradeLabel = q('[data-el="finish-grade-label"]');
    this.finishTime = q('[data-el="finish-time"]');
    this.finishCheckpoints = q('[data-el="finish-checkpoints"]');
    this.finishCoffees = q('[data-el="finish-coffees"]');
  }

  private bindEvents(): void {
    this.root.querySelectorAll('[data-action="start-rush"]').forEach((btn) => {
      btn.addEventListener('click', () => this.callbacks.onStartRush());
    });
    this.root.querySelectorAll('[data-action="start-freeroam"]').forEach((btn) => {
      btn.addEventListener('click', () => this.callbacks.onStartFreeRoam());
    });
    this.root.querySelectorAll('[data-action="title-theaterplatz"]').forEach((btn) => {
      btn.addEventListener('click', () => this.callbacks.onQuickTravel('theaterplatz'));
    });
    this.btnTime.addEventListener('click', () => this.callbacks.onCycleTime());
    this.btnBike.addEventListener('click', () => this.callbacks.onToggleBike());
    this.btnGlasses.addEventListener('click', () => this.callbacks.onToggleGlasses());
    this.btnMute.addEventListener('click', () => this.callbacks.onToggleMute());
    this.btnRestart.addEventListener('click', () => this.callbacks.onRestart());
    this.btnHelp.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleHelp();
      this.btnHelp.blur();
    });
    this.btnHelpClose.addEventListener('click', () => {
      this.setHelpOpen(false);
    });
    this.btnCrew.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setCrewOpen(!this.crewOpen);
      this.btnCrew.blur();
    });
    this.btnCrewClose.addEventListener('click', () => {
      this.setCrewOpen(false);
    });
    this.btnSquadCrew.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setSquadCrewOpen(!this.squadCrewOpen);
      this.btnSquadCrew.blur();
    });
    this.btnSquadCrewClose.addEventListener('click', () => {
      this.setSquadCrewOpen(false);
    });
    this.promptEl.addEventListener('click', () => {
      this.callbacks.onInteract?.();
    });
    document.addEventListener('pointerdown', (e) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (this.helpOpen && !this.helpPopoverEl.contains(target) && !this.btnHelp.contains(target)) {
        this.setHelpOpen(false);
      }
      if (this.crewOpen && !this.crewPopoverEl.contains(target) && !this.btnCrew.contains(target)) {
        this.setCrewOpen(false);
      }
      if (
        this.squadCrewOpen &&
        !this.squadPopoverEl.contains(target) &&
        !this.btnSquadCrew.contains(target)
      ) {
        this.setSquadCrewOpen(false);
      }
    });
    this.travelButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.travelTarget as QuickTravelTarget | undefined;
        if (target) {
          this.callbacks.onQuickTravel(target);
        }
        btn.blur();
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-squad-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.squadAction as SquadAction | undefined;
        if (action) {
          this.callbacks.onSquadAction(action);
        }
        btn.blur();
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-reunion-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.reunionAction as
          | 'cycle-formation'
          | 'wave'
          | 'banter'
          | 'photo-mode'
          | 'recall'
          | undefined;
        if (action) {
          this.callbacks.onReunionAction(action);
        }
        btn.blur();
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-photo-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.photoAction;
        if (action === 'cycle-formation') {
          this.callbacks.onReunionAction('cycle-formation');
        } else if (action === 'wave') {
          this.callbacks.onReunionAction('wave');
        } else if (action === 'cycle-time') {
          this.callbacks.onCycleTime();
        } else if (action === 'snap-photo') {
          this.callbacks.onSnapPhoto();
        } else if (action === 'exit-photo') {
          this.callbacks.onTogglePhotoMode();
        }
        btn.blur();
      });
    });
  }

  private setHelpOpen(open: boolean): void {
    this.helpOpen = open;
    this.helpPopoverEl.classList.toggle('hidden', !open);
    this.btnHelp.classList.toggle('active', open);
    this.btnHelp.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  private setCrewOpen(open: boolean): void {
    this.crewOpen = open;
    this.crewPopoverEl.classList.toggle('hidden', !open);
    this.btnCrew.classList.toggle('active', open);
    this.btnCrew.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  private setSquadCrewOpen(open: boolean): void {
    this.squadCrewOpen = open;
    this.squadPopoverEl.classList.toggle('hidden', !open);
    this.btnSquadCrew.classList.toggle('active', open);
    this.btnSquadCrew.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  public toggleHelp(): void {
    if (this.inPhotoMode) return;
    if (this.lastGameState !== 'RUSH' && this.lastGameState !== 'FREEROAM') return;
    this.setHelpOpen(!this.helpOpen);
  }

  public triggerCameraFlash(): void {
    this.flashEl.classList.remove('active');
    void this.flashEl.offsetWidth;
    this.flashEl.classList.add('active');
  }

  public showToast(title: string, message: string, duration = 3.6): void {
    if (this.inPhotoMode) {
      this.photoToastTitle.textContent = title;
      this.photoToastMessage.textContent = message;
      this.photoToastEl.classList.remove('hidden', 'fade-out');
      void this.photoToastEl.offsetWidth;
      this.photoToastEl.classList.add('visible');

      if (this.photoToastTimeout !== null) {
        window.clearTimeout(this.photoToastTimeout);
      }
      this.photoToastTimeout = window.setTimeout(() => {
        this.photoToastEl.classList.remove('visible');
        this.photoToastEl.classList.add('fade-out');
        window.setTimeout(() => {
          if (this.photoToastEl.classList.contains('fade-out')) {
            this.photoToastEl.classList.add('hidden');
          }
        }, 280);
      }, duration * 1000);
      return;
    }

    this.toastTitle.textContent = title;
    this.toastMessage.textContent = message;
    this.toastEl.classList.remove('hidden', 'fade-out');
    // Force reflow so repeat toasts re-animate cleanly
    void this.toastEl.offsetWidth;
    this.toastEl.classList.add('visible');

    if (this.toastTimeout !== null) {
      window.clearTimeout(this.toastTimeout);
    }
    this.toastTimeout = window.setTimeout(() => {
      this.toastEl.classList.remove('visible');
      this.toastEl.classList.add('fade-out');
      window.setTimeout(() => {
        if (this.toastEl.classList.contains('fade-out')) {
          this.toastEl.classList.add('hidden');
        }
      }, 280);
    }, duration * 1000);
  }

  public update(snapshot: QuestSnapshot, state: HUDRuntimeState): void {
    // Switch overlays only on state change
    if (this.lastGameState !== snapshot.state) {
      this.lastGameState = snapshot.state;
      if (snapshot.state !== 'RUSH' && snapshot.state !== 'FREEROAM') {
        this.setHelpOpen(false);
        this.setCrewOpen(false);
        this.setSquadCrewOpen(false);
      }
      this.titleOverlay.classList.toggle('hidden', snapshot.state !== 'TITLE');
      this.gameHud.classList.toggle(
        'hidden',
        snapshot.state !== 'RUSH' && snapshot.state !== 'FREEROAM'
      );
      this.finishOverlay.classList.toggle('hidden', snapshot.state !== 'FINISHED');
    }

    if (snapshot.state === 'FINISHED') {
      const doneCount =
        (snapshot.checkpoints.kiosk ? 1 : 0) +
        (snapshot.checkpoints.tram ? 1 : 0) +
        (snapshot.checkpoints.campus ? 1 : 0);

      this.finishGradeBadge.textContent = snapshot.grade;
      this.finishGradeBadge.className = `finish-grade-badge ${gradeTierClass(snapshot.grade)}`;
      this.finishGradeLabel.textContent = snapshot.gradeLabel;
      this.finishTime.textContent = formatElapsed(snapshot.elapsedRushTime);
      this.finishCheckpoints.textContent = `${doneCount}/3`;
      this.finishCoffees.textContent = `${snapshot.coffeeCollected}/${snapshot.coffeeTotal}`;
      return;
    }

    if (snapshot.state === 'TITLE') return;

    // Objectives
    this.checkKiosk.classList.toggle('done', snapshot.checkpoints.kiosk);
    this.checkTram.classList.toggle('done', snapshot.checkpoints.tram);
    this.checkCampus.classList.toggle('done', snapshot.checkpoints.campus);

    // Timer
    if (snapshot.state === 'FREEROAM') {
      this.timerText.textContent = 'FREE-ROAM';
      this.timerPill.classList.remove('warn', 'danger');
      this.timerPill.classList.add('freeroam');
    } else {
      this.timerText.textContent = formatTimer(snapshot.timeRemaining);
      this.timerPill.classList.remove('freeroam');
      this.timerPill.classList.toggle('warn', snapshot.timeRemaining < 30 && snapshot.timeRemaining >= 15);
      this.timerPill.classList.toggle('danger', snapshot.timeRemaining < 15);
    }

    // Coffee counter
    this.coffeeText.textContent = `${snapshot.coffeeCollected}/${snapshot.coffeeTotal}`;

    // Boost bar
    const boostActive = snapshot.boostRemaining > 0;
    this.boostWrap.classList.toggle('hidden', !boostActive);
    if (boostActive) {
      const pct = Math.max(0, Math.min(100, (snapshot.boostRemaining / snapshot.boostDuration) * 100));
      this.boostFill.style.width = `${pct.toFixed(1)}%`;
    }

    // Floating compass / distance pill
    this.compassArrow.style.transform = `rotate(${snapshot.compassAngleRad.toFixed(4)}rad)`;
    if (snapshot.checkpoints.campus && snapshot.distanceToNext < 12) {
      this.compassText.textContent = `${snapshot.nextTarget.name} • Here!`;
    } else {
      this.compassText.textContent = `${snapshot.nextTarget.name} • ${Math.round(snapshot.distanceToNext)} m`;
    }

    // Top-right toggles
    const lblTime = this.btnTime.querySelector('[data-el="lbl-time"]')!;
    lblTime.textContent = `${TIME_ICONS[state.timePreset]} ${TIME_LABELS[state.timePreset]}`;

    const lblBike = this.btnBike.querySelector('[data-el="lbl-bike"]')!;
    lblBike.textContent = state.onBike ? 'Bike' : 'Walk';
    this.btnBike.classList.toggle('active', state.onBike);

    const lblGlasses = this.btnGlasses.querySelector('[data-el="lbl-glasses"]')!;
    lblGlasses.textContent = state.glassesOn ? 'Glasses ON' : 'Glasses OFF';
    this.btnGlasses.classList.toggle('active', state.glassesOn);

    const lblMute = this.btnMute.querySelector('[data-el="lbl-mute"]')!;
    const wantedMuteKey = state.muted ? 'muted' : 'unmuted';
    if (lblMute.getAttribute('data-state') !== wantedMuteKey) {
      lblMute.setAttribute('data-state', wantedMuteKey);
      lblMute.innerHTML = state.muted
        ? '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5Z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>'
        : '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
    }
    this.btnMute.classList.toggle('muted', state.muted);

    // Clean Photo Mode toggle
    if (this.inPhotoMode && !state.photoMode) {
      this.photoToastEl.classList.add('hidden');
      this.photoToastEl.classList.remove('visible', 'fade-out');
    }
    if (state.photoMode && this.helpOpen) {
      this.setHelpOpen(false);
    }
    if ((state.photoMode || !state.inTheaterplatz) && this.crewOpen) {
      this.setCrewOpen(false);
    }
    if ((state.photoMode || !state.inSquadCircle) && this.squadCrewOpen) {
      this.setSquadCrewOpen(false);
    }
    this.inPhotoMode = state.photoMode;
    this.gameHud.classList.toggle('photo-mode', state.photoMode);
    this.photoToolbarEl.classList.toggle('hidden', !state.photoMode);

    // Quick-Travel bar active location highlight
    this.travelBarEl.classList.toggle('hidden', state.photoMode);
    this.travelButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.travelTarget === state.activeLocation);
    });

    // Squad Hangout Action Bar (only visible inside the campfire circle & not in photo mode)
    this.squadBarEl.classList.toggle('hidden', !state.inSquadCircle || state.photoMode);
    const hasSquadStreet = state.squadStreetCount > 0;
    this.squadBeckonBtn.classList.toggle('squad-btn-recall', hasSquadStreet);
    this.squadBeckonLabel.textContent = hasSquadStreet
      ? `Recall (${state.squadStreetCount})`
      : 'Call Over';

    // Theaterplatz Reunion Action Bar (only visible in Theaterplatz & not in photo mode)
    this.reunionBarEl.classList.toggle('hidden', !state.inTheaterplatz || state.photoMode);
    this.reunionFormationLabel.textContent = FORMATION_LABELS[state.reunionFormation];
    const hasReunionStreet = state.reunionStreetCount > 0;
    this.reunionRecallBtn.classList.toggle('hidden', !hasReunionStreet);
    if (hasReunionStreet) {
      this.reunionRecallLabel.textContent = `Recall (${state.reunionStreetCount})`;
    }

    // Contextual [E] interaction prompt
    if (state.prompt) {
      this.promptEl.textContent = state.prompt;
      this.promptEl.classList.remove('hidden');
    } else {
      this.promptEl.classList.add('hidden');
    }

    // Route progress bar
    const progressPct = Math.max(0, Math.min(100, snapshot.progressRatio * 100));
    this.routeFill.style.width = `${progressPct.toFixed(2)}%`;
    this.routeDot.style.left = `${progressPct.toFixed(2)}%`;
  }
}
