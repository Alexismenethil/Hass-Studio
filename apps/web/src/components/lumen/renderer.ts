"use client";
import { FRAGMENT, MAX_TILES, VERTEX } from "./shader";

export type Tile = { src: string; tall: boolean };

/** Everything the shader needs for one frame. */
export type Frame = {
  time: number;
  intro: number;
  curve: number;
  zoom: number;
  pan: [number, number];
  /** A turn of the paper around the middle, in radians. */
  twist: number;
  card: number;
  squash: number;
  aber: number;
  dive: number;
  /** 0..1 the way into the light at the end of the dive. */
  light: number;
  clear: number;
  clearShape: [number, number];
  lens: [number, number, number, number];
  /** The glass squashed and stretched (x and y scale), for the mascot's jelly. */
  lensSquash: [number, number];
  /** 0..1 a burst of digital glitch. */
  glitch: number;
  /** Where the paper was touched (scene units), seconds since, and strength. */
  ripple: [number, number, number, number];
  /** Hassi's place, to clear the paper around it: centre and radius in scene units. */
  spot: [number, number, number];
};

/*
 * The atlas: every picture of the work on one 2048 px sheet, so the whole
 * opening is one texture and one draw. Website screens sit in the first five
 * rows; phone screens share the last strip. A phone gets the same sheet at
 * three quarters of the size: its bubble shows each picture smaller than
 * that anyway (the shader picks the mip level by size on screen), and the
 * sheet costs it about half the download, memory and upload.
 */
const sheetOf = (k: number) => ({
  sheet: Math.round(2048 * k),
  web: { ...tileSize(false, k), cols: 4, rows: 5, top: 0 },
  tall: { ...tileSize(true, k), cols: 10, rows: 1, top: Math.round(1600 * k) },
  bleed: Math.max(2, Math.round(4 * k)),
});
/** The size of a picture's place on a sheet of scale `k`: fetch it at that size. */
export const tileSize = (tall: boolean, k = 1) =>
  tall ? { w: Math.floor(204 * k), h: Math.floor(446 * k) } : { w: Math.floor(512 * k), h: Math.floor(320 * k) };

type Picture = { image: CanvasImageSource; width: number; height: number; close?: () => void };

/**
 * A picture, decoded before it is drawn. Fetched and decoded as a bitmap it is
 * decoded away from the main thread, so thirty of them do not freeze the page
 * while the opening is about to play; an <img> is the fallback.
 */
async function load(src: string): Promise<Picture | null> {
  if (typeof createImageBitmap === "function") {
    try {
      const res = await fetch(src, { mode: "cors", credentials: "omit", headers: { Accept: "image/webp,image/*,*/*;q=0.8" } });
      if (res.ok) {
        const bitmap = await createImageBitmap(await res.blob());
        return { image: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
      }
    } catch {
      /* The <img> below tries once more. */
    }
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () =>
      img
        .decode()
        .catch(() => {})
        .then(() => resolve({ image: img, width: img.naturalWidth, height: img.naturalHeight }));
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Draws a picture into a slot as "object-fit: cover", keeping its top. */
function drawCover(ctx: CanvasRenderingContext2D, pic: Picture, x: number, y: number, w: number, h: number) {
  const ir = pic.width / pic.height;
  const sr = w / h;
  let sw = pic.width;
  let sh = pic.height;
  let sx = 0;
  const sy = 0;
  if (ir > sr) {
    sw = sh * sr;
    sx = (pic.width - sw) / 2;
  } else sh = sw / sr;
  ctx.drawImage(pic.image, sx, sy, sw, sh, x, y, w, h);
}

export function createLumen(canvas: HTMLCanvasElement, scale = 1) {
  const { sheet: SHEET, web: WEB, tall: TALL, bleed: BLEED } = sheetOf(scale);
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    powerPreference: "high-performance",
  });
  if (!gl) return null;

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn(gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  };
  const vs = compile(gl.VERTEX_SHADER, VERTEX);
  const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT);
  if (!vs || !fs) return null;
  const program = gl.createProgram()!;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.bindAttribLocation(program, 0, "position");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);

  // One triangle that covers the screen.
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const at = (name: string) => gl.getUniformLocation(program, name);
  const u = {
    res: at("uRes"),
    time: at("uTime"),
    atlas: at("uAtlas"),
    atlasPx: at("uAtlasPx"),
    rect: at("uRect"),
    webCount: at("uWebCount"),
    tallCount: at("uTallCount"),
    lens: at("uLens"),
    lensSquash: at("uLensSquash"),
    glitch: at("uGlitch"),
    ripple: at("uRipple"),
    intro: at("uIntro"),
    curve: at("uCurve"),
    zoom: at("uZoom"),
    pan: at("uPan"),
    twist: at("uTwist"),
    card: at("uCard"),
    squash: at("uSquash"),
    aber: at("uAber"),
    dive: at("uDive"),
    light: at("uLight"),
    clear: at("uClear"),
    clearShape: at("uClearShape"),
    looks: at("uLooks"),
    spot: at("uSpot"),
  };

  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  // A pearl sheet until the pictures arrive.
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([234, 234, 230, 255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(u.atlas, 0);
  gl.uniform2f(u.atlasPx, 1, 1);
  const rects = new Float32Array(MAX_TILES * 4).fill(0);
  for (let i = 0; i < MAX_TILES; i++) rects.set([0, 0, 1, 1], i * 4);
  gl.uniform4fv(u.rect, rects);
  gl.uniform1i(u.webCount, 1);
  gl.uniform1i(u.tallCount, 0);
  gl.uniform1f(u.looks, 3);

  let lost = false;
  // Set once disposed: pictures that arrive after that are dropped, not drawn
  // onto a texture that no longer exists (React mounts twice in development).
  let dead = false;
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    lost = true;
  });

  /** Lays the pictures out on the sheet and uploads it. Resolves with how many made it. */
  const setTiles = async (tiles: Tile[]) => {
    const web = tiles.filter((t) => !t.tall).slice(0, WEB.cols * WEB.rows);
    const tall = tiles.filter((t) => t.tall).slice(0, TALL.cols * TALL.rows);
    const [webImages, tallImages] = await Promise.all([
      Promise.all(web.map((t) => load(t.src))),
      Promise.all(tall.map((t) => load(t.src))),
    ]);
    const release = () => [...webImages, ...tallImages].forEach((pic) => pic?.close?.());
    if (lost || dead) {
      release();
      return 0;
    }
    const sheet = document.createElement("canvas");
    sheet.width = SHEET;
    sheet.height = SHEET;
    const ctx = sheet.getContext("2d");
    if (!ctx) {
      release();
      return 0;
    }
    ctx.fillStyle = "#eaeae6";
    ctx.fillRect(0, 0, SHEET, SHEET);
    const list: number[] = [];
    let webCount = 0;
    let tallCount = 0;
    webImages.forEach((img) => {
      if (!img) return;
      const i = webCount++;
      const x = (i % WEB.cols) * WEB.w;
      const y = WEB.top + Math.floor(i / WEB.cols) * WEB.h;
      drawCover(ctx, img, x, y, WEB.w, WEB.h);
      list.push((x + BLEED) / SHEET, (y + BLEED) / SHEET, (WEB.w - BLEED * 2) / SHEET, (WEB.h - BLEED * 2) / SHEET);
    });
    tallImages.forEach((img) => {
      if (!img) return;
      const i = tallCount++;
      const x = (i % TALL.cols) * TALL.w;
      const y = TALL.top + Math.floor(i / TALL.cols) * TALL.h;
      drawCover(ctx, img, x, y, TALL.w, TALL.h);
      list.push((x + BLEED) / SHEET, (y + BLEED) / SHEET, (TALL.w - BLEED * 2) / SHEET, (TALL.h - BLEED * 2) / SHEET);
    });
    release();
    if (!webCount) return 0;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    if (aniso)
      gl.texParameterf(
        gl.TEXTURE_2D,
        aniso.TEXTURE_MAX_ANISOTROPY_EXT,
        Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)),
      );
    rects.fill(0);
    rects.set(list.slice(0, MAX_TILES * 4));
    gl.uniform4fv(u.rect, rects);
    gl.uniform2f(u.atlasPx, SHEET, SHEET);
    gl.uniform1i(u.webCount, webCount);
    gl.uniform1i(u.tallCount, tallCount);
    return webCount + tallCount;
  }

  const resize = (width: number, height: number) => {
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.uniform2f(u.res, width, height);
  }

  const render = (f: Frame) => {
    if (lost || dead) return;
    gl.uniform1f(u.time, f.time);
    gl.uniform1f(u.intro, f.intro);
    gl.uniform1f(u.curve, f.curve);
    gl.uniform1f(u.zoom, f.zoom);
    gl.uniform2f(u.pan, f.pan[0], f.pan[1]);
    gl.uniform1f(u.twist, f.twist);
    gl.uniform1f(u.card, f.card);
    gl.uniform1f(u.squash, f.squash);
    gl.uniform1f(u.aber, f.aber);
    gl.uniform1f(u.dive, f.dive);
    gl.uniform1f(u.light, f.light);
    gl.uniform1f(u.clear, f.clear);
    gl.uniform2f(u.clearShape, f.clearShape[0], f.clearShape[1]);
    gl.uniform4f(u.lens, f.lens[0], f.lens[1], f.lens[2], f.lens[3]);
    gl.uniform2f(u.lensSquash, f.lensSquash[0], f.lensSquash[1]);
    gl.uniform1f(u.glitch, f.glitch);
    gl.uniform4f(u.ripple, f.ripple[0], f.ripple[1], f.ripple[2], f.ripple[3]);
    gl.uniform3f(u.spot, f.spot[0], f.spot[1], f.spot[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Three looks for the prism, or one where the device cannot afford it. */
  const looks = (n: 1 | 3) => {
    if (!lost && !dead) gl.uniform1f(u.looks, n);
  };

  const dispose = () => {
    dead = true;
    gl.deleteTexture(texture);
    gl.deleteBuffer(buffer);
    gl.deleteVertexArray(vao);
    gl.deleteProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    // The context itself is left alone: the same canvas may be drawn on again
    // (React mounts twice in development), and the browser frees it with the canvas.
  };

  return { setTiles, resize, render, looks, dispose };
}
