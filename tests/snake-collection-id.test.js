const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function loadHelpers() {
    const values = new Map();
    const context = {
        window: {},
        localStorage: {
            getItem: key => values.get(key) ?? null,
            setItem: (key, value) => values.set(key, value)
        }
    };
    vm.runInNewContext(fs.readFileSync(require.resolve("../data-helpers.js"), "utf8"), context);
    return context.window.SnakeData;
}

test("legacy collection codes are copied without changing internal IDs or morphs", () => {
    const helpers = loadHelpers();
    const original = { id: "internal-1", morph: "SS-C26-1-01" };
    const result = helpers.migrateSnakeCollectionIds([original]);
    assert.equal(result.changed, true);
    assert.equal(result.snakes[0].ID, "SS-C26-1-01");
    assert.equal(result.snakes[0].id, "internal-1");
    assert.equal(result.snakes[0].morph, original.morph);
    assert.equal(original.ID, undefined);
    assert.equal(helpers.migrateSnakeCollectionIds(result.snakes).changed, false);
});

test("existing collection IDs win and genuine morph names are not migrated", () => {
    const helpers = loadHelpers();
    const result = helpers.migrateSnakeCollectionIds([
        { ID: "SS-038", morph: "SS-099" },
        { morph: "Pastel Enchi" }
    ]);
    assert.equal(result.changed, false);
    assert.equal(helpers.getSnakeCollectionId(result.snakes[0]), "SS-038");
    assert.equal(helpers.getSnakeCollectionId(result.snakes[1]), "");
});
