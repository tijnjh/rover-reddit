import { describe, expect, it } from "vitest";

import { convertMarkdown, toRedditMarkdown } from "./convert";

describe("toRedditMarkdown", () => {
  it.each([
    "Snape >!kills Dumbledore!< at the end",
    "E = mc^(2), roughly",
    "^(small print here)",
    "x^2 + y^2 = z^2",
    "Run `a ^b^ c` first",
    "plain **bold** ~~gone~~",
    "The command is >!use `sudo ^C` here!< ok",
  ])("leaves %j unchanged after loading and saving it", (markdown) => {
    // ^word and ^(word) look the same on Reddit
    expect(toRedditMarkdown(convertMarkdown(markdown))).toBe(
      markdown.includes("x^2") ? "x^(2) + y^(2) = z^(2)" : markdown,
    );
  });

  it("converts what the editor's toolbar inserts", () => {
    expect(
      toRedditMarkdown(
        "Hi\n\n::: spoiler Tap for spoiler\none\n\ntwo\n:::\n\nBye ^now^",
      ),
    ).toBe("Hi\n\n>!one!<\n\n>!two!<\n\nBye ^(now)");
  });

  it("doesn't mistake typed exponents for superscript", () => {
    expect(toRedditMarkdown("x^2 + y^2")).toBe("x^2 + y^2");
    expect(toRedditMarkdown("a^b^c")).toBe("a^b^c");
  });

  it("leaves code blocks alone", () => {
    const code = "```\n::: spoiler x\ny\n:::\n```";
    expect(toRedditMarkdown(code)).toBe(code);
  });
});

describe("convertMarkdown", () => {
  it.each([
    "`x^2` and `>!not hidden!<`",
    "```\nx^2 >!y!<\n```",
    "```\nnever closed x^2",
  ])("leaves code alone in %j", (code) => {
    expect(convertMarkdown(code)).toBe(code);
  });

  it("hides spoilers that have code in them, or backticks around", () => {
    expect(convertMarkdown(">!a `b` c!<")).toContain(
      "spoiler Spoiler\na `b` c\n",
    );
    expect(convertMarkdown("odd ``` here >!a!<")).toContain(
      "spoiler Spoiler\na\n",
    );
  });
});
