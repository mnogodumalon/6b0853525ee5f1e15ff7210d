/**
 * Interaktion aktivieren — 3-Schritt-Wizard.
 * Steps: 1) Veranstaltung wählen → 2) Noch nicht aktive Interaktion wählen → 3) Aktivieren & QR-Code im eigenen Tab öffnen.
 * Reads: veranstaltungen, interaktionen. Writes: interaktionen (update, aktiv = true — via useInteraktionAktivierenFlow).
 * Composes: IntentWizardShell, EntitySelectStep, StepNav, SummaryStep, SuccessStep.
 * Opens the beamer view `#/ansicht/qr-code?record=<id>` in a new tab after success.
 */
import { useEffect, useRef, useState } from 'react';
import { IconQrcode } from '@tabler/icons-react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldNumber, fieldDate, fieldRef, useLiveList } from '@/lib/journey';
import { useInteraktionAktivierenFlow } from '@/lib/journey/flows/InteraktionAktivieren';
import { formatDate } from '@/lib/formatters';
import { tx } from '@/i18n';

function qrUrl(interaktionId: string): string {
  return `${window.location.origin}${window.location.pathname}#/ansicht/qr-code?record=${interaktionId}`;
}

function openInNewTab(url: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export default function InteraktionAktivierenPage() {
  const [step, setStep] = useState(1);
  const [veranstaltungId, setVeranstaltungId] = useState<string | null>(null);
  const [veranstaltungName, setVeranstaltungName] = useState('');
  const opened = useRef<string | null>(null);

  const flow = useInteraktionAktivierenFlow({
    steps: { interaktionen: 2 },
    items: {
      interaktionen: r => ({
        id: r.id,
        title: fieldText(r, 'frage'),
        subtitle: fieldText(r, 'erlaeuterung') || tx`Reihenfolge ${fieldNumber(r, 'reihenfolge') ?? '–'}`,
      }),
    },
    where: {
      interaktionen: r => veranstaltungId === null || fieldRef(r, 'veranstaltung') === veranstaltungId,
    },
  });

  const events = useLiveList(flow.port, 'veranstaltungen', { intervalMs: 0 });
  const eventItems = events.records.map(v => {
    const datum = fieldDate(v, 'datum');
    return {
      id: v.id,
      title: fieldText(v, 'titel'),
      subtitle: [datum ? formatDate(datum) : '', fieldText(v, 'ort')].filter(Boolean).join(' · ') || undefined,
    };
  });

  const resultId = flow.submit.result?.primary.id ?? null;
  useEffect(() => {
    if (!resultId || opened.current === resultId) return;
    opened.current = resultId;
    openInNewTab(qrUrl(resultId));
  }, [resultId]);

  const pickEvent = (id: string) => {
    if (id !== veranstaltungId) flow.reset();
    setVeranstaltungId(id);
    setVeranstaltungName(eventItems.find(e => e.id === id)?.title ?? '');
    setStep(2);
  };

  return (
    <IntentWizardShell
      title={tx('Interaktion aktivieren')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{ description: tx('Eine vorbereitete Interaktion live schalten und den QR-Code zeigen.'), needs: [tx('Die Veranstaltung'), tx('Eine vorbereitete Interaktion')] }}
    >
      <WizardStep label={tx('Veranstaltung')} description={tx('Für welche Veranstaltung willst du eine Interaktion starten?')}>
        <EntitySelectStep
          items={eventItems}
          loading={events.loading && !events.loaded}
          error={events.error ? events.error.message : null}
          create={false}
          selectedId={veranstaltungId}
          onSelect={pickEvent}
          searchPlaceholder={tx('Veranstaltung suchen …')}
          emptyText={tx('Es gibt noch keine Veranstaltung.')}
        />
      </WizardStep>

      <WizardStep label={tx('Interaktion')} description={tx('Welche noch nicht aktive Interaktion soll jetzt starten?')}>
        {veranstaltungId && <p className="mb-3 text-sm text-muted-foreground">{tx`Veranstaltung: ${veranstaltungName}`}</p>}
        <EntitySelectStep
          {...flow.picks.interaktionen.select}
          {...flow.pick('interaktionen')}
          searchPlaceholder={tx('Frage suchen …')}
          emptyText={tx('Diese Veranstaltung hat keine weitere Interaktion, die noch nicht aktiv ist.')}
        />
        <StepNav onBack={() => setStep(1)} onNext={() => flow.validateStep(2)} nextStepLabel={tx('Prüfen')} />
      </WizardStep>

      <WizardStep label={tx('Aktivieren')} description={tx('Prüfe die Auswahl — danach öffnet sich der QR-Code in einem neuen Tab.')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            confirmLabel={tx('Aktivieren und QR-Code öffnen')}
            items={veranstaltungId ? [{ key: 'veranstaltung', label: tx('Veranstaltung'), value: veranstaltungName, step: 1 }] : []}
            whatHappensNext={tx('Die Interaktion wird aktiv, der QR-Code zum Feedback öffnet sich bildschirmfüllend in einem eigenen Tab.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          undo={flow.undo}
          verb="updated"
          title={tx('Interaktion aktiviert')}
          actions={{ copy: false, print: false }}
          whatHappensNext={tx('Wurde der Tab blockiert, öffne den QR-Code mit dem ersten Button.')}
          next={[
            { label: tx('QR-Code erneut öffnen'), icon: <IconQrcode size={16} />, onClick: () => openInNewTab(qrUrl(flow.submit.result!.primary.id)) },
            { label: tx('Feedbacks zusammenfassen'), href: '#/intents/interaktion-zusammenfassen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
