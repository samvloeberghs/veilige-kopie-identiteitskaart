import { ChangeDetectionStrategy, Component, ElementRef, input, model, output, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { CropCorner, CropRect, moveCropRect, resizeCropRect } from '../../services/card-crop';

interface Drag {
    mode: 'move' | CropCorner;
    start: { x: number; y: number };
    origin: CropRect;
    pointerId: number;
}

/** The frame never gets smaller than this part of the photo width: below that the copy would be unreadable. */
const MIN_SIZE_FRACTION = 0.15;

/**
 * Lets the user frame the card on a photo that was not taken in the app (a chosen file or the phone's own camera):
 * drag the frame to move it, drag a corner to resize it (card-shaped, unless `freeAspect`), rotate the photo.
 */
@Component({
    selector: 'vki-crop-editor',
    imports: [MatButtonModule, MatIconModule],
    templateUrl: './crop-editor.component.html',
    styleUrl: './crop-editor.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CropEditorComponent {
    readonly imageUrl = input.required<string>();
    /** Size of the full resolution photo; the crop is in its pixels. */
    readonly imageWidth = input.required<number>();
    readonly imageHeight = input.required<number>();
    readonly imageAlt = input('');
    readonly cancelLabel = input('');
    /** Any other document: the frame takes any shape instead of the card's. */
    readonly freeAspect = input(false);
    readonly crop = model.required<CropRect>();

    readonly confirmed = output<void>();
    readonly cancelled = output<void>();
    readonly rotated = output<void>();

    readonly corners: readonly CropCorner[] = ['topLeft', 'topRight', 'bottomLeft', 'bottomRight'];
    readonly dragging = signal(false);

    private readonly surface = viewChild.required<ElementRef<HTMLElement>>('surface');
    #drag?: Drag;

    startDrag(event: PointerEvent, mode: Drag['mode']): void {
        event.stopPropagation();
        if (!event.isPrimary || event.button !== 0) {
            return;
        }
        event.preventDefault();
        this.surface().nativeElement.setPointerCapture(event.pointerId);
        this.#drag = { mode, start: this.#toPhotoPoint(event), origin: this.crop(), pointerId: event.pointerId };
        this.dragging.set(true);
    }

    pointerMove(event: PointerEvent): void {
        const drag = this.#drag;
        if (!drag || event.pointerId !== drag.pointerId) {
            return;
        }
        const point = this.#toPhotoPoint(event);
        const width = this.imageWidth();
        const height = this.imageHeight();
        this.crop.set(drag.mode === 'move'
            ? moveCropRect(drag.origin, point.x - drag.start.x, point.y - drag.start.y, width, height)
            : resizeCropRect(drag.origin, drag.mode, point, width, height, width * MIN_SIZE_FRACTION, this.freeAspect()));
    }

    pointerUp(event: PointerEvent): void {
        if (this.#drag?.pointerId === event.pointerId) {
            this.#drag = undefined;
            this.dragging.set(false);
        }
    }

    percent(value: number, total: number): number {
        return value / total * 100;
    }

    #toPhotoPoint(event: PointerEvent): { x: number; y: number } {
        const rect = this.surface().nativeElement.getBoundingClientRect();
        return {
            x: (event.clientX - rect.left) / rect.width * this.imageWidth(),
            y: (event.clientY - rect.top) / rect.height * this.imageHeight(),
        };
    }
}
