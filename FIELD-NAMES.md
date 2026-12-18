# Snake record fields

| Field | Meaning |
| --- | --- |
| `id` | Internal stable record identifier. Preserve it when editing or migrating. |
| `ID` | Keeper's collection code, such as `SS-038`. |
| `genes` | Genetic makeup, stored as gene records. |
| `morph` | Legacy field. Older records may contain a collection code or a morph label here. Do not use it for new collection codes. |

The shared loader copies a code-shaped legacy `morph` into `ID` when `ID`
is missing. It keeps the original value and never replaces an existing `ID`.
Codes without a hyphen and digit require manual review. New form and hatchling
records write the collection code to `ID` only. Editing a record removes
`morph` when it duplicates the collection code.

Supabase snapshots contain these fields inside JSON. Older snapshots remain
readable through the local loader; no database column rename is required.
