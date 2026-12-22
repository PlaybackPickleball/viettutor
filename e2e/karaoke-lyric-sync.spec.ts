import { expect, test, type Page } from "@playwright/test";
import { mockPaidServices, seedVietnameseLearner } from "./fixtures/seed";

const IMPORTED_ID = "my-sync1";

async function seekSong(page: Page, sec: number, clock: string) {
  const slider = page.getByLabel("Song position");
  await expect(slider).toBeVisible();
  await slider.fill(String(sec));
  await expect(page.getByText(new RegExp(`${clock}\\s*/`))).toBeVisible();
}

async function wordInProgress(page: Page) {
  return page.getByText(/% through word/).count();
}

test.describe("Karaoke lyric sync", () => {
  test.beforeEach(async ({ page }) => {
    await mockPaidServices(page);
    await seedVietnameseLearner(page);
  });

  test("catalog player shifts lyrics both ways, resets, seeks, and keeps the offset", async ({
    page,
  }) => {
    await page.goto("/sing/ngay-mai-nguoi-ta-lay-chong");
    await page.getByRole("tab", { name: "Sing" }).click();
    await expect(page.getByRole("button", { name: "Lyrics earlier −" })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText("0.00s", { exact: true })).toBeVisible();

    await seekSong(page, 41.7, "0:41");
    expect(await wordInProgress(page)).toBe(0);

    await page.getByRole("button", { name: "Lyrics earlier −" }).click();
    await expect(page.getByText("−0.25s", { exact: true })).toBeVisible();
    await expect(page.getByText(/% through word/).first()).toBeVisible();
    await expect(page.getByText(/0:41\s*\//)).toBeVisible();
    await expect(page.getByText("Who seeks whom on empty streets")).toBeVisible();
    await expect(page.getByRole("button", { name: "who" }).first()).toBeVisible();

    await page.getByRole("button", { name: "Reset" }).click();
    await expect(page.getByText("0.00s", { exact: true })).toBeVisible();
    await expect.poll(async () => wordInProgress(page)).toBe(0);

    await page.getByRole("button", { name: "Lyrics later +" }).click();
    await page.getByRole("button", { name: "Lyrics later +" }).click();
    await expect(page.getByText("+0.50s", { exact: true })).toBeVisible();
    await seekSong(page, 42.2, "0:42");
    expect(await wordInProgress(page)).toBe(0);

    await page.getByRole("button", { name: "Play", exact: true }).click();
    await expect(page.getByText(/0:4[3-9]\s*\//)).toBeVisible({ timeout: 8_000 });
    const playingClock = await page.getByText(/0:4\d\s*\//).innerText();
    await page.getByRole("button", { name: "Lyrics earlier −" }).click();
    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
    await expect(page.getByText(/0:4\d\s*\//)).not.toHaveText(playingClock);
    await page.getByRole("button", { name: "Pause" }).click();

    await page.reload();
    await page.getByRole("tab", { name: "Sing" }).click();
    await expect(page.getByText("+0.25s", { exact: true })).toBeVisible({ timeout: 20_000 });

    await page.getByRole("button", { name: "Edit Line Timing" }).click();
    await page.getByRole("button", { name: "Later +", exact: true }).first().click();
    await page.reload();
    await page.getByRole("tab", { name: "Sing" }).click();
    await expect(page.getByText("+0.25s", { exact: true })).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: "Edit Line Timing" }).click();
    await expect(page.getByText("+0.25s", { exact: true })).toHaveCount(2);
  });

  test("imported player shifts lyrics both ways, resets, seeks, and keeps the offset", async ({
    page,
  }) => {
    await page.goto("/sing/my");
    await page.evaluate(async (songId) => {
      const sampleRate = 8000;
      const seconds = 8;
      const samples = sampleRate * seconds;
      const buffer = new ArrayBuffer(44 + samples);
      const view = new DataView(buffer);
      const write = (offset: number, text: string) => {
        for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
      };
      write(0, "RIFF");
      view.setUint32(4, 36 + samples, true);
      write(8, "WAVE");
      write(12, "fmt ");
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true);
      view.setUint16(22, 1, true);
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, sampleRate, true);
      view.setUint16(32, 1, true);
      view.setUint16(34, 8, true);
      write(36, "data");
      view.setUint32(40, samples, true);
      const blob = new Blob([buffer], { type: "audio/wav" });
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open("ami-lingua-sing-local", 1);
        req.onupgradeneeded = () => {
          const opened = req.result;
          if (!opened.objectStoreNames.contains("mp3")) {
            opened.createObjectStore("mp3", { keyPath: "songId" });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("mp3", "readwrite");
        tx.objectStore("mp3").put({
          songId,
          fileName: "sync.wav",
          mimeType: "audio/wav",
          blob,
          durationSec: seconds,
          importedAt: new Date().toISOString(),
          byteSize: blob.size,
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      localStorage.setItem(
        "ami-lingua.my-karaoke.v1",
        JSON.stringify({
          [songId]: {
            id: songId,
            title: "Sync check",
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
            audioFileName: "sync.wav",
            audioMime: "audio/wav",
            durationSec: seconds,
            byteSize: blob.size,
            permissionAck: true,
            hasTiming: true,
            lines: [
              {
                id: "l0",
                textVi: "Bây giờ",
                textEn: "Now",
                translationSource: "manual",
                start: 2,
                end: 3.5,
              },
              {
                id: "l1",
                textVi: "Em về",
                textEn: "I return",
                translationSource: "manual",
                start: 4,
                end: 6,
              },
            ],
          },
        }),
      );
    }, IMPORTED_ID);

    await page.goto(`/sing/my/${IMPORTED_ID}`);
    await page.getByRole("button", { name: "Sing along" }).click();
    await expect(page.getByRole("button", { name: "Lyrics earlier −" })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText("Now")).toBeVisible();
    await expect(page.getByText("I return")).toBeVisible();

    await seekSong(page, 1.85, "0:01");
    expect(await wordInProgress(page)).toBe(0);

    await page.getByRole("button", { name: "Lyrics earlier −" }).click();
    await expect(page.getByText("−0.25s", { exact: true })).toBeVisible();
    await expect(page.getByText(/% through word/).first()).toBeVisible();
    await expect(page.getByText("Now")).toBeVisible();
    await expect(page.getByText(/0:01\s*\//)).toBeVisible();

    await page.getByRole("button", { name: "Lyrics later +" }).click();
    await page.getByRole("button", { name: "Lyrics later +" }).click();
    await expect(page.getByText("+0.25s", { exact: true })).toBeVisible();
    await expect.poll(async () => wordInProgress(page)).toBe(0);

    await page.getByRole("button", { name: "Reset" }).click();
    await expect(page.getByText("0.00s", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Lyrics earlier −" }).click();
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await expect(page.getByText(/0:0[2-7]\s*\//)).toBeVisible({ timeout: 8_000 });
    const playingClock = await page.getByText(/0:0\d\s*\//).innerText();
    await page.getByRole("button", { name: "Lyrics later +" }).click();
    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
    await expect(page.getByText(/0:0\d\s*\//)).not.toHaveText(playingClock);
    await page.getByRole("button", { name: "Pause" }).click();
    await page.getByRole("button", { name: "Lyrics earlier −" }).click();

    await page.reload();
    await expect(page.getByText("−0.25s", { exact: true })).toBeVisible({ timeout: 20_000 });
    const saved = await page.evaluate((songId) => {
      const songs = JSON.parse(localStorage.getItem("ami-lingua.my-karaoke.v1") || "{}");
      return songs[songId];
    }, IMPORTED_ID);
    expect(saved.lines[0].start).toBe(2);
    expect(saved.lyricOffsetMs).toBe(250);

    await page.getByRole("button", { name: "Edit Line Timing" }).click();
    await page.getByRole("button", { name: "Later +", exact: true }).first().click();
    const afterLine = await page.evaluate((songId) => {
      const songs = JSON.parse(localStorage.getItem("ami-lingua.my-karaoke.v1") || "{}");
      return songs[songId];
    }, IMPORTED_ID);
    expect(afterLine.lines[0].start).toBe(2);
    expect(afterLine.lineSyncMs.l0).toBe(250);
  });
});
