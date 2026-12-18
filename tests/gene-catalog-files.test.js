const test = require("node:test");
const assert = require("node:assert/strict");
const { createAppContext } = require("./helpers/load-app");

test("each allele group member exists and belongs to only one group", () => {
    const catalog = createAppContext().SnakeGeneCatalog;
    const seen = new Set();
    for (const [id, group] of Object.entries(catalog.alleleCatalog)) {
        for (const name of group.members) {
            assert.ok(catalog.geneCatalog[name], `${id}: unknown gene ${name}`);
            assert.ok(!seen.has(name), `${name} belongs to multiple groups`);
            assert.equal(catalog.geneCatalog[name].complex, id);
            seen.add(name);
        }
    }
});
