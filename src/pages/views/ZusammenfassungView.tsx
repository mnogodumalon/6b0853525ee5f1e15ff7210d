/**
 * src/pages/views/ZusammenfassungView.tsx — „Zusammenfassung“: the merged text of one interaction,
 * full screen (opened as #/ansicht/zusammenfassung?record=<zusammenfassung id>).
 * Question + explanation above; text field (Vorprompt, Feedbacks mit Kürzel, Endprompt) and KI answer
 * are edited here and save themselves. Loads once (static).
 */
import { useLiveRecords } from '@/hooks/useLiveRecords';
import { tx } from '@/i18n';
import { LivingAppsService, extractRecordId } from '@/services/livingAppsService';
import { ViewTextEditor } from '@/components/blocks/ViewTextEditor';

export default function ZusammenfassungView() {
  const pinned = (new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('record') ?? '').replace(/["\\]/g, '');
  const interaktionen = useLiveRecords('interaktionen', { intervalMs: 0 });
  const feedbacks = useLiveRecords('feedbacks', { intervalMs: 0 });
  const zusammenfassungen = useLiveRecords('zusammenfassungen', { intervalMs: 0 });
  // the record both editors write to — the one `?record=` names, never the first row (EF-30)
  const edit = zusammenfassungen.records.find(r => r.record_id === pinned) ?? null;
  const interaktionId = edit ? extractRecordId(edit.fields.interaktion) : null;
  const interaktion = interaktionen.records.find(r => r.record_id === interaktionId) ?? null;
  const big = { fontSize: 'clamp(1.5rem, 2.8vh, 3rem)' } as const;
  const mid = { fontSize: 'clamp(1.25rem, 2.2vh, 2.25rem)' } as const;
  const sources = [interaktionen, feedbacks, zusammenfassungen];
  const loaded = sources.every(x => !x.loading);

  const parts = (): string[] | null => {
    if (!loaded || !interaktion) return null;
    const lines = feedbacks.records
      .filter(f => extractRecordId(f.fields.interaktion) === interaktion.record_id)
      .slice()
      .sort((a, b) => a.createdat.localeCompare(b.createdat))
      .map(f => `${f.fields.kuerzel ?? '?'}: ${(f.fields.feedback_text ?? '').trim()}`);
    return [interaktion.fields.vorprompt?.trim(), ...lines, interaktion.fields.endprompt?.trim()]
      .filter((p): p is string => !!p);
  };
  const compose = (): string | null => parts()?.join('\n\n') ?? null;
  // a stored text that holds none of its sources was never composed (a placeholder) — the editor merges it once
  const stored = String((edit?.fields as Record<string, unknown> | undefined)?.['zusammenfassung_text'] ?? '');
  const sourceParts = parts();
  const neverComposed = !!sourceParts && sourceParts.length > 0 && !sourceParts.some(p => stored.includes(p));

  return (
    <main className="min-h-dvh space-y-6 bg-background p-8 text-foreground">
      {!pinned && (
        <p data-view-no-record style={big}>{tx('Bitte über die Übersicht öffnen — diese Ansicht zeigt einen bestimmten Datensatz.')}</p>
      )}
      {pinned && loaded && !edit && !sources.some(x => x.error) && (
        <p className="text-muted-foreground" style={big}>{tx('Diese Zusammenfassung wurde nicht gefunden.')}</p>
      )}
      {interaktion && (
        <header className="space-y-2">
          <h1 className="font-semibold" style={{ fontSize: 'clamp(2rem, 4.5vh, 4.5rem)' }}>{interaktion.fields.frage}</h1>
          {interaktion.fields.erlaeuterung && (
            <p className="whitespace-pre-line text-muted-foreground" style={big}>{interaktion.fields.erlaeuterung}</p>
          )}
        </header>
      )}
      {edit && (
        <section className="space-y-2">
          <h2 className="font-semibold" style={mid}>{tx('Zusammenfassung')}</h2>
          <ViewTextEditor
            field="zusammenfassung_text"
            recordId={edit.record_id}
            minHeight="35vh"
            value={neverComposed ? '' : stored}
            save={async text => {
              await LivingAppsService.updateZusammenfassungenEntry(edit.record_id, { zusammenfassung_text: text });
              zusammenfassungen.apply(edit.record_id, { zusammenfassung_text: text });
            }}
            compose={compose}
            blocked={sources.some(x => x.error) ? tx('Die Daten konnten nicht geladen werden — es wird nichts zusammengeführt oder gespeichert.') : null}
          />
        </section>
      )}
      {edit && (
        <section className="space-y-2">
          <h2 className="font-semibold" style={mid}>{tx('Antwort der KI')}</h2>
          <ViewTextEditor
            field="ki_antwort"
            recordId={edit.record_id}
            minHeight="35vh"
            value={String((edit.fields as Record<string, unknown>)['ki_antwort'] ?? '')}
            save={async text => {
              await LivingAppsService.updateZusammenfassungenEntry(edit.record_id, { ki_antwort: text });
              zusammenfassungen.apply(edit.record_id, { ki_antwort: text });
            }}
          />
        </section>
      )}
      {sources.map((x, i) => x.error && x.records.length === 0 && (
        <p key={i} role="alert" data-live-error className="text-destructive" style={big}>
          {x.unauthorized ? tx('Bitte melde dich an, um diese Ansicht zu sehen.') : tx('Die Daten konnten nicht geladen werden.')}
        </p>
      ))}
    </main>
  );
}
