import { expect, test } from "@playwright/test";
import { mockPaidServices, seedVietnameseLearner } from "./fixtures/seed";

const SONG_ID = "my-e2e1";

const song = {
  id: SONG_ID,
  title: "Nhớ em",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  audioFileName: null,
  audioMime: null,
  durationSec: 0,
  byteSize: 0,
  permissionAck: true,
  hasTiming: true,
  lines: [
    {
      id: "l0",
      textVi: "Mở đầu",
      textEn: "",
      translationSource: "none",
      start: 0,
      end: 2,
    },
    {
      id: "l1",
      textVi: "Anh nhớ em mỗi ngày",
      textEn: "",
      translationSource: "none",
      start: 2,
      end: 5,
    },
    {
      id: "l2",
      textVi: "Mở đầu",
      textEn: "",
      translationSource: "none",
      start: 5,
      end: 7,
    },
    {
      id: "l3",
      textVi: "Câu khác",
      textEn: "",
      translationSource: "none",
      start: 7,
      end: 9,
    },
    {
      id: "l4",
      textVi: "Câu khác hai",
      textEn: "",
      translationSource: "none",
      start: 9,
      end: 11,
    },
    {
      id: "l5",
      textVi: "Mở đầu",
      textEn: "",
      translationSource: "none",
      start: 11,
      end: 13,
    },
    {
      id: "l6",
      textVi: "Anh nhớ em mỗi ngày",
      textEn: "",
      translationSource: "none",
      start: 13,
      end: 16,
    },
    {
      id: "l7",
      textVi: "Mở đầu",
      textEn: "",
      translationSource: "none",
      start: 16,
      end: 18,
    },
  ],
};

test.describe("Imported karaoke translation", () => {
  test.beforeEach(async ({ page }) => {
    await mockPaidServices(page);
    await seedVietnameseLearner(page);
  });

  test("translates an imported song, reuses a matching chorus, and persists", async ({
    page,
  }) => {
    let translateCalls = 0;
    const bodies: string[] = [];
    const requestedIds: string[] = [];
    await page.route("**/api/sing/my/translate", async (route) => {
      translateCalls += 1;
      const body = route.request().postData() || "";
      bodies.push(body);
      const parsed = JSON.parse(body) as {
        consent?: boolean;
        lines?: { lineId: string; tokens: string[] }[];
      };
      expect(parsed.consent).toBe(true);
      expect(body).not.toMatch(/audio/i);
      for (const line of parsed.lines || []) requestedIds.push(line.lineId);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          translated: (parsed.lines || []).map((line) => ({
            lineId: line.lineId,
            translationEn:
              line.tokens.join(" ") === "Anh nhớ em mỗi ngày"
                ? "I miss you every day."
                : "Opening.",
            glosses: line.tokens.map((tok, i) => ({
              start: i,
              end: i,
              textEn: tok === "Anh" ? "I" : tok === "mỗi" ? "every" : tok === "ngày" ? "day" : "word",
            })),
            wordGlosses: line.tokens.map((tok) =>
              tok === "Anh" ? "I" : tok === "mỗi" ? "every" : tok === "ngày" ? "day" : "word",
            ),
            phraseMeanings: line.tokens.includes("mỗi")
              ? [{ start: 3, end: 4, text: "mỗi ngày", meaning: "every day" }]
              : [],
          })),
          unfinished: [],
        }),
      });
    });

    await page.evaluate((payload) => {
      localStorage.setItem("ami-lingua.my-karaoke.v1", JSON.stringify({ [payload.id]: payload }));
    }, song);

    await page.goto(`/sing/my/${SONG_ID}`);
    await expect(page.getByRole("button", { name: "✨ Translate this song" })).toBeVisible({
      timeout: 20_000,
    });
    await page.getByRole("button", { name: "✨ Translate this song" }).click();
    await expect(page.getByText("Would you like to translate this song?")).toBeVisible();
    await expect(
      page.getByText("Only your lyrics will be sent for translation. Your music stays on your device."),
    ).toBeVisible();
    await page.getByRole("button", { name: "✨ Translate to English" }).click();
    await expect(page.getByText("I miss you every day.").first()).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText("I", { exact: true }).first()).toBeVisible();
    expect(translateCalls).toBe(2);
    expect(bodies[0]).toContain("Anh nhớ em mỗi ngày");
    expect(requestedIds).toContain("l1");
    expect(requestedIds).not.toContain("l6");
    await expect(page.getByText("I miss you every day.")).toHaveCount(2);

    await page.getByRole("button", { name: "Hear mỗi" }).first().click();
    await expect(page.getByText("Phrase: mỗi ngày — every day")).toBeVisible();
    await expect(page.getByRole("button", { name: "Save vocabulary" })).toBeVisible();
    await page.getByRole("button", { name: "Save vocabulary" }).click();
    await expect(page.getByText("Saved on this device")).toBeVisible();
    await page.getByRole("button", { name: "Resume song" }).click();

    await page.getByLabel("Word-by-word translation").uncheck();
    await expect(page.getByText("I miss you every day.").first()).toBeVisible();

    await page.reload();
    await expect(page.getByText("I miss you every day.").first()).toBeVisible({ timeout: 20_000 });
    expect(translateCalls).toBe(2);
  });

  test("missing credentials leave original lyrics in place", async ({ page }) => {
    await page.route("**/api/sing/my/translate", async (route) => {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          ok: false,
          error: "translate_unavailable",
          message:
            "Automatic lyric translation isn’t configured on this server. Karaoke still works with the original lyrics.",
        }),
      });
    });
    await page.evaluate((payload) => {
      localStorage.setItem("ami-lingua.my-karaoke.v1", JSON.stringify({ [payload.id]: payload }));
    }, song);
    await page.goto(`/sing/my/${SONG_ID}`);
    await page.getByRole("button", { name: "✨ Translate this song" }).click();
    await page.getByRole("button", { name: "✨ Translate to English" }).click();
    await expect(page.getByText(/isn’t configured|original lyrics/i)).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByRole("button", { name: "Hear Anh" }).first()).toBeVisible();
    await expect(page.getByText("I miss you every day.")).toHaveCount(0);
  });

  test("catalog songs still open with word glosses", async ({ page }) => {
    await page.goto("/sing/hat-mua-vuong-van");
    await expect(page.getByRole("button", { name: /^Hạt$/i }).first()).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(/Lingering raindrops/i).first()).toBeVisible();
    await page.goto("/sing/ngay-mai-nguoi-ta-lay-chong");
    await expect(page.getByText(/Ngày mai|Sing|karaoke/i).first()).toBeVisible({
      timeout: 20_000,
    });
  });

  test("import screen offers LRCLIB and the translation question", async ({ page }) => {
    await page.goto("/sing/my/new");
    await expect(page.getByLabel("Search LRCLIB")).toBeVisible();
    await page.getByLabel("Title").fill("Bài kiểm tra");
    await page.locator("textarea").first().fill("Anh nhớ em mỗi ngày\nMở đầu");
    await page.getByRole("button", { name: "Build editable lines" }).click();
    await page.getByLabel(/permission to use/i).check();
    await page.getByRole("button", { name: "Save & open" }).click();
    await expect(page.getByText("Would you like to translate this song?")).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole("button", { name: "Continue without translation" }).click();
    await expect(page.getByRole("button", { name: "✨ Translate this song" })).toBeVisible({
      timeout: 15_000,
    });
  });
});
