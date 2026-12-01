/**
 * The app is built once per language and each build is deployed on its own domain.
 * Every build knows about all three sites, so it can link to the same page in another language.
 */
export type Lang = 'nl' | 'fr' | 'en';

export const LANGS: readonly Lang[] = ['nl', 'fr', 'en'];

/** Each language is shown in its own language, so a visitor can always recognise theirs. */
export const LANGUAGE_NAMES: Readonly<Record<Lang, string>> = {
    nl: 'Nederlands',
    fr: 'Français',
    en: 'English',
};

export const SITE_ORIGINS: Readonly<Record<Lang, string>> = {
    nl: 'https://veilige-kopie-identiteitskaart.be',
    fr: 'https://copie-securisee-carte-identite.be',
    en: 'https://secure-copy-of-id.be',
};

export type Page = 'home' | 'makeCopy' | 'about' | 'disclaimer';

/** Route path (without leading slash) of every page, per language. */
export const PAGE_SLUGS: Readonly<Record<Page, Readonly<Record<Lang, string>>>> = {
    home: { nl: '', fr: '', en: '' },
    makeCopy: { nl: 'kopie-maken', fr: 'faire-une-copie', en: 'make-copy' },
    about: { nl: 'over-deze-applicatie', fr: 'a-propos', en: 'about' },
    disclaimer: {
        nl: 'disclaimer-privacy-policy',
        fr: 'avertissement-politique-de-confidentialite',
        en: 'disclaimer-privacy-policy',
    },
};

export function toLang(locale: string | undefined): Lang {
    const lang = locale?.slice(0, 2);
    return LANGS.includes(lang as Lang) ? (lang as Lang) : 'nl';
}

/**
 * `$localize.locale` is replaced with the built locale (e.g. "fr-BE") when the build inlines translations.
 * Unlocalized runs (unit tests) fall back to Dutch, the source language.
 */
export const CURRENT_LANG: Lang = toLang(typeof $localize !== 'undefined' ? $localize.locale : undefined);

export const SITE_ORIGIN = SITE_ORIGINS[CURRENT_LANG];

/** Absolute in-app path of a page in the current language, e.g. `/kopie-maken`. */
export function pagePath(page: Page, lang: Lang = CURRENT_LANG): string {
    return `/${ PAGE_SLUGS[page][lang] }`;
}

/** Absolute URL of a page on the site of the given language. */
export function pageUrl(page: Page, lang: Lang): string {
    return SITE_ORIGINS[lang] + pagePath(page, lang);
}

export function pageForPath(path: string, lang: Lang = CURRENT_LANG): Page | undefined {
    const slug = path.split(/[?#]/)[0].replace(/^\/+|\/+$/g, '');
    return (Object.keys(PAGE_SLUGS) as Page[]).find((page) => PAGE_SLUGS[page][lang] === slug);
}
