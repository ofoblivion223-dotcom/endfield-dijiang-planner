/* Navigation and item counts derive from the actual tool cards. */
(function () {
  const cards = [...document.querySelectorAll('.toolEntry[data-short-name]')];
  const rail = document.getElementById('railToolLinks');
  const quick = document.getElementById('quickTools');
  const makeLink = card => {
    const main = card.querySelector('a.toolOpen');
    const item = document.createElement('a');
    item.href = main.getAttribute('href');
    item.textContent = card.dataset.shortName || card.querySelector('h3').textContent;
    item.className = 'quickToolLink';
    return item;
  };
  cards.forEach(card => {
    rail.append(makeLink(card));
    quick.append(makeLink(card));
  });
  document.getElementById('railToolCount').textContent = String(cards.length).padStart(2, '0');
  document.getElementById('toolCount').textContent = cards.length + '件';
  if (cards.length) quick.hidden = false;
  // The public image-free build has an empty mapping. Names remain visible.
  const operatorPictures = window.DijiangPortraits || {};
  document.querySelectorAll('.shiftExampleOperator[data-operator-id]').forEach(item => {
    const file = operatorPictures[item.dataset.operatorId];
    if (!file) return;
    const img = document.createElement('img');
    img.src = 'dijiang/' + file;
    img.alt = '';
    img.width = 44;
    img.height = 54;
    img.decoding = 'async';
    img.addEventListener('error', () => img.remove(), {once:true});
    item.prepend(img);
  });
})();
