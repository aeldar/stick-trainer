// Footer "Report a bug" link. It opens a new GitHub issue with the visitor's stick and browser already filled in,
// because "my stick does not work" cannot be acted on without them. Nothing is sent until the visitor submits the issue.
const NEW_ISSUE = 'https://github.com/aeldar/stick-trainer/issues/new';

// Pure, so a test can check the text without a browser. The body is URL-encoded by hand: the form-style "+" for a space
// is not worth trusting in a link.
export const issueUrl = ({ pads, agent }) => {
  const body = [
    'What happened?', '', '', '---',
    `Browser: ${agent}`,
    `Sticks: ${pads.length ? pads.map(p => `${p.id} (${p.axes} axes)`).join('; ') : 'none found'}`
  ].join('\n');
  return `${NEW_ISSUE}?body=${encodeURIComponent(body)}`;
};

// The link is rebuilt on click so it lists the sticks plugged in at that moment, not at page load.
export const mountFeedback = (link, nav = navigator) => {
  link.addEventListener('click', () => {
    const pads = [...nav.getGamepads()].filter(Boolean).map(g => ({ id: g.id, axes: g.axes.length }));
    link.href = issueUrl({ pads, agent: nav.userAgent });
  });
};
