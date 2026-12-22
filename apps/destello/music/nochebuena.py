"""La música de Destello: «Nochebuena de cristal».

Una caja de música con charango, quena y chajchas que recorre tres villancicos de
dominio público (Noche de paz, O Tannenbaum y Jingle Bells) y vuelve al primero.
Todo es sintetizado: no usa grabaciones ni muestras de nadie.

    AUDIOLIB=/ruta/a/sonido-para-video/scripts python3 music/nochebuena.py salida/

Escribe `pista.wav` y `notas.json`: el momento, la altura y la fuerza de cada nota de la
melodía, para que cada una encienda las luces del árbol que están a su altura.
"""
import json
import os
import sys

import numpy as np

sys.path.insert(0, os.environ.get("AUDIOLIB", os.path.expanduser("~/.claude/skills/sonido-para-video/scripts")))
from audiolib import FS, Estudio, compresor, escribir_wav, filt, hz, lufs, pico_real  # noqa: E402
from scipy.ndimage import maximum_filter1d, uniform_filter1d  # noqa: E402

NOTA = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def midi(n):
    """«Bb4» → 70."""
    return 12 * (int(n[-1]) + 1) + NOTA[n[0]] + (n.count("#") - n[1:].count("b"))


def frase(texto):
    """«G4:1.5 A4:.5 -:1» → [(midi o None, pulsos)]"""
    out = []
    for p in texto.split():
        n, d = p.split(":")
        out.append((None if n == "-" else midi(n), float(d)))
    return out


NOCHE = frase("""
G4:1.5 A4:.5 G4:1  E4:3  G4:1.5 A4:.5 G4:1  E4:3
D5:2 D5:1  B4:3  C5:2 C5:1  G4:3
A4:2 A4:1  C5:1.5 B4:.5 A4:1  G4:1.5 A4:.5 G4:1  E4:3
A4:2 A4:1  C5:1.5 B4:.5 A4:1  G4:1.5 A4:.5 G4:1  E4:3
D5:2 D5:1  F5:1.5 D5:.5 B4:1  C5:3  E5:3
C5:1 G4:1 E4:1  G4:1.5 F4:.5 D4:1  C4:3  -:3""")
NOCHE_AC = "C C C C G G C C F F C C F F C C G G C C C G C C".split()

A_ = "F4:.75 F4:.25 F4:1 G4:1  A4:.75 A4:.25 A4:1.5 A4:.5  G4:.5 A4:.5 Bb4:1 E4:1  G4:1 F4:1"
PINO = frase(f"""{A_} -:.5 C4:.5  {A_} -:.5 C5:.5
C5:.5 A4:.5 D5:1.5 C5:.5  C5:.5 Bb4:.5 Bb4:1.5 Bb4:.5  Bb4:.5 G4:.5 C5:1.5 Bb4:.5  Bb4:.5 A4:.5 A4:1.5 C4:.5
{A_} -:1""")
PINO_AC = "F F Gm F F F Gm F F C7 C7 F F F Gm F".split()

CASCABEL = frase("""
E4:1 E4:1 E4:2  E4:1 E4:1 E4:2  E4:1 G4:1 C4:1.5 D4:.5  E4:4
F4:1 F4:1 F4:1.5 F4:.5  F4:1 E4:1 E4:1 E4:.5 E4:.5  E4:1 D4:1 D4:1 E4:1  D4:2 G4:2
E4:1 E4:1 E4:2  E4:1 E4:1 E4:2  E4:1 G4:1 C4:1.5 D4:.5  E4:4
F4:1 F4:1 F4:1.5 F4:.5  F4:1 E4:1 E4:1 E4:.5 E4:.5  G4:1 G4:1 F4:1 D4:1  C4:4""")
CASCABEL_AC = "C C C C F C D7 G C C C C F C G C".split()

# bajo, y las voces del acompañamiento en el registro del charango
ACORDES = {
    "C": (36, [64, 67, 72, 76]), "G": (43, [62, 67, 71, 74]), "F": (41, [65, 69, 72, 77]),
    "Gm": (43, [62, 67, 70, 74]), "C7": (36, [64, 67, 70, 76]), "D7": (38, [66, 69, 72, 74]),
    "Am": (45, [64, 69, 72, 76]), "Dm": (38, [65, 69, 74, 77]),
}


class Caja(Estudio):
    """El estudio de siempre, con una caja de música y el cuaderno donde se anota cada nota."""

    def __init__(self, **k):
        super().__init__(**k)
        self.notas = []
        self.golpes = []

    def lamina(self, t0, m, vel=0.6, pan=0.0, largo=1.0, bus="caja"):
        """Una lámina de caja de música: casi un seno, con el brillo corto de la púa."""
        f = hz(m)
        n = int(3.2 * FS)
        t = np.arange(n) / FS
        cae = 1.25 * largo * (440 / f) ** 0.42

        def voz(ff):
            v = np.sin(2 * np.pi * ff * t) * np.exp(-t / cae)
            for r, a, dec in [(2.0, 0.2, 0.42), (3.01, 0.13, 0.26), (5.42, 0.11, 0.1), (8.93, 0.05, 0.035)]:
                if ff * r < 15000:
                    v += a * (0.55 + 0.6 * vel) * np.sin(2 * np.pi * ff * r * t) * np.exp(-t / dec)
            return v

        # El cuerpo va al centro (en un celular todo suena en mono); el ancho, apenas a los lados.
        centro = voz(f) + filt(self.ruido(n), ("bp", 5200, 0.8)) * np.exp(-t / 0.003) * 0.12 * vel
        s = np.vstack([centro + 0.16 * voz(f * 2 ** (-2.4 / 1200)), centro + 0.16 * voz(f * 2 ** (2.4 / 1200))])
        a = (pan + 1) * np.pi / 4
        self.add(bus, s * np.minimum(1, t / 0.0012) * np.array([[np.cos(a) * 1.41], [np.sin(a) * 1.41]]), t0, 0.075 * vel)

    def toca(self, t0, m, vel):
        """Una nota de la melodía: suena, y queda anotada."""
        t0 += self.rng.normal(0, 0.005)
        self.lamina(t0, m, vel, pan=np.clip((m - 76) / 40, -0.35, 0.35))
        self.notas.append((t0, m, vel))


# ───────────────────────── la partitura ─────────────────────────
def compas_vals(e, t, pulso, ac, vel, estilo, sig=None):
    """Un compás de tres: bajo en el uno, y el charango que lo desgrana."""
    bajo, voces = ACORDES[ac]
    e.piano(t, bajo + 12, pulso * 2.6, 0.5 * vel, pan=-0.08)
    e.piano(t, bajo + 19, pulso * 2.4, 0.22 * vel, pan=0.08)
    e.golpes.append((t, 0.55 * vel))
    if estilo == "gotas":
        orden = [0, 2, 1, 3, 2, 1]
        for k, i in enumerate(orden):
            s = e.cuerda(hz(voces[i]), 1.9, (0.42 if k else 0.5) * vel * e.rng.uniform(0.85, 1), t60=2.2, brillo=0.42)
            e.add("cuerdas", s, t + k * pulso / 2 + e.rng.normal(0, 0.004), 0.15, pan=-0.42 + 0.12 * k)
    elif estilo == "vals":
        for k in (1, 2):
            for j, m in enumerate(voces[:3]):
                s = e.cuerda(hz(m), 1.0, 0.5 * vel * e.rng.uniform(0.85, 1), t60=1.2, brillo=0.55)
                e.add("cuerdas", s, t + k * pulso + j * 0.011, 0.13, pan=-0.4 + 0.1 * j)
        e.maraca(t + pulso, 0.2 * vel, 0.05, 0.4)
        e.maraca(t + 2 * pulso, 0.28 * vel, 0.06, 0.4)
        e.bombo_leguero(t, 0.2 * vel)


def canta(e, t0, pulso, melodia, sube, vel, eco=None, quena=None):
    """La melodía en la caja; con `eco`, otra lámina la acompaña; con `quena`, la dobla el viento."""
    t = t0
    for k, (m, d) in enumerate(melodia):
        if m is not None:
            v = vel * (1.0 if d >= 1 else 0.8) * e.rng.uniform(0.92, 1.04)
            e.toca(t, m + sube, v)
            if d >= 3:
                e.lamina(t + pulso * 1.5, m + sube + 12, v * 0.28, pan=0.4)
            if eco is not None:
                e.lamina(t + 0.012, m + sube + eco, v * 0.4, pan=-0.3)
            if quena is not None:
                e.quena(t, d * pulso * 0.94, m + quena, 0.42 * vel)
        t += d * pulso
    return t


def partitura():
    e = Caja(dur=150.0, bpm=80, compas=3, cola=5.0, semilla=2412)
    t = 0.35
    # Alguien da cuerda a la caja: dos compases de gotas.
    p = 60 / 78
    for k, m in enumerate([72, 76, 79, 84, 79, 76, 74, 79, 83, 86, 83, 79]):
        e.toca(t + k * p / 2, m, 0.3 + 0.02 * k)
    e.colchon(t, 6 * p, [60, 67, 72, 76], 0.26, 1.2, 1.4, 1300)
    t += 6 * p

    # I · Noche de paz. Primero sola; a la mitad entra la quena.
    ini = t
    for k, ac in enumerate(NOCHE_AC):
        tk = ini + k * 3 * p
        compas_vals(e, tk, p, ac, 0.62 if k < 8 else 0.78, "gotas")
        if k % 2 == 0:
            e.colchon(tk, 6 * p, ACORDES[ac][1][:3], 0.24 if k < 8 else 0.34, 0.8, 1.2, 1500)
    canta(e, ini, p, NOCHE[:16], 12, 0.72)
    mitad = ini + 8 * 3 * p
    canta(e, mitad, p, NOCHE[16:], 12, 0.7, quena=12)
    t = ini + 24 * 3 * p
    e.destello(t - 1.5 * p, 96, 0.22)

    # Puente: la caja sube hasta el fa.
    p2 = 60 / 106
    for k, m in enumerate([72, 76, 79, 82, 84, 88]):
        e.toca(t + k * p2 / 2, m, 0.42 + 0.03 * k)
    e.piano(t, 48, 3 * p2, 0.4)
    t += 3 * p2

    # II · O Tannenbaum, a paso de vals.
    ini = t
    for k, ac in enumerate(PINO_AC):
        tk = ini + k * 3 * p2
        if ac == "Gm":
            compas_vals(e, tk, p2, "Gm", 0.8, "vals")
            e.piano(tk + 2 * p2, 48, p2, 0.34)
        else:
            compas_vals(e, tk, p2, ac, 0.8, "vals")
        if k % 2 == 0:
            e.colchon(tk, 6 * p2, ACORDES[ac][1][:3], 0.26, 0.5, 0.9, 1700)
    e.toca(ini - p2 / 2, 72, 0.5)
    canta(e, ini, p2, PINO, 12, 0.76)
    # La quena responde en el estribillo del medio.
    medio = 8 * 3
    acum = 0.0
    for m, d in PINO:
        if m is not None and medio <= acum < medio + 12:
            e.quena(ini + acum * p2, d * p2 * 0.92, m + 12, 0.4)
        acum += d
    t = ini + 16 * 3 * p2
    e.destello(t - p2, 93, 0.2)

    # Puente al do: sol séptima.
    p3 = 60 / 118
    for k, m in enumerate([79, 83, 86, 89, 91, 95, 91, 89]):
        e.toca(t + k * p3 / 2, m, 0.4 + 0.02 * k)
    e.piano(t, 43, 4 * p3, 0.4)
    for k in range(4):
        e.maraca(t + k * p3, 0.16 + 0.05 * k, 0.05, 0.4)
    t += 4 * p3

    # III · Jingle Bells, con cascabeles.
    ini = t
    for k, ac in enumerate(CASCABEL_AC):
        tk = ini + k * 4 * p3
        bajo, voces = ACORDES[ac]
        e.bajo_redondo(tk, bajo + 12, p3 * 1.4, 0.34)
        e.bajo_redondo(tk + 2 * p3, bajo + (19 if ac != "D7" else 16), p3 * 1.2, 0.28)
        e.bombo_leguero(tk, 0.3)
        e.bombo_leguero(tk + 2.5 * p3, 0.16)
        for q in range(4):
            e.golpes.append((tk + q * p3, 0.75 if q % 2 == 0 else 0.45))
            e.maraca(tk + q * p3, 0.34 if q % 2 else 0.24, 0.05, 0.42, corte=5200)
            e.maraca(tk + (q + 0.5) * p3, 0.17, 0.04, 0.3, corte=6200)
            if q % 2:
                for j, m in enumerate(voces):
                    s = e.cuerda(hz(m), 0.6, 0.5 * e.rng.uniform(0.85, 1), t60=0.8, brillo=0.6)
                    e.add("cuerdas", s, tk + q * p3 + j * 0.008, 0.115, pan=-0.45 + 0.1 * j)
        if k % 2 == 0:
            e.colchon(tk, 8 * p3, voces[:3], 0.22, 0.3, 0.7, 1900)
    n = next(i for i, _ in enumerate(CASCABEL) if sum(d for _, d in CASCABEL[:i]) >= 32)
    canta(e, ini, p3, CASCABEL[:n], 24, 0.66)
    canta(e, ini + 32 * p3, p3, CASCABEL[n:], 24, 0.72, eco=-8, quena=12)
    t = ini + 16 * 4 * p3

    # IV · Vuelve la noche, cada vez más despacio, y la caja se queda sin cuerda.
    for k, m in enumerate([84, 88, 91, 96]):
        e.toca(t + k * 0.42, m, 0.42 - 0.04 * k)
    t += 4 * 0.42 + 0.35
    # Los últimos ocho compases del villancico.
    acum, desde = 0.0, []
    for m, d in NOCHE:
        if acum >= 16 * 3:
            desde.append((m, d))
        acum += d
    for k in range(8):
        pk = p * (1 + 0.012 * k * k)
        ac = NOCHE_AC[16 + k]
        compas_vals(e, t, pk, ac, 0.66 - 0.045 * k, "gotas")
        e.colchon(t, 3 * pk, ACORDES[ac][1][:3], 0.28 - 0.02 * k, 0.6, 1.4, 1400)
        dentro, a = [], 0.0
        while desde and a < 3:
            m, d = desde.pop(0)
            dentro.append((m, d))
            a += d
        canta(e, t, pk, dentro, 12, 0.7 - 0.03 * k, quena=12 if 4 <= k < 7 else None)
        t += 3 * pk
    for k, m in enumerate([72, 79, 84, 88, 96]):
        e.toca(t - 2.2 + k * 0.4, m, 0.34 - 0.04 * k)
    e.dur = t + 2.4
    return e


def maestro(p, objetivo=-17.0, techo=-3.0):
    """Compresión suave y un limitador que mira hacia adelante, sin bucles de Python."""
    # Nada útil por encima de los 15 kHz, y es donde se esconden los picos entre muestras.
    p = filt(p, ("lp", 15000, 0.6), ("lp", 15000, 0.6))
    p = p / np.max(np.abs(p)) * 0.6
    nivel = np.sqrt(np.maximum(filt(np.mean(p ** 2, axis=0), ("lp", 6)), 0) + 1e-10)
    db = 20 * np.log10(nivel)
    p = p * 10 ** (-np.maximum(0, db + 24) * 0.4 / 20)
    for _ in range(4):
        p = p * 10 ** ((objetivo - lufs(p)) / 20)
        tope = 10 ** (techo / 20)
        pico = maximum_filter1d(np.max(np.abs(p), axis=0), size=int(0.012 * FS))
        g = uniform_filter1d(np.minimum(1, tope / np.maximum(pico, 1e-9)), size=int(0.006 * FS))
        p = p * g
    return p


if __name__ == "__main__":
    salida = sys.argv[1] if len(sys.argv) > 1 else "salida"
    e = partitura()
    e.N = max(e.N, int((e.dur + 5) * FS))
    for b in e.bus:
        falta = e.N - e.bus[b].shape[1]
        if falta > 0:
            e.bus[b] = np.pad(e.bus[b], ((0, 0), (0, falta)))
    e.nivel.update({"caja": 1.7, "cuerdas": 5.2, "armonia": 3.0, "melodia": 1.5, "colchon": 2.6, "perc": 7.0, "bajo": 0.9, "bombo": 0.85, "fx": 1.4})
    e.envio.update({"caja": 0.42, "melodia": 0.5, "cuerdas": 0.3, "colchon": 0.35, "perc": 0.2, "fx": 0.5})
    e.eq = {"caja": [("hp", 220), ("peak", 3200, 0.8, -2.5), ("hs", 8000, 0.7, -3)], "cuerdas": [("hp", 170), ("hs", 6500, 0.7, -4)], "armonia": [("hp", 70), ("hs", 5000, 0.7, -5)], "melodia": [("hp", 300), ("hs", 6000, 0.7, -3)], "perc": [("hp", 2500), ("hs", 9000, 0.7, -5)]}
    e.ecualizar()
    d = e.dur
    e.diag([(1, 5), (8, 30), (32, 60), (64, 90), (95, 125), (128, d - 3)])
    p = e.mezclar(list(e.bus), e.ir_sala(rt60=2.1, largo=3.4, pre=0.02), 0.34)
    # Sin plegado: empieza y termina en silencio, y así el bucle respira.
    n = p.shape[1]
    t = np.arange(n) / FS
    p *= np.minimum(1, t / 0.05) * np.clip((d - t) / 1.6, 0, 1) ** 1.3
    p = maestro(p)
    escribir_wav(os.path.join(salida, "pista.wav"), p)
    lo, hi = 67, 96
    notas = sorted((round(t, 2), round(float(np.clip((m - lo) / (hi - lo), 0, 1)), 2), round(min(1, v * 1.25), 2)) for t, m, v in e.notas)
    golpes = sorted((round(t, 2), round(v, 2)) for t, v in e.golpes)
    json.dump({"dur": round(d, 2), "notes": notas, "beats": golpes}, open(os.path.join(salida, "notas.json"), "w"), separators=(",", ":"))
    print(f"{d:.1f} s · {len(notas)} notas · LUFS {lufs(p):.1f} · pico real {pico_real(p):.2f} dBTP")
    for a in range(0, int(d), 15):
        x = p[:, a * FS:(a + 15) * FS]
        mono = np.mean(x, axis=0)
        print(f"  {a:>3}s  RMS {20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9):6.1f} dBFS   L/R {np.corrcoef(x[0], x[1])[0, 1]:.2f}   en mono {20 * np.log10(np.sqrt(np.mean(mono ** 2)) / np.sqrt(np.mean(x ** 2))):.1f} dB")
