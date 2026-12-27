export type MessageTree = { [key: string]: string | MessageTree };

function flatten(tree: MessageTree, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    if (typeof value === "string") out.set(prefix + key, value);
    else for (const [k, v] of flatten(value, `${prefix}${key}.`)) out.set(k, v);
  }
  return out;
}

const placeholders = (text: string) =>
  [...new Set([...text.matchAll(/\{\s*(\w+)/g)].map((m) => m[1]))].sort().join(",");

/** Lists every way in which `target` does not match `source`. */
export function checkTranslations(source: MessageTree, target: MessageTree): string[] {
  const [from, to] = [flatten(source), flatten(target)];
  const problems: string[] = [];
  for (const [key, text] of from) {
    const translated = to.get(key);
    if (translated === undefined) problems.push(`missing ${key}`);
    else if (!translated.trim()) problems.push(`empty ${key}`);
    else if (placeholders(text) !== placeholders(translated)) problems.push(`different placeholders in ${key}`);
  }
  for (const key of to.keys()) if (!from.has(key)) problems.push(`unknown ${key}`);
  return problems;
}
