// Keeping CSS animations alive when a shape is replaced by a group.
//
// A stylesheet reaches an element through selectors, and the replacement
// answers to fewer of them: it is a `g`, not a `rect`. So it takes over the
// class, and whatever motion still does not reach it is written inline. Using
// the class where possible keeps the document's own overrides working, above
// all `@media (prefers-reduced-motion)`.
//
// Moving the group is enough for transform and opacity. Paint is different:
// every drawn path names its own colour, which an animated ancestor cannot
// override. Such a property is called *live* here, and the paths have to let go
// of it and inherit. A sketched fill cannot — it is made of strokes, and no
// stroke inherits a fill — so that shape is left as it was.

import type { OpSet, OpSetType, SVGNode } from './core';
import { type CssRule, type StyledElement, cascade } from './css';

type Style = Record<string, string>;

/** Keyframe properties that work on the group as they did on the shape. */
const GROUP_LEVEL = new Set([
  'transform',
  'transform-origin',
  'translate',
  'rotate',
  'scale',
  'offset-distance',
  'offset-path',
  'offset-rotate',
  'offset-anchor',
  'opacity',
  'visibility',
  'display',
  'filter',
  'clip-path',
  'animation-timing-function',
  'stroke-dashoffset', // inherited, and no drawn path sets it
]);

/** Inherited paint, and the kind of drawn path that shows it. */
const LIVE_PAINT: Record<string, OpSetType> = {
  fill: 'fillPath',
  'fill-opacity': 'fillPath',
  stroke: 'path',
  'stroke-width': 'path',
  'stroke-opacity': 'path',
  'stroke-dasharray': 'path',
};

/** Live properties a sketched fill would wrongly react to, or fail to. */
const CLASHES_WITH_SKETCH = new Set(['fill', 'fill-opacity', 'stroke-opacity']);

const MOTION = /^(animation|offset)(-|$)|^(transform|transform-origin|transform-box|translate|rotate|scale)$/;

/** The properties each `@keyframes` rule animates, by its name. */
export type Keyframes = Map<string, Set<string>>;

/** Index just past the block opening at `open`. */
function blockEnd(css: string, open: number): number {
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}' && --depth === 0) return i + 1;
  }
  return css.length;
}

/** Finds every `@keyframes` rule of a stylesheet, also inside `@media`. */
export function parseKeyframes(css: string): Keyframes {
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const found: Keyframes = new Map();
  for (const match of source.matchAll(/@(?:-\w+-)?keyframes\s+["']?([-\w]+)["']?\s*\{/g)) {
    const open = match.index + match[0].length - 1;
    const body = source.slice(open + 1, blockEnd(source, open) - 1);
    const props = found.get(match[1]) ?? new Set<string>();
    for (const [, prop] of body.matchAll(/[{;]\s*([-\w]+)\s*:/g)) props.add(prop.toLowerCase());
    found.set(match[1], props);
  }
  return found;
}

/** Everything the element's CSS animations change. */
export function animatedProps(style: Style, keyframes: Keyframes): Set<string> {
  const words = `${style['animation'] ?? ''} ${style['animation-name'] ?? ''}`.split(/[\s,"']+/);
  return new Set(words.flatMap((word) => [...(keyframes.get(word) ?? [])]));
}

/** True when the group can stand in for the shape in all of these. */
export function isPortable(props: Set<string>): boolean {
  return [...props].every((prop) => GROUP_LEVEL.has(prop) || Object.keys(LIVE_PAINT).includes(prop));
}

/** The properties among `props` that drawn paths have to inherit. */
export function livePaint(props: Iterable<string>): string[] {
  return [...props].filter((prop) => Object.keys(LIVE_PAINT).includes(prop));
}

/**
 * Makes the drawn paths inherit the given properties instead of fixing them.
 * @returns False if a path that has to show one of them cannot.
 */
export function releasePaint(group: SVGNode, sets: OpSet[], live: Iterable<string>): boolean {
  const types = new Set(sets.map((set) => set.type));
  for (const prop of live) {
    if (!types.has(LIVE_PAINT[prop])) return false;
    if (types.has('fillSketch') && CLASHES_WITH_SKETCH.has(prop)) return false;
    sets.forEach((set, i) => {
      if (set.type === LIVE_PAINT[prop]) delete group.children[i].attributes[prop];
    });
  }
  return true;
}

/** Keeps dashes meant for the outline off the lines of a sketched fill. */
export function shieldSketch(group: SVGNode, sets: OpSet[]): void {
  sets.forEach((set, i) => {
    if (set.type === 'fillSketch') group.children[i].attributes['stroke-dasharray'] ??= 'none';
  });
}

/**
 * The attributes that let the document's CSS move the group like the shape.
 * Empty when no motion is declared for it.
 *
 * @param stack Ancestors of the shape, ending with the shape itself.
 * @param style The computed style of the shape.
 */
export function motionAttrs(stack: StyledElement[], style: Style, rules: CssRule[]): Style {
  const motion = Object.keys(style).filter((prop) => MOTION.test(prop));
  if (!motion.length) return {};

  const attrs: Style = {};
  const { id, class: className } = stack[stack.length - 1].attrs;
  if (id) attrs['id'] = id;
  if (className) attrs['class'] = className;

  // What the stylesheet still says about the element once it is a group.
  const reached = cascade(rules, [...stack.slice(0, -1), { tag: 'g', attrs }]);
  const missing = [...motion, 'stroke-dashoffset'].filter((prop) => style[prop] && style[prop] !== reached[prop]);
  if (missing.length) attrs['style'] = missing.map((prop) => `${prop}:${style[prop]}`).join(';');
  return attrs;
}
