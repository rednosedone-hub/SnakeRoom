// Feeding recommendations use keeper-defined rules and feeder weight ranges.
(function (root) {
    const KEY = "feedingRuleSettings";
    const RULES = {
        legacy: "Existing weight and sex thresholds",
        routine: "Routine by life stage",
        weight15: "Percentage of body weight",
        smallRat: "Small Rat",
        mediumRat: "Medium Rat"
    };
    const DEFAULTS = { defaultRule: "legacy", weightPercent: 15, ranges: [] };
    const SUPPLIER_RANGES = [
        { size: "Rat Fuzzy", min: 13, max: 19 },
        { size: "Rat Pup", min: 20, max: 29 },
        { size: "Weaned Rat", min: 30, max: 49 },
        { size: "Small Rat", min: 50, max: 78 },
        { size: "Small+ Rat", min: 79, max: 89 },
        { size: "Medium Rat", min: 90, max: 139 }
    ];

    function readSettings() {
        try {
            const saved = JSON.parse(root.localStorage.getItem(KEY) || "{}");
            const ranges = Array.isArray(saved.ranges) && (saved.ranges.length || saved.rangesConfigured)
                ? saved.ranges : SUPPLIER_RANGES.map(range => ({ ...range }));
            return {
                defaultRule: Object.hasOwn(getRuleOptions({ ranges }), saved.defaultRule) ? saved.defaultRule : DEFAULTS.defaultRule,
                weightPercent: Number(saved.weightPercent) > 0 && Number(saved.weightPercent) <= 100
                    ? Number(saved.weightPercent) : DEFAULTS.weightPercent,
                ranges
            };
        } catch {
            return { ...DEFAULTS, ranges: SUPPLIER_RANGES.map(range => ({ ...range })) };
        }
    }

    function saveSettings(settings) {
        let previous = {};
        try { previous = JSON.parse(root.localStorage.getItem(KEY) || "{}") || {}; } catch {}
        root.localStorage.setItem(KEY, JSON.stringify({ ...previous, ...settings }));
    }

    function getConfiguredSizes(settings = readSettings()) {
        const sizes = new Map();
        for (const range of settings.ranges || []) {
            const size = String(range?.size || "").trim();
            if (size && !sizes.has(size.toLowerCase())) sizes.set(size.toLowerCase(), size);
        }
        return [...sizes.values()];
    }

    function getRuleOptions(settings) {
        const options = { ...RULES };
        for (const size of getConfiguredSizes(settings)) {
            if (size !== RULES.smallRat && size !== RULES.mediumRat) options["fixed:" + size] = size;
        }
        return options;
    }

    function validateRanges(ranges) {
        const errors = [];
        const valid = [];
        (Array.isArray(ranges) ? ranges : []).forEach(range => {
            const size = String(range.size || "").trim();
            const min = Number(range.min);
            const max = Number(range.max);
            if (!size || !Number.isFinite(min) || !Number.isFinite(max) || min <= 0 || max < min) {
                errors.push("Each range needs a size and positive minimum and maximum weights.");
                return;
            }
            if (valid.some(other => min <= other.max && max >= other.min)) {
                errors.push(`${size} overlaps another weight range.`);
            }
            if (valid.some(other => other.size.toLowerCase() === size.toLowerCase())) {
                errors.push(`${size} already has a weight range. Use one range per size.`);
            }
            valid.push({ size, min, max });
        });
        return errors;
    }

    function recommend(snake, settings = readSettings(), legacy = root?.getSuggestedFeederSize) {
        const selected = snake.feedingRule && snake.feedingRule !== "inherit"
            ? snake.feedingRule : settings.defaultRule;
        const options = getRuleOptions(settings);
        let rule = Object.hasOwn(options, selected) ? selected : "legacy";
        if (rule === "routine") {
            const status = String(snake.status || "").trim().toLowerCase();
            rule = status === "hatchling" || status === "juvenile" ? "weight15"
                : status === "breeder" ? "mediumRat" : "smallRat";
        }
        if (rule === "legacy") {
            return { rule, size: legacy ? legacy(snake.weight, snake.sex) : "", targetGrams: null };
        }
        if (rule === "smallRat" || rule === "mediumRat") {
            return { rule, size: RULES[rule], targetGrams: null };
        }
        if (rule.startsWith("fixed:")) return { rule, size: options[rule], targetGrams: null };
        const weight = Number(snake.weight);
        const percent = Number(settings.weightPercent) > 0 && Number(settings.weightPercent) <= 100
            ? Number(settings.weightPercent) : 15;
        if (!Number.isFinite(weight) || weight <= 0) return { rule, size: "", targetGrams: null };
        const targetGrams = Math.round(weight * percent / 100 * 10) / 10;
        const matchingGrams = Math.round(targetGrams);
        const matches = (settings.ranges || []).filter(range =>
            range && String(range.size || "").trim() && Number(range.min) > 0
            && matchingGrams >= Number(range.min) && matchingGrams <= Number(range.max));
        return { rule, size: matches.length === 1 ? String(matches[0].size).trim() : "", targetGrams };
    }

    function describe(result) {
        const target = result.targetGrams === null ? "" : `${result.targetGrams} g target · `;
        return target + (result.size || (result.rule === "weight15"
            ? "Enter a body weight and a matching feeder weight range"
            : "Enter a body weight"));
    }

    const api = { RULES, SUPPLIER_RANGES, readSettings, saveSettings, getConfiguredSizes, getRuleOptions, validateRanges, recommend, describe };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    if (root) root.FeedingRules = api;
})(typeof window !== "undefined" ? window : null);
