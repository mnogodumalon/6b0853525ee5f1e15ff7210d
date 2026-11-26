/**
 * widgets/JoinQr.tsx — the plan's public pages as BOUND QR codes and links.
 *
 * @since 2026-11-26 (a QR view asked for its page by an entity the page has no link to and
 *        read „noch nicht veröffentlicht“ over a published page)
 *
 * GENERATED FROM THE PLAN — one component and one hook per public page, already tied to
 * its page. Place it; never name an entity or a slug, never call PublicPageQr or
 * usePublicPageLink yourself for a page listed here:
 *   <FeedbackQr recordId={<id of the veranstaltungen record>} size="34vh" />   → #/public/feedback?…=<that record>
 *   <AbschlussbewertungQr recordId={<id of the veranstaltungen record>} size="34vh" />   → #/public/abschlussbewertung?…=<that record>
 * Every component takes the QR's own props (size, showLink, linkClassName …).
 */
import { PublicPageQr, usePublicPageLink, type PublicPageQrProps } from '@/components/widgets/PublicPageQr';

type QrProps = Omit<PublicPageQrProps, 'entity' | 'recordId' | 'page'>;
type ForRecord = QrProps & { recordId: string | null | undefined };

/** „feedback“ for ONE veranstaltungen record — Teilnehmende scannen den QR-Code und sehen ohne Anmeldung nur die gerade aktive Interaktion mit Frage und Erläuterung. Sie geben beliebig viele Feedbacks ab. Da */
export function FeedbackQr({ recordId, ...qr }: ForRecord) {
  return <PublicPageQr entity="veranstaltungen" recordId={recordId} page="feedback" {...qr} />;
}
export function useFeedbackLink(recordId: string | null | undefined) {
  return usePublicPageLink('veranstaltungen', recordId, 'feedback');
}

/** „abschlussbewertung“ for ONE veranstaltungen record — Am Ende des Abends beschreiben Teilnehmende, was besonders toll war und was verbessert werden kann, und formulieren möglichst ein Referenzstatement. Die E-Mail- */
export function AbschlussbewertungQr({ recordId, ...qr }: ForRecord) {
  return <PublicPageQr entity="veranstaltungen" recordId={recordId} page="abschlussbewertung" {...qr} />;
}
export function useAbschlussbewertungLink(recordId: string | null | undefined) {
  return usePublicPageLink('veranstaltungen', recordId, 'abschlussbewertung');
}
