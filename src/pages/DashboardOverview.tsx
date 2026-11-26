import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { IconPlus, IconQrcode, IconSparkles, IconPencil, IconMessageCircle, IconCircleCheck } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import type { Interaktionen } from '@/types/app';
import { LivingAppsService, extractRecordId } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { useClock, gruss, namen, undoToast } from '@/lib/polish';
import { tx, appLabel, dateFnsLocale } from '@/i18n';
import { countOf, viewHref } from '@/config/plan';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import { Button } from '@/components/ui/button';
import { AbschlussbewertungQr } from '@/components/widgets/JoinQr';

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const {
    veranstaltungen, interaktionen, feedbacks, zusammenfassungen, abschlussbewertungen,
    setInteraktionen, fetchAll,
  } = data;
  const clock = useClock();

  // Aktivieren is the only direct write of this page that the footer also offers (one helper, two surfaces)
  const activate = (i: Interaktionen): string | void => {
    if (i.fields.aktiv) return;
    const evId = extractRecordId(i.fields.veranstaltung);
    const before = interaktionen.filter(r => extractRecordId(r.fields.veranstaltung) === evId && (r.fields.aktiv || r.record_id === i.record_id));
    const snapshot = new Map(before.map(r => [r.record_id, !!r.fields.aktiv]));
    const apply = (state: (r: Interaktionen) => boolean | undefined) =>
      setInteraktionen(prev => prev.map(r => snapshot.has(r.record_id) ? { ...r, fields: { ...r.fields, aktiv: state(r) } } : r));
    apply(r => r.record_id === i.record_id);
    const others = before.filter(r => r.record_id !== i.record_id && r.fields.aktiv);
    void Promise.all([
      LivingAppsService.updateInteraktionenEntry(i.record_id, { aktiv: true }),
      ...others.map(r => LivingAppsService.updateInteraktionenEntry(r.record_id, { aktiv: false })),
    ]).catch(() => { void fetchAll(); });
    undoToast(tx`„${i.fields.frage ?? ''}“ ist jetzt aktiv`, () => {
      apply(r => snapshot.get(r.record_id));
      void Promise.all(before.map(r => LivingAppsService.updateInteraktionenEntry(r.record_id, { aktiv: snapshot.get(r.record_id) ?? false })))
        .catch(() => { void fetchAll(); });
    });
  };

  const crud = useEntityCrud(data, {
    footer: (top) => top.type === 'interaktionen' && !top.record.fields.aktiv
      ? { label: tx('Aktiv setzen'), onClick: () => activate(top.record) }
      : undefined,
  });

  const [picked, setPicked] = useState<string | null>(null);

  const sortedEvents = useMemo(
    () => veranstaltungen.slice().sort((a, b) => (b.fields.datum ?? '').localeCompare(a.fields.datum ?? '')),
    [veranstaltungen],
  );
  const todayKey = format(clock, 'yyyy-MM-dd');
  const defaultEvent = useMemo(() => {
    const withActive = interaktionen.find(i => i.fields.aktiv);
    if (withActive) return extractRecordId(withActive.fields.veranstaltung);
    const upcoming = sortedEvents.filter(v => (v.fields.datum ?? '').slice(0, 10) >= todayKey).pop();
    return (upcoming ?? sortedEvents[0])?.record_id ?? null;
  }, [interaktionen, sortedEvents, todayKey]);
  const selId = picked && sortedEvents.some(v => v.record_id === picked) ? picked : defaultEvent;
  const selEvent = sortedEvents.find(v => v.record_id === selId) ?? null;

  const steps = useMemo(
    () => interaktionen
      .filter(i => extractRecordId(i.fields.veranstaltung) === selId)
      .sort((a, b) => (a.fields.reihenfolge ?? 0) - (b.fields.reihenfolge ?? 0)),
    [interaktionen, selId],
  );
  const feedbackCount = (id: string) => feedbacks.filter(f => extractRecordId(f.fields.interaktion) === id).length;
  const latestSummary = (id: string) => zusammenfassungen
    .filter(z => extractRecordId(z.fields.interaktion) === id)
    .sort((a, b) => (b.createdat ?? '').localeCompare(a.createdat ?? ''))[0];
  const nameOfInteraktion = (id: string | null) => interaktionen.find(i => i.record_id === id)?.fields.frage ?? '';

  const activeStep = steps.find(i => i.fields.aktiv);
  const openSummaries = zusammenfassungen.filter(z => !(z.fields.ki_antwort ?? '').trim()
    && interaktionen.some(i => i.record_id === extractRecordId(z.fields.interaktion) && extractRecordId(i.fields.veranstaltung) === selId));
  const bewertungen = abschlussbewertungen.filter(b => extractRecordId(b.fields.veranstaltung) === selId);
  const consents = bewertungen.filter(b => b.fields.einwilligung && b.fields.email).length;

  const contextLine = !selEvent
    ? tx('Lege deine erste Veranstaltung an, dann kannst du Interaktionen vorbereiten.')
    : activeStep
      ? tx`Bei „${selEvent.fields.titel ?? ''}“ läuft gerade: ${activeStep.fields.frage ?? ''} — ${countOf('feedbacks', feedbackCount(activeStep.record_id), appLabel('feedbacks'))} bisher.`
      : steps.length > 0
        ? tx`Bei „${selEvent.fields.titel ?? ''}“ ist noch nichts aktiv — starte mit „${steps[0].fields.frage ?? ''}“.`
        : tx`Bei „${selEvent.fields.titel ?? ''}“ gibt es noch keine Interaktion — bereite die erste vor.`;

  const openView = (route: string, id: string) => window.open(viewHref(route, id), '_blank', 'noopener');

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="text-sm text-muted-foreground">{contextLine}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {crud.veranstaltungen.canWrite && (
            <Button variant="outline" onClick={() => crud.veranstaltungen.openCreate({})}>
              <IconPlus size={16} className="shrink-0" />{tx('Neue Veranstaltung')}
            </Button>
          )}
          {crud.interaktionen.canWrite && selEvent && (
            <Button onClick={() => crud.interaktionen.openCreate({ veranstaltung: selEvent.record_id, reihenfolge: steps.length + 1 })}>
              <IconPlus size={16} className="shrink-0" />{tx('Neue Interaktion')}
            </Button>
          )}
        </div>
      </header>

      <DashboardGrid
        variant="split"
        kpis={selEvent ? (
          <StatStrip>
            <StatStripItem
              title={tx('Feedbacks aktive Interaktion')}
              value={activeStep ? feedbackCount(activeStep.record_id) : 0}
              tone={activeStep ? 'primary' : 'default'}
              icon={<IconMessageCircle size={16} />}
            />
            <StatStripItem
              title={tx('KI-Antwort fehlt')}
              value={openSummaries.length}
              tone={openSummaries.length > 0 ? 'warning' : 'default'}
              icon={<IconSparkles size={16} />}
            />
            <StatStripItem
              title={tx('Mit Einwilligung')}
              value={`${consents}/${bewertungen.length}`}
              icon={<IconCircleCheck size={16} />}
            />
          </StatStrip>
        ) : undefined}
        primary={
          // widget-rejected: KanbanWidget (steps are an ordered run per event, not a status pipeline) — no other widget covers it
          <section className="space-y-4 overflow-hidden rounded-2xl border bg-card p-4 shadow-sm">
            <div className="flex flex-wrap gap-2">
              {sortedEvents.map(v => (
                <Button
                  key={v.record_id}
                  size="sm"
                  variant={v.record_id === selId ? 'default' : 'outline'}
                  onClick={() => setPicked(v.record_id)}
                  className="max-w-full"
                >
                  <span className="truncate">{v.fields.titel}</span>
                  {v.fields.datum && <span className="ml-1 shrink-0 opacity-70">{formatDate(v.fields.datum)}</span>}
                </Button>
              ))}
            </div>
            <h2 className="text-lg font-semibold">{tx('Interaktionen in Reihenfolge')}</h2>
            {steps.length === 0 && (
              <p className="text-sm text-muted-foreground">{tx('Noch keine Interaktion für diese Veranstaltung.')}</p>
            )}
            <ol className="space-y-3">
              {steps.map(i => {
                const n = feedbackCount(i.record_id);
                const sum = latestSummary(i.record_id);
                const active = !!i.fields.aktiv;
                return (
                  <li
                    key={i.record_id}
                    className={`rounded-xl border p-3 ${active ? 'border-primary bg-primary/5' : 'bg-background'}`}
                  >
                    <div className="flex flex-wrap items-start gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold">
                        {i.fields.reihenfolge ?? '–'}
                      </span>
                      <button
                        type="button"
                        className="min-w-0 flex-1 text-left"
                        onClick={() => crud.interaktionen.openDetail(i)}
                      >
                        <div className="line-clamp-2 font-medium">{i.fields.frage}</div>
                        <div className="text-sm text-muted-foreground">
                          {active && <span className="font-medium text-primary">{tx('Aktiv')} · </span>}
                          {countOf('feedbacks', n, appLabel('feedbacks'))}
                          {sum && <> · {tx('Zusammenfassung vom')} {formatDate(sum.fields.erstellt_am ?? sum.createdat)}</>}
                        </div>
                      </button>
                      <div className="flex flex-wrap gap-2">
                        <Button asChild size="sm" variant={active ? 'outline' : 'default'}>
                          <a href={viewHref('qr-code', i.record_id)} target="_blank" rel="noopener" onClick={() => activate(i)}>
                            <IconQrcode size={16} className="shrink-0" />
                            {active ? tx('QR-Code zeigen') : tx('Aktivieren')}
                          </a>
                        </Button>
                        <Button asChild size="sm" variant="outline">
                          {sum ? (
                            <a href={`#/ansicht/zusammenfassung?record=${sum.record_id}`} target="_blank" rel="noopener">
                              <IconSparkles size={16} className="shrink-0" />{tx('Zusammenfassen')}
                            </a>
                          ) : (
                            <a href="#/intents/interaktion-zusammenfassen">
                              <IconSparkles size={16} className="shrink-0" />{tx('Zusammenfassen')}
                            </a>
                          )}
                        </Button>
                        {crud.interaktionen.canWrite && (
                          <Button size="sm" variant="ghost" aria-label={tx('Bearbeiten')} onClick={() => crud.interaktionen.openEdit(i)}>
                            <IconPencil size={16} />
                          </Button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        }
        aside={
          <>
            <WorkList
              title={tx('Antwort der KI einfügen')}
              items={openSummaries.map(z => ({
                id: z.record_id,
                title: nameOfInteraktion(extractRecordId(z.fields.interaktion)),
                secondLine: <span className="text-muted-foreground">{tx('Antwort fehlt')}</span>,
                action: { label: tx('Öffnen'), onClick: () => openView('zusammenfassung', z.record_id) },
              }))}
              onItemClick={id => { const z = zusammenfassungen.find(r => r.record_id === id); if (z) crud.zusammenfassungen.openDetail(z); }}
              empty={{ text: tx('Alle Zusammenfassungen haben eine KI-Antwort.') }}
            />
            <WorkList
              title={tx('Abschlussbewertungen')}
              items={bewertungen.map(b => ({
                id: b.record_id,
                title: b.fields.kuerzel ?? '—',
                secondLine: <span className="text-muted-foreground line-clamp-1">{b.fields.referenzstatement || b.fields.besonders_toll || ''}</span>,
              }))}
              onItemClick={id => { const b = abschlussbewertungen.find(r => r.record_id === id); if (b) crud.abschlussbewertungen.openDetail(b); }}
              empty={{ text: tx('Noch keine Abschlussbewertung — zeig den QR-Code am Ende des Abends.') }}
            />
            {selEvent && (
              <section className="space-y-2 overflow-hidden rounded-2xl border bg-card p-4 text-center shadow-sm">
                <h2 className="text-sm font-semibold">{tx('QR-Code für die Abschlussbewertung')}</h2>
                <div className="flex justify-center">
                  <AbschlussbewertungQr recordId={selEvent.record_id} size={140} />
                </div>
              </section>
            )}
          </>
        }
      />
      {crud.surfaces}
    </div>
  );
}

// namen/dateFnsLocale kept available for context lines
void namen; void dateFnsLocale;
