/**
 * Text support for the built-in Helvetica font with WinAnsiEncoding (Windows-1252): covers Dutch, French
 * and English. Characters outside it are written as '?'.
 */

/** Windows-1252 bytes 0x80-0x9F that differ from Latin-1. */
const WIN_ANSI_EXTRA: Record<string, number> = {
    '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87, 'ˆ': 0x88, '‰': 0x89, 'Š': 0x8a,
    '‹': 0x8b, 'Œ': 0x8c, 'Ž': 0x8e, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97,
    '˜': 0x98, '™': 0x99, 'š': 0x9a, '›': 0x9b, 'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f,
};

export function encodeWinAnsi(text: string): number[] {
    return Array.from(text, (char) => {
        const code = char.codePointAt(0) as number;
        if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff)) {
            return code;
        }
        return WIN_ANSI_EXTRA[char] ?? 0x3f;
    });
}

/** Helvetica advance widths (AFM, 1/1000 em) for ASCII 0x20-0x7E. */
const ASCII_WIDTHS = [
    278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
    556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
    1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
    667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
    333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
    556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];

const OTHER_WIDTHS: Record<string, number> = {
    '€': 556, '‘': 222, '’': 222, '‚': 222, '“': 333, '”': 333, '„': 333, '…': 1000, '–': 556, '—': 1000, '•': 350,
    '«': 556, '»': 556, '°': 400, '·': 278, ' ': 278, 'ß': 611, 'æ': 889, 'Æ': 1000, 'ø': 611, 'Ø': 778,
    'œ': 944, 'Œ': 1000,
};

function charWidth(char: string): number {
    const code = char.codePointAt(0) as number;
    if (code >= 0x20 && code <= 0x7e) {
        return ASCII_WIDTHS[code - 0x20];
    }
    if (OTHER_WIDTHS[char] !== undefined) {
        return OTHER_WIDTHS[char];
    }
    // Accented letters are as wide as their base letter (é = e).
    const base = char.normalize('NFD').charCodeAt(0);
    return base >= 0x20 && base <= 0x7e ? ASCII_WIDTHS[base - 0x20] : 556;
}

/** Width of `text` in points at `fontSize`. */
export function textWidth(text: string, fontSize: number): number {
    let units = 0;
    for (const char of text) {
        units += charWidth(char);
    }
    return units * fontSize / 1000;
}

/** Greedy word wrap; a single word longer than the line is kept whole. */
export function wrapText(text: string, fontSize: number, maxWidth: number): string[] {
    const lines: string[] = [];
    let line = '';
    for (const word of text.split(/\s+/).filter(Boolean)) {
        const candidate = line ? `${ line } ${ word }` : word;
        if (line && textWidth(candidate, fontSize) > maxWidth) {
            lines.push(line);
            line = word;
        } else {
            line = candidate;
        }
    }
    if (line) {
        lines.push(line);
    }
    return lines;
}
