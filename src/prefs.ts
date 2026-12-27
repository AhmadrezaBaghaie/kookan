import type { Instrument } from './lib';

export type TunerShift = 0 | 1 | 2;
export type TunerMode = 'guided' | 'free';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage can be blocked */
  }
}

export const A4_VALUES = [440, 441, 442, 443] as const;

export function readA4(): number {
  const value = Number(read('pt-a4'));
  return (A4_VALUES as readonly number[]).includes(value) ? value : 440;
}

export function writeA4(value: number): void {
  write('pt-a4', String(value));
}

export function readTunerShift(): TunerShift {
  const value = Number(read('pt-tuner-shift'));
  return value === 1 || value === 2 ? value : 0;
}

export function writeTunerShift(value: TunerShift): void {
  write('pt-tuner-shift', String(value));
}

export function readTunerMode(): TunerMode {
  return read('pt-tuner-mode') === 'free' ? 'free' : 'guided';
}

export function writeTunerMode(value: TunerMode): void {
  write('pt-tuner-mode', value);
}

export function readInstrument(): Instrument {
  return read('pt-inst') === 'tar' ? 'tar' : 'setar';
}

export function writeInstrument(value: Instrument): void {
  write('pt-inst', value);
}
