export class AdaptiveRateQueue {
  constructor({ concurrency = 3, minIntervalMs = 120 } = {}) {
    this.concurrency = concurrency;
    this.minIntervalMs = minIntervalMs;
    this.activeCount = 0;
    this.queue = [];
    this.lastStartTime = 0;
  }

  enqueue(fn) {
    return new Promise((resolve, reject) => {
      this.queue.push({ fn, resolve, reject });
      this._drain();
    });
  }

  _drain() {
    if (this.activeCount >= this.concurrency || this.queue.length === 0) {
      return;
    }

    const now = Date.now();
    const waitMs = Math.max(0, this.minIntervalMs - (now - this.lastStartTime));

    setTimeout(() => {
      if (this.activeCount >= this.concurrency || this.queue.length === 0) {
        return;
      }

      const task = this.queue.shift();
      this.activeCount++;
      this.lastStartTime = Date.now();

      Promise.resolve()
        .then(() => task.fn())
        .then((res) => task.resolve(res))
        .catch((err) => task.reject(err))
        .finally(() => {
          this.activeCount--;
          this._drain();
        });

      if (this.activeCount < this.concurrency && this.queue.length > 0) {
        this._drain();
      }
    }, waitMs);
  }
}
