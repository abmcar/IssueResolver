import { ICONS, type IconName } from './icons';

export type Child = Node | string | null | undefined | false;

/** Build elements with text nodes only, so model output is never parsed as HTML */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | boolean | undefined> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v === undefined) continue;
    el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    el.append(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return el;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const parser = new DOMParser();

/** An Octicon. The markup is a bundled constant, never page or model content. */
export function icon(name: IconName, className = 'octicon'): SVGSVGElement {
  const doc = parser.parseFromString(`<svg xmlns="${SVG_NS}">${ICONS[name]}</svg>`, 'image/svg+xml');
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('fill', 'currentColor');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', className);
  for (const child of [...doc.documentElement.childNodes]) svg.append(document.importNode(child, true));
  return svg;
}

/** Primer's spinner */
export function spinner(size = 16): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'spinner');
  const circle = document.createElementNS(SVG_NS, 'circle');
  for (const [k, v] of Object.entries({ cx: '8', cy: '8', r: '7', stroke: 'currentColor', 'stroke-opacity': '0.25', 'stroke-width': '2', 'vector-effect': 'non-scaling-stroke' })) circle.setAttribute(k, v);
  const arc = document.createElementNS(SVG_NS, 'path');
  for (const [k, v] of Object.entries({ d: 'M15 8a7.002 7.002 0 00-7-7', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke' })) arc.setAttribute(k, v);
  svg.append(circle, arc);
  return svg;
}

/**
 * Primer design tokens come from GitHub's own stylesheet (they inherit into shadow
 * roots), so the extension follows the user's theme. Fallbacks are GitHub light.
 */
export const BASE_STYLE = `
:host { all: initial; }
* { box-sizing: border-box; }
.octicon { display: inline-block; flex: none; vertical-align: text-bottom; }
.spinner { animation: spin 1s linear infinite; flex: none; }
@keyframes spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .spinner { animation-duration: 3s; } }
.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: var(--base-size-8, 8px);
  height: var(--control-medium-size, 32px); padding: 0 var(--control-medium-paddingInline-normal, 12px);
  font: var(--base-text-weight-medium, 500) var(--text-body-size-medium, 14px) / 1 var(--fontStack-sansSerif, -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif);
  color: var(--button-default-fgColor-rest, #25292e);
  background: var(--button-default-bgColor-rest, #f6f8fa);
  border: var(--borderWidth-thin, 1px) solid var(--button-default-borderColor-rest, #d1d9e0);
  border-radius: var(--borderRadius-medium, 6px);
  box-shadow: var(--button-default-shadow-resting, 0 1px 0 0 #1f23280a);
  cursor: pointer; white-space: nowrap; user-select: none; text-decoration: none;
  transition: background-color 80ms cubic-bezier(0.33, 1, 0.68, 1);
}
.btn:hover:not(:disabled) { background: var(--button-default-bgColor-hover, #eff2f5); border-color: var(--button-default-borderColor-hover, #d1d9e0); }
.btn:active:not(:disabled) { background: var(--button-default-bgColor-active, #e6eaef); }
.btn:disabled { color: var(--fgColor-disabled, #818b98); background: var(--button-default-bgColor-disabled, #eff2f5); border-color: var(--button-default-borderColor-disabled, #eff2f5); box-shadow: none; cursor: not-allowed; }
.btn .octicon { color: var(--fgColor-muted, #59636e); }
.btn-sm { height: var(--control-small-size, 28px); padding: 0 var(--control-small-paddingInline-condensed, 8px); font-size: var(--text-body-size-small, 12px); }
.btn-primary { color: var(--button-primary-fgColor-rest, #fff); background: var(--button-primary-bgColor-rest, #1f883d); border-color: var(--button-primary-borderColor-rest, #1f232826); box-shadow: var(--shadow-resting-small, 0 1px 0 0 #1f23281a); }
.btn-primary:hover:not(:disabled) { background: var(--button-primary-bgColor-hover, #1c8139); border-color: var(--button-primary-borderColor-hover, #1f232826); }
.btn-primary:disabled { color: var(--button-primary-fgColor-disabled, #ffffffcc); background: var(--button-primary-bgColor-disabled, #95d8a6); border-color: var(--button-primary-borderColor-disabled, #95d8a6); }
.btn-primary .octicon { color: inherit; }
.btn-invisible { background: transparent; border-color: transparent; box-shadow: none; color: var(--button-invisible-fgColor-rest, #25292e); }
.btn-invisible:hover:not(:disabled) { background: var(--button-invisible-bgColor-hover, #818b981a); border-color: transparent; }
.btn-icon { width: var(--control-medium-size, 32px); padding: 0; }
.btn-icon.btn-sm { width: var(--control-small-size, 28px); }
.btn:focus-visible, a:focus-visible, textarea:focus-visible, [role="menuitemradio"]:focus-visible, [role="menuitem"]:focus-visible, summary:focus-visible {
  outline: 2px solid var(--focus-outlineColor, #0969da); outline-offset: -2px; box-shadow: none;
}
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
`;
