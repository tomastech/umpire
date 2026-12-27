import {createRequire as umpireBundleRequire} from "node:module"; var require=umpireBundleRequire(import.meta.url);

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/replay-recovery-reporter.js
var ReplayRecoveryReporter = class {
  divergenceCount;
  active = false;
  reported = false;
  constructor(divergenceCount) {
    this.divergenceCount = divergenceCount;
  }
  /**
   * A reporter for an invocation that never diverged: `activate()` cannot arm
   * it, so `withEventCreate` always passes writes through untouched. Lets every
   * call site hold a non-optional reporter instead of branching on one.
   *
   * Structurally inert rather than a zero-count reporter on purpose: the
   * server rejects a count below 1 as out-of-range and emits a
   * `telemetry_rejected` metric, so a reporter that *can* report zero is a
   * live footgun.
   */
  static inert() {
    return new InertReplayRecoveryReporter();
  }
  activate() {
    this.active = true;
  }
  /**
   * Decorate one natural event write with recovery telemetry.
   *
   * The claim is taken synchronously, so concurrent suspension writes cannot
   * all carry the same count. A failed request releases it for a later natural
   * write in the same invocation.
   */
  async withEventCreate(params, create) {
    if (!this.active || this.reported)
      return create(params);
    this.reported = true;
    try {
      return await create({
        ...params,
        replayDivergenceCount: this.divergenceCount
      });
    } catch (error) {
      this.reported = false;
      throw error;
    }
  }
};
var InertReplayRecoveryReporter = class extends ReplayRecoveryReporter {
  constructor() {
    super(0);
  }
  activate() {
  }
};

export {
  ReplayRecoveryReporter
};
