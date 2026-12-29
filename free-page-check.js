(function(){
function fixsheetAnalyze(doc) {
  const findings = [];
  const all = (selector, root = doc) => Array.from(root.querySelectorAll(selector));
  const visible = el => !el.closest('[hidden], [aria-hidden="true"], template, noscript');
  const clean = s => (s || '').replace(/\s+/g, ' ').trim();
  function evidence(el) {
    let s = el.tagName.toLowerCase();
    for (const a of ['id', 'class', 'src', 'href', 'type', 'name']) {
      if (el.hasAttribute(a)) {
        let v = el.getAttribute(a);
        if (a === 'src' || a === 'href') v = v.split(/[?#]/)[0];
        s += ' ' + a + '="' + clean(v).slice(0, 120) + '"';
      }
    }
    return '<' + s + '>';
  }
  function name(el) {
    const ids = clean(el.getAttribute('aria-labelledby'));
    if (ids) {
      const t = ids.split(' ').map(id => clean(doc.getElementById(id)?.textContent)).filter(Boolean).join(' ');
      if (t) return t;
    }
    const aria = clean(el.getAttribute('aria-label'));
    if (aria) return aria;
    function content(n) {
      if (n.nodeType === 3) return n.textContent || '';
      if (n.nodeType !== 1) return '';
      if (n.getAttribute('aria-hidden') === 'true' || n.hasAttribute('hidden')) return '';
      if (['SCRIPT', 'STYLE', 'TEMPLATE'].includes(n.tagName)) return '';
      if (n.tagName.toLowerCase() === 'img' || n.tagName.toLowerCase() === 'area') return n.getAttribute('alt') || '';
      if (n.tagName.toLowerCase() === 'svg') {
        const title = Array.from(n.children).find(c => c.tagName.toLowerCase() === 'title');
        return n.getAttribute('aria-label') || (title ? title.textContent : '') || '';
      }
      return n.getAttribute('aria-label') || Array.from(n.childNodes).map(content).join(' ');
    }
    return clean(content(el)) || clean(el.getAttribute('title'));
  }
  function add(id, category, priority, title, elements, why, fix) {
    if (!elements.length) return;
    findings.push({ id, category, priority, title, count: elements.length, evidence: elements.slice(0, 5).map(evidence), why, fix });
  }
  const root = [doc.documentElement];
  const title = doc.querySelector('head > title');
  add('title', 'Search', 1, 'Page title is missing', clean(title?.textContent) ? [] : root,
    'Search engines use the title to understand the page, and browsers show it in tabs.', '<title>Describe this page | Your business</title>');
  const robots = all('meta[name]').filter(m => ['robots', 'googlebot'].includes(m.getAttribute('name').toLowerCase()));
  add('noindex', 'Search', 1, 'Page asks search engines not to index it',
    robots.filter(m => /(?:^|[\s,])(noindex|none)(?:$|[\s,])/i.test(m.getAttribute('content') || '')),
    'Keep this directive for private or unimportant pages. Remove it if this page should appear in search results.', '<meta name="robots" content="index, follow">');
  add('lang', 'Accessibility', 2, 'Page language is missing', clean(doc.documentElement.getAttribute('lang')) ? [] : root,
    'Screen readers use the page language to choose the right pronunciation.', '<html lang="en">');
  add('alt', 'Accessibility', 2, 'Images have no alternative text attribute',
    all('img').filter(e => visible(e) && !e.hasAttribute('alt') && !['presentation', 'none'].includes(e.getAttribute('role'))),
    'Describe informative images for people who cannot see them. Use an empty alt attribute for purely decorative images.', '<img src="product.jpg" alt="Describe the product">');
  add('links', 'Accessibility', 2, 'Links have no readable name',
    all('a[href]').filter(e => visible(e) && !name(e)),
    'People using screen readers or voice control need a name that describes where each link goes.', '<a href="/cart" aria-label="Cart">...</a>');
  add('buttons', 'Accessibility', 2, 'Buttons have no readable name',
    all('button, [role="button"]').filter(e => visible(e) && !name(e) && !(e.tagName === 'INPUT' && inputName(e))),
    'An icon alone may not tell a screen reader what the button does.', '<button type="button" aria-label="Open menu">...</button>');
  function inputName(e) {
    if (e.labels && Array.from(e.labels).some(l => clean(l.textContent))) return true;
    const ids = clean(e.getAttribute('aria-labelledby'));
    if (ids && ids.split(' ').some(id => clean(doc.getElementById(id)?.textContent))) return true;
    if (clean(e.getAttribute('aria-label')) || clean(e.getAttribute('title'))) return true;
    const type = (e.getAttribute('type') || '').toLowerCase();
    if (e.tagName === 'INPUT') {
      if (type === 'submit' || type === 'reset') return true;
      if (type === 'button' && clean(e.getAttribute('value'))) return true;
      if (type === 'image' && clean(e.getAttribute('alt'))) return true;
    }
    return false;
  }
  add('labels', 'Accessibility', 2, 'Form fields have no explicit label',
    all('input, select, textarea').filter(e => visible(e) && !(e.tagName === 'INPUT' && (e.getAttribute('type') || '').toLowerCase() === 'hidden') && !inputName(e)),
    'Give each field a visible label. Placeholder text disappears when someone starts typing and should not replace a label.', '<label for="email">Email</label>\n<input id="email" name="email" type="email">');
  const desc = doc.querySelector('meta[name="description" i]');
  add('description', 'Search', 3, 'Meta description is missing', clean(desc?.getAttribute('content')) ? [] : root,
    'A clear description gives search engines a summary they can use in search results.', '<meta name="description" content="A short, specific summary of this page.">');
  const h1 = all('h1').filter(visible);
  add('h1', 'Search', 3, 'Page has no main heading', h1.length ? [] : root,
    'A main heading helps visitors and assistive technology understand what the page is about.', '<h1>Main topic of this page</h1>');
  const viewport = doc.querySelector('meta[name="viewport" i]');
  add('viewport', 'Accessibility', 3, 'Mobile viewport setting needs attention',
    viewport && /width\s*=\s*device-width/i.test(viewport.getAttribute('content') || '') ? [] : root,
    'Set the viewport to the device width so the page can adapt to mobile screens.', '<meta name="viewport" content="width=device-width, initial-scale=1">');
  const canonical = doc.querySelector('link[rel~="canonical" i]');
  add('canonical', 'Search', 4, 'Canonical URL is missing', clean(canonical?.getAttribute('href')) ? [] : root,
    'A canonical link tells search engines which URL you prefer when similar pages exist.', '<link rel="canonical" href="https://example.com/page">');
  const counts = new Map();
  for (const e of all('[id]')) {
    if (!e.id) continue;
    if (!counts.has(e.id)) counts.set(e.id, []);
    counts.get(e.id).push(e);
  }
  add('duplicates', 'Accessibility', 4, 'Multiple elements share the same ID',
    Array.from(counts.values()).filter(v => v.length > 1).flat(),
    'Duplicate IDs can make labels and links point to the wrong element.', '<input id="contact-email">\n<input id="newsletter-email">');
  add('jsonld', 'Search', 4, 'Structured data contains invalid JSON',
    all('script[type="application/ld+json" i]').filter(e => { try { JSON.parse(e.textContent); return false; } catch { return true; } }),
    'Search engines may ignore structured data that they cannot parse.', '<script type="application/ld+json">\n{"@context":"https://schema.org","@type":"Organization","name":"Your business"}\n</script>');
  return findings.sort((a, b) => a.priority - b.priority);
}

function fixsheetRender(container, findings, limit = 5) {
  const doc = container.ownerDocument;
  container.replaceChildren();
  const make = (tag, text, cls) => {
    const e = doc.createElement(tag);
    if (text !== undefined) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  };
  if (!findings.length) {
    container.append(make('p', 'These basic checks found no issues. That does not rule out contrast, mobile layout, broken-link, or other problems this checker does not cover.'));
    return;
  }
  container.append(make('p', findings.length + (findings.length === 1 ? ' type of issue found.' : ' types of issue found.') +
    (findings.length > limit ? ' Showing the first ' + limit + '.' : ''), 'check-summary'));
  const list = make('div');
  container.append(list);
  function appendItems(items) {
    for (const f of items) {
      const article = make('article', undefined, 'check-finding');
      article.append(make('p', f.category + ' / ' + f.count + (f.count === 1 ? ' occurrence' : ' occurrences'), 'mono'));
      article.append(make('h3', f.title), make('p', f.why));
      article.append(make('strong', 'Evidence', 'check-label'));
      article.append(make('pre', f.evidence.join('\n') + (f.count > f.evidence.length ? '\n... and ' + (f.count - f.evidence.length) + ' more' : '')));
      article.append(make('strong', 'Suggested fix (adapt to your page)', 'check-label'), make('pre', f.fix));
      list.append(article);
    }
  }
  appendItems(findings.slice(0, limit));
  if (findings.length > limit) {
    const more = make('button', 'Show ' + (findings.length - limit) + ' more types of issue', 'btn');
    more.type = 'button';
    more.addEventListener('click', () => {
      const index = list.children.length;
      appendItems(findings.slice(limit));
      more.remove();
      const h = list.children[index]?.querySelector('h3');
      if (h) { h.tabIndex = -1; h.focus(); }
    });
    container.append(more);
  }
}

(() => {
  const get = id => document.getElementById(id);
  const input = get('html-input'), file = get('html-file'), status = get('check-status');
  const section = get('results-section');
  const limit = 2 * 1024 * 1024;
  let revision = 0;
  function clearResults() {
    section.hidden = true;
    get('check-results').replaceChildren();
    status.textContent = '';
  }
  function check(example = false) {
    clearResults();
    const value = input.value;
    if (!value.trim()) { status.textContent = 'Paste some HTML or upload an HTML file first.'; input.focus(); return; }
    if (new Blob([value]).size > limit) { status.textContent = 'This HTML is larger than 2 MB. Choose a smaller page.'; return; }
    if (!/<[a-z!][^>]*>/i.test(value)) { status.textContent = 'Paste the page source, rather than a URL or plain text. You can also use the bookmark above.'; input.focus(); return; }
    const doc = new DOMParser().parseFromString(value, 'text/html');
    const findings = fixsheetAnalyze(doc);
    get('results-heading').textContent = example ? 'Example results' : 'Your results';
    fixsheetRender(get('check-results'), findings);
    section.hidden = false;
    status.textContent = example ? 'Checked a fictional example page.' : 'Check complete. Your HTML stayed in this browser.';
    get('results-heading').focus();
  }
  get('check-form').addEventListener('submit', e => { e.preventDefault(); check(); });
  input.addEventListener('input', () => { revision++; clearResults(); });
  file.addEventListener('change', async () => {
    const current = ++revision;
    const f = file.files[0];
    if (!f) return;
    clearResults();
    if (f.size > limit) { status.textContent = 'This file is larger than 2 MB. Choose a smaller HTML file.'; file.value=''; return; }
    try {
      const text = await f.text();
      if (current !== revision) return;
      input.value = text;
      check();
    } catch {
      if (current === revision) status.textContent = 'Could not read that file. Try pasting the HTML instead.';
    }
  });
  get('example').addEventListener('click', () => {
    revision++; file.value='';
    input.value = '<!doctype html>\n<html lang="en">\n<head><title>Example garden shop</title><meta name="viewport" content="width=device-width, initial-scale=1"></head>\n<body>\n<a href="/cart"><svg aria-hidden="true"></svg></a>\n<h1>Seeds for your garden</h1>\n<img src="seeds.jpg">\n<form><input id="email" type="email" placeholder="Your email"><button><svg aria-hidden="true"></svg></button></form>\n</body>\n</html>';
    check(true);
  });
  get('clear').addEventListener('click', () => {
    revision++; input.value=''; file.value=''; clearResults(); input.focus();
  });
  get('bookmarklet').addEventListener('click', e => {
    e.preventDefault();
    get('bookmark-help').textContent = 'Drag this button to your bookmarks bar, then use the bookmark on the page you want to check.';
  });
})();

})();
