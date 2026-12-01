import { afterNextRender, Component, inject, OnDestroy, ViewChild, DOCUMENT, ChangeDetectionStrategy } from '@angular/core';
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
        mediaStream?: MediaStream;
    }
    'back': {
        showScanPreview: boolean;
        showScanPreviewLoading: boolean;
        showPhoto: boolean;
        photoUrl?: string;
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
            this.state[side].photoUrl = undefined;
            this.state[side].mediaStream?.getTracks().forEach((track) => track.stop());
        }

        if (command === 'preview') {
            if ((this.reasonNgModel.control as FormControl).invalid) {
                (this.reasonNgModel.control as FormControl).markAsTouched();
                this.#window.scrollTo({ top: 0, behavior: 'smooth' });
                this.#matSnackBar.open('Reden ontbreekt', 'Sluit', {
                    duration: 10000,
                });
            } else {
                this.state[side].showPhoto = false;
                this.state[side].showScanPreview = true;
                this.#showPreview(side);
            }
        }

        if (command === 'download') {
            const objectURL = this.state[side].photoUrl as string;
            const fileName = `${ side }_${ (new Date()).toISOString() }.jpg`;
            this.#createLinkAndDownload(objectURL, fileName);
        }
    }

    takePicture(side: 'front' | 'back'): void {
        if (!this.state[side].mediaStream) {
            return;
        }

        const video = this.#document.getElementById(`video-${ side }`) as HTMLVideoElement;
        const sideText = side === 'back' ? 'Achterkant' : 'Voorkant';
        const fullReason = `(${ this.now.toLocaleDateString() } - ${ sideText }) - Reden kopie: ${ this.reason }`;

        this.state[side].photoUrl = this.#imageHandlingService.renderCopy({
            source: video,
            crop: computeCardCrop(video.videoWidth, video.videoHeight),
            watermarkText: this.reason,
            descriptiveText: fullReason,
        });
        this.state[side].showPhoto = true;
        this.state[side].showScanPreview = false;
        this.state[side].mediaStream?.getTracks().forEach((track) => track.stop());
    }

    async downloadCombo(type: 'image' | 'pdf'): Promise<void> {
        const [front, back] = await Promise.all([
            this.#loadImage(this.state['front'].photoUrl as string),
            this.#loadImage(this.state['back'].photoUrl as string),
        ]);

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
        const description = `(${ this.now.toLocaleDateString() } - Voorkant en achterkant) - Reden kopie: ${ this.reason }`;
        this.#createLinkAndDownload(this.#imageHandlingService.toJpegWithExif(canvas, description), fileName);
    }

    async #loadImage(src: string): Promise<HTMLImageElement> {
        const image = new Image();
        image.src = src;
        await image.decode();
        return image;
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
                    this.#matSnackBar.open('Camera niet beschikbaar of geen toestemming gegeven', 'Sluit', {
                        duration: 10000,
                    });
                });
        });
    }

    #createLinkAndDownload(objectURL: string, fileName: string): void {
        const linkElement = this.#document.createElement('a');
        linkElement.href = objectURL;
        linkElement.style.display = 'none';
        linkElement.download = fileName;
        // Using dispatchEvent is necessary as link.click() does not work on the latest firefox
        linkElement.dispatchEvent(
            new MouseEvent('click', { bubbles: true, cancelable: true, view: this.#window }),
        );
        setTimeout(() => {
            // For Firefox it is necessary to delay revoking the ObjectURL
            URL.revokeObjectURL(objectURL);
            linkElement.remove();
        }, 100);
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
