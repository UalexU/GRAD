"""Browser regression: domain boundaries, shared portals, and scoped visible instructions."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

SCRIPT = Path(__file__).resolve().parents[1] / "extension" / "portal.js"


def inspect(page, host, markup):
    page.route("**/*", lambda route: route.fulfill(body=markup, content_type="text/html; charset=utf-8"))
    page.goto(f"https://{host}/apply")
    page.evaluate("window.GF = {}")
    page.add_script_tag(path=SCRIPT)
    return page.evaluate("GF.detectPortal(document)")


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.environ.get("GF_CHROMIUM"))
    page = browser.new_page()
    assert inspect(page, "apply.engineering.columbia.edu", "")["university"] == "Columbia University"
    assert inspect(page, "apply.epfl.ch", "")["university"] == "EPFL"
    assert inspect(page, "columbia.edu.example.org", "<p>Columbia University</p>")["university"] == ""
    result = inspect(page, "shared.example", """<title>Graduate Admissions | Université de Lille</title>
      <form><label>Previous University<input value="Stanford University"></label></form>
      <p>Submit a transcript only if you have completed the degree.</p>
      <p>English test scores are optional.</p>
      <div hidden><p>GRE required.</p></div>
      <div id="gradfill-host"><p>Upload a CV.</p></div>
      <h3>Required application materials</h3><ul><li>Research proposal</li></ul>""")
    assert result["university"] == "Université de Lille", result
    assert result["requirements"] == ["Submit a transcript only if you have completed the degree.",
                                      "English test scores are optional.",
                                      "Required application materials · Research proposal"], result
    assert inspect(page, "shared.example", "<title>University of Oxford</title><header><h1>University of Cambridge</h1></header>")["university"] == ""
    shared = """<label>University you are applying to<select><option>University of Delft</option></select></label>
      <label>University previously attended<select><option>Stanford University</option></select></label>"""
    assert inspect(page, "shared.example", shared)["university"] == "University of Delft"
    browser.close()
print("PASS: portal identity and page requirements")
