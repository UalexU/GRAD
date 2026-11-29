# GradFill + GradTrack

Two pieces that work together, with all your data kept **only in your own browser**:

- **GradFill**: a Chrome / Edge / Brave extension that fills graduate application forms from
  your saved details, **one page at a time, only after you review it**. It never clicks Next or
  Submit or types passwords. It attaches a saved PDF only when you choose and confirm the file for a recognized upload field.
- **GradTrack**: a tracker site (https://harshita-bose.github.io/GRAD/) for deadlines, status,
  fees, documents and recommenders. Its data lives inside the extension, and GradFill logs each page
  it fills there.

## Reviewing a US or European application

Click GradFill on an application page to see which university it recognizes, the instructions it found there, and the required answers still blank. Use the required-answer shortcut to jump to the next field. The panel recognizes 14 US and European university domains and also reads school branding and explicitly labeled destination selectors on shared portals.

For eight universities, **Official admissions guidance** links to a specific program or doctoral registration guide and summarizes selected requirements checked November 29, 2026. Check the linked guide for the full requirements for your program and entry year. The panel reads only the page you open it on.

In Settings, save ECTS credits separately from other credit totals, enter your degree classification and instruction language, and label different CVs or transcripts. When attaching a PDF, choose the version you want. GradFill keeps the original filename for the portal.

## Install the extension (once)

1. Download this repo (Code → Download ZIP) and unzip it.
2. Open `chrome://extensions` (Edge: `edge://extensions`), turn on **Developer mode**.
3. Click **Load unpacked** and choose the `extension` folder.
4. The GradFill settings page opens. Enter your details and press **Save details**.
   The "Doubts about your details" box lists anything that looks off (missing fields, no
   country code, GPA above its scale, passport expiring soon, and so on).
5. Pin the GradFill icon to the toolbar.

## Reorder recommenders and review answers

In Settings → Recommenders, use Move up or Move down, then Save details. The order is used in the recommender picker and for numbered recommender fields.

The review panel shows the record picker first, followed by Needs your attention and Ready to fill. Filled answers and other fields are expandable. Choose Fill selected to enter selected answers, or Done to return to the application.

## Additional profile fields

The Citizenship section can store a primary and second citizenship and an explicit answer to the dual-citizenship question. GradFill asks you to review answers about dual citizenship and the second country, even when the label and other hints agree.

Use the Add button at the end of Education, Work experience, Research experience, Publications or Recommenders to save more entries. Jobs can include responsibilities and accomplishments. Research entries can include a project, institution, supervisor, dates and a description. Education can include a minor. Save details after editing. When a portal has one entry form at a time, use GradFill's entry picker to choose the record you want to fill.

These fields reflect application guidance from [Oxford](https://www.ox.ac.uk/admissions/graduate/application-guide/your-details/about-you), [Stanford](https://gradadmissions.stanford.edu/apply/application-overview), and [WashU](https://physics.washu.edu/what-does-graduate-application-look).

Education, work and research start/end dates accept YYYY-MM or YYYY-MM-DD. Month-only entries fill month/year fields. If the portal needs a day or a full date, add it manually from your records.

## Application answers and local PDFs

Settings can store LinkedIn, formal REU participation, external funding, education codes and earned credits. English proficiency and academic discipline answers are optional and reviewed by default. You can opt in to autofilling a saved No for clearly matched academic discipline questions. Criminal history stays manual. Review school codes, credit units, and waiver eligibility for the particular program.

Under Local application PDFs, choose a CV and any transcripts. Files are capped at 4 MB each and share the browser's extension-storage quota. The local reader looks for explicitly labeled earned totals in text PDFs and can report Lafayette units and their semester-hour equivalent. Verify the units and enter the chosen value under Education. Scanned or unfamiliar transcripts may need manual entry.

Use the recognized upload card in GradFill to choose a local PDF and confirm the destination. The portal may upload it immediately. PDFs are outside profile backups and can be removed from Settings. The local PDF reader uses the bundled PDF.js 6.5.438 legacy build and Apache-2.0 license.

## Updating GradFill without losing your details

Your details and tracker are stored inside the extension. **Clicking "Remove" on
`chrome://extensions` deletes them.** To update:

1. GradFill settings → **Export backup** (just in case).
2. Download the new ZIP and copy the new `extension` folder's files **over your existing
   extension folder**.
3. On `chrome://extensions`, click the reload ↻ button on GradFill.

From version 0.2.0 GradFill always has the same ID (`nkoenhabpebhdkmbhjmfekdilflihipj`), so loading it
from a different folder keeps your data too, as long as you never press Remove.

## Track your schools

Open https://harshita-bose.github.io/GRAD/ and use **+ Add school**. Put the school's
**application portal URL** in each entry (e.g. `https://apply.grad.uci.edu/apply/`). GradFill
uses its hostname to link pages to the right school. If a school's form lives on a different site
(many schools use separate portals per department), open GradFill there, pick the school under
**Application**, and press **Link this site** once.

### Requirements checklist

Each school has an editable checklist. When you add UC Santa Barbara, UChicago or CU Boulder,
it starts from a list researched for that school (others get a generic list), with notes and
source links. Requirements differ by department, so **every starter item is marked "confirm on
program page"** until you tick *confirmed* in Edit. Tick items off straight from the school's card.

## Fill an application page

1. Log in to the portal yourself (or open its registration page) and go to a form page.
2. Click the **GradFill icon**. It immediately fills every field it is **sure** about, and reads each one
   back to check it:
   - **green outline**: filled and checked.
   - **amber outline**: filled, but an important detail (birthdate, citizenship, visa…). Double-check it.
   - **dashed outline**: **not filled**. GradFill has a doubt (uncertain label, inexact dropdown
     option, assumed date format, the field already holds something else…). The panel explains the
     doubt. Tick the row, or edit its value, and press **Fill** to use it. Otherwise fill it yourself.
   - Never filled: passwords, CAPTCHAs, demographics, conduct questions, agreements and certifications,
     payments, and sensitive checkboxes. The panel lists them for you. Some application answers and file fields offer a separate review action.
3. Read the page, then click the site's own **Continue / Next** yourself. Click GradFill again on the
   next page.

Prefer to approve everything before anything is typed? In GradFill settings, turn off
**"Fill the fields GradFill is sure about straight away"**.

**Submit / Pay / Certify / Send buttons are blocked** on any page where GradFill is open. To submit, type the
school's name in the unlock box at the bottom of the panel, then click Submit yourself.

## Try it safely first

The practice portal is built like Slate, the platform UCI and many other schools use. Nothing typed
there is sent anywhere:
- https://harshita-bose.github.io/GRAD/practice/register.html (built like the UCI registration page: email, names, 3-part birthdate, Continue)
- https://harshita-bose.github.io/GRAD/practice/register-b.html (built like the UC Berkeley registration page: dropdowns labelled only Month / Day / Year)
- https://harshita-bose.github.io/GRAD/practice/apply.html (application page with tricky cases)
- https://harshita-bose.github.io/GRAD/practice/tricky.html (different wordings, other formats, type-to-search dropdowns)
- https://harshita-bose.github.io/GRAD/practice/recommender.html (built like Princeton's "Add Recommender" pop-up)
- https://harshita-bose.github.io/GRAD/practice/institution.html (an "Add Institution" pop-up: school search, preset country, 3-part dates, Level of Study, Yes/No boxes)
- https://harshita-bose.github.io/GRAD/practice/publications.html (an "Add Publication" pop-up: type, title, conference, month / year)
- https://harshita-bose.github.io/GRAD/practice/address.html (an "Add Address" pop-up: preset country, one Street box, Region that loads after Country)

## How GradFill reads a question

- **Every clue on the page:** the label, the section heading above it ("Recommender 2" → your
  recommender #2), the page's own autofill hint, and the field's internal name (`fname`,
  `birthdate_m`…). Many wordings are understood: "Given name(s)", "Surname / Family name",
  "E-mail ID", "Mobile no.", "Pincode", "Nationality", "D.O.B."…
- **Your value in the form's format:**
  - **Dates:** any order or separator (DD-MM-YYYY, MM/YY…), or split month / day / year boxes.
  - **Countries:** "India", "IND", "IN" or "Indian".
  - **Phone:** a separate "+91 (India)" code box plus the number alone.
  - **Yes/No:** Y/N.
  - **Female/Male:** F/M.
  - **Degree names:** "B.Tech" → "Bachelor's degree".
- **Questions that depend on earlier answers** (Region after Country, extra questions that appear)
  are filled in follow-up rounds right after, when "fill straight away" is on. A dropdown still on the
  page's own preset (e.g. "United States") is replaced; a choice you made is never overwritten without asking.
- **Lists of entries (education, jobs, research, recommenders, publications)** can be switched from the panel. On a new job or research form with multiple saved entries, choose one before filling. A numbered heading can still identify an entry directly.
- **Publications:** save papers in settings (title, conference / journal, date, type, authors, DOI,
  status). Pick one in the panel and GradFill fills the title, conference title, date and type.
- **"Add Institution" forms** use your post-secondary degree. If exactly one saved education entry is a
  degree (not Class XII / CBSE / high school), GradFill uses it without asking. Level of Study
  ("Undergraduate") and "Did you receive a degree…? Yes/No" are answered from it. A school-search box
  picks your institution from the suggestions, or keeps your typed name if it isn't listed.
- **One "Street" box** gets both address lines (one per line) when the form has no separate line-2 box.
- **Dropdowns, including type-to-search boxes,** are picked automatically when one option clearly
  matches. If two options are equally close, GradFill asks instead.
- **Filled automatically only when the evidence is strong:** a clear label, the page's autofill
  hint, or two clues that agree. Anything else waits for your tick.
- **Recommender pages and pop-ups** ("Add Recommender") are recognised from their title. The panel
  asks **"Which recommender is this page for?"**. Pick one and GradFill fills that person's details.
  Pick another and it replaces them, emptying any box the new person has nothing saved for.
- **Never filled with your details:** questions about someone else (emergency contact, parent,
  guardian, spouse, sponsor).
- **Still wrong somewhere?** Use **"Wrong detail? Choose which of your details goes here"** on that
  row once. GradFill remembers your choice for that site.

## Known limits

- Forms inside iframes are not read yet.
- Your data is per browser. Use **Export backup** in settings to move it, and keep that file private.

## Development

```bash
pip install playwright==1.55.0
node tests/test_labels.js         # how 40+ real-world question wordings are read
python tests/test_extension.py   # loads the extension into Chromium and drives the practice portal
```

## Portfolio site

My research portfolio lives in `docs/portfolio/` and is published at
https://harshita-bose.github.io/GRAD/portfolio/.

To change it, edit `docs/portfolio/index.html` on the default branch (on github.com: open the
file, click the pencil icon, commit). To replace the CV or photo, upload a new file with the same
name (`Harshita_Bose_CV.pdf` or `harshita.jpg`) into `docs/portfolio/`. Every commit to the
default branch redeploys the site within a minute or two; the **Actions** tab shows each deploy.

### Permanent and current addresses

Version 0.8.1 keeps your existing address as Permanent address. Enter your US residence separately under Current / mailing address in Settings, then Save details. Autofill uses the field label and section heading to choose between them. If the address type is unclear, review the suggested field mapping. A missing current address never falls back to your permanent address.
