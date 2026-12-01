import { afterNextRender, Component, inject, OnDestroy, ViewChild, DOCUMENT, ChangeDetectionStrategy, LOCALE_ID } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';

import { FormControl, FormsModule, NgModel } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ImageHandlingService } from '../../services/image-handling.service';
import { computeCardCrop } from '../../services/card-crop';
import { WINDOW } from '../../services/window';
import { MatStepper, MatStepperModule } from '@angular/material/stepper';
import { MatMenuModule } from '@angular/material/menu';
import { STEPPER_GLOBAL_OPTIONS } from '@angular/cdk/stepper';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

interface State {
    'front': {
        showScanPreview: boolean;
        showScanPreviewLoading: boolean;
        showPhoto: boolean;
        photoUrl?: string;
        /** Decoded upfront, so the combined copy can be built synchronously within the click's user activation. */
        photo?: HTMLImageElement;
        mediaStream?: MediaStream;
    }
    'back': {
        showScanPreview: boolean;
        showScanPreviewLoading: boolean;
        showPhoto: boolean;
        photoUrl?: string;
        /** Decoded upfront, so the combined copy can be built synchronously within the click's user activation. */
        photo?: HTMLImageElement;
        mediaStream?: MediaStream;
    }
}

@Component({
    selector: 'vki-make-copy',
    imports: [
    MatButtonModule,
    MatDividerModule,
    MatIconModule,
    FormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatStepperModule,
    MatMenuModule,
    MatProgressSpinnerModule
],
    providers: [
        {
            provide: STEPPER_GLOBAL_OPTIONS,
            useValue: { displayDefaultIndicatorType: false }
        }
    ],
    templateUrl: './make-copy.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './make-copy.component.scss'
})
export default class MakeCopyComponent implements OnDestroy {
    @ViewChild('reasonNgModel')
    private readonly reasonNgModel!: NgModel;

    @ViewChild('stepper')
    private readonly stepper!: MatStepper;

    readonly #document = inject(DOCUMENT);
    readonly #window = inject(WINDOW);
    readonly #matSnackBar = inject(MatSnackBar);
    readonly #activatedRoute = inject(ActivatedRoute);
    readonly #imageHandlingService = inject(ImageHandlingService);
    readonly #localeId = inject(LOCALE_ID);

    readonly now = new Date();
    #requestedStepIndex?: number;

    reason = '';

    state: State = {
        'front': {
            showScanPreview: false,
            showScanPreviewLoading: true,
            showPhoto: false,
        },
        'back': {
            showScanPreview: false,
            showScanPreviewLoading: true,
            showPhoto: false,
        }
    }

    // Mirrors the textarea validators (required, minlength 10, maxlength 75). Derived from `reason`
    // instead of NgModel state, which only settles after the first change detection (NG0100).
    get isReasonValid(): boolean {
        return this.reason.length >= 10 && this.reason.length <= 75;
    }

    constructor() {
        this.#listenToSearchParams();
        // The stepper only exists after the first render; jump to the requested step then.
        afterNextRender(() => this.#applyRequestedStep());
    }

    ngOnDestroy(): void {
        this.state['front'].mediaStream?.getTracks().forEach((track) => track.stop());
        this.state['back'].mediaStream?.getTracks().forEach((track) => track.stop());
    }

    handleScan(side: 'front' | 'back', command: 'cancel' | 'preview' | 'download'): void {
        if (command === 'cancel') {
            this.state[side].showPhoto = false;
            this.state[side].showScanPreview = false;
            this.state[side].photoUrl = undefined;
            this.state[side].photo = undefined;
            this.state[side].mediaStream?.getTracks().forEach((track) => track.stop());
        }

        if (command === 'preview') {
            if ((this.reasonNgModel.control as FormControl).invalid) {
                (this.reasonNgModel.control as FormControl).markAsTouched();
                this.#document.getElementById('reason')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                this.#matSnackBar.open($localize`:@@makeCopy.reasonMissing:Reden ontbreekt`, $localize`:@@common.close:Sluit`, {
                    duration: 10000,
                });
            } else {
                this.state[side].showPhoto = false;
                this.state[side].showScanPreview = true;
                this.#showPreview(side);
            }
        }

        if (command === 'download') {
            const fileName = `${ side }_${ (new Date()).toISOString() }.jpg`;
            void this.#saveFile(this.state[side].photoUrl as string, fileName);
        }
    }

    takePicture(side: 'front' | 'back'): void {
        if (!this.state[side].mediaStream) {
            return;
        }

        const video = this.#document.getElementById(`video-${ side }`) as HTMLVideoElement;
        const sideText = side === 'back'
            ? $localize`:@@makeCopy.side.back:Achterkant`
            : $localize`:@@makeCopy.side.front:Voorkant`;
        const fullReason = this.#describeCopy(sideText);

        this.state[side].photoUrl = this.#imageHandlingService.renderCopy({
            source: video,
            crop: computeCardCrop(video.videoWidth, video.videoHeight),
            watermarkText: this.reason,
            descriptiveText: fullReason,
        });
        const photo = new Image();
        photo.src = this.state[side].photoUrl as string;
        this.state[side].photo = photo;
        this.state[side].showPhoto = true;
        this.state[side].showScanPreview = false;
        this.state[side].mediaStream?.getTracks().forEach((track) => track.stop());
    }

    // Synchronous on purpose: iOS only allows sharing / downloading within the click's user activation.
    downloadCombo(type: 'image' | 'pdf'): void {
        const front = this.state['front'].photo as HTMLImageElement;
        const back = this.state['back'].photo as HTMLImageElement;

        // Stack both sides at full resolution; scale the back to the width of the front if they differ.
        const width = front.naturalWidth;
        const backHeight = Math.round(back.naturalHeight * width / back.naturalWidth);
        const canvas = this.#document.createElement('canvas');
        canvas.width = width;
        canvas.height = front.naturalHeight + backHeight;
        const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(front, 0, 0);
        ctx.drawImage(back, 0, front.naturalHeight, width, backHeight);

        const fileName = `${ (new Date()).toISOString() }.jpg`;
        const description = this.#describeCopy($localize`:@@makeCopy.side.both:Voorkant en achterkant`);
        void this.#saveFile(this.#imageHandlingService.toJpegWithExif(canvas, description), fileName);
    }

    /** Text printed in the banner below the copy and stored in its EXIF description. */
    #describeCopy(sideText: string): string {
        const date = this.now.toLocaleDateString(this.#localeId);
        return $localize`:@@makeCopy.copyDescription:(${ date }:date: - ${ sideText }:side:) - Reden kopie: ${ this.reason }:reason:`;
    }

    #showPreview(side: 'front' | 'back'): void {
        this.state[side].showScanPreviewLoading = true;
        // setTimeout is necessary to because the element will
        // only be visible after the next render cycle
        setTimeout(() => {
            const player = this.#document.getElementById(`video-${ side }`) as HTMLVideoElement;
            // `ideal` lets the browser pick the closest supported resolution instead of silently falling back to 640x480.
            const resolution = { width: { ideal: 3840 }, height: { ideal: 2160 } };

            navigator.mediaDevices.getUserMedia({ video: { ...resolution, facingMode: { exact: 'environment' } } })
                .catch((error: DOMException) => {
                    // No rear camera (e.g. a laptop webcam): use the default camera, still at the highest resolution.
                    if (error.name === 'OverconstrainedError' || error.name === 'NotFoundError') {
                        return navigator.mediaDevices.getUserMedia({ video: resolution });
                    }
                    throw error;
                })
                .then((stream) => {
                    this.state[side].mediaStream = stream;
                    // Only allow capturing once frames arrive: before that videoWidth/videoHeight are 0.
                    player.addEventListener('loadeddata', () => this.state[side].showScanPreviewLoading = false, { once: true });
                    player.srcObject = stream;
                })
                .catch(() => {
                    this.state[side].showScanPreview = false;
                    this.#matSnackBar.open($localize`:@@makeCopy.cameraUnavailable:Camera niet beschikbaar of geen toestemming gegeven`, $localize`:@@common.close:Sluit`, {
                        duration: 10000,
                    });
                });
        });
    }

    /**
     * Mobile browsers (notably every browser on iOS) ignore `<a download>` for data URLs, so on touch devices
     * the share sheet is used instead: it offers "Save image" / "Save to Files". Desktop keeps a regular download.
     */
    async #saveFile(dataUrl: string, fileName: string): Promise<void> {
        const file = this.#dataUrlToFile(dataUrl, fileName);
        const navigator = this.#window.navigator as Navigator | undefined;
        const isTouchDevice = this.#window.matchMedia?.('(pointer: coarse)').matches;

        if (isTouchDevice && navigator?.canShare?.({ files: [file] })) {
            try {
                await navigator.share({ files: [file] });
                return;
            } catch (error) {
                if ((error as DOMException).name === 'AbortError') {
                    return;
                }
                // Share not allowed (e.g. lost user activation): fall back to a regular download.
            }
        }

        this.#downloadFile(file);
    }

    #downloadFile(file: File): void {
        const objectURL = URL.createObjectURL(file);
        const linkElement = this.#document.createElement('a');
        linkElement.href = objectURL;
        linkElement.download = file.name;
        linkElement.style.display = 'none';
        // Safari and Firefox only follow links that are attached to the document.
        this.#document.body.appendChild(linkElement);
        linkElement.click();
        setTimeout(() => {
            // Revoking immediately can cancel the download in Firefox and Safari.
            URL.revokeObjectURL(objectURL);
            linkElement.remove();
        }, 1000);
    }

    #dataUrlToFile(dataUrl: string, fileName: string): File {
        const [header, base64] = dataUrl.split(',');
        const mimeType = header.match(/data:(.*?);/)?.[1] ?? 'image/jpeg';
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        return new File([bytes], fileName, { type: mimeType });
    }

    #listenToSearchParams(): void {
        // queryParams emits synchronously on subscribe, so `reason` is set before the first render.
        this.#activatedRoute.queryParams
            .pipe(takeUntilDestroyed())
            .subscribe((params) => {
                if (params['reden']) {
                    this.reason = params['reden'];
                }
                if (params['stap'] && this.isReasonValid) {
                    this.#requestedStepIndex = +params['stap'] - 1;
                    if (this.stepper) {
                        this.#applyRequestedStep();
                    }
                }
            });
    }

    #applyRequestedStep(): void {
        if (this.#requestedStepIndex !== undefined) {
            this.stepper.selectedIndex = this.#requestedStepIndex;
            this.#requestedStepIndex = undefined;
        }
    }
}
