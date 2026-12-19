const test = require("node:test");
const assert = require("node:assert/strict");
const V = require("../collection-views");

test("saved views preserve filters, sort and layout without sharing mutable arrays", () => {
    const filters = { sex: "Female", statuses: ["Adult", "Breeder"], genes: ["Pastel"], geneMatch: "all" };
    const view = V.snapshot({ filters, sort: "binNumberAsc", layout: "table" });
    filters.statuses.push("Available");
    assert.deepEqual(view.filters.statuses, ["Adult", "Breeder"]);
    assert.equal(view.layout, "table");
    assert.equal(view.sort, "binNumberAsc");
    assert.ok(V.sameView(view, { ...view, filters: { ...view.filters, statuses: ["Breeder", "Adult"] } }));
    assert.equal(V.sameView(view, { ...view, sort: "nameAsc" }), false);
});

test("view storage and starter names support independent named presets", () => {
    let value = "";
    const storage = { getItem: () => value, setItem: (_, next) => { value = next; } };
    const views = [{ id: "a", name: "Hatchlings", ...V.starterViews()[0] }];
    V.saveViews(storage, views);
    assert.equal(V.readViews(storage)[0].sort, "binNumberAsc");
    assert.ok(V.nameTaken(views, " hatchlings "));
    assert.equal(V.nameTaken(views, "Hatchlings", "a"), false);
    assert.equal(V.starterViews().length, 5);
});
