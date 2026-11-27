"""Check that moving recommenders keeps complete records, edits, and saved order."""
import os
import tempfile
from playwright.sync_api import sync_playwright, expect
from test_extension import serve, test_copy, open_gradfill, panel

srv, base = serve()
ext = test_copy(base)
with sync_playwright() as pw:
    context = pw.chromium.launch_persistent_context(
        tempfile.mkdtemp(), executable_path=os.environ.get("GF_CHROMIUM"), headless=True,
        args=[f"--disable-extensions-except={ext}", f"--load-extension={ext}"])
    sw = context.service_workers[0] if context.service_workers else context.wait_for_event("serviceworker")
    profile = {
        "personal": {"first_name": "Applicant"},
        "recommenders": [
            {"first_name": name, "last_name": "Professor", "email": name.lower() + "@example.edu",
             "relationship": "Advisor", "custom_field": name + " data"}
            for name in ["Alice", "Bob", "Carol"]
        ],
    }
    sw.evaluate("(profile) => chrome.storage.local.set({profile})", profile)
    settings = context.new_page()
    settings.goto(sw.url.rsplit("/", 1)[0] + "/options.html")
    section = settings.locator("#sec-recommenders")
    expect(section.get_by_role("button", name="Move recommender 1 up", exact=True)).to_be_disabled()
    expect(section.get_by_role("button", name="Move recommender 4 down", exact=True)).to_be_disabled()
    section.locator(".entry").nth(1).locator('[data-k="relationship"]').fill("Updated advisor")
    section.get_by_role("button", name="Move recommender 2 up", exact=True).click()
    expect(section.locator(".entry").nth(0).locator('[data-k="first_name"]')).to_have_value("Bob")
    expect(section.locator(".entry").nth(0).locator('[data-k="relationship"]')).to_have_value("Updated advisor")
    section.get_by_role("button", name="Move recommender 2 down", exact=True).click()
    section.get_by_role("button", name="Add recommender", exact=True).click()
    expect(section.get_by_role("button", name="Move recommender 4 down", exact=True)).to_be_enabled()
    expect(section.get_by_role("button", name="Move recommender 5 down", exact=True)).to_be_disabled()
    settings.locator("#save").click()
    expect(settings.locator("#status")).to_contain_text("Saved")
    settings.reload()
    expect(section.locator(".entry").nth(0).locator('[data-k="first_name"]')).to_have_value("Bob")
    expect(section.locator(".entry").nth(2).locator('[data-k="first_name"]')).to_have_value("Alice")
    saved = sw.evaluate("async () => (await chrome.storage.local.get('profile')).profile")
    assert [record["first_name"] for record in saved["recommenders"]][:3] == ["Bob", "Carol", "Alice"]
    assert saved["recommenders"][0]["custom_field"] == "Bob data"
    assert saved["recommenders"][0]["email"] == "bob@example.edu"
    page = context.new_page()
    page.goto(base + "/practice/recommender.html")
    open_gradfill(sw)
    expect(page.locator("#rf")).to_have_value("Bob")
    picker = panel(page).get_by_label("Which recommenders entry")
    expect(picker.locator("option")).to_have_text([
        "#1 Bob · Professor", "#2 Carol · Professor", "#3 Alice · Professor"])
    picker.select_option("1")
    expect(page.locator("#rf")).to_have_value("Carol")
    print("PASS: reorder, unsaved edits, all record fields, add-entry boundaries, persistence, and portal picker")
    context.close()

