import { buildCopyPdf } from './copy-pdf';
import { encodeWinAnsi, textWidth, wrapText } from './pdf-text';
import { writePdf } from './pdf-writer';

const latin1 = (bytes: Uint8Array) => Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');

/** A fake JPEG body with bytes outside ASCII, to prove it is embedded byte for byte. */
const fakeJpeg = (seed: number) => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, seed, 0x80, 0x00, 0xfe, 0xff, 0xd9]);

describe('pdf text', () => {
    it('encodes Dutch and French text as Windows-1252', () => {
        expect(encodeWinAnsi('é ç ë € ’')).toEqual([0xe9, 0x20, 0xe7, 0x20, 0xeb, 0x20, 0x80, 0x20, 0x92]);
        expect(encodeWinAnsi('漢')).toEqual([0x3f]);
    });

    it('measures with Helvetica metrics, accents as their base letter', () => {
        expect(textWidth('Hi', 10)).toBeCloseTo(9.44);
        expect(textWidth('é', 10)).toBe(textWidth('e', 10));
    });

    it('wraps on word boundaries', () => {
        const lines = wrapText('aaaa bbbb cccc', 10, textWidth('aaaa bbbb', 10));

        expect(lines).toEqual(['aaaa bbbb', 'cccc']);
    });
});

describe('writePdf', () => {
    const pdf = writePdf(
        {
            width: 595.28,
            height: 841.89,
            images: [{ image: { bytes: fakeJpeg(1), width: 3000, height: 1875 }, x: 10, y: 20, width: 242.65, height: 151.66 }],
            rects: [{ x: 10, y: 20, width: 242.65, height: 151.66, gray: 0.75, lineWidth: 0.5 }],
            texts: [{ text: 'Reden: één (test)', x: 10, y: 5, size: 8, gray: 0 }],
        },
        { title: 'Kopie', subject: 'Reden: één', creator: 'test', producer: 'test', creationDate: new Date(Date.UTC(2026, 11, 1, 9, 5, 3)) },
    );
    const text = latin1(pdf);

    it('has a header, trailer and a cross-reference table that points at every object', () => {
        expect(text.startsWith('%PDF-1.4\n')).toBe(true);
        expect(text.endsWith('%%EOF\n')).toBe(true);

        const startXref = Number(text.match(/startxref\n(\d+)\n%%EOF\n$/)?.[1]);
        expect(text.slice(startXref, startXref + 4)).toBe('xref');

        const entries = text.slice(startXref).match(/^(\d{10}) 00000 n $/gm) ?? [];
        expect(entries).toHaveLength(7);
        entries.forEach((entry, index) => {
            const offset = Number(entry.slice(0, 10));
            expect(text.slice(offset, offset + `${ index + 1 } 0 obj`.length)).toBe(`${ index + 1 } 0 obj`);
        });
    });

    it('embeds the JPEG unchanged with a matching stream length', () => {
        expect(text).toContain(`/Filter /DCTDecode /Length ${ fakeJpeg(1).length } >>\nstream\n${ latin1(fakeJpeg(1)) }\nendstream`);
        expect(text).toContain('/Width 3000 /Height 1875');
    });

    it('writes text as hex encoded Windows-1252, so parentheses need no escaping', () => {
        const hex = encodeWinAnsi('Reden: één (test)').map((byte) => byte.toString(16).padStart(2, '0').toUpperCase()).join('');
        expect(text).toContain(`BT /F1 8 Tf 0 g 10 5 Td <${ hex }> Tj ET`);
    });

    it('stores metadata as UTF-16 and the creation date in UTC', () => {
        expect(text).toContain('/Title <FEFF004B006F007000690065>');
        expect(text).toContain('/CreationDate (D:20261201090503Z)');
    });
});

describe('buildCopyPdf', () => {
    it('places both cards at real ID-1 width, centered, with the description below', () => {
        const pdf = latin1(buildCopyPdf({
            cards: [{ bytes: fakeJpeg(1), width: 3000, height: 1875 }, { bytes: fakeJpeg(2), width: 3000, height: 1875 }],
            description: '(01/12/2026 - Voorkant en achterkant) - Reden kopie: Openen van een rekening bij een bank',
            credit: 'Kopie genomen via veilige-kopie-identiteitskaart.be',
            title: 'Veilige kopie identiteitskaart',
            creator: 'https://veilige-kopie-identiteitskaart.be',
            creationDate: new Date(),
        }));

        // 85.6 mm = 242.65 pt wide, 1.6 aspect = 151.65 pt high, centered on 595.28 pt: x = 176.31.
        const placements = [...pdf.matchAll(/q 242.65 0 0 151.65 176.31 ([\d.]+) cm \/Im(\d) Do Q/g)];
        expect(placements.map((match) => match[2])).toEqual(['1', '2']);

        const [frontY, backY] = placements.map((match) => Number(match[1]));
        expect(frontY - backY).toBeCloseTo(151.65 + 10 * 72 / 25.4, 1);

        const textLines = [...pdf.matchAll(/Td <([0-9A-F]+)> Tj/g)];
        expect(textLines.length).toBeGreaterThanOrEqual(3);
        expect(pdf).toContain(`${ latin1(fakeJpeg(2)) }\nendstream`);
    });

    it('scales another document to fit the page', () => {
        const content = {
            description: '(01/12/2026 - Document) - Reden kopie: Aanvraag huurwaarborg',
            credit: 'Kopie genomen via veilige-kopie-identiteitskaart.be',
            title: 'Veilige kopie',
            creator: 'https://veilige-kopie-identiteitskaart.be',
            creationDate: new Date(),
            fitToPage: true,
        };
        const mm = 72 / 25.4;

        // Landscape: limited by the 170 mm width.
        const landscape = latin1(buildCopyPdf({ ...content, cards: [{ bytes: fakeJpeg(1), width: 3000, height: 1500 }] }));
        expect(landscape).toContain(`q ${ (170 * mm).toFixed(2) } 0 0 ${ (85 * mm).toFixed(2) } `);

        // Portrait A4 scan: limited by the height left above the description (297 - 25 - 45 mm).
        const portrait = latin1(buildCopyPdf({ ...content, cards: [{ bytes: fakeJpeg(1), width: 2100, height: 2970 }] }));
        const [, width, height] = portrait.match(/q ([\d.]+) 0 0 ([\d.]+) [\d.]+ [\d.]+ cm \/Im1 Do Q/) ?? [];
        expect(Number(height)).toBeCloseTo(227 * mm, 1);
        expect(Number(width)).toBeCloseTo(227 * mm * 2100 / 2970, 1);
    });

    it('fits a front and back of another document on one page together', () => {
        const mm = 72 / 25.4;
        const pdf = latin1(buildCopyPdf({
            cards: [{ bytes: fakeJpeg(1), width: 2100, height: 2970 }, { bytes: fakeJpeg(2), width: 2100, height: 2970 }],
            description: '(01/12/2026 - Voorkant en achterkant) - Reden kopie: Aanvraag huurwaarborg',
            credit: 'Kopie genomen via veilige-kopie-identiteitskaart.be',
            title: 'Veilige kopie',
            creator: 'https://veilige-kopie-identiteitskaart.be',
            creationDate: new Date(),
            fitToPage: true,
        }));

        const heights = [...pdf.matchAll(/q [\d.]+ 0 0 ([\d.]+) [\d.]+ ([\d.]+) cm \/Im\d Do Q/g)].map((match) => Number(match[1]));
        expect(heights).toHaveLength(2);
        // (227 mm - 10 mm gap) / 2 each.
        heights.forEach((height) => expect(height).toBeCloseTo(108.5 * mm, 1));
        const lowestImageY = Math.min(...[...pdf.matchAll(/q [\d.]+ 0 0 [\d.]+ [\d.]+ ([\d.]+) cm \/Im\d Do Q/g)].map((match) => Number(match[1])));
        expect(lowestImageY).toBeGreaterThan(40 * mm);
    });
});
