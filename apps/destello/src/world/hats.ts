import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter } from "three";
import type { HatId } from "./ids";

/*
 * What Hassi can wear. Each is drawn round the head: 100 to one head, the
 * middle of the head at 0,0, y down, from -90 to 90 across and from -145 to
 * 35 down.
 */

const GORRO = `<defs>
<linearGradient id="a" x1="0" y1="0" x2="1" y2="0.7"><stop offset="0" stop-color="#ff7d8c"/><stop offset="0.45" stop-color="#ef3357"/><stop offset="1" stop-color="#b4143f"/></linearGradient>
<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="0.6" stop-color="#fbf8ff"/><stop offset="1" stop-color="#cfc6ec"/></linearGradient>
<radialGradient id="c" cx="0.36" cy="0.3" r="0.8"><stop offset="0" stop-color="#fff"/><stop offset="0.55" stop-color="#f7f3ff"/><stop offset="1" stop-color="#c9bfe8"/></radialGradient></defs>
<path fill="url(#a)" d="M-37-44C-38-76-22-107 4-108C30-109 52-92 57-66C58-60 50-58 47-64C43-73 36-77 32-74C36-66 38-56 37-44Z"/>
<path fill="none" stroke="#8f0f34" stroke-opacity="0.35" stroke-width="3" stroke-linecap="round" d="M31-73C25-82 15-88 5-89"/>
<path fill="none" stroke="#fff" stroke-opacity="0.45" stroke-width="5" stroke-linecap="round" d="M-29-68C-25-85-15-97-2-100"/>
<circle cx="54" cy="-61" r="10.5" fill="url(#c)"/>
<path fill="url(#b)" d="M-45-39C-50-49-41-56-35-53C-34-61-23-64-18-59C-14-67-3-68 1-62C6-68 17-66 20-59C26-64 36-60 36-52C44-55 50-47 45-39C47-31 38-27 33-32C28-26 20-28 18-35C13-30 4-32 1-38C-3-32-13-31-17-36C-20-28-29-27-33-32C-39-27-47-31-45-39Z"/>`;

/** The woolly cap of the highlands: ear flaps, bands of diamonds, three bobbles. */
const CHULLO = `<defs>
<linearGradient id="a" x1="0" y1="0" x2="1" y2="0.6"><stop offset="0" stop-color="#ff6d9d"/><stop offset="0.5" stop-color="#e8327c"/><stop offset="1" stop-color="#a81560"/></linearGradient>
<radialGradient id="p" cx="0.36" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffe58a"/><stop offset="0.6" stop-color="#ffc02e"/><stop offset="1" stop-color="#e08a12"/></radialGradient>
<radialGradient id="q" cx="0.36" cy="0.3" r="0.8"><stop offset="0" stop-color="#8ff0dc"/><stop offset="0.6" stop-color="#22b8a6"/><stop offset="1" stop-color="#12807a"/></radialGradient>
<clipPath id="k"><path d="M-57-20C-60-64-34-100 0-101C34-100 60-64 57-20C40-31 20-35 0-35C-20-35-40-31-57-20Z"/></clipPath></defs>
<path fill="none" stroke="#ffc83d" stroke-width="3.4" stroke-linecap="round" d="M-57 8C-60 14-58 18-60 23M57 8C60 14 58 18 60 23"/>
<circle cx="-60" cy="26" r="6.5" fill="url(#p)"/><circle cx="60" cy="26" r="6.5" fill="url(#p)"/>
<path fill="url(#a)" d="M-59-30C-66-12-64 6-57 11C-49 9-45-10-45-28ZM59-30C66-12 64 6 57 11C49 9 45-10 45-28Z"/>
<path fill="none" stroke="#ffc83d" stroke-width="3" d="M-57-22C-61-8-60 2-56 6M57-22C61-8 60 2 56 6"/>
<path fill="url(#a)" d="M-57-20C-60-64-34-100 0-101C34-100 60-64 57-20C40-31 20-35 0-35C-20-35-40-31-57-20Z"/>
<g clip-path="url(#k)"><path fill="none" stroke="#22b8a6" stroke-width="13" d="M-64-36C-42-49-20-53 0-53C20-53 42-49 64-36"/>
<path fill="none" stroke="#ffc83d" stroke-width="3" d="M-64-44C-42-57-20-61 0-61C20-61 42-57 64-44M-64-28C-42-41-20-45 0-45C20-45 42-41 64-28"/>
<path fill="#fff4dc" d="M-46-45l5-6 5 5-5 6ZM-29-50l5-6 5 5-5 6.500ZM-12-53l5-6 5 6-5 6ZM5-53l5-6 5 6-5 6ZM21-51l5-5 5 6-5 5ZM37-46l5-5 5 6-5 5Z"/>
<path fill="none" stroke="#fff4dc" stroke-width="3.200" stroke-linejoin="round" d="M-48-70l9-9 9 9 9-9 9 9 9-9 9 9 9-9 9 9 9-9 9 9 9-9 9 9"/></g>
<path fill="none" stroke="#fff" stroke-opacity="0.4" stroke-width="5" stroke-linecap="round" d="M-43-66C-37-82-25-92-11-95"/>
<circle cx="0" cy="-108" r="12.500" fill="url(#p)"/><circle cx="-13" cy="-101" r="7.500" fill="url(#q)"/><circle cx="13" cy="-101" r="7.500" fill="url(#q)"/>`;

/** Antlers on a band, with a sprig of holly. */
const CUERNOS = `<defs>
<linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d99a86"/><stop offset="1" stop-color="#a2627a"/></linearGradient>
<radialGradient id="r" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#ff9aa9"/><stop offset="0.5" stop-color="#f0325c"/><stop offset="1" stop-color="#b4143f"/></radialGradient></defs>
<g fill="none" stroke="url(#a)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"><path d="M-26-54C-30-76-46-84-48-112M-33-76C-46-76-60-82-66-94M-45-95C-40-102-34-108-33-118"/><path d="M26-54C30-76 46-84 48-112M33-76C46-76 60-82 66-94M45-95C40-102 34-108 33-118"/></g>
<g fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="3" stroke-linecap="round"><path d="M-31-66C-35-80-48-90-50-108M23-60C27-76 42-86 45-106"/></g>
<path fill="none" stroke="#f0325c" stroke-width="9" stroke-linecap="round" d="M-47-34C-32-55-14-58 0-58C14-58 32-55 47-34"/>
<path fill="none" stroke="#ff93a7" stroke-width="2.600" stroke-linecap="round" d="M-44-37C-30-55-13-60 0-60C13-60 30-55 44-37"/>
<path fill="#27a474" d="M-3-59C-13-72-29-69-32-60C-22-52-10-52-3-59ZM3-59C13-72 29-69 32-60C22-52 10-52 3-59Z"/>
<path fill="none" stroke="#0e6d4b" stroke-width="1.800" stroke-linecap="round" d="M-5-59C-14-62-22-62-28-60M5-59C14-62 22-62 28-60"/>
<circle cx="0" cy="-64" r="6.500" fill="url(#r)"/><circle cx="-6" cy="-55" r="6" fill="url(#r)"/><circle cx="6" cy="-55" r="6" fill="url(#r)"/>`;

/** A paper crown out of a cracker, in the studio's own colours. */
const CORONA = `<defs>
<linearGradient id="a" x1="0" y1="0" x2="1" y2="0.15"><stop offset="0" stop-color="#ffb37a"/><stop offset="0.28" stop-color="#ff7fc4"/><stop offset="0.55" stop-color="#a98bff"/><stop offset="0.8" stop-color="#6fb4ff"/><stop offset="1" stop-color="#5fe0c0"/></linearGradient>
<radialGradient id="g" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#fffbe0"/><stop offset="0.5" stop-color="#ffd65a"/><stop offset="1" stop-color="#f0a21e"/></radialGradient></defs>
<path fill="url(#a)" stroke="#fff" stroke-opacity="0.85" stroke-width="3" stroke-linejoin="round" d="M-49-37L-55-86L-31-65L-19-99L0-69L19-99L31-65L55-86L49-37C32-47 16-51 0-51C-16-51-32-47-49-37Z"/>
<path fill="none" stroke="#fff" stroke-opacity="0.75" stroke-width="3.400" d="M-49-45C-32-55-16-59 0-59C16-59 32-55 49-45"/>
<circle cx="-55" cy="-89" r="6" fill="url(#g)"/><circle cx="-19" cy="-102" r="6" fill="url(#g)"/><circle cx="19" cy="-102" r="6" fill="url(#g)"/><circle cx="55" cy="-89" r="6" fill="url(#g)"/><circle cx="0" cy="-72" r="4.500" fill="url(#g)"/>`;

const DRAWN: Record<HatId, string> = { gorro: GORRO, chullo: CHULLO, cuernos: CUERNOS, corona: CORONA, nada: "" };
export const hatSvg = (id: HatId, size = 512) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="-90 -145 180 180">${DRAWN[id]}</svg>`;

/** The hat as a picture for the card Hassi is drawn on. */
export async function hatPicture(id: HatId): Promise<CanvasTexture> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const image = new Image();
  image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(hatSvg(id));
  await image.decode().catch(() => undefined);
  canvas.getContext("2d")!.drawImage(image, 0, 0, 512, 512);
  const t = new CanvasTexture(canvas);
  t.premultiplyAlpha = true;
  t.generateMipmaps = true;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  return t;
}
