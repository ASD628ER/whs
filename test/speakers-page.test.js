import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';

const agenda = JSON.parse(await readFile(new URL('../data/agenda.json', import.meta.url), 'utf8'));

test('every agenda person builds a unique speakers-page record', () => {
  const people = new Map();

  agenda.days.forEach(day => {
    day.tracks.forEach(track => {
      track.sessions.forEach(session => {
        for (const role of ['chairpersons', 'moderators', 'speakers', 'panelists', 'facilitators']) {
          for (const person of session[role] || []) {
            people.set(person.name.trim().toUpperCase(), person);
          }
        }
      });
    });
  });

  assert.equal(people.size, 169);
});

test('speakers pages use the text-only dynamic implementation', async () => {
  const images = new Set();
  for (const day of agenda.days) {
    for (const track of day.tracks) {
      for (const session of track.sessions) {
        for (const role of ['chairpersons', 'moderators', 'speakers', 'panelists', 'facilitators']) {
          for (const person of session[role] || []) {
            if (person.image) images.add(person.image);
          }
        }
      }
    }
  }

  for (const image of images) {
    await access(new URL(`..${image}`, import.meta.url));
  }

  const english = await readFile(new URL('../speakers.html', import.meta.url), 'utf8');
  const arabic = await readFile(new URL('../ar/speakers.html', import.meta.url), 'utf8');
  const script = await readFile(new URL('../assets/speakers.js', import.meta.url), 'utf8');
  assert.match(english, /data-speakers/);
  assert.match(arabic, /data-speakers/);
  assert.match(english, /assets\/speakers\.js/);
  assert.match(arabic, /\.\.\/assets\/speakers\.js/);
  assert.doesNotMatch(script, /speaker-portrait|<img|createElement\(['"]img['"]\)/);
  assert.match(script, /createPersonCard/);
  assert.match(script, /speaker-card/);
});

test('speakers are ordered by professional position before name', async () => {
  const script = await readFile(new URL('../assets/speakers.js', import.meta.url), 'utf8');
  assert.match(script, /function positionRank/);
  assert.match(script, /rankDifference/);
  assert.match(script, /positionRank\(a\) - positionRank\(b\)/);
});

test('speaker card text removes dots and commas', async () => {
  const script = await readFile(new URL('../assets/speakers.js', import.meta.url), 'utf8');
  assert.match(script, /function cleanPersonText/);
  assert.match(script, /\[\.;\u060C\u061B\]/);
  assert.match(script, /cleanPersonText\(person\.name\)/);
  assert.match(script, /cleanPersonText\(person\.title\)/);
  assert.match(script, /cleanPersonText\(person\.affiliation\)/);
});
