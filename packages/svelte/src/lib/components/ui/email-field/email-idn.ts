/**
 * email-idn — a stored address as a person reads it. Tiny on purpose: the
 * readouts (member and customer cards) import it without the e-mail engine.
 */

/**
 * One punycode label (without its `xn--`) back to Unicode, RFC 3492's
 * decoder. Null when the label is not valid punycode.
 */
function decodePunycodeLabel(input: string): string | null {
  const BASE = 36;
  const TMIN = 1;
  const TMAX = 26;
  const adapt = (delta: number, points: number, first: boolean): number => {
    let d = first ? Math.floor(delta / 700) : delta >> 1;
    d += Math.floor(d / points);
    let k = 0;
    while (d > ((BASE - TMIN) * TMAX) >> 1) {
      d = Math.floor(d / (BASE - TMIN));
      k += BASE;
    }
    return k + Math.floor(((BASE - TMIN + 1) * d) / (d + 38));
  };
  const out: number[] = [];
  const basic = input.lastIndexOf("-");
  for (let j = 0; j < Math.max(basic, 0); j++) out.push(input.charCodeAt(j));
  let n = 128;
  let i = 0;
  let bias = 72;
  for (let idx = basic > 0 ? basic + 1 : 0; idx < input.length; ) {
    const old = i;
    let w = 1;
    for (let k = BASE; ; k += BASE) {
      if (idx >= input.length) return null;
      const c = input.charCodeAt(idx++);
      const digit =
        c >= 48 && c <= 57 ? c - 22 : c >= 97 && c <= 122 ? c - 97 : c >= 65 && c <= 90 ? c - 65 : BASE;
      if (digit >= BASE) return null;
      i += digit * w;
      const t = k <= bias ? TMIN : k >= bias + TMAX ? TMAX : k - bias;
      if (digit < t) break;
      w *= BASE - t;
    }
    const len = out.length + 1;
    bias = adapt(i - old, len, old === 0);
    n += Math.floor(i / len);
    i %= len;
    if (n > 0x10ffff) return null;
    out.splice(i, 0, n);
    i++;
  }
  return String.fromCodePoint(...out);
}

/**
 * A stored address as a person reads it: each punycode label of the domain
 * in Unicode (`info@xn--mller-kva.de` reads `info@müller.de`). The field
 * still posts the ASCII form; this is for showing a stored value (the
 * field's seed, a detail readout), r4. Anything that does not decode stays.
 */
export function emailToUnicode(address: string): string {
  const at = address.lastIndexOf("@");
  if (at < 0 || !/xn--/i.test(address.slice(at + 1))) return address;
  const labels = address
    .slice(at + 1)
    .split(".")
    .map((l) => (/^xn--/i.test(l) ? (decodePunycodeLabel(l.slice(4).toLowerCase()) ?? l) : l));
  return `${address.slice(0, at + 1)}${labels.join(".")}`;
}
