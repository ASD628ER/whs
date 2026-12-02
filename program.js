/* =========================================================
   WHS EGYPT 2026
   PROGRAM + FLOATING IMAGE PREVIEW
   ENGLISH + ARABIC
========================================================= */


/* =========================================================
   LANGUAGE
========================================================= */

const isArabic =
  document.documentElement.lang.toLowerCase() === 'ar';


/* =========================================================
   LOAD PROGRAM TRACKS
========================================================= */

async function loadProgramTracks() {

  const container =
    document.querySelector('[data-program-list]');

  if (!container) {
    return;
  }

  const programBase =
    container.dataset.programBase || '';

  const imageBase =
    container.dataset.imageBase || 'image/';

  try {

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 10000);
    let response;
    try {
      response =
        await fetch(`${programBase}data/program.json`, {
          cache: 'no-store',
          signal: controller.signal
        });
    } finally {
      window.clearTimeout(timeoutId);
    }


    if (!response.ok) {

      throw new Error(
        'Unable to load program data.'
      );

    }


    const tracks =
      await response.json();


    if (!Array.isArray(tracks)) {

      throw new Error(
        'Invalid program data format.'
      );

    }


    const trackElements = tracks.map(track => {
      const fileName =
        typeof track.image === 'string'
          ? track.image
          : '';

      if (
        fileName &&
        (/[\\/]/.test(fileName) || fileName === '.' || fileName === '..')
      ) {
        throw new Error('Program image names must be file names, not paths.');
      }

      const imageUrl = fileName
        ? new URL(`${imageBase}${encodeURIComponent(fileName)}`, document.baseURI)
        : null;

      if (imageUrl && imageUrl.origin !== window.location.origin) {
        throw new Error('Program images must use the current site origin.');
      }

      const article = document.createElement('article');
      article.classList.add('program-track');
      if (imageUrl) {
        article.classList.add('has-image');
      }
      article.dataset.trackId = String(track.id ?? '');
      article.dataset.image = imageUrl?.href ?? '';

      const number = document.createElement('span');
      number.className = 'program-track-number';
      number.textContent = String(track.id).padStart(2, '0');

      const content = document.createElement('div');
      content.className = 'program-track-content';

      const heading = document.createElement('h3');
      heading.textContent = String((isArabic ? track.ar : track.en) ?? '');
      content.appendChild(heading);

      const translation = document.createElement('p');
      translation.lang = isArabic ? 'en' : 'ar';
      translation.dir = isArabic ? 'ltr' : 'rtl';
      translation.textContent = String((isArabic ? track.en : track.ar) ?? '');
      content.appendChild(translation);

      article.append(number, content);
      return article;
    });

    container.replaceChildren(...trackElements);


    initProgramHover();


    document.dispatchEvent(
      new CustomEvent('whsProgramReady')
    );


  } catch (error) {

    console.error(
      'WHS Program data error:',
      error
    );


    const errorMessage = document.createElement('div');
    errorMessage.className = 'program-load-error';
    errorMessage.textContent = isArabic
      ? 'تعذر تحميل البرنامج العلمي.'
      : 'Unable to load the scientific program.';
    container.replaceChildren(errorMessage);

  }

}


/* =========================================================
   FLOATING IMAGE PREVIEW
========================================================= */

function initProgramHover() {

  const tracks =
    document.querySelectorAll(
      '.program-track[data-image]:not([data-image=""])'
    );


  if (!tracks.length) {
    return;
  }


  /* =======================================================
     CREATE BUBBLE
  ======================================================= */

  const preview =
    document.createElement('div');

  preview.className =
    'program-floating-preview';


  const previewImage = document.createElement('img');
  previewImage.alt = '';
  preview.appendChild(previewImage);


  document.body.appendChild(preview);


  let mouseX = 0;
  let mouseY = 0;

  let activeTrack = null;
  let animationFrame = null;


  /* =======================================================
     MOUSE POSITION
  ======================================================= */

  document.addEventListener(
    'mousemove',
    event => {

      mouseX =
        event.clientX;

      mouseY =
        event.clientY;

    },
    {
      passive: true
    }
  );


  /* =======================================================
     POSITION BUBBLE
  ======================================================= */

  function positionPreview() {

    if (!activeTrack) {

      animationFrame =
        null;

      return;
    }


    const width =
      preview.offsetWidth || 320;

    const height =
      preview.offsetHeight || 215;


    const gap = 20;
    const margin = 15;


    let x =
      mouseX + gap;

    let y =
      mouseY + gap;


    if (
      x + width >
      window.innerWidth - margin
    ) {

      x =
        mouseX - width - gap;

    }


    if (
      y + height >
      window.innerHeight - margin
    ) {

      y =
        mouseY - height - gap;

    }


    if (x < margin) {
      x = margin;
    }


    if (y < margin) {
      y = margin;
    }


    preview.style.left =
      `${x}px`;

    preview.style.top =
      `${y}px`;


    animationFrame =
      requestAnimationFrame(
        positionPreview
      );

  }


  /* =======================================================
     DESKTOP HOVER
  ======================================================= */

  tracks.forEach(track => {

    const imagePath =
      track.dataset.image;


    if (!imagePath) {
      return;
    }


    track.addEventListener(
      'mouseenter',
      event => {

        if (
          window.innerWidth <= 760
        ) {
          return;
        }


        activeTrack =
          track;


        mouseX =
          event.clientX;

        mouseY =
          event.clientY;


        previewImage.src =
          imagePath;


        previewImage.alt =
          track
            .querySelector('h3')
            ?.textContent
            .trim() ||
          'WHS Egypt 2026';


        preview.classList.add(
          'is-visible'
        );


        if (!animationFrame) {

          animationFrame =
            requestAnimationFrame(
              positionPreview
            );

        }

      }
    );


    track.addEventListener(
      'mouseleave',
      () => {

        activeTrack =
          null;


        preview.classList.remove(
          'is-visible'
        );


        if (animationFrame) {

          cancelAnimationFrame(
            animationFrame
          );

          animationFrame =
            null;

        }

      }
    );

  });


  /* =======================================================
     IMAGE ERROR PROTECTION
  ======================================================= */

  previewImage.addEventListener(
    'error',
    () => {

      activeTrack =
        null;


      preview.classList.remove(
        'is-visible'
      );


      if (animationFrame) {

        cancelAnimationFrame(
          animationFrame
        );

        animationFrame =
          null;

      }

    }
  );


  /* =======================================================
     RESIZE
  ======================================================= */

  window.addEventListener(
    'resize',
    () => {

      activeTrack =
        null;


      preview.classList.remove(
        'is-visible'
      );


      if (animationFrame) {

        cancelAnimationFrame(
          animationFrame
        );

        animationFrame =
          null;

      }

    }
  );

}


/* =========================================================
   START
========================================================= */

loadProgramTracks();