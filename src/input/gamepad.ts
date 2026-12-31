import type { Direction } from '../types.ts';

export interface GamepadLike {
  id: string;
  index: number;
  connected: boolean;
  mapping: string;
  axes: readonly number[];
  buttons: ReadonlyArray<{ pressed: boolean; value?: number }>;
  vibrationActuator?: {
    playEffect?: (
      type: 'dual-rumble',
      params?: {
        startDelay?: number;
        duration?: number;
        weakMagnitude?: number;
        strongMagnitude?: number;
      },
    ) => Promise<unknown>;
  } | null;
}

export interface DecodedGamepadState {
  dir: Direction;
  confirm: boolean; // A / Cross (0)
  cancel: boolean; // B / Circle (1)
  spinjitzu: boolean; // A, B, X, Y, RB, RT (0, 1, 2, 3, 5, 7)
  weapon: boolean; // X, Y, LT (2, 3, 6)
  start: boolean; // Start / Options / Plus (9)
  select: boolean; // Select / Back / Minus (8)
  prevChar: boolean; // LB / L1 (4)
  nextChar: boolean; // RB / R1 (5)
}

const STICK_DEADZONE = 0.38;

function isBtnPressed(gp: GamepadLike, idx: number): boolean {
  const b = gp.buttons[idx];
  if (!b) return false;
  return b.pressed || (typeof b.value === 'number' && b.value > 0.5);
}

/**
 * Decodes D-pad, Left Analog Stick, and generic USB POV hat axes into
 * crisp cardinal Pac-Man directions & arcade action buttons.
 */
export function decodeGamepadState(gp: GamepadLike): DecodedGamepadState {
  let dir: Direction = 'NONE';

  // 1. Standard Gamepad D-Pad (buttons 12..15)
  if (isBtnPressed(gp, 12)) dir = 'UP';
  else if (isBtnPressed(gp, 13)) dir = 'DOWN';
  else if (isBtnPressed(gp, 14)) dir = 'LEFT';
  else if (isBtnPressed(gp, 15)) dir = 'RIGHT';

  // 2. Left Analog Stick (axes 0 & 1) with dominant-axis cardinal snap
  if (dir === 'NONE' && gp.axes.length >= 2) {
    const ax = gp.axes[0] ?? 0;
    const ay = gp.axes[1] ?? 0;
    const absX = Math.abs(ax);
    const absY = Math.abs(ay);
    if (absX >= STICK_DEADZONE || absY >= STICK_DEADZONE) {
      if (absX >= absY) {
        dir = ax < 0 ? 'LEFT' : 'RIGHT';
      } else {
        dir = ay < 0 ? 'UP' : 'DOWN';
      }
    }
  }

  // 3. Fallback for generic non-standard USB retro pads that report D-pad on POV hat axis[9]
  if (dir === 'NONE' && gp.mapping !== 'standard' && gp.axes.length >= 10) {
    const pov = gp.axes[9];
    if (typeof pov === 'number' && pov <= 1.05) {
      if (pov < -0.8) dir = 'UP';
      else if (pov >= -0.6 && pov <= -0.25) dir = 'RIGHT';
      else if (pov >= -0.05 && pov <= 0.35) dir = 'DOWN';
      else if (pov >= 0.55 && pov <= 0.9) dir = 'LEFT';
    }
  }

  const b0 = isBtnPressed(gp, 0);
  const b1 = isBtnPressed(gp, 1);
  const b2 = isBtnPressed(gp, 2);
  const b3 = isBtnPressed(gp, 3);
  const b4 = isBtnPressed(gp, 4);
  const b5 = isBtnPressed(gp, 5);
  const b6 = isBtnPressed(gp, 6);
  const b7 = isBtnPressed(gp, 7);
  const b8 = isBtnPressed(gp, 8);
  const b9 = isBtnPressed(gp, 9);

  return {
    dir,
    confirm: b0,
    cancel: b1,
    spinjitzu: b0 || b1 || b2 || b3 || b5 || b7,
    weapon: b2 || b3 || b6,
    start: b9,
    select: b8,
    prevChar: b4,
    nextChar: b5,
  };
}

export interface GamepadCallbacks {
  onDirection: (dir: Exclude<Direction, 'NONE'>, isNewEdge: boolean) => void;
  onSpinjitzu: () => void;
  onWeapon?: () => void;
  onConfirm: () => void;
  onCancel: () => void;
  onStart: () => void;
  onSelect: () => void;
  onPrevChar: () => void;
  onNextChar: () => void;
  onConnectionChange?: (connected: boolean, padName: string | null) => void;
}

export class UsbGamepadManager {
  private readonly callbacks: GamepadCallbacks;
  private rafId: number | null = null;
  private connectedName: string | null = null;
  private prevState: DecodedGamepadState = {
    dir: 'NONE',
    confirm: false,
    cancel: false,
    spinjitzu: false,
    weapon: false,
    start: false,
    select: false,
    prevChar: false,
    nextChar: false,
  };

  private readonly handleConnect = (e: GamepadEvent): void => {
    this.updateConnection(e.gamepad);
  };

  private readonly handleDisconnect = (): void => {
    const active = this.findActiveGamepad();
    this.updateConnection(active);
  };

  constructor(callbacks: GamepadCallbacks) {
    this.callbacks = callbacks;
  }

  start(): void {
    if (typeof window === 'undefined' || this.rafId !== null) return;
    window.addEventListener('gamepadconnected', this.handleConnect);
    window.addEventListener('gamepaddisconnected', this.handleDisconnect);

    const poll = () => {
      this.pollOnce();
      this.rafId = requestAnimationFrame(poll);
    };
    this.rafId = requestAnimationFrame(poll);
  }

  stop(): void {
    if (typeof window === 'undefined') return;
    window.removeEventListener('gamepadconnected', this.handleConnect);
    window.removeEventListener('gamepaddisconnected', this.handleDisconnect);
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  isConnected(): boolean {
    return this.connectedName !== null;
  }

  getConnectedName(): string | null {
    return this.connectedName;
  }

  rumble(durationMs: number, weak = 0.25, strong = 0.5): void {
    const gp = this.findActiveGamepad();
    const actuator = gp?.vibrationActuator;
    if (!actuator?.playEffect) return;
    try {
      void actuator
        .playEffect('dual-rumble', {
          startDelay: 0,
          duration: durationMs,
          weakMagnitude: weak,
          strongMagnitude: strong,
        })
        .catch(() => {});
    } catch {
      // Ignore controllers that do not support rumble
    }
  }

  private findActiveGamepad(): GamepadLike | null {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return null;
    }
    const pads = navigator.getGamepads();
    for (const gp of pads) {
      if (gp && gp.connected) {
        return gp as unknown as GamepadLike;
      }
    }
    return null;
  }

  private updateConnection(gp: GamepadLike | null): void {
    const nextName = gp ? gp.id || 'USB Gamepad' : null;
    if (nextName !== this.connectedName) {
      this.connectedName = nextName;
      this.callbacks.onConnectionChange?.(nextName !== null, nextName);
    }
  }

  pollOnce(): void {
    const gp = this.findActiveGamepad();
    this.updateConnection(gp);
    if (!gp) {
      this.prevState = {
        dir: 'NONE',
        confirm: false,
        cancel: false,
        spinjitzu: false,
        weapon: false,
        start: false,
        select: false,
        prevChar: false,
        nextChar: false,
      };
      return;
    }

    const next = decodeGamepadState(gp);
    const prev = this.prevState;

    if (next.dir !== 'NONE') {
      this.callbacks.onDirection(next.dir, next.dir !== prev.dir);
    }
    if (next.start && !prev.start) {
      this.callbacks.onStart();
    }
    if (next.select && !prev.select) {
      this.callbacks.onSelect();
    }
    if (next.confirm && !prev.confirm) {
      this.callbacks.onConfirm();
    }
    if (next.cancel && !prev.cancel) {
      this.callbacks.onCancel();
    }
    if (next.weapon && !prev.weapon) {
      this.callbacks.onWeapon?.();
    } else if (next.spinjitzu && !prev.spinjitzu) {
      this.callbacks.onSpinjitzu();
    }
    if (next.prevChar && !prev.prevChar) {
      this.callbacks.onPrevChar();
    }
    if (next.nextChar && !prev.nextChar) {
      this.callbacks.onNextChar();
    }

    this.prevState = next;
  }
}
