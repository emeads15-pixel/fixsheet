(() => {
  const bar = document.querySelector('.filter-bar')
  if (!bar) return
  const items = [...document.querySelectorAll('.finding')]
  const count = bar.querySelector('.count')
  const buttons = [...bar.querySelectorAll('button[data-filter]')]
  function apply(value) {
    let shown = 0
    for (const item of items) {
      const on = !value || item.dataset.category === value
      item.hidden = !on
      if (on) shown++
    }
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.filter === value))
    count.textContent = shown + ' of ' + items.length + ' findings'
  }
  for (const b of buttons) b.addEventListener('click', () => apply(b.dataset.filter))
  bar.hidden = false
  apply('')
})()
