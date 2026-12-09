'use strict';

const trayFontFamily = '-apple-system, BlinkMacSystemFont, sans-serif';
const trayLabelFont = `500 8.5px ${trayFontFamily}`;
const trayPercentageFont = `600 13px ${trayFontFamily}`;
const traySegments = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

function trayBadgeLabel(account) {
  return account?.alias || account?.email?.split('@', 1)[0] || '';
}

function fitTrayLabel(label, width, measure) {
  let prefix = '';
  for (const { segment } of traySegments.segment(label)) {
    const next = prefix + segment;
    if (measure(next) > width) break;
    prefix = next;
  }
  return prefix;
}

function drawTrayBadge(label, percentage) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  context.font = trayPercentageFont;
  const percentageWidth = Math.ceil(context.measureText(percentage).width);
  const width = percentageWidth + 2;
  context.font = trayLabelFont;
  const prefix = fitTrayLabel(label, percentageWidth, text => context.measureText(text).width);

  return [1, 2].map(scaleFactor => {
    canvas.width = width * scaleFactor;
    canvas.height = 22 * scaleFactor;
    context.scale(scaleFactor, scaleFactor);
    context.fillStyle = '#000';
    context.font = trayLabelFont;
    context.fillText(prefix, 1, 8);
    context.font = trayPercentageFont;
    context.fillText(percentage, 1, 20);
    return { scaleFactor, dataURL: canvas.toDataURL() };
  });
}

if (typeof module === 'object' && module.exports) {
  module.exports = { trayBadgeLabel, fitTrayLabel };
} else {
  window.drawTrayBadge = drawTrayBadge;
}
