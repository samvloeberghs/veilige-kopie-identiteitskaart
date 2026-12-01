import { PdfInfo, PdfJpeg, PdfPage, writePdf } from './pdf-writer';
import { wrapText } from './pdf-text';

const POINTS_PER_MM = 72 / 25.4;
const A4_WIDTH = 210 * POINTS_PER_MM;
const A4_HEIGHT = 297 * POINTS_PER_MM;

/** ID-1 card width: printed at 100% the copy has the size of the real card. */
export const CARD_WIDTH_MM = 85.6;
const CARD_WIDTH = CARD_WIDTH_MM * POINTS_PER_MM;

const TOP_MARGIN = 25 * POINTS_PER_MM;
const CARD_GAP = 10 * POINTS_PER_MM;
const TEXT_GAP = 5 * POINTS_PER_MM;
const FONT_SIZE = 8;
const LINE_HEIGHT = 11;
const TEXT_GRAY = 0;
const CREDIT_GRAY = 0.33;
/** Thin cutting guide around every card. */
const OUTLINE_GRAY = 0.75;
const OUTLINE_WIDTH = 0.5;

export interface CopyPdfContent {
    /** Card images (redacted and watermarked, without banner), top to bottom. */
    cards: PdfJpeg[];
    /** Date, side and reason; printed as real text below the cards. */
    description: string;
    credit: string;
    title: string;
    creator: string;
    creationDate: Date;
}

/** A4 page with the cards centered at real card size and the description as selectable text below them. */
export function buildCopyPdf({ cards, description, credit, title, creator, creationDate }: CopyPdfContent): Uint8Array<ArrayBuffer> {
    const page: PdfPage = { width: A4_WIDTH, height: A4_HEIGHT, images: [], rects: [], texts: [] };
    const x = (A4_WIDTH - CARD_WIDTH) / 2;
    let top = TOP_MARGIN;

    cards.forEach((image, index) => {
        if (index > 0) {
            top += CARD_GAP;
        }
        const height = CARD_WIDTH * image.height / image.width;
        const y = A4_HEIGHT - top - height;
        page.images.push({ image, x, y, width: CARD_WIDTH, height });
        page.rects.push({ x, y, width: CARD_WIDTH, height, gray: OUTLINE_GRAY, lineWidth: OUTLINE_WIDTH });
        top += height;
    });

    top += TEXT_GAP;
    const lines = [
        ...wrapText(description, FONT_SIZE, CARD_WIDTH).map((text) => ({ text, gray: TEXT_GRAY })),
        ...wrapText(credit, FONT_SIZE, CARD_WIDTH).map((text) => ({ text, gray: CREDIT_GRAY })),
    ];
    lines.forEach(({ text, gray }, index) => {
        page.texts.push({ text, x, y: A4_HEIGHT - top - FONT_SIZE - index * LINE_HEIGHT, size: FONT_SIZE, gray });
    });

    const info: PdfInfo = { title, subject: description, creator, producer: creator, creationDate };
    return writePdf(page, info);
}
