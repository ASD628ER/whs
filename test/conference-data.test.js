import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';

const agenda = JSON.parse(await readFile(new URL('../data/agenda.json', import.meta.url), 'utf8'));
const sourcePages = JSON.parse(await readFile(new URL('../data/agenda-source-pages.json', import.meta.url), 'utf8'));
const sourcePagesByNumber = new Map(sourcePages.pages.map(page => [page.number, page]));
const sponsors = JSON.parse(await readFile(new URL('../data/sponsors.json', import.meta.url), 'utf8'));

async function htmlFiles(directory = new URL('../', import.meta.url)) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.isFile() && entry.name.endsWith('.html')) {
      files.push(new URL(entry.name, directory));
    }
  }
  const arabicDirectory = new URL('../ar/', import.meta.url);
  try {
    for (const entry of await readdir(arabicDirectory, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith('.html')) {
        files.push(new URL(entry.name, arabicDirectory));
      }
    }
  } catch {
  }
  return files;
}

function getAttribute(tag, name) {
  return tag.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*(["'])(.*?)\\1`, 'i'))?.[2] ?? null;
}

function getMetaContent(html, key, attribute = 'property') {
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    if (getAttribute(match[0], attribute) === key) {
      return getAttribute(match[0], 'content');
    }
  }
  return null;
}

function decodeHtmlEntities(value) {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"')
    .replaceAll('&#x27;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>');
}

test('agenda separates both official days and references every session page', async () => {
  assert.deepEqual(
    agenda.days.map(day => [day.id, day.date, day.weekday.en]),
    [
      ['day-1', '2026-12-05', 'Saturday'],
      ['day-2', '2026-12-06', 'Sunday']
    ]
  );

  const expectedPages = [
    new Set(Array.from({ length: 28 }, (_, index) => index + 3)),
    new Set(Array.from({ length: 45 }, (_, index) => index + 31))
  ];

  agenda.days.forEach((day, dayIndex) => {
    const sessions = day.tracks.flatMap(track => track.sessions);
    assert.ok(sessions.length > 0);

    const referencedPages = new Set();
    sessions.forEach(session => {
      assert.ok(session.time);
      assert.ok(session.title.en);
      assert.ok(session.title.ar);
      session.pages.forEach(pageNumber => {
        referencedPages.add(pageNumber);
        assert.equal(sourcePagesByNumber.get(pageNumber)?.day, day.id);
      });
    });

    assert.deepEqual(referencedPages, expectedPages[dayIndex]);
  });

  const pageNumbers = sourcePages.pages.map(page => page.number);
  for (let pageNumber = 3; pageNumber <= 75; pageNumber += 1) {
    assert.ok(pageNumbers.includes(pageNumber), `missing official agenda page ${pageNumber}`);
  }

  for (const page of sourcePages.pages) {
    await access(new URL(`../${page.image.replace(/^\/+/, '')}`, import.meta.url));
  }
});

test('official sponsor tiers retain the PDF order and classifications', async () => {
  assert.deepEqual(
    sponsors.tiers.map(tier => [tier.id, tier.sponsors.length]),
    [
      ['platinum', 1],
      ['gold', 5],
      ['silver', 3],
      ['bronze', 12],
      ['supporting', 4]
    ]
  );

});

test('official entity logos remain available at the end of the partners page', async () => {
  assert.equal(sponsors.unclassifiedProjectLogos.length, 15);
  for (const filename of sponsors.unclassifiedProjectLogos) {
    await access(new URL(`../assets/partners/${filename}`, import.meta.url));
  }
});

test('supplied sponsor logos match known tiers', async () => {
  assert.equal(sponsors.sponsorLogos.HPG, 'hpg.jpeg');
  assert.notEqual(sponsors.sponsorLogos.HPG, sponsors.sponsorLogos['Marcyrl Group']);

  const tierNames = new Set(sponsors.tiers.flatMap(tier => tier.sponsors));
  const expectedTiers = {
    'Alfa Labs': 'bronze',
    'Alfa Medical Group (AMG)': 'bronze',
    'ACDIMA International Trading (AIT)': 'bronze',
    AMOUN: 'bronze',
    'Arab Engineering Office': 'supporting',
    Astellas: 'gold',
    AstraZeneca: 'silver',
    Bayer: 'bronze',
    'EVA Pharma': 'gold',
    'EIPICO 3': 'supporting',
    HPG: 'bronze',
    'Johnson & Johnson': 'silver',
    'Marcyrl Group': 'platinum',
    'Alfa Scan': 'bronze',
    Minapharm: 'bronze',
    'Macro Pharmaceuticals': 'supporting',
    Nerhadou: 'bronze',
    Novartis: 'gold',
    Pharco: 'bronze',
    Pfizer: 'silver',
    Roche: 'gold',
    Sanofi: 'gold',
    Servier: 'bronze',
    Viatris: 'bronze',
    'Boehringer Ingelheim': 'supporting'
  };

  assert.deepEqual(
    Object.keys(sponsors.sponsorLogos).sort(),
    [
      'ACDIMA International Trading (AIT)',
      'Alfa Labs',
      'Alfa Medical Group (AMG)',
      'AMOUN',
      'Arab Engineering Office',
      'Astellas',
      'AstraZeneca',
      'Alfa Scan',
      'Bayer',
      'Boehringer Ingelheim',
      'EIPICO 3',
      'EVA Pharma',
      'HPG',
      'Johnson & Johnson',
      'Marcyrl Group',
      'Macro Pharmaceuticals',
      'Minapharm',
      'Nerhadou',
      'Novartis',
      'Pharco',
      'Pfizer',
      'Roche',
      'Sanofi',
      'Servier',
      'Viatris'
    ].sort()
  );

  for (const [name, tierId] of Object.entries(expectedTiers)) {
    assert.ok(
      sponsors.tiers.find(tier => tier.id === tierId)?.sponsors.includes(name),
      `${name} must remain in the ${tierId} tier`
    );
  }

  for (const [name, filename] of Object.entries(sponsors.sponsorLogos)) {
    await access(new URL(`../assets/partners/${filename}`, import.meta.url));
    assert.ok(tierNames.has(name), `${name} needs an official sponsor tier`);
  }
});

test('all public pages have unique IDs, image alt text, and resolvable local links', async () => {
  for (const pageUrl of await htmlFiles()) {
    const html = await readFile(pageUrl, 'utf8');
    const ids = [...html.matchAll(/\bid\s*=\s*"([^"]+)"/gi)].map(match => match[1]);
    assert.equal(new Set(ids).size, ids.length, `duplicate ID in ${pageUrl.pathname}`);

    for (const link of html.matchAll(/<a\b[^>]*\btarget\s*=\s*["']_blank["'][^>]*>/gi)) {
      const rel = link[0].match(/\brel\s*=\s*["']([^"']*)["']/i)?.[1].split(/\s+/) ?? [];
      assert.ok(rel.includes('noopener'), `missing noopener on external link in ${pageUrl.pathname}`);
      assert.ok(rel.includes('noreferrer'), `missing noreferrer on external link in ${pageUrl.pathname}`);
    }

    for (const imageTag of html.matchAll(/<img\b[^>]*>/gi)) {
      assert.match(imageTag[0], /\balt\s*=/i, `missing alt attribute in ${pageUrl.pathname}`);
    }

    for (const match of html.matchAll(/(?:src|href)\s*=\s*"([^"#?]+)"/gi)) {
      const reference = match[1];
      if (/^(?:https?:|mailto:|tel:|javascript:|data:)/i.test(reference)) {
        continue;
      }
      await access(new URL(reference, pageUrl));
    }
  }
});

test('all public pages have complete SEO and social share metadata', async () => {
  const projectRoot = new URL('../', import.meta.url).pathname;

  for (const pageUrl of await htmlFiles()) {
    const html = await readFile(pageUrl, 'utf8');
    const relativePath = pageUrl.pathname.slice(projectRoot.length);
    const expectedUrl = relativePath === 'index.html'
      ? 'https://whs-egy.com/'
      : relativePath === 'ar/index.html'
        ? 'https://whs-egy.com/ar/'
        : `https://whs-egy.com/${relativePath}`;
    const title = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]
      ?.replace(/<[^>]*>/g, '')
      .trim();
    const description = getMetaContent(html, 'description', 'name');
    const ogTitle = getMetaContent(html, 'og:title');
    const ogDescription = getMetaContent(html, 'og:description');
    const ogUrl = getMetaContent(html, 'og:url');
    const ogImage = getMetaContent(html, 'og:image');

    assert.ok(title, `missing title in ${relativePath}`);
    assert.ok(description, `missing description in ${relativePath}`);
    assert.equal(decodeHtmlEntities(ogTitle ?? ''), decodeHtmlEntities(title), `og:title in ${relativePath}`);
    assert.equal(decodeHtmlEntities(ogDescription ?? ''), decodeHtmlEntities(description), `og:description in ${relativePath}`);
    assert.equal(ogUrl, expectedUrl, `og:url in ${relativePath}`);
    assert.equal(getMetaContent(html, 'og:type'), 'website');
    assert.equal(getMetaContent(html, 'og:image:type'), 'image/webp');
    assert.equal(getMetaContent(html, 'og:image:width'), '1536');
    assert.equal(getMetaContent(html, 'og:image:height'), '1024');
    assert.equal(getMetaContent(html, 'twitter:card', 'name'), 'summary_large_image');
    assert.equal(
      decodeHtmlEntities(getMetaContent(html, 'twitter:title', 'name') ?? ''),
      decodeHtmlEntities(title)
    );
    assert.equal(
      decodeHtmlEntities(getMetaContent(html, 'twitter:description', 'name') ?? ''),
      decodeHtmlEntities(description)
    );
    assert.equal(getMetaContent(html, 'twitter:image', 'name'), ogImage);

    const imageUrl = new URL(ogImage);
    assert.equal(imageUrl.origin, 'https://whs-egy.com');
    assert.equal(imageUrl.pathname, '/assets/conference.webp');
    await access(new URL('../assets/conference.webp', import.meta.url));
  }
});

test('public pages have one h1 and discernible links and buttons', async () => {
  for (const pageUrl of await htmlFiles()) {
    const html = await readFile(pageUrl, 'utf8');
    assert.equal([...html.matchAll(/<h1\b/gi)].length, 1, `expected one h1 in ${pageUrl.pathname}`);

    for (const match of html.matchAll(/<(a|button)\b([^>]*)>([\s\S]*?)<\/\1>/gi)) {
      const [, tag, attributes, contents] = match;
      const ariaLabel = getAttribute(attributes, 'aria-label')?.trim();
      const title = getAttribute(attributes, 'title')?.trim();
      const imageText = [...contents.matchAll(/<img\b[^>]*>/gi)]
        .map(image => getAttribute(image[0], 'alt') ?? '')
        .join(' ');
      const text = decodeHtmlEntities(
        contents
          .replace(/<img\b[^>]*>/gi, ' ')
          .replace(/<[^>]*>/g, ' ')
          .replace(/\s+/g, ' ')
      ).trim();
      assert.ok(
        ariaLabel || title || text || imageText.trim(),
        `unnamed ${tag} in ${pageUrl.pathname}`
      );
    }
  }
});

test('registration and contact controls have associated accessible names', async () => {
  const pages = [
    new URL('../registration.html', import.meta.url),
    new URL('../ar/registration.html', import.meta.url),
    new URL('../contact.html', import.meta.url),
    new URL('../ar/contact.html', import.meta.url)
  ];

  for (const pageUrl of pages) {
    const html = await readFile(pageUrl, 'utf8');
    for (const match of html.matchAll(/<(input|select|textarea)\b[^>]*>/gi)) {
      const tag = match[0];
      const type = getAttribute(tag, 'type')?.toLowerCase();
      if (type === 'hidden' || getAttribute(tag, 'aria-hidden') === 'true') {
        continue;
      }

      const id = getAttribute(tag, 'id');
      const hasLabel = id && new RegExp(
        `<label\\b[^>]*\\bfor=["']${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`,
        'i'
      ).test(html);
      assert.ok(
        hasLabel || getAttribute(tag, 'aria-label')?.trim(),
        `unnamed ${match[1]} in ${pageUrl.pathname}`
      );
    }
  }
});

test('shared styles prevent horizontal overflow and preserve visible keyboard focus', async () => {
  const [siteCss, sponsorsCss] = await Promise.all([
    readFile(new URL('../assets/style.css', import.meta.url), 'utf8'),
    readFile(new URL('../assets/sponsors.css', import.meta.url), 'utf8')
  ]);

  assert.match(siteCss, /html\s*,\s*body\s*\{\s*overflow-x:\s*clip\s*;/i);
  assert.match(siteCss, /--muted:\s*var\(--deep\)/i);
  assert.doesNotMatch(siteCss, /\bwidth:\s*100vw\b/i);
  assert.match(siteCss, /width:\s*min\(\s*320px\s*,\s*calc\(100vw\s*-\s*48px\)\s*\)/i);
  assert.match(siteCss, /:focus-visible/i);
  assert.doesNotMatch(siteCss, /outline\s*:\s*(?:none|0)\s*;/i);
  assert.match(sponsorsCss, /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/i);
  assert.match(sponsorsCss, /@media\s*\(max-width:\s*380px\)/i);
});

test('program rendering uses safe DOM APIs instead of HTML-parsing sinks', async () => {
  const programScript = await readFile(new URL('../program.js', import.meta.url), 'utf8');
  assert.doesNotMatch(
    programScript,
    /\b(?:innerHTML|outerHTML|insertAdjacentHTML)\b|document\.write|(?:\beval\s*\(|\bnew\s+Function\b)/
  );
});

test('registration pages show a closed notice and no longer accept submissions', async () => {
  const pages = await Promise.all([
    readFile(new URL('../registration.html', import.meta.url), 'utf8'),
    readFile(new URL('../ar/registration.html', import.meta.url), 'utf8')
  ]);

  assert.match(pages[0], /<h1>Registration is Now Closed<\/h1>/);
  assert.match(
    pages[0],
    /Thank you for your interest in the Women’s Health Summit\. Registration for this edition has officially closed\./
  );
  assert.equal((pages[0].match(/Thank you for your interest/g) ?? []).length, 1);
  assert.match(pages[0], /href="sponsors\.html"[^>]*>View Our Partners<\/a>/);
  assert.match(pages[1], /<h1>تم قفل التسجيل<\/h1>/);
  assert.match(
    pages[1],
    /مع التقدير للاهتمام بالمؤتمر الطبي لصحة المرأة، أُغلق التسجيل لهذه النسخة رسميًا\./
  );
  assert.equal((pages[1].match(/مع التقدير للاهتمام بالمؤتمر الطبي لصحة المرأة/g) ?? []).length, 1);
  for (const html of pages) {
    assert.doesNotMatch(html, /<form\b|data-registration-form/i);
    assert.doesNotMatch(html, /fees\.html|View Participation Fees|الاطلاع على رسوم الاشتراك/i);
  }
  assert.match(pages[1], /href="sponsors\.html"[^>]*>الشركاء والجهات الداعمة<\/a>/);
});

test('fee pages show a closed notice in both languages', async () => {
  const [englishPage, arabicPage] = await Promise.all([
    readFile(new URL('../fees.html', import.meta.url), 'utf8'),
    readFile(new URL('../ar/fees.html', import.meta.url), 'utf8')
  ]);

  assert.match(englishPage, /<h1>Participation fees are <em>closed<\/em><\/h1>/);
  assert.match(englishPage, /Registration for this edition has closed, and participation fee information is no longer available\./);
  assert.match(arabicPage, /<h1>أُغلقت صفحة <em>رسوم الاشتراك<\/em><\/h1>/);
  assert.match(arabicPage, /أُغلق التسجيل لهذه النسخة، ولم تعد معلومات رسوم المشاركة متاحة\./);
  assert.doesNotMatch(englishPage, /coming soon|Fee details will be announced/i);
  assert.doesNotMatch(arabicPage, /قريبًا|تفاصيل الرسوم ستُعلن لاحقًا/);
});

test('program pages omit the program update notice in both languages', async () => {
  const pages = await Promise.all([
    readFile(new URL('../program.html', import.meta.url), 'utf8'),
    readFile(new URL('../program-ar.html', import.meta.url), 'utf8'),
    readFile(new URL('../ar/program.html', import.meta.url), 'utf8')
  ]);

  for (const html of pages) {
    assert.doesNotMatch(html, /program-update|PROGRAM UPDATE|تحديث البرنامج|Detailed session titles|سيتم الإعلان عن عناوين الجلسات/i);
  }
});

test('Arabic pages omit small introductory labels', async () => {
  const pages = (await htmlFiles()).filter(pageUrl => (
    pageUrl.pathname.includes('/ar/') || pageUrl.pathname.endsWith('/program-ar.html')
  ));
  const introLabelClass = /\bclass=["'][^"']*\b(?:eyebrow|section-label|cinematic-kicker|about-hero-overline|official-authority-kicker|official-sector-kicker|organizer-label)\b/i;

  for (const pageUrl of pages) {
    const html = await readFile(pageUrl, 'utf8');
    assert.doesNotMatch(html, introLabelClass, `small introductory label remains in ${pageUrl.pathname}`);
  }
});

test('English pages omit small introductory labels', async () => {
  const pages = await htmlFiles();
  const introLabelClass = /\bclass=["'][^"']*\b(?:eyebrow|section-label|cinematic-kicker|about-hero-overline|official-authority-kicker|official-sector-kicker|organizer-label)\b/i;

  for (const pageUrl of pages) {
    const html = await readFile(pageUrl, 'utf8');
    if (!/<html\b[^>]*\blang=["']en["']/i.test(html)) {
      continue;
    }
    assert.doesNotMatch(html, introLabelClass, `small introductory label remains in ${pageUrl.pathname}`);
  }
});

test('homepage hero identifies the third edition', async () => {
  const pages = await Promise.all([
    readFile(new URL('../index.html', import.meta.url), 'utf8'),
    readFile(new URL('../ar/index.html', import.meta.url), 'utf8')
  ]);

  for (const html of pages) {
    assert.match(html, /<p class="hero-edition" aria-label="The 3rd Edition \| النسخة الثالثة">/);
    assert.match(html, /The 3rd Edition/);
    assert.match(html, /النسخة الثالثة/);
  }
});

test('organizer homepage links open the company website safely', async () => {
  const pages = await Promise.all([
    readFile(new URL('../index.html', import.meta.url), 'utf8'),
    readFile(new URL('../ar/index.html', import.meta.url), 'utf8')
  ]);

  for (const html of pages) {
    assert.match(html, /<section class="organizer-section" aria-labelledby="organizer-title">/);
    assert.match(html, /<h2 id="organizer-title">Science Event Management<\/h2>/);
    assert.match(html, /<a class="organizer-link" href="https:\/\/science\.elmawy\.com\/" target="_blank" rel="noopener noreferrer">/);
  }
});

test('English and Arabic pages preserve language switch parity', async () => {
  for (const pageUrl of await htmlFiles()) {
    const html = await readFile(pageUrl, 'utf8');
    if (!html.includes('class="language-switch"')) {
      continue;
    }
    assert.match(
      html,
      /class="language-switch"[^>]*(?:lang="(?:en|ar)")/i,
      `language switch needs lang metadata in ${pageUrl.pathname}`
    );
  }
});

test('public agenda pages keep source references out of the visitor interface', async () => {
  const [agendaScript, englishPage, arabicPage] = await Promise.all([
    readFile(new URL('../assets/agenda.js', import.meta.url), 'utf8'),
    readFile(new URL('../agenda.html', import.meta.url), 'utf8'),
    readFile(new URL('../ar/agenda.html', import.meta.url), 'utf8')
  ]);

  assert.doesNotMatch(agendaScript, /PDF|pageData|session\.notes|session\.pages/i);
  assert.doesNotMatch(englishPage, /PDF|page numbers/i);
  assert.doesNotMatch(arabicPage, /PDF|صفحة|ملف/i);
});

test('all integrated people have matching source crops and verification records', async () => {
  let peopleCount = 0;

  for (const day of agenda.days) {
    for (const track of day.tracks) {
      for (const session of track.sessions) {
        for (const role of ['chairpersons', 'moderators', 'speakers', 'panelists', 'facilitators']) {
          for (const person of session[role] || []) {
            peopleCount += 1;
            assert.ok(person.name, `missing person name in ${session.title.en}`);
            if (person.image) {
              assert.ok(
                /^Official agenda,/.test(person.imageVerification?.source || '')
                || /^User-provided official portrait/.test(person.imageVerification?.source || '')
              );
              assert.ok(
                ['verified-from-page-layout', 'verified-by-user'].includes(
                  person.imageVerification?.status
                )
              );
              await access(new URL(`..${person.image}`, import.meta.url));
            }
          }
        }
      }
    }
  }

  assert.equal(peopleCount, 198);
});
