/** Aspect ratio of the preview frame and of the produced copy (close to ID-1: 85.6 x 53.98 mm). */
export const CARD_ASPECT = 16 / 10;

/**
 * Part of the visible preview that is kept. The preview frame itself is the guide, so the copy contains
 * exactly what the user sees.
 */
export const CARD_CROP_FRACTION = 1;

/** Longest edge of a single copy. ~900 dpi for an ID card: every detail stays readable, files stay reasonable. */
export const MAX_OUTPUT_WIDTH = 3000;

export interface CardCrop {
    sx: number;
    sy: number;
    sw: number;
    sh: number;
    outWidth: number;
    outHeight: number;
}

/**
 * Computes the source rectangle of the video frame that is visible in the preview.
 * The preview shows the video with `object-fit: cover` in a CARD_ASPECT container, so the visible part
 * is the centered CARD_ASPECT crop of the frame; `cropFraction` keeps a centered part of that.
 */
export function computeCardCrop(
    videoWidth: number,
    videoHeight: number,
    cropFraction = CARD_CROP_FRACTION,
    maxOutputWidth = MAX_OUTPUT_WIDTH,
): CardCrop {
    let visibleWidth = videoWidth;
    let visibleHeight = videoWidth / CARD_ASPECT;
    if (visibleHeight > videoHeight) {
        visibleHeight = videoHeight;
        visibleWidth = videoHeight * CARD_ASPECT;
    }

    const sw = visibleWidth * cropFraction;
    const sh = visibleHeight * cropFraction;
    const outWidth = Math.round(Math.min(sw, maxOutputWidth));

    return {
        sx: (videoWidth - sw) / 2,
        sy: (videoHeight - sh) / 2,
        sw,
        sh,
        outWidth,
        outHeight: Math.round(outWidth / CARD_ASPECT),
    };
}

/**
 * Maps the card crop visible in the video preview onto a still photo taken with the same camera.
 * Cameras derive the video stream from the sensor as the centered, largest crop with the stream's aspect ratio
 * (e.g. 16:9 out of a 4:3 sensor), so the preview area is located the same way inside the photo.
 */
export function computePhotoCardCrop(
    videoWidth: number,
    videoHeight: number,
    photoWidth: number,
    photoHeight: number,
    cropFraction = CARD_CROP_FRACTION,
    maxOutputWidth = MAX_OUTPUT_WIDTH,
): CardCrop {
    const videoCrop = computeCardCrop(videoWidth, videoHeight, cropFraction, Infinity);
    const videoAspect = videoWidth / videoHeight;

    let regionWidth = photoWidth;
    let regionHeight = photoWidth / videoAspect;
    if (regionHeight > photoHeight) {
        regionHeight = photoHeight;
        regionWidth = photoHeight * videoAspect;
    }

    const scale = regionWidth / videoWidth;
    const sw = videoCrop.sw * scale;
    const outWidth = Math.round(Math.min(sw, maxOutputWidth));

    return {
        sx: (photoWidth - regionWidth) / 2 + videoCrop.sx * scale,
        sy: (photoHeight - regionHeight) / 2 + videoCrop.sy * scale,
        sw,
        sh: videoCrop.sh * scale,
        outWidth,
        outHeight: Math.round(outWidth / CARD_ASPECT),
    };
}

/** A still is only usable when it is oriented like the preview (some devices return the photo unrotated). */
export function hasSameOrientation(videoWidth: number, videoHeight: number, photoWidth: number, photoHeight: number): boolean {
    return (videoWidth >= videoHeight) === (photoWidth >= photoHeight);
}

/** A CARD_ASPECT rectangle on a photo, in photo pixels: what the user frames when the photo was not taken in the app. */
export interface CropRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

export type CropCorner = 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight';

/**
 * Default frame: centered, 80% of the largest card-shaped area, so the user sees where it ends.
 * With `freeAspect` (any other document) the frame follows the photo's own shape instead.
 */
export function initialCropRect(imageWidth: number, imageHeight: number, fraction = 0.8, freeAspect = false): CropRect {
    if (freeAspect) {
        const width = imageWidth * fraction;
        const height = imageHeight * fraction;
        return { x: (imageWidth - width) / 2, y: (imageHeight - height) / 2, width, height };
    }
    let width = imageWidth;
    if (width / CARD_ASPECT > imageHeight) {
        width = imageHeight * CARD_ASPECT;
    }
    width *= fraction;
    const height = width / CARD_ASPECT;
    return { x: (imageWidth - width) / 2, y: (imageHeight - height) / 2, width, height };
}

/** Moves the frame by a delta in photo pixels, keeping it on the photo. */
export function moveCropRect(rect: CropRect, dx: number, dy: number, imageWidth: number, imageHeight: number): CropRect {
    return {
        ...rect,
        x: Math.min(Math.max(rect.x + dx, 0), imageWidth - rect.width),
        y: Math.min(Math.max(rect.y + dy, 0), imageHeight - rect.height),
    };
}

/**
 * Drags one corner to `point` while the opposite corner stays put. Keeps CARD_ASPECT (unless `freeAspect`),
 * stays on the photo and never gets narrower (or, free, lower) than `minSize`.
 */
export function resizeCropRect(
    rect: CropRect,
    corner: CropCorner,
    point: { x: number; y: number },
    imageWidth: number,
    imageHeight: number,
    minSize: number,
    freeAspect = false,
): CropRect {
    const right = corner === 'topRight' || corner === 'bottomRight';
    const bottom = corner === 'bottomLeft' || corner === 'bottomRight';
    const anchorX = right ? rect.x : rect.x + rect.width;
    const anchorY = bottom ? rect.y : rect.y + rect.height;
    const minWidth = minSize;

    if (freeAspect) {
        const maxWidth = right ? imageWidth - anchorX : anchorX;
        const maxHeight = bottom ? imageHeight - anchorY : anchorY;
        const freeWidth = Math.min(Math.max(Math.abs(point.x - anchorX), Math.min(minSize, maxWidth)), maxWidth);
        const freeHeight = Math.min(Math.max(Math.abs(point.y - anchorY), Math.min(minSize, maxHeight)), maxHeight);
        return {
            x: right ? anchorX : anchorX - freeWidth,
            y: bottom ? anchorY : anchorY - freeHeight,
            width: freeWidth,
            height: freeHeight,
        };
    }

    // Follow whichever direction the pointer pulls furthest, expressed as a width.
    const wanted = Math.max(Math.abs(point.x - anchorX), Math.abs(point.y - anchorY) * CARD_ASPECT);
    const maxWidth = Math.min(
        right ? imageWidth - anchorX : anchorX,
        (bottom ? imageHeight - anchorY : anchorY) * CARD_ASPECT,
    );
    const width = Math.min(Math.max(wanted, Math.min(minWidth, maxWidth)), maxWidth);
    const height = width / CARD_ASPECT;

    return {
        x: right ? anchorX : anchorX - width,
        y: bottom ? anchorY : anchorY - height,
        width,
        height,
    };
}

/** The longest edge is capped at `maxOutputEdge`; the output keeps the shape of the frame. */
export function cropRectToCardCrop(rect: CropRect, maxOutputEdge = MAX_OUTPUT_WIDTH): CardCrop {
    const scale = Math.min(1, maxOutputEdge / Math.max(rect.width, rect.height));
    return {
        sx: rect.x,
        sy: rect.y,
        sw: rect.width,
        sh: rect.height,
        outWidth: Math.round(rect.width * scale),
        outHeight: Math.round(rect.height * scale),
    };
}

/** The whole image, at most `maxOutputEdge` on its longest edge: a camera shot of another document, framed afterwards. */
export function fullImageCrop(width: number, height: number, maxOutputEdge = MAX_OUTPUT_WIDTH * 2): CardCrop {
    return cropRectToCardCrop({ x: 0, y: 0, width, height }, maxOutputEdge);
}
