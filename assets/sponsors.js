const sponsorScriptUrl = new URL(document.currentScript.src);
const sponsorsRootUrl = new URL('../', sponsorScriptUrl);
const sponsorsLocale = document.documentElement.lang === 'ar' ? 'ar' : 'en';
const sponsorsRoot = document.querySelector('[data-sponsors]');

function createSponsorElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) {
    element.className = className;
  }
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
}

function createSponsorLogo(filename, name, className) {
  const image = createSponsorElement('img', className);
  const logoUrl = new URL(`assets/partners/${filename}`, sponsorsRootUrl);
  if (
    filename === 'astrazeneca.webp'
    || filename === 'bayer.webp'
    || filename === 'minapharm.webp'
    || filename === 'macro-pharmaceuticals.webp'
    || filename === 'marcyrl-group.webp'
  ) {
    logoUrl.searchParams.set('v', '2');
  }
  image.src = logoUrl.href;
  image.alt = name;
  image.loading = 'lazy';
  image.decoding = 'async';
  return image;
}

async function loadSponsors() {
  if (!sponsorsRoot) {
    return;
  }

  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 10000);
    let response;
    try {
      response = await fetch(new URL('data/sponsors.json', sponsorsRootUrl), { signal: controller.signal });
    } finally {
      window.clearTimeout(timeoutId);
    }
    if (!response.ok) {
      throw new Error('Unable to load sponsor information.');
    }

    const data = await response.json();
    const tiers = createSponsorElement('div', 'sponsor-tiers');

    data.tiers.forEach(tier => {
      const section = createSponsorElement('section', `sponsor-tier sponsor-tier-${tier.id}`);
      const heading = createSponsorElement('div', 'sponsor-tier-heading');
      const title = createSponsorElement('h2', '', tier.name[sponsorsLocale]);
      heading.append(title);

      const list = createSponsorElement('ul', 'sponsor-tier-list');
      tier.sponsors.forEach(name => {
        const item = createSponsorElement('li', 'sponsor-card');
        const logo = data.sponsorLogos[name];
        if (logo) {
          item.append(createSponsorLogo(logo, name, 'sponsor-tier-logo'));
        }
        item.append(createSponsorElement('span', 'sponsor-card-name', name));
        list.append(item);
      });

      section.append(heading, list);
      tiers.append(section);
    });

    const officialEntities = createSponsorElement('section', 'official-entities');
    const entityHeading = createSponsorElement('div', 'sponsor-tier-heading');
    entityHeading.append(
      createSponsorElement(
        'h2',
        '',
        sponsorsLocale === 'ar' ? 'جهات رسمية' : 'Official Entities'
      )
    );

    const entityGrid = createSponsorElement('div', 'official-entity-grid');
    data.unclassifiedProjectLogos.forEach(filename => {
      const card = createSponsorElement('figure', 'official-entity-card');
      card.append(createSponsorLogo(
        filename,
        sponsorsLocale === 'ar' ? 'جهة رسمية' : 'Official Entity',
        'official-entity-logo'
      ));
      entityGrid.append(card);
    });

    officialEntities.append(entityHeading, entityGrid);
    sponsorsRoot.replaceChildren(tiers, officialEntities);
  } catch (error) {
    console.error('WHS sponsor data error:', error);
    sponsorsRoot.textContent = sponsorsLocale === 'ar'
      ? 'تعذّر تحميل معلومات الشركاء الاستراتيجيين والرعاة. يُرجى إعادة المحاولة لاحقًا.'
      : 'Sponsor information could not be loaded. Please try again later.';
    sponsorsRoot.classList.add('sponsor-load-error');
  }
}

loadSponsors();
