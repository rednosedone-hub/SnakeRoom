const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../breeding-locks");
const E = require("../enclosure-helpers");

test("lock records retain observed times and calculate duration", () => {
    const lock = L.normalizeLock("2026-01-01T10:00:00Z", "2026-01-01T12:35:00Z");
    assert.equal(L.duration(lock.start, lock.end), "2 h 35 min");
    assert.equal(L.normalizeLock("2026-01-01T12:00:00Z", "2026-01-01T11:00:00Z"), null);
    assert.equal(L.normalizeLock("2026-01-01T10:00:00Z", "").end, "");
    assert.equal(L.duration("2026-01-01T10:00:00Z", "", Date.parse("2026-01-01T10:12:00Z")), "12 min");
});

test("lock records reject overlapping intervals while allowing edits and adjacent records", () => {
    const locks = [{ id: "a", start: "2026-01-01T10:00:00Z", end: "2026-01-01T11:00:00Z" }];
    assert.equal(L.overlaps(locks, { start: "2026-01-01T10:30:00Z", end: "" }, ""), true);
    assert.equal(L.overlaps(locks, { start: "2026-01-01T11:00:00Z", end: "" }, ""), false);
    assert.equal(L.overlaps(locks, locks[0], "a"), false);
});

test("temporary sharing rejects occupied participants without changing recorded bins", () => {
    const snakes = [{ id: "a", binNumber: "41-01" }, { id: "b", binNumber: "41-02" }, { id: "c", binNumber: "41-03" }];
    assert.equal(E.sharedBinError(snakes, [], "41-01", "b"), "");
    const shares = [{ id: "s", bin: "41-01", residentId: "a", visitorId: "b" }];
    assert.ok(E.sharedBinError(snakes, shares, "41-03", "b"));
    assert.ok(E.sharedBinError(snakes, shares, "41-01", "c"));
    assert.deepEqual(snakes.map(snake => snake.binNumber), ["41-01", "41-02", "41-03"]);
});
