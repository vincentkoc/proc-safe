import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { isMainThread, Worker, workerData } from "node:worker_threads";
import { readProcessIdentity } from "../dist/identity.js";

const entry = new URL(import.meta.url);
if (isMainThread && process.argv[3] === undefined) {
  const before = readProcessIdentity(process.pid);
  assert.ok(before);
  // Put the virtual origin two ticks after this still-living process's birth.
  // Waiting three ticks keeps the namespace's current boottime nonnegative.
  const originNs = BigInt(Math.ceil(before.startTimeSinceBootMicros + 2 * before.startTimeResolutionMicros)) * 1000n;
  const seconds = (originNs + 999_999_999n) / 1_000_000_000n;
  const wrapped = `-${seconds} ${seconds * 1_000_000_000n - originNs}`;
  await delay(Math.ceil(3 * before.startTimeResolutionMicros / 1000));
  for (const [offset, result] of [["3600 0", "exact"], ["-1 0", "exact"],
    ["0 5000000", "ambiguous"], [wrapped, "ambiguous"]]) {
    execFileSync(process.argv[2], ["boottime " + offset, process.execPath, fileURLToPath(entry), result,
      JSON.stringify(before)], { stdio: "inherit" });
  }
  console.log(JSON.stringify({ proof: "linux-time-view", contexts: 2, offsets: 4, passed: true }));
} else {
  const [result, before] = isMainThread ? [process.argv[2], JSON.parse(process.argv[3])] : workerData;
  if (result === "ambiguous") {
    assert.throws(() => readProcessIdentity(before.pid), e => e.code === "incomplete");
  } else {
    const actual = readProcessIdentity(before.pid);
    assert.equal(actual?.startTimeSinceBootMicros, before.startTimeSinceBootMicros);
    assert.equal(actual.startTimeResolutionMicros, before.startTimeResolutionMicros);
    assert.equal(actual.parentPid, before.parentPid);
    assert.ok(Math.abs(actual.startTimeMicros - before.startTimeMicros) <= 2 * actual.startTimeResolutionMicros + 1);
  }
  if (isMainThread) {
    const worker = new Worker(entry, { workerData: [result, before] });
    assert.deepEqual(await once(worker, "exit"), [0]);
  }
}
