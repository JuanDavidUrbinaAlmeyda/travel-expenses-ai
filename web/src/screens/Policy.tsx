import { CONFIDENCE_THRESHOLD, formatMoney, POLICY } from '@demo/shared';
import { useState } from 'react';
import { api } from '../api.ts';
import { AUTHOR, Button, Dialog, PageBand, PageBody, Panel, Tag, type Tone } from '../plano/index.ts';
import type { Run } from '../useDemo.ts';

const RULES: { name: string; text: string; effect: string; tone: Tone }[] = [
  { name: 'Complete', text: 'Every receipt needs a merchant, a date and a total. A photo that can’t be read has to be replaced.', effect: 'Blocks', tone: 'bad' },
  { name: 'Read with confidence', text: `When the reading is less than ${CONFIDENCE_THRESHOLD * 100}% sure of a field, a person compares it with the photo.`, effect: 'Asks to check', tone: 'mark' },
  { name: 'Inside the trip', text: 'A receipt dated before or after the trip stays, but the approver sees the warning.', effect: 'Asks to check', tone: 'mark' },
  { name: 'Covered items', text: 'Alcohol, tobacco and personal items come off the total, line by line.', effect: 'Deducts', tone: 'bad' },
  { name: 'Daily meals', text: `Meals are covered up to ${formatMoney(POLICY.mealLimitPerDay)} a day. Only what goes over is taken off.`, effect: 'Deducts', tone: 'bad' },
  { name: 'Only once', text: 'The same receipt can’t be claimed twice. If just the merchant, date and total match, it’s a warning.', effect: 'Blocks', tone: 'bad' },
];

export function Policy({ busy, run }: { busy: boolean; run: Run }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <PageBand title="Travel policy" meta="The AI only reads the receipts. These rules decide the money, the same way every time." />
      <PageBody className="space-y-6">
        <Panel>
          <dl className="divide-y divide-line">
            {RULES.map((r) => (
              <div key={r.name} className="grid items-start gap-x-6 gap-y-2 px-5 py-5 sm:grid-cols-[12rem_1fr_auto] sm:px-6">
                <dt className="wide">{r.name}</dt>
                <dd className="max-w-prose">{r.text}</dd>
                <dd>
                  <Tag tone={r.tone}>{r.effect}</Tag>
                </dd>
              </div>
            ))}
          </dl>
        </Panel>
        <Panel className="flex flex-wrap items-center justify-between gap-5 p-5 sm:p-6">
          <div className="max-w-prose">
            <h2 className="wide text-lg">About this demo</h2>
            <p className="mt-2 text-ink-soft">
              The company, the people and the receipts are invented, and only you see your changes. Built by{' '}
              <a href={AUTHOR.url} target="_blank" rel="noreferrer" className="font-semibold text-accent underline underline-offset-4">
                {AUTHOR.name}
              </a>
              .
            </p>
          </div>
          <Button onClick={() => setAsking(true)}>Start over</Button>
        </Panel>
      </PageBody>
      <Dialog open={asking} title="Start over?" onClose={() => setAsking(false)}>
        <p className="text-ink-soft">The sample trips go back to how they were, and your changes are lost.</p>
        <div className="mt-6 flex justify-end gap-3">
          <Button onClick={() => setAsking(false)}>Cancel</Button>
          <Button look="primary" disabled={busy} onClick={() => void run(api.reset).then(() => setAsking(false))}>
            Start over
          </Button>
        </div>
      </Dialog>
    </>
  );
}
