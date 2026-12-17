/**
 * What roughen() promises about CSS animations: the replacement moves like the
 * shape did, or the shape is left as it was.
 */
import { describe, expect, it } from 'vitest';
import { parseKeyframes } from '../src/css-motion.js';
import { roughen } from '../src/roughen.js';

const doc = (css: string, body: string): string => `<svg viewBox="0 0 100 100"><style>${css}</style>${body}</svg>`;
const SPIN = '@keyframes spin{to{transform:rotate(360deg)}}';

/** The opening tag of the first group in the output. */
const group = (svg: string): string => /<g( [^>]*)?>/.exec(svg)?.[0] ?? '';
/** The opening tags of all drawn paths. */
const paths = (svg: string): string[] => svg.match(/<path [^>]*>/g) ?? [];

describe('parseKeyframes', () => {
  it('lists the properties of every rule, also prefixed and nested ones', () => {
    const css = '/* @keyframes no{to{x:1}} */@keyframes a{from{fill:red;opacity:0}50%{stroke : blue}}@media print{@-webkit-keyframes b{to{r:2}}}';
    expect([...parseKeyframes(css)].map(([name, props]) => [name, [...props]]))
      .toEqual([['a', ['fill', 'opacity', 'stroke']], ['b', ['r']]]);
  });
});

describe('motion of a shape', () => {
  it('reaches the group through the class, so that the document can still override it', () => {
    const css = `${SPIN}.w{animation:spin 2s infinite;transform-origin:50px 50px}`;
    expect(group(roughen(doc(css, '<rect class="w" width="9" height="9" fill="#f00"/>')))).toBe('<g class="w">');
  });

  it('is written inline where the selector names the element', () => {
    const css = `${SPIN}rect{animation:spin 2s infinite;transform-origin:50px 50px}`;
    expect(group(roughen(doc(css, '<rect width="9" height="9" fill="#f00"/>'))))
      .toBe('<g style="animation:spin 2s infinite;transform-origin:50px 50px">');
  });

  it('includes a transform that does not move', () => {
    expect(group(roughen(doc('rect{transform:translate(5px,0)}', '<rect width="9" height="9" fill="#f00"/>'))))
      .toContain('style="transform:translate(5px,0)"');
  });

  it('adds nothing to a shape without any', () => {
    expect(group(roughen(doc('.a{fill:red}', '<rect class="a" width="9" height="9"/>')))).toBe('<g>');
  });
});

describe('animated paint', () => {
  it('lets the outline inherit an animated stroke', () => {
    const css = '@keyframes c{to{stroke:#00f}}.w{animation:c 1s;stroke:#f00}';
    const out = roughen(doc(css, '<rect class="w" width="9" height="9" fill="none"/>'));
    expect(group(out)).toContain('stroke="#f00"');
    expect(paths(out).every((p) => !p.includes('stroke="'))).toBe(true);
  });

  it('draws a line along its declared length', () => {
    const css = '@keyframes d{to{stroke-dashoffset:0}}path{animation:d 1s;stroke-dasharray:1;stroke-dashoffset:1}';
    const out = roughen(doc(css, '<path d="M0 0 L50 50" pathLength="1" stroke="#000" fill="none"/>'));
    expect(group(out)).toContain('stroke-dashoffset:1');
    expect(paths(out)[0]).toContain('pathLength="1"');
  });

  it('keeps animated dashes off a sketched fill', () => {
    const css = '@keyframes d{to{stroke-dashoffset:9}}.w{animation:d 1s;stroke-dasharray:3}';
    const [sketch, outline] = paths(roughen(doc(css, '<rect class="w" width="20" height="20" fill="#f00" stroke="#000"/>')));
    expect(sketch).toContain('stroke-dasharray="none"');
    expect(outline).toContain('stroke-dasharray="3"');
  });

  const pulse = '@keyframes p{to{fill:#00f}}.w{animation:p 1s}';

  it('animates a solid fill, but leaves a shape alone whose fill would be sketched', () => {
    const shape = '<rect class="w" width="20" height="20" fill="#f00"/>';
    expect(group(roughen(doc(pulse, shape), { fillStyle: 'solid' }))).toContain('fill="#f00"');
    expect(roughen(doc(pulse, shape))).toContain(shape);
  });

  it.each([
    ['CSS', '<g class="w" fill="#f00">'],
    ['SMIL', '<g fill="#f00"><animate attributeName="fill" to="#00f" dur="1s"/>'],
  ])('lets paint animated on a surrounding group through (%s)', (_name, open) => {
    const own = '<rect width="20" height="20" fill="#0f0"/>';
    const out = roughen(doc(pulse, `${open}<rect width="20" height="20"/>${own}</g>`), { fillStyle: 'solid' });
    const [inheriting, fixed] = paths(out);
    expect(inheriting).not.toContain('fill=');
    expect(fixed).toContain('fill="#0f0"');
  });

  it('leaves a shape alone whose geometry is animated', () => {
    const shape = '<circle class="w" r="9" fill="#f00"/>';
    expect(roughen(doc('@keyframes g{to{r:20px}}.w{animation:g 1s}', shape))).toContain(shape);
  });
});
