import { test, expect } from "@playwright/test";

const diagnostics = new WeakMap<import("@playwright/test").Page, string[]>();
test.beforeEach(({ page }) => {
  const failures: string[] = [];
  diagnostics.set(page, failures);
  page.on("pageerror", (error) => failures.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") failures.push(message.text());
  });
  page.on("response", (response) => {
    if (response.status() >= 400)
      failures.push(response.status() + " " + response.url());
  });
  page.on("requestfailed", (request) => {
    if (!request.failure()?.errorText.includes("ABORTED"))
      failures.push(request.url());
  });
});
test.afterEach(({ page }) => {
  expect(diagnostics.get(page)).toEqual([]);
});

test("Studio finds ranked prefixes, navigates with the keyboard and remembers selections", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await expect(page.getByText("Engine online")).toBeVisible();
  const expected = await (
    await request.get("/api/autocomplete?prefix=re&limit=6")
  ).json();
  const options = page.getByRole("listbox").getByRole("option");
  await expect(options).toHaveCount(6);
  const prefix = page.getByRole("combobox", { name: "Search prefix" });
  await expect(options.first()).toContainText(expected.items[0].word);
  await prefix.press("ArrowDown");
  await prefix.press("ArrowDown");
  await prefix.press("Enter");
  await expect(
    page.getByRole("heading", { name: expected.items[1].word, exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: expected.items[1].word, exact: true }),
  ).toBeVisible();
  await prefix.fill("zzzzzzz");
  await expect(page.getByText(/No matching terms/)).toBeVisible();
  await page.getByRole("button", { name: "Clear prefix" }).click();
  await expect(
    page.getByText("Type a prefix to explore the index."),
  ).toBeVisible();
  await prefix.fill("re");
  await page.getByRole("button", { name: "Academic", exact: true }).click();
  await expect(options.first()).toContainText("academic");
  await page.getByLabel("Suggestion limit").selectOption("20");
  await expect(options).toHaveCount(20);
});

test("IntelliCode applies language and framework filters and opens a real description", async ({
  page,
}) => {
  await page.goto("/intellicode");
  await page
    .getByRole("combobox", { name: "Language", exact: true })
    .selectOption("JavaScript");
  await page.getByLabel("Framework / library").selectOption("React");
  const first = page.getByRole("listbox").getByRole("option").first();
  await expect(first).toContainText("React");
  await first.click();
  await expect(page.getByText("Selected", { exact: true })).toBeVisible();
  await expect(page.locator(".detail p")).not.toBeEmpty();
});

test("X-Ray replays actual events and supports pause, restart and missing edges", async ({
  page,
  request,
}) => {
  const trace = await (await request.get("/api/trie/trace?prefix=re")).json();
  await page.goto("/xray?prefix=re");
  const read = page.locator(".event-read p");
  await expect(read).toHaveText(trace.events[0].detail);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(read).toHaveText(trace.events[1].detail);
  await page.getByRole("button", { name: "Previous", exact: true }).click();
  await page.getByLabel("Playback speed").selectOption("0.5");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.getByLabel("Playback speed").selectOption("4");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(read).toHaveText(trace.events.at(-1).detail);
  await page.getByRole("button", { name: "Restart", exact: true }).click();
  await expect(read).toHaveText(trace.events[0].detail);
  await page.getByLabel("Search prefix").fill("zzzzzzzz");
  await expect(page.getByText("No subtree at this prefix.")).toBeVisible();
});

test("Arena measures both equivalent workloads and a single algorithm", async ({
  page,
}) => {
  await page.goto("/arena");
  await page.getByLabel("Dataset size").selectOption("5000");
  await page.getByLabel("Iterations").fill("3");
  await page.getByRole("button", { name: "Run benchmark" }).click();
  await expect(
    page.getByRole("cell", { name: "cached top-k", exact: true }),
  ).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await page.getByLabel("Workload").selectOption("all");
  await page.getByRole("button", { name: "Run benchmark" }).click();
  await expect(
    page.getByRole("cell", { name: "subtree traversal", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Algorithm selection").selectOption("optimized");
  await page.getByRole("button", { name: "Run benchmark" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
});

test("Intelligence Lab explains and persists learned scores and restores the baseline on reset", async ({
  page,
}) => {
  await page.goto("/intelligence");
  const learn = page.getByRole("button", {
    name: "Learn request",
    exact: true,
  });
  await expect(learn).toBeVisible();
  await page
    .getByRole("button", { name: "Explain request", exact: true })
    .click();
  const explanation = page
    .getByRole("heading", { name: "Explain my ranking" })
    .locator("xpath=ancestor::section");
  await expect(explanation).toContainText("0.0000 from your selections");
  await learn.click();
  await expect(explanation).toContainText("0.0400 from your selections");
  await page.reload();
  await page
    .getByRole("button", { name: "Explain request", exact: true })
    .click();
  await expect(explanation).toContainText("0.0400 from your selections");
  await page.getByRole("button", { name: "Reset learning" }).click();
  await expect(explanation).toContainText("0.0000 from your selections");
});

test("mobile navigation reaches every route without horizontal page overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  for (const route of [
    "IntelliCode Search",
    "Algorithm X-Ray",
    "Performance Arena",
    "Intelligence Lab",
    "Search Studio",
  ]) {
    await page.getByRole("button", { name: "Open navigation" }).click();
    await page
      .getByRole("navigation")
      .getByRole("link", { name: route, exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: route, exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
  }
});

test("shared prefix and benchmark settings survive navigation", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Search prefix", { exact: true }).fill("use");
  await page
    .getByRole("link", { name: "IntelliCode Search", exact: true })
    .click();
  await page.getByLabel("Developer category").selectOption("hook");
  await expect(page.getByLabel("Search prefix", { exact: true })).toHaveValue(
    "use",
  );
  const hook = page
    .getByRole("listbox")
    .getByRole("option")
    .filter({ hasText: "useState" });
  await hook.click();
  await expect(page.locator(".detail")).toContainText("Global popularity");
  await page
    .getByRole("link", { name: "Performance Arena", exact: true })
    .click();
  await page.getByLabel("Iterations").fill("7");
  await page
    .getByRole("link", { name: "Algorithm X-Ray", exact: true })
    .click();
  await expect(page.getByLabel("Search prefix", { exact: true })).toHaveValue(
    "use",
  );
  await page
    .getByRole("link", { name: "Performance Arena", exact: true })
    .click();
  await expect(page.getByLabel("Iterations")).toHaveValue("7");
});

test("Machine timeline and branch selector follow actual trace events", async ({
  page,
  request,
}) => {
  await page.goto("/xray?prefix=re");
  const trace = await (await request.get("/api/trie/trace?prefix=re")).json();
  const timeline = page.getByRole("slider", { name: "Event timeline" });
  await timeline.focus();
  await timeline.press("End");
  await expect(page.locator(".event-read p")).toHaveText(
    trace.events.at(-1).detail,
  );
  const child = trace.subtree.find(
    (n: { path: string }) => n.path.length === 3,
  ).path;
  await page
    .getByRole("button", { name: "Follow edge " + child, exact: true })
    .click();
  await expect(page.getByLabel("Search prefix", { exact: true })).toHaveValue(
    child,
  );
  await expect(timeline).toHaveValue("0");
});
test("Arena replay uses the measured medians and a common clock", async ({
  page,
}) => {
  await page.goto("/arena");
  const response = page.waitForResponse(
    (r) => r.url().endsWith("/api/benchmark") && r.ok(),
  );
  await page.getByRole("button", { name: "Run benchmark" }).click();
  const result = await (await response).json();
  const slider = page.getByRole("slider", { name: "Race replay time" });
  await slider.focus();
  await slider.press("Home");
  await slider.press("ArrowRight");
  const clock =
    (Number(await slider.inputValue()) / 1000) *
    Math.max(...result.rows.map((r: { median_us: number }) => r.median_us));
  for (const [i, row] of result.rows.entries()) {
    const left = await page
      .locator(".race .racer")
      .nth(i)
      .evaluate((el) => parseFloat((el as HTMLElement).style.left));
    expect(left).toBeCloseTo(
      100 * Math.min(1, clock / Math.max(0.001, row.median_us)),
      3,
    );
  }
  await slider.press("End");
  await expect(
    page.getByRole("button", { name: "Replay race", exact: true }),
  ).toBeVisible();
});
