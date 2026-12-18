# Stylesheets

- `style.css` contains shared colors, fonts, controls, layouts and styles used across pages.
- `feeding-session.css` contains the feeding session table, mobile cards and feeding holds.
- `feeding-sheet.css` contains the feeding-day sheet and its print layout.

Load shared styles first, followed by the relevant page and component styles.
When moving rules out of `style.css`, check other pages for the same classes
and keep shared rules in the shared file. Update the stylesheet version in the
affected page when changing its styles.
