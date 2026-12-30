/**
 * What a FileField knows about a file: whether `accept` names it, how its name
 * is cut, and how its type and size are written. Pure, no DOM.
 */
import { graphemes } from "../smart-field/normalize-text.js";
import type { FileKind } from "./messages.js";

/** A file as the field shows it: chosen by a person, or stored by the server. */
export interface FileFieldFile {
  name: string;
  /** Bytes. */
  size?: number;
  /** MIME type. */
  type?: string;
  /** Where a stored file opens. */
  href?: string;
  /** A picture of it. */
  previewUrl?: string;
}

const KINDS: readonly string[] = ["image", "video", "audio", "text"] satisfies FileKind[];

const extensionOf = (name: string) => /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? "";

/**
 * The type behind an ending. A system may give a file no type (a phone's HEIC
 * photo) or another program's (Windows calls a CSV an Excel sheet).
 */
const TYPES = new Map([
  ["avif", "image/avif"],
  ["csv", "text/csv"],
  ["doc", "application/msword"],
  ["docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  ["gif", "image/gif"],
  ["heic", "image/heic"],
  ["heif", "image/heif"],
  ["jpeg", "image/jpeg"],
  ["jpg", "image/jpeg"],
  ["odp", "application/vnd.oasis.opendocument.presentation"],
  ["ods", "application/vnd.oasis.opendocument.spreadsheet"],
  ["odt", "application/vnd.oasis.opendocument.text"],
  ["pdf", "application/pdf"],
  ["png", "image/png"],
  ["ppt", "application/vnd.ms-powerpoint"],
  ["pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation"],
  ["txt", "text/plain"],
  ["webp", "image/webp"],
  ["xls", "application/vnd.ms-excel"],
  ["xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
]);

const written = (ending: string) => (ending === "jpeg" ? "JPG" : ending.toUpperCase());

/** The short name of a MIME type ("PDF"), or "" where it has none a person knows. */
function nameOfType(type: string): string {
  const known = [...TYPES].find(([, t]) => t === type)?.[0];
  const sub = known ?? type.split("/")[1] ?? "";
  return /^[a-z0-9]{2,5}$/.test(sub) ? written(sub) : "";
}

const tokensOf = (accept: string | null | undefined) =>
  (accept ?? "")
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);

/**
 * Whether `accept` names this file, by the rules of the native attribute; without
 * one, every file fits. The reported type counts, and the one its ending stands for.
 */
export function accepts(file: { name: string; type: string }, accept?: string | null): boolean {
  const tokens = tokensOf(accept);
  const types = [file.type.toLowerCase(), TYPES.get(extensionOf(file.name)) ?? ""];
  return (
    !tokens.length ||
    tokens.some((t) =>
      t.startsWith(".")
        ? file.name.toLowerCase().endsWith(t)
        : t === "*/*" ||
          types.some((type) => (t.endsWith("/*") ? type.startsWith(t.slice(0, -1)) : type === t)),
    )
  );
}

/**
 * The types `accept` names, for a sentence: "PDF", "JPG", or a kind's own word.
 * Empty when one of them has no short name: half a list would read as the whole.
 */
export function acceptedTypes(accept: string | null | undefined, kind: (k: FileKind) => string): string[] {
  const names = tokensOf(accept).map((t) => {
    if (t.startsWith(".")) return written(t.slice(1));
    if (t === "text/plain") return kind("text");
    const [group, sub] = t.split("/");
    if (sub === "*") return KINDS.includes(group!) ? kind(group as FileKind) : "";
    return nameOfType(t);
  });
  return names.includes("") ? [] : [...new Set(names)];
}

/**
 * The type as its short name ("PDF"): from an ending the field knows, else from
 * the MIME type, so "Invoice 12.2026" is no "2026". `text/plain` is what a system
 * calls much it cannot place: there any ending says more.
 */
export function typeName(file: FileFieldFile): string {
  const ending = extensionOf(file.name);
  const type = file.type?.toLowerCase() ?? "";
  if (TYPES.has(ending)) return written(ending);
  const told = type !== "text/plain" && [...TYPES.values()].includes(type);
  return !told && ending.length < 6 && /[a-z]/.test(ending) ? written(ending) : nameOfType(type);
}

/** The characters of a name that stay whole at its end, its ending included. */
const TAIL = 8;

/** A name in two parts: what may be cut, and what always shows ("receipt-m", "arch.pdf"). */
export function splitName(name: string): [head: string, tail: string] {
  const glyphs = graphemes(name);
  if (glyphs.length <= TAIL + 4) return [name, ""];
  return [glyphs.slice(0, -TAIL).join(""), glyphs.slice(-TAIL).join("")];
}

/** A name for a sentence: cut in the middle past `max` characters, its ending stays. */
export function shortName(name: string, max = 28): string {
  const glyphs = graphemes(name);
  if (glyphs.length <= max) return name;
  return `${glyphs.slice(0, max - TAIL - 1).join("")}…${glyphs.slice(-TAIL).join("")}`;
}

/** A size as a person reads it: "820 kB", "1.4 MB". 1 MB is 1024 × 1024 bytes, as in `maxBytes`. */
export function sizeText(bytes: number, locale?: string): string {
  const units = ["kilobyte", "megabyte", "gigabyte"] as const;
  let n = bytes / 1024;
  let i = 0;
  while (Math.round(n) >= 1000 && i < units.length - 1) {
    n /= 1024;
    i += 1;
  }
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit: units[i]!,
    unitDisplay: "short",
    maximumFractionDigits: i > 0 && n < 100 ? 1 : 0,
  }).format(i ? n : Math.max(1, n));
}
