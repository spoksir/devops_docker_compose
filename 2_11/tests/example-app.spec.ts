import { test, expect, type Page } from "@playwright/test";

// Each exercise button makes a single request per click and does not retry.
// Right after the stack starts, a dependency (e.g. Postgres) may not be ready
// yet, so keep clicking until the button reports success, like a person would.
async function pressUntilSuccess(page: Page, exercise: string) {
  const button = page.locator(`[data-exercise="${exercise}"]`);
  const success = page.locator(`[data-ex-success="${exercise}"]`);
  await expect(async () => {
    await button.click();
    await expect(success).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 60_000 });
}

// Every test that writes a message uses its own body, so tests can run in
// any order and in parallel without seeing each other's data.
function uniqueMessage(label: string) {
  return `${label} ${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function sendMessage(page: Page, body: string) {
  await page.locator("#message").fill(body);
  await page.getByRole("button", { name: "Send message!" }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("front page lists the exercises of both parts", async ({ page }) => {
  await expect(page.getByRole("heading", { name: "Part 1" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Part 2" })).toBeVisible();
});

test("port check shows the congratulations message", async ({ page }) => {
  await expect(
    page.getByText("Congratulations! You configured your ports correctly!")
  ).toBeVisible();
});

for (const exercise of ["backend", "redis", "postgres", "nginx"]) {
  test(`pressing the ${exercise} button reports success`, async ({ page }) => {
    await pressUntilSuccess(page, exercise);
  });
}

test("a sent message appears in the message list", async ({ page }) => {
  const body = uniqueMessage("sent");
  await pressUntilSuccess(page, "postgres");

  await sendMessage(page, body);

  await expect(page.getByRole("listitem").filter({ hasText: body })).toBeVisible();
});

test("a sent message is still listed after reloading the page", async ({ page }) => {
  const body = uniqueMessage("persisted");
  await pressUntilSuccess(page, "postgres");
  await sendMessage(page, body);
  await expect(page.getByRole("listitem").filter({ hasText: body })).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: "Get all messages!" }).click();

  await expect(page.getByRole("listitem").filter({ hasText: body })).toBeVisible();
});

test("all API calls from the page go through the proxy", async ({ page, baseURL }) => {
  const apiCalls: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "xhr" || request.resourceType() === "fetch") {
      apiCalls.push(request.url());
    }
  });

  await pressUntilSuccess(page, "backend");
  await page.getByRole("button", { name: "Get all messages!" }).click();
  await expect.poll(() => apiCalls.length).toBeGreaterThanOrEqual(2);

  for (const url of apiCalls) {
    expect(url.startsWith(`${baseURL}/api/`), `request went to ${url}`).toBe(true);
  }
});

// Known defect: the form sends an empty message and the backend stores it.
// Marked as expected to fail, so the suite stays green while the defect is
// open; Playwright reports it as "passed unexpectedly" once it is fixed.
test("an empty message is rejected", async ({ page }) => {
  test.fail(true, "Known defect: empty messages are accepted and stored");
  await pressUntilSuccess(page, "postgres");

  const response = page.waitForResponse(
    (r) => r.url().endsWith("/api/messages") && r.request().method() === "POST"
  );
  await sendMessage(page, "");

  expect((await response).status()).toBeGreaterThanOrEqual(400);
});
