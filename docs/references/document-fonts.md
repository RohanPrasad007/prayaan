# Generated document fonts

The API bundles fonts locally. PDF rendering makes no font-service request.
Existing `NotoSans.ttf` supports Latin and Devanagari. Kannada uses the additional
`NotoSansKannada.ttf` fallback, selected per grapheme. Adjacent runs use their
actual font metrics and shaping; source names, addresses and references stay
original. A record outside bundled glyph coverage returns
`DOCUMENT_FONT_UNSUPPORTED` rather than silently replacing characters.

The Kannada font comes from the official [Google Fonts Kannada family](https://github.com/google/fonts/tree/97b86ff6f36da243cc5de16185f9e82eebec2970/ofl/notosanskannada).

- Upstream revision: `97b86ff6f36da243cc5de16185f9e82eebec2970`.
- Upstream file: `NotoSansKannada[wdth,wght].ttf`.
- SHA-256: `cca4f3b3a8cb12fb261f1b43baf5d2f7f59d90fe123d41f0065ed3a183997ec9`.
- Size: 641,372 bytes.
- License: SIL Open Font License, retained beside the font as
  `apps/api/assets/fonts/NotoSansKannada-OFL.txt`.

The build copies both font files and their license notices into API assets.
Kannada is embedded only when the selected labels or original source records
need it. Generated PDF labels and HTML invoice labels follow the export request
language. This does not change immutable invoice or delivery-proof snapshots,
their recorded versions, or the canonical document-packet revision.

Automated glyph coverage and PDF metadata tests do not establish fluent review,
screen-reader acceptance or visual approval of every exported document.

The consolidated writer applies shaped glyph advances and offsets explicitly.
The first rendered review exposed incorrect Indic positioning even though glyph
coverage passed; the corrected invoice/proof artifacts in all three locales were
rendered again. A regression checks saved PDF text matrices against real font
shaping positions. Complete source snapshots and long-invoice performance remain
tested separately; this visual check is not fluent-language acceptance.
