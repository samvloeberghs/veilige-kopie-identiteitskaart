import { PdfInfo, PdfJpeg, PdfPage, writePdf } from './pdf-writer';
import { wrapText } from './pdf-text';

const POINTS_PER_MM = 72 / 25.4;
const A4_WIDTH = 210 * POINTS_PER_MM;
const A4_HEIGHT = 297 * POINTS_PER_MM;

/** ID-1 card width: printed at 100% the copy has the size of the real card. */
export const CARD_WIDTH_MM = 85.6;
const CARD_WIDTH = CARD_WIDTH_MM * POINTS_PER_MM;

const TOP_MARGIN = 25 * POINTS_PER_MM;
/** Another document is scaled to fit the page, leaving room for the description below it. */
const DOCUMENT_MAX_WIDTH = 170 * POINTS_PER_MM;
const DOCUMENT_MAX_HEIGHT = A4_HEIGHT - TOP_MARGIN - 45 * POINTS_PER_MM;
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
    /** Any other document than an ID card: as large as fits (all images together) instead of at card size. */
    fitToPage?: boolean;
}

/**
 * A4 page with the cards centered at real card size (or, `fitToPage`, as large as fits) and the description
 * as selectable text below them.
 */
export function buildCopyPdf({ cards, description, credit, title, creator, creationDate, fitToPage = false }: CopyPdfContent): Uint8Array<ArrayBuffer> {
    const page: PdfPage = { width: A4_WIDTH, height: A4_HEIGHT, images: [], rects: [], texts: [] };
    // Stacked documents share the height left on the page.
    const maxHeight = (DOCUMENT_MAX_HEIGHT - (cards.length - 1) * CARD_GAP) / Math.max(1, cards.length);
    const imageWidth = (image: PdfJpeg) => fitToPage
        ? Math.min(DOCUMENT_MAX_WIDTH, maxHeight * image.width / image.height)
        : CARD_WIDTH;
    let top = TOP_MARGIN;
    let textX = (A4_WIDTH - CARD_WIDTH) / 2;
    let textWidth = CARD_WIDTH;

    cards.forEach((image, index) => {
        if (index > 0) {
            top += CARD_GAP;
        }
        const width = imageWidth(image);
        const height = width * image.height / image.width;
        const x = (A4_WIDTH - width) / 2;
        const y = A4_HEIGHT - top - height;
        page.images.push({ image, x, y, width, height });
        page.rects.push({ x, y, width, height, gray: OUTLINE_GRAY, lineWidth: OUTLINE_WIDTH });
        top += height;
        if (index === 0) {
            textX = x;
            textWidth = width;
        }
    });

    top += TEXT_GAP;
    const lines = [
        ...wrapText(description, FONT_SIZE, textWidth).map((text) => ({ text, gray: TEXT_GRAY })),
        ...wrapText(credit, FONT_SIZE, textWidth).map((text) => ({ text, gray: CREDIT_GRAY })),
    ];
    lines.forEach(({ text, gray }, index) => {
        page.texts.push({ text, x: textX, y: A4_HEIGHT - top - FONT_SIZE - index * LINE_HEIGHT, size: FONT_SIZE, gray });
    });

    const info: PdfInfo = { title, subject: description, creator, producer: creator, creationDate };
    return writePdf(page, info);
}
