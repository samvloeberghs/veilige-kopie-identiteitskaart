import { ChangeDetectorRef, Component, effect, inject, OnDestroy, ViewChild, DOCUMENT, ChangeDetectionStrategy } from '@angular/core';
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

@Component({
    imports: [RouterOutlet, RouterLink, RouterLinkActive, MatToolbarModule, MatButtonModule, MatIconModule, MatSidenavModule, MatListModule, MatRippleModule],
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
    // currently unused, but needed
    readonly currentUrl$ = inject(RouteHelper).currentUrl$;

    #mobileQueryListener!: () => void;

    readonly currentVersionSignal = this.#updateService.currentVersionSignal;
    mobileQuery!: MediaQueryList;

    @ViewChild('sideNav')
    private readonly sideNav!: MatSidenav;

    // The sidenav content is the scrolling element, not the window, so the router's scroll restoration does not reach it.
    @ViewChild(MatSidenavContainer)
    private readonly sidenavContainer?: MatSidenavContainer;

    constructor() {
        this.#setupMobileQueryListener();
        this.#setupRouteListener();
        this.#setupUpdateListener();
    }

    ngOnDestroy(): void {
        this.mobileQuery.removeListener(this.#mobileQueryListener);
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
                const snackBarRef = this.#matSnackBar.open('Nieuwe versie beschikbaar', 'Vernieuwen');
                snackBarRef.onAction().subscribe(() => {
                    this.#document.location.reload();
                });
            }
        });
    }

}
