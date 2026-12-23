import { LOTS, PERSON } from './content';

/** The same content as plain HTML. `visit` and `back` are null when 3D is unavailable. */
export function buildPage(root: HTMLElement, visit: ((id: string) => void) | null, back: (() => void) | null): void {
  root.innerHTML = `
    <header><h1>${PERSON.name}</h1><p>${visit ? 'The whole street as a page. Every section matches a lot in the 3D version.' : 'This browser could not start the 3D street, so here is everything as a page.'}</p>
    <p class="links">${back ? '<button type="button" data-back>Return to 3D</button>' : ''}<a href="${PERSON.github}">GitHub</a></p></header>
    <ul class="index">${LOTS.map((l) => `<li><a href="#p-${l.id}" style="--lot:${l.colour}">${l.name}</a></li>`).join('')}</ul>
    ${LOTS.map((l) => `<section id="p-${l.id}" style="--lot:${l.colour};--on:${l.on}"><div class="head"><h2>${l.name}</h2><p>${l.line}</p></div>
      <ol>${l.steps.map((s) => `<li><h3>${s.title}</h3><p>${s.body}</p></li>`).join('')}</ol>
      <p class="status">${l.status} Built with ${l.tech}.</p>
      <p class="links">${visit ? `<button type="button" data-visit="${l.id}">Walk through it in 3D</button>` : ''}${l.links.map((x) => `<a href="${x.href}" target="_blank" rel="noopener">${x.label}</a>`).join('')}</p></section>`).join('')}`;
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement; if (t.dataset.visit) visit?.(t.dataset.visit); else if ('back' in t.dataset) back?.();
    const a = t.closest<HTMLAnchorElement>('.index a'); if (a) { e.preventDefault(); document.getElementById(a.hash.slice(1))?.scrollIntoView(); }
  });
}
