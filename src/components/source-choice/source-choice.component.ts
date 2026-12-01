import { ChangeDetectionStrategy, Component, ElementRef, input, output, viewChild } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/**
 * First choice for a side: scan live in the app (with the frame), or use a photo. The photo option is a plain
 * image input: phones offer "take photo", the photo library and files from it, desktops a file picker.
 */
@Component({
    selector: 'vki-source-choice',
    imports: [MatIconModule],
    templateUrl: './source-choice.component.html',
    styleUrl: './source-choice.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SourceChoiceComponent {
    readonly question = input.required<string>();

    readonly scanChosen = output<void>();
    /** The photo option was chosen; the parent calls `openFilePicker()` once it allows it. */
    readonly photoChosen = output<void>();
    readonly fileSelected = output<File>();

    private readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('fileInput');

    openFilePicker(): void {
        this.fileInput().nativeElement.click();
    }

    onChange(input: HTMLInputElement): void {
        const file = input.files?.[0];
        // Reset, so picking the same file again still triggers a change.
        input.value = '';
        if (file) {
            this.fileSelected.emit(file);
        }
    }
}
