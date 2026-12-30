import { test } from 'vitest';
import assert from 'node:assert/strict';
import { issueUrl, mailUrl, mountFeedback } from './feedback.ts';
import type { PadLike } from '../types.ts';

const info = {
  version: '20261216.0029.abc1234',
  agent: 'Firefox/130',
  pads: [{ id: 'T16000M (Vendor: 044f)', axes: 6 }],
};
const bodyOf = (url: string) => decodeURIComponent(new URL(url).searchParams.get('body')!);

test('the issue opens on the project repository with the version, browser and each stick listed', () => {
  const url = issueUrl(info);
  assert.ok(url.startsWith('https://github.com/aeldar/stick-trainer/issues/new?body='));
  const body = bodyOf(url);
  assert.match(body, /Version: 20261216\.0029\.abc1234/);
  assert.match(body, /Browser: Firefox\/130/);
  assert.match(body, /Sticks: T16000M \(Vendor: 044f\) \(6 axes\)/);
});

test('the email goes to the feedback address with a subject and the same details', () => {
  const url = mailUrl(info);
  assert.ok(
    url.startsWith('mailto:feedback@sticktrainer.eu?subject=Stick%20Trainer%20feedback&body='),
  );
  const body = bodyOf(url);
  assert.match(body, /Version: 20261216\.0029\.abc1234/);
  assert.match(body, /Sticks: T16000M/);
  // RFC 6068 line breaks, so a mail client does not run the lines together.
  assert.match(body, /\r\n/);
});

test('with no stick the details say so, instead of leaving the line empty', () => {
  assert.match(bodyOf(issueUrl({ ...info, pads: [] })), /Sticks: none found/);
});

test('a stick name with &, # or a space cannot break either link', () => {
  const odd = { ...info, pads: [{ id: 'A & B #1', axes: 2 }] };
  assert.equal(new URL(issueUrl(odd)).hash, '');
  assert.match(bodyOf(issueUrl(odd)), /A & B #1/);
  assert.match(bodyOf(mailUrl(odd)), /A & B #1/);
});

test('opening the menu rebuilds both links with the sticks plugged in at that moment', () => {
  // Set by mountFeedback, which the compiler cannot see.
  let onToggle!: () => void;
  const menu = {
    addEventListener: (_: string, f: () => void) => {
      onToggle = f;
    },
  };
  const issue = { href: '' },
    mail = { href: '' };
  let pads: (PadLike | null)[] = [null];
  const nav = { userAgent: 'UA', getGamepads: () => pads };
  mountFeedback({ menu, issue, mail, version: 'dev' }, nav);
  assert.match(bodyOf(issue.href), /Sticks: none found/);
  pads = [null, { id: 'Pad', axes: [0, 0, 0] }];
  onToggle();
  assert.match(bodyOf(issue.href), /Sticks: Pad \(3 axes\)/);
  assert.match(bodyOf(mail.href), /Version: dev/);
});
