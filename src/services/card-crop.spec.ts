import { CARD_ASPECT, computeCardCrop } from './card-crop';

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

    it('keeps only the centered guide fraction of the visible area', () => {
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
