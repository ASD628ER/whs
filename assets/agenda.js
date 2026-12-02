const agendaScriptUrl = new URL(document.currentScript.src);
const siteRootUrl = new URL('../', agendaScriptUrl);
const agendaLocale = document.documentElement.lang === 'ar' ? 'ar' : 'en';
const agendaLabels = {
  en: {
    loading: 'Loading the conference programme…',
    loadError: 'The conference programme could not be loaded. Please try again later.',
    type: {
      registration: 'Registration',
      opening: 'Opening',
      panel: 'Panel discussion',
      break: 'Break',
      symposium: 'Symposium',
      session: 'Session',
      workshop: 'Workshop',
      masterclass: 'Masterclass',
      debate: 'Debate'
    },
    trackNavigation: 'Jump to a track',
    details: 'View session details',
    speakers: 'Speakers',
    moderators: 'Moderators',
    panelists: 'Panelists',
    chairpersons: 'Chairpersons',
    facilitators: 'Facilitators',
    morePeople: 'more',
    conferencePresident: 'Conference President'
  },
  ar: {
    loading: 'جارٍ تحميل برنامج المؤتمر…',
    loadError: 'تعذر تحميل برنامج المؤتمر. يُرجى المحاولة مرة أخرى لاحقًا.',
    type: {
      registration: 'التسجيل',
      opening: 'الجلسة الافتتاحية',
      panel: 'جلسة نقاشية',
      break: 'استراحة',
      symposium: 'ندوة علمية',
      session: 'جلسة علمية',
      workshop: 'ورشة عمل',
      masterclass: 'جلسة علمية متقدمة',
      debate: 'مناظرة علمية'
    },
    trackNavigation: 'التنقل بين المحاور العلمية',
    details: 'عرض تفاصيل الجلسة العلمية',
    speakers: 'المتحدثون والخبراء',
    moderators: 'مديرو الجلسات',
    panelists: 'أعضاء الجلسات النقاشية',
    chairpersons: 'رؤساء الجلسات',
    facilitators: 'ميسّرو الجلسات',
    morePeople: 'مشاركون آخرون',
    conferencePresident: 'رئيس المؤتمر'
  }
};

const agendaRoot = document.querySelector('[data-agenda]');

function makeAgendaElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) {
    element.className = className;
  }
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
}

function createSessionAnchorId(day, track, session) {
  const source = `${day.id}-${track.id}-${session.time}-${session.title.en}`;
  const slug = source
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `agenda-session-${slug}`;
}

function formatAgendaDate(date) {
  const locale = agendaLocale === 'ar' ? 'ar-EG' : 'en-GB';
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(new Date(`${date}T00:00:00Z`));
}

function localizedValue(value) {
  if (typeof value === 'string') {
    return value;
  }
  return value?.[agendaLocale] || value?.en || '';
}

function getPeopleGroups(session) {
  return ['speakers', 'moderators', 'panelists', 'chairpersons', 'facilitators']
    .map(key => ({
      label: agendaLabels[agendaLocale][key],
      people: (Array.isArray(session[key]) ? session[key] : []).filter(person => (
        localizedValue(person.name || person)
        || localizedValue(person.title)
        || localizedValue(person.affiliation)
      ))
    }))
    .filter(group => group.people.length > 0);
}

function createPeoplePreview(groups) {
  const people = groups.flatMap(group =>
    group.people
      .map(person => ({
        name: localizedValue(person.name || person),
        image: person.image
      }))
      .filter(person => person.name)
  );
  if (!people.length) {
    return null;
  }

  const preview = makeAgendaElement('div', 'agenda-session-people');
  people.slice(0, 4).forEach(person => {
    const item = makeAgendaElement('span', 'agenda-person-preview');
    if (person.image) {
      const image = makeAgendaElement('img', 'agenda-person-preview-image');
      image.src = person.image;
      image.alt = '';
      image.loading = 'lazy';
      item.append(image);
    }
    item.append(makeAgendaElement('span', '', person.name));
    preview.append(item);
  });
  if (people.length > 4) {
    preview.append(makeAgendaElement(
      'span',
      'agenda-person-preview-more',
      `+${people.length - 4} ${agendaLabels[agendaLocale].morePeople}`
    ));
  }
  return preview;
}

function createSessionDetails(session, groups) {
  const description = localizedValue(session.description);
  if (!description && groups.length === 0) {
    return null;
  }

  const details = document.createElement('details');
  details.className = 'agenda-session-details';
  details.append(makeAgendaElement('summary', '', agendaLabels[agendaLocale].details));

  if (description) {
    details.append(makeAgendaElement('p', 'agenda-session-description', description));
  }

  groups.forEach(group => {
    const section = makeAgendaElement('section', 'agenda-session-people-group');
    section.append(makeAgendaElement('h5', '', group.label));
    const list = makeAgendaElement('ul', '');

    group.people.forEach(person => {
      const item = makeAgendaElement('li', person.image ? 'agenda-person-card' : '');

      if (person.image) {
        const image = makeAgendaElement('img', 'agenda-person-image');
        image.src = person.image;
        image.alt = localizedValue(person.name || person);
        image.loading = 'lazy';
        item.append(image);
      }

      const copy = makeAgendaElement('div', 'agenda-person-copy');
      copy.append(makeAgendaElement('strong', '', localizedValue(person.name || person)));

      const roleDetails = [localizedValue(person.title), localizedValue(person.affiliation)]
        .filter(Boolean);
      if (roleDetails.length) {
        copy.append(makeAgendaElement('span', 'agenda-person-details', roleDetails.join(' · ')));
      }

      if (person.time) {
        copy.append(makeAgendaElement('span', 'agenda-person-time', person.time));
      }
      if (person.talk) {
        copy.append(makeAgendaElement('span', 'agenda-person-talk', person.talk));
      }

      item.append(copy);
      list.append(item);
    });

    section.append(list);
    details.append(section);
  });

  return details;
}

function findConferencePresident(session) {
  const groups = getPeopleGroups(session);
  const person = groups
    .flatMap(group => group.people)
    .find(person => localizedValue(person.name || person)
      .toUpperCase()
      .includes('NABIL FEKRY'));

  if (!person) return null;
  return {
    name: localizedValue(person.name || person),
    title: localizedValue(person.title) || agendaLabels[agendaLocale].conferencePresident,
    affiliation: localizedValue(person.affiliation),
    image: person.image
  };
}

function createConferencePresidentCard(session) {
  if (localizedValue(session.title) !== (
    agendaLocale === 'ar'
      ? 'الافتتاح الترحيبي وكلمة رئيس المؤتمر'
      : 'Soft Opening & Welcome Remarks by the Conference President'
  )) {
    return null;
  }

  const president = findConferencePresident(session);
  if (!president) return null;

  const card = makeAgendaElement('aside', 'conference-president-card');
  if (president.image) {
    const image = makeAgendaElement('img', 'conference-president-image');
    image.src = president.image;
    image.alt = president.name;
    image.loading = 'eager';
    card.append(image);
  }

  const copy = makeAgendaElement('div', 'conference-president-copy');
  copy.append(
    makeAgendaElement('span', 'conference-president-kicker', agendaLabels[agendaLocale].conferencePresident),
    makeAgendaElement('h3', '', president.name),
  );
  if (president.affiliation) {
    copy.append(makeAgendaElement('p', '', president.affiliation));
  }
  card.append(copy);
  return card;
}

function createAgendaSession(session, day, track) {
  const presidentCard = createConferencePresidentCard(session);
  const card = makeAgendaElement(
    'article',
    `agenda-session agenda-session--${session.type || 'session'}`
  );
  if (presidentCard) {
    card.classList.add('agenda-session--president');
  }
  card.id = createSessionAnchorId(day, track, session);
  card.dataset.sessionId = card.id;
  const timeColumn = makeAgendaElement('div', 'agenda-session-meta');
  const content = makeAgendaElement('div', 'agenda-session-content');
  timeColumn.append(makeAgendaElement('time', 'agenda-session-time', session.time));
  if (session.type && session.type !== 'session') {
    timeColumn.append(
      makeAgendaElement(
        'span',
        'agenda-session-type',
        agendaLabels[agendaLocale].type[session.type] || agendaLabels[agendaLocale].type.session
      )
    );
  }
  content.append(makeAgendaElement('h4', 'agenda-session-title', session.title[agendaLocale]));

  const peopleGroups = getPeopleGroups(session);
  const peoplePreview = createPeoplePreview(peopleGroups);
  if (peoplePreview && !presidentCard) {
    content.append(peoplePreview);
  }

  const details = createSessionDetails(session, peopleGroups);
  if (details) {
    content.append(details);
  }

  if (presidentCard) {
    const presidentBody = makeAgendaElement('div', 'agenda-president-session-body');
    presidentBody.append(presidentCard, content);
    card.append(timeColumn, presidentBody);
  } else {
    card.append(timeColumn, content);
  }
  return card;
}

function createAgendaDay(day, index) {
  const panel = makeAgendaElement('section', 'agenda-day-panel');
  panel.id = `agenda-panel-${day.id}`;
  panel.setAttribute('role', 'tabpanel');
  panel.setAttribute('aria-labelledby', `agenda-tab-${day.id}`);
  panel.hidden = index !== 0;

  const heading = makeAgendaElement('div', 'agenda-day-heading');
  const title = makeAgendaElement('h2', '', day.title[agendaLocale]);
  const date = makeAgendaElement(
    'p',
    '',
    `${day.weekday[agendaLocale]} · ${formatAgendaDate(day.date)}`
  );
  heading.append(title, date);
  panel.append(heading);

  const trackNavigation = makeAgendaElement('nav', 'agenda-track-navigation');
  trackNavigation.setAttribute('aria-label', agendaLabels[agendaLocale].trackNavigation);
  day.tracks.forEach(track => {
    const link = makeAgendaElement('a', 'agenda-track-link');
    link.href = `#agenda-track-${day.id}-${track.id}`;
    link.append(
      makeAgendaElement('span', '', track.name[agendaLocale]),
      makeAgendaElement('span', 'agenda-track-count', String(track.sessions.length))
    );
    trackNavigation.append(link);
  });
  panel.append(trackNavigation);

  day.tracks.forEach(track => {
    const section = makeAgendaElement('section', 'agenda-track');
    section.id = `agenda-track-${day.id}-${track.id}`;
    section.append(makeAgendaElement('h3', 'agenda-track-title', track.name[agendaLocale]));
    const sessions = makeAgendaElement('div', 'agenda-sessions');
    track.sessions.forEach(session => sessions.append(createAgendaSession(session, day, track)));
    section.append(sessions);
    panel.append(section);
  });

  return panel;
}

function activateAgendaTab(tabs, panels, activeIndex) {
  tabs.forEach((tab, index) => {
    const isActive = index === activeIndex;
    tab.setAttribute('aria-selected', String(isActive));
    tab.tabIndex = isActive ? 0 : -1;
    panels[index].hidden = !isActive;
  });
}

async function loadAgenda() {
  if (!agendaRoot) {
    return;
  }

  agendaRoot.textContent = agendaLabels[agendaLocale].loading;

  try {
    const agendaUrls = [
      new URL('data/agenda.json', siteRootUrl).href,
      '/data/agenda.json'
    ];

    let agendaResponse = null;
    let agendaResponseUrl = '';
    for (const agendaUrl of agendaUrls) {
      try {
        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), 10000);
        try {
          agendaResponse = await fetch(agendaUrl, { signal: controller.signal });
        } finally {
          window.clearTimeout(timeoutId);
        }
        agendaResponseUrl = agendaUrl;
        if (agendaResponse.ok) {
          break;
        }
      } catch (error) {
        console.warn('WHS agenda fetch attempt failed:', agendaUrl, error);
      }
    }

    if (!agendaResponse?.ok) {
      throw new Error(`Unable to load agenda data from ${agendaResponseUrl || 'agenda data URLs'}.`);
    }

    const agenda = await agendaResponse.json();
    const tabs = makeAgendaElement('div', 'agenda-day-tabs');
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', agendaLocale === 'ar' ? 'أيام المؤتمر' : 'Conference days');

    const panels = [];
    agenda.days.forEach((day, index) => {
      const tab = makeAgendaElement(
        'button',
        'agenda-day-tab',
        `${day.title[agendaLocale]} · ${day.weekday[agendaLocale]}`
      );
      tab.type = 'button';
      tab.id = `agenda-tab-${day.id}`;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', `agenda-panel-${day.id}`);
      tab.addEventListener('click', () => activateAgendaTab([...tabs.children], panels, index));
      tab.addEventListener('keydown', event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
          return;
        }
        event.preventDefault();
        const forwardKey = agendaLocale === 'ar' ? 'ArrowLeft' : 'ArrowRight';
        const nextIndex = event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? agenda.days.length - 1
            : (index + (event.key === forwardKey ? 1 : agenda.days.length - 1)) % agenda.days.length;
        activateAgendaTab([...tabs.children], panels, nextIndex);
        tabs.children[nextIndex].focus();
      });
      tabs.append(tab);
      panels.push(createAgendaDay(day, index));
    });

    agendaRoot.replaceChildren(tabs, ...panels);
    const requestedDay = new URLSearchParams(window.location.search).get('day');
    const requestedIndex = requestedDay
      ? agenda.days.findIndex(day => day.id === requestedDay)
      : 0;
    activateAgendaTab([...tabs.children], panels, requestedIndex >= 0 ? requestedIndex : 0);

    if (window.location.hash) {
      requestAnimationFrame(() => {
        try {
          document.querySelector(window.location.hash)?.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
          });
        } catch (error) {
          console.warn('WHS ignored an invalid agenda hash:', window.location.hash);
        }
      });
    }
  } catch (error) {
    console.error('WHS agenda data error:', error);
    agendaRoot.textContent = agendaLabels[agendaLocale].loadError;
    agendaRoot.classList.add('agenda-load-error');
  }
}

loadAgenda();
