import { afterNextRender, ChangeDetectorRef, Component, DestroyRef, effect, ElementRef, inject, OnDestroy, ViewChild, DOCUMENT, ChangeDetectionStrategy } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MediaMatcher } from '@angular/cdk/layout';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatIconModule } from '@angular/material/icon';
import { MatSidenav, MatSidenavContainer, MatSidenavModule } from '@angular/material/sidenav';
import { MatListModule } from '@angular/material/list';
import { MatButtonModule } from '@angular/material/button';

import { filter } from 'rxjs';
import { UpdateService } from '../services/update.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { WINDOW } from '../services/window';
import { RouteHelper } from '../services/route-helper.service';
import { MatRippleModule } from '@angular/material/core';
import { LANGUAGE_NAMES, pagePath } from '../i18n/sites';
import { LanguageSelectorComponent } from '../components/language-selector/language-selector.component';

@Component({
    imports: [RouterOutlet, RouterLink, RouterLinkActive, MatToolbarModule, MatButtonModule, MatIconModule, MatSidenavModule, MatListModule, MatRippleModule, LanguageSelectorComponent],
    selector: 'vki-root',
    templateUrl: './app.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './app.component.scss'
})
export class AppComponent implements OnDestroy {
    readonly #changeDetectorRef = inject(ChangeDetectorRef);
    readonly #media = inject(MediaMatcher);
    readonly #router = inject(Router);
    readonly #updateService = inject(UpdateService);
    readonly #matSnackBar = inject(MatSnackBar);
    readonly #document = inject(DOCUMENT);
    readonly #window = inject(WINDOW);
    readonly #routeHelper = inject(RouteHelper);
    // currently unused, but needed
    readonly currentUrl$ = this.#routeHelper.currentUrl$;
    readonly languageLinks = this.#routeHelper.languageLinks;
    readonly languageNames = LANGUAGE_NAMES;

    #mobileQueryListener!: () => void;

    readonly paths = {
        home: pagePath('home'),
        makeCopy: pagePath('makeCopy'),
        about: pagePath('about'),
        disclaimer: pagePath('disclaimer'),
    };

    readonly currentVersionSignal = this.#updateService.currentVersionSignal;
    mobileQuery!: MediaQueryList;

    @ViewChild('sideNav')
    private readonly sideNav!: MatSidenav;

    // The sidenav content is the scrolling element, not the window, so the router's scroll restoration does not reach it.
    @ViewChild(MatSidenavContainer)
    private readonly sidenavContainer?: MatSidenavContainer;

    @ViewChild('footer')
    private readonly footer?: ElementRef<HTMLElement>;

    constructor() {
        this.#setupFooterHeight();
        this.#setupMobileQueryListener();
        this.#setupRouteListener();
        this.#setupUpdateListener();
    }

    ngOnDestroy(): void {
        this.mobileQuery.removeListener(this.#mobileQueryListener);
    }

    /**
     * The footer is fixed and wraps to more lines in longer languages or on narrow screens.
     * Its height is exposed as --footer-height, so content and the home form stay above it.
     */
    #setupFooterHeight(): void {
        const destroyRef = inject(DestroyRef);
        afterNextRender(() => {
            const footer = this.footer?.nativeElement;
            if (!footer) {
                return;
            }
            const root = this.#document.documentElement;
            const update = () => root.style.setProperty('--footer-height', `${ footer.offsetHeight }px`);
            update();
            const observer = new ResizeObserver(update);
            observer.observe(footer);
            destroyRef.onDestroy(() => observer.disconnect());
        });
    }

    #setupMobileQueryListener(): void {
        this.mobileQuery = this.#media.matchMedia('(max-width: 600px)');
        this.#mobileQueryListener = () => this.#changeDetectorRef.detectChanges();
        this.mobileQuery.addListener(this.#mobileQueryListener);
    }

    #setupRouteListener(): void {
        this.#router.events.pipe(
            filter((event) => event instanceof NavigationEnd)
        ).subscribe(() => {
            this.sideNav?.close();
            this.sidenavContainer?.scrollable.scrollTo({ top: 0 });
            this.#window.scrollTo(0, 0);
        });
    }

    #setupUpdateListener(): void {
        effect(() => {
            const newVersionAvailable = this.#updateService.newVersionAvailableSignal();
            if (newVersionAvailable) {
                const snackBarRef = this.#matSnackBar.open(
                    $localize`:@@app.update.message:Nieuwe versie beschikbaar`,
                    $localize`:@@app.update.action:Vernieuwen`,
                );
                snackBarRef.onAction().subscribe(() => {
                    this.#document.location.reload();
                });
            }
        });
    }

}
