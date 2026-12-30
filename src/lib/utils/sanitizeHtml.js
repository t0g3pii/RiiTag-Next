import xss from 'xss';

const { FilterXSS, getDefaultWhiteList } = xss;

// For the texts which admins write in the editor. Anything which is not on the
// allow list is dropped, including event handlers and javascript: links.
const allowed = getDefaultWhiteList();
allowed.a = [...allowed.a, 'rel'];

const filter = new FilterXSS({
  whiteList: allowed,
  stripIgnoreTag: true,
  stripIgnoreTagBody: ['script', 'style'],
});

export function sanitizeHtml(html) {
  return typeof html === 'string' ? filter.process(html) : '';
}
