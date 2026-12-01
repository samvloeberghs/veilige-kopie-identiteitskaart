import { DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { filter, map } from 'rxjs/operators';
import { ActivatedRoute, NavigationEnd, Router } from '@angular/router';
import { JsonLdService, SeoSocialShareData, SeoSocialShareService } from 'ngx-seo';

import { BehaviorSubject, Observable } from 'rxjs';
import { SeoRouteData } from '../models/seo-route-data.model';
import { CURRENT_LANG, Lang, LANGS, Page, pageUrl, SITE_ORIGIN } from '../i18n/sites';

const BASE_URL = SITE_ORIGIN;

/** Search engines show this language to visitors whose language has no dedicated site. */
const DEFAULT_LANG: Lang = 'nl';

export interface LanguageLink {
  lang: Lang;
  url: string;
  current: boolean;
}

function languageLinks(page: Page): LanguageLink[] {
  return LANGS.map((lang) => ({ lang, url: pageUrl(page, lang), current: lang === CURRENT_LANG }));
}

@Injectable({
  providedIn: 'root',
})
export class RouteHelper {
  readonly #router = inject(Router);
  readonly #activatedRoute = inject(ActivatedRoute);
  readonly #seoSocialShareService = inject(SeoSocialShareService);
  readonly #jsonLdService = inject(JsonLdService);
  readonly #document = inject(DOCUMENT);

  /** The current page on each language's site, for the language selector. */
  readonly languageLinks = signal<LanguageLink[]>(languageLinks('home'));

  readonly currentUrl$: Observable<string>;
  readonly #currentUrl = new BehaviorSubject<string>('');

  constructor(
  ) {
    this.#setupRouting();
    this.currentUrl$ = this.#currentUrl.asObservable();
  }

  #setupRouting() {
    this.#router.events.pipe(
      filter(event => event instanceof NavigationEnd),
      map(() => this.#activatedRoute),
      map(route => {
        while (route.firstChild) {
          route = route.firstChild;
        }
        return route;
      }),
      filter(route => route.outlet === 'primary'),
    ).subscribe((route: ActivatedRoute) => {
      const seo: any = route.snapshot.data['seo'] as SeoRouteData;
      this.#currentUrl.next(this.#router.routerState.snapshot.url);
      const page = (route.snapshot.data['page'] as Page | undefined) ?? 'home';
      this.languageLinks.set(languageLinks(page));
      this.#setAlternateLinks(page);
      if (seo) {
        const jsonLd = this.#jsonLdService.getObject('Website', {
          name: seo.title,
          url: BASE_URL + this.#router.routerState.snapshot.url,
        });
        this.#jsonLdService.setData(jsonLd);
        const seoData: SeoSocialShareData = {
          title: seo.title,
          description: seo.description,
          image: BASE_URL + seo.shareImg,
          url: BASE_URL + this.#router.routerState.snapshot.url,
          type: 'website',
        };
        this.#seoSocialShareService.setData(seoData);
      }
    });
  }

  /** `<link rel="alternate" hreflang>` tags so search engines treat the three sites as translations of each other. */
  #setAlternateLinks(page: Page): void {
    const head = this.#document.head;
    head.querySelectorAll('link[rel="alternate"][hreflang]').forEach((link) => link.remove());
    const alternates: [string, string][] = [
      ...LANGS.map((lang): [string, string] => [lang, pageUrl(page, lang)]),
      ['x-default', pageUrl(page, DEFAULT_LANG)],
    ];
    for (const [hreflang, href] of alternates) {
      const link = this.#document.createElement('link');
      link.rel = 'alternate';
      link.hreflang = hreflang;
      link.href = href;
      head.appendChild(link);
    }
  }

}
