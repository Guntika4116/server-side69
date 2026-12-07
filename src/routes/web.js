import { Router } from 'express';
import { pages } from '../controllers/pageConfig.js';
import { renderPage } from '../controllers/webController.js';

const router = Router();
router.get('/', renderPage('index'));
for (const pageName of Object.keys(pages)) {
  // Keep existing bookmarks, with extension-free URLs available as well.
  router.get([`/${pageName}`, `/${pageName}.html`], renderPage(pageName));
}
export default router;
