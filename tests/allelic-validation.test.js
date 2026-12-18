const test = require("node:test");
const assert = require("node:assert/strict");
const { createAppContext } = require("./helpers/load-app");

function validate(records) {
    const result = createAppContext().GeneTools.validateAllelicGenes(records);
    return { errors: Array.from(result.errors), warnings: Array.from(result.warnings) };
}

test("two alleles at one locus and genes at other loci are allowed", () => {
    const result = validate([
        { name: "Cinnamon", copies: 1 },
        { name: "Black Pastel", copies: 1 },
        { name: "Mojave", copies: 2 }
    ]);
    assert.deepEqual(result, { errors: [], warnings: [] });
});

test("a homozygous allele plus another allele exceeds the locus limit", () => {
    const result = validate([
        { name: "Cinnamon", copies: 2 },
        { name: "Black Pastel", copies: 1 }
    ]);
    assert.equal(result.errors.length, 1);
    assert.match(result.errors[0], /3 confirmed copies/);
});

test("three different alleles at one locus are rejected", () => {
    const result = validate(["Cinnamon", "Black Pastel", "Enchi"].map(name => ({ name, copies: 1 })));
    assert.equal(result.errors.length, 1);
});

test("possible hets that could exceed the limit are flagged for review", () => {
    const result = validate([
        { name: "Cinnamon", copies: 2 },
        { name: "Black Pastel", copies: 1, hetOdds: 0.5 }
    ]);
    assert.equal(result.errors.length, 0);
    assert.equal(result.warnings.length, 1);
});

test("aliases and duplicate entries do not bypass validation", () => {
    const result = validate([
        { name: "Banana", copies: 1 },
        { name: "Coral Glow", copies: 1 }
    ]);
    assert.equal(result.errors.length, 1);
    assert.match(result.errors[0], /more than once/);
});

test("unknown genes are flagged and invalid copy counts rejected", () => {
    const result = validate([
        { name: "Uncatalogued example", copies: 1 },
        { name: "Pastel", copies: 3 }
    ]);
    assert.equal(result.errors.length, 1);
    assert.equal(result.warnings.length, 1);
});

test("a possible het cannot also be recorded as a two-copy visual", () => {
    const result = validate([{ name: "Clown", copies: 2, hetOdds: 0.5 }]);
    assert.equal(result.errors.length, 1);
    assert.match(result.errors[0], /possible-het odds/);
});
