// Validate the source catalogs and the independently hosted storefront copies.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const copies = {
    "geneCatalog.js": "gene-catalog.js",
    "alleleCatalog.js": "alleleCatalog.js",
    "geneCombinations.js": "geneCombinations.js",
    "geneAliases.js": "geneAliases.js",
    "genes.js": "genes.js"
};
const read = file => fs.readFileSync(path.join(root, file), "utf8").replace(/\r\n/g, "\n");
const keyFor = parts => parts.slice().sort((a, b) => a.localeCompare(b)).join(",");

function validateCatalog() {
    const errors = [];
    const warnings = [];
    const context = { window: {} };
    vm.createContext(context);
    for (const file of ["geneCatalog.js", "alleleCatalog.js", "geneCombinations.js", "geneAliases.js"]) {
        vm.runInContext(read(file), context, { filename: file });
    }
    const catalog = context.window.SnakeGeneCatalog;
    const genes = catalog.geneCatalog;
    const known = new Set(Object.keys(genes));
    for (const [name, gene] of Object.entries(genes)) {
        if (gene.superName) known.add(gene.superName);
        else if (gene.type === "codominant" && !gene.lethalSuper) known.add("Super " + name);
    }
    const seenMembers = new Set();
    for (const [group, entry] of Object.entries(catalog.alleleCatalog)) {
        for (const name of entry.members) {
            if (!genes[name]) errors.push(`${group}: unknown allele ${name}`);
            if (seenMembers.has(name)) errors.push(`${name}: duplicate allele membership`);
            seenMembers.add(name);
        }
    }
    for (const [alias, target] of Object.entries(catalog.aliasCatalog)) {
        if (!genes[target]) errors.push(`${alias}: unknown alias target ${target}`);
    }
    const review = JSON.parse(read("site-tools/catalog-review.json"));
    for (const [name, group] of Object.entries(review.expectedGroups || {})) {
        if (!catalog.alleleCatalog[group]?.members.includes(name)) {
            errors.push(`${name}: expected membership in ${group}`);
        }
    }
    const seenCombinations = new Map();
    for (const [key, label] of Object.entries(catalog.comboNames)) {
        const parts = key.split(",").map(part => part.trim());
        const normalized = keyFor(parts);
        if (seenCombinations.has(normalized)) errors.push(`Duplicate combination: ${key}`);
        seenCombinations.set(normalized, label);
        for (const part of parts) {
            if (known.has(part)) continue;
            if (review.unresolvedNames[part]) warnings.push(`${key}: ${part} needs review`);
            else errors.push(`${key}: unknown name ${part}`);
        }
    }
    for (const [key, evidence] of Object.entries(catalog.combinationEvidence || {})) {
        if (!seenCombinations.has(keyFor(key.split(",")))) {
            errors.push(`Evidence references unknown combination: ${key}`);
        }
        if (!evidence.status || !evidence.source) {
            errors.push(`Evidence needs status and source: ${key}`);
        }
    }
    for (const table of ["lethalCombos", "severeWobbleCombos"]) {
        for (const key of Object.keys(catalog[table])) {
            const parts = key.split(",").map(part => part.trim());
            if (parts.length !== 2 || parts.some(name => !genes[name])) {
                errors.push(`${table}: invalid allele pair ${key}`);
            }
        }
    }
    // Object literals discard repeated keys at runtime, so inspect their source too.
    for (const [file, tables] of [
        ["geneCatalog.js", ["geneCatalog"]],
        ["geneAliases.js", ["geneAliases"]],
        ["geneCombinations.js", ["comboNames", "lethalCombos", "severeWobbleCombos"]]
    ]) {
        const source = read(file);
        for (const table of tables) {
            const match = new RegExp("const " + table + " = \\{([\\s\\S]*?)\\n\\};").exec(source);
            if (!match) { errors.push(`Cannot inspect ${table}`); continue; }
            const keys = new Set();
            for (const line of match[1].split("\n")) {
                const entry = /^\s*"([^"]+)"\s*:/.exec(line);
                if (!entry) continue;
                if (keys.has(entry[1])) errors.push(`${table}: repeated key ${entry[1]}`);
                keys.add(entry[1]);
            }
        }
    }
    for (const [source, destination] of Object.entries(copies)) {
        if (read(source) !== read("soulless-serpents/js/" + destination)) {
            errors.push(`Storefront copy out of date: ${destination}`);
        }
    }
    return { errors, warnings };
}

if (require.main === module) {
    const { errors, warnings } = validateCatalog();
    warnings.forEach(message => console.warn("Review:", message));
    errors.forEach(message => console.error("Error:", message));
    console.log(`Catalog check: ${errors.length} errors, ${warnings.length} review notes.`);
    if (errors.length) process.exitCode = 1;
}

module.exports = { validateCatalog };
