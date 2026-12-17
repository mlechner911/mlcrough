/**
 * What roughen() promises about SMIL: an animation is carried over, or the
 * shape is left as it was — it never disappears silently.
 */
import { describe, expect, it } from 'vitest';
import { roughen } from '../src/roughen.js';

const wrap = (body: string): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}</svg>`;
const TIMING = 'dur="2s" repeatCount="indefinite"';

/** The `values` of every `d` animation, split into keyframes. */
const frames = (svg: string): string[][] =>
  [...svg.matchAll(/attributeName="d"[^>]*? values="([^"]*)"|values="([^"]*)"[^>]*attributeName="d"/g)]
    .map((m) => (m[1] ?? m[2]).split(';'));

describe('animations that belong on the group', () => {
  it.each([
    `<animateTransform attributeName="transform" type="rotate" from="0" to="360" ${TIMING}></animateTransform>`,
    `<animate attributeName="opacity" values="1;0;1" ${TIMING}></animate>`,
    '<set attributeName="visibility" to="hidden" begin="click"></set>',
    '<animateMotion dur="2s"><mpath href="#track"></mpath></animateMotion>',
  ])('keeps %s', (animation) => {
    const out = roughen(wrap(`<rect width="20" height="10" fill="#f00">${animation}</rect>`));
    expect(out).not.toContain('<rect');
    expect(out).toContain(`${animation}</g>`);
  });

  it('leaves an animation on a surrounding group where it is', () => {
    const animation = `<animateTransform attributeName="transform" type="rotate" to="360" ${TIMING}/>`;
    expect(roughen(wrap(`<g>${animation}<rect width="9" height="9" fill="#f00"/></g>`))).toContain(`<g>${animation}`);
  });
});

describe('paint animations', () => {
  it('animates the stroke of a sketched fill, since that is what paints it', () => {
    const out = roughen(wrap(`<rect width="20" height="10" fill="#f00"><animate attributeName="fill" to="#00f" ${TIMING}/></rect>`));
    expect(out).toContain('<animate attributeName="stroke" to="#00f"');
  });

  it('animates the fill of a solid one', () => {
    const out = roughen(wrap(`<rect width="20" height="10" fill="#f00"><animate attributeName="fill" to="#00f" ${TIMING}/></rect>`), { fillStyle: 'solid' });
    expect(out).toContain('<animate attributeName="fill" to="#00f"');
  });

  it('keeps marching dashes on the outline only', () => {
    const out = roughen(wrap(`<rect width="20" height="10" fill="#f00" stroke="#000" stroke-dasharray="2 2"><animate attributeName="stroke-dashoffset" to="4" ${TIMING}/></rect>`));
    expect(out.match(/<animate /g)).toHaveLength(1);
  });
});

describe('geometry animations', () => {
  const polyline = `<polyline points="0,0 10,10 20,0" fill="none" stroke="#000"><animate attributeName="points" values="0,0 10,10 20,0;0,0 10,20 20,0;0,0 10,10 20,0" ${TIMING}/></polyline>`;

  it('redraws every keyframe so that a browser can interpolate them', () => {
    const [values, ...more] = frames(roughen(wrap(polyline)));
    expect(more).toEqual([]);
    expect(values).toHaveLength(3);
    expect(values[0]).not.toBe(values[1]);
    const commands = values.map((d) => d.replace(/[^A-Z]/g, ''));
    expect(new Set(commands).size).toBe(1);
  });

  it('wobbles alike in every keyframe, also with a random seed', () => {
    for (const seed of [1, 0]) {
      const out = roughen(wrap(polyline), { seed });
      const [values] = frames(out);
      expect(values[0]).toBe(values[2]);
      expect(out).toContain(` d="${values[0]}`);
    }
  });

  it('merges animations that run in step', () => {
    const out = roughen(wrap(`<line x1="0" y1="0" x2="9" y2="9" stroke="#000"><animate attributeName="x2" from="9" to="50" ${TIMING}/><animate attributeName="y2" from="9" to="30" ${TIMING}/></line>`));
    expect(frames(out)).toHaveLength(1);
  });
});

describe('animations that cannot be carried over', () => {
  it.each([
    ['a different rhythm per coordinate', '<line x2="9" y2="9" stroke="#000"><animate attributeName="x2" to="50" dur="1s"/><animate attributeName="y2" to="50" dur="3s"/></line>'],
    ['a relative value', '<circle r="9" stroke="#000"><animate attributeName="r" by="5" dur="1s"/></circle>'],
    ['a shape that starts at nothing', '<rect width="9" height="9" fill="#f00"><animate attributeName="height" from="0" to="9" dur="1s"/></rect>'],
    ['an attribute the replacement does not have', '<rect class="a" width="9" height="9" fill="#f00"><set attributeName="class" to="b"/></rect>'],
    ['paint the shape does not show', '<rect width="9" height="9" fill="none" stroke="#000"><animate attributeName="fill" to="#f00" dur="1s"/></rect>'],
    ['geometry animated from elsewhere', '<circle id="c" r="9" stroke="#000"/><animate href="#c" attributeName="r" to="5" dur="1s"/>'],
  ])('leaves the shape alone for %s', (_name, markup) => {
    expect(roughen(wrap(markup))).toContain(markup);
  });
});
