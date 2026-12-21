const config = window.FIXSHEET_CONFIG || {}
const byId = (id) => document.getElementById(id)
function node(tag, text, cls) {
  const el = document.createElement(tag)
  el.textContent = text
  if (cls) el.className = cls
  return el
}
function https(value) {
  try {
    const u = new URL(value)
    if (u.protocol === 'https:' && !u.username && !u.password) return u
  } catch {}
}
for (const box of document.querySelectorAll('[data-tier]')) {
  const url = https(config.checkout?.[box.dataset.tier])
  const button = node(
    url ? 'a' : 'button',
    url
      ? 'Choose ' + box.closest('article').querySelector('h3').textContent
      : 'Checkout opens soon',
    'btn',
  )
  if (url) button.href = url.href
  else button.disabled = true
  box.replaceChildren(button)
}
if (byId('preview') && /^[^\s@?]+@[^\s@?]+\.[^\s@?]+$/.test(config.contactEmail)) {
  const link = node('a', 'Contact')
  link.href = 'mailto:' + config.contactEmail
  document.querySelector('footer nav').append(link)
}
const site = https(config.siteUrl)
if (site) {
  const link =
    document.querySelector('link[rel="canonical"]') || document.createElement('link')
  link.rel = 'canonical'
  const page = location.pathname.split('/').pop()
  link.href = new URL(page === 'index.html' ? './' : page, site).href
  if (!link.isConnected) document.head.append(link)
  const img = document.querySelector('[property="og:image"]')
  if (img) img.content = new URL('share.png', link.href).href
}
const names = {
  accessibility: 'Accessibility',
  seo: 'Technical SEO',
  ai: 'AI readiness',
  performance: 'Performance',
  security: 'Security',
}
function display(r) {
  const example =
    r.findings.find((x) => x.id === 'placeholder-label') ||
    r.findings.find((x) => x.fix.code)
  if (example) {
    byId('proof-title').textContent = example.title
    byId('proof-why').textContent = example.why
    byId('proof-data').textContent = example.evidence.join('\n')
    byId('proof-code').textContent = example.fix.code
  }
  const status =
    'Local demo · Salt Marsh Field Guide · ' +
    r.dateLocal +
    ' · ' +
    r.pages.length +
    (r.pages.length === 1 ? ' page' : ' pages') +
    ' · ' +
    (r.pages.every((p) => !p.rendered)
      ? 'rendered checks unavailable'
      : r.pages.filter((p) => p.rendered).length + ' rendered')
  byId('status').textContent = status
  for (const [key, label] of Object.entries({ overall: 'Overall', ...names })) {
    const box = node('div', label)
    box.append(node('b', r.scores[key] + ''))
    byId('scores').append(box)
  }
  const category = byId('category'),
    severity = byId('severity')
  Object.entries(names).forEach(([value, name]) =>
    category.add(new Option(name, value)),
  )
  for (const value of ['critical', 'high', 'medium', 'low', 'info'])
    severity.add(new Option(value[0].toUpperCase() + value.slice(1), value))
  function filter() {
    const items = r.groups.filter(
      (f) =>
        (!category.value || category.value === f.category) &&
        (!severity.value || severity.value === f.severity),
    )
    byId('count').textContent =
      items.length + ' of ' + r.groups.length + ' groups'
    const issues = byId('issues')
    issues.replaceChildren()
    issues.scrollTop = 0
    if (!items.length)
      issues.append(
        node('p', 'No matching findings. Try another category or severity.'),
      )
    for (const group of items) {
      const f = group.examples[0]
      const row = node('details', ''),
        label = node('summary', '')
      label.append(
        node('span', f.severity, 'level ' + f.severity),
        node('span', f.title),
        node('span', names[f.category], 'tag'),
      )
      row.append(
        label,
        node(
          'p',
          group.instances +
            (group.instances === 1 ? ' instance · ' : ' instances · ') +
            group.pages.length +
            (group.pages.length === 1 ? ' page. ' : ' pages. ') +
            f.why,
        ),
        node('pre', [f.page, ...f.evidence].join('\n')),
        node('p', f.fix.summary),
      )
      if (f.fix.code) row.append(node('pre', f.fix.code, 'change'))
      if (f.wcag) row.append(node('small', 'WCAG ' + f.wcag))
      issues.append(row)
    }
  }
  category.onchange = severity.onchange = filter
  document.querySelector('.controls').hidden = false
  filter()
  byId('preview').onclick = () => {
    category.value = severity.value = ''
    filter()
    byId('results').focus({ preventScroll: true })
  }
}
if (byId('preview')) {
  fetch('./fieldguide-full.json')
    .then((res) => res.json())
    .then(display)
    .catch(() => {
      byId('status').textContent =
        'Interactive preview unavailable. Open the HTML or PDF sample above.'
    })
}
