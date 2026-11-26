import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PublicShell } from '@/components/PublicShell';
import { Button } from '@/components/ui/button';
import { Bound } from '@/components/blocks/Bound';
import { FieldErrorSummary } from '@/components/blocks/FieldErrorSummary';
import { LoadProblem } from '@/components/blocks/LoadProblem';
import {
  loadPublicPagesConfig, prepareChallenge, PageUnavailableError,
  type PublicPagesConfig, type PublicPageConfig,
} from '@/lib/publicClient';
import { createPublicPort } from '@/lib/journey/publicPort';
import {
  useStepForm, useJourneySubmit, useLiveList, useVisitorKey, fieldText,
  type JourneyPort,
} from '@/lib/journey';
import { tx } from '@/i18n';

const SLUG = 'abschlussbewertung';

export default function Abschlussbewertung() {
  const [cfg, setCfg] = useState<PublicPagesConfig | null>(null);
  const [page, setPage] = useState<PublicPageConfig | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPublicPagesConfig(SLUG)
      .then(c => {
        setCfg(c);
        setPage(c?.pages[SLUG] ?? null);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !cfg || !page) {
    return <PublicShell loading={loading} unavailable={!loading} />;
  }
  return <Content cfg={cfg} page={page} />;
}

function Content({ cfg, page }: { cfg: PublicPagesConfig; page: PublicPageConfig }) {
  const [params] = useSearchParams();
  const veranstaltungId = params.get('veranstaltung');
  const port: JourneyPort = useMemo(() => createPublicPort(cfg, page), [cfg, page]);
  const live = useLiveList(port, 'veranstaltungen', { intervalMs: 0, enabled: !!veranstaltungId });
  const kuerzel = useVisitorKey();

  const f = useStepForm('abschlussbewertungen', {
    fields: ['besonders_toll', 'verbesserungen', 'referenzstatement', 'email', 'einwilligung'],
    autoComplete: true,
  });
  const submit = useJourneySubmit(
    port,
    [{ key: 'bewertung', entity: 'abschlussbewertungen', form: f, primary: true, values: () => ({ kuerzel }) }],
    { draftKey: `abschlussbewertung-${veranstaltungId ?? 'none'}` },
  );

  const invalidText = tx('Dieser Link ist nicht mehr gültig. Bitte den aktuellen Link oder QR-Code verwenden.');
  const title = tx('Deine Abschlussbewertung');

  if (!veranstaltungId) {
    return (
      <PublicShell title={title}>
        <p className="text-muted-foreground">
          {tx('Bitte öffne diese Seite über den Link oder QR-Code deiner Veranstaltung.')}
        </p>
      </PublicShell>
    );
  }
  if (live.error instanceof PageUnavailableError) {
    return (
      <PublicShell title={title}>
        <p data-link-invalid="">{invalidText}</p>
      </PublicShell>
    );
  }
  if (!live.loaded) {
    if (live.error) {
      return (
        <PublicShell title={title}>
          <LoadProblem onRetry={live.reload} />
        </PublicShell>
      );
    }
    return <PublicShell loading />;
  }
  const veranstaltung = live.records.find(r => r.id === veranstaltungId);
  if (!veranstaltung) {
    return (
      <PublicShell title={title}>
        <p data-link-invalid="">{invalidText}</p>
      </PublicShell>
    );
  }

  const name = fieldText(veranstaltung, 'titel');
  const meta = [fieldText(veranstaltung, 'datum'), fieldText(veranstaltung, 'ort')].filter(Boolean).join(' · ');
  const noConsent = String(f.get('email') ?? '').trim() !== '' && f.get('einwilligung') !== true;

  if (submit.result) {
    return (
      <PublicShell title={title}>
        <div className="space-y-4" data-journey-success="">
          <h2 className="text-lg font-medium">{tx('Danke für deine Bewertung!')}</h2>
          <p className="text-muted-foreground">
            {tx('Dein Feedback zu dieser Veranstaltung ist angekommen.')}
          </p>
          <p className="text-sm">
            {tx('Dein Kürzel')}: <span className="font-mono font-medium">{kuerzel}</span>
          </p>
          <Button asChild className="min-h-11">
            <Link to={`/public/feedback?veranstaltung=${veranstaltungId}`}>
              {tx('Zum Feedback zur aktuellen Interaktion')}
            </Link>
          </Button>
        </div>
      </PublicShell>
    );
  }

  return (
    <PublicShell title={title} description={meta ? `${name} — ${meta}` : name}>
      <form
        className="space-y-5"
        onFocus={() => prepareChallenge(cfg, page, 'POST', `/apps/${page.endpoints?.find(e => e.op === 'create')?.app_id ?? ''}/records`)}
        onSubmit={e => {
          e.preventDefault();
          if (f.validate()) void submit.run();
        }}
      >
        <Bound form={f} name="besonders_toll" rows={4} />
        <Bound form={f} name="verbesserungen" rows={4} />
        <Bound form={f} name="referenzstatement" rows={3}
          hint={tx('Ein Satz, den wir als Empfehlung zitieren dürfen.')} />
        <Bound form={f} name="email" hint={tx('Freiwillig — nur mit deiner Einwilligung.')} />
        <div className="space-y-1">
          <Bound form={f} name="einwilligung" />
          {noConsent && (
            <p className="text-sm text-muted-foreground">
              {tx('Ohne Häkchen speichern wir deine E-Mail nicht.')}
            </p>
          )}
        </div>
        <FieldErrorSummary forms={[f]} />
        {submit.offline && (
          <p className="text-sm text-muted-foreground">
            {tx('Keine Verbindung — deine Eingaben sind gesichert.')}
          </p>
        )}
        {submit.error && !submit.offline && (
          <p className="text-sm text-destructive">{tx('Das Senden hat nicht geklappt. Bitte versuche es noch einmal.')}</p>
        )}
        <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={submit.submitting}>
          {tx('Bewertung absenden')}
        </Button>
      </form>
    </PublicShell>
  );
}
