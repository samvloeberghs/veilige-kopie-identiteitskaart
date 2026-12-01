import { inject, Injectable, DOCUMENT } from '@angular/core';
import { CardCrop } from './card-crop';
import { SITE_ORIGIN } from '../i18n/sites';

const piexifjs = require('./piexif.js');

const FONT_FAMILY = 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif';

/** Explicit, higher than the 0.92 browser default: keeps small coloured print and watermark edges crisp. */
const JPEG_QUALITY = 0.95;

/** All banner measurements are designed for a 640px wide copy and scaled with the actual width. */
const BANNER_DESIGN_WIDTH = 640;
const BANNER_FONT_SIZE = 15;
const BANNER_LINE_HEIGHT = 20;
const BANNER_PADDING = 16;
const SITE_HOST = new URL(SITE_ORIGIN).host;
const BANNER_CREDIT = $localize`:@@banner.credit:Kopie genomen via ${ SITE_HOST }:host:`;
const BANNER_CREDIT_COLOR = '#555555';

const WATERMARK_FONT_SCALE = 1.4;
const WATERMARK_LINE_GAP = 2;
/** Two-tone watermark: a faint dark copy under a faint light copy stays visible on light and dark areas, without hiding the print underneath. */
const WATERMARK_DARK = 'rgba(0, 0, 0, 0.18)';
const WATERMARK_LIGHT = 'rgba(255, 255, 255, 0.32)';

export interface CopyRenderOptions {
    source: CanvasImageSource;
    crop: CardCrop;
    watermarkText: string;
    descriptiveText: string;
}

// Inspiration: https://www.cssscript.com/demo/fill-image-diagonal-watermark/
@Injectable({ providedIn: 'root' })
export class ImageHandlingService {
    readonly #document = inject(DOCUMENT);

    /** Renders the cropped card with banner and watermark, returns a JPEG data URL with EXIF description. */
    renderCopy({ source, crop, watermarkText, descriptiveText }: CopyRenderOptions): string {
        const canvas = this.#document.createElement('canvas');
        const context = canvas.getContext('2d') as CanvasRenderingContext2D;
        const scale = crop.outWidth / BANNER_DESIGN_WIDTH;

        context.font = this.#bannerFont(scale);
        const bannerLines = this.#wrapLines(context, descriptiveText, crop.outWidth - 2 * BANNER_PADDING * scale);
        // +1 line for the credit, which is drawn below the reason.
        const bannerHeight = Math.ceil(((bannerLines.length + 1) * BANNER_LINE_HEIGHT + BANNER_PADDING / 2) * scale);

        canvas.width = crop.outWidth;
        canvas.height = crop.outHeight + bannerHeight;

        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = 'high';
        context.drawImage(source, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, crop.outWidth, crop.outHeight);

        this.#drawBanner(context, bannerLines, crop.outWidth, crop.outHeight, bannerHeight, scale);
        this.#drawWatermark(context, canvas.width, canvas.height, watermarkText);

        return this.toJpegWithExif(canvas, descriptiveText);
    }

    toJpegWithExif(canvas: HTMLCanvasElement, description: string): string {
        return this.#insertExifData(canvas.toDataURL('image/jpeg', JPEG_QUALITY), description);
    }

    #bannerFont(scale: number): string {
        return `400 ${ BANNER_FONT_SIZE * scale }px ${ FONT_FAMILY }`;
    }

    #wrapLines(context: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
        const lines: string[] = [];
        let line = '';
        for (const word of text.split(/\s+/)) {
            const candidate = line ? `${ line } ${ word }` : word;
            if (line && context.measureText(candidate).width > maxWidth) {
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

    #drawBanner(context: CanvasRenderingContext2D, lines: string[], width: number, top: number, height: number, scale: number): void {
        context.fillStyle = '#ffffff';
        context.fillRect(0, top, width, height);
        context.fillStyle = '#000000';
        context.font = this.#bannerFont(scale);
        const maxWidth = width - 2 * BANNER_PADDING * scale;
        lines.forEach((line, index) => {
            context.fillText(line, BANNER_PADDING * scale, top + (index + 1) * BANNER_LINE_HEIGHT * scale, maxWidth);
        });
        context.fillStyle = BANNER_CREDIT_COLOR;
        context.fillText(BANNER_CREDIT, BANNER_PADDING * scale, top + (lines.length + 1) * BANNER_LINE_HEIGHT * scale, maxWidth);
    }

    #drawWatermark(context: CanvasRenderingContext2D, width: number, height: number, text: string): void {
        const textSize = WATERMARK_FONT_SCALE * Math.max(15, Math.min(width, height) / 25);
        const lineHeight = WATERMARK_LINE_GAP * textSize;
        const shadowOffset = Math.max(1, textSize / 40);

        context.save();
        context.rotate(Math.PI / 4);
        context.font = `600 ${ textSize }px ${ FONT_FAMILY }`;

        const step = context.measureText(text).width + context.measureText('px').width;
        const diagonal = Math.sqrt(width * width + height * height);
        const columns = Math.ceil(diagonal / step);
        // In the rotated frame the canvas spans up to ±width/√2 vertically; ±diagonal is always enough.
        const rows = Math.ceil(diagonal / lineHeight);

        const drawPass = (fillStyle: string, offset: number) => {
            context.fillStyle = fillStyle;
            for (let row = -rows; row <= rows; row++) {
                // Stagger alternate rows by half a word, so no field sits under the same letters on every row.
                const rowShift = Math.abs(row) % 2 === 1 ? step / 2 : 0;
                for (let column = -1; column <= columns; column++) {
                    context.fillText(text, column * step + rowShift + offset, row * lineHeight + offset);
                }
            }
        };

        drawPass(WATERMARK_DARK, shadowOffset);
        drawPass(WATERMARK_LIGHT, 0);
        context.restore();
    }

    #insertExifData(jpegData: string, description: string): string {
        const zeroth: any = {};

        zeroth[piexifjs.ImageIFD.ImageDescription] = description;
        zeroth[piexifjs.ImageIFD.ProcessingSoftware] = 'https://veilige-kopie-identiteitskaart.be';
        zeroth[piexifjs.ImageIFD.Software] = 'Veilige Kopie Identiteitskaart';

        const exifStr = piexifjs.dump({ '0th': zeroth, 'Exif': {}, 'GPS': {} });
        return piexifjs.insert(exifStr, jpegData);
    }
}
