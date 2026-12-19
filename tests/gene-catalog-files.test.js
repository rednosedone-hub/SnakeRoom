const test = require("node:test");
const assert = require("node:assert/strict");
const { createAppContext } = require("./helpers/load-app");
const { validateCatalog } = require("../site-tools/validate-gene-catalog");

test("source catalogs and storefront copies are consistent", () => {
    assert.deepEqual(validateCatalog().errors, []);
});

test("every pair of alleles in each catalog group segregates at one locus", () => {
    const app = createAppContext();
    for (const group of Object.values(app.SnakeGeneCatalog.alleleCatalog)) {
        for (let i = 0; i < group.members.length; i += 1) {
            for (let j = i + 1; j < group.members.length; j += 1) {
                const names = [group.members[i], group.members[j]];
                const outcomes = app.MorphCalculator.calculatePairing(
                    names.map(name => ({ name, copies: 1 })), []
                );
                assert.equal(outcomes.length, 2, names.join(" / "));
                assert.ok(outcomes.every(outcome => outcome.probability === 0.5
                    && outcome.geneDetails.length === 1), names.join(" / "));
                assert.deepEqual(Array.from(outcomes, outcome => outcome.geneDetails[0].name).sort(),
                    names.slice().sort());
            }
        }
    }
});

test("old Daddy Gene records resolve to the Het Daddy BEL locus", () => {
    const app = createAppContext();
    assert.equal(app.GeneTools.findGene("Daddy Gene").name, "Het Daddy");
    const outcomes = app.MorphCalculator.calculatePairing(
        [{ name: "Daddy Gene", copies: 1 }], [{ name: "Mojave", copies: 1 }]
    );
    assert.ok(outcomes.some(outcome => outcome.probability === 0.25
        && outcome.geneDetails.some(gene => gene.name === "Het Daddy")
        && outcome.geneDetails.some(gene => gene.name === "Mojave")
        && outcome.morphName.includes("BEL")));
});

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
