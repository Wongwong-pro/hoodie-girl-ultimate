export class IdleActivityController {
  constructor({
    inactivityMs = 10000,
    activities,
    onActivity,
    random = Math.random,
    setTimer = (callback, delay) => globalThis.setTimeout(callback, delay),
    clearTimer = (timer) => globalThis.clearTimeout(timer)
  }) {
    if (!Array.isArray(activities) || activities.length === 0) {
      throw new TypeError("activities must be a non-empty array");
    }
    this.inactivityMs = inactivityMs;
    this.activities = activities;
    this.onActivity = onActivity;
    this.random = random;
    this.setTimer = setTimer;
    this.clearTimer = clearTimer;
    this.enabled = true;
    this.timer = null;
    this.lastActivity = null;
  }

  start() {
    this.schedule(this.inactivityMs);
  }

  stop() {
    if (this.timer !== null) {
      this.clearTimer(this.timer);
      this.timer = null;
    }
  }

  touch() {
    if (!this.enabled) return;
    this.schedule(this.inactivityMs);
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    this.stop();
    if (this.enabled) this.start();
  }

  schedule(delay) {
    this.stop();
    if (!this.enabled) return;
    this.timer = this.setTimer(() => this.trigger(), delay);
  }

  trigger() {
    this.timer = null;
    if (!this.enabled) return;
    const candidates = this.activities.filter((activity) => activity.name !== this.lastActivity);
    const pool = candidates.length > 0 ? candidates : this.activities;
    const index = Math.min(pool.length - 1, Math.floor(this.random() * pool.length));
    const selected = pool[index];
    this.lastActivity = selected.name;
    this.onActivity(selected);
    this.schedule(selected.durationMs + this.inactivityMs);
  }
}
