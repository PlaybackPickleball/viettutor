import { describe, expect, it } from "vitest";
import { suggestKeyboardDevice } from "./device";

describe("keyboard device suggestion", () => {
  it("suggests iPhone, Android, or desktop from the browser", () => {
    expect(suggestKeyboardDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBe(
      "iphone",
    );
    expect(suggestKeyboardDevice("Mozilla/5.0 (Linux; Android 14)")).toBe("android");
    expect(suggestKeyboardDevice("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("desktop");
  });
});
