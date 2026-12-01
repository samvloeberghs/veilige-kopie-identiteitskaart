/** Decodes a base64 data URL synchronously (unlike `fetch`), so it can run within a click's user activation. */
export function dataUrlToBytes(dataUrl: string): { bytes: Uint8Array<ArrayBuffer>; mimeType: string } {
    const [header, base64] = dataUrl.split(',');
    const mimeType = header.match(/data:(.*?);/)?.[1] ?? 'application/octet-stream';
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return { bytes, mimeType };
}
