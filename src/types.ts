export type Tuning = {
  tuning: string;
  notes: string[];
  rl: string;
  pop: number;
  common: boolean;
};

export type Mode = {
  id: string;
  mode: string;
  modeFa: string;
  order: number;
  staff: string;
  parent: string;
  degree: number;
  start: string;
  intervals: string;
  shahed: string;
  temp: string;
  final: string;
  variable: string;
  img: string;
  tunings: Tuning[];
};

export type Dastgah = {
  id: string;
  name: string;
  fa: string;
  modes: Mode[];
};

export type Dataset = {
  dastgahs: Dastgah[];
  meta: { tunings: number; modes: number; dastgahs: number; images: number };
};
