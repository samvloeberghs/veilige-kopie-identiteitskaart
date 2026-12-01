import { encodeWinAnsi } from './pdf-text';

/**
 * Minimal, synchronous PDF 1.4 writer for a single page with JPEG images, Helvetica text and outlines.
 * Synchronous on purpose: iOS only allows sharing a file within the click's user activation.
 * JPEGs are embedded as-is (DCTDecode), so there is no second compression.
 */

export interface PdfJpeg {
    bytes: Uint8Array;
    /** Pixel size of the JPEG. */
    width: number;
    height: number;
}

/** All positions in points (1/72 inch), origin bottom-left; `x`/`y` is the bottom-left corner. */
export interface PdfPage {
    width: number;
    height: number;
    images: { image: PdfJpeg; x: number; y: number; width: number; height: number }[];
    /** Outlined rectangles; `gray` 0 = black, 1 = white. */
    rects: { x: number; y: number; width: number; height: number; gray: number; lineWidth: number }[];
    /** `y` is the text baseline. */
    texts: { text: string; x: number; y: number; size: number; gray: number }[];
}

export interface PdfInfo {
    title: string;
    subject: string;
    creator: string;
    producer: string;
    creationDate: Date;
}

type Part = string | Uint8Array;

const BINARY_MARKER = new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]);

/** Ids of the fixed objects; images follow from FIRST_IMAGE_ID. */
const CATALOG_ID = 1;
const PAGES_ID = 2;
const PAGE_ID = 3;
const FONT_ID = 4;
const INFO_ID = 5;
const CONTENT_ID = 6;
const FIRST_IMAGE_ID = 7;

export function writePdf(page: PdfPage, info: PdfInfo): Uint8Array<ArrayBuffer> {
    const imageIds = page.images.map((_, index) => FIRST_IMAGE_ID + index);
    const content = asciiBytes(contentStream(page));

    const objects: Part[][] = [];
    objects[CATALOG_ID] = [`<< /Type /Catalog /Pages ${ PAGES_ID } 0 R >>`];
    objects[PAGES_ID] = [`<< /Type /Pages /Kids [${ PAGE_ID } 0 R] /Count 1 >>`];
    objects[PAGE_ID] = [
        `<< /Type /Page /Parent ${ PAGES_ID } 0 R /MediaBox [0 0 ${ num(page.width) } ${ num(page.height) }]`
        + ` /Resources << /Font << /F1 ${ FONT_ID } 0 R >> /XObject << ${ imageIds.map((id, index) => `/Im${ index + 1 } ${ id } 0 R`).join(' ') } >> >>`
        + ` /Contents ${ CONTENT_ID } 0 R >>`,
    ];
    objects[FONT_ID] = ['<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
    objects[INFO_ID] = [
        `<< /Title ${ utf16Hex(info.title) } /Subject ${ utf16Hex(info.subject) } /Creator ${ utf16Hex(info.creator) }`
        + ` /Producer ${ utf16Hex(info.producer) } /CreationDate (${ pdfDate(info.creationDate) }) >>`,
    ];
    objects[CONTENT_ID] = [`<< /Length ${ content.length } >>\nstream\n`, content, '\nendstream'];
    page.images.forEach(({ image }, index) => {
        objects[imageIds[index]] = [
            `<< /Type /XObject /Subtype /Image /Width ${ image.width } /Height ${ image.height }`
            + ` /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${ image.bytes.length } >>\nstream\n`,
            image.bytes,
            '\nendstream',
        ];
    });

    const out = new ByteWriter();
    out.write('%PDF-1.4\n');
    out.write(BINARY_MARKER);

    const offsets: number[] = [];
    for (let id = 1; id < objects.length; id++) {
        offsets[id] = out.length;
        out.write(`${ id } 0 obj\n`);
        objects[id].forEach((part) => out.write(part));
        out.write('\nendobj\n');
    }

    const xrefOffset = out.length;
    out.write(`xref\n0 ${ objects.length }\n0000000000 65535 f \n`);
    for (let id = 1; id < objects.length; id++) {
        out.write(`${ String(offsets[id]).padStart(10, '0') } 00000 n \n`);
    }
    out.write(`trailer\n<< /Size ${ objects.length } /Root ${ CATALOG_ID } 0 R /Info ${ INFO_ID } 0 R >>\nstartxref\n${ xrefOffset }\n%%EOF\n`);

    return out.toBytes();
}

function contentStream(page: PdfPage): string {
    const ops: string[] = [];
    page.images.forEach(({ x, y, width, height }, index) => {
        ops.push(`q ${ num(width) } 0 0 ${ num(height) } ${ num(x) } ${ num(y) } cm /Im${ index + 1 } Do Q`);
    });
    page.rects.forEach(({ x, y, width, height, gray, lineWidth }) => {
        ops.push(`${ num(gray) } G ${ num(lineWidth) } w ${ num(x) } ${ num(y) } ${ num(width) } ${ num(height) } re S`);
    });
    page.texts.forEach(({ text, x, y, size, gray }) => {
        const hex = encodeWinAnsi(text).map(hexByte).join('');
        ops.push(`BT /F1 ${ num(size) } Tf ${ num(gray) } g ${ num(x) } ${ num(y) } Td <${ hex }> Tj ET`);
    });
    return ops.join('\n');
}

/** Plain decimal with at most 2 decimals: PDF does not accept exponent notation. */
function num(value: number): string {
    return (Math.round(value * 100) / 100).toFixed(2).replace(/\.?0+$/, '') || '0';
}

function hexByte(byte: number): string {
    return byte.toString(16).padStart(2, '0').toUpperCase();
}

/** Text string as UTF-16BE with byte order mark: any character, no escaping. */
function utf16Hex(text: string): string {
    let hex = 'FEFF';
    for (let i = 0; i < text.length; i++) {
        hex += text.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
    }
    return `<${ hex }>`;
}

function pdfDate(date: Date): string {
    const pad = (value: number) => String(value).padStart(2, '0');
    return `D:${ date.getUTCFullYear() }${ pad(date.getUTCMonth() + 1) }${ pad(date.getUTCDate()) }`
        + `${ pad(date.getUTCHours()) }${ pad(date.getUTCMinutes()) }${ pad(date.getUTCSeconds()) }Z`;
}

function asciiBytes(text: string): Uint8Array {
    const bytes = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) {
        const code = text.charCodeAt(i);
        if (code > 0x7f) {
            throw new Error('PDF structure must be ASCII; encode text as hex.');
        }
        bytes[i] = code;
    }
    return bytes;
}

class ByteWriter {
    readonly #chunks: Uint8Array[] = [];
    length = 0;

    write(part: Part): void {
        const bytes = typeof part === 'string' ? asciiBytes(part) : part;
        this.#chunks.push(bytes);
        this.length += bytes.length;
    }

    toBytes(): Uint8Array<ArrayBuffer> {
        const bytes = new Uint8Array(this.length);
        let offset = 0;
        for (const chunk of this.#chunks) {
            bytes.set(chunk, offset);
            offset += chunk.length;
        }
        return bytes;
    }
}
