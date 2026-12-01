import { fitCanvasWidth, MAX_CANVAS_EDGE } from './canvas-limits';

describe('fitCanvasWidth', () => {
    it('keeps a layout that already fits', () => {
        expect(fitCanvasWidth(3000, 2300)).toBe(3000);
    });

    it('scales down both eID sides stacked with the banner (3000 x 4162 on a phone camera)', () => {
        const width = fitCanvasWidth(3000, 4162);

        expect(width).toBe(Math.floor(3000 * MAX_CANVAS_EDGE / 4162));
        expect(4162 * width / 3000).toBeLessThanOrEqual(MAX_CANVAS_EDGE);
    });

    it('limits a too wide layout by its width', () => {
        expect(fitCanvasWidth(6000, 1000)).toBe(MAX_CANVAS_EDGE);
    });

    it('limits the area', () => {
        expect(fitCanvasWidth(4000, 4000, 10000, 4000 * 1000)).toBe(2000);
    });
});
