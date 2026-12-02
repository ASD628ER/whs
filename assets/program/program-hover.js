/* =========================================================
   WHS EGYPT 2026
   PROGRAM — FLOATING TRACK PREVIEW
========================================================= */

document.addEventListener(
  'whsProgramReady',
  () => {

    const tracks =
      document.querySelectorAll('.program-track');

    if (!tracks.length) {
      return;
    }


    /* =====================================================
       FLOATING PREVIEW
    ===================================================== */

    const preview =
      document.createElement('div');

    preview.className =
      'program-floating-preview';


    const image =
      document.createElement('img');

    image.alt = '';


    preview.appendChild(image);

    document.body.appendChild(preview);


    /* =====================================================
       TRACK → IMAGE
    ===================================================== */

    const imageMap = {

      'Women’s Health Screening':
        'assets/program/الكشف المبكر لصحه المراة.webp',

      'Cervical Cancer Screening – National Perspective':
        'assets/program/سرطان الرحم.webp',

      'Female Morbidity and Mortality in Egypt':
        'assets/program/المرض والوفيات.webp',

      'Violence Against Women':
        'assets/program/العنف ضد المراه.webp',

      'Breast & Gynecological Cancers – National Perspective':
        'assets/program/سرطان الثدي.webp',

      'Safe Motherhood':
        'assets/program/الامومه الامنه.webp',

      'Safe Childbirth':
        'assets/program/الولاده الامنه .webp',

      'Cardiovascular Diseases in Women':
        'assets/program/امراض القلب.webp',

      'Quality Assurance in Women’s Health':
        'assets/program/ضمان الجود.webp',

      'Nursing Care in Women’s Health':
        'assets/program/الرعايه التمرضية.webp',

      'Sexual Health in Egypt':
        'assets/program/الصحه الجنسيه.webp',

      'Family Planning':
        'assets/program/تنظيم الاسره.webp'

    };


    /* =====================================================
       BIND HOVER
    ===================================================== */

    tracks.forEach(track => {

      const title =
        track.querySelector(
          '.program-track-content h3'
        );

      if (!title) {
        return;
      }


      const trackTitle =
        title.textContent.trim();


      const imagePath =
        imageMap[trackTitle];


      if (!imagePath) {
        return;
      }


      track.addEventListener(
        'mouseenter',
        () => {

          image.src = imagePath;

          preview.classList.add(
            'is-visible'
          );

        }
      );


      track.addEventListener(
        'mousemove',
        event => {

          preview.style.left =
            `${event.clientX + 24}px`;

          preview.style.top =
            `${event.clientY + 24}px`;

        }
      );


      track.addEventListener(
        'mouseleave',
        () => {

          preview.classList.remove(
            'is-visible'
          );

        }
      );

    });

  }
);