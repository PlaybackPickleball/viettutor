import { expect, test, type Page } from "@playwright/test";
import { mockPaidServices, seedVietnameseLearner } from "./fixtures/seed";

const SONG_ID = "my-retime1";

async function seedImportedSong(page: Page) {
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
        fileName: "retime.wav",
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
          title: "Retime check",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
          audioFileName: "retime.wav",
          audioMime: "audio/wav",
          durationSec: seconds,
          byteSize: blob.size,
          permissionAck: true,
          hasTiming: true,
          lines: [
            {
              id: "l0",
              textVi: "Bây giờ",
              textEn: "",
              translationSource: "none",
              start: 1.2,
              end: 3,
            },
            {
              id: "l1",
              textVi: "Em về",
              textEn: "",
              translationSource: "none",
              start: 3,
              end: 6,
            },
          ],
        },
      }),
    );
  }, SONG_ID);
}

test.describe("Karaoke lyric retime", () => {
  test.beforeEach(async ({ page }) => {
    await mockPaidServices(page);
    await seedVietnameseLearner(page);
  });

  test("imported earlier and later move the highlighted lyric and keep the original stamps", async ({
    page,
  }) => {
    await seedImportedSong(page);
    await page.goto(`/sing/my/${SONG_ID}`);
    await page.getByRole("button", { name: "Sing along" }).click();
    await expect(page.getByRole("button", { name: "Lyrics earlier" })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText("No lyric at this moment")).toBeVisible();
    await expect(page.getByText("Lyrics on time")).toBeVisible();

    const earlier = page.getByRole("button", { name: "Lyrics earlier" });
    for (let i = 0; i < 4; i++) await earlier.click();
    await expect(page.getByText("Lyrics 1.00s earlier")).toBeVisible();
    await expect(page.getByText("No lyric at this moment")).toBeVisible();

    await earlier.click();
    await expect(page.getByText("Lyrics 1.25s earlier")).toBeVisible();
    await expect(page.getByText("Now singing: Bây giờ")).toBeVisible();
    await expect(page.locator("[data-line-id='l0']")).toHaveClass(/bg-coral/);

    const later = page.getByRole("button", { name: "Lyrics later" });
    await later.click();
    await expect(page.getByText("Lyrics 1.00s earlier")).toBeVisible();
    await expect(page.getByText("No lyric at this moment")).toBeVisible();
    await expect(page.locator("[data-line-id='l0']")).not.toHaveClass(/bg-coral/);

    const saved = await page.evaluate((songId) => {
      const songs = JSON.parse(localStorage.getItem("ami-lingua.my-karaoke.v1") || "{}");
      return songs[songId];
    }, SONG_ID);
    expect(saved.lyricOffsetMs).toBe(1000);
    expect(saved.lines[0].start).toBe(1.2);
    expect(saved.lines[1].start).toBe(3);

    await page.reload();
    await expect(page.getByText("Lyrics 1.00s earlier")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText("No lyric at this moment")).toBeVisible();

    await page.getByRole("button", { name: "Reset" }).click();
    await expect(page.getByText("Lyrics on time")).toBeVisible();
  });

  test("catalog earlier and later move the highlighted lyric and survive reload", async ({
    page,
  }) => {
    await page.goto("/sing/ngay-mai-nguoi-ta-lay-chong");
    await page.getByRole("tab", { name: "Sing" }).click();
    await expect(page.getByRole("button", { name: "Lyrics earlier" })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText("No lyric at this moment")).toBeVisible();

    const slider = page.getByLabel("Song position");
    await slider.fill("41.7");
    await expect(page.getByText(/0:41\s*\//)).toBeVisible();
    await expect(page.getByText("No lyric at this moment")).toBeVisible();
    expect(await page.getByText(/% through word/).count()).toBe(0);

    await page.getByRole("button", { name: "Lyrics earlier" }).click();
    await expect(page.getByText("Lyrics 0.25s earlier")).toBeVisible();
    await expect(page.getByText(/Now singing:/)).toBeVisible();
    await expect(page.getByText(/% through word/).first()).toBeVisible();
    await expect(page.getByText(/0:41\s*\//)).toBeVisible();

    await page.getByRole("button", { name: "Lyrics later" }).click();
    await expect(page.getByText("Lyrics on time")).toBeVisible();
    await expect(page.getByText("No lyric at this moment")).toBeVisible();

    await page.getByRole("button", { name: "Lyrics earlier" }).click();
    await page.reload();
    await page.getByRole("tab", { name: "Sing" }).click();
    await expect(page.getByText("Lyrics 0.25s earlier")).toBeVisible({ timeout: 20_000 });
  });
});
