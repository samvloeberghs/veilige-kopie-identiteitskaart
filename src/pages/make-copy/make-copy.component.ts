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
import { BANNER_CREDIT, CardPart, ImageHandlingService } from '../../services/image-handling.service';
import {
    computeCardCrop,
    computePhotoCardCrop,
    CropRect,
    fullImageCrop,
    cropRectToCardCrop,
    hasSameOrientation,
    initialCropRect,
} from '../../services/card-crop';
import { dataUrlToBytes } from '../../services/data-url';
import { DocumentTypeId, EidLayout, findEidLayout, findOtherDocument, OtherDocument } from '../../services/eid-presets';
import { buildCopyPdf } from '../../services/pdf/copy-pdf';
import { Redaction } from '../../services/redaction';
import { takeStillPhoto } from '../../services/still-capture';
import { SITE_ORIGIN } from '../../i18n/sites';
import { RedactEditorComponent } from '../../components/redact-editor/redact-editor.component';
import { CropEditorComponent } from '../../components/crop-editor/crop-editor.component';
import { LayoutPickerComponent } from '../../components/layout-picker/layout-picker.component';
import { SourceChoiceComponent } from '../../components/source-choice/source-choice.component';
import { WINDOW } from '../../services/window';
import { MatStepper, MatStepperModule } from '@angular/material/stepper';
import { MatMenuModule } from '@angular/material/menu';
import { STEPPER_GLOBAL_OPTIONS } from '@angular/cdk/stepper';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

type Side = 'front' | 'back';

interface SideState {
    showScanPreview: boolean;
    showScanPreviewLoading: boolean;
    mediaStream?: MediaStream;
    /** A chosen file or a photo from the phone's own camera, waiting to be framed. Only kept in memory. */
    source?: ImageBitmap | HTMLCanvasElement;
    sourcePreviewUrl?: string;
    crop?: CropRect;
    /** Clean crop without redactions, banner or watermark. Only kept in memory, never offered for download. */
    raw?: HTMLCanvasElement;
    /** Preview of `raw` for the redaction editor. */
    rawPreviewUrl?: string;
    redactions: readonly Redaction[];
    editing: boolean;
    /** Finished copy of this side (redacted, banner, watermark) as a JPEG data URL. */
    photoUrl?: string;
}

type SideLabels = Record<'title' | 'question' | 'capture' | 'photoAlt' | 'cancel' | 'download' | 'side', string>;

const SIDE_LABELS: Record<Side, SideLabels> = {
    front: {
        title: $localize`:@@makeCopy.front.title:Voorkant document`,
        question: $localize`:@@makeCopy.front.question:Hoe wil je de voorkant toevoegen?`,
        capture: $localize`:@@makeCopy.front.capture:Neem scan voorkant`,
        photoAlt: $localize`:@@makeCopy.front.photoAlt:Foto voorkant identiteitskaart`,
        cancel: $localize`:@@makeCopy.front.cancel:Scan voorkant annuleren`,
        download: $localize`:@@makeCopy.front.download:Scan voorkant downloaden`,
        side: $localize`:@@makeCopy.side.front:Voorkant`,
    },
    back: {
        title: $localize`:@@makeCopy.back.title:Achterkant document`,
        question: $localize`:@@makeCopy.back.question:Hoe wil je de achterkant toevoegen?`,
        capture: $localize`:@@makeCopy.back.capture:Neem scan achterkant`,
        photoAlt: $localize`:@@makeCopy.back.photoAlt:Foto achterkant identiteitskaart`,
        cancel: $localize`:@@makeCopy.back.cancel:Scan achterkant annuleren`,
        download: $localize`:@@makeCopy.back.download:Scan achterkant downloaden`,
        side: $localize`:@@makeCopy.side.back:Achterkant`,
    },
};

/** Another document with one side is captured once, without front and back. */
const DOCUMENT_LABELS: SideLabels = {
    title: $localize`:@@makeCopy.document.title:Document`,
    question: $localize`:@@makeCopy.document.question:Hoe wil je het document toevoegen?`,
    capture: $localize`:@@makeCopy.document.capture:Neem scan document`,
    photoAlt: $localize`:@@makeCopy.document.photoAlt:Foto document`,
    cancel: $localize`:@@makeCopy.document.cancel:Scan document annuleren`,
    download: $localize`:@@makeCopy.document.download:Scan document downloaden`,
    side: $localize`:@@makeCopy.side.document:Document`,
};

const BOTH_SIDES = $localize`:@@makeCopy.side.both:Voorkant en achterkant`;
const PDF_TITLE = $localize`:@@pdf.title:Veilige kopie`;
const SCAN_STEP_INDEX = 2;
/** Preview of the clean crop in the editor; never downloaded, so a lower quality keeps it light. */
const EDITOR_PREVIEW_QUALITY = 0.85;
/** Longest edge of the on-screen preview while framing a photo; the crop itself uses the full resolution. */
const CROP_PREVIEW_MAX_EDGE = 1600;
/** Larger photos are scaled down when opened: a card never needs more, and phones run out of memory otherwise. */
const MAX_SOURCE_EDGE = 6000;

const emptySide = (): SideState => ({
    showScanPreview: false,
    showScanPreviewLoading: true,
    redactions: [],
    editing: false,
});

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
    MatProgressSpinnerModule,
    RedactEditorComponent,
    CropEditorComponent,
    LayoutPickerComponent,
    SourceChoiceComponent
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

    readonly scanStepIndex = SCAN_STEP_INDEX;
    layoutId?: DocumentTypeId;

    state: Record<Side, SideState> = {
        front: emptySide(),
        back: emptySide(),
    };

    // Mirrors the textarea validators (required, minlength 10, maxlength 75). Derived from `reason`
    // instead of NgModel state, which only settles after the first change detection (NG0100).
    get isReasonValid(): boolean {
        return this.reason.length >= 10 && this.reason.length <= 75;
    }

    get layout(): EidLayout | undefined {
        return findEidLayout(this.layoutId);
    }

    get otherDocument(): OtherDocument | undefined {
        return findOtherDocument(this.layoutId);
    }

    /** Not a Belgian eID: free framing, no presets, scaled to the page in the PDF. */
    get isOtherDocument(): boolean {
        return !!this.otherDocument;
    }

    /** An ID card has a front and a back; a one-sided document is captured once (stored as `front`). */
    get sides(): readonly Side[] {
        return this.otherDocument?.sides === 1 ? ['front'] : ['front', 'back'];
    }

    get isComboReady(): boolean {
        if (this.sides.length < 2) {
            return false;
        }

        return this.sides.every((side) => this.state[side].photoUrl && !this.state[side].editing);
    }

    constructor() {
        this.#listenToSearchParams();
        // The stepper only exists after the first render; jump to the requested step then.
        afterNextRender(() => this.#applyRequestedStep());
    }

    /**
     * Switching between an ID card and another document, or between one and two sides, changes the frame
     * and the sides: start the capture over. Switching between eID layouts keeps it.
     */
    setLayout(layoutId: DocumentTypeId | undefined): void {
        const kind = () => this.otherDocument?.id ?? 'eid';
        const previousKind = kind();
        this.layoutId = layoutId;
        if (previousKind !== kind()) {
            (['front', 'back'] as const).forEach((side) => this.handleScan(side, 'cancel'));
        }
    }

    labelsFor(side: Side): SideLabels {
        return this.sides.length === 1 ? DOCUMENT_LABELS : SIDE_LABELS[side];
    }

    ngOnDestroy(): void {
        (['front', 'back'] as const).forEach((side) => {
            this.#stopStream(side);
            this.#releaseSource(side);
        });
    }

    handleScan(side: Side, command: 'cancel' | 'preview' | 'download' | 'pdf'): void {
        if (command === 'cancel') {
            this.#stopStream(side);
            this.#releaseSource(side);
            this.state[side] = emptySide();
        }

        if (command === 'preview' && this.#ensureReason()) {
            this.state[side].showScanPreview = true;
            this.#showPreview(side);
        }

        if (command === 'download') {
            const fileName = `${ side }_${ (new Date()).toISOString() }.jpg`;
            void this.#saveFile(this.#dataUrlToFile(this.state[side].photoUrl as string, fileName));
        }

        if (command === 'pdf') {
            const fileName = `${ side }_${ (new Date()).toISOString() }.pdf`;
            void this.#saveFile(this.#pdfFile([this.#part(side)], this.#describeCopy(this.labelsFor(side).side), fileName));
        }
    }

    async takePicture(side: Side): Promise<void> {
        const sideState = this.state[side];
        const stream = sideState.mediaStream;
        if (!stream || sideState.showScanPreviewLoading) {
            return;
        }

        const video = this.#document.getElementById(`video-${ side }`) as HTMLVideoElement;
        // Taking a full resolution still can take a moment: show the spinner, hide the shutter button.
        sideState.showScanPreviewLoading = true;
        if (this.isOtherDocument) {
            // Any shape of document: keep the whole shot and let the user frame it freely.
            const shot = await this.#captureFull(stream, video);
            this.#stopStream(side);
            this.state[side] = { ...emptySide(), ...this.#framing(shot) };
            return;
        }
        const raw = await this.#captureRaw(stream, video);
        this.#stopStream(side);
        sideState.showScanPreview = false;
        this.#startEditing(side, raw);
    }

    /** Opens the photo picker: on phones it offers the camera app, the photo library and files. */
    pickFile(choice: SourceChoiceComponent): void {
        if (this.#ensureReason()) {
            choice.openFilePicker();
        }
    }

    async onFileSelected(side: Side, file: File): Promise<void> {
        let source: ImageBitmap;
        try {
            source = await this.#decodeImage(file);
        } catch {
            this.#matSnackBar.open($localize`:@@makeCopy.fileUnreadable:Deze afbeelding kan niet geopend worden. Kies een JPEG- of PNG-afbeelding.`, $localize`:@@common.close:Sluit`, {
                duration: 10000,
            });
            return;
        }

        this.#releaseSource(side);
        this.#stopStream(side);
        this.state[side] = { ...emptySide(), ...this.#framing(source) };
    }

    setCrop(side: Side, crop: CropRect): void {
        this.state[side].crop = crop;
    }

    /** Turns the photo a quarter clockwise, for photos taken sideways. */
    rotateSource(side: Side): void {
        const source = this.state[side].source;
        if (!source) {
            return;
        }
        const canvas = this.#document.createElement('canvas');
        canvas.width = source.height;
        canvas.height = source.width;
        const context = canvas.getContext('2d') as CanvasRenderingContext2D;
        context.translate(canvas.width, 0);
        context.rotate(Math.PI / 2);
        context.drawImage(source, 0, 0);
        this.#releaseSource(side);
        Object.assign(this.state[side], this.#framing(canvas));
    }

    confirmCrop(side: Side): void {
        const { source, crop } = this.state[side];
        if (!source || !crop) {
            return;
        }
        const raw = this.#imageHandlingService.captureCrop(source, cropRectToCardCrop(crop));
        this.#releaseSource(side);
        this.#startEditing(side, raw);
    }

    setRedactions(side: Side, redactions: readonly Redaction[]): void {
        this.state[side].redactions = redactions;
    }

    confirmRedactions(side: Side): void {
        this.state[side].editing = false;
        this.#renderSide(side);
    }

    editRedactions(side: Side): void {
        this.state[side].editing = true;
    }

    /** The reason can change in the first step: re-render the finished sides when coming back. */
    onStepChange(selectedIndex: number): void {
        if (selectedIndex === SCAN_STEP_INDEX) {
            this.sides.filter((side) => this.state[side].photoUrl).forEach((side) => this.#renderSide(side));
        }
    }

    // Synchronous on purpose: iOS only allows sharing / downloading within the click's user activation.
    downloadCombo(type: 'image' | 'pdf'): void {
        const parts = this.sides.map((side) => this.#part(side));
        const description = this.#describeCopy(BOTH_SIDES);
        const timestamp = (new Date()).toISOString();

        if (type === 'pdf') {
            void this.#saveFile(this.#pdfFile(parts, description, `${ timestamp }.pdf`));
            return;
        }

        // Rendered from the clean captures, so both sides are compressed only once and share one banner and watermark.
        const canvas = this.#imageHandlingService.renderCopy(parts, this.reason, description);
        void this.#saveFile(this.#dataUrlToFile(this.#imageHandlingService.toJpegWithExif(canvas, description), `${ timestamp }.jpg`));
    }

    /** Text printed in the banner below the copy and stored in its EXIF description. */
    #describeCopy(sideText: string): string {
        const date = this.now.toLocaleDateString(this.#localeId);
        return $localize`:@@makeCopy.copyDescription:(${ date }:date: - ${ sideText }:side:) - Reden kopie: ${ this.reason }:reason:`;
    }

    #ensureReason(): boolean {
        if ((this.reasonNgModel.control as FormControl).valid) {
            return true;
        }
        (this.reasonNgModel.control as FormControl).markAsTouched();
        this.#document.getElementById('reason')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        this.#matSnackBar.open($localize`:@@makeCopy.reasonMissing:Reden ontbreekt`, $localize`:@@common.close:Sluit`, {
            duration: 10000,
        });
        return false;
    }

    #startEditing(side: Side, raw: HTMLCanvasElement): void {
        const sideState = this.state[side];
        sideState.raw = raw;
        sideState.rawPreviewUrl = raw.toDataURL('image/jpeg', EDITOR_PREVIEW_QUALITY);
        sideState.redactions = [];
        sideState.photoUrl = undefined;
        sideState.editing = true;
    }

    /** State for framing a photo: the source, a light preview of it and the default frame. */
    #framing(source: ImageBitmap | HTMLCanvasElement): Pick<SideState, 'source' | 'sourcePreviewUrl' | 'crop'> {
        const scale = Math.min(1, CROP_PREVIEW_MAX_EDGE / Math.max(source.width, source.height));
        const preview = this.#document.createElement('canvas');
        preview.width = Math.round(source.width * scale);
        preview.height = Math.round(source.height * scale);
        const context = preview.getContext('2d') as CanvasRenderingContext2D;
        context.imageSmoothingQuality = 'high';
        context.drawImage(source, 0, 0, preview.width, preview.height);
        return {
            source,
            sourcePreviewUrl: preview.toDataURL('image/jpeg', EDITOR_PREVIEW_QUALITY),
            crop: initialCropRect(source.width, source.height, undefined, this.isOtherDocument),
        };
    }

    async #decodeImage(file: File): Promise<ImageBitmap> {
        // `from-image` applies the EXIF orientation of photos taken in portrait.
        const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
        const longestEdge = Math.max(bitmap.width, bitmap.height);
        if (longestEdge <= MAX_SOURCE_EDGE) {
            return bitmap;
        }
        const scale = MAX_SOURCE_EDGE / longestEdge;
        const scaled = await createImageBitmap(bitmap, {
            resizeWidth: Math.round(bitmap.width * scale),
            resizeHeight: Math.round(bitmap.height * scale),
            resizeQuality: 'high',
        });
        bitmap.close();
        return scaled;
    }

    /** Frees the full resolution photo straight away; only the crop is kept. */
    #releaseSource(side: Side): void {
        const source = this.state[side].source;
        // No `instanceof ImageBitmap`: that global does not exist during prerendering.
        if (source && 'close' in source) {
            source.close();
        } else if (source) {
            source.width = 0;
        }
        this.state[side].source = undefined;
        this.state[side].sourcePreviewUrl = undefined;
        this.state[side].crop = undefined;
    }

    #part(side: Side): CardPart {
        return { raw: this.state[side].raw as HTMLCanvasElement, redactions: this.state[side].redactions };
    }

    #renderSide(side: Side): void {
        const description = this.#describeCopy(this.labelsFor(side).side);
        const canvas = this.#imageHandlingService.renderCopy([this.#part(side)], this.reason, description);
        this.state[side].photoUrl = this.#imageHandlingService.toJpegWithExif(canvas, description);
    }

    #pdfFile(parts: CardPart[], description: string, fileName: string): File {
        const cards = parts.map((part) => {
            const canvas = this.#imageHandlingService.renderCard(part, this.reason);
            return { bytes: this.#imageHandlingService.toJpegBytes(canvas), width: canvas.width, height: canvas.height };
        });
        const bytes = buildCopyPdf({
            cards,
            description,
            credit: BANNER_CREDIT,
            title: PDF_TITLE,
            creator: SITE_ORIGIN,
            creationDate: new Date(),
            fitToPage: this.isOtherDocument,
        });
        return new File([bytes], fileName, { type: 'application/pdf' });
    }

    /** Prefers a full resolution still; falls back to the video frame when unsupported or oriented differently. */
    async #captureRaw(stream: MediaStream, video: HTMLVideoElement): Promise<HTMLCanvasElement> {
        const { videoWidth, videoHeight } = video;
        const photo = await takeStillPhoto(this.#window, stream.getVideoTracks()[0]);
        try {
            if (photo && hasSameOrientation(videoWidth, videoHeight, photo.width, photo.height)) {
                return this.#imageHandlingService.captureCrop(photo, computePhotoCardCrop(videoWidth, videoHeight, photo.width, photo.height));
            }
            return this.#imageHandlingService.captureCrop(video, computeCardCrop(videoWidth, videoHeight));
        } finally {
            // Frees the full resolution photo straight away; only the crop is kept.
            photo?.close();
        }
    }

    /** The whole camera frame, as a full resolution still when possible. */
    async #captureFull(stream: MediaStream, video: HTMLVideoElement): Promise<ImageBitmap | HTMLCanvasElement> {
        const photo = await takeStillPhoto(this.#window, stream.getVideoTracks()[0]);
        if (photo) {
            return photo;
        }
        return this.#imageHandlingService.captureCrop(video, fullImageCrop(video.videoWidth, video.videoHeight));
    }

    #stopStream(side: Side): void {
        this.state[side].mediaStream?.getTracks().forEach((track) => track.stop());
        this.state[side].mediaStream = undefined;
    }

    #showPreview(side: Side): void {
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
    async #saveFile(file: File): Promise<void> {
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
        const { bytes, mimeType } = dataUrlToBytes(dataUrl);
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
