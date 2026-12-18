const test = require("node:test");
const assert = require("node:assert/strict");
const { createAppContext } = require("./helpers/load-app");

const { window } = createAppContext();
const calculator = window.MorphCalculator;

test("Cinnamon Enchi Pastel x Cinnamon Enchi gives only valid locus combinations", () => {
    const outcomes = calculator.calculatePairing(
        ["Cinnamon", "Enchi", "Pastel"].map(name => ({ name, copies: 1 })),
        ["Cinnamon", "Enchi"].map(name => ({ name, copies: 1 }))
    );
    const probabilities = Object.fromEntries(outcomes.map(outcome => [
        outcome.geneDetails.map(gene => gene.label).sort().join(","),
        outcome.probability
    ]));
    assert.deepEqual(probabilities, {
        "Cinnamon,Enchi,Pastel": 0.25,
        "Cinnamon,Enchi": 0.25,
        "Pastel,Super Cinnamon": 0.125,
        "Pastel,Super Enchi": 0.125,
        "Super Cinnamon": 0.125,
        "Super Enchi": 0.125
    });
});

test("Enchi and Cinnamon share a locus and cannot form a super plus the other allele", () => {
    const parent = [{ name: "Enchi", copies: 1 }, { name: "Cinnamon", copies: 1 }];
    const outcomes = calculator.calculatePairing(parent, parent);
    const probabilities = Object.fromEntries(outcomes.map(outcome => [
        outcome.geneDetails.map(gene => `${gene.name}:${gene.copies}`).sort().join(","),
        outcome.probability
    ]));
    assert.deepEqual(probabilities, {
        "Cinnamon:2": 0.25,
        "Cinnamon:1,Enchi:1": 0.5,
        "Enchi:2": 0.25
    });
    assert.equal(outcomes.some(outcome => outcome.morphName.includes("Super Enchi")
        && outcome.geneDetails.some(gene => gene.name === "Cinnamon")), false);
});

test("an impossible parent at the Enchi/Cinnamon locus produces no predictions", () => {
    assert.equal(calculator.calculatePairing([
        { name: "Enchi", copies: 2 }, { name: "Cinnamon", copies: 1 }
    ], []).length, 0);
});

test("shared-locus compound parents pass one allele each", () => {
    const parent = [{ name: "Cinnamon", copies: 1 }, { name: "Black Pastel", copies: 1 }];
    const outcomes = calculator.calculatePairing(parent, parent);
    assert.equal(outcomes.length, 3);
    const genotype = outcome => outcome.geneDetails.map(gene => `${gene.name}:${gene.copies}`).sort().join(",");
    const probabilities = Object.fromEntries(outcomes.map(outcome => [genotype(outcome), outcome.probability]));
    assert.deepEqual(probabilities, {
        "Cinnamon:2": 0.25,
        "Black Pastel:1,Cinnamon:1": 0.5,
        "Black Pastel:2": 0.25
    });
});

test("a compound crossed with normal cannot produce a normal offspring", () => {
    const outcomes = calculator.calculatePairing(
        [{ name: "Cinnamon", copies: 1 }, { name: "Black Pastel", copies: 1 }], []
    );
    assert.equal(outcomes.length, 2);
    assert.ok(outcomes.every(outcome => outcome.geneDetails.length === 1 && outcome.probability === 0.5));
});

test("independent loci still combine with a shared locus", () => {
    const outcomes = calculator.calculatePairing([
        { name: "Cinnamon", copies: 1 }, { name: "Black Pastel", copies: 1 },
        { name: "Pastel", copies: 1 }
    ], []);
    assert.equal(outcomes.length, 4);
    assert.ok(outcomes.every(outcome => outcome.probability === 0.25));
});

function calculateClownPair() {
    return calculator.calculatePairing(
        [
            { name: "Clown", type: "recessive", copies: 2 },
            { name: "Leopard", type: "codominant", copies: 1 },
            { name: "Spotnose", type: "codominant", copies: 1 }
        ],
        [
            { name: "Clown", type: "recessive", copies: 2 },
            { name: "Leopard", type: "codominant", copies: 1 },
            { name: "Spotnose", type: "codominant", copies: 1 }
        ]
    );
}

test("Clown + Leopard + Spotnose resolves to Batman", () => {
    const batman = calculateClownPair().find(outcome => outcome.morphName === "Batman");

    assert.ok(batman, "expected a Batman outcome");
    assert.equal(batman.probability, 0.25);
    assert.equal(
        batman.geneDetails.map(gene => gene.label).join(", "),
        "Leopard, Spotnose, Clown"
    );
});

test("the recessive is the last gene pill in a combo", () => {
    const batman = calculateClownPair().find(outcome => outcome.morphName === "Batman");

    assert.equal(batman.geneDetails.at(-1).name, "Clown");
    assert.ok(!batman.geneDetails.some(gene => /visual/i.test(gene.label)));
});

test("a fallback morph name lists the recessive last", () => {
    const outcomes = calculator.calculatePairing(
        [
            { name: "Clown", type: "recessive", copies: 2 },
            { name: "Fire", type: "codominant", copies: 1 }
        ],
        [
            { name: "Clown", type: "recessive", copies: 2 },
            { name: "Fire", type: "codominant", copies: 1 }
        ]
    );

    assert.ok(
        outcomes.some(outcome => outcome.morphName === "Fire Clown"),
        `expected Fire Clown in ${outcomes.map(outcome => outcome.morphName).join(", ")}`
    );
});

test("a het carrier also sorts after the base morph", () => {
    const outcomes = calculator.calculatePairing(
        [
            { name: "Clown", type: "recessive", copies: 1 },
            { name: "Fire", type: "codominant", copies: 1 }
        ],
        [
            { name: "Clown", type: "recessive", copies: 1 },
            { name: "Fire", type: "codominant", copies: 1 }
        ]
    );

    const carrier = outcomes.find(outcome =>
        outcome.geneDetails.some(gene => gene.name === "Clown" && /Het Clown$/.test(gene.label))
        && outcome.geneDetails.some(gene => gene.name === "Fire")
    );

    assert.ok(carrier, "expected an outcome with both Fire and a Clown carrier");
    assert.equal(carrier.geneDetails.at(-1).name, "Clown");
    assert.ok(/Het Clown$/.test(carrier.geneDetails.at(-1).label));
});
