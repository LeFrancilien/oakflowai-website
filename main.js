// ── Consentement RGPD + mesure d'audience ──
// Source unique pour tout le site : charge GA4 et Clarity après accord, et injecte la bannière depuis
// le JS, pour que les 42 pages soient mesurées et pas seulement l'accueil.
const OakflowGA = (function () {
    const GA_ID = 'G-6KG336J754';
    const CLARITY_ID = 'xqyn849zfm';
    const CONSENT_KEY = 'oakflow_cookie_consent';

    // Le stub gtag est déjà dans le <head> de certaines pages. On ne le
    // recrée que là où il manque, sinon on écraserait le consent default.
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== 'function') {
        window.gtag = function () { window.dataLayer.push(arguments); };
        gtag('js', new Date());
        gtag('consent', 'default', { 'analytics_storage': 'denied' });
    }

    let loaded = false;
    function loadGA() {
        if (loaded) return;
        loaded = true;
        const s = document.createElement('script');
        s.async = true;
        s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
        document.head.appendChild(s);
        gtag('consent', 'update', { 'analytics_storage': 'granted' });
        gtag('config', GA_ID);

        window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
        const c = document.createElement('script');
        c.async = true;
        c.src = 'https://www.clarity.ms/tag/' + CLARITY_ID;
        document.head.appendChild(c);
        window.clarity('consent');
    }

    function buildBanner() {
        const el = document.createElement('div');
        el.id = 'rgpd-consent-mod';
        el.innerHTML = `
      <div id="rgpd-consent-inner">
        <div id="rgpd-consent-text">
          <strong>🍪 Cookies &amp; confidentialité</strong>
          <p>Avec votre accord, Google Analytics et Microsoft Clarity mesurent l'utilisation du site : pages vues, clics et défilement. Si vous refusez, ils ne sont pas chargés.</p>
        </div>
        <div id="rgpd-consent-btns">
          <button id="rgpd-consent-decline" type="button">Refuser</button>
          <button id="rgpd-consent-accept" type="button">Accepter</button>
        </div>
      </div>`;
        document.body.appendChild(el);

        function hide() {
            el.style.animation = 'none';
            el.style.opacity = '0';
            el.style.transform = 'translateX(-50%) translateY(20px)';
            el.style.transition = 'opacity 0.3s, transform 0.3s';
            setTimeout(() => el.remove(), 300);
        }

        el.querySelector('#rgpd-consent-accept').addEventListener('click', () => {
            localStorage.setItem(CONSENT_KEY, 'granted');
            hide();
            loadGA();
        });
        el.querySelector('#rgpd-consent-decline').addEventListener('click', () => {
            localStorage.setItem(CONSENT_KEY, 'denied');
            hide();
        });
    }

    const consent = localStorage.getItem(CONSENT_KEY);
    if (consent === 'granted') {
        loadGA();
    } else if (consent !== 'denied') {
        buildBanner();
    }

    // Sans consentement, on n'empile rien dans le dataLayer : un accord donné
    // plus tard ne doit pas faire remonter les événements d'avant.
    return {
        track(name, params) {
            if (localStorage.getItem(CONSENT_KEY) !== 'granted') return;
            gtag('event', name, params || {});
        }
    };
})();

// ── Clics vers Calendly (délégation : couvre les 149 liens du site) ──
document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href*="calendly.com"]');
    if (!link) return;
    OakflowGA.track('click_calendly', {
        link_url: link.href,
        page_path: location.pathname
    });
}, { passive: true });

// ── Hero Spotlight (mouse tracking) ──
(function () {
    const hero = document.getElementById('hero');
    const spot = document.getElementById('heroSpotlight');
    if (!hero || !spot) return;
    let _spotTick = false;
    hero.addEventListener('mousemove', (e) => {
        if (_spotTick) return;
        _spotTick = true;
        requestAnimationFrame(() => {
            const r = hero.getBoundingClientRect();
            const x = ((e.clientX - r.left) / r.width * 100).toFixed(1);
            const y = ((e.clientY - r.top) / r.height * 100).toFixed(1);
            spot.style.setProperty('--sx', x + '%');
            spot.style.setProperty('--sy', y + '%');
            spot.style.opacity = '1';
            _spotTick = false;
        });
    }, { passive: true });
    hero.addEventListener('mouseleave', () => { spot.style.opacity = '0'; });
})();

// ── Hover Glow on all buttons ──
(function () {
    const btns = document.querySelectorAll('.btn-primary, .btn-ghost, .nav-cta');
    btns.forEach(btn => {
        let _btnTick = false;
        btn.addEventListener('mousemove', (e) => {
            if (_btnTick) return;
            _btnTick = true;
            requestAnimationFrame(() => {
                const r = btn.getBoundingClientRect();
                btn.style.setProperty('--gx', (e.clientX - r.left) + 'px');
                btn.style.setProperty('--gy', (e.clientY - r.top) + 'px');
                _btnTick = false;
            });
        }, { passive: true });
    });
})();


// ── Scroll Reveal ──
const reveals = document.querySelectorAll('.reveal');
const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
        if (e.isIntersecting) {
            e.target.classList.add('v');
            io.unobserve(e.target);
        }
    });
}, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

reveals.forEach((el, i) => {
    el.style.transitionDelay = (i % 5) * 0.07 + 's';
    io.observe(el);
});

// ── Navbar scroll ──
let _navTicking = false;
window.addEventListener('scroll', () => {
    if (!_navTicking) {
        requestAnimationFrame(() => {
            const nav = document.getElementById('nav');
            if (nav) {
                nav.style.background = window.scrollY > 60
                    ? 'rgba(6,9,16,0.30)'
                    : 'rgba(6,9,16,0.10)';
            }
            _navTicking = false;
        });
        _navTicking = true;
    }
}, { passive: true });

// ── Animate progress bars when in view ──
const bars = document.querySelectorAll('.prog-bar-fill');
const barObs = new IntersectionObserver(entries => {
    entries.forEach(e => {
        if (e.isIntersecting) {
            e.target.style.width = e.target.dataset.w;
            barObs.unobserve(e.target);
        }
    });
}, { threshold: 0.5 });

bars.forEach(b => {
    const target = b.dataset.w;
    b.style.width = '0%';
    barObs.observe(b);
});

// ── Menu Mobile ──
(function () {
    const btn = document.getElementById('navHamburger');
    const menu = document.getElementById('mobileMenu');
    if (!btn || !menu) return;

    function openMenu() {
        btn.classList.add('is-open');
        menu.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
        menu.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
    }

    function closeMenu() {
        btn.classList.remove('is-open');
        menu.classList.remove('is-open');
        btn.setAttribute('aria-expanded', 'false');
        menu.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
    }

    btn.addEventListener('click', () => {
        btn.classList.contains('is-open') ? closeMenu() : openMenu();
    });

    menu.querySelectorAll('.mobile-menu-link').forEach(link => {
        link.addEventListener('click', closeMenu);
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeMenu();
    }, { passive: true });
})();

// ── Hero email capture & préremplissage du formulaire ──
(function () {
    const heroForm = document.getElementById('hero-capture');
    const heroEmail = document.getElementById('hero-email');
    const qualEmail = document.getElementById('qf-email');
    if (!heroForm || !heroEmail || !qualEmail) return;

    const LEAD_EMAIL_KEY = 'oakflow_lead_email';
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    function savePartialLead(email) {
        window.oakflowLeadPartial = { email };
        localStorage.setItem(LEAD_EMAIL_KEY, email);
    }

    function fillQualificationEmail(email) {
        qualEmail.value = email;
        qualEmail.dispatchEvent(new Event('input', { bubbles: true }));
    }

    function scrollToCta() {
        const cta = document.querySelector('#cta');
        if (!cta) return;
        // Le hero et #cta sont séparés par ~19 000 px. Mesuré : un défilement
        // fluide sur cette distance reste immobile 1,9 s avant de sauter, ce qui
        // se lit comme un clic mort. On garde le fluide sur les courtes courses
        // et on saute directement au-delà de trois hauteurs d'écran.
        // 'auto' ne suffit pas : la spec le fait retomber sur la CSS, qui impose
        // scroll-behavior: smooth sur html. Seul 'instant' force le saut.
        const distance = Math.abs(cta.getBoundingClientRect().top);
        const fluide = distance < window.innerHeight * 3;
        cta.scrollIntoView({ behavior: fluide ? 'smooth' : 'instant', block: 'start' });
    }

    function showFieldError(el) {
        el.classList.add('field-error');
        el.addEventListener('input', () => el.classList.remove('field-error'), { once: true });
    }

    heroForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = heroEmail.value.trim();
        if (!emailPattern.test(email)) {
            showFieldError(heroEmail);
            heroEmail.focus();
            return;
        }
        savePartialLead(email);
        fillQualificationEmail(email);
        scrollToCta();
        OakflowGA.track('hero_lead_capture', { source: 'hero_single_field' });
    });

    const storedEmail = localStorage.getItem(LEAD_EMAIL_KEY);
    if (storedEmail && emailPattern.test(storedEmail)) {
        heroEmail.value = storedEmail;
        fillQualificationEmail(storedEmail);
    }
})();

// ── Formulaire de contact : trois questions, une lettre qui se remplit ──
(function () {
    const form = document.getElementById('qualification-form');
    if (!form) return;

    const $ = id => document.getElementById(id);
    const cf = $('cf'), courrier = $('cf-courrier'), timbre = $('cf-timbre');
    const suite = $('qual-submit-btn'), retour = $('cf-retour'), progres = $('cf-progres');
    const etapes = [...form.querySelectorAll('.cf-etape')];
    const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pause = ms => new Promise(r => setTimeout(r, calme ? 0 : ms));
    const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const SERVICES = {
        'Automatisation': { icone: 'auto', phrase: 'Je voudrais automatiser une partie de mon administratif.', ex: 'Ex : je passe 3 h par semaine à relancer les factures en retard.' },
        'Assistant vocal ou chatbot': { icone: 'voix', phrase: 'Je voudrais un assistant vocal ou un chatbot.', ex: 'Ex : nous manquons des appels pendant le service du midi.' },
        'Studio Oakflow': { icone: 'video', phrase: 'Je voudrais des vidéos pour mon commerce.', ex: "Ex : j'ai une épicerie à Clichy, je voudrais 4 vidéos courtes pour Instagram." },
        'Immobilier': { icone: 'immo', phrase: 'Je voudrais des vidéos pour mes annonces immobilières.', ex: "Ex : j'ai 3 biens à mettre en avant, avec une dizaine de photos chacun." },
        'À définir': { icone: 'libre', phrase: "Je ne sais pas encore de quel service j'ai besoin.", ex: "Ex : je perds du temps sur les mails, je ne sais pas par où commencer." },
    };

    let n = 0;
    let envoi = false;

    function ecrire(id, texte) {
        $(id).textContent = texte;
        $(id).classList.toggle('is-ecrite', Boolean(texte));
    }

    function remplirLettre() {
        const s = SERVICES[form.service.value];
        const nom = form.full_name.value.trim(), societe = form.company.value.trim(), mail = form.lead_email.value.trim();
        ecrire('cf-l-service', s ? s.phrase : '');
        ecrire('cf-l-besoin', form.pain_point.value.trim());
        ecrire('cf-l-email', mail ? 'Vous pouvez me répondre à ' + mail : '');
        ecrire('cf-l-nom', [nom, societe].filter(Boolean).join(', '));
    }

    function aller(i, focus = true) {
        n = i;
        etapes.forEach((e, k) => {
            e.classList.toggle('is-on', k === i);
            e.classList.toggle('is-avant', k < i);
        });
        progres.setAttribute('aria-valuenow', i + 1);
        progres.firstElementChild.style.transform = `scaleX(${(i + 1) / 3})`;
        retour.hidden = i === 0;
        suite.textContent = i === 2 ? 'Envoyer ma demande' : 'Continuer';
        if (focus) {
            const champ = i === 0 ? form.querySelector('[name=service]:checked') : etapes[i].querySelector('input, textarea');
            champ?.focus({ preventScroll: true });
        }
    }

    function erreur(texte, champ) {
        etapes[n].querySelector('.cf-erreur').textContent = texte;
        if (!champ) return;
        champ.classList.add('field-error');
        champ.setAttribute('aria-invalid', 'true');
        champ.focus();
    }

    function effacerErreurs() {
        form.querySelectorAll('.cf-erreur').forEach(e => { e.textContent = ''; });
        form.querySelectorAll('.field-error').forEach(e => { e.classList.remove('field-error'); e.removeAttribute('aria-invalid'); });
    }

    function etapeValide() {
        effacerErreurs();
        if (n === 0 && !form.service.value) { erreur('Choisissez une ligne pour continuer.'); return false; }
        if (n === 1 && !form.pain_point.value.trim()) { erreur('Écrivez au moins quelques mots.', form.pain_point); return false; }
        if (n === 2 && !form.full_name.value.trim()) { erreur('Indiquez votre nom.', form.full_name); return false; }
        if (n === 2 && !EMAIL.test(form.lead_email.value.trim())) { erreur('Indiquez une adresse mail complète, comme nom@exemple.fr.', form.lead_email); return false; }
        return true;
    }

    form.addEventListener('input', () => { effacerErreurs(); remplirLettre(); });

    form.addEventListener('change', e => {
        if (e.target.name !== 'service') return;
        const s = SERVICES[form.service.value];
        timbre.querySelector('use').setAttribute('href', '#cf-i-' + s.icone);
        form.pain_point.placeholder = s.ex;
        timbre.classList.remove('is-tamponne');
        void timbre.offsetWidth; // relance l'animation du timbre
        timbre.classList.add('is-tamponne');
    });

    // À la souris ou au doigt, choisir un service passe à la suite. Au clavier
    // (detail = 0), les flèches parcourent la liste sans changer d'étape.
    form.querySelector('.cf-choix').addEventListener('click', e => {
        if (e.target.closest('label') && e.detail > 0) setTimeout(() => { if (n === 0 && form.service.value) aller(1); }, calme ? 0 : 480);
    });

    retour.addEventListener('click', () => { effacerErreurs(); aller(n - 1); });

    // Lien venu de la page Studio Oakflow : le service est déjà choisi.
    let depart = 0;
    if (new URLSearchParams(location.search).get('service') === 'studio') {
        form.querySelector('[value="Studio Oakflow"]').checked = true;
        form.service.forEach(r => { if (r.checked) r.dispatchEvent(new Event('change', { bubbles: true })); });
        remplirLettre();
        depart = 1;
    }

    function chargerCalendrier() {
        $('calendly-gate').hidden = false;
        const s = document.createElement('script');
        s.src = 'https://assets.calendly.com/assets/external/widget.js';
        s.async = true;
        document.body.appendChild(s);
    }

    form.addEventListener('submit', async e => {
        e.preventDefault();
        if (envoi || !etapeValide()) return;
        if (n < 2) { aller(n + 1); return; }

        envoi = true;
        suite.disabled = retour.disabled = true;
        suite.textContent = 'Envoi en cours';
        courrier.classList.add('is-pliee');
        // Sur téléphone, l'enveloppe est au-dessus de l'écran au moment de l'envoi.
        if (courrier.getBoundingClientRect().top < 90) window.scrollBy({ top: courrier.getBoundingClientRect().top - 110, behavior: calme ? 'instant' : 'smooth' });
        const service = form.service.value;

        try {
            const [res] = await Promise.all([
                fetch('/api/contact', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        service,
                        full_name: form.full_name.value.trim(),
                        lead_email: form.lead_email.value.trim(),
                        company: form.company.value.trim(),
                        pain_point: form.pain_point.value.trim(),
                    }),
                }),
                pause(1500), // le temps que l'enveloppe se ferme
            ]);
            if (!res.ok) throw new Error('Réponse ' + res.status);

            OakflowGA.track('generate_lead', { source: 'qualification_form', service });
            courrier.classList.add('is-partie');
            await pause(750);
            form.hidden = courrier.hidden = true;
            cf.classList.add('is-fini');
            $('qual-success').hidden = false;
            $('qual-success').focus({ preventScroll: true });
            $('qual-success').scrollIntoView({ behavior: calme ? 'instant' : 'smooth', block: 'center' });
            chargerCalendrier();
        } catch (err) {
            console.error('[contact]', err.message);
            courrier.classList.remove('is-pliee');
            suite.disabled = retour.disabled = false;
            suite.textContent = 'Envoyer ma demande';
            erreur("L'envoi n'a pas abouti. Vos réponses sont toujours là : réessayez, ou écrivez à oakflowai@gmail.com.");
        } finally {
            envoi = false;
        }
    });

    remplirLettre();
    aller(depart, false);
})();

// ── Haut de page : trois documents se remplissent, le visiteur valide ──
(function () {
    const bureau = document.getElementById('bureau');
    if (!bureau || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const docs = [...bureau.querySelectorAll('.bu-doc')];
    const etat = document.getElementById('bu-etat');
    const bouton = document.getElementById('bu-valider');
    const pause = ms => new Promise(ok => setTimeout(ok, ms));
    let seul = true;      // la démo valide seule tant que le visiteur ne s'en mêle pas
    let valider = null;   // renseigné quand un document attend sa validation

    const reprendreLaMain = () => { seul = false; };
    bouton.addEventListener('pointerenter', reprendreLaMain);
    bouton.addEventListener('focus', reprendreLaMain);
    bouton.addEventListener('click', () => {
        reprendreLaMain();
        if (valider) valider();
        else jouer();
    });

    async function jouer() {
        bouton.disabled = true;
        docs.forEach(d => d.classList.remove('is-devant', 'is-suivant', 'is-rempli', 'is-tamponne', 'is-valide'));
        bureau.classList.add('is-jouee');

        for (const [i, doc] of docs.entries()) {
            doc.classList.remove('is-suivant');
            doc.classList.add('is-devant');
            docs[i + 1]?.classList.add('is-suivant');
            etat.textContent = "L'IA prépare";
            bouton.textContent = doc.dataset.bouton;
            bouton.hidden = false;
            await pause(550);
            doc.classList.add('is-rempli');
            await pause(1250);

            etat.textContent = 'À vous de valider';
            bouton.disabled = false;
            await new Promise(ok => {
                valider = ok;
                setTimeout(async () => {
                    if (!seul || valider !== ok) return;
                    bouton.classList.add('is-presse');
                    await pause(180);
                    bouton.classList.remove('is-presse');
                    ok();
                }, 1300);
            });
            valider = null;
            bouton.disabled = true;
            doc.classList.add('is-tamponne');
            await pause(750);
            doc.classList.replace('is-devant', 'is-valide');
        }

        bureau.classList.remove('is-jouee');
        etat.textContent = 'Cinq tâches prêtes (exemples fictifs)';
        bouton.textContent = 'Revoir';
        bouton.disabled = false;
    }

    const obs = new IntersectionObserver(entrees => {
        if (!entrees.some(e => e.isIntersecting)) return;
        obs.disconnect();
        jouer();
    }, { threshold: .5 });
    obs.observe(bureau);
})();

// ── Démo : une facture classée, étape par étape ──
(function () {
    const demo = document.getElementById('factureDemo');
    if (!demo || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const steps = demo.querySelectorAll('.fd-step');
    const replay = document.getElementById('factureReplay');
    let timers = [];

    function play() {
        timers.forEach(clearTimeout);
        steps.forEach(s => s.classList.remove('is-on'));
        timers = [...steps].map((s, i) => setTimeout(() => s.classList.add('is-on'), 400 + i * 1100));
    }

    demo.classList.add('fd-wait');
    replay.hidden = false;
    replay.addEventListener('click', play);

    const obs = new IntersectionObserver(entries => {
        if (!entries.some(e => e.isIntersecting)) return;
        obs.disconnect();
        play();
    }, { rootMargin: '0px 0px -25% 0px' });
    obs.observe(demo);
})();
