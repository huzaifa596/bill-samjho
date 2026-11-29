import { describe, expect, it } from "vitest";
import { ENGINE_VERSION } from "../src/index.js";

describe("workspace", () => {
  it("loads the tariff package", () => {
    expect(ENGINE_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
