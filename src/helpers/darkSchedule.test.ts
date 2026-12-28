import { describe, expect, it } from "vitest";

import { isDarkAt } from "./darkSchedule";

const at = (time: string) => new Date(`2024-01-15T${time}:00`);

describe("isDarkAt", () => {
  it.each([
    ["19:59", false],
    ["20:00", true],
    ["00:00", true],
    ["06:59", true],
    ["07:00", false],
  ])("runs past midnight (%s)", (time, dark) => {
    const schedule = { enabled: true, from: "20:00", to: "07:00" };
    expect(isDarkAt(schedule, at(time))).toBe(dark);
  });

  it.each([
    ["08:59", false],
    ["09:00", true],
    ["17:00", false],
  ])("runs within a day (%s)", (time, dark) => {
    const schedule = { enabled: true, from: "09:00", to: "17:00" };
    expect(isDarkAt(schedule, at(time))).toBe(dark);
  });
});
