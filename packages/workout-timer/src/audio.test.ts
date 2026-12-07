import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  MUTE_STORAGE_KEY,
  isMuted,
  playComplete,
  playFanfare,
  playPhaseChange,
  playTick,
  resetForTests,
  setMuted,
} from "./audio";

type Tone = { type: OscillatorType; frequency: number; startAt: number; stopAt: number };

class FakeAudioContext {
  static instances: Array<FakeAudioContext> = [];

  state: AudioContextState = "running";
  currentTime = 10;
  readonly destination = {};
  readonly tones: Array<Tone> = [];
  resumes = 0;

  constructor() {
    FakeAudioContext.instances.push(this);
  }

  resume(): Promise<void> {
    this.resumes += 1;
    this.state = "running";

    return Promise.resolve();
  }

  createOscillator() {
    const tone: Tone = { type: "sine", frequency: 0, startAt: Number.NaN, stopAt: Number.NaN };

    this.tones.push(tone);

    return {
      set type(value: OscillatorType) {
        tone.type = value;
      },
      frequency: {
        set value(value: number) {
          tone.frequency = value;
        },
      },
      connect: () => {},
      start: (at: number) => {
        tone.startAt = at;
      },
      stop: (at: number) => {
        tone.stopAt = at;
      },
    };
  }

  createGain() {
    return {
      gain: {
        setValueAtTime: () => {},
        linearRampToValueAtTime: () => {},
        exponentialRampToValueAtTime: () => {},
      },
      connect: () => {},
    };
  }
}

function onlyContext(): FakeAudioContext {
  expect(FakeAudioContext.instances).toHaveLength(1);

  const [audio] = FakeAudioContext.instances;

  if (!audio) {
    throw new Error("no AudioContext was created");
  }

  return audio;
}

beforeEach(() => {
  FakeAudioContext.instances = [];
  window.localStorage.removeItem(MUTE_STORAGE_KEY);
  vi.stubGlobal("AudioContext", FakeAudioContext);
  resetForTests();
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.removeItem(MUTE_STORAGE_KEY);
  resetForTests();
});

describe("mute", () => {
  it("starts unmuted with nothing persisted", () => {
    expect(isMuted()).toBe(false);
  });

  it("persists the mute choice to localStorage", () => {
    setMuted(true);

    expect(isMuted()).toBe(true);
    expect(window.localStorage.getItem(MUTE_STORAGE_KEY)).toBe("true");

    setMuted(false);

    expect(window.localStorage.getItem(MUTE_STORAGE_KEY)).toBe("false");
  });

  it("reads a persisted mute back on reset", () => {
    window.localStorage.setItem(MUTE_STORAGE_KEY, "true");
    resetForTests();

    expect(isMuted()).toBe(true);
  });

  it("plays nothing while muted", () => {
    setMuted(true);

    playTick();
    playPhaseChange();
    playComplete();
    playFanfare();

    expect(FakeAudioContext.instances).toHaveLength(0);
  });
});

describe("tones", () => {
  it("a tick is one short 880 Hz sine starting now", () => {
    playTick();

    expect(onlyContext().tones).toEqual([
      { type: "sine", frequency: 880, startAt: 10, stopAt: 10 + 0.12 + 0.02 },
    ]);
  });

  it("a phase change is one 520 Hz triangle", () => {
    playPhaseChange();

    expect(onlyContext().tones).toMatchObject([{ type: "triangle", frequency: 520 }]);
  });

  it("complete plays an ascending C-E-G chord, staggered", () => {
    playComplete();

    const tones = onlyContext().tones;

    expect(tones.map((t) => t.frequency)).toEqual([523.25, 659.25, 783.99]);
    expect(tones.map((t) => t.startAt - 10)).toEqual([
      0,
      expect.closeTo(0.12),
      expect.closeTo(0.24),
    ]);
  });

  it("the fanfare plays I, V, then a held I across three beats", () => {
    playFanfare();

    const starts = onlyContext().tones.map((t) => Math.round((t.startAt - 10) * 10) / 10);

    expect(starts).toEqual([0, 0, 0, 0.4, 0.4, 0.4, 0.8, 0.8, 0.8, 0.8]);
  });

  it("reuses one AudioContext across sounds", () => {
    playTick();
    playTick();

    expect(onlyContext().tones).toHaveLength(2);
  });

  it("resumes a suspended context before playing", () => {
    playTick();

    const audio = onlyContext();
    audio.state = "suspended";
    playTick();

    expect(audio.resumes).toBe(1);
  });

  it("falls back to webkitAudioContext", () => {
    vi.stubGlobal("AudioContext", undefined);
    vi.stubGlobal("webkitAudioContext", FakeAudioContext);

    playTick();

    expect(onlyContext().tones).toHaveLength(1);
  });

  it("is silent when the browser has no Web Audio", () => {
    vi.stubGlobal("AudioContext", undefined);

    expect(() => playTick()).not.toThrow();
  });

  it("is silent when the AudioContext constructor throws", () => {
    vi.stubGlobal("AudioContext", function blockedAudioContext() {
      throw new Error("not allowed");
    });

    expect(() => playTick()).not.toThrow();
  });
});
