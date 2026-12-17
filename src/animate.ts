// Carrying SMIL animations over from a shape to its hand-drawn replacement.
//
// An animation is a child of the element it animates, so replacing a shape
// throws its animations away unless they are moved. Where each one belongs
// depends on what it animates:
//
//   transform, opacity, motion   the wrapping group — it stands in for the shape
//   fill, stroke, dash offset    the drawn paths that carry that paint
//   points, d, cx, width, …      nothing has that attribute any more, so every
//                                keyframe is redrawn and the paths' `d` animated
//
// The last one works because the same seed draws the same wobble: two
// keyframes of one shape differ in their coordinates, not in their commands,
// and that is exactly what a browser needs to interpolate between them.
//
// Whatever does not fit is reported as not portable, and the caller leaves the
// shape as it was: a clean shape that moves beats a sketched one that does not.

import type { Drawable, OpSet, OpSetType, SVGNode } from './core';
import type { XmlElement, XmlNode } from './xml';

type Attrs = Record<string, string>;

const ANIMATIONS = new Set(['animate', 'animateColor', 'animateTransform', 'animateMotion', 'set']);

/** Attributes that mean the same on the group as they did on the shape. */
const GROUP_LEVEL = new Set(['transform', 'opacity', 'visibility', 'display']);

/** Attributes that describe the shape itself, by element. */
const GEOMETRY: Record<string, string[]> = {
  rect: ['x', 'y', 'width', 'height', 'rx', 'ry'],
  circle: ['cx', 'cy', 'r'],
  ellipse: ['cx', 'cy', 'rx', 'ry'],
  line: ['x1', 'y1', 'x2', 'y2'],
  polyline: ['points'],
  polygon: ['points'],
  path: ['d'],
};

/**
 * What a paint attribute is called on each kind of drawn path. A sketched fill
 * is made of strokes, so there the fill colour is a stroke colour.
 */
const PAINT: Record<string, Partial<Record<OpSetType, string>>> = {
  fill: { fillPath: 'fill', fillSketch: 'stroke' },
  'fill-opacity': { fillPath: 'fill-opacity', fillSketch: 'stroke-opacity' },
  stroke: { path: 'stroke' },
  'stroke-opacity': { path: 'stroke-opacity' },
  'stroke-width': { path: 'stroke-width' },
  'stroke-dasharray': { path: 'stroke-dasharray' },
  'stroke-dashoffset': { path: 'stroke-dashoffset' },
};

/** Attributes holding an animation's values, as opposed to its timing. */
const VALUE_ATTRS = new Set(['id', 'attributeName', 'values', 'from', 'to']);

/** The animations of one shape, sorted by where they have to go. */
export interface AnimationPlan {
  group: XmlElement[];
  paint: XmlElement[];
  geometry: XmlElement[];
}

function hrefOf(el: XmlElement): string | undefined {
  return el.attrs['href'] ?? el.attrs['xlink:href'];
}

/** Collects the animations that name their target by id, keyed by that id. */
export function collectRemoteAnimations(nodes: XmlNode[]): Map<string, XmlElement[]> {
  const found = new Map<string, XmlElement[]>();
  const visit = (list: XmlNode[]): void => {
    for (const node of list) {
      if (node.type !== 'element') continue;
      const href = ANIMATIONS.has(node.tag) ? hrefOf(node) : undefined;
      if (href?.startsWith('#')) {
        const id = href.slice(1);
        found.set(id, [...(found.get(id) ?? []), node]);
      }
      visit(node.children);
    }
  };
  visit(nodes);
  return found;
}

function isGroupLevel(animation: XmlElement): boolean {
  return animation.tag === 'animateTransform' || animation.tag === 'animateMotion' || GROUP_LEVEL.has(animation.attrs['attributeName']);
}

/**
 * True when the animation waits for an event on its own target, as in
 * `begin="click"`. Moved to a single path it would only react to that path.
 */
function waitsForEvent(animation: XmlElement): boolean {
  return ['begin', 'end'].some((name) =>
    (animation.attrs[name] ?? '').split(';').some((part) => /^[a-z]+\s*([+-]|$)/i.test(part.trim()) && part.trim() !== 'indefinite'),
  );
}

/** Where an animation inside a shape has to go, or null if it has no place. */
function destination(animation: XmlElement, shapeTag: string): keyof AnimationPlan | null {
  const name = animation.attrs['attributeName'];
  if (hrefOf(animation) !== undefined || isGroupLevel(animation)) return 'group';
  if (waitsForEvent(animation)) return null;
  if (Object.keys(PAINT).includes(name)) return 'paint';
  return GEOMETRY[shapeTag]?.includes(name) ? 'geometry' : null;
}

/**
 * Sorts the animations of a shape, or returns null if one is not portable.
 * @param el The shape.
 * @param remote Animations elsewhere in the document that target it by id.
 */
export function planAnimations(el: XmlElement, remote: XmlElement[]): AnimationPlan | null {
  // These stay where they are and find the group through its id.
  if (!remote.every(isGroupLevel)) return null;

  const plan: AnimationPlan = { group: [], paint: [], geometry: [] };
  for (const node of el.children) {
    if (node.type !== 'element' || !ANIMATIONS.has(node.tag)) continue;
    const where = destination(node, el.tag);
    if (!where) return null;
    plan[where].push(node);
  }
  return plan;
}

/** The attributes of a container that SMIL animates, for its children to inherit. */
export function paintAnimatedBy(el: XmlElement, remote: XmlElement[]): string[] {
  const inside = el.children.filter((c): c is XmlElement => c.type === 'element' && ANIMATIONS.has(c.tag));
  return [...inside.filter((a) => hrefOf(a) === undefined), ...remote].flatMap((a) => a.attrs['attributeName'] ?? []);
}

/** Turns a parsed element into a node of the drawing, with attributes replaced. */
function toNode(el: XmlElement, attrs: Attrs = el.attrs): SVGNode {
  const attributes: Attrs = {};
  // Values are still in source form, i.e. escaped, but may have been quoted
  // with apostrophes.
  for (const [name, value] of Object.entries(attrs)) attributes[name] = value.replace(/"/g, '&quot;');
  const children = el.children.flatMap((c) => (c.type === 'element' ? [toNode(c)] : []));
  return { tag: el.tag, attributes, children };
}

/** Attaches a paint animation to the drawn paths carrying that paint. */
function attachPaint(animation: XmlElement, group: SVGNode, sets: OpSet[]): boolean {
  const names = PAINT[animation.attrs['attributeName']];
  let attached = false;
  sets.forEach((set, i) => {
    const attributeName = names[set.type];
    if (!attributeName) return;
    const attrs: Attrs = { ...animation.attrs, attributeName };
    if (attached) delete attrs['id']; // an id may only exist once
    group.children[i].children.push(toNode(animation, attrs));
    attached = true;
  });
  return attached;
}

/** The values a geometry animation runs through, or null if they are relative. */
function keyframes(animation: XmlElement, el: XmlElement): string[] | null {
  const a = animation.attrs;
  if (a['additive'] === 'sum' || a['accumulate'] === 'sum' || a['calcMode'] === 'paced') return null;
  if (animation.tag === 'set') return a['to'] ? [a['to']] : null;
  if (a['values'])
    return a['values']
      .split(';')
      .map((v) => v.trim())
      .filter(Boolean);
  const from = a['from'] ?? el.attrs[a['attributeName']];
  return from && a['to'] ? [from, a['to']] : null;
}

/** Everything about an animation except its values, in comparable form. */
function timingOf(animation: XmlElement): string {
  const timing = Object.entries(animation.attrs)
    .filter(([name]) => !VALUE_ATTRS.has(name))
    .sort();
  return animation.tag + JSON.stringify(timing);
}

/**
 * The shape's attributes at every keyframe. Several animations — `cx` next to
 * `cy` — can only share one `d` if they run in step.
 */
function geometryFrames(animations: XmlElement[], el: XmlElement): Attrs[] | null {
  const [first, ...rest] = animations;
  if (rest.some((a) => a.attrs['id'] || timingOf(a) !== timingOf(first))) return null;
  const tracks = animations.map((a) => keyframes(a, el));
  const count = tracks[0]?.length ?? 0;
  if (!count || tracks.some((t) => t?.length !== count)) return null;
  return Array.from({ length: count }, (_, i) => {
    const attrs = { ...el.attrs };
    animations.forEach((a, k) => {
      attrs[a.attrs['attributeName']] = tracks[k]![i];
    });
    return attrs;
  });
}

/** The operations of a path without their coordinates. */
function commands(set: OpSet): string {
  return set.type + set.ops.map((op) => op.op[0]).join('');
}

/** Animates `d` of every drawn path through the redrawn keyframes. */
function attachGeometry(
  animations: XmlElement[],
  el: XmlElement,
  group: SVGNode,
  sets: OpSet[],
  drawFrame: (attrs: Attrs) => Drawable | null,
  toPath: (set: OpSet) => string,
): boolean {
  const frames = geometryFrames(animations, el)?.map((attrs) => drawFrame(attrs)?.sets);
  if (!frames) return false;
  // With differing commands a browser jumps instead of interpolating.
  const shape = sets.map(commands).join();
  if (frames.some((frame) => frame?.map(commands).join() !== shape)) return false;

  const [first] = animations;
  const kept = Object.entries(first.attrs).filter(([name]) => name === 'id' || !VALUE_ATTRS.has(name));
  sets.forEach((_set, i) => {
    const values = frames.map((frame) => toPath(frame![i]).trim()).join(';');
    const attrs: Attrs = { ...Object.fromEntries(kept), attributeName: 'd', [first.tag === 'set' ? 'to' : 'values']: values };
    if (i > 0) delete attrs['id'];
    group.children[i].children.push(toNode(first, attrs));
  });
  return true;
}

/**
 * Moves a shape's animations onto its drawn replacement.
 *
 * @param plan The animations, sorted by `planAnimations`.
 * @param el The source shape.
 * @param group The drawn replacement: one child per operation set.
 * @param sets The operation sets `group` was rendered from.
 * @param drawFrame Draws the shape with other attributes but the same seed.
 * @param toPath Converts an operation set to path data.
 * @returns False if an animation could not be carried over.
 */
export function attachAnimations(
  plan: AnimationPlan,
  el: XmlElement,
  group: SVGNode,
  sets: OpSet[],
  drawFrame: (attrs: Attrs) => Drawable | null,
  toPath: (set: OpSet) => string,
): boolean {
  if (!plan.paint.every((animation) => attachPaint(animation, group, sets))) return false;
  if (plan.geometry.length && !attachGeometry(plan.geometry, el, group, sets, drawFrame, toPath)) return false;
  group.children.push(...plan.group.map((animation) => toNode(animation)));
  return true;
}
