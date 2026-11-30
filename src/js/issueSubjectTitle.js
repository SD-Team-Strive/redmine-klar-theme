// =============================================================================
// Ticket-Ansicht: Betreff als Seitentitel
//
// Redmine zeigt über der Karte "Fehler #23" als Überschrift und den Betreff
// erst in der Karte. Hier wird der Betreff zur Überschrift; "Fehler #23"
// und der Status rücken als kleine Zeile (.issue-key) darunter.
//
// Der Betreff in der Karte bleibt im HTML (Redmines fixierte Kopfzeile beim
// Scrollen hängt an ihm) und wird per CSS nur visuell ausgeblendet.
//
// Gestaltung: src/scss/pages/_issue.scss ([data-issue-title],
// [data-subject-promoted], .issue-key)
// =============================================================================

// Chili: copy button after the subject. The subject stays plain text, so
// parts of it can still be selected; only the button copies.
const COPY_LABELS = {
  de: { action: 'Betreff kopieren', success: 'Kopiert', failure: 'Kopieren fehlgeschlagen' },
  en: { action: 'Copy subject', success: 'Copied', failure: 'Copy failed' },
};
const COPY_FEEDBACK_MS = 2000;
let copyTimer = 0;
let lastCopyMessage = '';

function isIssuePage() {
  const { classList } = document.body;
  return classList.contains('controller-issues') && classList.contains('action-show');
}

function createKeyLine(title) {
  const key = document.createElement('p');
  key.className = 'issue-key';

  const label = document.createElement('span');
  label.className = 'issue-key-label';
  label.textContent = title.textContent.trim();
  key.appendChild(label);

  // Status-Badge ("offen"/"geschlossen") steht im HTML direkt nach dem Titel
  const badge = title.nextElementSibling;
  if (badge && badge.classList.contains('badge')) {
    key.appendChild(badge);
  }

  return key;
}

// Redmine's own icon sprite; its address (with digest) comes from an icon on
// the page, as in myPageAddBlock.js
function spriteIcon(name) {
  const sample = document.querySelector('svg.icon-svg use[href*="#icon--"]');
  if (!sample) {
    return null;
  }
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 's18 icon-svg');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', `${sample.getAttribute('href').split('#')[0]}#icon--${name}`);
  svg.appendChild(use);
  return svg;
}

function addCopyButton(title, key, subjectText) {
  // Without the clipboard API (not HTTPS) every copy would fail: no button.
  // Clipboard icon, as on Redmine's code-block copy button; the two-squares
  // "copy" icon is Redmine's "Copy issue" action, shown icon-only on phones.
  const icon = spriteIcon('copy-pre-content');
  if (!navigator.clipboard?.writeText || !icon) {
    return;
  }
  const language = (document.documentElement.lang || '').slice(0, 2).toLowerCase();
  const labels = COPY_LABELS[language] || COPY_LABELS.en;
  const use = icon.firstElementChild;
  const copyHref = use.getAttribute('href');
  const checkedHref = `${copyHref.split('#')[0]}#icon--checked`;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'issue-subject-copy';
  button.title = labels.action;
  button.setAttribute('aria-label', labels.action);
  button.appendChild(icon);

  // Visible message and live region in one, outside the button
  const status = document.createElement('span');
  status.className = 'issue-subject-copy-status';
  status.setAttribute('role', 'status');
  key.appendChild(status);

  const report = ok => {
    clearTimeout(copyTimer);
    let message = ok ? labels.success : labels.failure;
    // VoiceOver skips a message identical to the previous one
    if (message === lastCopyMessage) {
      message += ' ';
    }
    lastCopyMessage = message;
    button.toggleAttribute('data-copied', ok);
    button.toggleAttribute('data-failed', !ok);
    use.setAttribute('href', ok ? checkedHref : copyHref);
    status.textContent = message;
    copyTimer = setTimeout(() => {
      button.removeAttribute('data-copied');
      button.removeAttribute('data-failed');
      use.setAttribute('href', copyHref);
      status.textContent = '';
    }, COPY_FEEDBACK_MS);
  };

  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(subjectText);
      report(true);
    } catch {
      report(false);
    }
  });
  title.append(' ', button);
}

// Chili: parent tasks of a child issue. Redmine lists them above the subject
// inside div.subject, which Klar only keeps for the sticky header (hidden), so
// they were not visible anywhere. Shown as a breadcrumb above the title: the
// direct parent with its subject, higher levels as compact links (subject in
// the tooltip), so a deep tree stays one or two lines.
const PARENT_LABELS = { de: 'Übergeordnete Tickets', en: 'Parent tasks' };

function addParentTrail(title, subjectBox) {
  const parents = [...subjectBox.querySelectorAll('p')].filter(p => p.querySelector('a.issue'));
  if (!parents.length) {
    return;
  }
  const language = (document.documentElement.lang || '').slice(0, 2).toLowerCase();
  const nav = document.createElement('nav');
  nav.className = 'issue-parents';
  nav.setAttribute('aria-label', PARENT_LABELS[language] || PARENT_LABELS.en);
  const list = document.createElement('ol');
  parents.forEach((p, index) => {
    const item = document.createElement('li');
    if (index === parents.length - 1) {
      item.append(...[...p.childNodes].map(node => node.cloneNode(true)));
    } else {
      const link = p.querySelector('a.issue').cloneNode(true);
      link.title = p.textContent.trim();
      item.append(link);
    }
    list.append(item);
  });
  nav.append(list);
  title.before(nav);
}

export function promoteIssueSubject() {
  if (!isIssuePage()) {
    return;
  }

  const content = document.getElementById('content');
  const title = content && content.querySelector(':scope > h2');
  const card = content && content.querySelector(':scope > div.issue.details');
  const subject = card && card.querySelector('div.subject h3');
  if (!title || !subject || title.hasAttribute('data-issue-title')) {
    return;
  }

  const key = createKeyLine(title);
  const subjectText = subject.textContent.trim();
  title.textContent = subjectText;

  addCopyButton(title, key, subjectText);
  const subjectBox = subject.closest('div.subject');
  if (subjectBox) {
    addParentTrail(title, subjectBox);
  }

  title.setAttribute('data-issue-title', '');
  title.insertAdjacentElement('afterend', key);
  card.setAttribute('data-subject-promoted', '');
}
