import assert from "node:assert/strict";
import test from "node:test";

import { IdleActivityController } from "../src/idle-controller.mjs";

function fakeClock() {
  let now = 0;
  let nextId = 1;
  const tasks = new Map();
  return {
    setTimer(callback, delay) {
      const id = nextId++;
      tasks.set(id, { at: now + delay, callback });
      return id;
    },
    clearTimer(id) {
      tasks.delete(id);
    },
    tick(milliseconds) {
      const target = now + milliseconds;
      while (true) {
        const due = [...tasks.entries()]
          .filter(([, task]) => task.at <= target)
          .sort((left, right) => left[1].at - right[1].at)[0];
        if (!due) break;
        const [id, task] = due;
        tasks.delete(id);
        now = task.at;
        task.callback();
      }
      now = target;
    }
  };
}

const activities = [
  { name: "nap", durationMs: 1000 },
  { name: "tv", durationMs: 2000 }
];

test("selects a random activity after ten seconds", () => {
  const clock = fakeClock();
  const selected = [];
  const controller = new IdleActivityController({
    inactivityMs: 10000,
    activities,
    onActivity: (activity) => selected.push(activity.name),
    random: () => 0,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer
  });
  controller.start();
  clock.tick(9999);
  assert.deepEqual(selected, []);
  clock.tick(1);
  assert.deepEqual(selected, ["nap"]);
});

test("mouse interaction resets the inactivity countdown", () => {
  const clock = fakeClock();
  const selected = [];
  const controller = new IdleActivityController({
    inactivityMs: 10000,
    activities,
    onActivity: (activity) => selected.push(activity.name),
    random: () => 0,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer
  });
  controller.start();
  clock.tick(7000);
  controller.touch();
  clock.tick(9999);
  assert.deepEqual(selected, []);
  clock.tick(1);
  assert.deepEqual(selected, ["nap"]);
});

test("does not immediately repeat the same random activity", () => {
  const clock = fakeClock();
  const selected = [];
  const controller = new IdleActivityController({
    inactivityMs: 10,
    activities,
    onActivity: (activity) => selected.push(activity.name),
    random: () => 0,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer
  });
  controller.start();
  clock.tick(10);
  clock.tick(1020);
  assert.deepEqual(selected, ["nap", "tv"]);
});

test("disabling auto activities cancels pending work", () => {
  const clock = fakeClock();
  const selected = [];
  const controller = new IdleActivityController({
    inactivityMs: 10000,
    activities,
    onActivity: (activity) => selected.push(activity.name),
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer
  });
  controller.start();
  controller.setEnabled(false);
  clock.tick(20000);
  assert.deepEqual(selected, []);
});
