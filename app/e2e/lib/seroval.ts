/**
 * Minimal reader for the JSON the app's server functions answer with (TanStack Start uses
 * "seroval"). Enough for plain objects, arrays, strings, numbers and booleans, which is all the
 * server functions return here. Anything it cannot read becomes `undefined`.
 */
type Node = { t: number; s?: unknown; i?: number; p?: { k: string[]; v: Node[] }; a?: Node[] };
const CONSTANTS = [null, undefined, true, false, -0, Infinity, -Infinity, NaN];

export function readNode(node: Node | undefined, refs: Map<number, unknown> = new Map()): unknown {
  if (!node) return undefined;
  switch (node.t) {
    case 0: // number
    case 1: // string
      return node.s;
    case 2:
      return CONSTANTS[node.s as number];
    case 4: // reference to an earlier node
      return refs.get(node.i as number);
    case 9: {
      const out: unknown[] = [];
      if (node.i !== undefined) refs.set(node.i, out);
      for (const item of node.a ?? []) out.push(readNode(item, refs));
      return out;
    }
    case 10: {
      const out: Record<string, unknown> = {};
      if (node.i !== undefined) refs.set(node.i, out);
      (node.p?.k ?? []).forEach((key, idx) => (out[key] = readNode(node.p!.v[idx], refs)));
      return out;
    }
    default:
      return undefined;
  }
}

/** The server function's name, from its URL (`/_serverFn/<base64 {file, export}>`). */
export function serverFnName(url: string): string {
  const id = url.split("/_serverFn/")[1]?.split("?")[0];
  if (!id) return "unknown";
  try {
    const json = JSON.parse(Buffer.from(decodeURIComponent(id).replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
    return String(json.export ?? "unknown").replace(/_createServerFn_handler$|_create$|_cr$/, "");
  } catch {
    return "unknown";
  }
}

export function decodeServerFnBody(text: string): unknown {
  try {
    const root = JSON.parse(text) as Node;
    const value = readNode(root) as { result?: unknown; error?: unknown } | undefined;
    return value?.result ?? value;
  } catch {
    return undefined;
  }
}

/** Request payload (`{ t: {...}}` wrapper for POST bodies). */
export function decodeServerFnRequest(text: string | null): unknown {
  if (!text) return undefined;
  try {
    const parsed = JSON.parse(text) as { t?: Node };
    const value = readNode(parsed.t) as { data?: unknown } | undefined;
    return value?.data;
  } catch {
    return undefined;
  }
}
