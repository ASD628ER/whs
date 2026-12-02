/* Copyright (c) 2026 HUSSIEN-ALMALKY. All rights reserved. See ../COPYRIGHT.md. */

/* =========================================================
   CINEMATIC EXPERIENCE
========================================================= */

const cinematicIntro =
  document.getElementById('cinematicIntro');

const organizerSection =
  document.querySelector('.organizer-section');

if (organizerSection && 'IntersectionObserver' in window) {
  organizerSection.classList.add('organizer-motion-ready');

  const organizerObserver = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      organizerSection.classList.add('is-visible');
      organizerObserver.disconnect();
    }
  }, { threshold: 0.18 });

  organizerObserver.observe(organizerSection);
}

if (cinematicIntro) {

  let cinematicMouseX = 0;
  let cinematicMouseY = 0;
  let cinematicFinished = false;

  let cinematicTargetX = 0;
  let cinematicTargetY = 0;


  /* -------------------------------------------------------
     MOUSE DEPTH
  ------------------------------------------------------- */

  window.addEventListener(
    'mousemove',
    event => {

      cinematicTargetX =
        (event.clientX / window.innerWidth) - 0.5;

      cinematicTargetY =
        (event.clientY / window.innerHeight) - 0.5;

    },
    {
      passive: true
    }
  );


  /* -------------------------------------------------------
     CINEMATIC INTRO MOTION
  ------------------------------------------------------- */

  function updateCinematicIntro() {
    if (cinematicFinished) {
      return;
    }

    cinematicMouseX +=
      (cinematicTargetX - cinematicMouseX) * 0.035;

    cinematicMouseY +=
      (cinematicTargetY - cinematicMouseY) * 0.035;


    const introContent =
      cinematicIntro.querySelector(
        '.cinematic-intro-content'
      );


    if (introContent) {

      introContent.style.transform =
        `
        perspective(1200px)
        rotateX(${cinematicMouseY * -3}deg)
        rotateY(${cinematicMouseX * 4}deg)
        `;
    }


    requestAnimationFrame(
      updateCinematicIntro
    );

  }


  updateCinematicIntro();


  /* -------------------------------------------------------
     REMOVE INTRO AFTER ANIMATION
  ------------------------------------------------------- */

  window.setTimeout(
    () => {

      cinematicIntro.classList.add(
        'cinematic-finished'
      );
      cinematicFinished = true;

    },
    4400
  );

}


/* =========================================================
   HERO 3D EXPERIENCE
========================================================= */

const heroStage =
  document.querySelector('.hero-logo-stage');

const isArabicPage =
  document.documentElement.lang.toLowerCase() === 'ar';

document.querySelectorAll('.menu-toggle').forEach(menuToggle => {

  const nav =
    menuToggle.closest('.nav-wrap')?.querySelector('.nav');

  if (!nav) {
    return;
  }

  function setMenuOpen(isOpen) {
    nav.classList.toggle('open', isOpen);
    menuToggle.setAttribute('aria-expanded', String(isOpen));
    menuToggle.setAttribute(
      'aria-label',
      isArabicPage
        ? (isOpen ? 'إغلاق القائمة' : 'فتح القائمة')
        : (isOpen ? 'Close menu' : 'Open menu')
    );
  }

  menuToggle.addEventListener('click', () => {
    setMenuOpen(menuToggle.getAttribute('aria-expanded') !== 'true');
  });

  nav.addEventListener('click', event => {
    if (event.target.closest('a')) {
      setMenuOpen(false);
    }
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
      setMenuOpen(false);
      menuToggle.focus();
    }
  });

});

document.querySelectorAll('.authority-logo-trigger').forEach(trigger => {
  let pinnedOpen = false;

  function setOpen(isOpen) {
    trigger.classList.toggle('is-open', isOpen);
    trigger.setAttribute('aria-expanded', String(isOpen));
  }

  trigger.addEventListener('pointerenter', () => setOpen(true));
  trigger.addEventListener('pointerleave', () => {
    if (!pinnedOpen) {
      setOpen(false);
    }
  });
  trigger.addEventListener('focus', () => setOpen(true));
  trigger.addEventListener('blur', () => {
    if (!pinnedOpen) {
      setOpen(false);
    }
  });
  trigger.addEventListener('click', () => {
    pinnedOpen = !pinnedOpen;
    setOpen(pinnedOpen);
  });

  document.addEventListener('pointerdown', event => {
    if (!trigger.contains(event.target)) {
      pinnedOpen = false;
      setOpen(false);
    }
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && trigger.classList.contains('is-open')) {
      pinnedOpen = false;
      setOpen(false);
      trigger.focus();
    }
  });
});

document.querySelectorAll('h1').forEach(title => {
  if (title.closest('.hero')) {
    return;
  }

  const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
  const textNodes = [];

  while (walker.nextNode()) {
    textNodes.push(walker.currentNode);
  }

  textNodes.forEach(textNode => {
    const parts = textNode.textContent.match(/\s+|[^\s]+/g);
    if (!parts) {
      return;
    }

    const fragment = document.createDocumentFragment();
    parts.forEach(part => {
      if (/^\s+$/.test(part)) {
        fragment.append(document.createTextNode(part));
        return;
      }

      const word = document.createElement('span');
      word.className = 'page-title-shine-word';
      word.dataset.text = part;
      word.textContent = part;
      fragment.append(word);
    });
    textNode.replaceWith(fragment);
  });
});


if (heroStage) {

  const logo =
    heroStage.querySelector('.hero-main-logo');

  const ringOne =
    heroStage.querySelector('.hero-ring-one');

  const ringTwo =
    heroStage.querySelector('.hero-ring-two');


  /* -------------------------------------------------------
     3D STATE
  ------------------------------------------------------- */

  let mouseX = 0;
  let mouseY = 0;

  let targetMouseX = 0;
  let targetMouseY = 0;

  let scrollY = window.scrollY || 0;


  /* -------------------------------------------------------
     MOUSE MOVEMENT
  ------------------------------------------------------- */

  heroStage.addEventListener(
    'mousemove',
    event => {

      const rect =
        heroStage.getBoundingClientRect();

      if (!rect.width || !rect.height) {
        return;
      }

      targetMouseX =
        (event.clientX - rect.left) /
        rect.width - 0.5;

      targetMouseY =
        (event.clientY - rect.top) /
        rect.height - 0.5;

    }
  );


  /* -------------------------------------------------------
     RESET MOUSE
  ------------------------------------------------------- */

  heroStage.addEventListener(
    'mouseleave',
    () => {

      targetMouseX = 0;
      targetMouseY = 0;

    }
  );


  /* -------------------------------------------------------
     SCROLL
  ------------------------------------------------------- */

  window.addEventListener(
    'scroll',
    () => {

      scrollY =
        window.scrollY || 0;

    },
    {
      passive: true
    }
  );


  /* -------------------------------------------------------
     HERO 3D ANIMATION

     IMPORTANT:
     The HERO STAGE itself is NOT transformed.
     This keeps all text perfectly sharp.
  ------------------------------------------------------- */

  function updateHero3D() {

    mouseX +=
      (targetMouseX - mouseX) * 0.08;

    mouseY +=
      (targetMouseY - mouseY) * 0.08;


    const rotateX =
      mouseY * -5;

    const rotateY =
      mouseX * 5;


    /* -----------------------------------------------------
       MAIN LOGO
    ----------------------------------------------------- */

    if (logo) {

      const logoScroll =
        Math.min(scrollY * 0.025, 18);

      const logoScale =
        Math.max(
          0.985,
          1 - scrollY * 0.000025
        );


      logo.style.transform =
        `translate3d(0, ${logoScroll}px, 70px)
         rotateX(${rotateX * 0.35}deg)
         rotateY(${rotateY * 0.35}deg)
         scale(${logoScale})`;

    }


    /* -----------------------------------------------------
       OUTER RING
    ----------------------------------------------------- */

    if (ringOne) {

      const ringOneScroll =
        Math.min(scrollY * 0.01, 8);

      const ringRotation =
        -8 + (mouseX * 7);


      ringOne.style.transform =
        `translate3d(0, ${ringOneScroll}px, -45px)
         rotate(${ringRotation}deg)`;

    }


    /* -----------------------------------------------------
       INNER RING
    ----------------------------------------------------- */

    if (ringTwo) {

      const ringTwoScroll =
        Math.min(scrollY * 0.018, 12);

      const ringRotation =
        mouseY * -6;


      ringTwo.style.transform =
        `translate3d(0, ${ringTwoScroll}px, -15px)
         rotate(${ringRotation}deg)`;

    }

  }


  /* -------------------------------------------------------
     START
  ------------------------------------------------------- */

  let heroAnimationFrame = null;

  function shouldAnimateHero() {
    if (!heroStage) return false;
    const rect = heroStage.getBoundingClientRect();
    return !document.hidden
      && rect.bottom >= 0
      && rect.top <= window.innerHeight;
  }

  function startHeroAnimation() {
    if (heroAnimationFrame === null) {
      heroAnimationFrame = requestAnimationFrame(function animateHero() {
        if (!shouldAnimateHero()) {
          heroAnimationFrame = null;
          return;
        }
        updateHero3D();
        heroAnimationFrame = requestAnimationFrame(animateHero);
      });
    }
  }

  startHeroAnimation();
  window.addEventListener('scroll', startHeroAnimation, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      startHeroAnimation();
    }
  });

}


/* =========================================================
   COUNTDOWN
========================================================= */

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-registration-form]').forEach(form => {
    let submitted = false;
    form.addEventListener('submit', event => {
      if (submitted) {
        event.preventDefault();
        return;
      }
      submitted = true;
      form.setAttribute('aria-busy', 'true');
      const submitButton = form.querySelector('[type="submit"]');
      if (submitButton) {
        submitButton.disabled = true;
        submitButton.setAttribute(
          'aria-label',
          document.documentElement.lang === 'ar' ? 'جارٍ إرسال الطلب' : 'Submitting registration'
        );
      }
    });
  });

  const countdowns =
    document.querySelectorAll('[data-countdown]');

  if (!countdowns.length) {
    return;
  }


  countdowns.forEach(countdown => {

    const targetDate = Date.parse(
      countdown.getAttribute('data-countdown')
    );
    const units = ['days', 'hours', 'minutes', 'seconds'];
    const elements = Object.fromEntries(
      units.map(unit => [
        unit,
        countdown.querySelector(`[data-unit="${unit}"]`)
      ])
    );

    if (!Number.isFinite(targetDate)) {
      console.error('Countdown has an invalid target date.', countdown);
      return;
    }

    const missingUnit = units.find(unit => !elements[unit]);

    if (missingUnit) {
      console.error(`Countdown is missing its ${missingUnit} element.`, countdown);
      return;
    }

    let intervalId;

    function updateCountdown() {
      const remainingMilliseconds = targetDate - Date.now();

      if (remainingMilliseconds <= 0) {
        units.forEach(unit => {
          elements[unit].textContent = '00';
        });
        clearInterval(intervalId);
        return false;
      }

      const totalSeconds = Math.ceil(remainingMilliseconds / 1000);
      const values = {
        days: Math.floor(totalSeconds / 86400),
        hours: Math.floor((totalSeconds % 86400) / 3600),
        minutes: Math.floor((totalSeconds % 3600) / 60),
        seconds: totalSeconds % 60
      };

      units.forEach(unit => {
        elements[unit].textContent =
          String(values[unit]).padStart(2, '0');
      });

      return true;
    }

    if (updateCountdown()) {
      intervalId = setInterval(() => {
        if (!updateCountdown()) {
          clearInterval(intervalId);
        }
      }, 1000);
    }

  });

});