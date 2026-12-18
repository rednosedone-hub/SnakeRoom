const test = require("node:test");
const assert = require("node:assert/strict");
const sheet = require("../feeding-sheet");

const rows = [
    { originalIndex: 0, snake: { name: "Zara", binNumber: "B10" } },
    { originalIndex: 1, snake: { name: "Ada", binNumber: "B2" } },
    { originalIndex: 2, snake: { name: "Milo", binNumber: "" } }
];

test("bins sort naturally with missing bins last", () => {
    assert.deepEqual(sheet.sortRows(rows, "bin").map(row => row.originalIndex), [1, 0, 2]);
    assert.deepEqual(rows.map(row => row.originalIndex), [0, 1, 2]);
});

test("names sort alphabetically", () => {
    assert.deepEqual(sheet.sortRows(rows, "name").map(row => row.originalIndex), [1, 2, 0]);
});

test("only positive finite prey weights are recorded", () => {
    for (const value of ["", 0, -1, "invalid", Infinity]) assert.equal(sheet.parseWeight(value), null);
    assert.equal(sheet.parseWeight("32.5"), 32.5);
});

test("feeder ranges are shown without inventing a weight", () => {
    assert.equal(sheet.rangeForSize("small rat", [{ size: "Small Rat", min: 50, max: 89 }]), "50–89 g");
    assert.equal(sheet.rangeForSize("Unknown", []), "");
});
