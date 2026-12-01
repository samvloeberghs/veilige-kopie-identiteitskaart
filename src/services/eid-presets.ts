import { RedactionPreset } from './redaction';

/**
 * The three Belgian eID layouts in circulation, as shown by the National Register (IBZ):
 * https://www.ibz.rrn.fgov.be/nl/burger/identiteitsdocumenten/eid
 *
 * Preset areas are fractions of the card and were measured on the IBZ specimen images (src/assets/eid).
 * They assume the card fills the preview frame; every preset lands as a normal area the user can move,
 * resize or remove, and the preset button toggles it off again. To drop presets, return empty lists.
 */
export type EidLayoutId = 'euNew' | 'new' | 'old';
/** Any other document, with one side or with a front and back: no presets, the user blacks out whatever they want. */
export type OtherDocumentId = 'otherOneSide' | 'otherTwoSides';
export type DocumentTypeId = EidLayoutId | OtherDocumentId;

export interface OtherDocument {
    id: OtherDocumentId;
    label: string;
    description: string;
    /** Number of sides the user adds. */
    sides: 1 | 2;
}
export type CardSide = 'front' | 'back';

export interface EidLayout {
    id: EidLayoutId;
    label: string;
    /** How to recognise the layout on your own card. */
    description: string;
    /** Specimen images from IBZ. */
    images: Record<CardSide, string>;
    presets: Record<CardSide, RedactionPreset[]>;
    /** What is printed on each side: listed in the editor, so the user can decide what the requester really needs. */
    fields: Record<CardSide, string[]>;
}

export const IBZ_EID_URL = 'https://www.ibz.rrn.fgov.be/nl/burger/identiteitsdocumenten/eid';

/** Sources for the explainer. The data protection authority has a Dutch and a French site; Primabook is cited in Dutch. */
export const DPA_EID_URL = $localize`:@@redact.info.dpaUrl:https://www.gegevensbeschermingsautoriteit.be/burger/thema-s/elektronische-identiteitskaart-eid/praktische-toepassingen`;
export const PRIMABOOK_EID_COPY_URL = 'https://primabook.mi-is.be/nl/algemene-verordening-gegevensbescherming-avg/kopie-van-de-identiteitskaart';

const label = {
    photo: $localize`:@@redact.preset.photo:Foto`,
    ghostPhoto: $localize`:@@redact.preset.ghostPhoto:Kleine foto`,
    nationalNumber: $localize`:@@redact.preset.nationalNumber:Rijksregisternummer`,
    cardNumber: $localize`:@@redact.preset.cardNumber:Kaartnummer`,
    signature: $localize`:@@redact.preset.signature:Handtekening`,
    birthDate: $localize`:@@redact.preset.birthDate:Geboortedatum`,
    birthPlaceDate: $localize`:@@redact.preset.birthPlaceDate:Geboorteplaats en -datum`,
    barcode: $localize`:@@redact.preset.barcode:Barcode`,
    issue: $localize`:@@redact.preset.issue:Datum en plaats van afgifte`,
    mrz: $localize`:@@redact.preset.mrz:Machineleesbare zone`,
};

const field = {
    name: $localize`:@@eid.field.name:Naam`,
    givenNames: $localize`:@@eid.field.givenNames:Voornamen`,
    birthPlaceDate: $localize`:@@eid.field.birthPlaceDate:Geboorteplaats en -datum`,
    birthDate: $localize`:@@eid.field.birthDate:Geboortedatum`,
    sex: $localize`:@@eid.field.sex:Geslacht`,
    nationality: $localize`:@@eid.field.nationality:Nationaliteit`,
    nationalNumber: $localize`:@@eid.field.nationalNumber:Rijksregisternummer`,
    cardNumber: $localize`:@@eid.field.cardNumber:Kaartnummer`,
    validity: $localize`:@@eid.field.validity:Geldig van - tot`,
    expiry: $localize`:@@eid.field.expiry:Vervalt op`,
    signature: $localize`:@@eid.field.signature:Handtekening van de houder`,
    photoBirthDate: $localize`:@@eid.field.photoBirthDate:Foto & geboortedatum`,
    photo: $localize`:@@eid.field.photo:Foto`,
    barcode: $localize`:@@eid.field.barcode:Barcode`,
    issue: $localize`:@@eid.field.issue:Datum en plaats van afgifte`,
    issuePlaceAuthority: $localize`:@@eid.field.issuePlaceAuthority:Plaats van afgifte en handtekening van de overheid`,
    mrzDocument: $localize`:@@eid.field.mrzDocument:Kaarttype, land van uitgifte, kaartnummer`,
    mrzPerson: $localize`:@@eid.field.mrzPerson:Geboortedatum, geslacht, vervalt op, nationaliteit en rijksregisternummer`,
    mrzName: $localize`:@@eid.field.mrzName:Naam, voornamen`,
};

/** The new layout, with or without EU flag, places everything the same way. */
const NEW_PRESETS: Record<CardSide, RedactionPreset[]> = {
    front: [
        { id: 'photo', label: label.photo, area: { x: 0.035, y: 0.345, width: 0.31, height: 0.61 } },
        { id: 'nationalNumber', label: label.nationalNumber, area: { x: 0.365, y: 0.475, width: 0.435, height: 0.1 } },
        { id: 'cardNumber', label: label.cardNumber, area: { x: 0.365, y: 0.58, width: 0.235, height: 0.1 } },
        { id: 'birthDate', label: label.birthDate, area: { x: 0.755, y: 0.34, width: 0.195, height: 0.13 } },
        { id: 'signature', label: label.signature, area: { x: 0.46, y: 0.81, width: 0.21, height: 0.135 } },
    ],
    back: [
        { id: 'ghostPhoto', label: label.ghostPhoto, area: { x: 0.31, y: 0.17, width: 0.17, height: 0.33 } },
        { id: 'issue', label: label.issue, area: { x: 0.295, y: 0.045, width: 0.595, height: 0.12 } },
        { id: 'barcode', label: label.barcode, area: { x: 0.12, y: 0.05, width: 0.13, height: 0.21 } },
        { id: 'mrz', label: label.mrz, area: { x: 0.04, y: 0.655, width: 0.92, height: 0.24 } },
    ],
};

const NEW_FIELDS: Record<CardSide, string[]> = {
    front: [
        field.name, field.givenNames, field.sex, field.nationality, field.birthDate,
        field.nationalNumber, field.cardNumber, field.expiry, field.signature, field.photo,
    ],
    back: [field.barcode, field.issue, field.photo, field.mrzDocument, field.mrzPerson, field.mrzName],
};

export const EID_LAYOUTS: readonly EidLayout[] = [
    {
        id: 'euNew',
        label: $localize`:@@eid.layout.euNew:Nieuwe lay-out EU`,
        description: $localize`:@@eid.layout.euNew.description:Europese vlag met "BE" rechtsboven op de voorkant, foto links.`,
        images: { front: 'assets/eid/eu-front.jpg', back: 'assets/eid/eu-back.jpg' },
        presets: NEW_PRESETS,
        fields: NEW_FIELDS,
    },
    {
        id: 'new',
        label: $localize`:@@eid.layout.new:Nieuwe lay-out`,
        description: $localize`:@@eid.layout.new.description:Uitgereikt sinds 14 januari 2020: foto links, chip op de achterkant, geen Europese vlag.`,
        images: { front: 'assets/eid/new-front.jpg', back: 'assets/eid/new-back.jpg' },
        presets: NEW_PRESETS,
        fields: NEW_FIELDS,
    },
    {
        id: 'old',
        label: $localize`:@@eid.layout.old:Oude lay-out`,
        description: $localize`:@@eid.layout.old.description:Uitgereikt vóór 14 januari 2020: foto rechts, chip op de voorkant.`,
        images: { front: 'assets/eid/old-front.jpg', back: 'assets/eid/old-back.jpg' },
        presets: {
            front: [
                { id: 'photo', label: label.photo, area: { x: 0.715, y: 0.455, width: 0.245, height: 0.52 } },
                { id: 'ghostPhoto', label: label.ghostPhoto, area: { x: 0.44, y: 0.6, width: 0.185, height: 0.24 } },
                { id: 'cardNumber', label: label.cardNumber, area: { x: 0.285, y: 0.53, width: 0.215, height: 0.1 } },
                { id: 'birthPlaceDate', label: label.birthPlaceDate, area: { x: 0.285, y: 0.305, width: 0.5, height: 0.105 } },
                { id: 'signature', label: label.signature, area: { x: 0.025, y: 0.785, width: 0.285, height: 0.19 } },
            ],
            back: [
                { id: 'nationalNumber', label: label.nationalNumber, area: { x: 0.045, y: 0.045, width: 0.45, height: 0.135 } },
                { id: 'barcode', label: label.barcode, area: { x: 0.52, y: 0.045, width: 0.445, height: 0.13 } },
                { id: 'mrz', label: label.mrz, area: { x: 0.04, y: 0.655, width: 0.92, height: 0.245 } },
            ],
        },
        fields: {
            front: [
                field.name, field.givenNames, field.birthPlaceDate, field.sex, field.nationality,
                field.cardNumber, field.validity, field.signature, field.photoBirthDate, field.photo,
            ],
            back: [field.nationalNumber, field.issuePlaceAuthority, field.barcode, field.mrzDocument, field.mrzPerson, field.mrzName],
        },
    },
];

export const OTHER_DOCUMENTS: readonly OtherDocument[] = [
    {
        id: 'otherTwoSides',
        label: $localize`:@@document.otherTwoSides:Ander document met voor- en achterkant`,
        description: $localize`:@@document.otherTwoSides.description:Bijvoorbeeld een rijbewijs of verblijfskaart. Je voegt twee afbeeldingen toe en maakt zelf zwart wat je wil.`,
        sides: 2,
    },
    {
        id: 'otherOneSide',
        label: $localize`:@@document.otherOneSide:Ander document met één kant`,
        description: $localize`:@@document.otherOneSide.description:Bijvoorbeeld een paspoortpagina of een attest. Je voegt één afbeelding toe en maakt zelf zwart wat je wil.`,
        sides: 1,
    },
];

export function findOtherDocument(id: DocumentTypeId | undefined): OtherDocument | undefined {
    return OTHER_DOCUMENTS.find((document) => document.id === id);
}

export function findEidLayout(id: DocumentTypeId | undefined): EidLayout | undefined {
    return EID_LAYOUTS.find((layout) => layout.id === id);
}
