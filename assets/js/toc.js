/**
 * Table of Contents generator
 * Collects h2 and h3 headings and builds a nested list of links.
 *
 * Usage:
 *   <nav id="toc"></nav>
 *   <script src="toc.js"></script>
 *
 * Or customize:
 *   buildTOC({ container: 'article', target: '#toc', scrollSpy: true });
 */
(function () {
  'use strict';

  function slugify(text) {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'section';
  }

  function ensureUniqueId(heading, used) {
    let id = heading.id || slugify(heading.textContent);
    let candidate = id;
    let n = 2;
    while (used.has(candidate) || (document.getElementById(candidate) && document.getElementById(candidate) !== heading)) {
      candidate = id + '-' + n++;
    }
    used.add(candidate);
    heading.id = candidate;
    return candidate;
  }

  let called = false;

  function buildTOC(options) {
    called = true;
    const opts = Object.assign({
      container: 'body',          // where to look for headings (selector or element)
      target: '#toc',             // where to render the TOC (selector or element)
      selector: 'h2, h3',         // which headings to include
      exclude: 'h1, .no-toc',     // headings matching this selector are skipped
      listType: 'ul',             // 'ul' or 'ol'
      title: 'Table of Contents', // set to '' or null to omit
      activeClass: 'active',
      scrollSpy: true,            // highlight the current section while scrolling
      smoothScroll: true,
      minHeadings: 1              // don't render if fewer headings than this
    }, options);

    const root = typeof opts.container === 'string'
      ? document.querySelector(opts.container)
      : opts.container;
    const target = typeof opts.target === 'string'
      ? document.querySelector(opts.target)
      : opts.target;

    if (!root || !target) {
      console.warn('buildTOC: could not find', !root ? 'container ' + opts.container : 'target ' + opts.target);
      return null;
    }

    // Skip headings inside the TOC itself
    const headings = Array.from(root.querySelectorAll(opts.selector))
      .filter(function (h) {
        return !target.contains(h) &&
          h.textContent.trim() &&
          !(opts.exclude && h.matches(opts.exclude));
      });

    if (headings.length < opts.minHeadings) return null;

    const used = new Set();
    const links = [];
    const rootList = document.createElement(opts.listType);
    let currentH2Item = null;
    let currentSubList = null;

    headings.forEach(function (h) {
      const id = ensureUniqueId(h, used);
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = '#' + id;
      a.textContent = h.textContent.trim();
      li.appendChild(a);
      links.push({ link: a, heading: h });

      if (h.tagName === 'H3' && currentH2Item) {
        // Nest h3 under the most recent h2
        if (!currentSubList) {
          currentSubList = document.createElement(opts.listType);
          currentH2Item.appendChild(currentSubList);
        }
        currentSubList.appendChild(li);
      } else {
        // h2 (or an h3 with no preceding h2) goes at the top level
        rootList.appendChild(li);
        if (h.tagName === 'H2') {
          currentH2Item = li;
          currentSubList = null;
        }
      }
    });

    target.innerHTML = '';
    if (opts.title) {
      const titleEl = document.createElement('p');
      titleEl.className = 'toc-title';
      titleEl.textContent = opts.title;
      target.appendChild(titleEl);
    }
    target.appendChild(rootList);

    // Smooth scrolling
    if (opts.smoothScroll) {
      target.addEventListener('click', function (e) {
        const a = e.target.closest('a[href^="#"]');
        if (!a) return;
        const dest = document.getElementById(decodeURIComponent(a.hash.slice(1)));
        if (!dest) return;
        e.preventDefault();
        dest.scrollIntoView({ behavior: 'smooth', block: 'start' });
        history.pushState(null, '', a.hash);
      });
    }

    // Scroll spy
    if (opts.scrollSpy && 'IntersectionObserver' in window) {
      let activeLink = null;
      const setActive = function (link) {
        if (activeLink === link) return;
        if (activeLink) activeLink.classList.remove(opts.activeClass);
        activeLink = link;
        if (activeLink) activeLink.classList.add(opts.activeClass);
      };

      const visible = new Set();
      const observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) visible.add(entry.target);
          else visible.delete(entry.target);
        });
        // Pick the first visible heading in document order
        const first = links.find(function (item) { return visible.has(item.heading); });
        if (first) setActive(first.link);
      }, { rootMargin: '0px 0px -70% 0px', threshold: 0 });

      links.forEach(function (item) { observer.observe(item.heading); });
    }

    return target;
  }

  // Expose globally and auto-run when a #toc element exists
  window.buildTOC = buildTOC;

  function init() {
    if (!called && document.querySelector('#toc')) buildTOC();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();