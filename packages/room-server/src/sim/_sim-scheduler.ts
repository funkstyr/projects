import type { ScheduleFn } from "../driver-loop";
import type { Rng } from "./_prng";

type SimTimer = { due: number; seq: number; run: () => Promise<void>; live: boolean };

type Gate = { label: string; open: () => void };

type TaskOutcome = { done: boolean; error: Error | undefined };

// Releases one waiting database call after another; past this, a round is
// taken to be spinning.
const MAX_RELEASES_PER_ROUND = 2000;

// Turns of the event loop with nothing changing before the run counts as
// settled: every task done or waiting at a gate.
const SETTLED_TURNS = 2;

function nextTurn(): Promise<void> {
  return new Promise((resolve) => {
    setImmediate(resolve);
  });
}

function nextTimerTurn(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

// Owns the simulated Room's time, its timers and the order its database calls
// complete in. Every call waits at a gate; with the run settled, the seeded
// generator picks which waiting call goes next, so each seed is one
// interleaving of the round's concurrent steps, replayed exactly.
export class SimScheduler {
  private clock = 0;
  private readonly timers: Array<SimTimer> = [];
  private timerSeq = 0;
  private readonly waiting: Array<Gate> = [];
  private inFlight = 0;
  // Counts every gate opened or closed and call finished, to tell a settled
  // run from one still moving.
  private progress = 0;
  private readonly rng: Rng;

  constructor(rng: Rng) {
    this.rng = rng;
  }

  readonly now = (): number => this.clock;

  readonly schedule: ScheduleFn = (run, delayMs) => {
    const timer: SimTimer = { due: this.clock + delayMs, seq: this.timerSeq, run, live: true };
    this.timerSeq += 1;
    this.timers.push(timer);

    return () => {
      timer.live = false;
    };
  };

  // Moves time on by `ms`, running each timer that falls due on the way, in
  // due order, at its due time.
  async advance(ms: number): Promise<void> {
    const target = this.clock + ms;

    for (let timer = this.nextDue(target); timer !== undefined; timer = this.nextDue(target)) {
      timer.live = false;
      this.clock = Math.max(this.clock, timer.due);
      // eslint-disable-next-line no-await-in-loop -- timers run one at a time, in due order
      await timer.run();
    }

    this.clock = target;
  }

  // A Room thrown away (a restart): its timers never fire.
  cancelTimers(): void {
    for (const timer of this.timers) {
      timer.live = false;
    }
  }

  // Waits until the scheduler lets this database call go.
  gate(label: string): Promise<void> {
    return new Promise((resolve) => {
      this.waiting.push({ label, open: resolve });
      this.progress += 1;
    });
  }

  // Counts a call that is running, so the run isn't taken as settled under it.
  async track<T>(call: Promise<T>): Promise<T> {
    this.inFlight += 1;

    try {
      return await call;
    } finally {
      this.inFlight -= 1;
      this.progress += 1;
    }
  }

  // Starts every task at once and releases their database calls in seeded
  // order until all have finished. Returns what each task threw (undefined
  // for none), in task order. The labels of the calls released, in order,
  // are appended to `released`.
  async runTogether(
    tasks: ReadonlyArray<() => Promise<void>>,
    released: Array<string>,
  ): Promise<Array<Error | undefined>> {
    const outcomes = tasks.map((task) => {
      const outcome: TaskOutcome = { done: false, error: undefined };
      void this.settle(task, outcome);

      return outcome;
    });

    for (let count = 0; ; count += 1) {
      // eslint-disable-next-line no-await-in-loop -- each release waits for the run to settle
      await this.settled();

      if (this.waiting.length === 0) {
        break;
      }

      if (count >= MAX_RELEASES_PER_ROUND) {
        throw new Error(`a round released ${count} database calls without finishing`);
      }

      const [gate] = this.waiting.splice(this.rng.int(this.waiting.length), 1);

      if (gate !== undefined) {
        released.push(gate.label);
        this.progress += 1;
        gate.open();
      }
    }

    if (outcomes.some((outcome) => !outcome.done)) {
      throw new Error("a task is stuck with no database call waiting (a deadlock)");
    }

    return outcomes.map((outcome) => outcome.error);
  }

  private async settle(task: () => Promise<void>, outcome: TaskOutcome): Promise<void> {
    try {
      await task();
    } catch (error) {
      outcome.error =
        error instanceof Error ? error : new Error("a task threw a non-Error", { cause: error });
    } finally {
      outcome.done = true;
      this.progress += 1;
    }
  }

  // Waits until nothing is running and nothing has moved for a few turns of
  // the event loop, ending on a timer turn for anything Effect deferred there.
  private async settled(): Promise<void> {
    let mark = this.progress;
    let quiet = 0;

    for (;;) {
      // eslint-disable-next-line no-await-in-loop -- polling the event loop until it is quiet
      await (quiet < SETTLED_TURNS ? nextTurn() : nextTimerTurn());

      if (this.inFlight > 0 || this.progress !== mark) {
        mark = this.progress;
        quiet = 0;
        continue;
      }

      if (quiet === SETTLED_TURNS) {
        return;
      }

      quiet += 1;
    }
  }

  private nextDue(limit: number): SimTimer | undefined {
    let found: SimTimer | undefined;

    for (const timer of this.timers) {
      if (!timer.live || timer.due > limit) {
        continue;
      }

      if (found === undefined || timer.due < found.due) {
        found = timer;
      }
    }

    return found;
  }
}
