const test = require("node:test");
const assert = require("node:assert/strict");
const rules = require("../feeding-rules");

const settings = {
    defaultRule: "routine",
    weightPercent: 15,
    ranges: [{ size: "Rat Pup", min: 25, max: 50 }]
};

test("the routine uses target weight for young snakes and fixed sizes for others", () => {
    const young = rules.recommend({ status: "Juvenile", weight: 200 }, settings);
    assert.deepEqual(young, { rule: "weight15", size: "Rat Pup", targetGrams: 30 });
    assert.equal(rules.recommend({ status: "Hatchling", weight: 200 }, settings).targetGrams, 30);
    assert.equal(rules.recommend({ status: "Breeder" }, settings).size, "Medium Rat");
    assert.equal(rules.recommend({ status: "Adult" }, settings).size, "Small Rat");
});

test("per-snake rules override the collection default", () => {
    assert.equal(rules.recommend({ status: "Breeder", feedingRule: "smallRat" }, settings).size, "Small Rat");
    assert.equal(rules.recommend({ status: "Adult", weight: 200, feedingRule: "weight15" }, settings).size, "Rat Pup");
    assert.equal(rules.recommend({ status: "Breeder", feedingRule: "inherit" }, settings).size, "Medium Rat");
});

test("percentage rules do not guess a size without one matching range", () => {
    const snake = { weight: 200, feedingRule: "weight15" };
    assert.equal(rules.recommend(snake, { ...settings, ranges: [] }).size, "");
    assert.equal(rules.recommend(snake, { ...settings, ranges: [
        ...settings.ranges, { size: "Weaned Rat", min: 30, max: 60 }
    ] }).size, "");
    assert.equal(rules.recommend({ ...snake, weight: "" }, settings).targetGrams, null);
});

test("range validation rejects overlaps and invalid weights", () => {
    assert.equal(rules.validateRanges(settings.ranges).length, 0);
    assert.equal(rules.validateRanges([
        ...settings.ranges, { size: "Weaned Rat", min: 50, max: 80 }
    ]).length, 1);
    assert.equal(rules.validateRanges([{ size: "Rat Pup", min: 40, max: 20 }]).length, 1);
});

test("custom supplier sizes are retained and used for recommendations", () => {
    const config = { defaultRule: "weight15", weightPercent: 15, ranges: [
        { size: "Small+", min: 90, max: 99 },
        { size: "Medium+", min: 140, max: 159 }
    ] };
    assert.deepEqual(rules.getConfiguredSizes(config), ["Small+", "Medium+"]);
    assert.deepEqual(rules.validateRanges(config.ranges), []);
    assert.equal(rules.recommend({ weight: 1000 }, config).size, "Medium+");
    assert.equal(rules.getRuleOptions(config)["fixed:Small+"], "Small+");
    assert.equal(rules.recommend({ feedingRule: "fixed:Small+" }, config).size, "Small+");
    assert.equal(rules.recommend({}, { ...config, defaultRule: "fixed:Medium+" }).size, "Medium+");
    assert.ok(rules.validateRanges([
        { size: "Small+", min: 90, max: 99 },
        { size: "small+", min: 100, max: 109 }
    ]).length);
});

test("the existing rule remains available", () => {
    const result = rules.recommend({ weight: 800, sex: "Female", feedingRule: "legacy" },
        settings, (weight, sex) => weight === 800 && sex === "Female" ? "Small Rat" : "");
    assert.equal(result.size, "Small Rat");
});

test("supplier ranges match rounded target grams at their boundaries", () => {
    const config = { defaultRule: "weight15", weightPercent: 15, ranges: rules.SUPPLIER_RANGES };
    assert.equal(rules.validateRanges(config.ranges).length, 0);
    assert.equal(rules.recommend({ weight: 129 }, config).size, "Rat Fuzzy");
    assert.equal(rules.recommend({ weight: 130 }, config).size, "Rat Pup");
    assert.equal(rules.recommend({ weight: 130 }, config).targetGrams, 19.5);
    assert.equal(rules.recommend({ weight: 200 }, config).size, "Weaned Rat");
    assert.equal(rules.recommend({ weight: 600 }, config).size, "Medium Rat");
    assert.equal(rules.recommend({ weight: 1000 }, config).size, "");
});
