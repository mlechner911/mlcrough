type Point = [number, number];
declare class Random {
  private seed;
  constructor(seed: number);
  next(): number;
}
/**
 * Configuration object for MLCRough.
 */
interface Config {
  /** Optional default options for all drawing operations. */
  options?: Options;
}
/**
 * Supported fill styles for shapes.
 */
type FillStyle = "hachure" | "solid" | "zigzag" | "cross-hatch" | "dots" | "dashed" | "zigzag-line" | "multi-hachure" | "gradient" | "radial-gradient" | "multi-dots";
/**
 * Supported geometric shapes.
 */
type MLCRoughShape = "line" | "rectangle" | "ellipse" | "circle" | "linearPath" | "polygon" | "arc" | "curve" | "path";
/**
 * Options to customize the appearance of a shape.
 */
interface Options {
  /** Maximum distance from the actual line that the stroke can stray. */
  maxRandomnessOffset?: number;
  /** Numerical value indicating how rough the drawing is. 0 being smooth. */
  roughness?: number;
  /** Numerical value indicating how bowed the lines are. 0 being straight. */
  bowing?: number;
  /** Color of the stroke. */
  stroke?: string;
  /** Width of the stroke. */
  strokeWidth?: number;
  /** Numerical value for curve fitting. */
  curveFitting?: number;
  /** Numerical value for curve tightness. */
  curveTightness?: number;
  /** Number of steps to use when drawing a curve. */
  curveStepCount?: number;
  /** Color to fill the shape with. */
  fill?: string;
  /** Style of the fill. */
  fillStyle?: FillStyle;
  /** Weight of the fill stroke. */
  fillWeight?: number;
  /** Angle of the hachure lines. */
  hachureAngle?: number;
  /** Distance between hachure lines. */
  hachureGap?: number;
  /** Numerical value for path simplification. */
  simplification?: number;
  /** Offset for dashed strokes. */
  dashOffset?: number;
  /** Gap for dashed strokes. */
  dashGap?: number;
  /** Offset for zigzag strokes. */
  zigzagOffset?: number;
  /** Seed for the random number generator. */
  seed?: number;
  /** Array of numbers for stroke dash pattern. */
  strokeLineDash?: number[];
  /** Offset for the stroke dash pattern. */
  strokeLineDashOffset?: number;
  /** Array of numbers for fill dash pattern. */
  fillLineDash?: number[];
  /** Offset for the fill dash pattern. */
  fillLineDashOffset?: number;
  /** Disable multi-stroke for outline. */
  disableMultiStroke?: boolean;
  /** Disable multi-stroke for fill. */
  disableMultiStrokeFill?: boolean;
  /** Preserve vertices when drawing polygons/paths. */
  preserveVertices?: boolean;
  /** Number of decimal places to keep in SVG paths. */
  fixedDecimalPlaceDigits?: number;
  /** Gain for roughness when filling a shape. */
  fillShapeRoughnessGain?: number;
  /** Optional opacity for the stroke or fill. */
  opacity?: number;
  /** Optional range [min, max] for randomized opacity in multi-styled fills. */
  opacityRange?: [number, number];
}
/**
 * Options with all required fields resolved to their default values.
 */
interface ResolvedOptions extends Options {
  maxRandomnessOffset: number;
  roughness: number;
  bowing: number;
  stroke: string;
  strokeWidth: number;
  curveFitting: number;
  curveTightness: number;
  curveStepCount: number;
  fillStyle: FillStyle;
  fillWeight: number;
  hachureAngle: number;
  hachureGap: number;
  dashOffset: number;
  dashGap: number;
  zigzagOffset: number;
  seed: number;
  randomizer?: Random;
  disableMultiStroke: boolean;
  disableMultiStrokeFill: boolean;
  preserveVertices: boolean;
  fillShapeRoughnessGain: number;
  opacity?: number;
  opacityRange?: [number, number];
}
/** Supported operation types in a path. */
declare type OpType = "move" | "bcurveTo" | "lineTo" | "close";
/** Supported operation set types. */
declare type OpSetType = "path" | "fillPath" | "fillSketch";
/**
 * A single drawing operation.
 */
interface Op {
  /** Type of the operation. */
  op: OpType;
  /** Data for the operation (coordinates). */
  data: number[];
}
/**
 * A set of drawing operations.
 */
interface OpSet {
  /** Type of the operation set. */
  type: OpSetType;
  /** Array of operations. */
  ops: Op[];
  /** Optional size of the set. */
  size?: Point;
  /** Optional SVG path string. */
  path?: string;
  /** Optional local style overrides for this set. */
  options?: Options;
}
/**
 * Represents a drawable object that contains the shape type, options and drawing operations.
 */
interface Drawable {
  /** Type of the shape. */
  shape: MLCRoughShape;
  /** Resolved options used for drawing. */
  options: ResolvedOptions;
  /** Array of operation sets. */
  sets: OpSet[];
}
/**
 * Information about an SVG path.
 */
interface PathInfo {
  /** SVG path data (d attribute). */
  d: string;
  /** Stroke color. */
  stroke: string;
  /** Stroke width. */
  strokeWidth: number;
  /** Optional fill color. */
  fill?: string;
}
/**
 * Represents an abstract SVG node.
 */
interface SVGNode {
  /** Tag name of the node. */
  tag: string;
  /** Attributes of the node. */
  attributes: {
    [key: string]: string;
  };
  /** Children nodes. */
  children: SVGNode[];
}
/**
 * Interface for an SVG renderer.
 */
interface SVGRenderer<T> {
  /** Create an element with a tag and attributes. */
  createElement(tag: string, attrs: {
    [key: string]: string;
  }): T;
  /** Create a group element. */
  createGroup(): T;
  /** Append a child to a parent element. */
  appendChild(parent: T, child: T): void;
}
/**
 * The MLCRoughGenerator class provides methods to generate Drawable objects for various shapes.
 * These Drawables can then be rendered using a MLCRoughRenderer.
 */
declare class MLCRoughGenerator {
  private config;
  /** Default options for the generator. */
  defaultOptions: ResolvedOptions;
  constructor(config?: Config);
  /**
   * Generates a new random seed.
   */
  static newSeed(): number;
  private _o;
  private _d;
  /**
   * Draws a line between two points.
   * @param x1 x-coordinate of the first point.
   * @param y1 y-coordinate of the first point.
   * @param x2 x-coordinate of the second point.
   * @param y2 y-coordinate of the second point.
   * @param options Optional options to customize the line.
   */
  line(x1: number, y1: number, x2: number, y2: number, options?: Options): Drawable;
  /**
   * Draws a rectangle.
   * @param x x-coordinate of the top-left corner.
   * @param y y-coordinate of the top-left corner.
   * @param width Width of the rectangle.
   * @param height Height of the rectangle.
   * @param options Optional options to customize the rectangle.
   */
  rectangle(x: number, y: number, width: number, height: number, options?: Options): Drawable;
  /**
   * Draws an ellipse.
   * @param x x-coordinate of the center.
   * @param y y-coordinate of the center.
   * @param width Width of the ellipse.
   * @param height Height of the ellipse.
   * @param options Optional options to customize the ellipse.
   */
  ellipse(x: number, y: number, width: number, height: number, options?: Options): Drawable;
  /**
   * Draws a circle.
   * @param x x-coordinate of the center.
   * @param y y-coordinate of the center.
   * @param diameter Diameter of the circle.
   * @param options Optional options to customize the circle.
   */
  circle(x: number, y: number, diameter: number, options?: Options): Drawable;
  /**
   * Draws a linear path defined by a series of points.
   * @param points Array of points defining the path.
   * @param options Optional options to customize the path.
   */
  linearPath(points: Point[], options?: Options): Drawable;
  /**
   * Draws an arc.
   * @param x x-coordinate of the center.
   * @param y y-coordinate of the center.
   * @param width Width of the ellipse the arc is part of.
   * @param height Height of the ellipse the arc is part of.
   * @param start Start angle of the arc in radians.
   * @param stop Stop angle of the arc in radians.
   * @param closed Whether the arc should be closed.
   * @param options Optional options to customize the arc.
   */
  arc(x: number, y: number, width: number, height: number, start: number, stop: number, closed?: boolean, options?: Options): Drawable;
  /**
   * Draws a curve through a series of points.
   * @param points Array of points defining the curve.
   * @param options Optional options to customize the curve.
   */
  curve(points: Point[] | Point[][], options?: Options): Drawable;
  /**
   * Draws a polygon defined by a series of points.
   * @param points Array of points defining the polygon.
   * @param options Optional options to customize the polygon.
   */
  polygon(points: Point[], options?: Options): Drawable;
  /**
   * Draws an SVG path.
   * @param d SVG path data string.
   * @param options Optional options to customize the path.
   */
  path(d: string, options?: Options): Drawable;
  /**
   * Converts drawing operations to an SVG path string.
   * @param drawing The OpSet containing the operations.
   * @param fixedDecimals Optional number of decimal places to keep.
   */
  opsToPath(drawing: OpSet, fixedDecimals?: number): string;
  /**
   * Converts a Drawable to an array of PathInfo objects.
   * @param drawable The Drawable object to convert.
   */
  toPaths(drawable: Drawable): PathInfo[];
  private fillSketch;
  private _mergedShape;
}
/**
 * High-level class for rendering Drawables to SVG nodes or strings.
 */
declare class MLCRoughSVG<T> {
  private gen;
  private renderer;
  constructor(renderer: SVGRenderer<T>, config?: Config);
  /**
   * Renders a Drawable object using the current renderer.
   * @param drawable The Drawable object to render.
   */
  draw(drawable: Drawable): T;
  private fillSketch;
  /**
   * Returns the underlying MLCRoughGenerator instance.
   */
  get generator(): MLCRoughGenerator;
  /**
   * Returns default options used by the generator.
   */
  getDefaultOptions(): ResolvedOptions;
  /**
   * Converts drawing operations to an SVG path string.
   */
  opsToPath(drawing: OpSet, fixedDecimalPlaceDigits?: number): string;
  /** Draws a line. */
  line(x1: number, y1: number, x2: number, y2: number, options?: Options): T;
  /** Draws a rectangle. */
  rectangle(x: number, y: number, width: number, height: number, options?: Options): T;
  /** Draws an ellipse. */
  ellipse(x: number, y: number, width: number, height: number, options?: Options): T;
  /** Draws a circle. */
  circle(x: number, y: number, diameter: number, options?: Options): T;
  /** Draws a linear path. */
  linearPath(points: Point[], options?: Options): T;
  /** Draws a polygon. */
  polygon(points: Point[], options?: Options): T;
  /** Draws an arc. */
  arc(x: number, y: number, width: number, height: number, start: number, stop: number, closed?: boolean, options?: Options): T;
  /** Draws a curve. */
  curve(points: Point[] | Point[][], options?: Options): T;
  /** Draws an SVG path. */
  path(d: string, options?: Options): T;
}
/** How the plate behind a label is drawn. See `RoughenOptions.textBackground`. */
interface TextBackground {
  /** Colour of the plate. Defaults to white. */
  fill?: string;
  /** Space around the label, in user units. Defaults to 2. */
  padding?: number;
  /** Corner radius. Defaults to 0. */
  rx?: number;
  /** Opacity of the plate, 0 to 1. Defaults to fully opaque. */
  opacity?: number;
}
/** What roughen() knows about a shape when it asks the caller about it. */
interface ShapeInfo {
  /** Tag name of the source element, e.g. `rect`. */
  tag: string;
  /** Attributes of the source element. */
  attrs: Record<string, string>;
  /** Computed presentation properties after the cascade. */
  style: Record<string, string>;
  /** Running index of this shape in the document, from 0. */
  index: number;
}
interface RoughenOptions extends Options {
  /**
   * Called for every shape before it is redrawn. Return extra options to
   * merge in for this shape only, or `false` to pass the element through
   * unchanged.
   */
  onShape?: (shape: ShapeInfo) => Options | false | undefined | void;
  /**
   * Redraw shapes inside `<defs>`, `<marker>`, `<clipPath>` and friends too.
   * Off by default — see OPAQUE_SUBTREES.
   */
  includeDefs?: boolean;
  /**
   * Lay a plate of colour behind every label, so text stays readable where a
   * hachure fill runs underneath it.
   *
   * A colour string is shorthand for `{ fill: colour }`, `true` for a white
   * plate. Off by default.
   */
  textBackground?: boolean | string | TextBackground;
  /**
   * User units to add around the root `viewBox`.
   *
   * A sketched line wanders a little outside the shape it stands for, and
   * generated documents are usually cropped exactly to their content — so
   * without this, the outermost strokes are cut off by the viewport edge.
   * Defaults to `2 + 2 * roughness`; set 0 to keep the viewBox as it is.
   */
  padding?: number;
}
/**
 * Redraws every shape in an SVG document in a hand-drawn style.
 *
 * @param svg The source SVG document.
 * @param options Drawing options, plus `onShape` / `includeDefs`.
 * @returns The document with its shapes replaced, everything else untouched.
 */
export declare function roughen(svg: string, options?: RoughenOptions): string;
/**
 * Main entry point for MLCRough.
 */
declare const _default: {
  /**
   * Create a MLCRoughSVG instance that can generate SVGNodes.
   * @param config Optional configuration for the generator.
   */
  svgString(config?: Config): MLCRoughSVG<SVGNode>;
  /**
   * Create a MLCRoughGenerator instance for generating Drawables.
   * @param config Optional configuration for the generator.
   */
  generator(config?: Config): MLCRoughGenerator;
  /**
   * Generate a new random seed.
   */
  newSeed(): number;
  /**
   * Serialize an SVGNode to an SVG string.
   * @param node The SVGNode to serialize.
   */
  serialize(node: SVGNode): string;
  /**
   * Redraws every shape of an existing SVG document in a hand-drawn style.
   * Text, markers, gradients and the surrounding markup are left untouched.
   * @param svg The source SVG document.
   * @param options Drawing options, plus `onShape` and `includeDefs`.
   */
  roughen(svg: string, options?: RoughenOptions): string;
};
export { type Config, type Drawable, type FillStyle, type MLCRoughShape, type Op, type OpSet, type OpSetType, type OpType, type Options, type PathInfo, type Point, type ResolvedOptions, type RoughenOptions, type SVGNode, type SVGRenderer, type ShapeInfo, type TextBackground, _default as default };