import { ChangeDetectionStrategy, Component, computed, ElementRef, input, model, output, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import {
    isSameArea,
    isUsableRedaction,
    moveRedaction,
    Point,
    rectFromPoints,
    Redaction,
    RedactionPreset,
    resizeRedaction,
    togglePreset,
} from '../../services/redaction';
import { DPA_EID_URL, PRIMABOOK_EID_COPY_URL } from '../../services/eid-presets';

interface Drag {
    mode: 'draw' | 'move' | 'resize';
    index: number;
    start: Point;
    origin: Redaction;
    pointerId: number;
}

const MAX_HISTORY = 50;

/**
 * Lets the user black out areas of a captured card: drag to draw, drag an area to move it, drag its corner
 * to resize, × to remove. Presets toggle predefined areas. Only edits the list; painting happens on render.
 */
@Component({
    selector: 'vki-redact-editor',
    imports: [MatButtonModule, MatIconModule],
    templateUrl: './redact-editor.component.html',
    styleUrl: './redact-editor.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RedactEditorComponent {
    readonly imageUrl = input.required<string>();
    readonly imageAlt = input('');
    readonly cancelLabel = input('');
    readonly presets = input<readonly RedactionPreset[]>([]);
    /** Fields printed on this side, listed in the explainer. */
    readonly fields = input<readonly string[]>([]);
    /** A Belgian eID: the explainer adds the legal rules and sources that only apply to an ID card. */
    readonly idCard = input(true);
    readonly redactions = model.required<readonly Redaction[]>();

    readonly dpaUrl = DPA_EID_URL;
    readonly primabookUrl = PRIMABOOK_EID_COPY_URL;

    readonly confirmed = output<void>();
    readonly cancelled = output<void>();

    private readonly surface = viewChild.required<ElementRef<HTMLElement>>('surface');
    readonly #history = signal<(readonly Redaction[])[]>([]);
    /** The list while dragging; committed (and undoable) on release. */
    readonly #working = signal<readonly Redaction[] | null>(null);
    #drag?: Drag;

    readonly shown = computed(() => this.#working() ?? this.redactions());
    readonly canUndo = computed(() => this.#history().length > 0);
    readonly activePresets = computed(() => new Set(this.redactions().map((redaction) => redaction.presetId)));

    startDraw(event: PointerEvent): void {
        if (!event.isPrimary || event.button !== 0) {
            return;
        }
        const point = this.#toPoint(event);
        const area = rectFromPoints(point, point);
        this.#begin(event, { mode: 'draw', index: this.redactions().length, start: point, origin: area });
        this.#working.set([...this.redactions(), area]);
    }

    startEdit(event: PointerEvent, index: number, mode: 'move' | 'resize'): void {
        event.stopPropagation();
        if (!event.isPrimary || event.button !== 0) {
            return;
        }
        this.#begin(event, { mode, index, start: this.#toPoint(event), origin: this.redactions()[index] });
    }

    pointerMove(event: PointerEvent): void {
        const drag = this.#drag;
        if (!drag || event.pointerId !== drag.pointerId) {
            return;
        }
        const point = this.#toPoint(event);
        const area = drag.mode === 'draw'
            ? rectFromPoints(drag.start, point)
            : drag.mode === 'move'
                ? moveRedaction(drag.origin, point.x - drag.start.x, point.y - drag.start.y)
                : resizeRedaction(drag.origin, point);
        const next = [...this.redactions()];
        next[drag.index] = area;
        this.#working.set(next);
    }

    pointerUp(event: PointerEvent): void {
        const drag = this.#drag;
        if (!drag || event.pointerId !== drag.pointerId) {
            return;
        }
        this.#drag = undefined;
        const working = this.#working();
        this.#working.set(null);
        if (!working) {
            return;
        }
        const area = working[drag.index];
        const isTap = drag.mode === 'draw' ? !isUsableRedaction(area) : isSameArea(area, drag.origin);
        if (!isTap) {
            this.#commit(working);
        }
    }

    remove(index: number): void {
        this.#commit(this.redactions().filter((_, i) => i !== index));
    }

    togglePreset(preset: RedactionPreset): void {
        this.#commit(togglePreset(this.redactions(), preset));
    }

    clear(): void {
        if (this.redactions().length) {
            this.#commit([]);
        }
    }

    undo(): void {
        const history = this.#history();
        if (history.length) {
            this.redactions.set(history[history.length - 1]);
            this.#history.set(history.slice(0, -1));
        }
    }

    #commit(next: readonly Redaction[]): void {
        this.#history.update((history) => [...history.slice(-(MAX_HISTORY - 1)), this.redactions()]);
        this.redactions.set(next);
    }

    #begin(event: PointerEvent, drag: Omit<Drag, 'pointerId'>): void {
        // No text selection, image dragging or scrolling while drawing.
        event.preventDefault();
        this.surface().nativeElement.setPointerCapture(event.pointerId);
        this.#drag = { ...drag, pointerId: event.pointerId };
    }

    #toPoint(event: PointerEvent): Point {
        const rect = this.surface().nativeElement.getBoundingClientRect();
        return { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height };
    }
}
