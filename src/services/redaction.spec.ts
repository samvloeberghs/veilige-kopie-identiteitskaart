import {
    isUsableRedaction,
    MIN_REDACTION_SIZE,
    moveRedaction,
    rectFromPoints,
    RedactionPreset,
    resizeRedaction,
    togglePreset,
    toPixelRect,
} from './redaction';

describe('redaction geometry', () => {
    it('normalises a drag in any direction and clamps it to the card', () => {
        const area = rectFromPoints({ x: 0.6, y: 0.8 }, { x: 0.2, y: -0.3 });

        expect(area).toEqual({ x: 0.2, y: 0, width: expect.closeTo(0.4), height: 0.8 });
    });

    it('treats a tap as unusable', () => {
        expect(isUsableRedaction(rectFromPoints({ x: 0.5, y: 0.5 }, { x: 0.505, y: 0.6 }))).toBe(false);
        expect(isUsableRedaction(rectFromPoints({ x: 0.5, y: 0.5 }, { x: 0.6, y: 0.6 }))).toBe(true);
    });

    it('keeps a moved area on the card and keeps its preset', () => {
        const moved = moveRedaction({ x: 0.7, y: 0.1, width: 0.2, height: 0.3, presetId: 'mrz' }, 0.5, -0.5);

        expect(moved).toEqual({ x: 0.8, y: 0, width: 0.2, height: 0.3, presetId: 'mrz' });
    });

    it('resizes from the bottom-right corner with a minimum size', () => {
        const area = { x: 0.2, y: 0.2, width: 0.1, height: 0.1 };

        expect(resizeRedaction(area, { x: 1.4, y: 0.5 })).toEqual({ x: 0.2, y: 0.2, width: 0.8, height: 0.3 });
        expect(resizeRedaction(area, { x: 0, y: 0 }).width).toBeCloseTo(MIN_REDACTION_SIZE);
    });

    it('toggles a preset on and off, also after it was moved', () => {
        const preset: RedactionPreset = { id: 'photo', label: 'Foto', area: { x: 0, y: 0, width: 0.3, height: 0.5 } };
        const manual = { x: 0.5, y: 0.5, width: 0.1, height: 0.1 };

        const on = togglePreset([manual], preset);
        expect(on).toEqual([manual, { ...preset.area, presetId: 'photo' }]);

        const moved = [on[0], moveRedaction(on[1], 0.1, 0.1)];
        expect(togglePreset(moved, preset)).toEqual([manual]);
    });

    it('covers every touched pixel and never exceeds the image', () => {
        expect(toPixelRect({ x: 0.101, y: 0.25, width: 0.5, height: 0.799 }, 1000, 625)).toEqual({ x: 101, y: 156, width: 500, height: 469 });
        expect(toPixelRect({ x: 0.9, y: 0.9, width: 0.1, height: 0.1 }, 333, 211)).toEqual({ x: 299, y: 189, width: 34, height: 22 });
    });
});
