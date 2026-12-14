import { vi } from "vitest";
import type {
  ChordResult,
  GuitarTuning,
  Identified,
  IdentifiedScales,
  IdentifyScaleBody,
  Interval,
  Lesson,
  Maqam,
  NeckLocation,
  NeckOut,
  NoteName,
  PitchClassNote,
  Quality,
  Scale,
  ScaleMatch,
} from "./api/client";
import { CONVERTED, noTab } from "./tab/convertedFixture";

/** Letter and alter for each of the 24 pitch classes, as the neck spells them. */
const SPELLING: readonly [NeckLocation["name"]["letter"], number][] = [
  ["C", 0], ["C", 1], ["C", 2], ["D", -1], ["D", 0], ["D", 1], ["D", 2], ["E", -1],
  ["E", 0], ["E", 1], ["F", 0], ["F", 1], ["F", 2], ["G", -1], ["G", 0], ["G", 1],
  ["G", 2], ["A", -1], ["A", 0], ["A", 1], ["A", 2], ["B", -1], ["B", 0], ["B", 1],
]; // biome-ignore format: one row per half octave

export const neck: NeckOut = {
  tuning: { id: "cc", label: "C-C" },
  courses: [{ course: 1, open_pitch: 96, max_position: 24 }],
  locations: SPELLING.map(([letter, alter], position) => ({
    course: 1,
    position,
    pitch: 96 + position,
    name: { letter, alter, octave: 4 },
  })),
};

/** The API's interval list: [steps, id, short, level], names and fret wording derived as the backend does. */
const INTERVAL_ROWS: readonly [number, string, string, number][] = [
  [0, "unison", "P1", 3], [2, "minor_second", "m2", 2], [3, "neutral_second", "n2", 4],
  [4, "major_second", "M2", 2], [6, "minor_third", "m3", 1], [7, "neutral_third", "n3", 4],
  [8, "major_third", "M3", 1], [10, "perfect_fourth", "P4", 1], [11, "wide_fourth", "w4", 4],
  [12, "tritone", "TT", 3], [14, "perfect_fifth", "P5", 1], [16, "minor_sixth", "m6", 2],
  [17, "neutral_sixth", "n6", 4], [18, "major_sixth", "M6", 2], [20, "minor_seventh", "m7", 3],
  [21, "neutral_seventh", "n7", 4], [22, "major_seventh", "M7", 3], [24, "octave", "P8", 1],
]; // biome-ignore format: one row per few intervals

const fretWords = (steps: number) =>
  `${Math.floor(steps / 2) || (steps % 2 ? "" : 0)}${steps % 2 ? "½" : ""} ${steps === 2 ? "fret" : "frets"}`;

export const INTERVALS: Interval[] = INTERVAL_ROWS.map(([steps, id, short, level]) => ({
  steps,
  id,
  name: id.charAt(0).toUpperCase() + id.slice(1).replaceAll("_", " "),
  short,
  frets: fretWords(steps),
  quarter_tone: steps % 2 === 1,
  level,
}));

/** The C-C oud as the API serves it: six courses, a fifth each and an octave on course 1, every step of the grid. */
export const fullNeck: NeckOut = (() => {
  const opens = [96, 86, 76, 66, 58, 48];
  const courses = opens.map((open_pitch, i) => ({
    course: i + 1,
    open_pitch,
    max_position: i === 0 ? 24 : 14,
  }));
  const locations = courses.flatMap((c) =>
    Array.from({ length: c.max_position + 1 }, (_, position): NeckLocation => {
      const pitch = c.open_pitch + position;
      const [letter, alter] = SPELLING[pitch % 24] ?? ["C", 0];
      return {
        course: c.course,
        position,
        pitch,
        name: { letter, alter, octave: Math.floor(pitch / 24) },
      };
    }),
  );
  return { tuning: { id: "cc", label: "C-C" }, courses, locations };
})();

let served: NeckOut = neck;

export const rast: Maqam = {
  id: "rast",
  name: "Rast",
  arabic_name: "راست",
  intervals: [4, 3, 3, 4, 4, 3, 3],
  default_root: 0,
  description: "The mother of the maqamat: bright, with two half-sharp notes.",
};

export const bayati: Maqam = {
  id: "bayati",
  name: "Bayati",
  arabic_name: "بياتي",
  intervals: [3, 3, 4, 4, 2, 4, 4],
  default_root: 4,
  description: "Soft and plaintive, starting on a half-flat second.",
};

/** The rest of the API's eight maqamat (names, gaps, traditional roots as the backend has them). */
const OTHER_MAQAMAT: readonly [string, string, string, number[], number, string][] = [
  ["hijaz", "Hijaz", "حجاز", [2, 6, 2, 4, 2, 4, 4], 4, "A big gap between the 2nd and 3rd notes."],
  ["nahawand", "Nahawand", "نهاوند", [4, 2, 4, 4, 2, 4, 4], 0, "Same as the natural minor scale."],
  ["kurd", "Kurd", "كرد", [2, 4, 4, 4, 2, 4, 4], 4, "Same as the Phrygian mode."],
  ["saba", "Saba", "صبا", [3, 3, 2, 6, 2, 4, 4], 4, "Sad and tense."],
  ["ajam", "Ajam", "عجم", [4, 4, 2, 4, 4, 4, 2], 20, "Same as the major scale."],
  ["sikah", "Sikah", "سيكاه", [3, 4, 4, 3, 3, 4, 3], 7, "Floating and unresolved."],
]; // biome-ignore format: one row per maqam

/** All eight maqamat, as `/api/maqamat` lists them. */
export const MAQAMAT: Maqam[] = [
  rast,
  bayati,
  ...OTHER_MAQAMAT.map(([id, name, arabic_name, intervals, default_root, description]) => ({
    id,
    name,
    arabic_name,
    intervals,
    default_root,
    description,
  })),
];

const nameAt = (position: number): NoteName => neck.locations[position % 24]?.name ?? FALLBACK;
const FALLBACK: NoteName = { letter: "C", alter: 0, octave: 4 };

/** A small scale: the maqam's steps from the root on course 1; one ascending octave as playback. */
export function scaleFor(maqam: Maqam, root: number): Scale {
  const steps = [0];
  for (const gap of maqam.intervals) steps.push((steps.at(-1) ?? 0) + gap);
  const where = (step: number) => ({ course: 1, position: (root + step) % 24 });
  return {
    maqam,
    root,
    degrees: steps.slice(0, 7).map((step, i) => ({
      degree: i + 1,
      pitch_class: (root + step) % 24,
      letter: nameAt(root + step).letter,
      alter: nameAt(root + step).alter,
    })),
    locations: steps.slice(0, 7).map((step, i) => ({
      ...where(step),
      pitch: 96 + ((root + step) % 24),
      name: nameAt(root + step),
      degree: i + 1,
    })),
    playback: steps.map((step) => ({
      pitch: 96 + root + step,
      name: nameAt(root + step),
      location: where(step),
    })),
  };
}

export const qualities: Quality[] = [
  { id: "major", symbol: "", name: "major", tones: tones([0, "root"], [4, "third"], [7, "fifth"]) },
  {
    id: "m7",
    symbol: "m7",
    name: "minor 7th",
    tones: tones([0, "root"], [3, "third"], [10, "seventh"]),
  },
];

function tones(...rows: [number, string][]): Quality["tones"] {
  return rows.map(([semitones, role]) => ({ semitones, role }));
}

const guitarName = (letter: NoteName["letter"], octave: number): NoteName => ({
  letter,
  alter: 0,
  octave,
});

/** Standard and drop D, string 1 (highest) first, as the API lists them. */
export const guitarTunings: GuitarTuning[] = [
  {
    id: "standard",
    label: "Standard",
    strings: [104, 94, 86, 76, 68, 56].map((pitch, i) => ({
      string: i + 1,
      pitch,
      name: guitarName("E", 4),
    })),
  },
  {
    id: "dropd",
    label: "Drop D",
    strings: [104, 94, 86, 76, 68, 52].map((pitch, i) => ({
      string: i + 1,
      pitch,
      name: guitarName("E", 4),
    })),
  },
];

/** A chord on course 1 only (the test neck has just that course): voicing 1 root+third, voicing 2 root+fifth. */
export function chordFor(root: number, qualityId: string): ChordResult {
  const quality = qualities.find((q) => q.id === qualityId) ?? qualities[0];
  const found = (steps: number, role: string) => {
    const position = (root + steps) % 24;
    return { course: 1, position, pitch: 96 + position, name: nameAt(position), role };
  };
  const [rootTone, thirdTone, fifthTone] = (quality?.tones ?? []).map((t) =>
    found(t.semitones * 2, t.role),
  );
  const all = [rootTone, thirdTone, fifthTone].filter((l) => l !== undefined);
  return {
    chord: {
      root,
      quality_id: qualityId,
      symbol: quality?.symbol ?? "",
      name: { letter: nameAt(root).letter, alter: nameAt(root).alter },
      tones: all.map((l) => ({
        pitch_class: l.position,
        letter: l.name.letter,
        alter: l.name.alter,
        role: l.role,
      })),
    },
    locations: all,
    voicings: [
      { locations: all.slice(0, 2), bass_is_root: true, span: 2, open_courses: 0 },
      {
        locations: [all[0], all[2]].filter((l) => l !== undefined),
        bass_is_root: false,
        span: 3,
        open_courses: 1,
      },
    ],
    arpeggio: [...all, { ...(all[0] ?? found(0, "root")), position: (root + 24) % 24 }].map(
      (l) => ({
        pitch: l.pitch,
        name: l.name,
        location: { course: l.course, position: l.position },
      }),
    ),
  };
}

const C: NoteName = guitarName("C", 4);
const identifyC = (
  letter: "C" | "A",
  symbol: string,
  quality: string,
): Identified["matches"][number] => ({
  root: letter === "C" ? 0 : 18,
  quality_id: quality,
  symbol,
  name: { letter, alter: 0 },
  bass: { letter: "C", alter: 0 },
  missing: symbol === "m7" ? ["fifth"] : [],
});

/** x32010 in standard tuning is C major (and, with a C bass, Am7 without its fifth); any other shape is unknown. */
function identify(init: RequestInit | undefined): Identified {
  const body = JSON.parse(String(init?.body ?? "{}")) as { frets: (number | null)[] };
  const c = JSON.stringify(body.frets) === JSON.stringify([0, 1, 0, 2, 3, null]);
  const notes = body.frets.flatMap((fret, i) =>
    fret === null ? [] : [{ string: i + 1, fret, pitch: 100 - i * 5 + fret * 2, name: C }],
  );
  return { notes, matches: c ? [identifyC("C", "", "major"), identifyC("A", "m7", "m7")] : [] };
}

function respondChords(url: string, init?: RequestInit): unknown {
  if (url === "/api/chords/qualities") return qualities;
  const chord = /^\/api\/chords\/(\d+)\/(\w+)\?/.exec(url);
  if (chord) return chordFor(Number(chord[1]), chord[2] ?? "major");
  if (url === "/api/guitar/tunings") return guitarTunings;
  if (url === "/api/guitar/identify") return identify(init);
  return undefined;
}

export const LESSONS: Lesson[] = [
  {
    id: "open-courses",
    number: 1,
    title: "1. Meet the six courses",
    summary: "Play the open note on course 1 and step up a whole tone.",
    guitarist_tip:
      "Oud courses are tuned in fourths rather than the guitar's third between G and B.",
    steps: [
      { course: 1, position: 0, pitch: 96, label: "C" },
      { course: 1, position: 4, pitch: 100, label: "D" },
    ],
  },
  {
    id: "quarter-tone",
    number: 2,
    title: "2. Your first quarter tone",
    summary: "Play a half-flat note at virtual fret 1.5.",
    guitarist_tip: "Stop halfway between guitar frets 1 and 2.",
    steps: [{ course: 1, position: 3, pitch: 99, label: "Dd" }],
  },
];

/** Text with a tab line (a bar) converts to the fixture; any other text finds no tab. */
function respondTab(url: string, init: RequestInit | undefined): unknown {
  if (url === "/api/audio/transcribe") return CONVERTED;
  if (url === "/api/tab/import-url") {
    return {
      title: "Demo Imported Tab",
      source: "ultimate-guitar",
      kind: "tab",
      text: "e|--0--|\nB|--1--|\nG|--2--|\nD|--2--|\nA|--0--|\nE|-----|",
      strings: [104, 94, 86, 76, 68, 56],
      capo: 0,
      tracks: [],
    };
  }
  if (url === "/api/tab/import-pdf") {
    return {
      title: "Smile",
      source: "pdf",
      kind: "tab",
      text: "e|--0--|\nB|--1--|\nG|--2--|\nD|--2--|\nA|--0--|\nE|-----|",
      strings: [90, 86, 76, 70, 62, 52],
      capo: 0,
      tracks: [],
    };
  }
  if (url !== "/api/tab/convert") return undefined;
  const { text } = JSON.parse(String(init?.body ?? "{}")) as { text: string };
  return text.includes("|") ? CONVERTED : noTab(text);
}

function pitchClassNote(pc: number): PitchClassNote {
  const n = nameAt(pc);
  return { pitch_class: ((pc % 24) + 24) % 24, letter: n.letter, alter: n.alter };
}

function buildStubMatch(
  maqam: Maqam,
  root: number,
  inputPcs: number[],
  overrides: Partial<ScaleMatch> = {},
): ScaleMatch {
  const scale = scaleFor(maqam, root);
  const scalePcs = scale.degrees.map((d) => d.pitch_class);
  const matched = scalePcs.filter((pc) => inputPcs.includes(pc));
  const outside = inputPcs.filter((pc) => !scalePcs.includes(pc));
  const missing = scalePcs.filter((pc) => !inputPcs.includes(pc));
  return {
    scale_id: maqam.id,
    name: maqam.name,
    arabic_name: maqam.arabic_name,
    western_alias: null,
    category: "maqam",
    maqam_id: maqam.id,
    root,
    root_name: pitchClassNote(root),
    confidence: 95,
    description: maqam.description,
    matched_notes: matched.map(pitchClassNote),
    outside_notes: outside.map(pitchClassNote),
    missing_notes: missing.map(pitchClassNote),
    degrees: scale.degrees,
    locations: scale.locations,
    playback: scale.playback,
    ...overrides,
  };
}

function respondIdentify(url: string, init?: RequestInit): IdentifiedScales | undefined {
  if (url !== "/api/scales/identify") return undefined;
  const body = JSON.parse(String(init?.body ?? "{}")) as IdentifyScaleBody;
  const inputPcs = Array.from(new Set(body.pitches.map((p) => p % 24)));
  const dorianDef: Maqam = {
    id: "dorian",
    name: "Dorian",
    arabic_name: "",
    intervals: [4, 2, 4, 4, 4, 2, 4],
    default_root: 4,
    description: "Dorian mode.",
  };
  const matches: ScaleMatch[] = [];
  if (body.category !== "western") {
    matches.push(buildStubMatch(rast, 0, inputPcs));
  }
  if (body.category !== "maqam") {
    matches.push(
      buildStubMatch(dorianDef, 4, inputPcs, {
        category: "western",
        maqam_id: null,
        confidence: body.category === "western" ? 94 : 80,
      }),
    );
  }
  return { input_notes: inputPcs.map(pitchClassNote), matches };
}

function respond(url: string, init?: RequestInit): unknown {
  const known = respondChords(url, init) ?? respondTab(url, init) ?? respondIdentify(url, init);
  return known !== undefined ? known : respondMaqam(url);
}

function respondMaqam(url: string): unknown {
  const scale = /^\/api\/maqamat\/(\w+)\/scale\?root=(\d+)/.exec(url);
  const found = MAQAMAT.find((m) => m.id === scale?.[1]);
  if (scale && found) return scaleFor(found, Number(scale[2]));
  if (url.startsWith("/api/courses")) return LESSONS;
  if (url === "/api/maqamat") return MAQAMAT;
  if (url === "/api/intervals") return INTERVALS;
  if (url.startsWith("/api/neck")) return served;
  return [neck.tuning, { id: "ff", label: "F-F" }];
}

/** Stubs fetch like the backend (tunings, neck, maqamat, scales, chords, guitar, tab) and starts with empty storage. */
export function stubApi(neckServed: NeckOut = neck) {
  served = neckServed;
  localStorage.clear();
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => ({
    ok: true,
    json: async () => respond(url, init),
  }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
