// Feedback menu: the email and the GitHub bug link open with the page's version, the browser and the sticks already filled in,
// because "my stick does not work" cannot be acted on without them. Nothing is sent until the visitor sends or submits it.
const NEW_ISSUE = 'https://github.com/aeldar/stick-trainer/issues/new';
const MAIL_TO = 'mailto:feedback@sticktrainer.eu';

// Pure, so a test can check the text without a browser. `eol` differs per link: a mail body wants CRLF.
const details = ({ version, agent, pads }, eol) => [
  'What happened?', '', '', '---',
  `Version: ${version}`,
  `Browser: ${agent}`,
  `Sticks: ${pads.length ? pads.map(p => `${p.id} (${p.axes} axes)`).join('; ') : 'none found'}`
].join(eol);

// Encoded by hand: the form-style "+" for a space is not worth trusting in a link.
export const issueUrl = info => `${NEW_ISSUE}?body=${encodeURIComponent(details(info, '\n'))}`;
// RFC 6068 asks for %0D%0A line breaks in a mailto body: https://www.rfc-editor.org/rfc/rfc6068#section-5
export const mailUrl = info => `${MAIL_TO}?subject=${encodeURIComponent('Stick Trainer feedback')}&body=${encodeURIComponent(details(info, '\r\n'))}`;

// The links are rebuilt each time the menu opens, so they list the sticks plugged in at that moment, not at page load.
// Doing it on open (not on click) also keeps "copy link" and middle-click correct.
export const mountFeedback = ({ menu, issue, mail, version }, nav = navigator) => {
  const refresh = () => {
    const pads = [...nav.getGamepads()].filter(Boolean).map(g => ({ id: g.id, axes: g.axes.length }));
    const info = { version, agent: nav.userAgent, pads };
    issue.href = issueUrl(info);
    mail.href = mailUrl(info);
  };
  menu.addEventListener('toggle', refresh);
  refresh();
};
