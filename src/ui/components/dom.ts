// DOM helpers for the modern TV interface (G9 UI-4..UI-8). No framework: plain elements and one SVG icon.
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Chevron icon pointing left or right, thin stroke that follows the text colour. */
export function chevron(dir: 'left' | 'right'): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', dir === 'left' ? 'M14.5 6l-6 6 6 6' : 'M9.5 6l6 6-6 6');
  svg.append(path);
  return svg;
}
