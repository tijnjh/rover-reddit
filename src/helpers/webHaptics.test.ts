import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { hapticTap } from "./webHaptics";

vi.mock("./device", () => ({ getPlatform: () => "web" }));

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15";

function setup(onClick: (e: MouseEvent) => void) {
  const button = document.createElement("button");
  button.addEventListener("click", onClick);
  document.body.append(button);
  hapticTap(button);

  const label = button.querySelector<HTMLElement>("[data-haptic-trigger]");
  const input = label?.querySelector("input");
  return { button, label, input };
}

describe("hapticTap", () => {
  beforeEach(() => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE_UA);
    Object.defineProperty(HTMLInputElement.prototype, "switch", {
      configurable: true,
      value: true,
    });
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
    Reflect.deleteProperty(HTMLInputElement.prototype, "switch");
  });

  it("toggles the switch and clicks once, even if the click is prevented", () => {
    const onClick = vi.fn((e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
    });
    const { button, label, input } = setup(onClick);

    label!.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true, clientX: 12 }),
    );

    expect(input!.checked).toBe(true);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onClick.mock.calls[0]![0].target).toBe(button);
    expect(onClick.mock.calls[0]![0].clientX).toBe(12);
  });

  it("does nothing for disabled buttons", () => {
    const onClick = vi.fn();
    const { button, label, input } = setup(onClick);
    button.disabled = true;

    label!.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    );

    expect(input!.checked).toBe(false);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("attaches once", () => {
    const { button } = setup(vi.fn());
    hapticTap(button);

    expect(button.querySelectorAll("[data-haptic-trigger]")).toHaveLength(1);
  });

  it("does not attach outside of iOS", () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Android");

    expect(setup(vi.fn()).label).toBeNull();
  });
});
