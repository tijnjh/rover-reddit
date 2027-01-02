/**
 * Code blocks and inline code, whose contents aren't markdown. A block that
 * isn't closed runs to the end. Needs the `m` flag.
 */
export const CODE = /```[\s\S]*?```|^```[\s\S]*|`[^`\n]+`/m;

/** Change markdown, leaving alone what's inside of code */
export function outsideCode(
  markdown: string,
  replace: (text: string) => string,
): string {
  return markdown
    .split(new RegExp(`(${CODE.source})`, "m"))
    .map((part, index) => (index % 2 ? part : replace(part)))
    .join("");
}
