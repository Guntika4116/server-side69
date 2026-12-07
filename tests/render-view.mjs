import ejs from 'ejs';
import { fileURLToPath } from 'node:url';
import { pages } from '../src/controllers/pageConfig.js';
import { formatTime } from '../src/controllers/webController.js';

export function renderView(pageName, overrides = {}) {
  return ejs.renderFile(fileURLToPath(new URL(`../src/views/${pageName}.ejs`, import.meta.url)), {
    title: pages[pageName].title, pageName, activeNav: pageName,
    user: { id: 1, role: pages[pageName].role, full_name: 'Test user' },
    records: [], record: null, rooms: [], formatTime, ...overrides,
  });
}
