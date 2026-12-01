import { LANGS, PAGE_SLUGS, Page, pageForPath, pagePath, pageUrl, toLang } from './sites';

describe('sites', () => {
    it('falls back to Dutch for unknown or missing locales', () => {
        expect(toLang('fr-BE')).toBe('fr');
        expect(toLang('en')).toBe('en');
        expect(toLang('de-BE')).toBe('nl');
        expect(toLang(undefined)).toBe('nl');
    });

    it('builds the same page on another language site', () => {
        expect(pageUrl('makeCopy', 'fr')).toBe('https://copie-securisee-carte-identite.be/faire-une-copie');
        expect(pageUrl('home', 'en')).toBe('https://secure-copy-of-id.be/');
        expect(pagePath('about', 'nl')).toBe('/over-deze-applicatie');
    });

    it('resolves a path back to its page, ignoring query and fragment', () => {
        expect(pageForPath('/kopie-maken?reden=x&stap=2', 'nl')).toBe('makeCopy');
        expect(pageForPath('/a-propos#top', 'fr')).toBe('about');
        expect(pageForPath('/', 'en')).toBe('home');
        expect(pageForPath('/unknown', 'nl')).toBeUndefined();
    });

    it('has unique slugs within every language', () => {
        for (const lang of LANGS) {
            const slugs = (Object.keys(PAGE_SLUGS) as Page[]).map((page) => PAGE_SLUGS[page][lang]);
            expect(new Set(slugs).size).toBe(slugs.length);
        }
    });
});
