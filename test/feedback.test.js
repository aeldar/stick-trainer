import { test } from 'node:test';
import assert from 'node:assert/strict';
import { issueUrl, mountFeedback } from '../js/ui/feedback.js';

const decode = url => decodeURIComponent(new URL(url).searchParams.get('body'));

test('the issue opens on the project repository with the browser and each stick listed', () => {
  const url = issueUrl({ pads: [{ id: 'T16000M (Vendor: 044f)', axes: 6 }], agent: 'Firefox/130' });
  assert.ok(url.startsWith('https://github.com/aeldar/stick-trainer/issues/new?body='));
  const body = decode(url);
  assert.match(body, /Browser: Firefox\/130/);
  assert.match(body, /Sticks: T16000M \(Vendor: 044f\) \(6 axes\)/);
});

test('with no stick the issue says so, instead of leaving the line empty', () => {
  assert.match(decode(issueUrl({ pads: [], agent: 'x' })), /Sticks: none found/);
});

test('a stick name with &, # or a space cannot break the link', () => {
  const url = issueUrl({ pads: [{ id: 'A & B #1', axes: 2 }], agent: 'x' });
  assert.equal(new URL(url).hash, '');
  assert.match(decode(url), /A & B #1/);
});

test('clicking the link fills in the sticks plugged in at that moment', () => {
  let onClick;
  const link = { href: '', addEventListener: (_, f) => { onClick = f; } };
  const nav = { userAgent: 'UA', getGamepads: () => [null, { id: 'Pad', axes: [0, 0, 0] }] };
  mountFeedback(link, nav);
  onClick();
  assert.match(decode(link.href), /Sticks: Pad \(3 axes\)/);
});
