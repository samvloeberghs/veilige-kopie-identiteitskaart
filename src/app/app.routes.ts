import { Route } from '@angular/router';
import { SeoRouteData } from '../models/seo-route-data.model';
import { PAGE_SLUGS, CURRENT_LANG } from '../i18n/sites';

const SHARE_IMG = '/assets/share/veilige-kopie-identiteitskaart.png';

export const appRoutes: Route[] = [
    {
        path: PAGE_SLUGS.home[CURRENT_LANG],
        title: $localize`:@@route.home.title:Startpagina - Veilige Kopie Identiteitskaart`,
        data: {
            page: 'home',
            seo: {
                title: $localize`:@@route.home.seoTitle:Veilige Kopie Identiteitskaart`,
                description: $localize`:@@route.home.description:Gebruik onze tool voor het aanmaken van een kopie van je identiteitskaart, of ander waardevol document, door het toevoegen van een watermerk en/of uitwissen van gevoelige of onnodig te delen informatie.`,
                shareImg: SHARE_IMG,
            } as SeoRouteData
        },
        loadComponent: () => import('../pages/home/home.component')
    },
    {
        path: PAGE_SLUGS.about[CURRENT_LANG],
        title: $localize`:@@route.about.title:Over deze applicatie - Veilige Kopie Identiteitskaart`,
        data: {
            page: 'about',
            seo: {
                title: $localize`:@@route.about.seoTitle:Over deze applicatie - Veilige Kopie Identiteitskaart`,
                description: $localize`:@@route.about.description:Lees meer over de oorsprong, inspiratie en geboorte van de applicatie.`,
                shareImg: SHARE_IMG,
            } as SeoRouteData
        },
        loadComponent: () => import('../pages/about/about.component')
    },
    {
        path: PAGE_SLUGS.makeCopy[CURRENT_LANG],
        title: $localize`:@@route.makeCopy.title:Kopie maken - Veilige Kopie Identiteitskaart`,
        data: {
            page: 'makeCopy',
            seo: {
                title: $localize`:@@route.makeCopy.seoTitle:Kopie maken - Veilige Kopie Identiteitskaart`,
                description: $localize`:@@route.makeCopy.description:Je gegevens zijn veilig. Er worden geen cookies gebruikt en al je data wordt lokaal verwerkt in de applicatie waardoor er niets wordt verstuurd naar een server.`,
                shareImg: SHARE_IMG,
            } as SeoRouteData
        },
        loadComponent: () => import('../pages/make-copy/make-copy.component')
    },
    {
        path: PAGE_SLUGS.disclaimer[CURRENT_LANG],
        title: $localize`:@@route.disclaimer.title:Disclaimer & privacy policy - Veilige Kopie Identiteitskaart`,
        data: {
            page: 'disclaimer',
            seo: {
                title: $localize`:@@route.disclaimer.seoTitle:Disclaimer & Privacy Policy - Veilige Kopie Identiteitskaart`,
                description: $localize`:@@route.disclaimer.description:De applicatie werkt onder andere door het toevoegen van een watermerk over de kopies van de identiteitskaart of ander document. Deze techniek beperkt het gebruik van deze kopies bij een eventueel datalek of malafide verkoop van gegevens, maar sluit het zeker niet uit.`,
                shareImg: SHARE_IMG,
            } as SeoRouteData
        },
        loadComponent: () => import('../pages/disclaimer-privacy-policy/disclaimer-privacy-policy.component')
    },
];
