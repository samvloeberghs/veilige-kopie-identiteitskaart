/**
 * A blacked-out area of a card, in fractions (0-1) of the card image, so it applies at any resolution.
 * Redactions are painted opaque into the pixels before banner and watermark: nothing underneath survives.
 */
export interface Redaction {
    x: number;
    y: number;
    width: number;
    height: number;
    /** Set when the area was added by a preset, so the preset can be toggled off again. */
    presetId?: string;
}

export interface Point {
    x: number;
    y: number;
}

export interface RedactionPreset {
    id: string;
    label: string;
    area: Omit<Redaction, 'presetId'>;
}

/** Smaller drags are treated as a tap, not as an area. */
export const MIN_REDACTION_SIZE = 0.015;

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

export function rectFromPoints(a: Point, b: Point): Redaction {
    const x1 = clamp(Math.min(a.x, b.x));
    const y1 = clamp(Math.min(a.y, b.y));
    const x2 = clamp(Math.max(a.x, b.x));
    const y2 = clamp(Math.max(a.y, b.y));
    return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
}

/** Moves the area by a delta, keeping it entirely on the card. */
export function moveRedaction(redaction: Redaction, dx: number, dy: number): Redaction {
    return {
        ...redaction,
        x: clamp(redaction.x + dx, 0, 1 - redaction.width),
        y: clamp(redaction.y + dy, 0, 1 - redaction.height),
    };
}

/** Drags the bottom-right corner to `to`, keeping the top-left corner and a minimum size. */
export function resizeRedaction(redaction: Redaction, to: Point): Redaction {
    return {
        ...redaction,
        width: clamp(to.x, redaction.x + MIN_REDACTION_SIZE, 1) - redaction.x,
        height: clamp(to.y, redaction.y + MIN_REDACTION_SIZE, 1) - redaction.y,
    };
}

export function isUsableRedaction(redaction: Redaction): boolean {
    return redaction.width >= MIN_REDACTION_SIZE && redaction.height >= MIN_REDACTION_SIZE;
}

export function isSameArea(a: Redaction, b: Redaction): boolean {
    return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

/** Adds the preset's area, or removes it again when it is already on the card (also after it was moved). */
export function togglePreset(redactions: readonly Redaction[], preset: RedactionPreset): Redaction[] {
    return redactions.some((redaction) => redaction.presetId === preset.id)
        ? redactions.filter((redaction) => redaction.presetId !== preset.id)
        : [...redactions, { ...preset.area, presetId: preset.id }];
}

/**
 * Pixel rectangle of an area on an image of `width` x `height`. Rounded outwards, so anti-aliased
 * edges never leave a half-covered row or column of pixels.
 */
export function toPixelRect(redaction: Redaction, width: number, height: number): { x: number; y: number; width: number; height: number } {
    const x = Math.floor(redaction.x * width);
    const y = Math.floor(redaction.y * height);
    return {
        x,
        y,
        width: Math.min(width, Math.ceil((redaction.x + redaction.width) * width)) - x,
        height: Math.min(height, Math.ceil((redaction.y + redaction.height) * height)) - y,
    };
}
