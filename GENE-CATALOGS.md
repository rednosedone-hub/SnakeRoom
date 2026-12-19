# Maintaining gene catalogs

| File | Edit here for |
| --- | --- |
| `geneCatalog.js` | Individual gene names, inheritance types, super names and health notes |
| `alleleCatalog.js` | Locus IDs and their member genes |
| `geneCombinations.js` | Named outcomes, lethal and severe-wobble pairs, and optional combination evidence |
| `geneAliases.js` | Alternate names and shortcuts |
| `genes.js` | Lookup, parsing, display and validation logic |

Add a gene to `geneCatalog.js` first, then list its canonical name in the
appropriate group in `alleleCatalog.js` when the relationship is supported.
Group records can include `status`, `source` and `reviewed` notes. Existing
groups are marked `legacy` because this split did not verify their evidence.

For a named combination, add its sorted gene-name key to `comboNames` in
`geneCombinations.js`. Record the reference in `combinationEvidence` if
available. Group membership alone does not establish a named ALS outcome.
Evidence fields are documentation and do not currently gate calculator or
form behavior.

After edits, run `node site-tools/sync-gene-catalog.js` to copy the shared
catalog and lookup code to the independently hosted storefront. Then run
`npm run catalog:check` and `npm test`. The checks cover references, duplicate
keys, storefront copies and segregation of every pair in each catalog group.

Use canonical gene names in allele groups and combination keys. Add former
names to `geneAliases.js` when renaming a gene. The
`site-tools/catalog-review.json` file tracks unresolved names, selected
expected group memberships and naming questions. Resolve these as evidence
becomes available. Unknown names in this file produce review notes, and new
unknown names fail the check.

Add a `status` and `source` to each `combinationEvidence` entry, with a
`reviewed` date when available. Leave evidence absent when no reference is
available. Bump the affected script versions in HTML when publishing changes
so browsers load the updated catalogs.
