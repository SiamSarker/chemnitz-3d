import type * as THREE from 'three';
import type { CheckpointTarget, GameState, QuestSnapshot } from '../types';

export const RUSH_DURATION = 120;
export const KIOSK_TIME_BONUS = 15;
export const BOOST_DURATION = 10;

const ROUTE_START_Z = -18;
const ROUTE_END_Z = -337;

export class QuestSystem {
  public static readonly RUSH_DURATION = RUSH_DURATION;
  public static readonly KIOSK_TIME_BONUS = KIOSK_TIME_BONUS;
  public static readonly BOOST_DURATION = BOOST_DURATION;

  private state: GameState = 'TITLE';
  private timeRemaining: number = RUSH_DURATION;
  private elapsedRushTime: number = 0;
  private checkpoints = { kiosk: false, tram: false, campus: false };
  private coffeeCollected = 0;
  private foodCollected = 0;
  private boostRemaining = 0;

  public startRush(): void {
    this.state = 'RUSH';
    this.timeRemaining = RUSH_DURATION;
    this.elapsedRushTime = 0;
    this.checkpoints = { kiosk: false, tram: false, campus: false };
    this.coffeeCollected = 0;
    this.foodCollected = 0;
    this.boostRemaining = 0;
  }

  public startFreeRoam(): void {
    if (this.state === 'TITLE') {
      this.checkpoints = { kiosk: false, tram: false, campus: false };
      this.coffeeCollected = 0;
      this.foodCollected = 0;
      this.elapsedRushTime = 0;
      this.timeRemaining = RUSH_DURATION;
    }
    this.state = 'FREEROAM';
    this.boostRemaining = 0;
  }

  public resetToTitle(): void {
    this.state = 'TITLE';
    this.timeRemaining = RUSH_DURATION;
    this.elapsedRushTime = 0;
    this.checkpoints = { kiosk: false, tram: false, campus: false };
    this.coffeeCollected = 0;
    this.foodCollected = 0;
    this.boostRemaining = 0;
  }

  public getState(): GameState {
    return this.state;
  }

  public completeKiosk(): boolean {
    if (this.checkpoints.kiosk) return false;
    this.checkpoints.kiosk = true;
    if (this.state === 'RUSH') {
      this.timeRemaining += KIOSK_TIME_BONUS;
    }
    this.boostRemaining = BOOST_DURATION;
    return true;
  }

  public completeTram(): boolean {
    if (this.checkpoints.tram) return false;
    this.checkpoints.tram = true;
    return true;
  }

  public completeCampus(): boolean {
    if (this.checkpoints.campus) return false;
    this.checkpoints.campus = true;
    if (this.state === 'RUSH') {
      this.state = 'FINISHED';
    }
    return true;
  }

  public collectCoffee(): void {
    this.coffeeCollected += 1;
    this.boostRemaining = Math.min(BOOST_DURATION, Math.max(this.boostRemaining + 3.0, 5.0));
  }

  public collectFood(): void {
    this.foodCollected += 1;
    this.boostRemaining = Math.min(BOOST_DURATION, Math.max(this.boostRemaining + 3.5, 5.5));
  }

  public addBonusTime(seconds: number, boostSeconds = 0): void {
    if (this.state === 'RUSH' && seconds > 0) {
      this.timeRemaining += seconds;
    }
    if (boostSeconds > 0) {
      this.boostRemaining = Math.min(
        BOOST_DURATION,
        Math.max(this.boostRemaining + boostSeconds, boostSeconds)
      );
    }
  }

  public getBoostMultiplier(): number {
    return this.boostRemaining > 0 ? 1.35 : 1.0;
  }

  public update(dt: number): void {
    const safeDt = Math.max(0, Math.min(dt, 0.25));
    if (this.boostRemaining > 0) {
      this.boostRemaining = Math.max(0, this.boostRemaining - safeDt);
    }

    if (this.state === 'RUSH') {
      this.elapsedRushTime += safeDt;
      this.timeRemaining = Math.max(0, this.timeRemaining - safeDt);
      if (this.timeRemaining <= 0) {
        this.state = 'FINISHED';
      }
    }
  }

  private computeGrade(): { grade: string; gradeLabel: string } {
    if (!this.checkpoints.campus) {
      return {
        grade: '5.0',
        gradeLabel: 'Zu spät — but the next lecture is yours! Try again!',
      };
    }
    if (this.timeRemaining >= 55 && this.checkpoints.kiosk) {
      return {
        grade: '1.0',
        gradeLabel: 'Sehr gut! Legendary Chemnitz speedrun!',
      };
    }
    if (this.timeRemaining >= 40) {
      return {
        grade: '1.3',
        gradeLabel: 'Sehr gut! Front-row seat secured!',
      };
    }
    if (this.timeRemaining >= 25) {
      return {
        grade: '1.7',
        gradeLabel: 'Gut! Smooth ride through Chemnitz!',
      };
    }
    if (this.timeRemaining >= 10) {
      return {
        grade: '2.0',
        gradeLabel: 'Gut! Arrived fresh with coffee in hand!',
      };
    }
    return {
      grade: '2.7',
      gradeLabel: 'Befriedigend! Just slipped into the Hörsaal!',
    };
  }

  public getSnapshot(
    playerPos: THREE.Vector3,
    cameraYaw: number,
    kioskPos: THREE.Vector3,
    tramStopPos: THREE.Vector3,
    campusGoalPos: THREE.Vector3,
    coffeeTotal: number,
    foodTotal = 0
  ): QuestSnapshot {
    let nextTarget: CheckpointTarget;
    if (!this.checkpoints.kiosk) {
      nextTarget = { name: 'Kiosk', position: kioskPos };
    } else if (!this.checkpoints.tram) {
      nextTarget = { name: 'Haltestelle', position: tramStopPos };
    } else {
      nextTarget = { name: 'Hörsaalgebäude', position: campusGoalPos };
    }

    const dx = nextTarget.position.x - playerPos.x;
    const dz = nextTarget.position.z - playerPos.z;
    const distanceToNext = Math.hypot(dx, dz);

    // Three.js camera yaw=0 looks along -Z, right is +X.
    // 0 rad = straight up on screen, +PI/2 = right, -PI/2 = left, PI = down.
    const forwardDot = dx * -Math.sin(cameraYaw) + dz * -Math.cos(cameraYaw);
    const rightDot = dx * Math.cos(cameraYaw) + dz * -Math.sin(cameraYaw);
    const compassAngleRad = Math.atan2(rightDot, forwardDot);

    const progressRatio = Math.max(
      0,
      Math.min(1, (ROUTE_START_Z - playerPos.z) / (ROUTE_START_Z - ROUTE_END_Z))
    );

    const { grade, gradeLabel } = this.computeGrade();

    return {
      state: this.state,
      timeRemaining: this.timeRemaining,
      elapsedRushTime: this.elapsedRushTime,
      checkpoints: { ...this.checkpoints },
      coffeeCollected: this.coffeeCollected,
      coffeeTotal,
      foodCollected: this.foodCollected,
      foodTotal,
      boostRemaining: this.boostRemaining,
      boostDuration: BOOST_DURATION,
      nextTarget,
      distanceToNext,
      compassAngleRad,
      progressRatio,
      grade,
      gradeLabel,
    };
  }
}
