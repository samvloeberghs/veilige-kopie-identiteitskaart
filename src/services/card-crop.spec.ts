import {
    CARD_ASPECT,
    computeCardCrop,
    computePhotoCardCrop,
    cropRectToCardCrop,
    fullImageCrop,
    hasSameOrientation,
    initialCropRect,
    moveCropRect,
    resizeCropRect,
} from './card-crop';

describe('computeCardCrop', () => {
    it('crops the sides of a 16:9 frame and never extends past the frame', () => {
        const crop = computeCardCrop(1280, 720, 1, 10000);

        expect(crop.sh).toBe(720);
        expect(crop.sw).toBe(1152);
        expect(crop.sx).toBe(64);
        expect(crop.sy).toBe(0);
        expect(crop.outWidth).toBe(1152);
        expect(crop.outHeight).toBe(720);
    });

    it('crops top and bottom of a 4:3 frame', () => {
        const crop = computeCardCrop(640, 480, 1, 10000);

        expect(crop.sw).toBe(640);
        expect(crop.sh).toBe(400);
        expect(crop.sx).toBe(0);
        expect(crop.sy).toBe(40);
    });

    it('keeps only the centered fraction of the visible area', () => {
        const crop = computeCardCrop(3840, 2160, 0.5, 10000);

        expect(crop.sw).toBe(1728);
        expect(crop.sh).toBe(1080);
        expect(crop.sx).toBe((3840 - 1728) / 2);
        expect(crop.sy).toBe((2160 - 1080) / 2);
    });

    it('caps the output width and keeps the card aspect ratio', () => {
        const crop = computeCardCrop(3840, 2160, 1, 2400);

        expect(crop.outWidth).toBe(2400);
        expect(crop.outHeight).toBe(Math.round(2400 / CARD_ASPECT));
    });
});

describe('computePhotoCardCrop', () => {
    it('locates the preview area of a 16:9 stream inside a 4:3 photo', () => {
        const crop = computePhotoCardCrop(1920, 1080, 4000, 3000, 1, 10000);

        // The stream is the full-width 4000x2250 band in the middle of the photo; the card is its 16:10 center.
        expect(crop.sw).toBeCloseTo(3600);
        expect(crop.sh).toBeCloseTo(2250);
        expect(crop.sx).toBeCloseTo(200);
        expect(crop.sy).toBeCloseTo(375);
        expect(crop.outWidth).toBe(3600);
    });

    it('equals the video crop scaled when photo and stream share the aspect ratio', () => {
        const videoCrop = computeCardCrop(1280, 720, 1, 10000);
        const crop = computePhotoCardCrop(1280, 720, 2560, 1440, 1, 10000);

        expect(crop.sx).toBeCloseTo(videoCrop.sx * 2);
        expect(crop.sy).toBeCloseTo(videoCrop.sy * 2);
        expect(crop.sw).toBeCloseTo(videoCrop.sw * 2);
        expect(crop.sh).toBeCloseTo(videoCrop.sh * 2);
    });

    it('caps the output width', () => {
        const crop = computePhotoCardCrop(1920, 1080, 4000, 3000);

        expect(crop.outWidth).toBe(3000);
        expect(crop.outHeight).toBe(Math.round(3000 / CARD_ASPECT));
    });
});

describe('hasSameOrientation', () => {
    it('rejects a landscape photo for a portrait stream', () => {
        expect(hasSameOrientation(1080, 1920, 4000, 3000)).toBe(false);
        expect(hasSameOrientation(1920, 1080, 4000, 3000)).toBe(true);
    });
});

describe('crop rectangle', () => {
    it('starts centered at 80% of the largest card-shaped area', () => {
        expect(initialCropRect(4000, 3000)).toEqual({ x: 400, y: 500, width: 3200, height: 2000 });
        // Portrait photo: limited by the width.
        expect(initialCropRect(3000, 4000)).toEqual({ x: 300, y: 1250, width: 2400, height: 1500 });
    });

    it('moves without leaving the photo', () => {
        const rect = { x: 400, y: 500, width: 3200, height: 2000 };

        expect(moveCropRect(rect, 1000, -1000, 4000, 3000)).toEqual({ ...rect, x: 800, y: 0 });
    });

    it('resizes from a corner around the opposite corner, keeping the card aspect', () => {
        const rect = { x: 400, y: 500, width: 1600, height: 1000 };

        // Pulling the top-left corner up-left: bottom-right (2000, 1500) stays.
        const grown = resizeCropRect(rect, 'topLeft', { x: 0, y: 400 }, 4000, 3000, 100);
        expect(grown).toEqual({ x: 0, y: 250, width: 2000, height: 1250 });
        expect(grown.width / grown.height).toBeCloseTo(CARD_ASPECT);
    });

    it('stops at the photo edge and at the minimum size', () => {
        const rect = { x: 400, y: 500, width: 1600, height: 1000 };

        // Bottom-right pulled far out: limited by the bottom edge (3000 - 500) * 1.6 = 4000, and the right edge 3600.
        expect(resizeCropRect(rect, 'bottomRight', { x: 9000, y: 9000 }, 4000, 3000, 100).width).toBe(3600);
        expect(resizeCropRect(rect, 'bottomRight', { x: 400, y: 500 }, 4000, 3000, 160)).toEqual({ x: 400, y: 500, width: 160, height: 100 });
    });

    it('converts to a crop with a capped output width', () => {
        const crop = cropRectToCardCrop({ x: 10, y: 20, width: 4000, height: 2500 }, 3000);

        expect(crop).toEqual({ sx: 10, sy: 20, sw: 4000, sh: 2500, outWidth: 3000, outHeight: 1875 });
    });

    it('caps the longest edge of a portrait frame and keeps its shape', () => {
        const crop = cropRectToCardCrop({ x: 0, y: 0, width: 2000, height: 4000 }, 3000);

        expect(crop.outWidth).toBe(1500);
        expect(crop.outHeight).toBe(3000);
    });
});

describe('free crop rectangle (other document)', () => {
    it('starts centered at 80% of the photo, in the photo\'s own shape', () => {
        expect(initialCropRect(3000, 4000, 0.8, true)).toEqual({ x: 300, y: 400, width: 2400, height: 3200 });
    });

    it('lets width and height follow the pointer independently', () => {
        const rect = { x: 400, y: 500, width: 1600, height: 1000 };

        expect(resizeCropRect(rect, 'bottomRight', { x: 1000, y: 2900 }, 4000, 3000, 100, true))
            .toEqual({ x: 400, y: 500, width: 600, height: 2400 });
        expect(resizeCropRect(rect, 'topLeft', { x: -50, y: 1450 }, 4000, 3000, 100, true))
            .toEqual({ x: 0, y: 1400, width: 2000, height: 100 });
    });

    it('stops at the photo edges', () => {
        const rect = { x: 400, y: 500, width: 1600, height: 1000 };

        expect(resizeCropRect(rect, 'bottomRight', { x: 9000, y: 9000 }, 4000, 3000, 100, true))
            .toEqual({ x: 400, y: 500, width: 3600, height: 2500 });
    });

    it('keeps the whole image for a camera shot', () => {
        expect(fullImageCrop(4000, 3000, 8000)).toEqual({ sx: 0, sy: 0, sw: 4000, sh: 3000, outWidth: 4000, outHeight: 3000 });
    });
});
