/** Aspect ratio of the preview frame and of the produced copy (close to ID-1: 85.6 x 53.98 mm). */
export const CARD_ASPECT = 16 / 10;

/**
 * Part of the visible preview that is kept. The on-screen guide covers 80% (see `.video-container__guide`),
 * the crop keeps a little more so card edges are not clipped when the card is not perfectly aligned.
 */
export const CARD_CROP_FRACTION = 0.88;

/** Longest edge of a single copy. ~700 dpi for an ID card: every detail stays readable, files stay reasonable. */
export const MAX_OUTPUT_WIDTH = 2400;

export interface CardCrop {
    sx: number;
    sy: number;
    sw: number;
    sh: number;
    outWidth: number;
    outHeight: number;
}

/**
 * Computes the source rectangle of the video frame that lies under the on-screen guide.
 * The preview shows the video with `object-fit: cover` in a CARD_ASPECT container, so the visible part
 * is the centered CARD_ASPECT crop of the frame; the guide is a centered fraction of that.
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
