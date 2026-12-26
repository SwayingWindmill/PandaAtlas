import type { Rgb } from "@/design/sun";

// Hills, pandas and one big word, back to front, in one GL canvas. expo-gl gives the same context on phones and the web.

/** The part of a texture a picture takes: left, top, width, height, each 0 to 1. */
export type Frame = readonly [left: number, top: number, width: number, height: number];
export const WHOLE: Frame = [0, 0, 1, 1];

const HILL_VERTEX = `#version 300 es
in vec2 p; uniform vec2 res; uniform vec4 box; out vec2 px;
void main(){ px = box.xy + p*box.zw; vec2 c = px/res*2.0-1.0; gl_Position = vec4(c.x,-c.y,0,1); }`;

const GRAIN = `float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }`;

const SKY_FRAGMENT = `#version 300 es
precision highp float; in vec2 px; out vec4 o;
uniform vec3 top, low, glow; uniform float horizon, dpr, phase, south; uniform vec3 sun, moon; ${GRAIN}
void main(){
  float t = clamp(px.y/horizon,0.0,1.0); vec3 c = mix(top, low, t*t);
  c = mix(c, glow, clamp((sun.z-distance(px,sun.xy))*dpr+0.5,0.0,1.0));
  vec2 m = (px-moon.xy)/moon.z; m.x *= south; float dm = length(m);
  if(dm<1.05){
    float inside = clamp((1.0-dm)*moon.z*dpr+0.5,0.0,1.0);
    float edge = cos(radians(phase))*sqrt(max(0.0,1.0-m.y*m.y)); float side = phase<180.0 ? m.x-edge : -m.x-edge;
    c = mix(c, vec3(1.0,0.96,0.80), inside*clamp(side*moon.z*dpr*0.7+0.5,0.0,1.0)*0.9);
  }
  o = vec4(c+(hash(floor(px*dpr))-0.5)*0.028,1); }`;

// `curve` is the same line as in land.ts.
const HILL_FRAGMENT = `#version 300 es
precision highp float; in vec2 px; out vec4 o;
uniform vec3 col; uniform float base, scale, seed, camera, middle, dpr, shadow; ${GRAIN}
float curve(float x, float s){ return sin(x*0.0062+s*4.7)*24.0 + sin(x*0.0141+s*9.1)*6.0; }
void main(){
  float d = px.y-base-curve((px.x-middle)/scale+camera, seed)*scale;
  if(shadow>0.5){ float a = d<0.0 ? pow(max(0.0,1.0+d/(30.0*scale)),2.2)*0.34 : 0.0; o = vec4(col*0.25,1.0)*a; return; }
  float rim = exp(-max(d,0.0)/(1.6+1.2*scale))*0.10;
  vec3 c = col*(1.0-0.13*clamp(d/(150.0*scale),0.0,1.0))+rim+(hash(floor(px*dpr))-0.5)*0.028;
  o = vec4(c,1)*clamp(d*dpr+0.5,0.0,1.0); }`;

const PICTURE_VERTEX = `#version 300 es
in vec2 p; uniform vec2 res; uniform vec4 box, frame; uniform float tilt; out vec2 t, q;
void main(){
  q = p; t = frame.xy + p*frame.zw; vec2 l = (p-vec2(0.5,1.0))*box.zw; float c = cos(tilt), s = sin(tilt);
  vec2 w = box.xy+vec2(box.z*0.5,box.w)+vec2(l.x*c-l.y*s,l.x*s+l.y*c); vec2 n = w/res*2.0-1.0; gl_Position = vec4(n.x,-n.y,0,1); }`;

// A picture keeps its light in red and its outline in green, so a plain JPEG carries both.
const PANDA_FRAGMENT = `#version 300 es
precision highp float; in vec2 t, q; out vec4 o;
uniform sampler2D tex; uniform vec3 black, white, haze; uniform float fog, foot;
void main(){
  vec4 s = texture(tex,t); float a = clamp((s.g-0.03)/0.94,0.0,1.0); if(a<0.004) discard;
  vec3 c = mix(mix(black,white,s.r), haze, fog); c = mix(c, haze*0.28, smoothstep(1.0-foot,1.0,q.y)*0.55); o = vec4(c,1)*a; }`;

const WORD_FRAGMENT = `#version 300 es
precision highp float; in vec2 t, q; out vec4 o; uniform sampler2D tex; uniform vec3 white; uniform float alpha;
void main(){ o = vec4(white,1)*(texture(tex,t).r*alpha); }`;

export interface Texture {
  handle: WebGLTexture;
}

export interface Sky {
  top: Rgb;
  low: Rgb;
  glow: Rgb;
  horizon: number;
  /** Middle and radius. */
  sun: readonly [x: number, y: number, radius: number];
  moon: readonly [x: number, y: number, radius: number];
  phase: number;
  southern: boolean;
}

export interface Coat {
  black: Rgb;
  white: Rgb;
  haze: Rgb;
  fog: number;
  foot: number;
  tilt: number;
}

type Uniforms = Record<string, WebGLUniformLocation | null>;
interface Program {
  program: WebGLProgram;
  at: Uniforms;
}

function build(gl: WebGL2RenderingContext, vertex: string, fragment: string, names: readonly string[]): Program {
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(kind);
    if (!shader) throw new Error("No shader");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "Shader failed");
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "p");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "Program failed");
  return { program, at: Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)])) };
}

export type Painter = ReturnType<typeof createPainter>;

export function createPainter(gl: WebGL2RenderingContext) {
  const sky = build(gl, HILL_VERTEX, SKY_FRAGMENT, ["res", "box", "top", "low", "glow", "horizon", "dpr", "phase", "south", "sun", "moon"]);
  const hill = build(gl, HILL_VERTEX, HILL_FRAGMENT, ["res", "box", "col", "base", "scale", "seed", "camera", "middle", "dpr", "shadow"]);
  const panda = build(gl, PICTURE_VERTEX, PANDA_FRAGMENT, ["res", "box", "frame", "tilt", "tex", "black", "white", "haze", "fog", "foot"]);
  const word = build(gl, PICTURE_VERTEX, WORD_FRAGMENT, ["res", "box", "frame", "tilt", "tex", "white", "alpha"]);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let width = 1;
  let height = 1;
  let dpr = 1;
  let current: Program | null = null;

  function start(program: Program): Uniforms {
    if (current !== program) gl.useProgram(program.program);
    current = program;
    gl.uniform2f(program.at.res!, width, height);
    return program.at;
  }
  const vector = (at: WebGLUniformLocation | null | undefined, [x, y, z]: readonly [number, number, number]) => gl.uniform3f(at!, x, y, z);
  const quad = () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  return {
    size(nextWidth: number, nextHeight: number) {
      width = nextWidth;
      height = nextHeight;
    },

    /** `source` is an image element on the web and a local file on a phone. */
    texture(source: TexImageSource): Texture {
      const handle = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, handle);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return { handle };
    },

    drop(texture: Texture) {
      gl.deleteTexture(texture.handle);
    },

    /** The first thing in every frame. The browser may have changed the canvas since the last one. */
    sky(paint: Sky) {
      dpr = gl.drawingBufferWidth / width;
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      const at = start(sky);
      gl.uniform4f(at.box!, 0, 0, width, height);
      vector(at.top, paint.top);
      vector(at.low, paint.low);
      vector(at.glow, paint.glow);
      vector(at.sun, paint.sun);
      vector(at.moon, paint.moon);
      gl.uniform1f(at.horizon!, paint.horizon);
      gl.uniform1f(at.phase!, paint.phase);
      gl.uniform1f(at.south!, paint.southern ? -1 : 1);
      gl.uniform1f(at.dpr!, dpr);
      quad();
    },

    /** One hill with the soft shadow it throws on what stands behind it. Nothing below `until` shows. */
    hill(colour: Rgb, base: number, scale: number, seed: number, camera: number, until: number) {
      const at = start(hill);
      const top = base - 32 * scale;
      vector(at.col, colour);
      gl.uniform1f(at.base!, base);
      gl.uniform1f(at.scale!, scale);
      gl.uniform1f(at.seed!, seed);
      gl.uniform1f(at.camera!, camera);
      gl.uniform1f(at.middle!, width / 2);
      gl.uniform1f(at.dpr!, dpr);
      gl.uniform1f(at.shadow!, 1);
      gl.uniform4f(at.box!, 0, top - 34 * scale, width, 100 * scale);
      quad();
      gl.uniform1f(at.shadow!, 0);
      gl.uniform4f(at.box!, 0, top, width, Math.max(1, Math.min(height, until) - top));
      quad();
    },

    panda(texture: Texture, frame: Frame, x: number, y: number, w: number, h: number, coat: Coat) {
      const at = start(panda);
      gl.bindTexture(gl.TEXTURE_2D, texture.handle);
      gl.uniform4f(at.box!, x, y, w, h);
      gl.uniform4f(at.frame!, ...frame);
      gl.uniform1f(at.tilt!, coat.tilt);
      vector(at.black, coat.black);
      vector(at.white, coat.white);
      vector(at.haze, coat.haze);
      gl.uniform1f(at.fog!, coat.fog);
      gl.uniform1f(at.foot!, coat.foot);
      quad();
    },

    word(texture: Texture, x: number, y: number, w: number, h: number, colour: Rgb, alpha: number) {
      const at = start(word);
      gl.bindTexture(gl.TEXTURE_2D, texture.handle);
      gl.uniform4f(at.box!, x, y, w, h);
      gl.uniform4f(at.frame!, ...WHOLE);
      gl.uniform1f(at.tilt!, 0);
      vector(at.white, colour);
      gl.uniform1f(at.alpha!, alpha);
      quad();
    },

    /** Ends the frame. A phone shows nothing until it is told to. */
    show() {
      gl.flush();
      (gl as { endFrameEXP?: () => void }).endFrameEXP?.();
    },
  };
}
