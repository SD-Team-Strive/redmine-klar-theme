const ISSUE_LINK = 'a[href*="issues/"]';
const ISSUE_REFERENCES = [
  ISSUE_LINK,
  '.issue-key-label',
  '#sticky-issue-header .issue-heading',
  'table.issues td.parent',
  '.ta-recent-issue[data-issue-id] > span:last-child',
  '.ta-pick',
  '.ta-logged-title[data-issue-id] > a',
].join(', ');

function issueNumberPattern(reference) {
  if (reference.matches('.ta-pick') && !reference.querySelector('input[value^="issue-"]')) {
    return null;
  }
  if (!reference.matches(ISSUE_LINK)) {
    return /#\d+\b/;
  }

  let url;
  try {
    url = new URL(reference.getAttribute('href'), document.baseURI);
  } catch {
    return null;
  }
  const issueNumber = url.pathname.match(/\/issues\/(\d+)\/?$/)?.[1];
  if (url.origin !== window.location.origin || !issueNumber) {
    return null;
  }

  return reference.textContent.trim() === issueNumber
    ? new RegExp(issueNumber)
    : new RegExp(`#${issueNumber}(?!\\d)`);
}

function emphasizeIssueNumber(reference) {
  const pattern = issueNumberPattern(reference);
  if (!pattern) {
    return;
  }

  const text = document.createTreeWalker(reference, NodeFilter.SHOW_TEXT);
  for (let node = text.nextNode(); node; node = text.nextNode()) {
    const match = node.data.match(pattern);
    if (!match) {
      continue;
    }
    if (!node.parentElement.closest('strong, b')) {
      const number = document.createElement('strong');
      number.className = 'klar-issue-number';
      number.textContent = match[0];
      node.replaceWith(node.data.slice(0, match.index), number, node.data.slice(match.index + match[0].length));
    }
    return;
  }
}

export function highlightIssueNumbers() {
  document.querySelectorAll(ISSUE_REFERENCES).forEach(emphasizeIssueNumber);

  // Redmine replaces list and dashboard fragments without a full page load.
  new MutationObserver(records => {
    const references = new Set();
    for (const { addedNodes } of records) {
      for (const node of addedNodes) {
        const reference = node.parentElement?.closest(ISSUE_REFERENCES);
        if (reference) {
          references.add(reference);
        }
        if (node.nodeType === Node.ELEMENT_NODE) {
          if (node.matches(ISSUE_REFERENCES)) {
            references.add(node);
          }
          node.querySelectorAll(ISSUE_REFERENCES).forEach(element => references.add(element));
        }
      }
    }
    references.forEach(emphasizeIssueNumber);
  }).observe(document.body, { childList: true, subtree: true });
}
