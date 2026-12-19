const test = require("node:test");
const assert = require("node:assert/strict");
const E = require("../enclosure-helpers");

test("rack inference supports existing bin prefixes and different dimensions", () => {
    const racks = E.inferRacks([{ binNumber: "41-04" }, { binNumber: "43-12" }, { binNumber: "unknown" }]);
    assert.deepEqual(racks, [{ prefix: "41", rows: 8, columns: 1 }, { prefix: "43", rows: 12, columns: 1 }]);
    assert.equal(E.slotBin({ prefix: "A" }, 7), "A-08");
    assert.equal(E.occupants([{ binNumber: "A-1" }], "a-01").length, 1);
    assert.ok(E.validateRacks([{ prefix: "A", rows: 8, columns: 1 }, { prefix: "a", rows: 4, columns: 1 }]).error);
    assert.ok(E.validateRacks([{ prefix: "A", rows: 50, columns: 20 }]).error);
});

test("batch bin validation detects occupied bins and allows swaps", () => {
    const snakes = [{ id: "a", binNumber: "1-01" }, { id: "b", binNumber: "1-02" },
        { id: "c", binNumber: "1-03", status: "Sold" }];
    assert.ok(E.validateBins(snakes, [{ id: "a", binNumber: "1-2" }]));
    assert.equal(E.validateBins(snakes, [{ id: "a", binNumber: "1-02" }, { id: "b", binNumber: "1-01" }]), "");
    assert.equal(E.validateBins(snakes, [{ id: "a", binNumber: "1-03" }]), "");
});

test("life-stage suggestions and custom labels support different rack conventions", () => {
    assert.equal(E.suggestedStage("11"), "Hatchlings");
    assert.equal(E.suggestedStage("29"), "Juveniles");
    assert.equal(E.suggestedStage("31"), "Subadults");
    assert.equal(E.suggestedStage("49"), "Adults");
    assert.equal(E.suggestedStage("Rack A"), "");
    const result = E.validateRacks([{ prefix: "A", rows: 2, columns: 1,
        stage: "Adults", labels: ["Room A top", "Room A bottom"] }]);
    assert.equal(E.slotBin(result.racks[0], 1), "Room A bottom");
    assert.equal(result.racks[0].stage, "Adults");
    assert.ok(E.validateRacks([{ prefix: "A", rows: 2, columns: 1, labels: ["Only one"] }]).error);
    assert.ok(E.validateRacks([{ prefix: "A", rows: 1, columns: 1 },
        { prefix: "B", rows: 1, columns: 1, labels: ["A-01"] }]).error);
});

test("bin sorting handles numeric slots, custom labels and empty bins in both directions", () => {
    const bins = ["43-05", "31-10", "31-02", "LR", "", "31-01", "2-12", "11-01"];
    assert.deepEqual(bins.slice().sort((a, b) => E.compareBinNumbers(a, b)),
        ["2-12", "11-01", "31-01", "31-02", "31-10", "43-05", "LR", ""]);
    assert.deepEqual(bins.slice().sort((a, b) => E.compareBinNumbers(a, b, -1)),
        ["LR", "43-05", "31-10", "31-02", "31-01", "11-01", "2-12", ""]);
    assert.deepEqual(E.sortRacks([{ prefix: "10" }, { prefix: "2" }, { prefix: "1" }]).map(r => r.prefix),
        ["1", "2", "10"]);
});
