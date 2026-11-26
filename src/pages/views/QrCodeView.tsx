/**
 * src/pages/views/QrCodeView.tsx — „QR-Code Feedback“: shows the QR code of the active interaction
 * (opened as #/ansicht/qr-code?record=<interaktion id>), question + explanation above it.
 * Live: polls every 10 s through useLiveRecords.
 */
import { useLiveRecords } from '@/hooks/useLiveRecords';
import { tx } from '@/i18n';
import { extractRecordId } from '@/services/livingAppsService';
import { FeedbackQr } from '@/components/widgets/JoinQr';
import { countOf } from '@/config/plan';

export default function QrCodeView() {
  const pinned = (new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('record') ?? '').replace(/["\\]/g, '');
  const interaktionen = useLiveRecords('interaktionen', { intervalMs: 10000, query: { filter: "r.v_aktiv == True and r.v_aktiv == True" } });
  const feedbacks = useLiveRecords('feedbacks', { intervalMs: 10000 });
  const rec = interaktionen.records.find(r => r.record_id === pinned) ?? null;
  const veranstaltungId = rec ? extractRecordId(rec.fields.veranstaltung) : null;
  const count = rec ? feedbacks.records.filter(f => extractRecordId(f.fields.interaktion) === rec.record_id).length : 0;
  const big = { fontSize: 'clamp(1.5rem, 2.8vh, 3rem)' } as const;
  const mid = { fontSize: 'clamp(1.25rem, 2.2vh, 2.25rem)' } as const;

  return (
    <main className="flex min-h-dvh flex-col items-center gap-6 bg-background p-8 text-center text-foreground">
      <div className="flex w-full items-center justify-between" style={mid}>
        <span className="font-semibold">{tx('QR-Code Feedback')}</span>
        <span className="flex items-center gap-3">
          {!interaktionen.stale && (
            <span className="inline-flex items-center gap-2 text-emerald-600">
              <span className="h-3 w-3 rounded-full bg-emerald-500" />{tx('Live')}
            </span>
          )}
          {rec && <span className="text-muted-foreground">{countOf('feedbacks', count, tx('Feedbacks'))}</span>}
        </span>
      </div>

      {!pinned && (
        <p data-view-no-record style={big}>{tx('Bitte über die Übersicht öffnen — diese Ansicht zeigt einen bestimmten Datensatz.')}</p>
      )}
      {pinned && !rec && !interaktionen.error && (
        <p className="text-muted-foreground" style={big}>{tx('Keine Interaktion aktiv')}</p>
      )}
      {rec && (
        <>
          <h1 className="max-w-5xl font-semibold" style={{ fontSize: 'clamp(2rem, 4.5vh, 4.5rem)' }}>{rec.fields.frage}</h1>
          {rec.fields.erlaeuterung && (
            <p className="max-w-4xl whitespace-pre-line text-muted-foreground" style={big}>{rec.fields.erlaeuterung}</p>
          )}
          <div className="flex flex-1 items-center justify-center">
            <FeedbackQr recordId={veranstaltungId} size="34vh" linkClassName="mt-4 break-all" />
          </div>
        </>
      )}
      {interaktionen.error && interaktionen.records.length === 0 && (
        <p role="alert" data-live-error className="text-destructive" style={big}>
          {interaktionen.unauthorized ? tx('Bitte melde dich an, um diese Ansicht zu sehen.') : tx('Die Daten konnten nicht geladen werden.')}
        </p>
      )}
    </main>
  );
}
