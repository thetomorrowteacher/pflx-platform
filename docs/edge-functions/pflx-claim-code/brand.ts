// @ts-nocheck
// Prototype FLX email brand kit -- pure helpers (no I/O). Shared, byte-identical,
// by pflx-notify and pflx-claim-code. Email-client safe: table layout, inline
// styles, bgcolor fallbacks, web-safe fonts, absolute https images, bulletproof
// button. Dark by design (colour-scheme meta + explicit backgrounds so Gmail /
// Apple Mail dark mode leaves it alone).

export const BRAND_NAME = 'Prototype FLX';
export const BRAND_SITE = 'https://www.prototypeflx.com';
export const BRAND_LOGO = BRAND_SITE + '/public/prototypeflx-logo-email-v2.png';   // Prototype FLX + tagline (PFLX Vector Assets 01), 800x118
export const BRAND_TTT_LOGO = BRAND_SITE + '/public/ttt-logo-email.png';          // The Tomorrow Teacher, 480x65
export const BRAND_TTT_SITE = 'https://www.thetomorrowteacher.org';
export const BRAND_BY = 'The Tomorrow Teacher';

// PALETTE RULE: Gmail dark mode flips text/border LUMA (white -> near black). Every text and border
// colour here has mid luma (~0.5-0.6) so it stays readable whether or not it is flipped.
var C = {
  page: '#05070f', card: '#0c1224', cardEdge: '#566a9e', ink: '#38a0ff', soft: '#7f8fc4',
  mute: '#6f7aa3', cyan: '#00b8d9', violet: '#8b5cf6', gold: '#d98f00', goldDeep: '#b8860b', green: '#1fc27f',
};
export const BG_PAGE_IMG = BRAND_SITE + '/public/email-bg-page.png';
export const BG_CARD_IMG = BRAND_SITE + '/public/email-bg-card.png';
export const BG_SOLID_IMG = BRAND_SITE + '/public/email-bg-solid.png';
// Gmail dark mode re-colours any CSS/bgcolor colour (dark bg -> light, white text -> dark) but
// leaves images alone. So dark surfaces are painted ONLY by a solid-colour image (no bgcolor /
// background-color), which makes Gmail see an uncoloured surface and leave our light text alone.
export function dark(color, img) {
  return 'background="' + img + '" style="background-image:url(' + img + ');';
}
var FONT = "'Helvetica Neue',Helvetica,Arial,sans-serif";
var HEAD = "'Arial Black','Helvetica Neue',Helvetica,Arial,sans-serif";

export function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

// "Open Prototype FLX" -- image button (text baked into the PNG so Gmail dark mode cannot recolour it).
export const BTN_IMG = BRAND_SITE + '/public/email-button-open.png';
export function button(label, url) {
  return '<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto"><tr><td align="center">' +
    '<a href="' + esc(url) + '" target="_blank" style="text-decoration:none;"><img src="' + BTN_IMG + '" width="320" height="56" alt="' + esc(label) + '" ' +
    'style="display:block;border:0;outline:none;width:320px;max-width:100%;height:auto;font-family:' + FONT + ';font-size:16px;font-weight:800;color:' + C.cyan + ';"></a></td></tr></table>';
}

// Host review buttons (image buttons, same reason as BTN_IMG): View on top, Approve + Deny side by side.
export const BTN_VIEW_IMG = BRAND_SITE + '/public/email-button-view.png';          // 640x112
export const BTN_APPROVE_IMG = BRAND_SITE + '/public/email-button-approve.png';    // 500x112
export const BTN_DENY_IMG = BRAND_SITE + '/public/email-button-deny.png';          // 500x112
function imgBtn(img, w, label, url) {
  return '<a href="' + esc(url) + '" target="_blank" style="text-decoration:none;"><img src="' + img + '" width="' + w + '" height="' + Math.round(w * 112 / (img === BTN_VIEW_IMG ? 640 : 500)) + '" alt="' + esc(label) + '" ' +
    'style="display:block;border:0;outline:none;width:100%;max-width:' + w + 'px;height:auto;font-family:' + FONT + ';font-size:16px;font-weight:800;color:' + C.cyan + ';"></a>';
}
export function reviewButtons(viewUrl, approveUrl, denyUrl) {
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">' +
    '<tr><td align="center" style="padding-bottom:12px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto;width:100%;max-width:320px;"><tr><td>' + imgBtn(BTN_VIEW_IMG, 320, 'View submission', viewUrl) + '</td></tr></table></td></tr>' +
    '<tr><td align="center"><table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto;width:100%;max-width:420px;"><tr>' +
    '<td width="50%" style="padding-right:6px;">' + imgBtn(BTN_APPROVE_IMG, 202, 'Approve', approveUrl) + '</td>' +
    '<td width="50%" style="padding-left:6px;">' + imgBtn(BTN_DENY_IMG, 202, 'Deny', denyUrl) + '</td>' +
    '</tr></table></td></tr></table>';
}

// small uppercase pill, e.g. "TASK APPROVED"
export function pill(text, color) {
  var col = color || C.cyan;
  return '<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto"><tr>' +
    '<td align="center" style="border:1px solid ' + col + ';border-radius:999px;padding:6px 16px;font-family:' + FONT + ';font-size:11px;font-weight:800;letter-spacing:2.4px;text-transform:uppercase;color:' + col + ';">' +
    esc(text) + '</td></tr></table>';
}

// gold "XC" reward chip
export function xcChip(xc, label) {
  var n = Number(xc) > 0 ? Number(xc) : 0;
  if (!n) return '';
  return '<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto"><tr>' +
    '<td align="center" ' + dark(C.card, BG_SOLID_IMG) + 'border:1px solid ' + C.gold + ';border-radius:14px;padding:12px 26px;">' +
    '<div style="font-family:' + HEAD + ';font-size:30px;line-height:34px;font-weight:900;color:' + C.gold + ';">+' + n.toLocaleString('en-US') + ' <span style="font-size:16px;letter-spacing:2px;">XC</span></div>' +
    '<div style="font-family:' + FONT + ';font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#b8962f;margin-top:2px;">' + esc(label || 'reward') + '</div>' +
    '</td></tr></table>';
}

// opts: { title, preheader, tag, tagColor, heading, lead, bodyHtml, cta:{label,url}|null, unsubUrl, footNote, footLine }
export function layout(o) {
  var pre = esc(o.preheader || '');
  var cta = o.cta ? '<tr><td class="px" align="center" style="padding:6px 40px 38px;">' + button(o.cta.label, o.cta.url) + '</td></tr>' : '';
  var unsub = o.unsubUrl
    ? '<a href="' + esc(o.unsubUrl) + '" style="color:' + C.mute + ';text-decoration:underline;">Stop these emails</a>'
    : '';
  var foot = o.footNote ? '<div style="margin-bottom:10px;">' + o.footNote + '</div>' : '';
  return '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark">' +
    '<meta http-equiv="X-UA-Compatible" content="IE=edge"><title>' + esc(o.title || BRAND_NAME) + '</title>' +
    '<style>body{margin:0;padding:0;}a{color:' + C.cyan + ';}' +
    '@media only screen and (max-width:620px){.wrap{width:100%!important;}.px{padding-left:22px!important;padding-right:22px!important;}' +
    '.h1{font-size:27px!important;line-height:32px!important;}.art{width:132px!important;height:132px!important;}}</style></head>' +
    '<body style="margin:0;padding:0;">' +
    '<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:' + C.page + ';">' + pre +
    '&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">' +
    '<tr><td align="center" ' + dark(C.page, BG_PAGE_IMG) + 'padding:28px 12px 36px;">' +
    '<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;">' +
    // brand header
    '<tr><td align="center" style="padding:6px 0 26px;">' +
    '<a href="' + BRAND_SITE + '" target="_blank" style="text-decoration:none;"><img src="' + BRAND_LOGO + '" width="400" height="59" alt="' + BRAND_NAME + ' - The Future Learning eXperience" ' +
    'style="display:block;border:0;outline:none;width:400px;max-width:100%;height:auto;font-family:' + HEAD + ';font-size:22px;color:' + C.cyan + ';"></a></td></tr>' +
    // card
    '<tr><td ' + dark(C.card, BG_CARD_IMG) + 'border:1px solid ' + C.cardEdge + ';border-radius:22px;overflow:hidden;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">' +
    '<tr><td height="5" style="height:5px;line-height:5px;font-size:0;background:linear-gradient(90deg,#00f0ff,#8b5cf6,#ffc83d);" bgcolor="#8b5cf6">&nbsp;</td></tr>' +
    '<tr><td class="px" align="center" style="padding:38px 40px 8px;">' + pill(o.tag || '', o.tagColor) + '</td></tr>' +
    '<tr><td class="px" align="center" style="padding:20px 40px 6px;">' +
    '<div class="h1" style="font-family:' + HEAD + ';font-size:34px;line-height:38px;font-weight:900;color:' + C.ink + ';letter-spacing:-0.5px;">' + (o.heading || '') + '</div></td></tr>' +
    (o.lead ? '<tr><td class="px" align="center" style="padding:10px 40px 4px;font-family:' + FONT + ';font-size:16px;line-height:25px;color:' + C.soft + ';">' + o.lead + '</td></tr>' : '') +
    (o.bodyHtml ? '<tr><td class="px" align="center" style="padding:22px 40px 26px;font-family:' + FONT + ';color:' + C.ink + ';">' + o.bodyHtml + '</td></tr>' : '') +
    cta +
    '</table></td></tr>' +
    // footer
    '<tr><td align="center" style="padding:26px 24px 0;font-family:' + FONT + ';font-size:12px;line-height:19px;color:' + C.mute + ';">' +
    foot +
    '<div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:' + C.mute + ';margin-bottom:8px;">Built by</div>' +
    '<a href="' + BRAND_TTT_SITE + '" target="_blank" style="text-decoration:none;"><img src="' + BRAND_TTT_LOGO + '" width="190" height="26" alt="' + BRAND_BY + '" ' +
    'style="display:block;margin:0 auto;border:0;outline:none;width:190px;max-width:100%;height:auto;font-family:' + FONT + ';font-size:14px;color:' + C.soft + ';"></a>' +
    '<div style="margin-top:10px;">' + (o.footLine ? esc(o.footLine) : 'You get this because you are a ' + BRAND_NAME + ' player.') + (unsub ? ' ' + unsub : '') + '</div>' +
    '</td></tr></table></td></tr></table></body></html>';
}
