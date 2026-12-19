const test = require("node:test");
const assert = require("node:assert/strict");
const suppliers = require("../supplier-comparison");
const csv = require("../finance-csv");
const photos = require("../photo-timeline");

test("supplier quotes compare ranges and preserve feeding settings", () => {
    let saved = JSON.stringify({ defaultRule: "routine", ranges: [] });
    const storage = { getItem: () => saved, setItem: (_, value) => { saved = value; } };
    suppliers.saveQuotes(storage, [
        { id: "a", supplier: "A", size: "Small+", min: 80, max: 100, price: 3 },
        { id: "b", supplier: "B", size: "Small+", min: 0, max: 100, price: 2 }
    ]);
    const quotes = suppliers.compareQuotes(suppliers.readQuotes(storage));
    assert.equal(quotes.length, 1);
    assert.equal(quotes[0].pricePer100g, 3 / 90 * 100);
    assert.equal(JSON.parse(saved).defaultRule, "routine");
});

test("financial exports select categories and escape CSV fields", () => {
    const events = [
        { category: "snake-purchase", direction: "out", amount: 20, label: 'A, "B"' },
        { category: "show-cost", direction: "out", amount: 10, expoId: "x" },
        { category: "vet", direction: "out", amount: 5 }
    ];
    assert.equal(csv.selectEvents(events, "purchases").length, 1);
    assert.equal(csv.selectEvents(events, "shows").length, 1);
    assert.equal(csv.selectEvents(events, "expenses").length, 1);
    assert.match(csv.toCsv(events.slice(0, 1), "CAD"), /"A, ""B"""/);
});

test("photo timelines distinguish taken and upload dates and calculate age", () => {
    const timeline = photos.timelinePhotos({ hatchDate: "2026-01-01", photos: [
        { url: "b", addedAt: "2026-02-01T10:00:00Z" },
        { url: "a", takenAt: "2026-01-02", addedAt: "2026-02-01" },
        { url: "c" }
    ] });
    assert.deepEqual(timeline.map(p => [p.url, p.dateSource, p.ageDays]), [
        ["a", "Taken", 1], ["b", "Added", 31], ["c", "Unknown", null]
    ]);
    assert.equal(photos.sameClutch({ clutchToken: "a", clutchId: "x" }, { clutchToken: "b", clutchId: "x" }), false);
    assert.equal(photos.dateOnly("2026-02-31"), "");
});
