/**
 * Many Android GPUs cannot hold a canvas with an edge above 4096px: Chrome then encodes it as an all-black JPEG,
 * without an error. iOS Safari refuses canvases above 16,777,216 pixels. Every canvas that is exported stays within both.
 */
export const MAX_CANVAS_EDGE = 4096;
export const MAX_CANVAS_AREA = 4096 * 4096;

/**
 * Width at which a layout of `width` x `height` (that scales uniformly with its width) fits the canvas limits.
 * Returns `width` itself when it already fits.
 */
export function fitCanvasWidth(width: number, height: number, maxEdge = MAX_CANVAS_EDGE, maxArea = MAX_CANVAS_AREA): number {
    const scale = Math.min(1, maxEdge / width, maxEdge / height, Math.sqrt(maxArea / (width * height)));
    return scale < 1 ? Math.floor(width * scale) : width;
}
