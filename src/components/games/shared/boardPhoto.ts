import type { CSSProperties } from 'react';

// Source-pixel rectangles let every responsive tile reuse the original photograph.
type Rect = readonly [x: number, y: number, width: number, height: number];
type Theme = 'cricket' | 'car' | 'zoo';
const photoWidths = { cricket: 1178, car: 1152, zoo: 1229 };
const photoHeight = 1536;

export function boardPhoto(theme: Theme, [x, y, width, height]: Rect): CSSProperties {
  const fullWidth = photoWidths[theme];
  return {
    backgroundImage: `url("/assets/sprites/${theme}/board.jpg")`,
    backgroundRepeat: 'no-repeat',
    backgroundSize: `${100 * fullWidth / width}% ${100 * photoHeight / height}%`,
    backgroundPosition: `${width === fullWidth ? 0 : 100 * x / (fullWidth - width)}% ${height === photoHeight ? 0 : 100 * y / (photoHeight - height)}%`,
  };
}

// Look up artwork by outcome so the painted icon follows the game's actual wheel.
export const cricketTiles = {
  pbks: [95, 197, 131, 118], kkr: [244, 197, 125, 116],
  csk: [385, 197, 126, 116], mi: [528, 197, 126, 116],
  lsg: [95, 338, 131, 117], srh: [95, 615, 131, 118],
  dc: [528, 885, 126, 117], rcb: null,
} satisfies Record<string, Rect | null>;

export const carTiles = {
  porsche: [185, 281, 94, 94], vw: [302, 281, 94, 94],
  mercedes: [416, 281, 94, 94], ferrari: [529, 281, 94, 94],
  lexus: [644, 281, 94, 94], bmw: [757, 281, 94, 94],
  maserati: [873, 281, 94, 94], lambo: [908, 572, 94, 94],
} satisfies Record<string, Rect | null>;

export const zooTiles = {
  pigeon: [69, 280, 138, 102], swallow: [219, 280, 150, 102],
  goldshark: [537, 280, 157, 102], rabbit: [705, 280, 146, 102],
  shark: [541, 842, 148, 94], lion: [700, 842, 145, 94],
  eagle: [231, 842, 147, 94], peacock: [70, 615, 136, 112],
  monkey: null, panda: null, takeall: null, winmore: null,
} satisfies Record<string, Rect | null>;

export const betPhotos = {
  cricket: {
    mi: [28, 1061, 269, 168], dc: [313, 1061, 270, 168],
    lsg: [598, 1061, 269, 168], rcb: [884, 1061, 270, 168],
    srh: [28, 1248, 269, 169], pbks: [313, 1248, 270, 169],
    kkr: [598, 1248, 269, 169], csk: [884, 1248, 270, 169],
  },
  car: {
    ferrari: [38, 1012, 258, 187], lambo: [312, 1012, 257, 187],
    maserati: [584, 1012, 257, 187], porsche: [855, 1012, 258, 187],
    mercedes: [38, 1212, 258, 188], bmw: [312, 1212, 257, 188],
    lexus: [584, 1212, 257, 188], vw: [855, 1212, 258, 188],
  },
  zoo: {
    bird: [49, 981, 376, 149], shark: [432, 981, 366, 149], beast: [806, 981, 375, 149],
    pigeon: [49, 1138, 280, 140], peacock: [335, 1138, 279, 140],
    panda: [620, 1138, 276, 140], monkey: [902, 1138, 279, 140],
    swallow: [49, 1285, 280, 141], eagle: [335, 1285, 279, 141],
    lion: [620, 1285, 276, 141], rabbit: [902, 1285, 279, 141],
  },
} satisfies Record<Theme, Record<string, Rect>>;
