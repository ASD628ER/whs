const speakersScriptUrl = new URL(document.currentScript.src);
const siteRootUrl = new URL('../', speakersScriptUrl);
const locale = document.documentElement.lang === 'ar' ? 'ar' : 'en';

const labels = {
  en: {
    loading: 'Loading speakers…',
    loadError: 'Speaker information could not be loaded.',
    noResults: 'No matching speakers found.',
    people: 'speakers and chairs',
    roles: {
      speakers: 'Speaker',
      moderators: 'Moderator',
      chairpersons: 'Chair',
      panelists: 'Panelist',
      facilitators: 'Facilitator'
    }
  },
  ar: {
    loading: 'جارٍ تحميل الهيئة العلمية والمتحدثين…',
    loadError: 'تعذر تحميل بيانات الهيئة العلمية والمتحدثين.',
    noResults: 'لا توجد نتائج مطابقة لمعايير البحث.',
    people: 'من المتحدثين والخبراء',
    roles: {
      speakers: 'متحدث',
      moderators: 'مدير الجلسة',
      chairpersons: 'رئيس الجلسة',
      panelists: 'عضو جلسة نقاشية',
      facilitators: 'ميسّر جلسة'
    }
  }
};

const roleKeys = ['speakers', 'moderators', 'chairpersons', 'panelists', 'facilitators'];

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function slug(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function cleanPersonText(value) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[.;،؛]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function sessionAnchor(day, track, session) {
  return `agenda-session-${slug(`${day.id}-${track.id}-${session.time}-${session.title.en}`)}`;
}

function positionRank(person) {
  const position = `${person.title || ''} ${person.affiliation || ''} ${person.name || ''}`.toUpperCase();

  if (position.includes('CONFERENCE PRESIDENT') && !position.includes('VICE')) return 0;
  if (position.includes('VICE PRESIDENT') || position.includes('DEPUTY PRESIDENT')) return 1;
  if (/(^| )PRESIDENT($|[,; ])/i.test(position) || position.includes('DEAN')) return 2;
  if (position.includes('DIRECTOR') || position.includes('HEAD') || position.includes('CHAIRMAN')) return 3;
  if (position.includes('PROFESSOR') || position.includes('PROF.') || position.includes('EMERITUS')) return 4;
  if (position.includes('SENIOR CONSULTANT')) return 5;
  if (position.includes('CONSULTANT')) return 6;
  if (position.includes('MAJ. GEN')) return 7;
  if (position.includes('BRIG. GEN') || position.includes('GENERAL')) return 8;
  if (position.includes('COL.')) return 9;
  if (position.includes('LT. COL')) return 10;
  return 11;
}

function buildPeople(agenda) {
  const people = new Map();

  agenda.days.forEach(day => {
    day.tracks.forEach(track => {
      track.sessions.forEach(session => {
        roleKeys.forEach(roleKey => {
          (session[roleKey] || []).forEach(person => {
            if (!person || typeof person.name !== 'string' || !person.name.trim()) {
              return;
            }
            const key = person.name.trim().toUpperCase();
            if (!people.has(key)) {
              people.set(key, {
                name: person.name,
                title: person.title || '',
                affiliation: person.affiliation || '',
                roles: new Set(),
                sessions: []
              });
            }

            const record = people.get(key);
            record.roles.add(roleKey);
            record.sessions.push({ day, track, session, role: roleKey });
            if (!record.title && person.title) record.title = person.title;
            if (!record.affiliation && person.affiliation) record.affiliation = person.affiliation;
          });
        });
      });
    });
  });

  return [...people.values()].sort((a, b) => {
    const rankDifference = positionRank(a) - positionRank(b);
    if (rankDifference !== 0) return rankDifference;
    return a.name.localeCompare(b.name, locale === 'ar' ? 'ar' : 'en');
  });
}

function createPersonCard(person) {
  const card = element('article', 'speaker-card');
  const copy = element('div', 'speaker-copy');

  copy.append(element('h3', '', cleanPersonText(person.name)));
  const title = cleanPersonText(person.title);
  const affiliation = cleanPersonText(person.affiliation);
  if (title) copy.append(element('p', 'speaker-title', title));
  if (affiliation) copy.append(element('p', 'speaker-affiliation', affiliation));

  const roleNames = [...person.roles].map(role => labels[locale].roles[role]).join(' · ');
  if (roleNames) copy.append(element('p', 'speaker-role', roleNames));

  const sessionList = element('div', 'speaker-sessions');
  person.sessions.forEach(({ day, track, session }) => {
    const link = element('a', 'speaker-session-link');
    const url = new URL(locale === 'ar' ? 'ar/agenda.html' : 'agenda.html', siteRootUrl);
    url.searchParams.set('day', day.id);
    url.hash = sessionAnchor(day, track, session);
    link.href = url.href;
    link.append(
      element('span', 'speaker-session-day', `${day.title[locale]} · ${track.name[locale]}`),
      element('strong', '', session.title[locale]),
      element('span', 'speaker-session-time', session.time)
    );
    sessionList.append(link);
  });

  copy.append(sessionList);
  card.append(copy);
  return card;
}

async function loadSpeakers() {
  const grid = document.querySelector('[data-speakers]');
  const summary = document.querySelector('[data-speakers-summary]');
  const search = document.querySelector('[data-speaker-search]');
  const dayButtons = [...document.querySelectorAll('[data-speaker-day]')];
  if (!grid) return;

  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 10000);
    let response;
    try {
      response = await fetch(new URL('data/agenda.json', siteRootUrl), { signal: controller.signal });
    } finally {
      window.clearTimeout(timeoutId);
    }
    if (!response.ok) throw new Error('Unable to load agenda data');
    const agenda = await response.json();
    const people = buildPeople(agenda);
    let activeDay = 'all';

    function render() {
      const term = (search?.value || '').trim().toLocaleLowerCase(locale);
      const filtered = people.filter(person => {
        if (activeDay !== 'all'
          && !person.sessions.some(item => item.day.id === activeDay)) {
          return false;
        }
        if (!term) return true;
        const haystack = [
          person.name,
          person.title,
          person.affiliation,
          ...person.sessions.map(item =>
            `${item.track.name[locale]} ${item.session.title[locale]} ${item.day.title[locale]}`
          )
        ].join(' ').toLocaleLowerCase(locale);
        return haystack.includes(term);
      });

      grid.replaceChildren(...filtered.map(createPersonCard));
      if (!filtered.length) {
        grid.append(element('p', 'speakers-empty', labels[locale].noResults));
      }

      if (summary) {
        const dayLabel = activeDay === 'all'
          ? `${agenda.days.length} ${locale === 'ar' ? 'أيام' : 'days'}`
          : agenda.days.find(day => day.id === activeDay)?.title[locale];
        summary.textContent = `${filtered.length} ${labels[locale].people} · ${dayLabel}`;
      }
    }

    search?.addEventListener('input', render);
    dayButtons.forEach(button => {
      button.addEventListener('click', () => {
        activeDay = button.dataset.speakerDay;
        dayButtons.forEach(item => {
          const active = item === button;
          item.classList.toggle('active', active);
          item.setAttribute('aria-pressed', String(active));
        });
        render();
      });
    });

    render();
  } catch (error) {
    console.error('WHS speakers data error:', error);
    grid.textContent = labels[locale].loadError;
  }
}

loadSpeakers();
