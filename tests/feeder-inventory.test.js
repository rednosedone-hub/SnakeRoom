const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const projectRoot = path.resolve(__dirname, "..");
const store = new Map();
const localStorage = {
    getItem: key => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: key => store.delete(key)
};
const context = { console, localStorage };

context.window = context;
context.SnakeData = {
    isInactiveSnake: snake => ["Sold", "Archived", "Deceased"].includes(String(snake.status || ""))
};
vm.createContext(context);
vm.runInContext(
    fs.readFileSync(path.join(projectRoot, "feeder-inventory.js"), "utf8"),
    context
);

const feeders = context.window.SnakeFeeders;

test("configured custom sizes are available to inventory and order pickers", () => {
    context.FeedingRules = { getConfiguredSizes: () => ["Small+", "Medium+"] };
    try {
        assert.ok(feeders.collectSizes([], [], true).includes("Small+"));
        assert.ok(feeders.collectSizes([], [], false).includes("Medium+"));
    } finally {
        delete context.FeedingRules;
    }
});
const TODAY = "2026-10-27";

function snake(overrides = {}) {
    return {
        id: "snake-1",
        name: "Test snake",
        status: "Breeder",
        feederSize: "Small Rat",
        lastFed: "2026-10-20",
        feedingIntervalDays: "7",
        ...overrides
    };
}

function inventory(overrides = {}) {
    return {
        mode: "frozen",
        horizonDays: 30,
        leadDays: 7,
        ...overrides
    };
}

function forecastFor(snakes, stock = [], settings = inventory()) {
    return feeders.buildForecast({
        snakes,
        inventory: stock,
        settings,
        today: TODAY
    });
}

function sizeRow(result, size) {
    return result.sizes.find(row => row.size === size);
}

test("frozen forecast counts meals and suggests an order before stock runs out", () => {
    const result = forecastFor(
        [snake()],
        [{ size: "Small Rat", onHand: 2, reorderAt: 1 }]
    );
    const row = sizeRow(result, "Small Rat");

    // Meals on 27 Oct, 3, 10, 17 and 24 Nov: five in the 30-day window.
    assert.equal(row.need, 5);
    assert.equal(row.nextDate, TODAY);
    assert.equal(row.nextCount, 1);
    assert.equal(row.runsOutDate, "2026-11-03");
    assert.equal(row.orderByDate, "2026-10-27");
    assert.equal(row.orderNow, true);
    assert.equal(row.status, "order");
    // Five for the window, plus one buffer, minus the two already in stock.
    assert.equal(row.suggestedOrder, 4);
});

test("stock that covers the window needs no order", () => {
    const result = forecastFor(
        [snake()],
        [{ size: "Small Rat", onHand: 50, reorderAt: 5 }]
    );
    const row = sizeRow(result, "Small Rat");

    assert.equal(row.need, 5);
    assert.equal(row.runsOutDate, "");
    assert.equal(row.orderByDate, "");
    assert.equal(row.status, "ok");
    assert.equal(row.suggestedOrder, 0);
});

test("a future run-out inside the window is a watch, not an order now", () => {
    const result = forecastFor(
        [snake()],
        [{ size: "Small Rat", onHand: 3, reorderAt: 0 }]
    );
    const row = sizeRow(result, "Small Rat");

    // Third meal is 10 Nov, so with a seven-day lead the order is due 3 Nov.
    assert.equal(row.runsOutDate, "2026-11-10");
    assert.equal(row.orderByDate, "2026-11-03");
    assert.equal(row.orderNow, false);
    assert.equal(row.status, "watch");
    assert.equal(row.suggestedOrder, 2);
});

test("a size below its keep-at-least line asks for a top-up even when covered", () => {
    const result = forecastFor(
        [snake()],
        [{ size: "Small Rat", onHand: 8, reorderAt: 10 }]
    );
    const row = sizeRow(result, "Small Rat");

    assert.equal(row.status, "watch");
    assert.equal(row.suggestedOrder, 7);
});

test("live mode ignores stock and buys for the next feeding", () => {
    const result = forecastFor(
        [snake({ lastFed: "2026-10-26" })],
        [{ size: "Small Rat", onHand: 100, reorderAt: 5 }],
        inventory({ mode: "live", leadDays: 7 })
    );
    const row = sizeRow(result, "Small Rat");

    assert.equal(result.mode, "live");
    assert.equal(row.onHand, 100);
    assert.equal(row.status, "order");
    assert.equal(row.orderByDate, "2026-11-02");
    assert.equal(row.nextDate, "2026-11-02");
    assert.equal(row.suggestedOrder, 1);
    assert.equal(row.need, 4);
});

test("live mode with a short lead time waits for a feeding further out", () => {
    const result = forecastFor(
        [snake({ lastFed: "2026-10-26" })],
        [],
        inventory({ mode: "live", leadDays: 3 })
    );

    assert.equal(sizeRow(result, "Small Rat").status, "ok");
});

test("an overdue snake is counted from today, not from a pile of missed meals", () => {
    const result = forecastFor([snake({ lastFed: "2026-09-01" })]);
    const sizes = sizeRow(result, "Small Rat");

    assert.equal(sizes.events[0].date, TODAY);
    assert.equal(sizes.events[1].date, "2026-11-03");
    assert.ok(sizes.events.length <= 6);
    assert.equal(result.endDate, "2026-11-25");
});

test("animals without a size or a feeding date are reported, not guessed", () => {
    const result = forecastFor([
        snake({ id: "a", name: "No size", feederSize: "" }),
        snake({ id: "b", name: "Never fed", lastFed: "" }),
        snake({ id: "c", name: "On hold", feedingHold: { reason: "Ovulation", since: "2026-10-01" } }),
        snake({ id: "d", name: "Sold snake", status: "Sold" })
    ]);

    assert.deepEqual(Array.from(result.skipped.noFeederSize), ["No size"]);
    assert.deepEqual(Array.from(result.skipped.noFeedingDate), ["Never fed"]);
    assert.deepEqual(Array.from(result.skipped.onHold), ["On hold"]);
    assert.equal(result.skipped.inactive, 1);
    assert.equal(result.events.length, 0);
    assert.equal(result.sizes.length, 0);
});

test("meal totals also report how many snakes they came from", () => {
    const result = feeders.buildForecast({
        snakes: [
            snake({ id: "a", name: "A" }),
            snake({ id: "b", name: "B", feederSize: "Rat Pup", lastFed: "2026-10-25" })
        ],
        inventory: [],
        settings: inventory({ horizonDays: 14 }),
        today: TODAY
    });

    // A 14-day window is today plus the next 13 days: 27 Oct to 9 Nov.
    // A gets 27 Oct and 3 Nov; B gets 1 and 8 Nov.
    assert.equal(result.totals.feedings, 4);
    assert.equal(result.totals.snakes, 2);
    assert.equal(result.totals.sizes, 2);
});

test("a two-week window is fourteen days, not fifteen", () => {
    const result = forecastFor(
        [
            snake({ id: "a", name: "A", lastFed: "2026-10-13", feedingIntervalDays: "14" }),
            snake({ id: "b", name: "B", feederSize: "Rat Pup", lastFed: "2026-10-13", feedingIntervalDays: "14" })
        ],
        [],
        inventory({ horizonDays: 14 })
    );

    assert.equal(result.endDate, "2026-11-09");
    // Both are due today and next on 10 Nov, outside the window, so two snakes
    // fed every two weeks mean two meals in a two-week window.
    assert.equal(result.totals.feedings, 2);
    assert.equal(result.totals.snakes, 2);
});

test("a missing feeding interval falls back to weekly", () => {
    const result = forecastFor([snake({ feedingIntervalDays: "" })]);

    assert.equal(sizeRow(result, "Small Rat").events[1].date, "2026-11-03");
});

test("the plan groups meals by day with the snakes that need them", () => {
    const result = forecastFor([
        snake({ id: "a", name: "A", lastFed: "2026-10-20" }),
        snake({ id: "b", name: "B", lastFed: "2026-10-20" })
    ]);
    const row = sizeRow(result, "Small Rat");

    assert.equal(row.byDate[0].date, TODAY);
    assert.equal(row.byDate[0].count, 2);
    assert.deepEqual(Array.from(row.byDate[0].snakes), ["A", "B"]);
});

test("frozen stock adds, consumes, restores, and respects the keep-at-least line", () => {
    store.clear();
    feeders.saveSettings({ mode: "frozen" });
    feeders.setStock("Small Rat", 10, 3);

    assert.deepEqual(
        Array.from(feeders.getInventory(), row => ({ ...row })),
        [{ size: "Small Rat", onHand: 10, reorderAt: 3 }]
    );

    feeders.addStock("Small Rat", 5);
    assert.equal(feeders.getInventory()[0].onHand, 15);

    const consumed = feeders.consumeFeeders([
        { size: "small rat", quantity: 2 },
        { size: "Large Rat", quantity: 1 }
    ]);

    assert.deepEqual(consumed, [true, false]);
    assert.equal(feeders.getInventory()[0].onHand, 13);

    feeders.restoreFeeder("Small Rat", 1);
    assert.equal(feeders.getInventory()[0].onHand, 14);

    feeders.addStock("Rat Pup", 20);
    assert.equal(feeders.getInventory().length, 2);
    assert.equal(feeders.getInventory().find(row => row.size === "Rat Pup").onHand, 20);
});

test("live mode never changes stock", () => {
    store.clear();
    feeders.saveSettings({ mode: "live" });
    feeders.setStock("Small Rat", 10, 0);

    assert.equal(feeders.consumeFeeder("Small Rat"), false);
    assert.equal(feeders.restoreFeeder("Small Rat", 1), false);
    assert.equal(feeders.getInventory()[0].onHand, 10);
});

test("settings are validated and defaults survive bad input", () => {
    store.clear();

    const saved = feeders.saveSettings({ mode: "nonsense", horizonDays: 999, leadDays: -4 });

    assert.equal(saved.mode, "frozen");
    assert.equal(saved.horizonDays, 30);
    assert.equal(saved.leadDays, 7);
    assert.deepEqual(feeders.getSettings(), saved);
});

test("feeder sizes are collected once even when casing differs", () => {
    const sizes = feeders.collectSizes(
        [{ feederSize: "small rat" }, { feederSize: "Rat Pup" }],
        [{ size: "Small Rat", onHand: 4, reorderAt: 0 }],
        true
    );

    assert.equal(sizes.filter(size => size.toLowerCase() === "small rat").length, 1);
    assert.ok(sizes.includes("Rat Pup"));
    assert.ok(sizes.includes("Medium Rat"));
});

test("an empty freezer asks for the whole forecast window", () => {
    const result = forecastFor([snake()], []);
    const row = sizeRow(result, "Small Rat");

    assert.equal(row.onHand, 0);
    assert.equal(row.status, "order");
    assert.equal(row.suggestedOrder, 5);
});

test("unknown stored inventory rows are ignored instead of crashing the forecast", () => {
    store.clear();
    localStorage.setItem("feederInventory", JSON.stringify({
        "Small Rat": { onHand: "4", reorderAt: "2" },
        "": { onHand: 9 }
    }));

    assert.deepEqual(
        Array.from(feeders.getInventory(), row => ({ ...row })),
        [{ size: "Small Rat", onHand: 4, reorderAt: 2 }]
    );
});

test("a weekly order gathers every size due inside the week into one order", () => {
    const result = forecastFor(
        [
            snake(),
            snake({ id: "snake-2", name: "Second snake", feederSize: "Medium Rat", lastFed: "2026-10-25", feedingIntervalDays: "14" })
        ],
        [
            { size: "Small Rat", onHand: 1, reorderAt: 3 },
            { size: "Medium Rat", onHand: 1, reorderAt: 0 }
        ]
    );
    const weekly = feeders.buildWeeklyOrder({ forecast: result, days: 7 });

    assert.equal(weekly.sizes, 2);
    assert.equal(weekly.days, 7);
    assert.equal(weekly.endDate, "2026-11-02");
    assert.deepEqual(
        Array.from(weekly.lines, line => [line.size, line.quantity]),
        [["Small Rat", 7], ["Medium Rat", 1]]
    );
    assert.equal(weekly.totalQuantity, 8);
});

test("a weekly order leaves out a size whose re-order date is later", () => {
    const result = forecastFor(
        [snake({ feederSize: "Large Rat", lastFed: "2026-10-06", feedingIntervalDays: "35" })],
        [{ size: "Large Rat", onHand: 1, reorderAt: 3 }]
    );
    const weekly = feeders.buildWeeklyOrder({ forecast: result, days: 7 });

    // The next meal is 10 Nov, so with a week of lead time there is no reason
    // to put it on this week's order.
    assert.equal(weekly.sizes, 0);
});

test("a live weekly order gathers quantities for the feeding days inside the week", () => {
    const result = forecastFor(
        [
            snake({ id: "snake-a", name: "A", feederSize: "Small Rat", lastFed: "2026-10-26", feedingIntervalDays: "7" }),
            snake({ id: "snake-b", name: "B", feederSize: "Small Rat", lastFed: "2026-10-25", feedingIntervalDays: "7" })
        ],
        [],
        inventory({ mode: "live", leadDays: 7 })
    );
    const weekly = feeders.buildWeeklyOrder({ forecast: result, days: 7 });

    // A eats on 2 Nov and B on 1 Nov; both feeding days fall inside the week.
    assert.equal(weekly.mode, "live");
    assert.deepEqual(
        Array.from(weekly.lines, line => [line.size, line.quantity]),
        [["Small Rat", 2]]
    );
});

test("the weekly order has a copy-ready text version", () => {
    const text = feeders.formatWeeklyOrderText({
        lines: [
            { size: "Small Rat", quantity: 7 },
            { size: "Medium Rat", quantity: 1 }
        ],
        totalQuantity: 8
    });

    assert.equal(
        text,
        "Feeder order\n7 x Small Rat\n1 x Medium Rat\nTotal: 8 feeders"
    );
    assert.equal(feeders.formatWeeklyOrderText({ lines: [], totalQuantity: 0 }), "");
});

test("the text order can carry the supplier's name and the estimated cost", () => {
    const text = feeders.formatWeeklyOrderText(
        {
            lines: [
                { size: "Small Rat", quantity: 7 },
                { size: "Medium Rat", quantity: 1 }
            ],
            totalQuantity: 8
        },
        { supplier: "  Rodent Ranch  ", costText: "$29.50" }
    );

    assert.equal(
        text,
        [
            "Feeder order for Rodent Ranch",
            "7 x Small Rat",
            "1 x Medium Rat",
            "Total: 8 feeders (about $29.50)"
        ].join("\n")
    );
});

test("no supplier and no cost leaves the message short", () => {
    const text = feeders.formatWeeklyOrderText(
        { lines: [{ size: "Rat Pup", quantity: 1 }], totalQuantity: 1 },
        { supplier: "", costText: "" }
    );

    assert.equal(text, "Feeder order\n1 x Rat Pup\nTotal: 1 feeder");
});

test("a lead time under three days is raised to three", () => {
    store.clear();

    assert.equal(feeders.saveSettings({ leadDays: 1 }).leadDays, 3);
    assert.equal(feeders.saveSettings({ leadDays: 0 }).leadDays, 3);
    assert.equal(feeders.saveSettings({ leadDays: 10 }).leadDays, 10);
    assert.equal(feeders.DEFAULT_SETTINGS.leadDays >= feeders.MIN_LEAD_DAYS, true);
});

test("the order-by date keeps three days for agreeing a pickup", () => {
    const result = forecastFor(
        [snake()],
        [{ size: "Small Rat", onHand: 3, reorderAt: 0 }],
        inventory({ leadDays: 0 })
    );
    const row = sizeRow(result, "Small Rat");

    // Stock covers 27 Oct, 3 and 10 Nov, so it runs out on 10 Nov; with the
    // three-day floor the order is due on 7 Nov, not on the pickup day.
    assert.equal(row.runsOutDate, "2026-11-10");
    assert.equal(row.orderByDate, "2026-11-07");
});

test("a weekly order line knows the last day its feeders are still useful", () => {
    const result = forecastFor(
        [snake({ lastFed: "2026-10-22" })],
        [{ size: "Small Rat", onHand: 2, reorderAt: 0 }]
    );
    const weekly = feeders.buildWeeklyOrder({ forecast: result, days: 7 });
    const line = weekly.lines[0];

    // The order is due by 29 Oct, but the two on hand still feed 29 Oct and
    // 5 Nov, so a pickup can slide up to 5 Nov without changing any feeding day.
    assert.equal(line.size, "Small Rat");
    assert.equal(line.collectBy, "2026-11-05");
    assert.equal(line.collectSlackDays, 9);
});

test("a live order is collected on the feeding day itself", () => {
    const result = forecastFor(
        [snake({ lastFed: "2026-10-26", feedingIntervalDays: "7" })],
        [],
        inventory({ mode: "live" })
    );
    const weekly = feeders.buildWeeklyOrder({ forecast: result, days: 7 });

    assert.equal(weekly.lines[0].collectBy, "2026-11-02");
    assert.equal(weekly.lines[0].collectSlackDays, 6);
});

test("the text order can offer a pickup window instead of an appointment", () => {
    const text = feeders.formatWeeklyOrderText(
        { lines: [{ size: "Small Rat", quantity: 9 }], totalQuantity: 9 },
        { supplier: "Rodent Ranch", costText: "$29.25", collectByText: "Tue, Nov 3" }
    );

    assert.equal(
        text,
        [
            "Feeder order for Rodent Ranch",
            "9 x Small Rat",
            "Total: 9 feeders (about $29.25)",
            "Can collect any day up to Tue, Nov 3."
        ].join("\n")
    );
});

test("an order that has already run out asks for the feeders now, not a date", () => {
    const text = feeders.formatWeeklyOrderText(
        { lines: [{ size: "Small Rat", quantity: 3 }], totalQuantity: 3 },
        { collectByText: "", urgentPickup: true }
    );

    assert.equal(
        text,
        "Feeder order\n3 x Small Rat\nTotal: 3 feeders\nNeed these as soon as possible."
    );
});

test("a feeder marked F/T draws from the freezer even when the collection feeds live", () => {
    store.clear();
    feeders.saveSettings({ mode: "live" });
    feeders.setStock("Small Rat", 5, 0);

    // The marker decides how that one snake is fed; the live default does not
    // count the rest of the collection down.
    assert.equal(feeders.consumeFeeder("Small Rat F/T"), true);
    assert.equal(feeders.getInventory()[0].onHand, 4);
    assert.equal(feeders.consumeFeeder("Small Rat"), false);
    assert.equal(feeders.getInventory()[0].onHand, 4);

    // Deleting the record puts the frozen feeder back.
    assert.equal(feeders.restoreFeeder("Small Rat F/T", 1), true);
    assert.equal(feeders.getInventory()[0].onHand, 5);
});

test("the F/T marker is a way of feeding, not part of the feeder's name", () => {
    assert.deepEqual(
        (({ base, kind }) => ({ base, kind }))(feeders.parseFeederSize("Small Rat F/T")),
        { base: "Small Rat", kind: "frozen" }
    );
    assert.deepEqual(
        (({ base, kind }) => ({ base, kind }))(feeders.parseFeederSize("Weaned Rat (f/t)")),
        { base: "Weaned Rat", kind: "frozen" }
    );
    assert.deepEqual(
        (({ base, kind }) => ({ base, kind }))(feeders.parseFeederSize("Small Rat (live)")),
        { base: "Small Rat", kind: "live" }
    );
    assert.equal(feeders.parseFeederSize("F/T").base, "F/T");
    assert.equal(feeders.withFeederMarker("Small Rat F/T", "Medium Rat"), "Medium Rat (F/T)");
    assert.equal(feeders.withFeederMarker("Small Rat", "Medium Rat"), "Medium Rat");
});

test("mixed live and frozen eaters of one size are forecast as two jobs", () => {
    const result = forecastFor(
        [
            snake({ id: "frozen", name: "Frozen eater", feederSize: "Small Rat F/T" }),
            snake({ id: "live", name: "Live eater", feederSize: "Small Rat" })
        ],
        [{ size: "Small Rat", onHand: 3, reorderAt: 0 }],
        inventory({ mode: "live" })
    );
    const frozenLine = result.sizes.find(size => size.kind === "frozen");
    const liveLine = result.sizes.find(size => size.kind === "live");

    assert.ok(frozenLine);
    assert.ok(liveLine);
    assert.equal(frozenLine.need, 5);
    assert.equal(frozenLine.onHand, 3);
    assert.equal(frozenLine.status, "watch");
    // Five meals, no buffer, three already frozen.
    assert.equal(frozenLine.suggestedOrder, 2);
    assert.deepEqual(Array.from(frozenLine.events, event => event.snakeName), [
        "Frozen eater", "Frozen eater", "Frozen eater", "Frozen eater", "Frozen eater"
    ]);

    // The live meals never touch the freezer count: its suggested order is the
    // one snake it needs to buy for, not the freezer re-order.
    assert.equal(liveLine.need, 5);
    assert.equal(liveLine.suggestedOrder, 1);
    assert.deepEqual(Array.from(liveLine.events, event => event.snakeName), [
        "Live eater", "Live eater", "Live eater", "Live eater", "Live eater"
    ]);
    assert.equal(result.totals.frozenFeedings, 5);
    assert.equal(result.totals.liveFeedings, 5);
});

test("a live buy and a freezer re-order can share one weekly order", () => {
    const result = forecastFor(
        [
            snake({ id: "frozen", name: "Frozen eater", feederSize: "Small Rat F/T", lastFed: "2026-10-22" }),
            snake({ id: "live", name: "Live eater", feederSize: "Small Rat", lastFed: "2026-10-26" })
        ],
        [{ size: "Small Rat", onHand: 1, reorderAt: 0 }],
        inventory({ mode: "live" })
    );
    const weekly = feeders.buildWeeklyOrder({ forecast: result, days: 7 });
    const kinds = Array.from(weekly.lines, line => [line.kind, line.size]).sort();

    assert.deepEqual(kinds, [["frozen", "Small Rat"], ["live", "Small Rat"]]);
    assert.equal(feeders.formatWeeklyOrderText(weekly).includes("Small Rat (live)"), true);
});

test("a snoozed feeding is planned from its next slot, not from today", () => {
    const result = forecastFor(
        [
            snake({ id: "snake-1", name: "Snoozed", lastFed: "2026-10-20", feedingSnoozedOn: TODAY })
        ],
        [],
        inventory({ mode: "live" })
    );
    const row = sizeRow(result, "Small Rat");

    // Weekly snake snoozed on 27 Oct: the next meal is 3 Nov, not today.
    assert.equal(row.events[0].date, "2026-11-03");
    assert.equal(row.nextDate, "2026-11-03");
});
