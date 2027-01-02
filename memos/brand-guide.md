# Brand guide: Diana Jensen Consulting and the CalFresh Data Explorer

This is the visual and writing system used for the CalFresh Data Explorer and for the procedural-denial memorandum. Hand this file to another agent before it designs a page, a chart, a memo, or a slide for this work.

Two surfaces share one palette. They do not share one type treatment.

- **Diana Jensen Consulting** is the practice brand. Source of truth for its tokens is `src/index.css` in the private `djconsults-website` repository. Body type is Avenir. Headings and the lockup use Montserrat.
- **CalFresh Data Explorer** is the public dashboard. It uses the same hex colors. Body type is the system UI stack. Montserrat is reserved for the site wordmark. The standing visual rules live in `.cursor/rules/ui-design.mdc`, `TODO.md`, and the README section “Frontend Implementation Notes.”

When a new memo, brief, or one-off chart is for Diana to share under her name, use the consulting treatment: Avenir, Montserrat headings, the DJ lockup, and the colors below. When the work is a dashboard view, follow the explorer rules and do not restyle the rest of the site to look like the consulting site.

The memorandum that applied this system is `memos/procedural-denial-rates.html` and `memos/procedural-denial-rates.docx`, on the `excel-downloads` branch. It is not on `main`, and it is not linked from the explorer navigation.

## Color

Use these hex values. The website stores the same colors as HSL. Do not invent a second palette.

| Role | Hex | HSL on the website | Use |
|---|---|---|---|
| Dark blue, primary | `#2C5985` | `210 47% 32%` | Headings, lockup name, all-applications series, CFAP band, no-loss band, X-Large county size |
| Light blue, teal, secondary | `#4BA5BA` | `190 39% 51%` | Accent, links, approved outcomes, SSI series, late-with-loss, an increase on the county map |
| Orange, accent | `#FB7906` | `25 96% 51%` | Procedural denial on Applications. On Churn, a reapplication after a missed report. Also All Participants, discontinuances, and the memorandum kicker |
| Purple, tertiary | `#BA5D81` | `334 32% 54%` | Consulting tertiary. Do not substitute it for the chart purples below |
| Muted text | `#6A6A6A` | website muted foreground `0 0% 42%` | Captions, secondary labels, ineligible denials |
| Foreground | `#13283A` | `211 50% 15%` | Memo body text. Dashboard body text is `#1F2430` |
| Border | about `#D5DEE6` | website `214.3 31.8% 91.4%`; memo `210 20% 88%` | Hairlines and card edges |
| Page | `#FAFAFA` | | Page behind the white sheet or cards |
| White | `#FFFFFF` | | Cards, sheet, plot background |
| Callout fill | `#F7FBFB` | | Teal-rule callout background |
| Highlight row | `#E7F4F6` | | Los Angeles row, and any row that should read as the highlighted case |
| Stem, gray-blue | `#C4D6E4` | | Lollipop stems, pended applications |
| Grid | `#ECECEC` | | Chart gridlines |
| Hairline | `#E2E4E9` | | Dashboard rules and axis lines |
| Withdrawn | `#C0C0C0` | | Withdrawn applications; “no return” on Churn |
| Lumped denied | `#A89890` | | A Denied band with no ineligible/procedural split. Never use procedural orange for that band |
| Other, warm | `#C4B8A8` | | Small “other” remainder on some mixes |
| Increase / decrease | `#4BA5BA` / `#B5533F` | | County percent-change bars and the participation map |
| Days, all applications | `#5B4B8A` | | Average days to process. Do not reuse the compare palette here |
| Days, SSI | `#C17B5C` | | SSI days to process. A county SSI line is dashed |
| Processed late, one place | `#1F2430` and `#5B7C99` | | After 30 days is the near-black line. After 3 days (expedited) is the gray-blue line. Both solid when one place is shown |
| Size groups | `#2C5985` `#5B4B8A` `#2E6F62` `#8B5E3C` | | X-Large, Large, Medium, Small |
| SSI percent text | `#1B6574` | | Small SSI percentages on white. Raw `#4BA5BA` on white is about 2.85:1 and must not be small text. Dots, stems, and bars stay `#4BA5BA` |

Orange means different things on different pages. On Applications it is a procedural denial. On Churn it is a new application after a missed recertification or SAR 7. Do not reuse that orange for a lumped Denied band, and do not use it on the Who applied chart.

### Chart meaning that must stay stable

Application outcomes, bottom to top: Approved `#4BA5BA`, Withdrawn `#C0C0C0`, Denied — ineligible `#6A6A6A`, Procedurally Denied `#FB7906`. Stacked mixes use straight segments (`tension: 0`). Fill each band to the previous slice, not to the origin.

Caseload movement, bottom to top: Approved `#4BA5BA`, Other approvals `#2E6F62`, Reinstated `#6BA3C4`, ICT in `#8B9AAB`, Discontinuances `#FB7906` drawn below zero.

Churn, recertification and SAR 7 outcomes, bottom to top: No loss of benefits `#2C5985`, Late with loss `#4BA5BA`, Ineligible `#6A6A6A`, No renewal and no return within 4 months `#C0C0C0`, Reapplications `#FB7906`. Reapplication outcomes use Eligible `#FB7906` and Ineligible `#F4A261`. Who applied uses New / not recently on `#3D6B4F`, Other Recently On `#8A9A6B`, Recent SAR 7 Due `#6B3D5A`, Recent Recert Due `#A56B7D`.

Participation: All Participants and federal SNAP `#FB7906`. CFAP `#2C5985`, stacked on the federal band so the total height stays the umbrella total. SNB `#6B3D5A`, TNB `#C17B5C`. Unemployment `#3D6B4F`.

County lines that compare places use this sequence, and only when the series has no fixed meaning: `#1F2430`, `#E69F00`, `#009E73`, `#CC79A7`, `#56B4E9`, `#D55E00`, `#0072B2`, `#6A3D9A`, `#B15928`, `#66A61E`, `#E7298A`, `#A6761D`. A statewide comparison line is `#4A6678`, dashed. A group aggregate on Application Outcomes is black `#111`, dashed. On Participation the aggregate is `#555`, dashed.

## Type

Consulting and memos:

- Body: `Avenir, -apple-system, BlinkMacSystemFont, sans-serif`. Memo body is 16.5px, line-height 1.6, color `#13283A`.
- Headings, lockup, card labels, card numbers, table headers, figure titles: Montserrat. Load weights 400, 600, and 800 from Google Fonts when the file is HTML.
- `h1`: Montserrat 800, 32px, color `#2C5985`, letter-spacing `-0.02em`. On a narrow screen, 26px.
- `h2`: Montserrat 800, 22px, color `#2C5985`. A 48px by 3px teal rule sits under the heading.
- Kicker such as MEMORANDUM: Montserrat 600, 12px, letter-spacing `0.16em`, uppercase, orange `#FB7906`.
- Card number: Montserrat 800, 40px, `#2C5985`, tabular figures. Card label: Montserrat 600, 11px, uppercase, letter-spacing `0.08em`, muted.
- Table header: Montserrat 600, 11px, uppercase, letter-spacing `0.06em`, muted, with a 2px navy rule under the header row.
- Do not set memo body copy in Montserrat.

Explorer:

- Body: `-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif`.
- Wordmark only: Montserrat. **CalFresh** is extra-bold navy, about 36px. **DATA EXPLORER** sits under it in Montserrat regular, tracked, teal `#4BA5BA`. Do not restyle the rest of the dashboard in Montserrat.
- Diana’s handwriting (`assets/fonts/DianaHandwriting-Regular.ttf`) is only for the doodle callout in the header. Do not use it for charts, memos, or body copy.

If Avenir or Montserrat is missing, the fallback is the system sans. Say so when a preview was rendered on a machine that does not have those fonts. Do not substitute a decorative face.

## Logo and lockup

The mark is `assets/dj-logo.png`: a navy D and a teal J on a light ground.

On a memo, the lockup is the mark plus two lines: **DIANA JENSEN** in Montserrat 800, uppercase, tracked, navy; **CONSULTING** under it in Montserrat 400, uppercase, more widely tracked, teal. The lockup links to `https://www.djconsults.com`. Do not print the URL on the lockup. The date sits opposite the lockup, muted, and is the date of the memo.

On the explorer, the same small mark and the two-line name sit at the top of every view, linking to the same site. Keep it small. The site title **CalFresh Data Explorer** is centered in that header row. View headings are the view name only: Participation Trends, Applications, Churn, Quality Control.

Footer credit, quiet, after the notes: **Designed by Diana Jensen, built with help from Cursor.** Then **djconsults.com**. Then **More public resources** (`https://djconsults.com/resources`). No Cursor logo.

## Memo layout

A memo is a single white sheet on the `#FAFAFA` page, max width about 880px, padding about 36px 44px, radius a little over `0.5rem`, a light shadow. Under 720px the sheet goes full width, the cards stack, and the date moves under the lockup.

Order:

1. Lockup and date, with a 3px teal rule under the masthead.
2. Orange kicker, navy title, and a short dek that states the finding.
3. Sections. Each `h2` is a finding, not a label such as “Results.”
4. Big-number cards in a pair. One card carries a teal top rule, the other navy or grey, depending on the measure. The number is the rounded figure. The note under it says what it was rounded from, and the comparison.
5. A callout with a 4px teal left rule and the `#F7FBFB` fill, for the one sentence a reader should not miss.
6. The chart, with a Montserrat title, a muted subtitle, and an HTML legend. Do not use a Chart.js legend box.
7. A table of the exact counts behind the rounded cards. The highlighted place is the `#E7F4F6` row, bold navy. A total row is bold, with a 2px navy rule above it. The first column is left-aligned. Numbers are right-aligned, tabular. A count under a percent sits on its own muted line.
8. Notes, then the source line and `djconsults.com`.

Captions sit under tables, muted, and name the window and what the counts are. Plot titles start at the left edge of the data, not over the axis labels.

Print hides nothing essential. The memo is the document. Do not add a dashboard navigation bar to it.

## Charts

These rules come from the explorer and were applied to the memorandum charts.

- Every vertical axis starts at zero.
- Light grid `#ECECEC`. No chart border. No markers on lines unless a published-month dot is the point.
- Straight lines and straight stack edges. A one-month jump must not curve into the neighboring month.
- HTML legend with a small swatch, not a boxed chart legend. A dashed reference line uses a dashed swatch.
- Label bands on the canvas when the chart is a stacked mix. Skip a second color legend when the bands are already labeled.
- Hover values sit in an HTML box above the plot, not in a canvas tooltip, and not on top of the marks.
- Counts that sit on a teal bar are navy or grey, outside the bar. Do not set white type on `#4BA5BA`.
- A highlighted county gets a `#E7F4F6` band, larger dots, and a Montserrat bold navy name.
- A lollipop that compares two rates puts the SSI dot in teal and the all-applications dot in navy, joined by a `#C4D6E4` stem. Dashed vertical lines mark the rest-of-state rate, teal for SSI and navy for all applications.
- A bar that splits a shift into approvals and ineligible findings uses teal for approvals and `#6A6A6A` for ineligible. The counts sit to the right of the bar.
- Sort a county chart by the rate the title names. Say the sort in the subtitle.
- Name the place, the population, and the months in the title or the line under it, so a screenshot still identifies the chart.
- Missing data is a gap. Do not draw a missing month as zero, and do not impute a starred small cell as 5 when the rule for that series says to leave it blank.
- Percent labels use one decimal when the memo tables do. Counts use thousands separators.

The memorandum lollipop covers counties with at least eight usable SSI months and 400 SSI dispositions. The dashed lines are the rest of California, including counties too small to plot.

## Writing

Write in plain sentences. Lead with the finding. Put the recipe, the column name, and the caveat in a note, not in the paragraph above the chart, except where the page itself is the explanation: the Churn explainer, the procedural-denial impact sentence, and the Quality Control note on what the error rates mean.

User-facing source names:

- Say **CDSS Data Dashboard Monthly tab**, not the internal sheet name.
- After CF296, cite ACL 22-85. After CF18, cite ACL 18-117.
- SSI in this work means households with at least some SSI income, not SSI-only households, unless the sentence says SSI-only.
- A starred cell is missing. It is not zero.

Numbers in the memorandum were rounded in the cards and left exact in the tables. Keep that split. If a later edit changes a sentence, change the HTML and the Word file together. Diana’s edited Word file is the wording to keep.

Do not name a person, phone number, or case number from a public appointment letter. Describe the letter without that detail.

## Word files

A Word version of a memo uses letter size, about 0.7 inch side margins, Avenir for body and Montserrat for headings, and the same colors. Embed the chart as an image exported from the memo SVG, so the dots, dashed lines, and highlight match the page. The logo sits beside the lockup with a gap; it must not overlap the name. A chart that is too tall to sit under the cards should be narrowed only enough to fit, and only if the labels stay readable.

## What to leave alone

- Do not add the memorandum to the explorer navigation.
- Do not put consulting gradients, diagonal cuts, or marketing shadows on a chart or a memo. The website stylesheet has those flourishes. The data work does not use them.
- Do not recolor a series because a new chart needs “another blue.” Meaning comes first. The compare palette is only for unnamed place lines.
- Do not start an axis above zero to dramatize a gap.
- Do not use orange for a denial that has no procedural split.
- Do not treat `#4BA5BA` as a text color at caption size.
- Do not restyle the explorer body in Avenir or Montserrat. Those faces are for the consulting site, the wordmark, and memos.

## Where the rules live

| What | Where |
|---|---|
| Consulting tokens and fonts | `djconsults-website` `src/index.css` |
| Explorer color variables | `index.html`, and the same variables on the other view pages |
| Outcome, churn, and days colors | `data.js` (`COLOR_APPROVED` and the stacks), `outcomes.html`, `churn.html` |
| Standing explorer layout, hover, and download rules | `.cursor/rules/ui-design.mdc` |
| SSI month rule and the six-month stay | `DATA_DICTIONARY.md`, “SSI application outcomes (Master_Monthly)” and “Impact Estimator Methodology” |
| The memorandum that uses this guide | `memos/procedural-denial-rates.html` and `memos/procedural-denial-rates.docx` on `excel-downloads` |
| Logo | `assets/dj-logo.png` |
