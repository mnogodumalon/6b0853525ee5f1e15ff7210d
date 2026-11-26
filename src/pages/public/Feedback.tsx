import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PublicShell } from '@/components/PublicShell';
import { Button } from '@/components/ui/button';
import { Bound } from '@/components/blocks/Bound';
import { FieldErrorSummary } from '@/components/blocks/FieldErrorSummary';
import { LoadProblem } from '@/components/blocks/LoadProblem';
import {
  loadPublicPagesConfig, prepareChallenge,
  type PublicPagesConfig, type PublicPageConfig,
} from '@/lib/publicClient';
import { createPublicPort } from '@/lib/journey/publicPort';
import {
  useStepForm, useJourneySubmit, useLiveList, useVisitorKey,
  newRecordKey, rememberSubmission, fieldRef, fieldText, freshRef,
} from '@/lib/journey';
import { tx } from '@/i18n';

const SLUG = 'feedback';

export default function Feedback() {
  const [cfg, setCfg] = useState<PublicPagesConfig | null>(null);
  const [page, setPage] = useState<PublicPageConfig | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPublicPagesConfig(SLUG)
      .then(c => {
        setCfg(c);
        setPage(c?.pages[SLUG] ?? null);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading || !cfg || !page) {
    return <PublicShell loading={loading} unavailable={!loading} />;
  }
  return <FeedbackPage cfg={cfg} page={page} />;
}

function FeedbackPage({ cfg, page }: { cfg: PublicPagesConfig; page: PublicPageConfig }) {
  const [params] = useSearchParams();
  const linkedId = params.get('veranstaltung');
  const port = useMemo(() => createPublicPort(cfg, page), [cfg, page]);
  const kuerzel = useVisitorKey({ length: 5 });
  const keyRef = useRef(newRecordKey());

  const events = useLiveList(port, 'veranstaltungen', { intervalMs: 0, enabled: !!linkedId });
  const live = useLiveList(port, 'interaktionen', { intervalMs: 20000, enabled: !!linkedId });

  const event = events.records.find(r => r.id === linkedId) ?? null;
  const active = live.records.find(r => fieldRef(r, 'veranstaltung') === linkedId) ?? null;
  const activeId = active?.id ?? null;

  const f = useStepForm('feedbacks', {
    fields: ['feedback_text'],
    required: { feedback_text: true },
    autoComplete: true,
  });

  const submit = useJourneySubmit(
    port,
    [{
      key: 'feedback',
      entity: 'feedbacks',
      form: f,
      primary: true,
      values: () => ({
        interaktion: activeId ?? '',
        kuerzel,
        feedback_kennung: keyRef.current,
      }),
    }],
    {
      draftKey: `feedback-${linkedId ?? 'none'}`,
      check: async () => {
        if (!activeId) return tx('Gerade ist keine Frage offen.');
        // the grant's list holds only the active question (scope), so finding it again IS "still active"
        const parent = await freshRef(port, 'interaktionen', activeId, 'veranstaltung');
        return parent === linkedId ? null : tx('Inzwischen ist eine andere Frage dran.');
      },
      onSuccess: result => {
        rememberSubmission('feedbacks', [result.primary.id], keyRef.current, { linkedId });
      },
    },
  );

  const createAppId = page.endpoints?.find(e => e.op === 'create')?.app_id;
  const warmed = useRef(false);
  const warm = () => {
    if (warmed.current || !createAppId) return;
    warmed.current = true;
    prepareChallenge(cfg, page, 'POST', `/apps/${createAppId}/records`);
  };

  const another = () => {
    keyRef.current = newRecordKey();
    submit.reset();
    f.reset();
  };

  if (!linkedId) {
    return (
      <PublicShell title={page.title}>
        <p>{tx('Bitte scanne den QR-Code zu deiner Veranstaltung noch einmal, dieser Link ist unvollständig.')}</p>
      </PublicShell>
    );
  }
  if ((!live.loaded && live.error) || (!events.loaded && events.error)) {
    return (
      <PublicShell title={page.title}>
        <LoadProblem onRetry={() => { void live.reload(); void events.reload(); }} />
      </PublicShell>
    );
  }
  if (!live.loaded || !events.loaded) {
    return <PublicShell loading />;
  }
  if (!event) {
    return (
      <PublicShell title={page.title}>
        <p>{tx('Dieser Link passt zu keiner Veranstaltung. Scanne bitte den QR-Code noch einmal.')}</p>
      </PublicShell>
    );
  }

  if (submit.result) {
    return (
      <PublicShell title={page.title}>
        <div data-journey-success="" className="space-y-4">
          <h2 className="text-lg font-semibold">{tx('Danke für dein Feedback!')}</h2>
          <p>
            {tx('Dein Kürzel für diese Veranstaltung:')}{' '}
            <strong className="font-mono text-lg tracking-widest">{kuerzel}</strong>
          </p>
          <p className="text-sm text-muted-foreground">{tx('Merke es dir — es steht bei jedem deiner Feedbacks.')}</p>
          <div className="flex flex-wrap gap-2">
            <Button data-journey-again="" onClick={another} className="min-h-11">
              {tx('Weiteres Feedback geben')}
            </Button>
            <Button asChild variant="outline" className="min-h-11">
              <Link to={`/public/abschlussbewertung?veranstaltung=${linkedId}`}>{tx('Zur Abschlussbewertung')}</Link>
            </Button>
          </div>
        </div>
      </PublicShell>
    );
  }

  return (
    <PublicShell title={fieldText(event, 'titel') || page.title}>
      {!active ? (
        <p>{tx('Gerade ist keine Frage offen. Diese Seite aktualisiert sich von selbst.')}</p>
      ) : (
        <form
          className="space-y-5"
          onFocus={warm}
          onSubmit={e => {
            e.preventDefault();
            if (f.validate()) void submit.run();
          }}
        >
          <div className="space-y-2">
            <h2 className="text-xl font-semibold whitespace-pre-line">{fieldText(active, 'frage')}</h2>
            {fieldText(active, 'erlaeuterung') && (
              <p className="text-muted-foreground whitespace-pre-line">{fieldText(active, 'erlaeuterung')}</p>
            )}
          </div>
          <Bound form={f} name="feedback_text" rows={5} />
          <FieldErrorSummary forms={[f]} />
          {submit.offline && (
            <p className="text-sm text-muted-foreground">{tx('Keine Verbindung — deine Eingabe ist gesichert und wird gesendet.')}</p>
          )}
          {submit.limited && (
            <p className="text-sm text-muted-foreground">{tx('Gerade viele Teilnehmende — wir senden gleich noch einmal.')}</p>
          )}
          {submit.error && !submit.offline && !submit.limited && (
            <p role="alert" className="text-sm text-destructive">{submit.error.message || tx('Das hat nicht geklappt.')}</p>
          )}
          <Button type="submit" disabled={submit.submitting} className="min-h-11 w-full sm:w-auto">
            {tx('Absenden')}
          </Button>
        </form>
      )}
    </PublicShell>
  );
}
