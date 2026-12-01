import {
    afterNextRender,
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    inject,
    signal,
    viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { pagePath } from '../../i18n/sites';

@Component({
    selector: 'vki-home',
    imports: [
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    FormsModule
],
    templateUrl: './home.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './home.component.scss'
})
export default class HomeComponent {
    private readonly reasonForm = viewChild.required<ElementRef<HTMLFormElement>>('reasonForm');

    reason = '';
    // Space reserved at the bottom so content is not hidden behind the fixed reason form.
    // Measured in the browser only: the form has no layout during SSR.
    readonly paddingBottom = signal(0);
    readonly #router = inject(Router);

    constructor() {
        const destroyRef = inject(DestroyRef);
        afterNextRender(() => {
            const form = this.reasonForm().nativeElement;
            const update = () => this.paddingBottom.set(form.offsetHeight + 16);
            update();
            const observer = new ResizeObserver(update);
            observer.observe(form);
            destroyRef.onDestroy(() => observer.disconnect());
        });
    }

    handleSubmit(event: Event) {
        event.preventDefault();
        this.#router.navigate([pagePath('makeCopy')], {
            queryParams: {
                reden: this.reason,
                stap: 2
            }
        })
    }
}
