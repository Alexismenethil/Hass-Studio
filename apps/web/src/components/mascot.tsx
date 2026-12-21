"use client";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import type { Locale } from "@/lib/content";
import { createHassi, type HassiPose } from "./hassi-gl";
import {
  along,
  BUTTERFLY,
  flutterIn,
  flutterOut,
  GLASSES,
  HAT,
  holidays,
  juggled,
  MUG,
  SOAP,
  STEAM,
  type Point,
} from "./hassi-props";
import { after, cancelFrame, nextFrame, restsSlowly } from "@/lib/pace";

/*
 * Hassi, the studio's mascot: a little figure of flowing prism light with
 * eyes that glow (components/hassi-gl.ts draws it).
 *
 * It is alive the way a face is: it blinks (sometimes twice, and often when
 * its eyes jump somewhere new), its eyes dart to the pointer and its head
 * follows a moment later, it breathes, and it dozes off when left alone.
 * Left to itself it keeps busy: it hops, hums a tune, stretches, peeks
 * around, winks, sparkles, looks at its own hand, or takes out its laptop to
 * work on something, a little spinner turning while it types, and says when
 * it is done. It has its party pieces too (components/hassi-props.ts): it
 * blows a soap bubble, juggles bits, drinks a coffee that goes to its head,
 * rolls about curled up in a ball, wears sunglasses that drop from the sky,
 * goes cross-eyed at a butterfly on its nose, and comes up close to knock on
 * the glass and see who is there. In December it finds itself a hat.
 *
 * It notices things. A pointer that rushes past startles it, one that comes
 * slowly makes it curious; on it, it smiles, and falls in love if it stays.
 * A poke squashes it like jelly and makes it giggle; in the eye, it shuts that
 * eye, and in the belly it cannot stop laughing. Four quick pokes make it
 * dizzy, and it can be picked up and thrown, after which it bounces home.
 * Petted, it melts, and for long enough it floats; the pink stays on its
 * cheeks for a while. Its bubbles can be popped, one after another.
 * Scrolling wobbles it. It says good morning, afternoon or evening, welcomes
 * back a visitor it has met, and is glad when someone comes back to the tab.
 * While an idea is written it listens, and when it recognises what kind of
 * thing it is (a café, a shop, a game…) its eyes sparkle and it says so; said
 * hello, thanked or told it is loved in there, it answers.
 *
 * Its hands are small round mittens of light that pop out only when it needs
 * them: to wave, to cheer, to stretch, to think, to be shy and to type, when
 * they peek over the laptop's edge and bob on the keys.
 *
 * Where WebGL2 is missing a plainer CSS figure stands in. With reduced motion
 * it keeps still and only changes face.
 */

export type Mood =
  | "idle"
  | "listen"
  | "happy"
  | "poke"
  | "giggle"
  | "dizzy"
  | "love"
  | "wow"
  | "sleepy"
  | "pixel"
  | "sad"
  | "oops"
  | "wink"
  | "focus"
  | "think"
  | "shy"
  | "spark"
  | "curious"
  | "hum"
  | "pet"
  | "angry"
  | "pout"
  | "ouch"
  | "nosy"
  | "cool";

type Fx = "hearts" | "sparks" | "stars" | "notes" | "anger";

export type MascotHandle = {
  /** Looks that way: x right, y down, about -1..1. */
  look(x: number, y: number): void;
  /** A face for a while, then another (or back to rest). */
  feel(mood: Mood, ms?: number, then?: [Mood, number]): void;
  /** The face it rests in. */
  rest(mood: Mood): void;
  say(text: string, ms?: number): void;
  /** Takes out the laptop and types the line into its bubble, then keeps it up for `hold` ms. */
  write(text: string, opts?: { hold?: number; typo?: boolean }): Promise<void>;
  burst(kind?: Fx, n?: number): void;
  /** Wobbles the jelly. */
  kick(amount: number): void;
  /** Lets it float up and down by itself. */
  float(on: boolean): void;
  wave(ms?: number): void;
  cheer(ms?: number): void;
  /** Takes the laptop out (and opens it) or puts it away. */
  laptop(on: boolean): void;
  /** One key on the laptop, taking it out first if it has to. */
  key(): void;
  /** Curls up into a ball, as while sending something. */
  curl(on: boolean): void;
  /** Hears an idea as it is written; when it knows what kind of thing it is, it says so. */
  react(text: string): void;
  /** Hello, by the time of day, or welcoming back a visitor it has met before. */
  greet(ms?: number): void;
  /** Rests while it is hidden (the opening hides it as the reader flies in). */
  pause(on: boolean): void;
  /** Nothing on its mind just now: nobody handling it, not talking, not cross, not busy with something of its own. */
  free(): boolean;
  /** Where it has wandered to, in pixels from its place, and how big it looks (it comes close to the glass). */
  place(): { x: number; y: number; size: number };
};

export const SAYINGS = {
  es: {
    name: "Hassi",
    label: "Hassi, la mascota de HASS Studio: un toque para saludar",
    hello: "¡Hola! Soy Hassi",
    greet: ["¡Buenos días! Soy Hassi", "¡Buenas tardes! Soy Hassi", "¡Buenas noches! Soy Hassi"],
    again: "¡Hola otra vez! Te extrañé",
    back: "¡Volviste!",
    startle: ["¡Uy!", "¡Qué rápido!", "¡Ay!"],
    done: "¡Listo!",
    poke: ["¡Jiji!", "¡Cosquillas!", "¡Boop!", "¡Otra vez!", "¡Hola, hola!", "¡Ay, qué rico!"],
    dizzy: "Me mareo…",
    whirl: ["Todo da vueltas…", "¡Uff, qué mareo!", "Veo estrellitas…"],
    fly: "¡Wiii!",
    wake: "¡Uy! Me dormí",
    love: "¡Qué lindo!",
    ooh: "¡Ooh!",
    idea: "¡Qué buena idea!",
    contact: "¡Hola! Soy Hassi. ¿Me cuentas tu idea?",
    nice: (name: string) => "¡Mucho gusto, " + name + "!",
    service: "¡Me encanta!",
    listening: "Te escucho…",
    missing: "Falta un poquito…",
    sending: "Enviando…",
    sent: (name: string) => "¡Recibido" + (name ? ", " + name : "") + "! Te respondo pronto",
    error: "Uy, algo falló",
    pet: ["¡Mimitos!", "Aww…", "Mmm, qué rico", "¡Más, más!"],
    flip: "¡Tadá!",
    shake: ["¡Terremoto!", "¡Me mareo!", "¡Wooo!"],
    turn: "¡Todo gira!",
    slide: "¡Me resbalo!",
    copied: "¡Copiado!",
    offline: "Uy, se fue el internet…",
    online: "¡Volvió el internet!",
    sneeze: "¡Achís!",
    sorry: "Perdón…",
    awake: "¡Estoy despierto!",
    late: "¿Desvelándote? Soy Hassi",
    hi: ["¡Hola!", "¡Hola, hola!", "¡Holaaa!", "¡Qué bueno verte!", "¿Todo bien por ahí?"],
    laugh: ["¡Jajaja!", "¡Jijiji!", "¡Jaja, qué risa!"],
    /** What it types on its laptop for the visitor. */
    typed: ["¿Qué creamos hoy?", "Anotando ideas bonitas…", "Hoy toca algo increíble", "Un poema en CSS…", "Holaaa :)"],
    jokes: [
      "Soñé que era un píxel… ¡chiquitito!",
      "Mi color favorito: ¡todos!",
      "Hoy desperté en modo oscuro",
      "Funciono con café y píxeles",
      "Hecho a mano… pero digital",
    ],
    /** What it may say as it does things by itself. */
    acts: {
      hop: ["¡Hop!", "¡Boing!"],
      hum: ["♪ La, la, la", "♪ Tarará…"],
      stretch: ["Aaah…", "¡Qué rico estirarse!"],
      peek: ["¿Qué hay por aquí?", "¿Hola…?"],
      shine: ["¡Brillo!", "¡Estoy radiante!"],
      inspect: ["Mmm… ¿y esta manito?", "Qué manito tan linda"],
      think: ["Mmm… ¿y si…?", "Tengo una idea…"],
      dance: ["♪ ¡A bailar!", "¡Pasito a pasito!"],
      bubble: ["¡Una burbuja!", "Fuuu…"],
      juggle: ["¡Mira lo que sé hacer!", "Ceros y unos… ¡hop!"],
      cool: ["Modo genial: activado", "Estilo en 8 bits"],
      knock: ["Toc, toc…"],
      there: ["¿Hay alguien ahí?", "¿Me ves?", "¿Quién anda ahí?"],
      roll: ["¡Soy una bolita!", "¡Ahí voy!"],
      coffee: ["Un cafecito…"],
      coffeed: ["¡Energía al cien!", "¡Ahora sí!"],
      fly: ["¡Una mariposa!"],
      still: ["Shhh… no te muevas"],
      bye: ["¡Chau, amiguita!", "¡Vuelve pronto!"],
    },
    /** Poked in the eye or the belly, and a bit that lands on its head. */
    eye: ["¡Mi ojito!", "¡Ay, en el ojo no!", "¡Ese es mi ojo!"],
    belly: ["¡Jajaja, mi pancita!", "¡Ahí me da risa!", "¡La pancita no, jaja!"],
    bonk: ["¡Auch!", "¡Mi cabecita!"],
    cloud: "¡Estoy en las nubes!",
    caught: ["¡Ahí estás!", "¡Te encontré!"],
    /** Its soap bubbles, popped one after another. */
    pop: ["¡Pop!", "¡Plop!"],
    more: "¡Pop! ¿Otra?",
    row: (n: number) => "¡" + n + " seguidas!",
    popit: "¡Reviéntala!",
    away: "¡Se nos escapó!",
    record: (n: number) => "¡Nuevo récord: " + n + "!",
    hat: { christmas: "¡Feliz Navidad!", newyear: "¡Feliz Año Nuevo!" },
    mine: ["¡Cuidado con mi gorrito!", "¿Te gusta mi gorrito?"],
    friday: "¡Por fin es viernes!",
    battery: { low: "Nos queda poquita batería…", on: "¡Qué rico, energía!" },
    liked: (title: string) => "¿Te gustó " + title + "?",
    glitch: ["¿Viste eso?", "¿Qué fue eso?"],
    whoa: ["¡Agárrate!", "¡Wiii, da vueltas!"],
    nudge: "¿Me cuentas tu idea? Escríbela abajo",
    angry: ["¡Oye!", "¡Más despacio!", "¡Ay, con cuidado!", "¡Así no!"],
    enough: "¡Ya basta!",
    huff: "Hmph…",
    over: "Bueno… ya se me pasó",
    forgive: "Bueno… te perdono",
    /** What it works on by itself, a spinner turning beside the words. */
    notes: [
      "Diseñando",
      "Puliendo píxeles",
      "Mezclando colores",
      "Afinando curvas",
      "Soñando en RGB",
      "Ordenando ideas",
      "Probando botones",
      "Ajustando sombras",
      "Tomando un cafecito",
      "Dibujando",
    ],
  },
  en: {
    name: "Hassi",
    label: "Hassi, HASS Studio's mascot: tap to say hi",
    hello: "Hi! I'm Hassi",
    greet: ["Good morning! I'm Hassi", "Good afternoon! I'm Hassi", "Good evening! I'm Hassi"],
    again: "Hi again! I missed you",
    back: "You're back!",
    startle: ["Whoa!", "So fast!", "Eek!"],
    done: "Done!",
    poke: ["Hehe!", "That tickles!", "Boop!", "Again!", "Hello, hello!", "Ooh, nice!"],
    dizzy: "So dizzy…",
    whirl: ["Everything's spinning…", "Whoa, so dizzy!", "I'm seeing stars…"],
    fly: "Wheee!",
    wake: "Oops, I dozed off",
    love: "Aww!",
    ooh: "Ooh!",
    idea: "What a great idea!",
    contact: "Hi! I'm Hassi. Tell me your idea?",
    nice: (name: string) => "Nice to meet you, " + name + "!",
    service: "I love it!",
    listening: "I'm listening…",
    missing: "Almost there…",
    sending: "Sending…",
    sent: (name: string) => "Got it" + (name ? ", " + name : "") + "! Talk soon",
    error: "Oops, something failed",
    pet: ["Cuddles!", "Aww…", "Mmm, that's nice", "More, more!"],
    flip: "Ta-da!",
    shake: ["Earthquake!", "So dizzy!", "Whoa!"],
    turn: "Everything's spinning!",
    slide: "I'm sliding!",
    copied: "Copied!",
    offline: "Oops, the internet's gone…",
    online: "The internet's back!",
    sneeze: "Achoo!",
    sorry: "Excuse me…",
    awake: "I'm awake!",
    late: "Up late? I'm Hassi",
    hi: ["Hi!", "Hello, hello!", "Helloooo!", "So good to see you!", "All good out there?"],
    laugh: ["Hahaha!", "Hehehe!", "Haha, so funny!"],
    typed: ["What shall we make today?", "Jotting down lovely ideas…", "Something amazing today", "A poem in CSS…", "Hellooo :)"],
    jokes: [
      "I dreamt I was a pixel… tiny!",
      "Favourite colour? All of them!",
      "Woke up in dark mode today",
      "I run on coffee and pixels",
      "Handmade… but digital",
    ],
    acts: {
      hop: ["Hop!", "Boing!"],
      hum: ["♪ La, la, la", "♪ Hmm-hmm…"],
      stretch: ["Aaah…", "A good stretch!"],
      peek: ["What's over here?", "Hello…?"],
      shine: ["Sparkle!", "Feeling shiny!"],
      inspect: ["Hmm… this little hand?", "What a cute little hand"],
      think: ["Hmm… what if…?", "I've got an idea…"],
      dance: ["♪ Let's dance!", "Step by step!"],
      bubble: ["A bubble!", "Fooo…"],
      juggle: ["Look what I can do!", "Zeros and ones… hop!"],
      cool: ["Cool mode: on", "8-bit style"],
      knock: ["Knock, knock…"],
      there: ["Anybody there?", "Can you see me?", "Who's out there?"],
      roll: ["I'm a little ball!", "Here I go!"],
      coffee: ["A little coffee…"],
      coffeed: ["Fully charged!", "Now we're talking!"],
      fly: ["A butterfly!"],
      still: ["Shhh… don't move"],
      bye: ["Bye, little friend!", "Come back soon!"],
    },
    eye: ["My eye!", "Ow, not the eye!", "Hey, that's my eye!"],
    belly: ["Hahaha, my tummy!", "That's my ticklish spot!", "Not the tummy, haha!"],
    bonk: ["Ouch!", "My little head!"],
    cloud: "I'm on cloud nine!",
    caught: ["There you are!", "Found you!"],
    pop: ["Pop!", "Plop!"],
    more: "Pop! Another one?",
    row: (n: number) => n + " in a row!",
    popit: "Pop it!",
    away: "It got away!",
    record: (n: number) => "New record: " + n + "!",
    hat: { christmas: "Merry Christmas!", newyear: "Happy New Year!" },
    mine: ["Careful with my hat!", "Do you like my hat?"],
    friday: "It's finally Friday!",
    battery: { low: "We're low on battery…", on: "Mmm, energy!" },
    liked: (title: string) => "Did you like " + title + "?",
    glitch: ["Did you see that?", "What was that?"],
    whoa: ["Hold on tight!", "Wheee, it spins!"],
    nudge: "Tell me your idea? Type it below",
    angry: ["Hey!", "Easy there!", "Careful!", "Not like that!"],
    enough: "That's enough!",
    huff: "Hmph…",
    over: "Okay… I'm over it",
    forgive: "Okay… I forgive you",
    notes: [
      "Designing",
      "Polishing pixels",
      "Mixing colours",
      "Tuning curves",
      "Dreaming in RGB",
      "Sorting ideas",
      "Testing buttons",
      "Tweaking shadows",
      "Sipping coffee",
      "Doodling",
    ],
  },
};

/** The kinds of ideas Hassi recognises, matched on the words without accents. */
const IDEAS: { k: RegExp; es: string; en: string }[] = [
  { k: /\b(cafe|cafeteria|coffee|barista|latte|cafecito)/, es: "¡Me encanta el café!", en: "I love coffee!" },
  {
    k: /\b(restaurante?s?|comida|cocina|menu|carta|pizza|sushi|burger|hamburguesa|shawarma|food|bakery|panaderia|pasteleria|postres?|helad|restaurant)/,
    es: "¡Ñam, qué rico!",
    en: "Yum, sounds tasty!",
  },
  { k: /\b(tienda|ecommerce|e-commerce|shop|store|vender|ventas|catalogo|carrito)/, es: "¡Una tienda! Qué emoción", en: "A shop! How exciting" },
  { k: /\b(apps?|aplicacion|movil|celular|android|ios|mobile)\b/, es: "¡Una app! Ya me la imagino", en: "An app! I can picture it" },
  { k: /\b(juegos?|videojuegos?|games?|gaming|jugar)\b/, es: "¡Un juego! ¿Puedo jugar?", en: "A game! Can I play?" },
  {
    k: /\b(escuela|colegio|clases|curso|educa|aprend|ninos|kids|school|learn|course|academ)/,
    es: "¡A aprender jugando!",
    en: "Learning made fun!",
  },
  { k: /\b(viajes?|turismo|hotel|tours?|travel|trip|hostal)\b/, es: "¡Me voy de viaje!", en: "Pack my bags!" },
  { k: /\b(marca|logo|branding|identidad|brand)/, es: "¡Una marca con estilo!", en: "A brand with style!" },
  { k: /\b(sistema|software|dashboard|panel|crm|erp|inventario|gestion|system)/, es: "¡Orden y magia!", en: "Order and magic!" },
  { k: /\b(musica|banda|cancion|dj|music|band|song|concierto)/, es: "¡Con ritmo!", en: "With rhythm!" },
  { k: /\b(mascotas?|perros?|gatos?|veterinari|pets?|dogs?|cats?|vet)\b/, es: "¡Amo a los animalitos!", en: "I love little animals!" },
  { k: /\b(gym|gimnasio|fitness|deporte|entren|yoga|sport|workout)/, es: "¡A moverse!", en: "Let's move!" },
  { k: /\b(salud|clinica|doctor|medic|dental|dentista|psicolog|health|clinic)/, es: "¡Cuidando a todos!", en: "Taking care of everyone!" },
  { k: /\b(web|pagina|sitio|landing|portafolio|portfolio|website|site)/, es: "¡Una web bonita, ya verás!", en: "A lovely website, you'll see!" },
];

/** Little things said to it in the middle of an idea. The first that fits, once each. */
type Chat = "love" | "hate" | "holidays" | "name" | "thanks" | "laugh" | "hello";
const CHAT: { k: RegExp; is: Chat; es: string; en: string }[] = [
  { k: /\b(te (quiero|amo|adoro)|i love you|love you)\b/, is: "love", es: "¡Yo también te quiero!", en: "I love you too!" },
  { k: /\b(te odio|i hate you)\b/, is: "hate", es: "Auch… eso dolió", en: "Ouch… that hurt" },
  { k: /\b(feliz navidad|merry christmas)\b/, is: "holidays", es: "¡Feliz Navidad!", en: "Merry Christmas!" },
  { k: /\bhassi\b/, is: "name", es: "¿Me llamaste?", en: "Did you call me?" },
  { k: /\b(gracias|thanks|thank you)\b/, is: "thanks", es: "¡A ti, con cariño!", en: "Thank YOU!" },
  { k: /\b(ja(ja)+|je(je)+|ji(ji)+|ha(ha)+|he(he)+|lol)/, is: "laugh", es: "¡Jajaja!", en: "Hahaha!" },
  { k: /\b(hola+|holi+|buenas|buenos dias|hello+|hi|hey)\b/, is: "hello", es: "¡Hola, hola!", en: "Hello, hello!" },
];

type V4 = [number, number, number, number];
/**
 * One eye: open 0..1, smile (+ arc up, - arc down, asleep), size, and shape:
 * 1 the resting arch with its floor sloping down to the nose, 0 round, -1
 * worried (the arch turned over, its flat side rising to the nose).
 */
type Eye = V4;
type Face = { l: Eye; r: Eye; fx?: V4; fx2?: V4; blush?: number; tilt?: number; excite?: number };

const ARCH: Eye = [1, 0, 1, 1];
const ROUND: Eye = [1, 0, 1, 0];
const SMILE: Eye = [0.3, 1, 1, 0];
const FACES: Record<Mood, Face> = {
  idle: { l: ARCH, r: ARCH },
  listen: { l: [1, 0, 1.05, 0.55], r: [1, 0, 1.05, 0.55], tilt: 0.09 },
  happy: { l: SMILE, r: SMILE, blush: 0.65, excite: 0.4 },
  poke: { l: ROUND, r: ROUND, fx: [0, 0, 1, 0], blush: 0.85, excite: 0.7 },
  giggle: { l: SMILE, r: SMILE, blush: 0.9, excite: 0.6 },
  dizzy: { l: ROUND, r: ROUND, fx: [0, 1, 0, 0], excite: 0.8 },
  love: { l: ROUND, r: ROUND, fx: [1, 0, 0, 0], blush: 1, excite: 0.7 },
  wow: { l: [1, 0, 1.18, 0], r: [1, 0, 1.18, 0], excite: 0.5 },
  sleepy: { l: [0.1, -1, 1, 0.6], r: [0.1, -1, 1, 0.6], tilt: 0.13, excite: -0.3 },
  pixel: { l: ARCH, r: ARCH, fx: [0, 0, 0, 1], excite: 1 },
  sad: { l: [0.95, 0, 0.96, -0.85], r: [0.95, 0, 0.96, -0.85], tilt: 0.08, excite: -0.3 },
  oops: { l: [1, 0, 1.08, -0.45], r: [1, 0, 1.08, -0.45], tilt: -0.07 },
  wink: { l: ARCH, r: SMILE, blush: 0.6, tilt: 0.08 },
  focus: { l: [0.82, 0, 0.98, 1], r: [0.82, 0, 0.98, 1], excite: 0.2 },
  think: { l: [0.85, 0, 0.96, 1], r: [1, 0, 1.04, 0.4], tilt: -0.1 },
  shy: { l: [0.3, 1, 0.95, 0], r: [0.3, 1, 0.95, 0], blush: 1, tilt: 0.14 },
  spark: { l: ROUND, r: ROUND, fx2: [1, 0, 0, 0], blush: 0.4, excite: 0.9 },
  curious: { l: [1, 0, 1.08, 0.55], r: [1, 0, 1, 0.75], tilt: 0.1 },
  hum: { l: SMILE, r: SMILE, blush: 0.35, excite: 0.2 },
  pet: { l: SMILE, r: SMILE, blush: 1, tilt: 0.12, excite: 0.25 },
  // Cross: the eyes turned over and falling to the nose, a frown.
  angry: { l: [0.78, 0, 1.02, -1], r: [0.78, 0, 1.02, -1], fx2: [0, 1, 0, 0], blush: 0.55, excite: 0.7 },
  pout: { l: [0.8, 0, 0.96, -0.7], r: [0.8, 0, 0.96, -0.7], fx2: [0, 0.45, 0, 0], blush: 0.35, tilt: -0.1, excite: -0.1 },
  // One eye squeezed shut, the one that was poked (see winced).
  ouch: { l: [1, 0, 1.04, -0.3], r: [1, 0, 1.04, -0.3], fx2: [0, 0, 0, 1], blush: 0.5, excite: 0.4 },
  // Cross-eyed, at something on its nose.
  nosy: { l: [1, 0, 1.1, 0], r: [1, 0, 1.1, 0], fx2: [0, 0, 1, 0], blush: 0.3, excite: 0.2 },
  cool: { l: [0.9, 0, 1, 1], r: [0.9, 0, 1, 1], excite: 0.5 },
};
const NONE: V4 = [0, 0, 0, 0];
/** Feelings a passing glitch does not interrupt. */
const STRONG: Mood[] = ["angry", "pout", "pet", "love", "dizzy", "sad", "shy", "giggle"];

const ICONS: Record<Fx, string> = {
  hearts:
    "M12 21s-7.5-4.6-9.6-9.2C.8 8.2 3 4.5 6.6 4.5c2.2 0 3.8 1.2 5.4 3.1 1.6-1.9 3.2-3.1 5.4-3.1 3.6 0 5.8 3.7 4.2 7.3C19.5 16.4 12 21 12 21Z",
  sparks: "M12 1.5c.7 6 4.5 9.8 10.5 10.5-6 .7-9.8 4.5-10.5 10.5-.7-6-4.5-9.8-10.5-10.5 6-.7 9.8-4.5 10.5-10.5Z",
  stars: "M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8Z",
  notes: "M9 18.6a3.1 3.1 0 1 1-2.1-2.9V5.4L19.6 3v12.6a3.1 3.1 0 1 1-2.1-2.9V7.6L9 9.3Z",
  anger:
    "M10 2.5Q10.6 9.4 2.5 10v-2.4Q7.6 7.4 7.6 2.5ZM14 2.5q-.6 6.9 7.5 7.5v-2.4q-5.1-.2-5.1-5.1ZM10 21.5Q10.6 14.6 2.5 14v2.4q5.1.2 5.1 5.1ZM14 21.5q-.6-6.9 7.5-7.5v2.4q-5.1.2-5.1 5.1Z",
};
const TINTS = ["#ff6fa6", "#b593ff", "#7fa8ff", "#ff9f7a", "#4fd3b6", "#ffbf3f"];
/** The spinner that turns while it works, back and forth. */
const SPIN = ["·", "✢", "✳\uFE0E", "✶", "✻", "✽", "✻", "✶", "✳\uFE0E", "✢"];

/** How Hassi types a line: a letter at a time, and once two letters swapped, noticed and put right. */
type Stroke = { ch?: string; erase?: boolean; notice?: boolean; ms: number };
function strokes(text: string, typo: boolean): Stroke[] {
  const chars = Array.from(text);
  const letter = (c: string | undefined) => !!c && /\p{L}/u.test(c);
  let slip = -1;
  if (typo) {
    const spots: number[] = [];
    for (let i = 1; i < chars.length - 2; i++) {
      if (letter(chars[i]) && letter(chars[i + 1]) && chars[i] !== chars[i + 1]) spots.push(i);
    }
    // Early in the line, so the slip is seen.
    if (spots.length) slip = spots[(Math.random() * Math.min(spots.length, 5)) | 0];
  }
  const pace = (c: string) => 52 + Math.random() * 68 + (/[\s,.!?¡¿…]/.test(c) ? 120 : 0);
  const out: Stroke[] = [];
  chars.forEach((c, i) => {
    if (i === slip) {
      out.push({ ch: chars[i + 1], ms: pace(chars[i + 1]) });
      out.push({ ch: c, ms: 260 });
      out.push({ notice: true, ms: 420 });
      out.push({ erase: true, ms: 120 });
      out.push({ erase: true, ms: 180 });
    }
    out.push({ ch: c, ms: pace(c) });
  });
  return out;
}

/** What its hands are doing: hidden, on the keys, or a gesture. */
type Hands = "none" | "type" | "wave" | "cheer" | "stretch" | "think" | "shy" | "inspect" | "juggle" | "hold" | "knock";
/** What it does by itself now and then, and how often, relatively. */
type Act =
  | "hop"
  | "hum"
  | "stretch"
  | "peek"
  | "wink"
  | "shine"
  | "inspect"
  | "think"
  | "work"
  | "dance"
  | "sneeze"
  | "flip"
  | "doze"
  | "hello"
  | "laugh"
  | "type"
  | "joke"
  | "bubble"
  | "fly"
  | "cool"
  | "knock"
  | "roll"
  | "juggle"
  | "coffee"
  | "hat"
  | "tired";
const ACTS: [Act, number][] = [
  ["hop", 1.5],
  ["hum", 1.3],
  ["stretch", 1],
  ["peek", 1.1],
  ["wink", 0.9],
  ["shine", 0.9],
  ["inspect", 0.8],
  ["think", 0.8],
  ["work", 2],
  ["dance", 1.3],
  ["sneeze", 0.8],
  ["flip", 0.9],
  ["doze", 0.6],
  ["hello", 1.6],
  ["laugh", 1.3],
  ["type", 1.8],
  ["joke", 1.2],
  ["bubble", 1.6],
  ["fly", 1.4],
  ["cool", 1.2],
  ["knock", 1.4],
  ["roll", 1.1],
  ["juggle", 1.3],
  ["coffee", 1.2],
];
/** Its laptop's acts, for where it has one of its own to use. */
const DESK: Act[] = ["work", "type"];
/** Its party pieces: every other act or so is one of them. */
const SHOW: Act[] = ["bubble", "fly", "cool", "knock", "roll", "juggle", "coffee", "dance", "flip"];
/** What needs room about it, and what needs its hands and its lap free. */
const ROOM: Act[] = ["knock", "roll"];
const FREE: Act[] = ["juggle", "coffee", "flip", "roll"];

type Controller = MascotHandle & {
  hover(on: boolean): void;
  poke(): void;
  grab(e: PointerEvent): void;
  drag(e: PointerEvent): void;
  drop(e: PointerEvent, cancel?: boolean): void;
  dragged(): boolean;
  dispose(): void;
};

type Spring = { x: number; v: number };
const spring = (s: Spring, to: number, k: number, c: number, h: number) => {
  s.v += (k * (to - s.x) - c * s.v) * h;
  s.x += s.v * h;
};
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const near = (a: number[], b: readonly number[], k: number) => {
  for (let i = 0; i < a.length; i++) a[i] += (b[i] - a[i]) * k;
};
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Gravity for its hops, in pixels per second squared. */
const G = 5200;
/** How much bigger it looks, at most, once it has come up to the glass. */
const NEAR = 0.28;
/** Where the site's top bar ends, in pixels: its words stay under it. */
const BAR = 66;
/** Whether it has already said, this visit, that the battery is running out. */
let lowTold = false;

function alive(
  el: HTMLElement,
  o: {
    locale: Locale;
    bob: boolean;
    calm: boolean;
    /** Whether it has the room to come close and to roll about. */
    stage: boolean;
    notes: () => string[] | undefined;
    /** It has knocked on the glass, there on the screen. */
    knock: (x: number, y: number) => void;
  },
): Controller {
  const move = el.querySelector<HTMLElement>(".pet-move")!;
  const shade = el.querySelector<HTMLElement>(".pet-shadow");
  const canvas = el.querySelector<HTMLCanvasElement>(".pet-gl")!;
  const fx = el.querySelector<HTMLElement>(".pet-fx")!;
  const bubble = el.querySelector<HTMLElement>(".pet-say")!;
  const bubbleText = el.querySelector<HTMLElement>(".pet-say-t")!;
  const spinner = el.querySelector<HTMLElement>(".pet-spin")!;
  const lapBody = el.querySelector<HTMLElement>(".lap-body");
  // What it wears goes where its head goes; what flies about is on its own.
  const worn = el.querySelector<HTMLElement>(".pet-head")!;
  const air = el.querySelector<HTMLElement>(".pet-air")!;
  const words = SAYINGS[o.locale];
  const calm = o.calm;
  let bob = o.bob;
  let disposed = false;
  const now = () => performance.now();
  const born = now();
  // A phone draws fewer pixels, and a modest one a lighter flow of colours.
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const device = navigator as Navigator & { deviceMemory?: number };
  const modest = (device.hardwareConcurrency || 8) <= 4 || (device.deviceMemory ?? 8) <= 4;

  const gl = createHassi(canvas, 1.5, run);
  if (!gl) el.classList.add("no-gl");
  else if (modest) gl.detail(0);
  let box = 160;
  const rect = { x: 0, y: 0, w: 160, h: 160, at: -1e9 };
  const size = () => {
    box = el.clientWidth || 160;
    rect.at = -1e9;
    if (!gl) return;
    const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
    const px = Math.max(16, Math.round(box * 1.5 * dpr));
    gl.resize(px, px);
    run();
  };
  const sizes = new ResizeObserver(size);
  sizes.observe(el);
  // Where it is on screen, measured a few times a second at most.
  const measure = (t: number) => {
    if (t - rect.at < 250) return;
    rect.at = t;
    const b = el.getBoundingClientRect();
    rect.x = b.left;
    rect.y = b.top;
    rect.w = b.width;
    rect.h = b.height;
  };

  // Faces: one it rests in, and one for a while on top of it.
  let rest: Mood = "idle";
  let hovered = false;
  let sleeping = false;
  let curious = false;
  let temp: { mood: Mood; until: number; then?: [Mood, number] } | null = null;
  let mood: Mood = "idle";
  const face = { l: [...ARCH], r: [...ARCH], fx: [...NONE], fx2: [...NONE], blush: 0, tilt: 0, excite: 0 };

  // The laptop: out of the way, out, open, and on.
  const lap = { want: false, out: false, open: false, on: false, timers: [] as number[] };
  let lastKey = -1e9;

  // Blinks, declared early: a look can ask for one.
  let blinkAt = now() + 1400 + Math.random() * 1800;
  let blinkStart = -1;
  let blinkSlow = 1;
  let twice = false;

  const pick = (t: number): Mood => {
    if (temp && t >= temp.until) {
      const then = temp.then;
      temp = then ? { mood: then[0], until: t + then[1] } : null;
    }
    if (temp) return temp.mood;
    if (hovered) return "happy";
    if (sleeping) return "sleepy";
    if (lap.on && t - lastKey < 1400) return "focus";
    if (curious && rest === "idle") return "curious";
    return rest;
  };
  const show = (t: number) => {
    const m = pick(t);
    if (m !== mood) {
      mood = m;
      el.dataset.mood = m;
    }
  };
  /** In the middle of a strong feeling, which a passing reaction leaves alone. */
  const strong = () => !!temp && now() < temp.until && STRONG.includes(temp.mood);
  const feel = (m: Mood, ms = 900, then?: [Mood, number]) => {
    // A glitch passing through leaves a strong feeling as it was.
    if (m === "pixel" && temp && now() < temp.until && STRONG.includes(temp.mood)) return;
    temp = { mood: m, until: now() + ms, then };
    show(now());
    run();
  };

  // Words, said at once or typed; while it works, a spinner turns beside them.
  let sayUntil = 0;
  let job: { cancel(): void } | null = null;
  let spinTimer = 0;
  const spin = (on: boolean) => {
    window.clearInterval(spinTimer);
    spinTimer = 0;
    bubble.classList.toggle("is-working", on);
    spinner.textContent = on ? SPIN[4] : "";
    if (!on || calm) return;
    let i = 0;
    spinTimer = window.setInterval(() => {
      spinner.textContent = SPIN[++i % SPIN.length];
    }, 120);
  };
  const open = () => {
    if (!bubble.classList.contains("is-on")) {
      void bubble.offsetWidth;
      bubble.classList.add("is-on");
    }
  };
  // Where there is no room over it (a small phone, its hat on, close to the
  // glass) its words sit a little lower rather than go behind the top bar.
  const fit = () => {
    bubble.style.marginBottom = "";
    measure(now());
    if (rect.y < BAR) return;
    const k = 1 + closeTo * closest;
    const top = rect.y + rect.h / 2 - 0.25 * box * closest * closeTo + (bubble.offsetTop - box / 2) * k;
    if (top < BAR) bubble.style.marginBottom = ((top - BAR) / k).toFixed(1) + "px";
  };
  const say = (text: string, ms = 1900) => {
    job?.cancel();
    spin(false);
    bubbleText.textContent = text;
    fit();
    bubble.classList.remove("is-writing");
    bubble.classList.remove("is-on");
    void bubble.offsetWidth;
    bubble.classList.add("is-on");
    sayUntil = now() + ms;
    run();
  };

  const one = (list: readonly string[]) => list[(Math.random() * list.length) | 0];

  // Little things that pop out of it.
  const burst = (kind: Fx = "sparks", n = 5) => {
    if (calm) return;
    for (let i = 0; i < n; i++) {
      const s = document.createElement("span");
      s.className = "pet-bit" + (kind === "notes" ? " is-note" : "");
      const a = kind === "notes" ? -Math.PI / 2 + (Math.random() < 0.5 ? -0.7 : 0.7) : -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
      const d = box * (0.5 + Math.random() * 0.36);
      s.style.setProperty("--x", (Math.cos(a) * d).toFixed(0) + "px");
      s.style.setProperty("--y", (Math.sin(a) * d * 0.9).toFixed(0) + "px");
      s.style.setProperty("--r", ((Math.random() - 0.5) * 80).toFixed(0) + "deg");
      s.style.setProperty("--s", (0.7 + Math.random() * 0.6).toFixed(2));
      s.style.animationDelay = i * 40 + "ms";
      s.style.color = kind === "anger" ? "#ff4f5e" : TINTS[(Math.random() * TINTS.length) | 0];
      s.innerHTML = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="' + ICONS[kind] + '"/></svg>';
      s.addEventListener("animationend", () => s.remove(), { once: true });
      fx.appendChild(s);
    }
  };

  // Anything at all wakes it up; something done to it or with it also stops
  // whatever it was doing by itself.
  let lastActive = now();
  let lastDirect = now();
  const active = () => {
    lastActive = now();
    if (!sleeping) return;
    sleeping = false;
    feel("wow", 650, ["giggle", 900]);
    say(words.wake);
  };
  const busy = () => {
    lastDirect = now();
    active();
    stopAct();
  };

  // The things of its acts: each on a layer of its own, and put away (or let
  // go of) if the act is cut short.
  const things = new Map<HTMLElement, () => void>();
  const fade = (n: HTMLElement, ms = 240) => {
    things.delete(n);
    n.animate({ opacity: 0, scale: 0.6 }, { duration: ms, easing: "ease-in", fill: "forwards" }).onfinish = () => n.remove();
  };
  const thing = (kind: string, html: string, on: HTMLElement) => {
    const n = document.createElement("span");
    n.className = "hp " + kind;
    n.innerHTML = html;
    on.appendChild(n);
    things.set(n, () => fade(n));
    return n;
  };
  // Where its head is, as drawn (button halves from the middle, y up), and its turn.
  const headAt = { x: 0, y: 0.37, a: 0, s: 1 };
  /** Something its eyes follow: its bubble, a butterfly, the bits it juggles. */
  let watching: (() => Point | null) | null = null;

  // Springs: the jelly, the head that lags behind it, nods, the sway of
  // typing, the two hands on the keys, the throw and the hop; and how close
  // it has come to the glass, and how high it floats when it is petted.
  const jelly: Spring = { x: 0, v: 0 };
  const lag: Spring = { x: 0, v: 0 };
  const nod: Spring = { x: 0, v: 0 };
  const sway: Spring = { x: 0, v: 0 };
  const lifts: [Spring, Spring] = [
    { x: 0, v: 0 },
    { x: 0, v: 0 },
  ];
  const off = { x: 0, y: 0, vx: 0, vy: 0 };
  const hop = { y: 0, v: 0 };
  const close: Spring = { x: 0, v: 0 };
  let closeTo = 0;
  let closest = NEAR;
  const rise: Spring = { x: 0, v: 0 };
  let riseTo = 0;
  // Its weight goes from one side to the other now and then, and its breath
  // comes quicker or slower with its mood.
  const stance = { x: 0, to: 0, at: 0 };
  let breathing = 0;
  // Fondness: once petted it stays a little pink, and blinks slowly, for a while.
  let warmth = 0;
  // Which eye was poked: -1 the left one, 1 the right.
  let winced = 1;
  // Curled up and rolling, to one side, to the other and home; in pixels.
  let rolling: { at: number; ms: number; far: number } | null = null;
  const roam = { x: 0 };
  const round = { x: 0 };
  // The mug, and the sunglasses while it has them on.
  const cup = { el: null as HTMLElement | null, y: { x: -0.5, v: 0 } as Spring, to: -0.5, tip: { x: 0, v: 0 } as Spring, tipTo: 0 };
  let glasses: HTMLElement | null = null;
  let knockAt = -1e9;
  const kick = (amount: number) => {
    if (!calm) jelly.v += amount;
    run();
  };
  const jump = (high = 0.3) => {
    if (calm) return;
    hop.v = -Math.sqrt(2 * G * box * high);
    jelly.v -= 2.8;
    run();
  };
  // A somersault: a high jump, turning over once in the air.
  const flipping = { at: -1, ms: 0, dir: 1 };
  const flip = () => {
    if (calm || lap.on || flipping.at >= 0) return false;
    const v = Math.sqrt(2 * G * box * 0.55);
    hop.v = -v;
    jelly.v -= 2.4;
    flipping.at = now();
    flipping.ms = ((2 * v) / G) * 1000;
    flipping.dir = Math.random() < 0.5 ? -1 : 1;
    // Its words would turn over with it: they wait for the landing.
    if (sayUntil) {
      sayUntil = 0;
      bubble.classList.remove("is-on");
    }
    run();
    return true;
  };
  // A buzz in the hand, on a phone that can, for what is done to it directly.
  const buzz = (pattern: number | number[]) => {
    const n = navigator as Navigator & { userActivation?: { hasBeenActive: boolean } };
    if (!coarse || calm || !n.userActivation?.hasBeenActive || typeof n.vibrate !== "function") return;
    try {
      n.vibrate(pattern);
    } catch {
      /* Not allowed here: it simply does not buzz. */
    }
  };

  // Where it looks (x right, y down), and the head that follows the eyes.
  const gaze = { x: 0, y: 0, tx: 0, ty: 0, last: -1e9, wander: 0, jitter: 0, jx: 0, jy: 0 };
  const turn = { x: 0, y: 0 };
  const look = (x: number, y: number) => {
    const l = Math.hypot(x, y);
    const k = l > 1 ? 1 / l : 1;
    const nx = x * k;
    const ny = y * k;
    // A big jump of the eyes often comes with a blink.
    if (Math.hypot(nx - gaze.tx, ny - gaze.ty) > 0.75 && blinkStart < 0 && Math.random() < 0.35) {
      blinkAt = Math.min(blinkAt, now() + 30);
    }
    gaze.tx = nx;
    gaze.ty = ny;
    gaze.last = now();
  };
  const ptr = { x: 0, y: 0, t: 0, speed: 0, fresh: false, mouse: false };
  const watch = (e: PointerEvent) => {
    const t = now();
    const dt = Math.max(8, t - ptr.t);
    const v = (Math.hypot(e.clientX - ptr.x, e.clientY - ptr.y) / dt) * 1000;
    ptr.speed = ptr.t && t - ptr.t < 200 ? ptr.speed * 0.5 + v * 0.5 : 0;
    ptr.x = e.clientX;
    ptr.y = e.clientY;
    ptr.t = t;
    ptr.mouse = e.pointerType === "mouse" || e.pointerType === "pen";
    ptr.fresh = true;
    if (ptr.mouse && grip.id < 0 && !calm && seen) sweep(e.clientX, e.clientY, t);
    active();
    run();
  };
  window.addEventListener("pointermove", watch, { passive: true });
  window.addEventListener("pointerdown", watch, { passive: true });

  // On a phone, where there is no cursor to follow, it watches the finger
  // even while it scrolls the page, and feels the phone itself: tipped, its
  // eyes and body go the way it leans; shaken, it gets dizzy; turned on its
  // side, it is surprised. (Where the phone asks permission for its motion,
  // as an iPhone does, it is simply left out.)
  let touchAt = 0;
  const touch = (e: TouchEvent) => {
    const f = e.touches[0];
    const t = now();
    if (!f || t - touchAt < 50) return;
    touchAt = t;
    ptr.speed = 0;
    ptr.x = f.clientX;
    ptr.y = f.clientY;
    ptr.t = t;
    ptr.mouse = false;
    ptr.fresh = true;
    active();
    run();
  };
  const grav = { x: 0, y: 0, z: 0, ok: false };
  let jolts: number[] = [];
  let joltSign = 0;
  let shakenAt = 0;
  let lastShake = -1e9;
  const motion = (e: DeviceMotionEvent) => {
    if (calm || !seen || paused || document.hidden) return;
    const a = e.acceleration;
    let x = a?.x ?? null;
    let y = a?.y ?? null;
    let z = a?.z ?? 0;
    if (x === null || y === null) {
      // Only with gravity in it: gravity, followed slowly, is taken off.
      const g = e.accelerationIncludingGravity;
      if (!g || g.x === null || g.y === null) return;
      const gz = g.z ?? 0;
      if (!grav.ok) Object.assign(grav, { x: g.x, y: g.y, z: gz, ok: true });
      grav.x += (g.x - grav.x) * 0.1;
      grav.y += (g.y - grav.y) * 0.1;
      grav.z += (gz - grav.z) * 0.1;
      x = g.x - grav.x;
      y = g.y - grav.y;
      z = gz - grav.z;
    }
    if (Math.hypot(x, y, z) < 13) return;
    // A shake is a jolt one way and back, a few times over.
    const sign = Math.sign(Math.abs(x) > Math.abs(y) ? x : y);
    if (sign === joltSign) return;
    joltSign = sign;
    const t = now();
    jolts = jolts.filter((j) => t - j < 900);
    jolts.push(t);
    if (jolts.length < 4 || t < shakenAt) return;
    jolts = [];
    const again = t - lastShake < 20000;
    lastShake = t;
    shakenAt = t + 4500;
    off.vx += (Math.random() < 0.5 ? -1 : 1) * 700;
    if (again) {
      cross(words.enough);
      return;
    }
    busy();
    feel("dizzy", 2300, ["giggle", 900]);
    burst("stars", 6);
    kick(3.2);
    say(words.shake[(Math.random() * words.shake.length) | 0], 1800);
    buzz([24, 50, 24]);
  };
  // How the phone is usually held follows slowly, so only a tip shows.
  const held = { x: 0, y: 0, ok: false };
  const tip = { x: 0 };
  let tipTo = 0;
  let tipAt = 0;
  let slidAt = 0;
  const tilt = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null || calm || !seen || paused || document.hidden) return;
    const t = now();
    if (t - tipAt < 60) return;
    tipAt = t;
    const angle = (window.screen.orientation?.angle ?? 0) % 360;
    const gx = angle === 90 ? e.beta : angle === 180 ? -e.gamma : angle === 270 ? -e.beta : e.gamma;
    const gy = angle === 90 ? -e.gamma : angle === 180 ? -e.beta : angle === 270 ? e.gamma : e.beta;
    if (!held.ok) {
      Object.assign(held, { x: gx, y: gy, ok: true });
      return;
    }
    held.x += (gx - held.x) * 0.035;
    held.y += (gy - held.y) * 0.035;
    const dx = gx - held.x;
    const dy = gy - held.y;
    tipTo = Math.abs(dx) < 4 ? 0 : clamp(dx / 70, -0.16, 0.16);
    // A finger, the visitor's typing or a hand on it come first; what it is
    // doing by itself does not.
    if ((Math.abs(dx) < 5 && Math.abs(dy) < 6) || t - ptr.t < 2500 || grip.id >= 0 || (lap.on && !acting)) return;
    look(clamp(dx / 22, -1, 1), clamp(dy / 30, -0.8, 0.8));
    active();
    if (Math.abs(dx) > 26 && t > slidAt && !strong()) {
      slidAt = t + 20000;
      busy();
      feel("wow", 520, ["oops", 700]);
      say(words.slide, 1300);
    }
    run();
  };
  const turned = () => {
    held.ok = false;
    if (calm || !seen || paused) return;
    window.setTimeout(() => {
      if (disposed) return;
      busy();
      feel("dizzy", 1200, ["wow", 500]);
      kick(2.6);
      say(words.turn, 1500);
    }, 350);
  };
  if (coarse) {
    window.addEventListener("touchstart", touch, { passive: true });
    window.addEventListener("touchmove", touch, { passive: true });
    window.addEventListener("devicemotion", motion);
    window.addEventListener("deviceorientation", tilt);
    window.screen.orientation?.addEventListener("change", turned);
  }

  // Something copied, the connection lost and found again: it notices.
  const copied = () => {
    if (!seen || paused) return;
    feel("wink", 900, ["happy", 700]);
    burst("sparks", 3);
    kick(1.6);
    say(words.copied, 1300);
  };
  const offline = () => {
    if (!seen || paused) return;
    busy();
    feel("sad", 3200);
    say(words.offline, 3000);
  };
  const online = () => {
    if (!seen || paused) return;
    busy();
    feel("happy", 1300);
    burst("sparks", 4);
    kick(2.4);
    say(words.online, 1900);
  };
  document.addEventListener("copy", copied);
  window.addEventListener("offline", offline);
  window.addEventListener("online", online);

  // Hands: hidden, on the keys while the laptop is open, or a gesture.
  let handTemp: Hands = "none";
  let handUntil = 0;
  const handAt = [
    [-0.5, -0.62, 0.25],
    [0.5, -0.62, -0.25],
  ];
  const handSize: [Spring, Spring] = [
    { x: 0, v: 0 },
    { x: 0, v: 0 },
  ];
  const gesture = (h: Hands, ms: number) => {
    handTemp = h;
    handUntil = now() + ms;
    run();
  };
  const wave = (ms = 1600) => gesture("wave", ms);
  const cheer = (ms = 1800) => gesture("cheer", ms);

  // The laptop.
  const later = (fn: () => void, ms: number) => {
    lap.timers.push(window.setTimeout(fn, calm ? 0 : ms));
  };
  const laptop = (on: boolean) => {
    // Already on its way there: let it get there.
    if (on === lap.want) return;
    lap.want = on;
    lap.timers.forEach((id) => window.clearTimeout(id));
    lap.timers = [];
    if (on) {
      if (!lap.out) {
        lap.out = true;
        el.classList.add("has-lap");
        kick(1.2);
      }
      later(() => {
        lap.open = true;
        el.classList.add("lap-open");
        run();
      }, 280);
      later(() => {
        lap.on = true;
        el.classList.add("lap-on");
        run();
      }, 720);
    } else if (lap.out) {
      lap.on = false;
      el.classList.remove("lap-on");
      later(() => {
        lap.open = false;
        el.classList.remove("lap-open");
        run();
      }, 120);
      later(() => {
        lap.out = false;
        el.classList.remove("has-lap");
        run();
      }, 640);
    }
    run();
  };

  // A key: a hand hops up off the keys and comes down on one, the laptop
  // gives a little, and a bit flies off the screen.
  let hand = 0;
  let lastBit = 0;
  let glow = 0;
  const press = (glyph?: string) => {
    const t = now();
    if (!lap.want) laptop(true);
    lastKey = t;
    hand ^= 1;
    if (!calm) {
      lifts[hand].v += 3.6;
      sway.v += (hand ? 1 : -1) * 0.24;
      nod.v -= 0.28;
      glow = 1;
      // The laptop gives a pixel and a half. A phone leaves that out: too small
      // to see there, and each one would cost the page a frame of its own.
      if (!restsSlowly())
        lapBody?.animate?.([{ translate: "0 0" }, { translate: "0 1.4px" }, { translate: "0 0" }], { duration: 120 });
      if (glyph !== "" && t - lastBit > 70) {
        lastBit = t;
        const b = document.createElement("span");
        b.className = "pet-key";
        b.textContent = glyph ?? (Math.random() < 0.5 ? "0" : "1");
        // Out of the laptop's sides, away from the face.
        const side = Math.random() < 0.5 ? -1 : 1;
        b.style.setProperty("--kx", (side * (16 + Math.random() * 10)).toFixed(0) + "%");
        b.style.setProperty("--kd", (side * (22 + Math.random() * 34)).toFixed(0) + "px");
        b.style.setProperty("--ky", (-18 - Math.random() * 26).toFixed(0) + "px");
        b.style.color = TINTS[(Math.random() * TINTS.length) | 0];
        b.addEventListener("animationend", () => b.remove(), { once: true });
        fx.appendChild(b);
      }
    }
    show(t);
    run();
  };

  /** Types a line into the bubble; resolves true once it is all there, false if cut short. */
  const writeLine = (text: string, opts: { hold?: number; typo?: boolean; working?: boolean } = {}) =>
    new Promise<boolean>((resolve) => {
      job?.cancel();
      const hold = opts.hold ?? 2400;
      let over = false;
      // Each key comes in the shared frame (lib/pace), with the face's own.
      let stop = () => {};
      const end = (whole: boolean) => {
        if (over) return;
        over = true;
        stop();
        bubble.classList.remove("is-writing");
        if (!whole) spin(false);
        if (job === me) job = null;
        resolve(whole);
      };
      const me = { cancel: () => end(false) };
      job = me;
      spin(!!opts.working);
      if (calm) {
        laptop(true);
        bubbleText.textContent = text;
        open();
        sayUntil = now() + hold;
        end(true);
        run();
        return;
      }
      const list = strokes(text, opts.typo !== false);
      let i = 0;
      let typed = "";
      const begin = lap.on ? 140 : 900;
      laptop(true);
      bubbleText.textContent = "";
      fit();
      bubble.classList.add("is-writing");
      open();
      sayUntil = Infinity;
      const tick = () => {
        if (over) return;
        const s = list[i++];
        if (!s) {
          sayUntil = now() + hold;
          end(true);
          return;
        }
        if (s.notice) feel("oops", 520);
        else if (s.erase) {
          typed = Array.from(typed).slice(0, -1).join("");
          bubbleText.textContent = typed;
          press("");
        } else if (s.ch !== undefined) {
          typed += s.ch;
          bubbleText.textContent = typed;
          press(s.ch.trim() ? s.ch : "");
        }
        stop = after(s.ms, tick);
      };
      stop = after(begin, tick);
    });

  // Curling up into a ball.
  let curlTo = 0;
  const curl = (on: boolean) => {
    curlTo = on ? 1 : 0;
    el.classList.toggle("is-curled", on);
    if (!on) kick(2.6);
    run();
  };

  // Dizzy: spiral eyes and stars, then a giggle. Made dizzier while it is.
  const dizzyNow = () => !!temp && temp.mood === "dizzy" && now() < temp.until;
  const whirl = (line: string) => {
    if (dizzyNow()) {
      temp!.until = Math.max(temp!.until, now() + 1200);
      kick(2.4);
      burst("stars", 2);
      return;
    }
    feel("dizzy", 2400, ["giggle", 900]);
    burst("stars", 7);
    kick(3);
    say(line, 2000);
    buzz([18, 40, 18]);
  };

  // A point of the screen in Hassi's own box, -1..1, up being up.
  const within = (x: number, y: number): Point => {
    measure(now());
    return [
      ((x - rect.x - off.x - roam.x) / rect.w) * 2 - 1,
      1 - ((y - rect.y - off.y - hop.y) / rect.h) * 2,
    ];
  };
  // Where a press falls on it, as it is drawn just then: one of its eyes, its
  // belly, its hat or its head.
  type Spot = "left" | "right" | "belly" | "hat" | "head";
  const spotOf = (x: number, y: number): Spot => {
    const [px, py] = within(x, y);
    const dx = px - headAt.x;
    const dy = py - headAt.y;
    const c = Math.cos(headAt.a);
    const n = Math.sin(headAt.a);
    const hx = dx * c + dy * n - gaze.x * 0.1;
    const hy = dy * c - dx * n + 0.075 + gaze.y * 0.075;
    if (Math.hypot(hx + 0.249, hy) < 0.2) return "left";
    if (Math.hypot(hx - 0.249, hy) < 0.2) return "right";
    if (hat && dy > 0.4) return "hat";
    return py < -0.34 ? "belly" : "head";
  };

  // Pokes: a few quick ones make it dizzy; two alone, a somersault. One in
  // the eye shuts it, and one in the belly makes it laugh and laugh.
  let clicks: number[] = [];
  let foundAt = -1e9;
  let flipTimer = 0;
  let pokeTimers: number[] = [];
  const poke = () => {
    const t = now();
    // Come up close to see who was there, and there you are.
    const found = acting === "knock" || t - foundAt < 900;
    busy();
    window.clearTimeout(flipTimer);
    pokeTimers.forEach((id) => window.clearTimeout(id));
    pokeTimers = [];
    if (dizzyNow()) {
      whirl(words.dizzy);
      return;
    }
    if (t < crossUntil) {
      kick(2);
      burst("anger", 1);
      return;
    }
    clicks = clicks.filter((c) => t - c < 1500);
    clicks.push(t);
    kick(3.4);
    if (clicks.length >= 4) {
      clicks = [];
      whirl(words.dizzy);
      return;
    }
    // Two quick ones and no more: a somersault, once no third has come.
    if (clicks.length === 2 && t - clicks[0] < 340)
      flipTimer = window.setTimeout(() => {
        if (disposed || clicks.length !== 2 || !flip()) return;
        feel("wow", 380, ["happy", 900]);
        buzz(12);
      }, 300);
    if (found) {
      feel("wow", 420, ["happy", 1500]);
      burst("sparks", 5);
      cheer(1500);
      say(one(words.caught), 1900);
      buzz(12);
      return;
    }
    // By the keyboard there is no place to it: a poke on the head.
    const spot: Spot = t - grip.downAt < 900 ? grip.spot : "head";
    if (spot === "left" || spot === "right") {
      // It shuts that eye and shrinks away from the finger.
      winced = spot === "left" ? -1 : 1;
      feel("ouch", 760, ["oops", 700]);
      sway.v += winced * 1.5;
      nod.v += 1.4;
      look(winced * -0.35, 0.15);
      buzz([10, 40, 10]);
      if (Math.random() < 0.75) say(one(words.eye), 1500);
      return;
    }
    if (spot === "belly") {
      // Ticklish: it shakes with laughter.
      feel("giggle", 1700, ["happy", 500]);
      kick(1.4);
      for (let i = 0; i < 5; i++)
        pokeTimers.push(
          window.setTimeout(() => {
            if (disposed) return;
            kick(i % 2 ? 1.7 : -1.5);
            sway.v += i % 2 ? 1 : -1;
          }, 150 + i * 190),
        );
      burst("sparks", 2);
      buzz([8, 40, 8, 40, 8]);
      if (Math.random() < 0.75) say(one(words.belly), 1700);
      return;
    }
    buzz(8);
    nod.v -= 1.6;
    if (spot === "hat") {
      tipHat(0.5);
      feel("oops", 520, ["giggle", 1000]);
      if (Math.random() < 0.8) say(one(words.mine), 1700);
      return;
    }
    tipHat(0.16);
    feel("poke", 320, ["giggle", 1100]);
    burst(Math.random() < 0.5 ? "hearts" : "sparks", 3 + ((Math.random() * 3) | 0));
    if (Math.random() < 0.6) say(one(words.poke));
  };

  // Hover: a smile, and love if the pointer stays.
  let hoverAt = 0;
  let loved = false;
  const hover = (on: boolean) => {
    busy();
    hovered = on;
    if (on) {
      hoverAt = now();
      loved = false;
      kick(1.4);
    } else if (petting && grip.id < 0) petEnd(true);
    show(now());
    run();
  };

  // Petted (a finger held still on it, or gentle strokes over its head): it
  // melts, purrs and fills with hearts. Cross, it forgives.
  let petting = false;
  let holdTimer = 0;
  let purrTimer = 0;
  const petStart = () => {
    if (petting || disposed) return;
    petting = true;
    const sulking = now() < crossUntil;
    forgive();
    busy();
    feel("pet", 60000);
    if (sulking) say(words.forgive, 1900);
    else say(words.pet[(Math.random() * words.pet.length) | 0], 1700);
    burst("hearts", 3);
    kick(-1.6);
    buzz([6, 70, 6]);
    let beat = 0;
    purrTimer = window.setInterval(() => {
      if (disposed) return;
      beat++;
      warmth = Math.min(1, warmth + 0.14);
      // For long enough, it is on cloud nine.
      if (beat === 7 && !lap.want) {
        riseTo = 1;
        feel("love", 60000);
        burst("hearts", 5);
        say(words.cloud, 2000);
      }
      sway.v += beat % 2 ? 1.1 : -1.1;
      kick(beat % 2 ? -0.7 : 0.5);
      if (beat % 2) burst("hearts", 1);
      if (beat % 4 === 0) buzz([5, 60, 5]);
      lastDirect = now();
      run();
    }, 520);
  };
  const petEnd = (sweet: boolean) => {
    window.clearTimeout(holdTimer);
    holdTimer = 0;
    if (!petting) return;
    petting = false;
    window.clearInterval(purrTimer);
    purrTimer = 0;
    window.clearTimeout(strokeTimer);
    stroke.amount = 0;
    riseTo = 0;
    feel("happy", 1000, ["giggle", 600]);
    kick(2.2);
    if (sweet && Math.random() < 0.5) say(words.poke[3], 1200);
  };
  // A stroke: the pointer moving gently over its head (the mouse just passing,
  // or a finger pressed on it). Too fast, or off its head, it is not one.
  const stroke = { x: 0, y: 0, t: 0, amount: 0, ax: 0, ay: 0, path: 0 };
  let strokeTimer = 0;
  // Rubbing goes to and fro, or round: its path is long for how far it has got.
  const rubbing = (x: number, y: number) => stroke.path > Math.hypot(x - stroke.ax, y - stroke.ay) * 1.6;
  const stroking = (e: PointerEvent) => {
    const t = now();
    const dt = stroke.t ? Math.min(0.1, (t - stroke.t) / 1000) : 0;
    const step = Math.hypot(e.clientX - stroke.x, e.clientY - stroke.y);
    const v = dt > 0 ? step / Math.max(0.008, dt) : 0;
    stroke.x = e.clientX;
    stroke.y = e.clientY;
    stroke.t = t;
    measure(t);
    const onHead =
      e.clientX > rect.x + rect.w * 0.12 &&
      e.clientX < rect.x + rect.w * 0.88 &&
      e.clientY > rect.y - rect.h * 0.05 &&
      e.clientY < rect.y + rect.h * 0.6;
    const mouse = e.pointerType === "mouse";
    if (!onHead || v > (mouse ? 620 : 750)) {
      stroke.amount = Math.max(0, stroke.amount - 0.25);
      if (!stroke.amount) Object.assign(stroke, { ax: e.clientX, ay: e.clientY, path: 0 });
      return false;
    }
    if (v < 20) return true;
    stroke.path += step;
    stroke.amount = Math.min(1.5, stroke.amount + dt);
    if (!petting && rubbing(e.clientX, e.clientY) && stroke.amount > (mouse ? 0.55 : 0.4)) petStart();
    if (petting) {
      window.clearTimeout(strokeTimer);
      strokeTimer = window.setTimeout(() => {
        stroke.amount = 0;
        if (petting && grip.id < 0) petEnd(true);
      }, 800);
    }
    return true;
  };

  // Cross, when it is handled roughly: a frown and an anger mark, a huff with
  // its back turned, and then it gets over it. Petted meanwhile, it forgives.
  let crossUntil = 0;
  let crossedAt = -1e9;
  let crossTimers: number[] = [];
  const forgive = () => {
    crossTimers.forEach((id) => window.clearTimeout(id));
    crossTimers = [];
    crossUntil = 0;
  };
  const cross = (line?: string) => {
    const t = now();
    if (t < crossUntil) return;
    forgive();
    petEnd(false);
    busy();
    crossUntil = t + 4300;
    const again = t - crossedAt < 15000;
    crossedAt = t;
    feel("angry", 2200, ["pout", 1800]);
    say(line ?? (again ? words.enough : words.angry[(Math.random() * words.angry.length) | 0]), 1600);
    burst("anger", 2);
    kick(2.8);
    buzz([40, 30, 40]);
    const side = Math.random() < 0.5 ? -1 : 1;
    const at = (ms: number, fn: () => void) => crossTimers.push(window.setTimeout(() => !disposed && fn(), ms));
    // A tremble of rage.
    for (let i = 0; i < 6; i++)
      at(i * 70, () => {
        sway.v += i % 2 ? -1.7 : 1.7;
        run();
      });
    at(300, () => burst("anger", 1));
    // It turns away in a huff…
    at(2200, () => {
      look(side * 0.95, -0.1);
      if (Math.random() < 0.7) say(words.huff, 1300);
    });
    // …and gets over it, unless it is still being shaken.
    at(4000, () => {
      if (grip.id >= 0 && grip.moved && now() - roughAt < 700) {
        crossUntil = 0;
        cross(words.enough);
        return;
      }
      look(0, 0.05);
      feel("happy", 1100);
      kick(1.6);
      say(words.over, 1700);
    });
  };

  // Picking it up and throwing it; shaken hard or thrown hard, it gets cross.
  const grip = { id: -1, downAt: -1e9, spot: "head" as Spot, x0: 0, y0: 0, ox: 0, oy: 0, lx: 0, ly: 0, lt: 0, vx: 0, vy: 0, moved: false, was: false };
  // Shaken about while held: quick swings back and forth, on either axis. A
  // swing turns once it has come back a little from its furthest point.
  type Swing = { dir: number; from: number; at: number; peak: number; peakAt: number };
  const swings: [Swing, Swing] = [
    { dir: 0, from: 0, at: 0, peak: 0, peakAt: 0 },
    { dir: 0, from: 0, at: 0, peak: 0, peakAt: 0 },
  ];
  let turns: number[] = [];
  let rough = 0;
  let roughAt = -1e9;
  // Where the hand has been lately, every sample the browser kept (it folds
  // quick moves into one event a frame): how fast it was going when it let go.
  const trail: { x: number; y: number; t: number }[] = [];
  const follow = (e: PointerEvent) => {
    const list = e.getCoalescedEvents?.() ?? [];
    for (const c of list.length ? list : [e]) trail.push({ x: c.clientX, y: c.clientY, t: c.timeStamp || now() });
    while (trail.length > 2 && trail[trail.length - 1].t - trail[0].t > 120) trail.shift();
  };
  const release = () => {
    const end = trail[trail.length - 1];
    const from = end && trail.find((p) => end.t - p.t <= 90);
    if (!end || !from || end.t - from.t < 12) return { vx: grip.vx, vy: grip.vy, at: grip.lt };
    const s = 1000 / (end.t - from.t);
    return { vx: (end.x - from.x) * s, vy: (end.y - from.y) * s, at: end.t };
  };
  const swingFrom = (a: Swing, pos: number, t: number) => Object.assign(a, { dir: 0, from: pos, at: t, peak: pos, peakAt: t });
  /**
   * Follows one axis; true when a swing has just turned that was at least
   * `long` px long, made in under `quick` ms, at `fast` px/s or more on average.
   */
  const swing = (a: Swing, pos: number, t: number, long = 26, quick = 320, fast = 0) => {
    if (!a.dir) {
      if (Math.abs(pos - a.from) > 6) Object.assign(a, { dir: Math.sign(pos - a.from), peak: pos, peakAt: t });
      return false;
    }
    if ((pos - a.peak) * a.dir > 0) {
      a.peak = pos;
      a.peakAt = t;
      return false;
    }
    if (Math.abs(pos - a.peak) < 9) return false;
    const len = Math.abs(a.peak - a.from);
    const ms = a.peakAt - a.at;
    const turned = len > long && ms < quick && (len / Math.max(1, ms)) * 1000 > fast;
    Object.assign(a, { dir: -a.dir, from: a.peak, at: a.peakAt, peak: pos, peakAt: t });
    return turned;
  };
  // The cursor swept quickly back and forth across it, or round and round it,
  // with no click at all: it gets dizzy.
  const sweeps: [Swing, Swing] = [
    { dir: 0, from: 0, at: 0, peak: 0, peakAt: 0 },
    { dir: 0, from: 0, at: 0, peak: 0, peakAt: 0 },
  ];
  // Turns of each axis, apart: a side-to-side shake turns on one, a circle on both.
  let sweepTurns: [number[], number[]] = [[], []];
  const sweep = (x: number, y: number, t: number) => {
    measure(t);
    const px = rect.w * 0.3;
    const py = rect.h * 0.3;
    const overX = (a: number, b: number) => Math.min(a, b) < rect.x + rect.w + px && Math.max(a, b) > rect.x - px;
    const overY = (a: number, b: number) => Math.min(a, b) < rect.y + rect.h + py && Math.max(a, b) > rect.y - py;
    // The swing that may be ending, before swing() moves on from it.
    const [sx, sy] = sweeps;
    const x0 = sx.from;
    const x1 = sx.peak;
    const y0 = sy.from;
    const y1 = sy.peak;
    // Only quick, wide swings count, and a good few of them: about three
    // times back and forth, or three times round, in under three seconds.
    if (swing(sx, x, t, 90, 450, 1000) && overX(x0, x1) && overY(y, y)) sweepTurns[0].push(t);
    if (swing(sy, y, t, 90, 450, 1000) && overY(y0, y1) && overX(x, x)) sweepTurns[1].push(t);
    if (!sweepTurns[0].length && !sweepTurns[1].length) return;
    sweepTurns = [sweepTurns[0].filter((r) => t - r < 2800), sweepTurns[1].filter((r) => t - r < 2800)];
    if (Math.max(sweepTurns[0].length, sweepTurns[1].length) >= 6 && t >= crossUntil && flipping.at < 0) {
      sweepTurns = [[], []];
      busy();
      whirl(words.whirl[(Math.random() * words.whirl.length) | 0]);
    }
  };
  const rubber = (d: number) => d / (1 + Math.abs(d) / 300);
  const grab = (e: PointerEvent) => {
    if (e.button > 0) return;
    if (acting === "knock") foundAt = now();
    grip.spot = spotOf(e.clientX, e.clientY);
    busy();
    grip.id = e.pointerId;
    nip();
    grip.downAt = now();
    grip.x0 = grip.lx = e.clientX;
    grip.y0 = grip.ly = e.clientY;
    grip.lt = e.timeStamp || now();
    grip.ox = off.x;
    grip.oy = off.y;
    grip.vx = grip.vy = 0;
    grip.moved = false;
    grip.was = false;
    // A stroke is measured from where the finger came down.
    Object.assign(stroke, { x: e.clientX, y: e.clientY, t: now(), amount: 0, ax: e.clientX, ay: e.clientY, path: 0 });
    turns = [];
    rough = 0;
    trail.length = 0;
    window.clearTimeout(holdTimer);
    holdTimer = window.setTimeout(() => {
      if (grip.id === e.pointerId && !grip.moved && Math.hypot(stroke.x - grip.x0, stroke.y - grip.y0) < 14) petStart();
    }, 460);
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* Not every pointer can be captured; it still works without. */
    }
  };
  const drag = (e: PointerEvent) => {
    if (grip.id !== e.pointerId) {
      // The mouse just passing gently over its head strokes it.
      if (e.pointerType === "mouse" && hovered) stroking(e);
      return;
    }
    const dx = e.clientX - grip.x0;
    const dy = e.clientY - grip.y0;
    if (!grip.moved) {
      // Rubbed gently over its head it is a stroke; pulled away, even slowly,
      // it is picked up, from here.
      const net = Math.hypot(dx, dy);
      const soft = stroking(e);
      if (net <= 7 || (soft && (net < rect.w * 0.35 || rubbing(e.clientX, e.clientY)))) return;
      window.clearTimeout(holdTimer);
      petEnd(false);
      grip.moved = true;
      grip.x0 = grip.lx = e.clientX;
      grip.y0 = grip.ly = e.clientY;
      grip.lt = e.timeStamp || now();
      grip.ox = off.x;
      grip.oy = off.y;
      swingFrom(swings[0], e.clientX, grip.lt);
      swingFrom(swings[1], e.clientY, grip.lt);
      follow(e);
      if (now() >= crossUntil) feel("wow", 60000);
      kick(1.8);
      return;
    }
    if (calm) return;
    follow(e);
    // Timed by the event: a busy page may handle a quick hand late.
    const t = e.timeStamp || now();
    const dt = Math.max(8, t - grip.lt) / 1000;
    grip.vx = grip.vx * 0.4 + ((e.clientX - grip.lx) / dt) * 0.6;
    grip.vy = grip.vy * 0.4 + ((e.clientY - grip.ly) / dt) * 0.6;
    grip.lx = e.clientX;
    grip.ly = e.clientY;
    grip.lt = t;
    off.x = grip.ox + rubber(dx);
    off.y = grip.oy + rubber(dy);
    // Rough: quick swings back and forth or round about, or kept going fast.
    const speed = Math.hypot(grip.vx, grip.vy);
    rough = rough * Math.exp(-dt / 0.7) + Math.max(0, speed - 700) * dt;
    if (speed > 800) roughAt = t;
    if (swing(swings[0], e.clientX, t, 30, 620, 400)) turns.push((roughAt = t));
    if (swing(swings[1], e.clientY, t, 30, 620, 400)) turns.push((roughAt = t));
    turns = turns.filter((r) => t - r < 2200);
    if (turns.length >= 3 || rough > 450) {
      turns = [];
      rough = 0;
      cross();
    }
    run();
  };
  const drop = (e: PointerEvent, cancel = false) => {
    if (grip.id !== e.pointerId) return;
    grip.id = -1;
    if (petting) {
      // A pet, not a poke: the click that follows is not counted.
      grip.was = true;
      petEnd(!cancel);
      return;
    }
    window.clearTimeout(holdTimer);
    if (!grip.moved) return;
    grip.was = !cancel;
    grip.moved = false;
    // Held still before letting go, it is set down rather than thrown.
    // (Timed by the events themselves: a busy page may handle them late.)
    const v = release();
    const keep = Math.exp(-Math.max(0, (e.timeStamp || now()) - v.at - 40) / 80);
    const fling = Math.hypot(v.vx, v.vy) * keep;
    off.vx = clamp(v.vx * keep * 0.5, -3000, 3000);
    off.vy = clamp(v.vy * keep * 0.5, -3000, 3000);
    kick(-2.6);
    if (now() < crossUntil) return;
    if (fling > 2500 && !cancel) {
      cross();
      return;
    }
    feel("wow", 380, ["giggle", 1000]);
    if (Math.hypot(off.x, off.y) > 60) say(words.fly, 1300);
  };

  // Spoken to in the middle of an idea, it answers, once for each thing.
  const told = new Set<Chat>();
  const answer = (c: (typeof CHAT)[number]) => {
    if (c.is === "love") {
      feel("love", 2300, ["shy", 900]);
      burst("hearts", 8);
      kick(2);
      warmth = 1;
    } else if (c.is === "thanks") {
      feel("shy", 1700, ["happy", 800]);
      burst("hearts", 3);
    } else if (c.is === "hate") feel("sad", 2800);
    else if (c.is === "laugh") {
      feel("giggle", 1900, ["happy", 500]);
      kick(2.4);
      jump(0.1);
    } else if (c.is === "name") {
      feel("wow", 420, ["happy", 1500]);
      jump(0.16);
    } else if (c.is === "holidays") {
      if (season) wear(true);
      feel("spark", 1700, ["happy", 800]);
      burst("stars", 6);
    } else {
      wave(1600);
      feel("happy", 1600);
      kick(1.8);
    }
    say(c[o.locale], 2300);
  };

  // Ideas: after a pause in the writing, the kind of thing it is.
  let reactTimer = 0;
  let lastIdea = -1;
  const react = (text: string) => {
    window.clearTimeout(reactTimer);
    if (!text.trim()) told.clear();
    reactTimer = window.setTimeout(() => {
      if (disposed) return;
      const plain = text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
      const chat = CHAT.find((c) => !told.has(c.is) && c.k.test(plain));
      if (chat) {
        told.add(chat.is);
        answer(chat);
        return;
      }
      const i = IDEAS.findIndex((idea) => idea.k.test(plain));
      if (i < 0 || i === lastIdea) return;
      lastIdea = i;
      feel("spark", 1300, ["happy", 900]);
      burst("sparks", 4);
      kick(1.6);
      say(IDEAS[i][o.locale], 2400);
    }, 700);
  };

  // The holidays: a hat falls on its head, and it keeps it on for the visit.
  const season = holidays();
  let hat: HTMLElement | null = null;
  const wear = (falls: boolean) => {
    if (hat) return;
    hat = document.createElement("span");
    hat.className = "hp hp-hat";
    hat.innerHTML = HAT;
    worn.appendChild(hat);
    el.classList.add("has-hat");
    try {
      sessionStorage.setItem("hass-hat", "1");
    } catch {
      /* Without storage it finds it again on every page. */
    }
    if (falls && !calm)
      hat.animate(
        [
          { translate: "18% -210%", rotate: "26deg", opacity: 0, easing: "cubic-bezier(.5,0,.9,.6)" },
          { opacity: 1, offset: 0.25, easing: "cubic-bezier(.5,.1,.9,.6)" },
          { translate: "0 0", rotate: "0deg", scale: "1 1", offset: 0.55, easing: "ease-out" },
          { scale: "1.12 .8", offset: 0.64, easing: "ease-in-out" },
          { scale: "0.96 1.08", rotate: "-3deg", offset: 0.78, easing: "ease-in-out" },
          { translate: "0 0", rotate: "0deg", scale: "1 1", opacity: 1 },
        ],
        { duration: 1100 },
      );
    run();
  };

  // Not sewn on: a jolt lifts it off its head, and it comes back down askew.
  const tipHat = (high: number) => {
    if (!hat || calm || hat.parentElement !== worn || hat.getAnimations().length) return;
    const askew = (Math.random() < 0.5 ? -1 : 1) * (5 + high * 26);
    hat.animate(
      [
        { translate: "0 0", rotate: "0deg", easing: "cubic-bezier(.2,.8,.5,1)" },
        { translate: "0 " + (-high * 100).toFixed(0) + "%", rotate: askew.toFixed(1) + "deg", offset: 0.38, easing: "cubic-bezier(.6,0,.9,.6)" },
        { translate: "0 0", rotate: (askew * 0.35).toFixed(1) + "deg", scale: "1 1", offset: 0.7, easing: "ease-out" },
        { scale: "1.07 .88", offset: 0.8, easing: "ease-in-out" },
        { translate: "0 0", rotate: "0deg", scale: "1 1" },
      ],
      { duration: 460 + high * 620 },
    );
  };

  // Its phone's battery, where the browser tells (Android): nearly empty, it
  // droops along with it; plugged in, it perks up.
  type Battery = EventTarget & { level: number; charging: boolean };
  let battery: Battery | null = null;
  let drained = false;
  let toldAt = -1e9;
  const charge = () => {
    if (battery && !battery.charging && battery.level <= 0.2 && !lowTold) drained = true;
  };
  const plugged = () => {
    if (!battery?.charging) return;
    drained = false;
    if (!seen || paused || calm || document.hidden || strong() || now() - toldAt < 30000) return;
    toldAt = now();
    busy();
    feel("spark", 1700, ["happy", 900]);
    burst("sparks", 6);
    jump(0.24);
    buzz([12, 40, 24]);
    say(words.battery.on, 2000);
  };
  (navigator as Navigator & { getBattery?: () => Promise<Battery> })
    .getBattery?.()
    .then((b) => {
      if (disposed) return;
      battery = b;
      b.addEventListener("levelchange", charge);
      b.addEventListener("chargingchange", plugged);
      charge();
    })
    .catch(() => {
      /* Kept to itself: it goes without. */
    });

  // Hello, by the time of day; a visitor it has met before is welcomed back.
  const greet = (ms = 2600) => {
    const h = new Date().getHours();
    let line = words.greet[h >= 5 && h < 12 ? 0 : h >= 12 && h < 19 ? 1 : 2];
    if (h < 5) line = words.late;
    try {
      const met = Number(localStorage.getItem("hass-hassi-met") || 0);
      if (met && Date.now() - met > 20 * 60 * 1000) line = words.again;
      localStorage.setItem("hass-hassi-met", String(Date.now()));
    } catch {
      /* Without storage every visit is a first one. */
    }
    say(line, ms);
  };

  // A "z" floating up.
  const snore = () => {
    if (calm) return;
    const z = document.createElement("span");
    z.className = "pet-z";
    z.textContent = "z";
    z.addEventListener("animationend", () => z.remove(), { once: true });
    fx.appendChild(z);
  };

  // Soap bubbles. It blows one and watches it go; popped by the visitor, it
  // blows another, a little quicker each time: how many in a row?
  let floating: object | null = null;
  let row = 0;
  // The tap that popped one is not a poke as well.
  let poppedAt = -1e9;
  // Touched while it is still blowing, the bubble bursts on its nose.
  let nip = () => {};
  let blowTimers: number[] = [];
  const splash = (x: number, y: number) => {
    const x0 = (x * box) / 2;
    const y0 = (-y * box) / 2;
    for (let i = 0; i < 7; i++) {
      const d = document.createElement("span");
      d.className = "hp-drop";
      d.style.background = TINTS[i % TINTS.length];
      const a = (i / 7) * Math.PI * 2 + Math.random() * 0.7;
      const r = box * (0.2 + Math.random() * 0.12);
      air.appendChild(d);
      d.animate(
        [
          { transform: `translate3d(${x0.toFixed(1)}px,${y0.toFixed(1)}px,0)`, opacity: 1 },
          {
            transform: `translate3d(${(x0 + Math.cos(a) * r).toFixed(1)}px,${(y0 + Math.sin(a) * r + box * 0.09).toFixed(1)}px,0) scale(.3)`,
            opacity: 0,
          },
        ],
        { duration: 480 + Math.random() * 220, easing: "cubic-bezier(.15,.7,.4,1)" },
      ).onfinish = () => d.remove();
    }
  };
  const blow = () => {
    if (floating || disposed || calm) return;
    const GROW = 1150;
    const RISE = Math.max(2000, 4800 - row * 420);
    const all = GROW + RISE;
    const grown = GROW / all;
    const dir = Math.random() < 0.5 ? -1 : 1;
    const wide = 0.3 + Math.random() * 0.5;
    const w0 = Math.random() * 6;
    const full = 1 - Math.min(0.3, row * 0.04);
    const from: Point = [headAt.x + 0.02, headAt.y - 0.36];
    const way = (k: number): Point => {
      const u = Math.max(0, (k - grown) / (1 - grown));
      return [
        from[0] + dir * wide * u + (Math.sin(w0 + u * 8) - Math.sin(w0)) * 0.11 * Math.min(1, u * 3),
        from[1] + 1.55 * Math.pow(u, 1.35),
      ];
    };
    const n = document.createElement("span");
    n.className = "hp hp-soap";
    n.innerHTML = SOAP;
    // At its mouth it covers the face: until it lets go, a touch is for Hassi.
    n.style.pointerEvents = "none";
    air.appendChild(n);
    const t0 = now();
    const trip = n.animate(
      along(way, box / 2, 34, (k) => {
        const g = Math.min(1, k / grown);
        return { size: full * (0.06 + 0.94 * (1 - Math.pow(1 - g, 2.4))), opacity: Math.min(1, k * 30) };
      }),
      { duration: all, fill: "forwards" },
    );
    const here = () => way(Math.min(1, (now() - t0) / all));
    const me = {};
    floating = me;
    watching = () => (floating === me ? here() : null);
    feel("focus", GROW, ["happy", 1000]);
    kick(-1.5);
    blowTimers.push(window.setTimeout(() => !disposed && kick(-1), 420));
    blowTimers.push(
      window.setTimeout(() => {
        if (disposed || floating !== me) return;
        n.style.pointerEvents = "";
        kick(2.2);
      }, GROW),
    );
    // An invitation, the first time.
    if (!row) blowTimers.push(window.setTimeout(() => floating === me && !job && say(words.popit, 1600), GROW + 700));
    const pop = (touched: boolean) => {
      if (floating !== me) return;
      floating = null;
      const [x, y] = here();
      trip.pause();
      n.style.pointerEvents = "none";
      n.animate({ scale: 1.3, opacity: 0 }, { duration: 160, easing: "ease-out", fill: "forwards" }).onfinish = () => n.remove();
      if (disposed) return;
      splash(x, y);
      if (touched) {
        row++;
        poppedAt = now();
        busy();
        feel("giggle", 1000, ["happy", 700]);
        kick(2.6);
        buzz(14);
        say(row === 1 ? words.more : words.row(row), 1500);
        blowTimers.push(
          window.setTimeout(() => {
            if (seen && !paused && grip.id < 0 && now() >= crossUntil && !dizzyNow() && !job) blow();
            else row = 0;
          }, 900),
        );
        return;
      }
      // It got away: that is the end of the game, and maybe a record.
      const n0 = row;
      row = 0;
      if (n0 >= 2) {
        let best = 0;
        try {
          best = Number(localStorage.getItem("hass-pops") || 0);
          if (n0 > best) localStorage.setItem("hass-pops", String(n0));
        } catch {
          /* Without storage every good game is a record. */
        }
        busy();
        if (n0 >= 3 && n0 > best) {
          feel("spark", 1900, ["happy", 900]);
          cheer(1900);
          burst("stars", 8);
          say(words.record(n0), 2600);
        } else {
          feel("oops", 900, ["happy", 700]);
          say(words.away, 1700);
        }
      } else if (seen && !paused && !strong() && grip.id < 0) {
        feel("wow", 360, ["giggle", 900]);
        say(one(words.pop), 1100);
      }
    };
    nip = () => {
      if (now() - t0 < GROW) pop(false);
    };
    trip.onfinish = () => pop(false);
    // It floats inside the button: a tap on it is not a poke.
    n.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      pop(true);
      // In front of Hassi, the same press can go on to pick it up.
      const [x, y] = within(e.clientX, e.clientY);
      if (Math.abs(x) < 0.6 && y > -0.95 && y < headAt.y + 0.5) grab(e);
    });
    n.addEventListener("click", (e) => e.stopPropagation());
    run();
  };

  // Up to the glass, or back to its place.
  const approach = (on: boolean) => {
    if (on) {
      // As close as there is room for under the top bar.
      measure(now());
      closest = clamp((rect.y - BAR - 30 - (hat ? box * 0.12 : 0)) / (box * 0.75 + 30), 0.1, NEAR);
    }
    closeTo = on ? 1 : 0;
    el.classList.toggle("is-close", on);
  };

  // What it does by itself, now and then, while nobody is busy with it.
  let acting: Act | null = null;
  // The last few, so it does something different each time.
  const recent: Act[] = [];
  let acts = 0;
  let actAt = now() + 3500 + Math.random() * 1500;
  let actTimers: number[] = [];
  let humming = false;
  let reachTo = 0;
  const soon = (ms: number, fn: () => void) => {
    actTimers.push(window.setTimeout(() => !disposed && fn(), ms));
  };
  const actDone = (ms: number) =>
    soon(ms, () => {
      acting = null;
      actAt = now() + 2400 + Math.random() * 3000;
    });
  function stopAct() {
    if (!acting) return;
    actTimers.forEach((id) => window.clearTimeout(id));
    actTimers = [];
    if (DESK.includes(acting)) {
      job?.cancel();
      if (bubble.classList.contains("is-working")) {
        spin(false);
        bubble.classList.remove("is-on");
        sayUntil = 0;
      }
      laptop(false);
    }
    if (handTemp !== "wave" && handTemp !== "cheer") handUntil = 0;
    // Its things are put away, or let go of; a bubble it has blown floats on.
    things.forEach((letGo) => letGo());
    if (!floating) watching = null;
    if (acting === "roll") curl(false);
    approach(false);
    rolling = null;
    acting = null;
    humming = false;
    reachTo = 0;
    actAt = now() + 6000 + Math.random() * 3500;
  }
  const achoo = () => {
    tipHat(0.6);
    kick(4.4);
    nod.v -= 3;
    feel("pixel", 260, ["shy", 1200]);
    burst("sparks", 6);
    say(words.sneeze, 1100);
    look(0, 0.35);
  };
  const startAct = (asked?: Act) => {
    const notes = o.notes();
    const desk = !!notes?.length && !lap.want;
    // A party piece, then something small, then another.
    const showy = recent.length > 0 && SHOW.includes(recent[recent.length - 1]);
    const pool = ACTS.filter(
      ([a]) =>
        !recent.includes(a) &&
        (desk || !DESK.includes(a)) &&
        (o.stage || !ROOM.includes(a)) &&
        (!lap.want || !FREE.includes(a)),
    ).map(([a, w]): [Act, number] => [a, SHOW.includes(a) ? w * (showy ? 0.3 : 2.4) : w]);
    let r = Math.random() * pool.reduce((sum, [, w]) => sum + w, 0);
    let act = pool[0][0];
    for (const [a, w] of pool) {
      r -= w;
      if (r <= 0) {
        act = a;
        break;
      }
    }
    // The first thing it does, where it has its laptop: it types the visitor a
    // line. In the holidays it finds its hat next.
    if (!acts && desk) act = "type";
    else if (drained) act = "tired";
    else if (acts && season && !hat) act = "hat";
    if (asked) act = asked;
    acts++;
    acting = act;
    recent.push(act);
    if (recent.length > 7) recent.shift();
    const line = (list: readonly string[], chance = 1) => {
      if (Math.random() < chance) say(one(list), 1600);
    };
    if (act === "hop") {
      // A crouch, a jump, and a landing that squashes it; sometimes two.
      const jumps = Math.random() < 0.35 ? 2 : 1;
      line(words.acts.hop, 0.5);
      for (let j = 0; j < jumps; j++) {
        soon(j * 640, () => {
          kick(2.2);
          feel("happy", 760);
        });
        soon(j * 640 + 140, jump);
      }
      actDone(jumps * 640 + 520);
    } else if (act === "hum") {
      humming = true;
      feel("hum", 3400);
      line(words.acts.hum, 0.7);
      for (let i = 0; i < 5; i++) soon(250 + i * 650, () => burst("notes", 1));
      soon(3400, () => {
        humming = false;
      });
      actDone(3700);
    } else if (act === "stretch") {
      reachTo = 1;
      gesture("stretch", 1500);
      soon(500, () => line(words.acts.stretch, 0.6));
      feel("sleepy", 1500, ["happy", 700]);
      soon(1450, () => {
        reachTo = 0;
        kick(2.6);
      });
      actDone(2300);
    } else if (act === "peek") {
      const side = Math.random() < 0.5 ? -1 : 1;
      feel("curious", 2500, ["happy", 700]);
      look(side, -0.15);
      soon(700, () => line(words.acts.peek, 0.55));
      soon(900, () => look(-side, 0));
      soon(1850, () => look(0, 0));
      actDone(3300);
    } else if (act === "wink") {
      look(0, 0);
      feel("wink", 950, ["happy", 500]);
      soon(160, () => burst("sparks", 2));
      actDone(1700);
    } else if (act === "shine") {
      feel("spark", 1500, ["happy", 600]);
      line(words.acts.shine, 0.6);
      soon(80, () => {
        burst("sparks", 5);
        sway.v += 1.3;
      });
      soon(330, () => {
        sway.v -= 1.8;
      });
      soon(580, () => {
        sway.v += 1.2;
      });
      actDone(2300);
    } else if (act === "inspect") {
      gesture("inspect", 2200);
      feel("curious", 2200, ["happy", 600]);
      soon(600, () => line(words.acts.inspect, 0.5));
      soon(200, () => look(0.3, 0.85));
      soon(2150, () => look(0, 0));
      actDone(2900);
    } else if (act === "think") {
      gesture("think", 2300);
      feel("think", 2300, ["happy", 600]);
      soon(300, () => line(words.acts.think, 0.7));
      look(0.55, -0.6);
      soon(2250, () => look(0, 0));
      actDone(3000);
    } else if (act === "dance") {
      // A little dance to its own tune: side to side, two hops and a cheer.
      humming = true;
      feel("hum", 3000, ["happy", 700]);
      burst("notes", 2);
      line(words.acts.dance, 0.7);
      for (let i = 0; i < 6; i++)
        soon(i * 430, () => {
          sway.v += i % 2 ? -2.4 : 2.4;
          kick(i % 2 ? 0.8 : -0.8);
          if (i % 2) burst("notes", 1);
        });
      soon(1300, () => jump(0.22));
      soon(2160, () => jump(0.22));
      soon(2700, () => {
        humming = false;
        cheer(900);
        burst("sparks", 3);
      });
      actDone(3500);
    } else if (act === "sneeze") {
      // Something tickles: two breaths in, a sneeze that glitches it, and an apology.
      feel("oops", 1000);
      look(0, -0.45);
      soon(200, () => kick(-1.3));
      soon(560, () => kick(-1.8));
      soon(980, achoo);
      soon(2300, () => {
        if (Math.random() < 0.6) say(words.sorry, 1300);
        look(0, 0);
      });
      actDone(3000);
    } else if (act === "flip") {
      // A somersault, just because.
      kick(-1.4);
      soon(220, () => {
        if (flip()) feel("wow", 300, ["happy", 900]);
      });
      actDone(1700);
    } else if (act === "doze") {
      // It nods off standing up, and wakes with a start.
      feel("sleepy", 2700);
      look(0, 0.3);
      soon(350, () => {
        nod.v -= 1.2;
      });
      soon(1100, () => {
        nod.v -= 1.8;
        snore();
      });
      soon(1850, () => {
        nod.v -= 2.6;
        snore();
      });
      soon(2700, () => {
        feel("wow", 450, ["oops", 900]);
        kick(3.2);
        nod.v += 2;
        say(words.awake, 1400);
        look(0, 0);
      });
      actDone(3700);
    } else if (act === "hello") {
      // Hello to whoever is there, with a wave.
      look(0, 0.05);
      wave(1500);
      feel("happy", 1500);
      kick(1.8);
      line(words.hi);
      actDone(2200);
    } else if (act === "laugh") {
      // A fit of giggles, bouncing with it.
      look(0, 0.05);
      feel("giggle", 1900, ["happy", 600]);
      line(words.laugh);
      burst("sparks", 2);
      for (let i = 0; i < 3; i++) soon(i * 380, () => jump(0.11));
      actDone(2300);
    } else if (act === "joke") {
      // A little joke, and it laughs at it itself.
      look(0, 0.05);
      feel("listen", 2600);
      say(new Date().getDay() === 5 && Math.random() < 0.4 ? words.friday : one(words.jokes), 2700);
      soon(2800, () => {
        feel("giggle", 1600, ["happy", 600]);
        line(words.laugh);
        burst("sparks", 3);
        jump(0.12);
        soon(380, () => jump(0.1));
      });
      actDone(4700);
    } else if (act === "bubble") {
      // It blows a soap bubble; what comes of it is up to the visitor (see blow).
      look(0.1, 0.6);
      line(words.acts.bubble, 0.6);
      blow();
      actDone(6400);
    } else if (act === "fly") {
      // A butterfly of light comes round it and settles on its nose, and it
      // goes cross-eyed at it. Then it tickles and is sneezed away, or leaves
      // when it likes, and is waved goodbye. Touched meanwhile, off it goes.
      const IN = 3400;
      const dir = Math.random() < 0.5 ? -1 : 1;
      const n = thing("hp-fly", BUTTERFLY, air);
      const nose = (): Point => [headAt.x, headAt.y - 0.2];
      const t0 = now();
      const way = flutterIn(nose(), dir);
      const slowly = (k: number) => 1 - Math.pow(1 - k, 1.5);
      const so = () => Math.min(1, (now() - t0) / IN);
      let sat = false;
      n.animate(
        along((k) => way(slowly(k)), box / 2, 44, (k) => ({
          turn: Math.sin(k * 11) * 26 * (1 - k),
          size: 1.2 - 0.2 * k,
          opacity: Math.min(1, k * 8),
        })),
        { duration: IN, fill: "forwards" },
      );
      const leave = (blown: boolean) => {
        const from = sat ? nose() : way(slowly(so()));
        things.delete(n);
        n.classList.remove("is-sat");
        n.getAnimations().forEach((a) => a.cancel());
        air.appendChild(n);
        const off = flutterOut(from, dir);
        const ms = blown ? 1000 : 2700;
        const t1 = now();
        n.animate(
          along(off, box / 2, 30, (k) => ({
            turn: blown ? dir * k * 560 : Math.sin(k * 13) * 22,
            opacity: Math.min(1, (1 - k) * 5),
          })),
          { duration: ms, fill: "forwards" },
        ).onfinish = () => n.remove();
        if (!blown) watching = () => (now() - t1 < ms * 0.8 ? off((now() - t1) / ms) : null);
      };
      things.set(n, () => leave(true));
      watching = () => (sat || so() >= 1 ? null : way(slowly(so())));
      feel("curious", IN);
      soon(700, () => line(words.acts.fly));
      soon(IN, () => {
        sat = true;
        n.getAnimations().forEach((a) => a.cancel());
        n.classList.add("is-sat");
        worn.appendChild(n);
        feel("nosy", 2700);
        look(0, 0.5);
        kick(1);
      });
      soon(IN + 700, () => line(words.acts.still));
      const tickles = Math.random() < 0.55;
      soon(IN + 2600, () => {
        if (tickles) {
          feel("oops", 1000);
          kick(-1.4);
          soon(420, () => kick(-1.9));
          soon(880, () => {
            achoo();
            leave(true);
          });
          return;
        }
        leave(false);
        feel("happy", 2300);
        wave(2000);
        soon(500, () => line(words.acts.bye));
      });
      actDone(IN + 5400);
    } else if (act === "cool") {
      // Pixel sunglasses come down on its face in steps, and it knows just how
      // good it looks. Then off they go, with a wink.
      const g = thing("hp-glasses", "<b>" + GLASSES + "</b>", worn);
      const frame = g.firstElementChild as HTMLElement;
      glasses = g;
      frame.animate({ transform: ["translateY(-" + (box * 0.95).toFixed(0) + "px)", "translateY(0)"] }, { duration: 1400, easing: "steps(10, end)" });
      feel("curious", 1400);
      look(0, -1);
      soon(800, () => look(0, -0.45));
      soon(1400, () => {
        look(0, 0.05);
        feel("cool", 2900);
        kick(2.6);
        nod.v -= 2.4;
        burst("sparks", 4);
        say(one(words.acts.cool), 2000);
      });
      soon(2150, () => {
        look(-0.75, 0.05);
        sway.v += 1.4;
      });
      soon(3000, () => {
        look(0.75, 0.05);
        sway.v -= 2;
      });
      soon(3800, () => {
        look(0, 0.05);
        sway.v += 1.2;
      });
      soon(4300, () => {
        things.delete(g);
        frame.animate(
          { transform: ["none", "translateY(-" + (box * 0.7).toFixed(0) + "px) rotate(-28deg)"], opacity: [1, 0] },
          { duration: 460, easing: "cubic-bezier(.5,-.5,.9,.6)", fill: "forwards" },
        ).onfinish = () => g.remove();
        feel("wink", 950, ["happy", 600]);
        kick(-1.6);
        burst("sparks", 2);
      });
      actDone(5400);
    } else if (act === "knock") {
      // It comes up close and knocks on the glass: is there anybody there?
      approach(true);
      look(0, 0.05);
      feel("curious", 1700);
      gesture("knock", 1500);
      soon(620, () => line(words.acts.knock));
      for (const ms of [760, 1010])
        soon(ms, () => {
          knockAt = now();
          nod.v -= 1.2;
          kick(0.8);
          buzz(16);
          measure(now());
          const by = closest * close.x;
          const k = 0.5 * (1 + by);
          o.knock(rect.x + rect.w * (0.5 + handAt[1][0] * k), rect.y + rect.h * (0.5 - handAt[1][1] * k - 0.25 * by));
        });
      soon(1900, () => {
        feel("curious", 2300);
        look(-0.75, 0);
      });
      soon(2150, () => line(words.acts.there));
      soon(2850, () => look(0.75, 0));
      soon(3700, () => look(0, 0.05));
      soon(4250, () => {
        approach(false);
        feel("giggle", 900, ["happy", 600]);
        kick(1.6);
      });
      actDone(5300);
    } else if (act === "roll") {
      // Curled up in a ball it rolls to one side, to the other and home. Its
      // hat hops off, waits in the air, and falls back on its head.
      const side = Math.random() < 0.5 ? -1 : 1;
      const lid = hat;
      if (lid) {
        const at = "translate3d(0," + (-headAt.y * box * 0.5).toFixed(1) + "px,0)";
        lid.getAnimations().forEach((a) => a.cancel());
        air.appendChild(lid);
        lid.style.transform = at;
        el.classList.remove("has-hat");
        const waits = lid.animate(
          [
            { translate: "0 0", rotate: "0deg", easing: "cubic-bezier(.2,.8,.4,1)" },
            { translate: "0 -52%", rotate: "-9deg", offset: 0.14, easing: "ease-in-out" },
            { translate: "0 -40%", rotate: "7deg", offset: 0.4, easing: "ease-in-out" },
            { translate: "0 -50%", rotate: "-6deg", offset: 0.68, easing: "ease-in-out" },
            { translate: "0 -42%", rotate: "3deg", offset: 0.9, easing: "cubic-bezier(.6,0,.9,.6)" },
            { translate: "0 0", rotate: "0deg" },
          ],
          { duration: 4350, fill: "forwards" },
        );
        const lands = () => {
          if (hat !== lid || lid.parentElement === worn) return;
          things.delete(lid);
          waits.onfinish = null;
          waits.cancel();
          lid.style.transform = "";
          worn.appendChild(lid);
          el.classList.add("has-hat");
          tipHat(0.12);
        };
        waits.onfinish = lands;
        things.set(lid, () => {
          // Cut short: straight back down.
          lands();
          lid.animate([{ translate: "0 -45%", rotate: "-6deg" }, { translate: "0 0", rotate: "0deg" }], {
            duration: 240,
            easing: "cubic-bezier(.6,0,.9,.6)",
          });
        });
      }
      curl(true);
      kick(2);
      line(words.acts.roll);
      soon(560, () => {
        rolling = { at: now(), ms: 3200, far: side * box * 0.52 };
        run();
      });
      soon(3860, () => {
        rolling = null;
        curl(false);
        feel("dizzy", 800, ["giggle", 1000]);
        burst("stars", 3);
        soon(350, () => jump(0.2));
        soon(900, () => say(words.flip, 1300));
      });
      actDone(5700);
    } else if (act === "juggle") {
      // Three bits from hand to hand; the last one lands on its head.
      const ROUND = 1300;
      const T = ROUND * 3;
      line(words.acts.juggle);
      feel("happy", 700);
      soon(700, () => {
        gesture("juggle", T + 300);
        feel("curious", T);
        const t0 = now();
        const bits = ["1", "0", "1"].map((b, i) => {
          const n = thing("hp-bit", b, fx);
          n.style.backgroundColor = ["#ff5c9d", "#7c7bff", "#ff9a4d"][i];
          n.animate(
            along((k) => juggled(k * 3 + i / 3), box / 2, 60, (k) => ({ turn: Math.sin(k * 40 + i) * 30, opacity: Math.min(1, k * 24) })),
            { duration: T, fill: "forwards" },
          );
          return n;
        });
        // It watches whichever is highest.
        watching = () => {
          const k = (now() - t0) / T;
          if (k >= 1) return null;
          return [0, 1, 2].map((i) => juggled(k * 3 + i / 3)).reduce((top, q) => (q[1] > top[1] ? q : top));
        };
        soon(T, () => {
          fade(bits[0], 300);
          fade(bits[2], 300);
          const last = bits[1];
          things.delete(last);
          const [x, y] = juggled(1 / 3);
          const crown = headAt.y + 0.62;
          last.animate(
            along(
              (k) =>
                k < 0.35
                  ? [x * (1 - k / 0.35), y + (crown - y) * Math.pow(k / 0.35, 2)]
                  : [(k - 0.35) * 0.9, crown + 2.6 * (k - 0.35) * (0.62 - (k - 0.35))],
              box / 2,
              20,
              (k) => ({ turn: k * 400, opacity: Math.min(1, (1 - k) * 4) }),
            ),
            { duration: 900, fill: "forwards" },
          ).onfinish = () => last.remove();
          soon(310, () => {
            kick(4.2);
            nod.v -= 3;
            feel("poke", 420, ["oops", 700]);
            burst("stars", 3);
            say(one(words.bonk), 1300);
            soon(1150, () => feel("giggle", 1000, ["happy", 400]));
          });
        });
      });
      actDone(700 + T + 2600);
    } else if (act === "coffee") {
      // A coffee, and it goes straight to its head.
      cup.y.x = cup.to = -0.56;
      cup.y.v = 0;
      cup.tip.x = cup.tipTo = 0;
      const mug = (cup.el = thing("hp-mug", "<b>" + MUG + STEAM + "</b>", move));
      gesture("hold", 3600);
      feel("happy", 1000);
      look(0, 0.85);
      kick(1.2);
      line(words.acts.coffee);
      soon(1050, () => {
        // Up to its face, eyes shut, and two good gulps.
        cup.to = -0.08;
        cup.tipTo = 1;
        feel("hum", 1500);
        look(0, 0.1);
      });
      for (const ms of [1600, 2050]) soon(ms, () => (nod.v += 1.3));
      soon(2550, () => {
        cup.to = -0.56;
        cup.tipTo = 0;
        feel("pet", 900);
      });
      soon(3450, () => {
        fade(mug);
        feel("wow", 1500, ["happy", 900]);
        burst("sparks", 7);
        say(one(words.acts.coffeed), 1800);
        for (let i = 0; i < 9; i++)
          soon(i * 65, () => {
            sway.v += i % 2 ? -1.8 : 1.8;
          });
        soon(640, () => jump(0.26));
        soon(1230, () => jump(0.16));
      });
      actDone(5600);
    } else if (act === "hat") {
      // Something is falling on its head: it is the holidays.
      look(0, -1);
      feel("curious", 620);
      soon(260, () => wear(true));
      soon(860, () => {
        look(0, -0.5);
        kick(3);
        nod.v -= 2.2;
        feel("wow", 520, ["happy", 2200]);
        burst("stars", 7);
      });
      soon(1400, () => {
        look(0, 0.05);
        if (season) say(words.hat[season], 2400);
        cheer(1500);
      });
      actDone(4300);
    } else if (act === "tired") {
      // The battery is running out, and so is it. Said once.
      drained = false;
      lowTold = true;
      feel("sleepy", 3000, ["oops", 900]);
      look(0, 0.5);
      nod.v -= 1.6;
      say(words.battery.low, 3000);
      soon(1200, () => (nod.v -= 1.8));
      actDone(4200);
    } else if (act === "type") {
      // Its laptop out, to type the visitor a line.
      const text = one(words.typed);
      laptop(true);
      soon(820, () => {
        void writeLine(text, { hold: 2300, typo: Math.random() < 0.4 }).then((whole) => {
          if (acting !== "type") return;
          if (!whole) {
            laptop(false);
            actDone(600);
            return;
          }
          look(0, 0.05);
          feel("happy", 1300);
          burst(Math.random() < 0.5 ? "hearts" : "sparks", 3);
          soon(1300, () => {
            if (!job) laptop(false);
          });
          actDone(1900);
        });
      });
    } else {
      const line = notes![(Math.random() * notes!.length) | 0];
      laptop(true);
      soon(820, () => {
        void writeLine(line + "…", { hold: 60000, typo: Math.random() < 0.5, working: true }).then((whole) => {
          if (acting !== "work") return;
          if (!whole) {
            laptop(false);
            actDone(600);
            return;
          }
          soon(1500 + Math.random() * 1000, () => {
            say(words.done, 1500);
            cheer(1100);
            feel("happy", 1200);
            burst("sparks", 3);
            soon(1000, () => {
              if (!job) laptop(false);
            });
            actDone(1500);
          });
        });
      });
    }
    run();
  };

  // While it is being worked on, any act can be asked for by name.
  if (process.env.NODE_ENV !== "production")
    Object.assign(el, {
      act: (name: Act) => {
        stopAct();
        startAct(name);
      },
      spot: (x: number, y: number) => [spotOf(x, y), { ...headAt }, { ...gaze }, { ...rect }],
    });

  // Back to the tab after a while: it is glad, and waves.
  let hiddenAt = 0;
  // Scrolling wobbles it and it glances the way the page goes.
  let scrollY = window.scrollY;
  let scrollAt = 0;
  const scrolled = () => {
    const y = window.scrollY;
    const dy = y - scrollY;
    scrollY = y;
    if (calm || !seen || paused) return;
    active();
    const t = now();
    if (Math.abs(dy) < 3 || t - scrollAt < 140) return;
    scrollAt = t;
    jelly.v += clamp(dy * 0.02, -1.4, 1.4);
    if (t - gaze.last > 900) {
      gaze.ty = dy > 0 ? 0.55 : -0.55;
      gaze.last = t - 1800;
    }
    run();
  };
  window.addEventListener("scroll", scrolled, { passive: true });

  // The loop, only while it can be seen.
  let raf = 0;
  let last = now();
  let seen = true;
  let paused = false;
  let flow = Math.random() * 10;
  let zAt = 0;
  let startleAt = 0;
  let nearFor = 0;
  // Something quick going on (held, thrown, jumping, turning over): drawn
  // every frame. Otherwise a phone draws it thirty times a second, which is
  // plenty for a face, a breath or a gesture, and halves its cost (see
  // lib/pace: the opening's bubble is drawn in the same frames).
  let brisk = true;
  const curlV = { x: 0 };
  const screen = { x: 0 };
  const reach = { x: 0 };
  const humK = { x: 0 };
  const shown = { move: "", shadow: "", shade: "", head: "", out: false };
  const pose: HassiPose = {
    time: 0,
    flow: 0,
    fig: [1, 1, 0, 0],
    head: [0, 0, 0, 0],
    gaze: [0, 0],
    eyeL: [...ARCH],
    eyeR: [...ARCH],
    fx: [0, 0, 0, 0],
    fx2: [0, 0, 0, 0],
    mood: [0, 0, 0, 1],
    armL: [0, 0, 0, 0],
    armR: [0, 0, 0, 0],
  };

  const step = (t: number) => {
    raf = 0;
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000));
    last = t;
    const s = (t - born) / 1000;

    // The pointer, measured from the head: it looks at it, is startled when it
    // rushes past, and curious when it comes slowly.
    if (ptr.fresh) {
      ptr.fresh = false;
      measure(t);
      const cx = rect.x + rect.w / 2 + off.x;
      const cy = rect.y + rect.h * 0.31 + off.y;
      const reachPx = Math.max(180, rect.w * 1.6);
      look((ptr.x - cx) / reachPx, (ptr.y - cy) / reachPx);
      const d = Math.hypot(ptr.x - cx, ptr.y - cy);
      if (ptr.mouse && !calm && !hovered && grip.id < 0) {
        if (ptr.speed > 2600 && d < rect.w * 1.3 && t > startleAt && !strong() && (!job || !!acting)) {
          startleAt = t + 8000;
          busy();
          feel("wow", 420, ["oops", 650]);
          kick(2.8);
          if (Math.random() < 0.55) say(words.startle[(Math.random() * words.startle.length) | 0], 1000);
        }
        nearFor = d < rect.w * 1.25 && ptr.speed < 600 ? nearFor + dt : 0;
      }
    }
    curious = nearFor > 0.5 && t - ptr.t < 1500;
    // Something it is watching comes before the pointer.
    const seenAt = watching?.();
    if (seenAt) {
      const dx = (seenAt[0] - headAt.x) / 1.05;
      const dy = (headAt.y - seenAt[1]) / 1.05;
      const l = Math.max(1, Math.hypot(dx, dy));
      gaze.tx = dx / l;
      gaze.ty = dy / l;
      gaze.last = t;
    } else if (watching) watching = null;

    const typing = lap.on && t - lastKey < 1400;
    // With nobody about it looks around now and then; typing, it watches the screen.
    if (typing && t - gaze.last > 600) {
      gaze.tx = (Math.random() - 0.5) * 0.02 + Math.sin(s * 0.9) * 0.25;
      gaze.ty = 0.85;
    } else if (!calm && t - gaze.last > 2800 && t > gaze.wander) {
      gaze.wander = t + 1300 + Math.random() * 2300;
      const centre = Math.random() < 0.35 || lap.on;
      gaze.tx = centre ? 0 : (Math.random() - 0.5) * 1.7;
      gaze.ty = centre ? (lap.on ? 0.1 : 0) : (Math.random() - 0.6) * 1.1;
    }
    // Eyes never rest quite still: tiny darts now and then.
    if (!calm && t > gaze.jitter) {
      gaze.jitter = t + 450 + Math.random() * 1100;
      gaze.jx = (Math.random() - 0.5) * 0.09;
      gaze.jy = (Math.random() - 0.5) * 0.06;
    }
    const kEye = calm ? 1 : ease(26, dt);
    gaze.x += (gaze.tx + gaze.jx - gaze.x) * kEye;
    gaze.y += (gaze.ty + gaze.jy - gaze.y) * kEye;
    const kHead = calm ? 1 : ease(4.5, dt);
    turn.x += (gaze.x - turn.x) * kHead;
    turn.y += (gaze.y - turn.y) * kHead;

    // What it gets up to by itself, while the visitor is around.
    if (
      !calm &&
      !acting &&
      t > actAt &&
      !sleeping &&
      !hovered &&
      !curious &&
      !temp &&
      !job &&
      grip.id < 0 &&
      curlTo === 0 &&
      !sayUntil &&
      flipping.at < 0 &&
      !floating &&
      !row &&
      t - lastDirect > 4000 &&
      t - lastActive < 60000
    ) {
      startAct();
    }
    if (!sleeping && !acting && !hovered && rest === "idle" && !temp && !lap.want && !job && t - lastActive > 50000) {
      sleeping = true;
      laptop(false);
    }
    if (hovered && !loved && !petting && t - hoverAt > 2800) {
      loved = true;
      feel("love", 1800);
      burst("hearts", 5);
      say(words.love);
    }
    if (sleeping && t > zAt && !calm) {
      zAt = t + 1400;
      snore();
    }
    if (sayUntil && t > sayUntil) {
      sayUntil = 0;
      spin(false);
      bubble.classList.remove("is-on");
    }
    show(t);

    // The face melts towards the mood's.
    const f = FACES[mood];
    const kFace = calm ? 1 : ease(15, dt);
    near(face.l, f.l, kFace);
    near(face.r, f.r, kFace);
    near(face.fx, f.fx ?? NONE, kFace);
    near(face.fx2, f.fx2 ?? NONE, kFace);
    face.blush += ((f.blush ?? 0) - face.blush) * (calm ? 1 : ease(6, dt));
    face.tilt += ((f.tilt ?? 0) - face.tilt) * (calm ? 1 : ease(5, dt));
    face.excite += ((f.excite ?? 0) - face.excite) * (calm ? 1 : ease(4, dt));

    // Blinking, sometimes twice.
    let blink = 0;
    if (!calm) {
      if (blinkStart < 0 && t >= blinkAt) {
        blinkStart = t;
        // Fond of someone, or drowsy, it blinks slowly, like a cat.
        blinkSlow = mood === "sleepy" ? 2.4 : warmth > 0.35 && !temp ? 2.8 : 1;
      }
      if (blinkStart >= 0) {
        const b = (t - blinkStart) / blinkSlow;
        blink = b < 60 ? b / 60 : b < 160 ? 1 - (b - 60) / 100 : 0;
        if (b >= 160) {
          blinkStart = -1;
          twice = !twice && Math.random() < 0.22;
          blinkAt = t + (twice ? 130 : 2200 + Math.random() * 3800);
        }
      }
    }

    // The hands: where they go for what they are doing.
    const mode: Hands = t < handUntil ? handTemp : curlTo > 0 ? "none" : lap.open ? "type" : "none";
    const wv = s * 9;
    const aim = (i: 0 | 1): V4 => {
      const side = i ? 1 : -1;
      const away: V4 = [side * 0.5, -0.62, -side * 0.25, 0];
      switch (mode) {
        case "type":
          return [side * 0.25, -0.35 + lifts[i].x * 0.5, -side * 0.2, 1];
        case "wave":
          return i ? [0.76 + Math.sin(wv) * 0.02, 0.3 + Math.cos(wv) * 0.015, -0.35 + Math.sin(wv) * 0.5, 1] : away;
        case "cheer":
          return [side * 0.8, 0.5 + Math.abs(Math.sin(wv + i * 1.6)) * 0.07, -side * (0.4 - Math.sin(wv + i) * 0.2), 1];
        case "stretch":
          return [side * 0.42, 1.1 + Math.sin(s * 3 + i) * 0.02, -side * 0.3, 1];
        case "think":
          return i ? [0.3, -0.33 + Math.sin(s * 2.4) * 0.01, 0.55, 1] : away;
        case "shy":
          return [side * (0.12 + Math.sin(s * 5 + i * 2) * 0.012), -0.6, side * 0.35, 1];
        case "inspect":
          return i ? [0.24, -0.28 + Math.sin(s * 2.2) * 0.02, 0.25 + Math.sin(s * 3.1) * 0.55, 1] : away;
        case "juggle":
          return [side * 0.7, -0.2 + Math.abs(Math.sin(s * 7.2 + i * 1.57)) * 0.1, -side * 0.35, 1];
        case "hold":
          return [side * 0.23, cup.y.x - 0.02, side * 0.55, 1];
        case "knock": {
          // Up by its face, a fist that comes at the glass.
          const hit = Math.exp(-(t - knockAt) / 85);
          return i ? [0.5, -0.06 + hit * 0.07, -0.15, 1.12 + hit * 0.5] : away;
        }
        default:
          return away;
      }
    };
    const aims = [aim(0), aim(1)];
    const kHand = calm ? 1 : ease(14, dt);
    for (let i = 0; i < 2; i++) {
      const g = aims[i];
      const at = handAt[i];
      // A hand pops out right where it is wanted.
      if (handSize[i].x < 0.04 && g[3] > 0) {
        at[0] = g[0];
        at[1] = g[1];
        at[2] = g[2];
      }
      at[0] += (g[0] - at[0]) * kHand;
      at[1] += (g[1] - at[1]) * kHand;
      at[2] += (g[2] - at[2]) * kHand;
      if (calm) handSize[i].x = g[3];
    }

    // Springs, in small steps so a slow frame cannot blow them up.
    const vx = grip.moved ? grip.vx : off.vx;
    const vy = grip.moved ? grip.vy : off.vy;
    if (!calm) {
      const n = Math.max(1, Math.ceil(dt / 0.012));
      const h = dt / n;
      for (let i = 0; i < n; i++) {
        spring(jelly, 0, 240, 9, h);
        spring(lag, -jelly.x * 0.24, 170, 13, h);
        spring(nod, 0, 120, 10, h);
        spring(sway, 0, 90, 9, h);
        spring(lifts[0], 0, 420, 22, h);
        spring(lifts[1], 0, 420, 22, h);
        spring(handSize[0], aims[0][3], 300, 16, h);
        spring(handSize[1], aims[1][3], 300, 16, h);
        spring(close, closeTo, 95, 15, h);
        spring(rise, riseTo, 22, 6.5, h);
        if (cup.el) {
          spring(cup.y, cup.to, 85, 14, h);
          spring(cup.tip, cup.tipTo, 60, 13, h);
        }
        if (hop.v !== 0 || hop.y < 0) {
          hop.v += G * h;
          hop.y += hop.v * h;
          if (hop.y >= 0 && hop.v > 0) {
            hop.y = 0;
            hop.v = 0;
            jelly.v += 3.4;
            tipHat(0.22);
          }
        }
        if (grip.moved) continue;
        off.vx += (-80 * off.x - 11 * off.vx) * h;
        off.vy += (-80 * off.y - 11 * off.vy) * h;
        off.x += off.vx * h;
        off.y += off.vy * h;
      }
      jelly.x = clamp(jelly.x, -0.3, 0.3);
    }
    curlV.x += (curlTo - curlV.x) * (calm ? 1 : ease(6, dt));
    screen.x += ((lap.on ? 1 : 0) - screen.x) * (calm ? 1 : ease(5, dt));
    reach.x += (reachTo - reach.x) * (calm ? 1 : ease(5, dt));
    humK.x += ((humming ? 1 : 0) - humK.x) * (calm ? 1 : ease(4, dt));
    glow *= Math.exp(-dt * 9);
    warmth *= Math.exp(-dt / 16);
    const rolled = rolling ? clamp((t - rolling.at) / rolling.ms, 0, 1) : -1;
    if (rolling) roam.x = rolling.far * Math.sin(rolled * rolled * (3 - 2 * rolled) * Math.PI * 2);
    else roam.x += (0 - roam.x) * (calm ? 1 : ease(7, dt));
    round.x += ((rolling ? 1 : 0) - round.x) * (calm ? 1 : ease(8, dt));
    if (!calm && t > stance.at) {
      stance.at = t + 3500 + Math.random() * 5000;
      stance.to = acting || Math.random() < 0.3 ? 0 : (Math.random() - 0.5) * 0.12;
    }
    stance.x += (stance.to - stance.x) * (calm ? 1 : ease(1.7, dt));
    breathing += dt * (mood === "sleepy" ? 1.1 : 1.7 + 1.3 * Math.max(0, face.excite));
    flow += dt * (0.06 + 0.16 * Math.max(-0.3, face.excite) + 0.35 * curlV.x);

    // The body: breathing, the jelly, stretched along its own speed when
    // thrown, reaching up when it stretches, swaying to its tune.
    const breath = calm ? 0 : Math.sin(breathing) * (mood === "sleepy" ? 1.7 : 1);
    const speed = Math.min(0.2, Math.hypot(vx, vy) / 2600);
    const ax = Math.abs(vx) / (Math.abs(vx) + Math.abs(vy) + 1e-3);
    const beat = Math.sin(s * 4.4);
    const sx = (1 + jelly.x) * (1 - 0.006 * breath) * (1 + speed * ax - speed * 0.55 * (1 - ax)) * (1 - 0.07 * reach.x);
    const sy = (1 - jelly.x * 0.85) * (1 + 0.014 * breath) * (1 + speed * (1 - ax) - speed * 0.55 * ax) * (1 + 0.1 * reach.x);
    tip.x += (tipTo - tip.x) * (calm ? 1 : ease(3, dt));
    const lean = calm
      ? 0
      : sway.x * 0.1 +
        clamp(vx / 2400, -0.22, 0.22) +
        Math.sin(s * 0.5) * 0.012 +
        beat * 0.07 * humK.x +
        tip.x +
        stance.x * 0.5 +
        Math.sin(s * 2.1) * 0.07 * rise.x;

    // The head: it follows the eyes, nods, lags behind the jelly, and has moods of its own.
    let hx = turn.x * 0.05;
    let hy =
      -turn.y * 0.035 + lag.x + nod.x * 0.05 + (calm ? 0 : Math.sin(breathing - 0.6) * 0.008) + Math.abs(beat) * 0.014 * humK.x;
    let tilt =
      -turn.x * 0.07 + face.tilt - stance.x * 0.7 + (calm ? 0 : Math.sin(s * 0.55) * 0.02) + Math.sin(s * 4.4 + 0.6) * 0.12 * humK.x;
    // Curled up, it turns as far as it rolls.
    if (roam.x) tilt -= (roam.x / (box * 0.25)) * curlV.x;
    if (mood === "dizzy" && !calm) {
      tilt += Math.sin(s * 4.5) * 0.14;
      hx += Math.cos(s * 4.5) * 0.03;
    }
    if (mood === "giggle" && !calm) hy += Math.abs(Math.sin(s * 15)) * 0.02;
    if (mood === "sleepy") hy -= 0.04;

    pose.time = s;
    pose.flow = flow;
    pose.fig = [sx, sy, lean, face.fx[3] * 0.8];
    pose.head = [hx, hy, tilt, curlV.x > 0.9 ? curlV.x + round.x : curlV.x];
    pose.gaze = [gaze.x, -gaze.y];
    const shut = 1 - 0.94 * blink;
    pose.eyeL = [face.l[0] * shut, face.l[1], face.l[2], face.l[3]];
    pose.eyeR = [face.r[0] * shut, face.r[1], face.r[2], face.r[3]];
    if (curlV.x > 0.01) {
      // Curled up, it squeezes its eyes shut happily.
      const c = curlV.x;
      pose.eyeL = [pose.eyeL[0] * (1 - c) + 0.3 * c, pose.eyeL[1] * (1 - c) + c, pose.eyeL[2], pose.eyeL[3] * (1 - c)];
      pose.eyeR = [pose.eyeR[0] * (1 - c) + 0.3 * c, pose.eyeR[1] * (1 - c) + c, pose.eyeR[2], pose.eyeR[3] * (1 - c)];
    }
    pose.fx = [face.fx[0], face.fx[1], face.fx[2], face.fx[3]];
    pose.fx2 = [face.fx2[0], face.fx2[1], face.fx2[2], face.fx2[3] * winced];
    pose.mood = [Math.max(face.blush, Math.min(1, warmth * 1.4) * 0.55), screen.x * (0.85 + 0.15 * glow), face.excite + curlV.x * 0.5, 1];
    pose.armL = [handAt[0][0], handAt[0][1], handAt[0][2], Math.max(0, handSize[0].x)];
    pose.armR = [handAt[1][0], handAt[1][1], handAt[1][2], Math.max(0, handSize[1].x)];
    let drawn = true;
    if (gl) {
      // While the phone has taken the GPU away, the plainer figure stands in.
      const out = gl.lost();
      if (out !== shown.out) el.classList.toggle("no-gl", (shown.out = out));
      drawn = out || gl.render(pose);
    }

    // Where its head has ended up, worked out as the shader does; what it is
    // wearing is carried there (only written while there is something on it).
    {
      const c = Math.cos(lean);
      const n = Math.sin(lean);
      const up = (1.35 + hy) * sy * (1 - 0.2 * curlV.x);
      const k = curlV.x;
      headAt.x = (c * hx * sx - n * up) * (1 - k) - n * 0.5 * k;
      headAt.y = -0.98 + (n * hx * sx + c * up) * (1 - k) + c * 0.5 * k;
      headAt.a = tilt + lean;
      headAt.s = 1 - 0.18 * k;
    }
    if (worn.firstChild) {
      const at =
        "translate3d(" +
        ((headAt.x * box) / 2).toFixed(1) +
        "px," +
        ((-headAt.y * box) / 2).toFixed(1) +
        "px,0) rotate(" +
        (-headAt.a).toFixed(3) +
        "rad)" +
        (headAt.s < 0.998 ? " scale(" + headAt.s.toFixed(3) + ")" : "");
      if (at !== shown.head) worn.style.transform = shown.head = at;
      // The sunglasses sit on the eyes, which go where it looks.
      if (glasses?.isConnected)
        glasses.style.transform =
          "translate3d(" + (gaze.x * 0.05 * box).toFixed(1) + "px," + (gaze.y * 0.0375 * box).toFixed(1) + "px,0)";
    }
    if (cup.el) {
      if (!cup.el.isConnected) cup.el = null;
      else
        cup.el.style.transform =
          "translate3d(0," +
          ((-cup.y.x * box) / 2).toFixed(1) +
          "px,0) perspective(400px) rotateX(" +
          (cup.tip.x * 38).toFixed(1) +
          "deg) rotate(" +
          (cup.tip.x * -7).toFixed(1) +
          "deg)";
    }

    // The whole of it: thrown about, hopping, rolling, floating, come close,
    // and bobbing if it floats. Its styles are only written when they change.
    const bx = bob && !calm ? Math.sin(s * 0.9) * 2.5 : 0;
    const by = bob && !calm ? Math.sin(s * 1.7) * 5 : 0;
    let roll = 0;
    if (flipping.at >= 0) {
      const k = (t - flipping.at) / flipping.ms;
      if (k >= 1) {
        flipping.at = -1;
        feel("happy", 1000, ["giggle", 500]);
        burst("stars", 4);
        if (!sayUntil) say(words.flip, 1200);
      } else roll = flipping.dir * 360 * (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
    }
    const lifted = rise.x * box * 0.15 * (1 + Math.sin(s * 2.6) * 0.12);
    const transform =
      "translate3d(" +
      (off.x + bx + roam.x).toFixed(1) +
      "px," +
      // Coming close it grows from low down, so as not to cover what is under it.
      (off.y + by + hop.y - lifted - box * 0.25 * closest * close.x).toFixed(1) +
      "px,0)" +
      (Math.abs(close.x) > 0.002 ? " scale(" + (1 + close.x * closest).toFixed(3) + ")" : "") +
      (roll ? " rotate(" + roll.toFixed(1) + "deg)" : "");
    // The shadow shrinks and fades as it rises, and spreads as it curls up.
    // Set on the shadow alone, on its own layer: a variable on the figure
    // would have its whole subtree work out its style again every frame.
    const lift = by / 5 + ((hop.y - lifted) / (box * 0.3)) * 1.2;
    const shadow =
      (Math.abs(roam.x) > 0.05 ? "translateX(" + roam.x.toFixed(1) + "px) " : "") +
      "scale(" +
      (1 + lift * 0.12 + curlV.x * 0.1 + close.x * 0.2).toFixed(3) +
      ")";
    const shadeTo = (0.85 + lift * 0.15).toFixed(2);
    if (transform !== shown.move) move.style.transform = transform;
    if (shade && shadow !== shown.shadow) shade.style.transform = shadow;
    if (shade && shadeTo !== shown.shade) shade.style.opacity = shadeTo;
    shown.move = transform;
    shown.shadow = shadow;
    shown.shade = shadeTo;

    brisk =
      grip.id >= 0 ||
      flipping.at >= 0 ||
      !!rolling ||
      Math.abs(close.v) > 0.3 ||
      hop.v !== 0 ||
      hop.y < -0.5 ||
      Math.abs(off.vx) + Math.abs(off.vy) > 30 ||
      Math.abs(off.x) + Math.abs(off.y) > 1.5;

    if (calm) {
      // Still: draw again only when something is due to change, or the GPU was
      // not yet done building it.
      const due = Math.min(
        temp ? temp.until : Infinity,
        sayUntil || Infinity,
        t < handUntil ? handUntil : Infinity,
        drawn ? Infinity : t + 60,
      );
      if (due < Infinity) window.setTimeout(run, Math.max(16, due - now() + 8));
      return;
    }
    if (seen && !paused && !document.hidden) {
      raf = 1;
      nextFrame(step, brisk);
    }
  };
  function run() {
    if (!raf && !disposed && seen && !paused && !document.hidden) {
      last = now();
      raf = 1;
      nextFrame(step, true);
    }
  }
  const io = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    run();
  });
  io.observe(el);
  const visible = () => {
    if (document.hidden) {
      hiddenAt = now();
      return;
    }
    if (hiddenAt && now() - hiddenAt > 15000 && seen && !paused && !calm && !sleeping) {
      window.setTimeout(() => {
        if (disposed || job) return;
        feel("wow", 380, ["happy", 1500]);
        kick(2.2);
        wave(1500);
        say(words.back, 2200);
      }, 450);
    }
    hiddenAt = 0;
    lastActive = now();
    run();
  };
  document.addEventListener("visibilitychange", visible);
  show(now());
  size();
  if (season) {
    // The hat it found on another page of this visit.
    let had = calm;
    try {
      had ||= !!sessionStorage.getItem("hass-hat");
    } catch {
      /* It will find it again in a while. */
    }
    if (had) wear(false);
  }
  run();

  return {
    look: (x, y) => {
      look(x, y);
      active();
      run();
    },
    feel: (m, ms, then) => feel(m, ms, then),
    rest: (m) => {
      rest = m;
      show(now());
      run();
    },
    say,
    write: (text, opts) => {
      busy();
      return writeLine(text, opts).then(() => undefined);
    },
    burst,
    kick,
    float: (on) => {
      bob = on;
      run();
    },
    wave,
    cheer,
    laptop: (on) => {
      busy();
      laptop(on);
    },
    key: () => {
      busy();
      press();
    },
    curl: (on) => {
      busy();
      curl(on);
    },
    react: (text) => {
      busy();
      react(text);
    },
    greet,
    pause: (on) => {
      if (on === paused) return;
      paused = on;
      if (on) {
        cancelFrame(step);
        raf = 0;
      } else run();
    },
    hover,
    poke,
    grab,
    drag,
    drop,
    dragged: () => {
      const was = grip.was || now() - poppedAt < 400;
      grip.was = false;
      return was;
    },
    free: () => {
      const t = now();
      return (
        !acting &&
        !job &&
        !sayUntil &&
        !petting &&
        !hovered &&
        !sleeping &&
        grip.id < 0 &&
        t >= crossUntil &&
        !(temp && t < temp.until) &&
        !floating &&
        !row &&
        t - lastDirect > 5000
      );
    },
    place: () => ({ x: roam.x, y: 0, size: 1 + close.x * closest }),
    dispose: () => {
      disposed = true;
      cancelFrame(step);
      job?.cancel();
      window.clearInterval(spinTimer);
      window.clearTimeout(reactTimer);
      actTimers.forEach((id) => window.clearTimeout(id));
      lap.timers.forEach((id) => window.clearTimeout(id));
      io.disconnect();
      sizes.disconnect();
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("scroll", scrolled);
      window.removeEventListener("pointermove", watch);
      window.removeEventListener("pointerdown", watch);
      window.removeEventListener("touchstart", touch);
      window.removeEventListener("touchmove", touch);
      window.removeEventListener("devicemotion", motion);
      window.removeEventListener("deviceorientation", tilt);
      window.screen.orientation?.removeEventListener("change", turned);
      document.removeEventListener("copy", copied);
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
      window.clearTimeout(holdTimer);
      window.clearInterval(purrTimer);
      window.clearTimeout(strokeTimer);
      window.clearTimeout(flipTimer);
      crossTimers.forEach((id) => window.clearTimeout(id));
      pokeTimers.forEach((id) => window.clearTimeout(id));
      blowTimers.forEach((id) => window.clearTimeout(id));
      battery?.removeEventListener("levelchange", charge);
      battery?.removeEventListener("chargingchange", plugged);
      floating = null;
      cup.el?.remove();
      fx.replaceChildren();
      air.replaceChildren();
      worn.replaceChildren();
      el.classList.remove("has-hat");
      gl?.dispose();
    },
  };
}

/**
 * Hassi as a button: a tap pokes it, a drag throws it. `notes` are the things
 * it may work on by itself on its laptop when nobody is busy with it. On a
 * `stage` it has room to roll about and to come up close; `onKnock` hears it
 * knock on the glass, and where on the screen.
 */
export function Mascot({
  ref,
  locale,
  bob = true,
  side = "right",
  notes,
  stage = false,
  onKnock,
  className = "",
}: {
  ref?: Ref<MascotHandle>;
  locale: Locale;
  bob?: boolean;
  side?: "left" | "right" | "center";
  notes?: string[];
  stage?: boolean;
  onKnock?: (x: number, y: number) => void;
  className?: string;
}) {
  const root = useRef<HTMLButtonElement>(null);
  const api = useRef<Controller | null>(null);
  const lines = useRef(notes);
  const knocked = useRef(onKnock);
  useEffect(() => {
    lines.current = notes;
    knocked.current = onKnock;
  }, [notes, onKnock]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const ctl = alive(el, {
      locale,
      bob,
      calm: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      stage,
      notes: () => lines.current,
      knock: (x, y) => knocked.current?.(x, y),
    });
    api.current = ctl;
    return () => {
      ctl.dispose();
      api.current = null;
    };
  }, [locale, bob, stage]);

  useImperativeHandle(
    ref,
    () => ({
      look: (x, y) => api.current?.look(x, y),
      feel: (mood, ms, then) => api.current?.feel(mood, ms, then),
      rest: (mood) => api.current?.rest(mood),
      say: (text, ms) => api.current?.say(text, ms),
      write: (text, opts) => api.current?.write(text, opts) ?? Promise.resolve(),
      burst: (kind, n) => api.current?.burst(kind, n),
      kick: (amount) => api.current?.kick(amount),
      float: (on) => api.current?.float(on),
      wave: (ms) => api.current?.wave(ms),
      cheer: (ms) => api.current?.cheer(ms),
      laptop: (on) => api.current?.laptop(on),
      key: () => api.current?.key(),
      curl: (on) => api.current?.curl(on),
      react: (text) => api.current?.react(text),
      greet: (ms) => api.current?.greet(ms),
      pause: (on) => api.current?.pause(on),
      free: () => api.current?.free() ?? false,
      place: () => api.current?.place() ?? { x: 0, y: 0, size: 1 },
    }),
    [],
  );

  return (
    <button
      ref={root}
      type="button"
      className={"pet " + className}
      data-side={side}
      data-mood="idle"
      aria-label={SAYINGS[locale].label}
      onPointerEnter={(e) => e.pointerType === "mouse" && api.current?.hover(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && api.current?.hover(false)}
      onPointerDown={(e) => api.current?.grab(e.nativeEvent)}
      onPointerMove={(e) => api.current?.drag(e.nativeEvent)}
      onPointerUp={(e) => api.current?.drop(e.nativeEvent)}
      onPointerCancel={(e) => api.current?.drop(e.nativeEvent, true)}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (!api.current?.dragged()) api.current?.poke();
      }}
    >
      <span className="pet-shadow" aria-hidden="true" />
      <span className="pet-move">
        <canvas className="pet-gl" aria-hidden="true" />
        <span className="pet-css" aria-hidden="true">
          <span className="pet-css-body" />
          <span className="pet-css-head">
            <i />
            <i />
          </span>
        </span>
        <span className="pet-head" aria-hidden="true" />
        <span className="pet-lap" aria-hidden="true">
          <span className="lap-body">
            <span className="lap-lid">
              <span className="lap-logo" />
            </span>
            <span className="lap-base" />
          </span>
        </span>
        <span className="pet-fx" aria-hidden="true" />
        <span className="pet-say" aria-hidden="true">
          <span className="pet-spin" />
          <span className="pet-say-t" />
          <i className="pet-caret" />
        </span>
      </span>
      <span className="pet-air" aria-hidden="true" />
    </button>
  );
}
