(() => {
  'use strict';

  const year = document.querySelector('#year');
  if (year) year.textContent = String(new Date().getFullYear());
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Keep content visible when animations are unavailable or disabled.
  if (!reduceMotion.matches && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.05 });
    document.documentElement.classList.add('motion-ready');
    document.querySelectorAll('.reveal').forEach(element => observer.observe(element));
    reduceMotion.addEventListener('change', event => {
      if (event.matches) {
        document.documentElement.classList.remove('motion-ready');
        observer.disconnect();
      }
    });
  }

  const navigation = [...document.querySelectorAll('.site-nav a[href^="#"]')];
  const sections = navigation.map(link => document.querySelector(link.hash)).filter(Boolean);
  let scheduled = false;
  const updateNavigation = () => {
    scheduled = false;
    let active = sections[0];
    for (const section of sections) {
      if (section.getBoundingClientRect().top <= 150) active = section;
    }
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8) {
      active = sections[sections.length - 1];
    }
    navigation.forEach(link => {
      const selected = link.hash === `#${active?.id}`;
      link.classList.toggle('active', selected);
      if (selected) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  };
  const queueNavigation = () => {
    if (!scheduled) { scheduled = true; requestAnimationFrame(updateNavigation); }
  };
  window.addEventListener('scroll', queueNavigation, { passive: true });
  window.addEventListener('resize', queueNavigation);
  updateNavigation();

  const readData = async path => {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`Cannot load ${path}: ${response.status}`);
    return response.json();
  };
  const cleanText = value => typeof value === 'string' ? value.trim() : '';
  const localImage = value => {
    const path = cleanText(value);
    if (!path) return null;
    try {
      const url = new URL(path, document.baseURI);
      return url.origin === location.origin && /\.(?:avif|webp|png|jpe?g)$/i.test(url.pathname) ? url.href : null;
    } catch { return null; }
  };
  const externalLink = value => {
    try {
      const url = new URL(cleanText(value));
      return url.protocol === 'https:' ? url.href : null;
    } catch { return null; }
  };

  const loadSite = async () => {
    const data = await readData('data/site.json');
    const portraitUrl = localImage(data?.portrait?.src);
    if (portraitUrl) {
      const portrait = document.querySelector('#portrait-image');
      portrait.addEventListener('load', () => {
        portrait.hidden = false;
        document.querySelector('.portrait-monogram').hidden = true;
      }, { once: true });
      portrait.alt = cleanText(data.portrait.alt) || 'Victor Manuel Torres Vega';
      portrait.src = portraitUrl;
    }
    const project = data?.project || {};
    const links = document.querySelector('#project-links');
    for (const [key, label] of [['repository', 'View code on GitHub'], ['demo', 'Watch the demo']]) {
      const url = externalLink(project[key]);
      if (!url) continue;
      const anchor = document.createElement('a');
      anchor.className = 'button button-secondary';
      anchor.href = url;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.textContent = label;
      links.append(anchor);
      links.hidden = false;
    }
    const projectImage = localImage(project.image);
    if (projectImage) {
      const image = document.querySelector('#project-image');
      image.addEventListener('load', () => { document.querySelector('#project-media').hidden = false; }, { once: true });
      image.alt = cleanText(project.imageAlt) || 'PlateCheckMX project';
      image.src = projectImage;
      document.querySelector('#project-caption').textContent = cleanText(project.caption);
    }
  };

  const loadGallery = async () => {
    const photos = await readData('data/gallery.json');
    if (!Array.isArray(photos)) throw new Error('The gallery must be a JSON array.');
    const gallery = document.querySelector('#photo-gallery');
    for (const photo of photos) {
      if (!photo || typeof photo !== 'object') continue;
      const src = localImage(photo.src);
      const alt = cleanText(photo.alt);
      if (!src || !alt) continue;
      const figure = document.createElement('figure');
      figure.className = 'gallery-card';
      const image = document.createElement('img');
      image.src = src;
      image.alt = alt;
      image.loading = 'lazy';
      image.decoding = 'async';
      image.width = 1200;
      image.height = 900;
      image.addEventListener('error', () => {
        figure.remove();
        gallery.hidden = !gallery.childElementCount;
      }, { once: true });
      const caption = document.createElement('figcaption');
      if (cleanText(photo.title)) {
        const title = document.createElement('h3');
        title.textContent = cleanText(photo.title);
        caption.append(title);
      }
      if (cleanText(photo.caption)) {
        const description = document.createElement('p');
        description.textContent = cleanText(photo.caption);
        caption.append(description);
      }
      figure.append(image, caption);
      gallery.append(figure);
    }
    gallery.hidden = !gallery.childElementCount;
  };

  // Log media errors without interrupting the page.
  Promise.allSettled([loadSite(), loadGallery()]).then(results => {
    results.forEach(result => {
      if (result.status === 'rejected') console.warn('Optional portfolio media:', result.reason.message);
    });
  });
})();
