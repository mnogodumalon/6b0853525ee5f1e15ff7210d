/**
 * Feedbacks zusammenfassen — 2-Schritt-Wizard.
 * Steps: 1) Interaktion wählen → 2) Prüfen & Zusammenfassung speichern (danach bildschirmfüllend im eigenen Tab öffnen).
 * Reads: interaktionen (aktive), feedbacks (über die Ansicht, die den Text zusammenführt). Writes: zusammenfassungen (über useInteraktionZusammenfassenFlow).
 * Composes: IntentWizardShell, EntitySelectStep, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IconExternalLink } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText } from '@/lib/journey';
import { useInteraktionZusammenfassenFlow } from '@/lib/journey/flows/InteraktionZusammenfassen';
import { tx } from '@/i18n';

function openSummaryTab(recordId: string) {
  const url = `${window.location.origin}${window.location.pathname}#/ansicht/zusammenfassung?record=${recordId}`;
  window.open(url, '_blank', 'noopener');
}

export default function InteraktionZusammenfassenPage() {
  const [step, setStep] = useState(1);
  const flow = useInteraktionZusammenfassenFlow({
    steps: { interaktion: 1 },
    items: {
      interaktion: r => ({
        id: r.id,
        title: fieldText(r, 'frage'),
        subtitle: fieldText(r, 'erlaeuterung') || undefined,
      }),
    },
    where: { interaktion: r => r.fields.aktiv === true },
    // the merged text (Vorprompt, Feedbacks mit Kürzel, Endprompt) is composed live by the full-screen view
    compute: { zusammenfassung_text: _forms => null },
  });

  const resultId = flow.submit.result?.primary.id;

  return (
    <IntentWizardShell
      title={tx('Feedbacks zusammenfassen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Alle Feedbacks einer Interaktion werden zu einem Text zusammengeführt.'),
        needs: [tx('Die Interaktion, deren Feedbacks du zusammenfassen willst')],
      }}
    >
      <WizardStep label={tx('Interaktion')} description={tx('Welche Interaktion soll zusammengefasst werden?')}>
        <EntitySelectStep
          {...flow.picks.interaktion.select}
          {...flow.pick('interaktion')}
          searchPlaceholder={tx('Frage suchen …')}
          emptyText={tx('Keine Interaktion ist aktiv. Aktiviere zuerst eine Interaktion.')}
        />
      </WizardStep>
      <WizardStep label={tx('Prüfen')} description={tx('Vorprompt, Feedbacks mit Kürzel und Endprompt werden zu einem Text zusammengeführt.')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            confirmLabel={tx('Zusammenfassen')}
            whatHappensNext={tx('Die Zusammenfassung wird gespeichert. Danach kannst du sie bildschirmfüllend in einem eigenen Tab öffnen — und beliebig oft neu zusammenfassen.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          title={tx('Zusammenfassung gespeichert')}
          restartLabel={tx('Noch einmal zusammenfassen')}
          next={[
            { label: tx('Interaktion aktivieren'), href: '#/intents/interaktion-aktivieren' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
          whatHappensNext={tx('Die Zusammenfassung öffnet sich im eigenen Tab, bereit zum Kopieren.')}
        >
          {resultId && (
            <Button type="button" className="w-full sm:w-auto" onClick={() => openSummaryTab(resultId)}>
              <IconExternalLink size={16} className="mr-2 shrink-0" />
              {tx('Zusammenfassung im eigenen Tab öffnen')}
            </Button>
          )}
        </SuccessStep>
      )}
    </IntentWizardShell>
  );
}
