"""End-to-end: load the real extension into Chromium and drive the tracker + practice portal.

Run:  python tests/test_extension.py   (set GF_CHROMIUM to a full Chromium binary if needed)
The test copy of the extension adds host access to the local test server only, because a
test cannot click the toolbar icon (which is what grants activeTab in real use).
"""
import functools
import http.server
import json
import os
import re
import pathlib
import shutil
import sys
import tempfile
import threading

from playwright.sync_api import expect, sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]

PROFILE = {
    "personal": {"first_name": "Test", "last_name": "Applicant", "middle_name": "", "date_of_birth": "2003-05-17"},
    "contact": {"email": "test@example.com", "phone": "+91 9800000000"},
    "address": {"line1": "1 Main Rd", "line2": "", "city": "Delhi", "state": "Delhi", "postal_code": "110042", "country": "India"},
    "citizenship": {"country_of_citizenship": "India", "us_citizen": "No"},
    "education": [{"institution": "Delhi Technological University", "major": "Engineering Physics", "degree": "B.Tech",
                   "city": "Delhi", "state": "Delhi", "country": "India",
                   "start_date": "2023-08-01", "end_date": "2027-05-31", "gpa": "8.75", "gpa_scale": "10"},
                  {"institution": "Delhi Public School", "degree": "Class XII (CBSE)", "end_date": "2023-05-31"}, {}],
    "employment": [{}, {}, {}],
    "publications": [{"title": "Low-loss silicon nitride waveguides", "venue": "CLEO 2025", "date": "2025-05-12",
                      "type": "Conference paper", "authors": "H. Bose, S. Das"},
                     {"title": "Inverse-designed grating couplers", "venue": "Optics Letters", "date": "2026-02-01",
                      "type": "Journal article", "authors": "H. Bose"}, {}, {}, {}, {}],
    "recommenders": [{"prefix": "Dr.", "first_name": "Asha", "last_name": "Rao", "email": "asha@dtu.ac.in", "title": "Professor",
                      "institution": "Delhi Technological University", "phone": "+91 98991 30814", "relationship": "Thesis supervisor"},
                     {"first_name": "Tim", "last_name": "Schroeder", "title": "Professor",
                      "institution": "Humboldt University of Berlin", "city": "Berlin", "country": "Germany",
                      "postal_code": "10117"}, {}, {}],
    "tests": {},
}


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT / "docs")))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_port}"


def test_copy(base):
    d = pathlib.Path(tempfile.mkdtemp()) / "ext"
    shutil.copytree(ROOT / "extension", d)
    m = json.loads((d / "manifest.json").read_text())
    m["host_permissions"] = [base + "/*"]
    m["content_scripts"][0]["matches"].append(base + "/*")
    (d / "manifest.json").write_text(json.dumps(m))
    return d


def panel(page):
    return page.locator("#gradfill-host .panel")


def card(page, text):
    result = panel(page).locator(".card").filter(has=page.locator(".lbl", has_text=text)).first
    result.evaluate("(node) => { for (let p = node.parentElement; p; p = p.parentElement) if (p.tagName === 'DETAILS') p.open = true; }")
    for details in result.locator("details.soft").all():
        details.locator("summary").click()
    return result


def open_gradfill(sw):
    sw.evaluate("""async () => {
        const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
        await openPanel(tab.id);  // the extension's own click handler, same files as a real click
    }""")


def main():
    srv, base = serve()
    ext = test_copy(base)
    with sync_playwright() as p:
        ctx = p.chromium.launch_persistent_context(
            tempfile.mkdtemp(), headless=True, executable_path=os.environ.get("GF_CHROMIUM") or None,
            args=[f"--disable-extensions-except={ext}", f"--load-extension={ext}"])
        sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event("serviceworker")
        # the manifest key pins the ID, so data survives loading GradFill from a different folder
        assert sw.url.startswith("chrome-extension://nkoenhabpebhdkmbhjmfekdilflihipj/"), sw.url
        # the settings page opens itself on first install; wait for it, then work in a fresh tab
        settings = next((pg for pg in ctx.pages if "options.html" in pg.url), None)
        if not settings:  # it may take over the initial blank tab instead of opening a new one
            settings = ctx.pages[0]
            settings.wait_for_url("**/options.html")
        expect(settings.locator("#sec-personal")).to_be_visible()
        # restoring a backup made by an older GradFill (no recommender address, old tracker format)
        expect(settings.locator("#restore")).to_be_visible()
        old = {"gradfill": 1, "profile": {"personal": {"first_name": "Restored", "last_name": "Person"},
                                          "recommenders": [{"first_name": "Old", "email": "old@x.edu"}]},
               "tracker": {"applications": [{"id": "u1", "school": "UCI", "docs": {"sop": "Done"}}]}}
        old_file = pathlib.Path(tempfile.mkdtemp()) / "gradfill-backup-old.json"
        old_file.write_text(json.dumps(old))
        settings.once("dialog", lambda d: d.accept())
        settings.set_input_files("#import", str(old_file))
        expect(settings.locator("#status")).to_contain_text("Backup restored")
        citizenship = settings.locator("#sec-citizenship")
        citizenship.locator('[data-k="dual_citizenship"]').select_option("Yes")
        citizenship.locator('[data-k="second_country_of_citizenship"]').fill("Spain")
        employment = settings.locator("#sec-employment")
        employment.get_by_role("button", name="Add work experience").click()
        fourth_job = employment.locator(".entry").nth(3)
        fourth_job.locator('[data-k="employer"]').fill("Fourth employer")
        fourth_job.locator('[data-k="start_date"]').fill("2026-02-30")
        settings.locator("#save").click()
        expect(fourth_job.locator('[data-k="start_date"]')).to_have_attribute("aria-invalid", "true")
        fourth_job.locator('[data-k="start_date"]').fill("2026-08")
        fourth_job.locator('[data-k="description"]').fill("Built a research prototype.")
        research = settings.locator("#sec-research")
        research.get_by_role("button", name="Add research experience").click()
        research.locator(".entry").nth(1).locator('[data-k="project"]').fill("Second project")
        settings.locator("#save").click()
        expect(settings.locator("#status")).to_contain_text("Saved")
        settings.reload()
        expect(citizenship.locator('[data-k="second_country_of_citizenship"]')).to_have_value("Spain")
        assert settings.evaluate("""() => {
            const tracker = {applications: []};
            const partial = readBackup({gradfill: 1, tracker});
            if (partial.tracker !== tracker || 'profile' in partial) return false;
            try { readBackup({gradfill: 1, profile: {education: 'invalid'}}); }
            catch { return true; }
            return false;
        }""")
        expect(fourth_job.locator('[data-k="employer"]')).to_have_value("Fourth employer")
        expect(fourth_job.locator('[data-k="start_date"]')).to_have_value("2026-08")
        expect(fourth_job.locator('[data-k="description"]')).to_have_value("Built a research prototype.")
        expect(research.locator(".entry").nth(1).locator('[data-k="project"]')).to_have_value("Second project")
        expect(settings.locator("#restore")).to_be_hidden()
        back = sw.evaluate("async () => chrome.storage.local.get(['profile', 'tracker'])")
        assert back["profile"]["personal"]["first_name"] == "Restored"
        assert back["profile"]["recommenders"][0]["first_name"] == "Old" and back["profile"]["recommenders"][0]["country"] == ""
        assert len(back["profile"]["recommenders"]) == 4 and back["tracker"]["applications"][0]["school"] == "UCI"
        assert len(back["profile"]["publications"]) == 6  # new section added empty; nothing else touched
        expect(settings.locator("#sec-personal [data-k=first_name]")).to_have_value("Restored")
        settings.fill('#sec-personal [data-k=first_name]', "Typed")
        settings.fill('#sec-contact [data-k=phone]', "98000")  # no country code → a doubt
        expect(settings.locator("#checks")).to_contain_text("no +country code")
        settings.click("#save")
        expect(settings.locator("#status")).to_contain_text("Saved")
        saved = sw.evaluate("async () => (await chrome.storage.local.get('profile')).profile")
        assert saved["personal"]["first_name"] == "Typed" and len(saved["education"]) == 3, saved
        sw.evaluate("p => chrome.storage.local.set({ profile: p, tracker: { applications: [] } })", PROFILE)
        for pg in ctx.pages:
            pg.close()

        # --- tracker site: add a school through the UI, check it reaches extension storage
        page = ctx.new_page()
        page.on("pageerror", lambda e: print("PAGE ERROR:", e))
        page.goto(base + "/index.html")
        expect(page.locator("#toolbar")).to_be_visible()
        page.click("#add")
        page.fill("[name=school]", "Practice University")
        page.fill("[name=portalUrl]", base + "/practice/register.html")
        page.fill("[name=deadline]", "2026-12-15")
        page.click("#recs + button")  # + Recommender
        page.fill(".rec input", "Asha Rao")
        page.click("dialog button[value=save]")
        expect(page.locator(".app h2")).to_have_text("Practice University")
        stored = sw.evaluate("async () => (await chrome.storage.local.get('tracker')).tracker")
        assert stored["applications"][0]["school"] == "Practice University", stored
        assert stored["applications"][0]["recommenders"] == [{"name": "Asha Rao", "status": "Not asked"}]
        assert len(stored["applications"][0]["checklist"]) == 8  # generic starter list for an unknown school

        # requirements checklist: a known school gets its own starter list, all unconfirmed
        page.click("#add")
        page.fill("[name=school]", "UC Santa Barbara")
        page.locator("[name=school]").dispatch_event("change")
        expect(page.locator("#items .item")).to_have_count(10)
        expect(page.locator("#tplSrc a").first).to_be_visible()
        page.locator("#items .item").first.locator("[data-f=confirmed]").check()  # user confirmed item 1
        page.click("dialog button[value=save]")
        ucsb = page.locator(".app").filter(has_text="UC Santa Barbara")
        expect(ucsb.locator(".chip.warn", has_text="unconfirmed")).to_have_text("9 unconfirmed")
        ucsb.locator("details.check li", has_text="CV / résumé").locator("input").check()  # tick off on the card
        expect(ucsb.locator(".chip", has_text="Checklist")).to_have_text("Checklist 1/10")
        apps = sw.evaluate("async () => (await chrome.storage.local.get('tracker')).tracker.applications")
        cv = next(i for i in apps[1]["checklist"] if i["text"] == "CV / résumé")
        assert cv["state"] == "Done" and not cv["confirmed"] and apps[1]["checklist"][0]["confirmed"], apps[1]
        # older data with the fixed "docs" map is converted into checklist items
        sw.evaluate("""async () => { const { tracker } = await chrome.storage.local.get('tracker');
            tracker.applications.push({ id: 'old', school: 'Old Entry', docs: { sop: 'Done', gre: 'Not needed', cv: 'To do' } });
            await chrome.storage.local.set({ tracker }); }""")
        expect(page.locator(".app").filter(has_text="Old Entry").locator(".chip", has_text="Checklist")).to_have_text("Checklist 1/2")
        sw.evaluate("""async () => { const { tracker } = await chrome.storage.local.get('tracker');
            tracker.applications = tracker.applications.filter(a => a.id === tracker.applications[0].id);
            await chrome.storage.local.set({ tracker }); }""")
        expect(page.locator(".app")).to_have_count(1)

        # --- registration page, built like UCI's: one click fills what GradFill is sure about
        page.goto(base + "/practice/register.html")
        open_gradfill(sw)
        expect(panel(page).locator(".msg.good")).to_contain_text("6 answers filled.")
        expect(panel(page).locator("select").first).to_have_value(stored["applications"][0]["id"])  # auto-linked
        assert page.input_value("#email") == "test@example.com"
        assert (page.input_value("#first"), page.input_value("#last")) == ("Test", "Applicant")
        assert (page.input_value("#birthdate"), page.input_value("[name=birthdate_d]"),
                page.input_value("[name=birthdate_y]")) == ("05", "17", "2003")
        assert card(page, "Email Address").get_attribute("class") == "card ok"
        bd = panel(page).locator(".card").filter(has_text="Birthdate")
        assert bd.count() == 3 and all(bd.nth(i).get_attribute("class") == "card verify" for i in range(3))
        outline = page.evaluate("document.getElementById('birthdate').style.outline")
        assert "solid" in outline and "232, 164, 0" in outline, outline  # amber = filled, please double-check
        assert panel(page).locator(".res.bad").count() == 0
        if os.environ.get("GF_SHOTS"):
            page.screenshot(path=os.path.join(os.environ["GF_SHOTS"], "register.png"))
        # Berkeley-style: dropdowns labelled only "Month" / "Day" / "Year" beside a "Birthdate" row label
        page.goto(base + "/practice/register-b.html")
        open_gradfill(sw)
        expect(panel(page).locator(".msg.good")).to_contain_text("6 answers filled.")
        assert (page.input_value("#bm"), page.input_value("#bd"), page.input_value("#by")) == ("5", "17", "2003")
        expect(card(page, "Birthdate › Month")).to_be_visible()
        page.goto(base + "/practice/register.html")
        open_gradfill(sw)
        page.click("text=Continue")  # the user moves on; GradFill never does
        page.wait_for_url("**/register-2.html")
        open_gradfill(sw)
        expect(panel(page)).to_be_visible()
        for label in ["Password", "Confirm Password", "I agree"]:
            assert "manual" in card(page, label).get_attribute("class"), label
        assert page.input_value("#pw") == "" and page.input_value("#pw2") == "" and not page.is_checked("[name=tos]")

        # --- different wording, other formats, every kind of dropdown
        page.goto(base + "/practice/tricky.html")
        open_gradfill(sw)
        expect(panel(page).locator(".msg")).to_contain_text("answers filled.")
        got = {k: page.input_value(f"#{k}") for k in ["g1", "g2", "mail", "dob", "nat", "cc", "mob", "res", "town", "deg"]}
        assert got == {"g1": "Test", "g2": "Applicant", "mail": "test@example.com", "dob": "17-05-2003", "nat": "Indian",
                       "cc": "91", "mob": "9800000000", "res": "", "town": "", "deg": "Bachelor's degree"}, got
        assert page.get_attribute("#res", "data-chosen") is None  # no current address saved
        assert panel(page).locator(".res.bad").count() == 0, panel(page).locator(".res.bad").all_inner_texts()

        # --- an "Add Address" pop-up: preset country, one Street box, Region that loads after Country
        sw.evaluate("""async () => { const { profile } = await chrome.storage.local.get('profile');
            profile.address.line2 = 'IIT Delhi'; await chrome.storage.local.set({ profile }); }""")
        page.goto(base + "/practice/address.html")
        open_gradfill(sw)
        expect(panel(page).locator(".msg")).to_contain_text("5 answers filled.")
        got = {k: page.input_value(f"#{k}") for k in ["country", "street", "city", "region", "postal"]}
        assert got == {"country": "IN", "street": "1 Main Rd\nIIT Delhi", "city": "Delhi", "region": "Delhi",
                       "postal": "110042"}, got
        assert "preset" in card(page, "Country").inner_text()
        sw.evaluate("""async () => { const { profile } = await chrome.storage.local.get('profile');
            profile.address.line2 = ''; await chrome.storage.local.set({ profile }); }""")

        # --- an "Add Institution" pop-up: post-secondary degree picked without asking, every field filled
        page.goto(base + "/practice/institution.html")
        open_gradfill(sw)
        expect(panel(page).locator(".msg")).to_contain_text("answers filled.")
        page.wait_for_timeout(500)
        got = {k: page.input_value(sel) for k, sel in {"inst": "#inst", "country": "#country", "city": "#city", "state": "#state",
               "sm": "[name=start_m]", "sd": "[name=start_d]", "sy": "[name=start_y]", "em": "[name=end_m]", "ed": "[name=end_d]",
               "ey": "[name=end_y]", "level": "#level"}.items()}
        assert got == {"inst": "Delhi Technological University", "country": "IN", "city": "Delhi", "state": "Delhi",
                       "sm": "08", "sd": "01", "sy": "2023", "em": "05", "ed": "31", "ey": "2027", "level": "Undergraduate"}, got
        assert page.get_attribute("#inst", "data-chosen") == "Delhi Technological University"  # picked from the suggestions
        assert page.is_checked("[name=deg_yes]") and not page.is_checked("[name=deg_no]")
        assert page.evaluate("document.body.dataset.nav") is None  # the site menu was never clicked
        expect(panel(page).locator("label.pick", has_text="Which education?").locator("select")).to_have_value("0")
        assert panel(page).locator(".card.flag").count() == 0, panel(page).locator(".card.flag").all_inner_texts()

        # --- publications: #1 straight away, the panel's dropdown switches to another paper
        page.goto(base + "/practice/publications.html")
        open_gradfill(sw)
        expect(panel(page).locator(".msg")).to_contain_text("6 answers filled.")
        got = {k: page.input_value(sel) for k, sel in {"type": "#ptype", "title": "#ptitle", "venue": "#pvenue",
               "m": "[name=pm]", "y": "[name=py]", "auth": "#pauth"}.items()}
        assert got == {"type": "Conference Proceedings", "title": "Low-loss silicon nitride waveguides", "venue": "CLEO 2025",
                       "m": "5", "y": "2025", "auth": "H. Bose, S. Das"}, got
        pubs = panel(page).locator("label.pick", has_text="Which publication?").locator("select")
        pubs.select_option("1")
        expect(panel(page).locator(".msg")).to_contain_text("6 answers filled.")
        got = {k: page.input_value(sel) for k, sel in {"type": "#ptype", "title": "#ptitle", "venue": "#pvenue",
               "m": "[name=pm]", "y": "[name=py]", "auth": "#pauth"}.items()}
        assert got == {"type": "Journal Article", "title": "Inverse-designed grating couplers", "venue": "Optics Letters",
                       "m": "2", "y": "2026", "auth": "H. Bose"}, got

        # --- a recommender pop-up (like Princeton's): never the applicant's name; you choose the recommender
        page.goto(base + "/practice/recommender.html")
        open_gradfill(sw)
        expect(panel(page)).to_be_visible()
        picker = panel(page).locator("label.pick", has_text="Which recommender?").locator("select")
        expect(panel(page).locator(".msg")).to_contain_text("8 answers filled.")  # recommender #1 straight away
        expect(picker).to_have_value("0")
        assert "manual" in card(page, "waive your right").get_attribute("class")
        got = {k: page.input_value(f"#{k}") for k in ["prefix", "rf", "rl", "org", "pos", "rel", "tel", "em"]}
        assert got == {"prefix": "Dr.", "rf": "Asha", "rl": "Rao", "org": "Delhi Technological University", "pos": "Professor",
                       "rel": "Thesis supervisor", "tel": "+91 98991 30814", "em": "asha@dtu.ac.in"}, got
        if os.environ.get("GF_SHOTS"):
            page.screenshot(path=os.path.join(os.environ["GF_SHOTS"], "recommender.png"))
        picker.select_option("1")  # switch to recommender #2
        expect(panel(page).locator(".msg")).to_contain_text("3 answers filled.")  # "Professor" stays as is
        got = {k: page.input_value(f"#{k}") for k in ["prefix", "rf", "rl", "org", "pos", "rel", "tel", "em"]}
        assert got == {"prefix": "", "rf": "Tim", "rl": "Schroeder", "org": "Humboldt University of Berlin", "pos": "Professor",
                       "rel": "", "tel": "", "em": ""}, got  # nothing of Asha's left behind
        page.click("text=Send To Recommender")
        assert page.evaluate("document.body.dataset.sent") is None, "Send was not blocked"

        # --- application page
        page.goto(base + "/practice/apply.html")
        open_gradfill(sw)
        expect(panel(page).get_by_role("heading", name="Needs your attention", exact=False)).to_be_visible()
        # An unspecified address type needs review, including dropdowns.
        assert page.input_value("#ctry") == "" and "flag" in card(page, "Country *").get_attribute("class")
        assert page.input_value("#city") == ""  # address type must be reviewed
        assert page.input_value("#pname") == ""  # "Name of Participant": unsure, waits for you
        assert "dashed" in page.evaluate("document.getElementById('pname').style.outline")
        assert page.input_value("#a1") == "" and page.is_checked("[name=usc][value=N]")  # citizenship is still filled
        assert "none" in card(page, "Street Address Line 2").get_attribute("class")  # empty → not guessed
        assert "manual" in card(page, "Hispanic").get_attribute("class")
        assert "upload" in card(page, "Statement of Purpose").get_attribute("class")
        assert "manual" in card(page, "I certify").get_attribute("class")
        assert "Required" in card(page, "favourite campus").inner_text()
        # under the "Most recent institution" heading, dates are known to be education dates
        expect(card(page, "Dates Attended From").locator("input[type=text]")).to_have_value("08/2023")
        # section headings: "First Name" under "Recommender 2" is recommender #2, not the applicant
        assert (page.input_value("#r2first"), page.input_value("#r2last"), page.input_value("#r2title")) == \
            ("Tim", "Schroeder", "Professor")
        assert page.input_value("#r2inst") == "Humboldt University of Berlin" and page.input_value("#r2city") == "Berlin"
        assert page.input_value("#r2zip") == "10117" and page.input_value("#r2a1") == ""
        assert page.input_value("#r2ctry") == "DE" and page.inner_text("#r2ctry-widget") == "Germany"  # styled dropdown
        r2 = card(page, "Recommender 2 › First Name")
        assert "because of the heading “Recommender 2”" in r2.inner_text(), r2.inner_text()
        # "Name of Participant" → full name, but only after you tick it
        assert page.input_value("#pname") == ""
        expect(card(page, "Name of Participant").locator("input[type=text]")).to_have_value("Test Applicant")
        # teach: "Badge name" should be the first name on this site
        teach = card(page, "Badge name").locator("details.teach")
        teach.locator("summary").click()
        teach.locator("select").select_option("personal.first_name")
        expect(panel(page).locator(".msg")).to_contain_text("Remembered for 127.0.0.1")
        expect(card(page, "Badge name").locator("input[type=text]")).to_have_value("Test")
        for c in panel(page).locator(".card.flag").all():
            c.locator("input[type=checkbox]").check()
        panel(page).get_by_role("button", name=re.compile(r"^Fill \d+ selected$")).click()
        expect(panel(page).locator(".msg")).to_contain_text("answers filled.")
        if os.environ.get("GF_SHOTS"):
            page.locator("#r2first").scroll_into_view_if_needed()
            r2.scroll_into_view_if_needed()
            page.screenshot(path=os.path.join(os.environ["GF_SHOTS"], "panel.png"))
        assert panel(page).locator(".res.bad").count() == 0, panel(page).locator(".res.bad").all_inner_texts()
        vals = {k: page.input_value(f"#{k}") for k in ["phone", "a1", "a2", "city", "zip", "inst", "major", "from", "to", "gpa", "rf", "re"]}
        assert vals == {"phone": "+91 9800000000", "a1": "1 Main Rd", "a2": "", "city": "Delhi", "zip": "110042",
                        "inst": "Delhi Technological University", "major": "Engineering Physics", "from": "08/2023",
                        "to": "05/2027", "gpa": "8.75", "rf": "Asha", "re": "asha@dtu.ac.in"}, vals
        assert page.input_value("#ctry") == "India (IN)" and page.is_checked("[name=usc][value=N]")
        assert not page.is_checked("[name=hisp][value=Y]") and not page.is_checked("[name=hisp][value=N]")
        assert page.input_value("#fav") == ""
        assert page.input_value("#pname") == "Test Applicant" and page.input_value("#badge") == "Test"
        maps = sw.evaluate("async () => (await chrome.storage.local.get('mappings')).mappings")
        assert maps == {"127.0.0.1": {"badgename": "personal.first_name"}}, maps

        # submit guard
        page.click("text=Submit Application")
        assert page.evaluate("document.body.dataset.submitted") is None, "guard failed"
        expect(panel(page).locator(".msg.err")).to_contain_text("Blocked")
        page.click("text=Save & Continue")  # not a submit button: never blocked
        page.fill("#fav", "Library")
        page.check("[name=cert]")
        panel(page).locator(".guard > summary").click()
        panel(page).locator(".guard input").fill("Practice University")
        panel(page).locator(".guard button").click()
        page.click("text=Submit Application")
        assert page.evaluate("document.body.dataset.submitted") == "yes"

        # activity logged to the tracker (the app is linked by the portal's hostname)
        acts = sw.evaluate("async () => (await chrome.storage.local.get('tracker')).tracker.applications[0]")
        assert acts["status"] == "In progress", acts
        logged = [a["text"] for a in acts["activity"]]
        for title in ["Register", "Register B", "Tricky Form", "Address", "Recommenders", "Application"]:
            assert any(f"“Practice Portal {title}”" in t for t in logged), (title, logged)
        assert not any(t.startswith("Filled 19") for t in logged[:1]), logged  # the ticked fill didn't redo earlier fields
        page.goto(base + "/index.html")
        expect(page.locator(".app .last")).to_contain_text("Filled")
        if os.environ.get("GF_SHOTS"):
            page.screenshot(path=os.path.join(os.environ["GF_SHOTS"], "tracker.png"))

        # "Link this site": a school whose portal URL is elsewhere can be linked from the panel
        sw.evaluate("""async () => { const { tracker } = await chrome.storage.local.get('tracker');
            tracker.applications.push({ id: 'other', school: 'Other U', portalUrl: 'https://apply.other.edu/' });
            await chrome.storage.local.set({ tracker }); }""")
        page.goto(base + "/practice/apply.html")
        open_gradfill(sw)
        panel(page).get_by_text("Application tracker", exact=True).click()
        panel(page).locator("label", has_text="Application").locator("select").select_option("other")
        panel(page).locator("button", has_text="Link this site").click()
        expect(panel(page).locator(".msg.good")).to_contain_text("now linked to Other U")
        other = sw.evaluate("async () => (await chrome.storage.local.get('tracker')).tracker.applications[1]")
        assert other["portalHosts"] == ["127.0.0.1"], other
        page.goto(base + "/index.html")

        # profile is never readable by the tracker page
        leaked = page.evaluate("""() => new Promise(r => {
            addEventListener('message', e => { if (e.data && e.data.id === 99) r(JSON.stringify(e.data)); });
            postMessage({ source: 'gradfill-page', id: 99, type: 'get' }, location.origin);
        })""")
        assert "test@example.com" not in leaked
        ctx.close()
    srv.shutdown()
    print("EXTENSION END-TO-END: ALL PASSED")


if __name__ == "__main__":
    sys.exit(main())
