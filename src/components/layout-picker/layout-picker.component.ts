import { ChangeDetectionStrategy, Component, model } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { EID_LAYOUTS, EidLayoutId, IBZ_EID_URL } from '../../services/eid-presets';

/** Asks which eID layout the user has, with the IBZ specimens of front and back as examples. */
@Component({
    selector: 'vki-layout-picker',
    imports: [MatIconModule],
    templateUrl: './layout-picker.component.html',
    styleUrl: './layout-picker.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LayoutPickerComponent {
    readonly selected = model<EidLayoutId | undefined>(undefined);

    readonly layouts = EID_LAYOUTS;
    readonly ibzUrl = IBZ_EID_URL;
    readonly frontAlt = $localize`:@@layout.frontAlt:Voorbeeld voorkant`;
    readonly backAlt = $localize`:@@layout.backAlt:Voorbeeld achterkant`;
}
