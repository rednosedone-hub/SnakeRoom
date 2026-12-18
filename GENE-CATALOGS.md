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

Run `node --test tests/gene-catalog-files.test.js tests/allelic-validation.test.js`
after edits. Run `node site-tools/sync-gene-catalog.js` to copy the shared
catalog and lookup code to the independently hosted storefront.
