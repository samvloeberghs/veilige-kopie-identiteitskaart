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

        const player = this.#document.getElementById(`video-${ side }`) as HTMLVideoElement;
        const video = this.#document.getElementById(`video-${ side }`) as HTMLVideoElement;
        const ratio = 16 / 10;
        const newWidth = video.videoWidth;
        const newHeight = newWidth / ratio;
        const xOffset = video.videoWidth > newWidth ? (newWidth - video.videoWidth) / 2 : 0;
        const yOffset = video.videoHeight > newHeight ? (newHeight - video.videoHeight) / 2 : 0;
        const videoWidth = video.videoWidth;
        const videoHeight = video.videoHeight;

        let sideText = 'Voorkant';
        if (side === 'back') {
            sideText = 'Achterkant';
        }

        const fullReason = `(${ this.now.toLocaleDateString() } - ${ sideText }) - Reden kopie: ${ this.reason }`;
        this.#imageHandlingService.start('#ffffff', 0.5, 1.4, 2, this.reason, fullReason, player, newWidth, newHeight, xOffset, yOffset, videoWidth, videoHeight);

        // save the state
        this.state[side].photoUrl = this.#imageHandlingService.getDataURL();
        this.state[side].showPhoto = true;
        this.state[side].showScanPreview = false;
        this.state[side].mediaStream?.getTracks().forEach((track) => track.stop());
    }

    downloadCombo(type: 'image' | 'pdf'): void {
        const objectURLFront = this.state['front'].photoUrl as string;
        const objectURLBack = this.state['back'].photoUrl as string;
        const fileName = `${ (new Date()).toISOString() }.jpg`;

        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 896;
        const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;

        const imageFront = new Image();
        imageFront.src = objectURLFront;
        ctx.drawImage(imageFront, 0, 0, 640, 448);
        const imageBack = new Image();
        imageBack.src = objectURLBack;
        ctx.drawImage(imageBack, 0, 448, 640, 448);
        this.#createLinkAndDownload(canvas.toDataURL('image/jpeg'), fileName);
    }

    #showPreview(side: 'front' | 'back'): void {
        this.state[side].showScanPreviewLoading = true;
        // setTimeout is necessary to because the element will
        // only be visible after the next render cycle
        setTimeout(() => {
            const player = this.#document.getElementById(`video-${ side }`) as HTMLVideoElement;
            const constraints = {
                video: {
                    advanced: [{
                        facingMode: 'environment',
                        aspectRatio: 16 / 9,
                        width: 1280,
                        height: 720,
                    }],
                }
            };

            navigator.mediaDevices.getUserMedia(constraints).then((stream) => {
                this.state[side].mediaStream = stream;
                player.srcObject = stream;
                this.state[side].showScanPreviewLoading = false;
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
