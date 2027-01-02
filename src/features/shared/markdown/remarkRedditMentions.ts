import type { PhrasingContent, Root } from "mdast";
import { SKIP, visit } from "unist-util-visit";

// Work on parsed text only. URLs, existing link labels, and code stay intact.
export default function remarkRedditMentions() {
  return (tree: Root) => {
    visit(tree, (node, index, parent) => {
      if (node.type === "link" || node.type === "linkReference") return SKIP;
      if (node.type !== "text" || !parent || index === undefined) return;

      const parts: PhrasingContent[] = [];
      let start = 0;
      const mentions =
        /(^|[^\w/])((?:\/)?(?:r\/(?:u_[\w-]+|\w+)|u(?:ser)?\/[\w-]+))(?![\w-]|\/[\w-])/gi;
      for (const match of node.value.matchAll(mentions)) {
        const label = match[2]!;
        const offset = match.index + match[1]!.length;
        if (offset > start)
          parts.push({ type: "text", value: node.value.slice(start, offset) });
        parts.push({
          type: "link",
          url: `https://reddit.com/${label.replace(/^\//, "")}`,
          children: [{ type: "text", value: label }],
        });
        start = offset + label.length;
      }
      if (!parts.length) return;
      if (start < node.value.length)
        parts.push({ type: "text", value: node.value.slice(start) });
      parent.children.splice(index, 1, ...parts);
      return index + parts.length;
    });
  };
}
