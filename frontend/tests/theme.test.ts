import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const themeCss = readFileSync(new URL("../src/styles/theme.css", import.meta.url), "utf8");

function color(name: string): [number, number, number] {
  const match = themeCss.match(new RegExp(`--ws-${name}:\\s*(\\d+)\\s+(\\d+)\\s+(\\d+);`));
  if (!match) throw new Error(`Missing RGB design token: ${name}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function luminance(rgb: [number, number, number]): number {
  const [red, green, blue] = rgb.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

function contrast(first: string, second: string): number {
  const a = luminance(color(first));
  const b = luminance(color(second));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

describe("Ocean Teal design tokens", () => {
  it("keeps the approved palette values", () => {
    expect(color("primary-700")).toEqual([15, 118, 110]);
    expect(color("brand-secondary")).toEqual([37, 99, 235]);
    expect(color("accent")).toEqual([245, 158, 11]);
    expect(color("ink")).toEqual([15, 23, 42]);
    expect(color("canvas")).toEqual([248, 250, 252]);
    expect(color("surface")).toEqual([255, 255, 255]);
    expect(color("border")).toEqual([226, 232, 240]);
  });

  it.each([
    ["surface", "primary-700"],
    ["surface", "brand-secondary"],
    ["ink", "accent"],
    ["ink", "surface"],
    ["secondary", "surface"],
    ["muted", "surface"],
    ["primary-700", "primary-50"],
    ["primary-300", "ink"],
    ["success-700", "success-50"],
  ])("meets WCAG AA for %s on %s", (foreground, background) => {
    expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5);
  });
});
