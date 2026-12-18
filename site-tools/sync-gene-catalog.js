// Copy the shared catalog data into the independently hosted storefront.
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const files = {
    "geneCatalog.js": "gene-catalog.js",
    "alleleCatalog.js": "alleleCatalog.js",
    "geneCombinations.js": "geneCombinations.js",
    "geneAliases.js": "geneAliases.js",
    "genes.js": "genes.js"
};

for (const [source, destination] of Object.entries(files)) {
    fs.copyFileSync(path.join(root, source), path.join(root, "soulless-serpents", "js", destination));
}
console.log("Storefront gene catalog data synchronized.");
