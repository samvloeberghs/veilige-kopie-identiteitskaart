import { ChangeDetectionStrategy, Component, model } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { DocumentTypeId, EID_LAYOUTS, IBZ_EID_URL, OTHER_DOCUMENTS } from '../../services/eid-presets';

/** Asks which eID layout the user has (with the IBZ specimens as examples), or another document with one or two sides. */
@Component({
    selector: 'vki-layout-picker',
    imports: [MatIconModule],
    templateUrl: './layout-picker.component.html',
    styleUrl: './layout-picker.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LayoutPickerComponent {
    readonly selected = model<DocumentTypeId | undefined>(undefined);

    readonly layouts = EID_LAYOUTS;
    readonly otherDocuments = OTHER_DOCUMENTS;
    readonly ibzUrl = IBZ_EID_URL;
    readonly frontAlt = $localize`:@@layout.frontAlt:Voorbeeld voorkant`;
    readonly backAlt = $localize`:@@layout.backAlt:Voorbeeld achterkant`;
}
