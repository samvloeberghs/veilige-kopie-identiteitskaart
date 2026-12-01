/** Minimal typing of the Image Capture API (Chromium only, not in lib.dom). */
interface ImageCaptureLike {
    getPhotoCapabilities(): Promise<{ imageWidth?: { max: number } }>;
    takePhoto(settings?: { imageWidth?: number }): Promise<Blob>;
}

type ImageCaptureConstructor = new (track: MediaStreamTrack) => ImageCaptureLike;

/** Some devices never resolve `takePhoto`; the video frame is a better result than a stuck spinner. */
const TAKE_PHOTO_TIMEOUT_MS = 5000;

/**
 * Takes a full-resolution still with the camera (autofocus, flash and sensor resolution instead of a
 * compressed video frame). Resolves `undefined` when the browser does not support it or it fails;
 * the caller then uses the video frame.
 */
export async function takeStillPhoto(window: Window, track: MediaStreamTrack | undefined): Promise<ImageBitmap | undefined> {
    const ImageCapture = (window as unknown as { ImageCapture?: ImageCaptureConstructor }).ImageCapture;
    if (!ImageCapture || !track || track.readyState !== 'live') {
        return undefined;
    }

    const capture = new ImageCapture(track);
    const takePhoto = async (): Promise<Blob> => {
        try {
            const capabilities = await capture.getPhotoCapabilities();
            return await capture.takePhoto({ imageWidth: capabilities.imageWidth?.max });
        } catch {
            // Some devices reject explicit settings; their default is usually still the full resolution.
            return capture.takePhoto();
        }
    };

    try {
        const blob = await withTimeout(takePhoto(), TAKE_PHOTO_TIMEOUT_MS);
        // `from-image` applies the EXIF orientation of the photo.
        return await createImageBitmap(blob, { imageOrientation: 'from-image' });
    } catch {
        return undefined;
    }
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('timeout')), timeoutMs);
        promise.then(
            (value) => { clearTimeout(timer); resolve(value); },
            (error) => { clearTimeout(timer); reject(error); },
        );
    });
}
