import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LANGUAGE_NAMES } from '../../i18n/sites';
import { RouteHelper } from '../../services/route-helper.service';

/** Links to the current page on the other language sites: each language lives on its own domain. */
@Component({
    selector: 'vki-language-selector',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './language-selector.component.scss',
    template: `
        <nav class="language-selector" aria-label="Taal / Langue / Language">
            @for (link of links(); track link.lang; let last = $last) {
                <a class="link" [href]="link.url" [attr.hreflang]="link.lang" [attr.lang]="link.lang"
                   [attr.aria-current]="link.current ? 'page' : null"
                   [class.language-selector__current]="link.current">{{ names[link.lang] }}</a>
                @if (!last) {
                    |
                }
            }
        </nav>
    `,
})
export class LanguageSelectorComponent {
    readonly links = inject(RouteHelper).languageLinks;
    readonly names = LANGUAGE_NAMES;
}
