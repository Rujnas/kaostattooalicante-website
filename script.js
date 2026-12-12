document.addEventListener('DOMContentLoaded', function() {
    const hasDropdowns = document.querySelectorAll('.has-dropdown');
    const pages = document.querySelectorAll('.page');
    const SCROLL_KEY_PREFIX = 'kaos-scroll-';
    const loadingOverlay = document.querySelector('.loading-overlay');

    // Sequential scroll reveal setup
    const scrollRevealObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                observer.unobserve(entry.target);
            }
        });
    }, {
        threshold: 0.2,
        rootMargin: '0px 0px -60px 0px'
    });

    const pageRevealConfigs = {
        home: [
            { selector: '.hero-content', baseDelay: 0, step: 80 },
            { selector: '.home-about-content > *', baseDelay: 80, step: 70 },
            { selector: '.home-gallery-title', baseDelay: 220, step: 60 },
            { selector: '.home-gallery-item', baseDelay: 260, step: 60 },
            { selector: '.cta-left > *', baseDelay: 420, step: 50 },
            { selector: '.cta-right', baseDelay: 450, step: 0 }
        ],
        tatuadores: [
            { selector: '.team-hero .hero-content', baseDelay: 0, step: 80 },
            { selector: '.team-profile-card', baseDelay: 120, step: 70 },
            { selector: '.team-logo-divider', baseDelay: 160, step: 60 },
            { selector: '.team-profile-card .btn-portfolio', baseDelay: 220, step: 50 }
        ],
        anilladora: [
            { selector: '.team-hero .hero-content', baseDelay: 0, step: 80 },
            { selector: '.team-logo-divider', baseDelay: 100, step: 60 },
            { selector: '.team-profile-card', baseDelay: 160, step: 60 },
            { selector: '.team-profile-card .btn-portfolio', baseDelay: 220, step: 50 }
        ],
        'portfolio-tailor': [
            { selector: '.page-content > *:not(.portfolio-gallery-wrap)', baseDelay: 0, step: 70 },
            { selector: '.portfolio-gallery .gallery-item, .portfolio-gallery-wrap .masonry-item', baseDelay: 180, step: 50 }
        ],
        'portfolio-greka': [
            { selector: '.page-content > *:not(.portfolio-gallery-wrap)', baseDelay: 0, step: 70 },
            { selector: '.portfolio-gallery .gallery-item, .portfolio-gallery-wrap .masonry-item', baseDelay: 180, step: 50 }
        ],
        blog: [
            { selector: '.page-content > *', baseDelay: 0, step: 70 },
            { selector: '.blog-card', baseDelay: 160, step: 55 }
        ]
    };

    const scrollRevealTargetsByPage = new Map();

    const getOrCreateScrollRevealTargets = (pageId) => {
        if (scrollRevealTargetsByPage.has(pageId)) {
            return scrollRevealTargetsByPage.get(pageId);
        }

        const config = pageRevealConfigs[pageId];
        const pageElement = document.getElementById(pageId);
        if (!config || !pageElement) {
            return [];
        }

        const collected = new Set();
        const targets = [];

        config.forEach(({ selector, baseDelay = 0, step = 60 }) => {
            const elements = pageElement.querySelectorAll(selector);
            elements.forEach((element, index) => {
                if (collected.has(element)) return;
                collected.add(element);

                if (!element.hasAttribute('data-scroll-reveal')) {
                    element.setAttribute('data-scroll-reveal', '');
                }

                const isHomePage = pageId === 'home';
                const isPortfolioPage = pageId.startsWith('portfolio-');
                const isMobileViewport = window.innerWidth <= 1024;
                const shouldAccelerate = isMobileViewport && (isHomePage || isPortfolioPage);
                const delayFactor = shouldAccelerate ? 0.55 : 1;
                const rawDelay = (baseDelay + index * step) * delayFactor;
                const delayCap = isHomePage ? 500 : (isPortfolioPage ? 520 : 650);
                const delay = Math.min(rawDelay, delayCap);
                element.style.setProperty('--scroll-seq-delay', `${Math.round(delay)}ms`);
                element.dataset.scrollRevealDelay = delay;
                targets.push(element);
            });
        });

        scrollRevealTargetsByPage.set(pageId, targets);
        return targets;
    };

    const resetScrollRevealForPage = (pageId) => {
        const targets = getOrCreateScrollRevealTargets(pageId);
        targets.forEach(target => {
            target.classList.remove('is-visible');
            scrollRevealObserver.unobserve(target);
            scrollRevealObserver.observe(target);
        });
    };

    // --- Clean URL routing (History API) ---
    const STYLE_PAGES = new Set([
        'fineline', 'realismo', 'tradicional', 'anime', 'blackwork',
        'cartoon', 'geometrico', 'japones', 'lettering', 'microrealismo'
    ]);

    // Portfolio sub-pages map to a parent PAGE (lang-aware slug resolved later)
    const PORTFOLIO_PARENT_PAGE = {
        'portfolio-tailor': 'tatuadores',
        'portfolio-greka': 'anilladora'
    };

    // Per-page URL slug by language (segment only, no slashes; '' = home).
    // 'estilos' is the landing slug shared by all STYLE_PAGES.
    const SLUGS = {
        home:              { es: '',                 en: '' },
        tatuadores:        { es: 'equipo',           en: 'team' },
        anilladora:        { es: 'anilladora',       en: 'piercer' },
        tatuajes:          { es: 'tatuajes',         en: 'tattoos' },
        piercings:         { es: 'piercings',        en: 'piercings' },
        'dibujos-cuadros': { es: 'dibujos-cuadros',  en: 'art' },
        contacto:          { es: 'contacto',         en: 'contact' },
        blog:              { es: 'blog',             en: 'blog' },
        estilos:           { es: 'estilos',          en: 'styles' },
        privacidad:        { es: 'politica-de-privacidad', en: 'privacy-policy' },
        cookies:           { es: 'politica-de-cookies',    en: 'cookie-policy' },
        'aviso-legal':     { es: 'aviso-legal',           en: 'legal-notice' }
    };

    // path (without /en prefix) -> pageId, per language
    const PATH_TO_PAGE_BY_LANG = { es: {}, en: {} };
    ['es', 'en'].forEach(lang => {
        Object.entries(SLUGS).forEach(([pageId, slugs]) => {
            if (pageId === 'estilos') return; // handled specially (hash-based)
            const seg = slugs[lang];
            PATH_TO_PAGE_BY_LANG[lang]['/' + (seg ? seg + '/' : '')] = pageId;
        });
    });

    const normalizePath = (p) => {
        if (!p || p === '/') return '/';
        return p.endsWith('/') ? p : p + '/';
    };

    // --- Language management ---
    const getLangFromUrl = () => {
        const p = window.location.pathname;
        return (p === '/en' || p.startsWith('/en/')) ? 'en' : 'es';
    };

    const stripLangPrefix = (pathname) => {
        if (pathname === '/en' || pathname === '/en/') return '/';
        if (pathname.startsWith('/en/')) return pathname.substring(3);
        return pathname;
    };

    const currentLang = () => document.documentElement.lang || 'es';
    const t = (es, en) => currentLang() === 'en' ? en : es;
    // Extract only the visible text for the active language from an element with bilingual spans
    const visibleText = (el) => {
        const lang = currentLang();
        const span = el.querySelector(`[lang="${lang}"]`);
        return span ? span.textContent.trim() : el.textContent.trim();
    };

    const setLang = (lang) => {
        document.documentElement.lang = lang;
        // Update lang switcher active states
        document.querySelectorAll('.lang-switcher a').forEach(a => {
            a.classList.toggle('active', a.dataset.lang === lang);
        });
        // Swap translatable attributes (placeholders, data-question, etc.)
        document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
            if (lang === 'en') {
                if (!el.dataset.originalPlaceholder) el.dataset.originalPlaceholder = el.placeholder;
                el.placeholder = el.dataset.i18nPlaceholder;
            } else {
                if (el.dataset.originalPlaceholder) el.placeholder = el.dataset.originalPlaceholder;
            }
        });
        document.querySelectorAll('[data-i18n-value]').forEach(el => {
            if (lang === 'en') {
                if (!el.dataset.originalValue) el.dataset.originalValue = el.value;
                el.value = el.dataset.i18nValue;
            } else {
                if (el.dataset.originalValue) el.value = el.dataset.originalValue;
            }
        });
        document.querySelectorAll('[data-i18n-title]').forEach(el => {
            if (lang === 'en') {
                if (!el.dataset.originalTitle) el.dataset.originalTitle = el.title;
                el.title = el.dataset.i18nTitle;
            } else {
                if (el.dataset.originalTitle) el.title = el.dataset.originalTitle;
            }
        });
        document.querySelectorAll('[data-i18n-aria-label]').forEach(el => {
            if (lang === 'en') {
                if (!el.dataset.originalAriaLabel) el.dataset.originalAriaLabel = el.getAttribute('aria-label');
                el.setAttribute('aria-label', el.dataset.i18nAriaLabel);
            } else {
                if (el.dataset.originalAriaLabel) el.setAttribute('aria-label', el.dataset.originalAriaLabel);
            }
        });
        // Swap select option text for i18n
        document.querySelectorAll('[data-i18n-select]').forEach(select => {
            select.querySelectorAll('option').forEach(opt => {
                if (lang === 'en' && opt.dataset.en) {
                    if (!opt.dataset.originalText) opt.dataset.originalText = opt.textContent;
                    opt.textContent = opt.dataset.en;
                } else if (lang !== 'en' && opt.dataset.originalText) {
                    opt.textContent = opt.dataset.originalText;
                }
            });
        });
        // Swap FAQ data-question/data-answer for the expanded panel
        document.querySelectorAll('.faq-item').forEach(btn => {
            if (lang === 'en') {
                if (btn.dataset.questionEn) {
                    if (!btn.dataset.questionEs) btn.dataset.questionEs = btn.dataset.question;
                    btn.dataset.question = btn.dataset.questionEn;
                }
                if (btn.dataset.answerEn) {
                    if (!btn.dataset.answerEs) btn.dataset.answerEs = btn.dataset.answer;
                    btn.dataset.answer = btn.dataset.answerEn;
                }
            } else {
                if (btn.dataset.questionEs) btn.dataset.question = btn.dataset.questionEs;
                if (btn.dataset.answerEs) btn.dataset.answer = btn.dataset.answerEs;
            }
        });
    };

    const langPrefix = () => currentLang() === 'en' ? '/en' : '';

    // Build an absolute-ish path for a page in a specific language
    const pathForPageLang = (pageId, lang) => {
        const prefix = lang === 'en' ? '/en' : '';
        const build = (seg, hash) => {
            const base = '/' + (seg ? seg + '/' : '');
            return prefix + base + (hash ? '#' + hash : '');
        };
        if (STYLE_PAGES.has(pageId)) {
            return build(SLUGS.estilos[lang], pageId);
        }
        if (PORTFOLIO_PARENT_PAGE[pageId]) {
            const parent = PORTFOLIO_PARENT_PAGE[pageId];
            return build(SLUGS[parent][lang], pageId);
        }
        const slugs = SLUGS[pageId];
        return build(slugs ? slugs[lang] : '', null);
    };

    const getPathForPage = (pageId) => pathForPageLang(pageId, currentLang());

    const getPageFromCurrentUrl = () => {
        const lang = getLangFromUrl();
        const rawPathname = normalizePath(window.location.pathname);
        const pathname = normalizePath(stripLangPrefix(rawPathname));
        const hash = (window.location.hash || '').replace('#', '');

        const estilosPath = '/' + SLUGS.estilos[lang] + '/';
        const equipoPath = '/' + SLUGS.tatuadores[lang] + '/';
        const anilladoraPath = '/' + SLUGS.anilladora[lang] + '/';

        if (pathname === estilosPath) {
            return (hash && STYLE_PAGES.has(hash)) ? hash : 'fineline';
        }
        if (pathname === equipoPath && hash) {
            const candidate = hash.startsWith('portfolio-') ? hash : 'portfolio-' + hash;
            if (PORTFOLIO_PARENT_PAGE[candidate] === 'tatuadores') return candidate;
        }
        if (pathname === anilladoraPath && hash === 'portfolio-greka') {
            return 'portfolio-greka';
        }
        return PATH_TO_PAGE_BY_LANG[lang][pathname] || 'home';
    };

    // Migrate old hash-based URLs (e.g. /#contacto -> /contacto/)
    const migrateOldHashUrl = () => {
        const lang = getLangFromUrl();
        const rawPathname = normalizePath(window.location.pathname);
        const pathname = normalizePath(stripLangPrefix(rawPathname));
        if (pathname !== '/') return null;
        const hash = (window.location.hash || '').replace('#', '');
        if (!hash || hash === 'home') return null;
        // Only migrate hashes that map to a real page (top-level, style or portfolio)
        const known = (SLUGS[hash] && hash !== 'home') || STYLE_PAGES.has(hash) || PORTFOLIO_PARENT_PAGE[hash];
        if (!known) return null;
        const newPath = pathForPageLang(hash, lang);
        history.replaceState(null, '', newPath);
        return hash;
    };

    let SEO_DATA = {
        home: {
            es: { title: 'Kaos Tattoo | Tatuajes y Piercings en Alicante', desc: 'Estudio de tatuajes y piercings en Alicante. Equipo profesional especializado en múltiples estilos. Cuéntanos tu idea y te asesoramos.' },
            en: { title: 'Kaos Tattoo | Tattoo & Piercing Studio in Alicante', desc: 'Tattoo and piercing studio in Alicante. Professional team specialised in many styles. Tell us your idea and we will guide you.' }
        },
        tatuajes: {
            es: { title: 'Tatuajes en Alicante | Kaos Tattoo', desc: 'Estilos, artistas, proceso y cuidados de tatuaje en Kaos Tattoo Alicante. Diseño personalizado y asesoramiento en cada proyecto.' },
            en: { title: 'Tattoos in Alicante | Kaos Tattoo', desc: "Kaos Tattoo's artists, styles, process and tattoo aftercare in Alicante. Custom design and guidance for every project." }
        },
        piercings: {
            es: { title: 'Piercings en Alicante | Kaos Tattoo', desc: 'Piercings profesionales en Alicante con material de calidad e higiene certificada. Asesoramiento, colocación y cuidados en Kaos Tattoo.' },
            en: { title: 'Piercings in Alicante | Kaos Tattoo', desc: 'Professional piercings in Alicante with quality jewellery and certified hygiene. Advice, placement and aftercare at Kaos Tattoo.' }
        },
        tatuadores: {
            es: { title: 'Equipo de tatuadores en Alicante | Kaos Tattoo', desc: 'Conoce a Tailor, tatuador y responsable de Kaos Tattoo en Alicante. Especializado en tradicional, color, realismo y línea fina.' },
            en: { title: 'Our tattoo team in Alicante | Kaos Tattoo', desc: 'Meet Tailor, tattoo artist and studio manager at Kaos Tattoo in Alicante. Specialised in traditional, colour, realism and fine line.' }
        },
        anilladora: {
            es: { title: 'Anilladora profesional en Alicante | Kaos Tattoo', desc: 'La Greka, anilladora profesional en Kaos Tattoo Alicante. Piercings seguros con asesoramiento personalizado y máxima higiene.' },
            en: { title: 'Professional piercer in Alicante | Kaos Tattoo', desc: 'La Greka, professional piercer at Kaos Tattoo Alicante. Safe piercings with personalised advice and the highest hygiene standards.' }
        },
        'dibujos-cuadros': {
            es: { title: 'Dibujos y cuadros personalizados | Kaos Tattoo Alicante', desc: 'Cuadros y dibujos hechos a mano por Kike en Kaos Tattoo Alicante. Piezas únicas y encargos personalizados, incluidos retratos de mascotas.' },
            en: { title: 'Custom drawings and paintings | Kaos Tattoo Alicante', desc: 'Handmade paintings and drawings by Kike at Kaos Tattoo Alicante. Unique pieces and custom commissions, including pet portraits.' }
        },
        contacto: {
            es: { title: 'Contacto | Kaos Tattoo Alicante', desc: 'Contacta con Kaos Tattoo en Alicante. Cuéntanos tu idea de tatuaje o piercing y te responderemos lo antes posible.' },
            en: { title: 'Contact | Kaos Tattoo Alicante', desc: 'Get in touch with Kaos Tattoo in Alicante. Tell us your tattoo or piercing idea and we will get back to you as soon as possible.' }
        },
        blog: {
            es: { title: 'Blog | Kaos Tattoo Alicante', desc: 'Novedades, consejos y últimas publicaciones de Kaos Tattoo, estudio de tatuajes y piercings en Alicante.' },
            en: { title: 'Blog | Kaos Tattoo Alicante', desc: 'News, tips and the latest posts from Kaos Tattoo, a tattoo and piercing studio in Alicante.' }
        },
        fineline: {
            es: { title: 'Estilos de tatuaje | Kaos Tattoo Alicante', desc: 'Descubre los estilos de tatuaje de Kaos Tattoo Alicante: fine line, realismo, japonés, blackwork, lettering y muchos más.' },
            en: { title: 'Tattoo styles | Kaos Tattoo Alicante', desc: 'Discover the tattoo styles at Kaos Tattoo Alicante: fine line, realism, Japanese, blackwork, lettering and many more.' }
        },
        privacidad: {
            es: { title: 'Política de Privacidad | Kaos Tattoo Alicante', desc: 'Política de Privacidad de Kaos Tattoo Alicante: cómo recogemos y tratamos tus datos personales según el RGPD y la LOPDGDD.' },
            en: { title: 'Privacy Policy | Kaos Tattoo Alicante', desc: 'Privacy Policy of Kaos Tattoo Alicante: how we collect and process your personal data under the GDPR and Spanish law.' }
        },
        cookies: {
            es: { title: 'Política de Cookies | Kaos Tattoo Alicante', desc: 'Política de Cookies de Kaos Tattoo Alicante: qué cookies usamos, con qué finalidad y cómo puedes aceptarlas, rechazarlas o borrarlas.' },
            en: { title: 'Cookie Policy | Kaos Tattoo Alicante', desc: 'Cookie Policy of Kaos Tattoo Alicante: which cookies we use, why, and how you can accept, reject or delete them.' }
        },
        'aviso-legal': {
            es: { title: 'Aviso Legal | Kaos Tattoo Alicante', desc: 'Aviso Legal de Kaos Tattoo Alicante: condiciones de uso del sitio web, propiedad intelectual y responsabilidades.' },
            en: { title: 'Legal Notice | Kaos Tattoo Alicante', desc: 'Legal Notice of Kaos Tattoo Alicante: website terms of use, intellectual property and liability.' }
        }
    };
    try {
        const seoScriptEl = document.getElementById('kaos-seo-data');
        if (seoScriptEl && seoScriptEl.textContent.trim()) {
            SEO_DATA = Object.assign(SEO_DATA, JSON.parse(seoScriptEl.textContent));
        }
    } catch (e) {}

    const canonicalPathForPageLang = (pageId, lang) => {
        const prefix = lang === 'en' ? '/en' : '';
        if (STYLE_PAGES.has(pageId)) {
            const seg = SLUGS.estilos[lang];
            return prefix + '/' + (seg ? seg + '/' : '');
        }
        if (PORTFOLIO_PARENT_PAGE[pageId]) {
            const parent = PORTFOLIO_PARENT_PAGE[pageId];
            const seg = SLUGS[parent][lang];
            return prefix + '/' + (seg ? seg + '/' : '');
        }
        const slugs = SLUGS[pageId];
        const seg = slugs ? slugs[lang] : '';
        return prefix + '/' + (seg ? seg + '/' : '');
    };

    const getSeoForPage = (pageId, lang) => {
        if (SEO_DATA[pageId] && SEO_DATA[pageId][lang]) {
            return SEO_DATA[pageId][lang];
        }
        if (STYLE_PAGES.has(pageId) && SEO_DATA.fineline && SEO_DATA.fineline[lang]) {
            return SEO_DATA.fineline[lang];
        }
        if (PORTFOLIO_PARENT_PAGE[pageId]) {
            const parent = PORTFOLIO_PARENT_PAGE[pageId];
            if (SEO_DATA[parent] && SEO_DATA[parent][lang]) {
                return SEO_DATA[parent][lang];
            }
        }
        return SEO_DATA.home ? SEO_DATA.home[lang] : null;
    };

    const updateHeadMeta = (pageId) => {
        const lang = currentLang();
        const seo = getSeoForPage(pageId, lang);
        if (!seo) return;

        // 1. Page Title
        document.title = seo.title;

        // 2. Meta description
        const descMeta = document.querySelector('meta[name="description"]');
        if (descMeta) descMeta.setAttribute('content', seo.desc);

        // URLs
        const origin = 'https://kaostattooalicante.es';
        const canonicalUrl = origin + canonicalPathForPageLang(pageId, lang);
        const esUrl = origin + canonicalPathForPageLang(pageId, 'es');
        const enUrl = origin + canonicalPathForPageLang(pageId, 'en');

        // 3. Canonical Link
        const canonicalLink = document.querySelector('link[rel="canonical"]');
        if (canonicalLink) canonicalLink.setAttribute('href', canonicalUrl);

        // 4. Hreflang alternates
        const altEs = document.querySelector('link[rel="alternate"][hreflang="es"]');
        if (altEs) altEs.setAttribute('href', esUrl);
        const altEn = document.querySelector('link[rel="alternate"][hreflang="en"]');
        if (altEn) altEn.setAttribute('href', enUrl);
        const altDefault = document.querySelector('link[rel="alternate"][hreflang="x-default"]');
        if (altDefault) altDefault.setAttribute('href', esUrl);

        // 5. Open Graph tags
        const ogLocale = document.querySelector('meta[property="og:locale"]');
        if (ogLocale) ogLocale.setAttribute('content', lang === 'en' ? 'en_US' : 'es_ES');

        const ogUrl = document.querySelector('meta[property="og:url"]');
        if (ogUrl) ogUrl.setAttribute('content', canonicalUrl);

        const ogTitle = document.querySelector('meta[property="og:title"]');
        if (ogTitle) ogTitle.setAttribute('content', seo.title);

        const ogDesc = document.querySelector('meta[property="og:description"]');
        if (ogDesc) ogDesc.setAttribute('content', seo.desc);

        // 6. Twitter tags
        const twUrl = document.querySelector('meta[name="twitter:url"]');
        if (twUrl) twUrl.setAttribute('content', canonicalUrl);

        const twTitle = document.querySelector('meta[name="twitter:title"]');
        if (twTitle) twTitle.setAttribute('content', seo.title);

        const twDesc = document.querySelector('meta[name="twitter:description"]');
        if (twDesc) twDesc.setAttribute('content', seo.desc);

        // 7. Virtual page view for Google Analytics / Tag Manager
        if (window.dataLayer && Array.isArray(window.dataLayer)) {
            window.dataLayer.push({
                event: 'page_view',
                page_path: canonicalPathForPageLang(pageId, lang),
                page_title: seo.title
            });
        }
    };

    // Update all nav link hrefs to the current language
    const updateNavHrefs = () => {
        document.querySelectorAll('a[data-page]').forEach(a => {
            const qs = a.dataset.tipo ? '?tipo=' + a.dataset.tipo : '';
            a.href = getPathForPage(a.dataset.page) + qs;
        });
        const pageId = currentPageId || getPageFromCurrentUrl();
        const esLink = document.querySelector('.lang-switcher a[data-lang="es"]');
        if (esLink) esLink.href = pathForPageLang(pageId, 'es');
        const enLink = document.querySelector('.lang-switcher a[data-lang="en"]');
        if (enLink) enLink.href = pathForPageLang(pageId, 'en');
        const logo = document.querySelector('.logo-link');
        if (logo) logo.href = pathForPageLang('home', currentLang());
    };

    const navigateTo = (pageId, { replace = false, scrollTop = true } = {}) => {
        const path = getPathForPage(pageId);
        if (replace) {
            history.replaceState({ pageId }, '', path);
        } else {
            history.pushState({ pageId }, '', path);
        }
        showPage(pageId, { shouldScrollTop: scrollTop });
        updateNavHrefs();
        window.dispatchEvent(new CustomEvent('pagechange', { detail: { pageId } }));
    };

    const switchLanguage = (targetLang) => {
        if (targetLang === currentLang()) return;
        const pageId = getPageFromCurrentUrl();
        setLang(targetLang);
        const newPath = getPathForPage(pageId);
        history.pushState({ pageId }, '', newPath);
        // Update all nav link hrefs to reflect new language
        updateNavHrefs();
        updateHeadMeta(pageId);
    };

    const getScrollKey = (pageId) => `${SCROLL_KEY_PREFIX}${pageId}`;

    const BLOG_PAGE_ID = 'blog';
    const BLOG_FEED_URL = 'https://medium.com/@sastreg86/feed';
    const BLOG_MAX_ITEMS = 6;
    const BLOG_CACHE_KEY = 'kaos-medium-feed-v3';
    const BLOG_CACHE_TTL_MS = 30 * 60 * 1000;
    const BLOG_OG_IMAGE_CACHE_KEY = 'kaos-medium-og-image-v1';
    const BLOG_OG_IMAGE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

    const formatBlogDate = (dateValue) => {
        if (!dateValue) return '';
        const date = new Date(dateValue);
        if (Number.isNaN(date.getTime())) return '';
        return date.toLocaleDateString(currentLang() === 'en' ? 'en-US' : 'es-ES', { year: 'numeric', month: 'short', day: 'numeric' });
    };

    const stripHtmlToText = (value) => {
        if (!value) return '';
        const wrapper = document.createElement('div');
        wrapper.innerHTML = value;
        return (wrapper.textContent || wrapper.innerText || '').trim();
    };

    const pickLargestFromSrcset = (srcset) => {
        if (!srcset) return '';
        const parts = srcset
            .split(',')
            .map(part => part.trim())
            .filter(Boolean);

        if (parts.length === 0) return '';
        const last = parts[parts.length - 1];
        return (last.split(/\s+/)[0] || '').trim();
    };

    const isUsableImageUrl = (url) => {
        if (!url) return false;
        const value = String(url).trim();
        if (!value) return false;
        if (value.startsWith('data:')) return false;
        return true;
    };

    const isProbablyContentImageUrl = (url) => {
        if (!isUsableImageUrl(url)) return false;
        const value = String(url).toLowerCase();
        if (value.includes('/_/stat')) return false;
        if (value.includes('pixel')) return false;
        return true;
    };

    const getMediumItemImage = (item) => {
        if (!item) return '';
        const content = item.content || item.description || '';

        if (content) {
            const template = document.createElement('template');
            template.innerHTML = content;

            const images = Array.from(template.content.querySelectorAll('img'));
            for (const img of images) {
                const candidates = [
                    img.getAttribute('data-src'),
                    img.getAttribute('data-original'),
                    pickLargestFromSrcset(img.getAttribute('srcset')),
                    img.getAttribute('src')
                ];

                for (const candidate of candidates) {
                    if (isProbablyContentImageUrl(candidate)) return String(candidate).trim();
                }
            }
        }

        if (isUsableImageUrl(item.thumbnail)) return item.thumbnail;
        return '';
    };

    const getCachedBlogFeed = () => {
        try {
            const raw = localStorage.getItem(BLOG_CACHE_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.timestamp || !Array.isArray(parsed.items)) return null;
            if (Date.now() - parsed.timestamp > BLOG_CACHE_TTL_MS) return null;
            return parsed.items;
        } catch {
            return null;
        }
    };

    const getCachedOgImage = (link) => {
        if (!link) return '';
        try {
            const raw = localStorage.getItem(BLOG_OG_IMAGE_CACHE_KEY);
            if (!raw) return '';
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object') return '';

            const entry = parsed[link];
            if (!entry || typeof entry !== 'object') return '';
            if (!entry.ts || !entry.url) return '';
            if (Date.now() - entry.ts > BLOG_OG_IMAGE_CACHE_TTL_MS) return '';
            return entry.url;
        } catch {
            return '';
        }
    };

    const setCachedOgImage = (link, url) => {
        if (!link || !url) return;
        try {
            const raw = localStorage.getItem(BLOG_OG_IMAGE_CACHE_KEY);
            const parsed = raw ? JSON.parse(raw) : {};
            const next = parsed && typeof parsed === 'object' ? parsed : {};
            next[link] = { ts: Date.now(), url };
            localStorage.setItem(BLOG_OG_IMAGE_CACHE_KEY, JSON.stringify(next));
        } catch {
            // ignore
        }
    };

    const fetchMediumOgImage = async (postUrl) => {
        if (!postUrl) return '';
        const cached = getCachedOgImage(postUrl);
        if (cached) return cached;

        const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(postUrl)}`;
        const response = await fetch(proxyUrl, { cache: 'no-store' });
        if (!response.ok) return '';

        const html = await response.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const meta = doc.querySelector('meta[property="og:image"], meta[name="og:image"], meta[name="twitter:image"]');
        const imageUrl = meta ? (meta.getAttribute('content') || '') : '';
        if (!isUsableImageUrl(imageUrl)) return '';

        setCachedOgImage(postUrl, imageUrl);
        return imageUrl;
    };

    const setCachedBlogFeed = (items) => {
        try {
            localStorage.setItem(BLOG_CACHE_KEY, JSON.stringify({ timestamp: Date.now(), items }));
        } catch {
            // ignore
        }
    };

    const fetchMediumFeed = async () => {
        const endpoints = [
            '/blog-feed.php',
            'blog-feed.php',
            '/blog-cache.json',
            'blog-cache.json',
            `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(BLOG_FEED_URL)}`
        ];

        for (const endpoint of endpoints) {
            try {
                const response = await fetch(endpoint, { cache: 'no-store' });
                if (!response.ok) continue;
                const data = await response.json();
                if (data && data.status === 'ok' && Array.isArray(data.items) && data.items.length > 0) {
                    return data.items;
                }
            } catch {
                // Try next endpoint fallback
            }
        }

        throw new Error('All blog feed endpoints failed');
    };

    const sanitizeMediumHtml = (html) => {
        const template = document.createElement('template');
        template.innerHTML = html || '';

        template.content.querySelectorAll('script, iframe').forEach(node => node.remove());
        template.content.querySelectorAll('[style]').forEach(node => node.removeAttribute('style'));

        return template.innerHTML;
    };

    const openBlogArticleModal = ({ title, pubDate, link, html, imageUrl }) => {
        const overlay = document.createElement('div');
        overlay.className = 'blog-modal';
        overlay.innerHTML = `
            <div class="blog-modal-content" role="dialog" aria-modal="true" aria-label="${(title || t('Artículo', 'Article')).replace(/"/g, '&quot;')}">
                <button class="blog-modal-close" type="button" aria-label="${t('Cerrar', 'Close')}">&times;</button>
                <div class="blog-modal-header">
                    <h2 class="blog-modal-title">${title || ''}</h2>
                    <div class="blog-modal-meta">
                        <span class="blog-modal-date">${formatBlogDate(pubDate)}</span>
                        <a class="blog-modal-medium" href="${link || '#'}" target="_blank" rel="noopener">${t('Leer en Medium', 'Read on Medium')}</a>
                    </div>
                </div>
                <div class="blog-modal-article"></div>
            </div>
        `;

        const normalizeImageUrlForCompare = (url) => {
            if (!url) return '';
            const raw = String(url).trim();
            if (!raw) return '';
            try {
                const parsed = new URL(raw);
                return `${parsed.origin}${parsed.pathname}`;
            } catch {
                return raw.split('?')[0];
            }
        };

        const getBestImgSrc = (img) => {
            if (!img) return '';
            const candidates = [
                img.getAttribute('data-src'),
                img.getAttribute('data-original'),
                pickLargestFromSrcset(img.getAttribute('srcset')),
                img.getAttribute('src')
            ];
            for (const candidate of candidates) {
                if (isUsableImageUrl(candidate)) return String(candidate).trim();
            }
            return '';
        };

        const articleEl = overlay.querySelector('.blog-modal-article');
        if (articleEl) {
            const sanitized = sanitizeMediumHtml(html);
            const template = document.createElement('template');
            template.innerHTML = sanitized;

            const normalizedCover = normalizeImageUrlForCompare(imageUrl);
            const hasCoverAlready = Boolean(imageUrl) && Array.from(template.content.querySelectorAll('img')).some(img => {
                const best = getBestImgSrc(img);
                return normalizeImageUrlForCompare(best) === normalizedCover;
            });
            const shouldAddCover = Boolean(imageUrl) && !hasCoverAlready;

            articleEl.innerHTML = '';
            if (shouldAddCover) {
                const cover = document.createElement('div');
                cover.className = 'blog-modal-cover';

                const img = document.createElement('img');
                img.src = imageUrl;
                img.alt = title ? `${t('Imagen de', 'Image of')} ${title}` : t('Imagen del artículo', 'Article image');
                img.loading = 'lazy';
                img.decoding = 'async';
                cover.appendChild(img);

                articleEl.appendChild(cover);
            }

            articleEl.appendChild(template.content);
            articleEl.querySelectorAll('img').forEach(img => {
                const currentSrc = img.getAttribute('src') || '';
                if (!isProbablyContentImageUrl(currentSrc)) {
                    const best = getBestImgSrc(img);
                    if (isUsableImageUrl(best)) {
                        img.setAttribute('src', best);
                    }
                }

                if (!img.getAttribute('loading')) img.setAttribute('loading', 'lazy');
                img.setAttribute('decoding', 'async');
            });
            articleEl.querySelectorAll('a').forEach(anchor => {
                anchor.setAttribute('target', '_blank');
                anchor.setAttribute('rel', 'noopener');
            });
        }

        const closeBtn = overlay.querySelector('.blog-modal-close');

        const close = () => {
            window.removeEventListener('keydown', onKeyDown);
            overlay.style.opacity = '0';
            document.body.classList.remove('blog-modal-open');
            setTimeout(() => {
                if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
            }, 250);
        };

        const onKeyDown = (event) => {
            if (event.key === 'Escape') {
                close();
            }
        };

        closeBtn && closeBtn.addEventListener('click', close);
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) close();
        });
        window.addEventListener('keydown', onKeyDown);

        document.body.appendChild(overlay);
        document.body.classList.add('blog-modal-open');
        requestAnimationFrame(() => {
            overlay.style.opacity = '1';
        });
    };

    const renderBlogFeed = (items) => {
        const blogPage = document.getElementById(BLOG_PAGE_ID);
        if (!blogPage) return;

        const statusEl = blogPage.querySelector('.blog-status');
        const gridEl = blogPage.querySelector('.blog-grid');
        if (!statusEl || !gridEl) return;

        gridEl.innerHTML = '';

        const sliced = (items || []).slice(0, BLOG_MAX_ITEMS);
        if (sliced.length === 0) {
            statusEl.textContent = t('No hay publicaciones disponibles ahora mismo.', 'No posts available right now.');
            return;
        }

        statusEl.textContent = '';

        sliced.forEach(item => {
            const card = document.createElement('article');
            card.className = 'blog-card';
            card.tabIndex = 0;
            card.setAttribute('role', 'button');

            const extractedImageUrl = getMediumItemImage(item);
            const cachedOgImageUrl = extractedImageUrl ? '' : getCachedOgImage(item.link);
            const imageUrl = extractedImageUrl || cachedOgImageUrl || '';
            if (imageUrl) card.dataset.coverUrl = imageUrl;

            const openFromCard = () => {
                const coverUrl = card.dataset.coverUrl || imageUrl;
                openBlogArticleModal({
                    title: item.title || '',
                    pubDate: item.pubDate,
                    link: item.link,
                    html: item.content || item.description || '',
                    imageUrl: coverUrl
                });
            };

            card.addEventListener('click', () => {
                openFromCard();
            });

            card.addEventListener('keydown', (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    openFromCard();
                }
            });

            const media = document.createElement('div');
            media.className = 'blog-card-media';
            if (imageUrl) {
                const img = document.createElement('img');
                img.src = imageUrl;
                img.alt = item.title || t('Publicación de Medium', 'Medium post');
                img.loading = 'lazy';
                media.appendChild(img);
            }
            
            const tapHint = document.createElement('span');
            tapHint.className = 'tap-hint';
            tapHint.setAttribute('aria-hidden', 'true');
            tapHint.textContent = '👆';
            media.appendChild(tapHint);

            const body = document.createElement('div');
            body.className = 'blog-card-body';

            const title = document.createElement('h3');
            title.className = 'blog-card-title';
            title.textContent = item.title || '';

            const meta = document.createElement('div');
            meta.className = 'blog-card-meta';
            meta.textContent = formatBlogDate(item.pubDate);

            const excerpt = document.createElement('p');
            excerpt.className = 'blog-card-excerpt';
            const rawText = stripHtmlToText(item.description || item.content || '');
            excerpt.textContent = rawText.length > 160 ? `${rawText.slice(0, 160).trim()}...` : rawText;

            const cta = document.createElement('a');
            cta.className = 'blog-card-cta';
            cta.textContent = t('Leer en Medium', 'Read on Medium');
            cta.href = item.link;
            cta.target = '_blank';
            cta.rel = 'noopener';
            cta.addEventListener('click', (event) => {
                event.stopPropagation();
            });
            cta.addEventListener('keydown', (event) => {
                event.stopPropagation();
            });

            body.appendChild(title);
            body.appendChild(meta);
            body.appendChild(excerpt);
            body.appendChild(cta);

            card.appendChild(media);
            card.appendChild(body);
            gridEl.appendChild(card);

            if (!imageUrl && item.link) {
                fetchMediumOgImage(item.link)
                    .then(fetchedUrl => {
                        if (!isUsableImageUrl(fetchedUrl)) return;
                        if (!card.isConnected) return;
                        if (card.dataset.coverUrl) return;

                        card.dataset.coverUrl = fetchedUrl;
                        if (!media.querySelector('img')) {
                            const img = document.createElement('img');
                            img.src = fetchedUrl;
                            img.alt = item.title || t('Publicación de Medium', 'Medium post');
                            img.loading = 'lazy';
                            media.appendChild(img);
                        }
                    })
                    .catch(() => {
                        // ignore
                    });
            }
        });
    };

    const ensureBlogFeedLoaded = async ({ force = false } = {}) => {
        const blogPage = document.getElementById(BLOG_PAGE_ID);
        if (!blogPage) return;

        const statusEl = blogPage.querySelector('.blog-status');
        const gridEl = blogPage.querySelector('.blog-grid');
        if (!statusEl || !gridEl) return;

        if (!force) {
            const cached = getCachedBlogFeed();
            if (cached) {
                renderBlogFeed(cached);
                scrollRevealTargetsByPage.delete(BLOG_PAGE_ID);
                resetScrollRevealForPage(BLOG_PAGE_ID);
                return;
            }
        }

        statusEl.textContent = t('Cargando publicaciones...', 'Loading posts...');
        gridEl.innerHTML = '';

        try {
            const items = await fetchMediumFeed();
            setCachedBlogFeed(items);
            renderBlogFeed(items);
            scrollRevealTargetsByPage.delete(BLOG_PAGE_ID);
            resetScrollRevealForPage(BLOG_PAGE_ID);
        } catch (error) {
            statusEl.textContent = t('No se pudieron cargar las publicaciones. Puedes verlas directamente en Medium.', 'Could not load posts. You can view them directly on Medium.');
            gridEl.innerHTML = '';
        }
    };

    const restoreScrollPosition = (pageId) => {
        const stored = sessionStorage.getItem(getScrollKey(pageId));
        if (stored !== null && !Number.isNaN(parseFloat(stored))) {
            requestAnimationFrame(() => {
                window.scrollTo(0, parseFloat(stored));
            });
        }
    };

    const saveScrollPosition = (pageId) => {
        sessionStorage.setItem(getScrollKey(pageId), window.scrollY.toString());
    };

    // Resolve the initial page from the URL BEFORE any scroll restore runs,
    // otherwise restoreScrollPosition() would apply the scroll saved for
    // 'home' (e.g. bottom of the page where the footer links are) to the
    // currently loading page (legal pages, etc.).
    const migratedPage = migrateOldHashUrl();
    let currentPageId = migratedPage || getPageFromCurrentUrl();
    let scrollSaveTimer = null;

    const hideLoadingOverlay = () => {
        document.body.classList.remove('is-loading');
        if (loadingOverlay) {
            loadingOverlay.classList.add('is-hidden');
        }
        restoreScrollPosition(currentPageId);
    };

    // Auto-update copyright year
    const footerYear = document.getElementById('footer-year');
    if (footerYear) footerYear.textContent = new Date().getFullYear();

    // Intro overlay: show once per session, then skip it on later loads
    if (document.documentElement.classList.contains('intro-seen')) {
        hideLoadingOverlay();
    } else {
        try { sessionStorage.setItem('kaosIntroShown', '1'); } catch (e) {}
        setTimeout(hideLoadingOverlay, 350);
    }
    window.addEventListener('beforeunload', () => saveScrollPosition(currentPageId));
    window.addEventListener('scroll', () => {
        clearTimeout(scrollSaveTimer);
        scrollSaveTimer = setTimeout(() => saveScrollPosition(currentPageId), 150);
    }, { passive: true });
    
    // Sticky sidebar hide/show on scroll
    const sidebar = document.querySelector('.sidebar');
    let lastScrollY = window.scrollY;
    let scrollTimer = null;
    
    function handleScroll() {
        const currentScrollY = window.scrollY;
        const scrollDelta = currentScrollY - lastScrollY;
        const scrollThreshold = 5;
        
        if (Math.abs(scrollDelta) > scrollThreshold) {
            if (scrollDelta > 0 && currentScrollY > 100) {
                // Scrolling down, hide sidebar
                sidebar.classList.add('hidden');
            } else {
                // Scrolling up, show sidebar
                sidebar.classList.remove('hidden');
            }
            lastScrollY = currentScrollY;
        }
        
        // Clear timer on scroll
        clearTimeout(scrollTimer);
    }
    
    // Debounced scroll handler
    function debouncedScroll() {
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(handleScroll, 16);
    }
    
    window.addEventListener('scroll', debouncedScroll, { passive: true });
    
    // Logo click handler
    const logoLink = document.querySelector('.logo-link');
    if (logoLink) {
        const logoHandler = function(e) {
            e.preventDefault();
            e.stopPropagation();
            navigateTo('home');
        };
        logoLink.addEventListener('click', logoHandler);
    }
    
    // Show a page by its internal ID
    function showPage(targetPageId, { shouldScrollTop = true } = {}) {
        let targetPageElement = document.getElementById(targetPageId);

        if (!targetPageElement) {
            targetPageId = 'home';
            targetPageElement = document.getElementById(targetPageId);
        }

        if (!targetPageElement) {
            return;
        }

        pages.forEach(page => {
            page.classList.remove('active');
        });

        targetPageElement.classList.add('active');
        currentPageId = targetPageId;
        updateHeadMeta(targetPageId);
        
        document.querySelectorAll('.has-dropdown').forEach(item => {
            item.classList.remove('active');
        });

        // Videos load lazily via IntersectionObserver (see bottom of file):
        // the active page's on-screen hero triggers it; below-the-fold videos
        // wait until they approach the viewport. No bulk .load() here.

        resetScrollRevealForPage(targetPageId);

        if (targetPageId === BLOG_PAGE_ID) {
            ensureBlogFeedLoaded();
        }

        // Inject "CUÉNTANOS TU IDEA" CTA on style and service pages
        const ctaPages = [
            'fineline', 'anime', 'blackwork', 'cartoon', 'geometrico',
            'japones', 'lettering', 'microrealismo', 'realismo', 'tradicional',
            'dibujos-cuadros'
        ];
        let ctaEl = document.getElementById('dynamic-cta');
        if (!ctaEl) {
            ctaEl = document.createElement('section');
            ctaEl.id = 'dynamic-cta';
            ctaEl.className = 'tattoo-cta';
            const link = document.createElement('a');
            link.href = getPathForPage('contacto');
            link.setAttribute('data-page', 'contacto');
            link.className = 'btn btn-primary btn-book-now';
            const esSpan = document.createElement('span');
            esSpan.setAttribute('lang', 'es');
            esSpan.textContent = 'CUÉNTANOS TU IDEA';
            const enSpan = document.createElement('span');
            enSpan.setAttribute('lang', 'en');
            enSpan.textContent = 'TELL US YOUR IDEA';
            link.appendChild(esSpan);
            link.appendChild(enSpan);
            link.addEventListener('click', function(e) {
                e.preventDefault();
                navigateTo('contacto');
            });
            ctaEl.appendChild(link);
        } else {
            // Update href for current language
            const ctaLink = ctaEl.querySelector('a[data-page]');
            if (ctaLink) ctaLink.href = getPathForPage('contacto');
        }
        if (ctaPages.includes(targetPageId)) {
            targetPageElement.appendChild(ctaEl);
        } else if (ctaEl.parentNode) {
            ctaEl.parentNode.removeChild(ctaEl);
        }
        
        if (shouldScrollTop) {
            window.scrollTo(0, 0);
        }
    }

    // Initial page load: detect language, migrate old hash URLs, then show the right page
    setLang(getLangFromUrl());
    updateNavHrefs();

    // Language switcher click handler (registered early, before showPage)
    document.querySelectorAll('.lang-switcher a[data-lang]').forEach(a => {
        a.addEventListener('click', (e) => {
            e.preventDefault();
            switchLanguage(a.dataset.lang);
        });
    });

    // Initial page already resolved above (before scroll restore);
    // just activate it here without scrolling to top.
    showPage(currentPageId, { shouldScrollTop: false });
    
    // Browser back/forward navigation
    window.addEventListener('popstate', () => {
        setLang(getLangFromUrl());
        const pageId = getPageFromCurrentUrl();
        showPage(pageId, { shouldScrollTop: true });
        updateNavHrefs();
        window.dispatchEvent(new CustomEvent('pagechange', { detail: { pageId } }));
    });

    // Parallax scrolling effect (exclude home-gallery background)
    // Disabled on mobile devices for better performance and compatibility
    const isMobile = window.matchMedia('(max-width: 768px)').matches || 
                     /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    
    // Mobile video optimization: pause videos not in viewport
    if (isMobile) {
        const allVideos = document.querySelectorAll('video');
        
        const videoObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                const video = entry.target;
                if (entry.isIntersecting) {
                    video.play().catch(() => {});
                } else {
                    video.pause();
                }
            });
        }, { threshold: 0.1 });
        
        allVideos.forEach(video => {
            video.pause();
            videoObserver.observe(video);
        });
    }
    
    if (!isMobile) {
        const parallaxElements = document.querySelectorAll('.home-about, .home-cta');
        const heroVideos = document.querySelectorAll('.hero-video');
        
        function updateParallax() {
            const scrolled = window.pageYOffset;
            
            parallaxElements.forEach(element => {
                const rect = element.getBoundingClientRect();
                const elementTop = rect.top + scrolled;
                const elementHeight = rect.height;
                
                // Check if element is in viewport
                if (scrolled + window.innerHeight > elementTop && scrolled < elementTop + elementHeight) {
                    const speed = 0.5; // Adjust parallax speed
                    const yPos = -(scrolled - elementTop) * speed;
                    
                    // Apply transform to the ::before pseudo-element via CSS variable
                    element.style.setProperty('--parallax-y', `${yPos}px`);
                }
            });

            // Hero video subtle parallax on scroll
            heroVideos.forEach(video => {
                const rect = video.getBoundingClientRect();
                const offsetCenter = (rect.top + rect.height * 0.5) - (window.innerHeight * 0.5);
                const translateY = Math.max(Math.min(offsetCenter * 0.18, 100), -100); // stronger, clamped
                video.style.setProperty('--hero-parallax', `${translateY}px`);
            });
        }
        
        // Update parallax on scroll
        window.addEventListener('scroll', updateParallax);
        window.addEventListener('resize', updateParallax);
        
        // Initial parallax update
        updateParallax();
    }
    
    // Team profile modal
    const openTeamModal = ({ name, specialty, description, image, portfolio }) => {
        const portfolioPageId = portfolio ? portfolio.replace('#', '') : '';
        const portfolioHref = portfolioPageId ? getPathForPage(portfolioPageId) : '';
        const overlay = document.createElement('div');
        overlay.className = 'team-modal';
        overlay.innerHTML = `
            <div class="team-modal-content" role="dialog" aria-modal="true" aria-label="${(name || t('Miembro del equipo', 'Team member')).replace(/"/g, '&quot;')}">
                <button class="team-modal-close" type="button" aria-label="${t('Cerrar', 'Close')}">&times;</button>
                <div class="team-modal-body">
                    <div class="team-modal-media">
                        <div class="team-modal-photo">
                            <img src="${image || ''}" alt="${name ? `${t('Retrato de', 'Portrait of')} ${name}` : t('Miembro del equipo', 'Team member')}" class="${name === 'Tailor' ? 'tailor-modal-img' : ''}" loading="lazy" decoding="async">
                        </div>
                    </div>
                    <div class="team-modal-info">
                        <p class="team-modal-eyebrow">${specialty || ''}</p>
                        <h2 class="team-modal-name">${name || ''}</h2>
                        <p class="team-modal-description">${description || ''}</p>
                        <div class="team-modal-actions">
                            ${portfolioPageId ? `<a href="${portfolioHref}" class="btn btn-primary team-modal-portfolio-btn" data-portfolio-page="${portfolioPageId}"><span lang="es">Ver Portfolio</span><span lang="en">View Portfolio</span></a>` : ''}
                            <button class="btn btn-secondary team-modal-close-btn" type="button"><span lang="es">Cerrar</span><span lang="en">Close</span></button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        const closeBtn = overlay.querySelector('.team-modal-close');
        const closeCta = overlay.querySelector('.team-modal-close-btn');
        const portfolioBtn = overlay.querySelector('.team-modal-portfolio-btn');
        
        const close = () => {
            window.removeEventListener('keydown', onKeyDown);
            overlay.style.opacity = '0';
            document.body.classList.remove('team-modal-open');
            setTimeout(() => overlay.remove(), 250);
        };
        
        const onKeyDown = (event) => {
            if (event.key === 'Escape') close();
        };
        
        closeBtn && closeBtn.addEventListener('click', close);
        closeCta && closeCta.addEventListener('click', close);
        if (portfolioBtn) {
            portfolioBtn.addEventListener('click', (e) => {
                e.preventDefault();
                close();
                navigateTo(portfolioBtn.dataset.portfolioPage);
            });
        }
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) close();
        });
        window.addEventListener('keydown', onKeyDown);
        
        document.body.appendChild(overlay);
        document.body.classList.add('team-modal-open');
        requestAnimationFrame(() => {
            overlay.style.opacity = '1';
        });
    };
    
    const teamCards = document.querySelectorAll('.team-profile-card[data-member-name]');
    teamCards.forEach(card => {
        const button = card.querySelector('.team-card-cta');
        const handleClick = (event) => {
            event.preventDefault();
            event.stopPropagation();
            const lang = document.documentElement.lang;
            const specialty = (lang === 'en' && card.dataset.memberSpecialtyEn) ? card.dataset.memberSpecialtyEn : card.dataset.memberSpecialty;
            const description = (lang === 'en' && card.dataset.memberDescriptionEn) ? card.dataset.memberDescriptionEn : card.dataset.memberDescription;
            openTeamModal({
                name: card.dataset.memberName,
                specialty: specialty,
                description: description,
                image: card.dataset.memberImage,
                portfolio: card.dataset.memberPortfolio
            });
        };
        
        if (button) {
            button.addEventListener('click', handleClick);
        }
    });
    
    // Image lightbox for care images
    const openImageLightbox = ({ imageSrc, title }) => {
        const overlay = document.createElement('div');
        overlay.className = 'image-lightbox';
        overlay.innerHTML = `
            <div class="image-lightbox-content">
                <button class="image-lightbox-close" type="button" aria-label="${t('Cerrar', 'Close')}">&times;</button>
                <img src="${imageSrc}" alt="${title || t('Imagen', 'Image')}">
                ${title ? `<p class="image-lightbox-title">${title}</p>` : ''}
            </div>
        `;
        
        const closeBtn = overlay.querySelector('.image-lightbox-close');
        
        const close = () => {
            window.removeEventListener('keydown', onKeyDown);
            overlay.style.opacity = '0';
            setTimeout(() => overlay.remove(), 250);
        };
        
        const onKeyDown = (event) => {
            if (event.key === 'Escape') close();
        };
        
        closeBtn && closeBtn.addEventListener('click', close);
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) close();
        });
        window.addEventListener('keydown', onKeyDown);
        
        document.body.appendChild(overlay);
        requestAnimationFrame(() => {
            overlay.style.opacity = '1';
        });
    };
    
    const careImageCards = document.querySelectorAll('.care-image-card');
    careImageCards.forEach(card => {
        card.addEventListener('click', () => {
            openImageLightbox({
                imageSrc: card.dataset.image,
                title: card.dataset.title
            });
        });
    });
    
    // Dibujos gallery lightbox
    const dibujosGalleryItems = document.querySelectorAll('.dibujos-gallery-item');
    dibujosGalleryItems.forEach(item => {
        item.addEventListener('click', () => {
            openImageLightbox({
                imageSrc: item.dataset.image,
                title: ''
            });
        });
    });
    
    // FAQ modal
    const openFaqModal = ({ question, answer }) => {
        const overlay = document.createElement('div');
        overlay.className = 'faq-modal';
        overlay.innerHTML = `
            <div class="faq-modal-content" role="dialog" aria-modal="true">
                <button class="faq-modal-close" type="button" aria-label="${t('Cerrar', 'Close')}">&times;</button>
                <h3 class="faq-modal-question">${question || ''}</h3>
                <p class="faq-modal-answer">${answer || ''}</p>
            </div>
        `;
        
        const closeBtn = overlay.querySelector('.faq-modal-close');
        
        const close = () => {
            window.removeEventListener('keydown', onKeyDown);
            overlay.style.opacity = '0';
            setTimeout(() => overlay.remove(), 250);
        };
        
        const onKeyDown = (event) => {
            if (event.key === 'Escape') close();
        };
        
        closeBtn && closeBtn.addEventListener('click', close);
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) close();
        });
        window.addEventListener('keydown', onKeyDown);
        
        document.body.appendChild(overlay);
        requestAnimationFrame(() => {
            overlay.style.opacity = '1';
        });
    };
    
    const faqItems = document.querySelectorAll('.faq-item');
    faqItems.forEach(item => {
        item.addEventListener('click', () => {
            openFaqModal({
                question: item.dataset.question,
                answer: item.dataset.answer
            });
        });
    });
    
    // Page navigation
    const navLinks = document.querySelectorAll('.nav-link[data-page], .dropdown-menu a[data-page], .btn-primary[data-page]');
    const categoryLinks = document.querySelectorAll('.category-link[data-page]');
    const mobileMenuToggle = document.querySelector('.mobile-menu-toggle');
    const navMenu = document.querySelector('.nav-menu');
    const mobileMenuOverlay = document.querySelector('.mobile-menu-overlay');
    const mobileSubmenuWrapper = document.querySelector('.mobile-submenu-wrapper');
    const mobileSubmenuList = mobileSubmenuWrapper ? mobileSubmenuWrapper.querySelector('.mobile-submenu-list') : null;
    const mobileSubmenuTitle = mobileSubmenuWrapper ? mobileSubmenuWrapper.querySelector('.mobile-submenu-title') : null;
    const mobileSubmenuBack = mobileSubmenuWrapper ? mobileSubmenuWrapper.querySelector('.mobile-submenu-back') : null;

    const isMobileViewport = () => window.matchMedia('(max-width: 1024px)').matches || (navMenu && navMenu.classList.contains('is-open'));

    const closeMobileMenu = () => {
        if (!mobileMenuToggle || !navMenu) return;
        mobileMenuToggle.setAttribute('aria-expanded', 'false');
        navMenu.classList.remove('is-open');
        navMenu.classList.remove('styles-submenu-scroll');
        document.body.classList.remove('mobile-menu-open');
        if (mobileMenuOverlay) {
            mobileMenuOverlay.classList.remove('is-visible');
        }
        if (mobileSubmenuWrapper) {
            mobileSubmenuWrapper.setAttribute('aria-hidden', 'true');
        }
        if (navMenu) {
            navMenu.classList.remove('show-submenu');
        }
    };

    const openMobileMenu = () => {
        if (!mobileMenuToggle || !navMenu) return;
        mobileMenuToggle.setAttribute('aria-expanded', 'true');
        navMenu.classList.add('is-open');
        document.body.classList.add('mobile-menu-open');
        if (mobileMenuOverlay) {
            mobileMenuOverlay.classList.add('is-visible');
        }
    };

    const closeMobileSubmenu = () => {
        if (mobileSubmenuWrapper) {
            mobileSubmenuWrapper.setAttribute('aria-hidden', 'true');
        }
        if (navMenu) {
            navMenu.classList.remove('show-submenu');
            navMenu.classList.remove('styles-submenu-scroll');
        }
    };

    if (mobileMenuToggle && navMenu) {
        const toggleMobileMenuHandler = (e) => {
            e.preventDefault();
            e.stopPropagation();
            const isExpanded = mobileMenuToggle.getAttribute('aria-expanded') === 'true';
            if (isExpanded) {
                closeMobileMenu();
            } else {
                openMobileMenu();
            }
        };
        mobileMenuToggle.addEventListener('click', toggleMobileMenuHandler);

        if (mobileMenuOverlay) {
            mobileMenuOverlay.addEventListener('click', closeMobileMenu);
        }

        if (mobileSubmenuBack) {
            const submenuBackHandler = (event) => {
                event.preventDefault();
                event.stopPropagation();
                closeMobileSubmenu();
            };
            mobileSubmenuBack.addEventListener('click', submenuBackHandler);
        }

        window.addEventListener('resize', () => {
            if (!window.matchMedia('(max-width: 1024px)').matches) {
                closeMobileMenu();
            }
        });

        window.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && mobileMenuToggle.getAttribute('aria-expanded') === 'true') {
                closeMobileMenu();
            }
        });
    }
    
    // Sidebar navigation
    const handleNavClick = (linkElement, event) => {
        const targetPage = linkElement.getAttribute('data-page');
        if (window.kaosConsent && 
            window.kaosConsent.get() !== 'accepted' && 
            window.kaosConsent.get() !== 'rejected') {
            // Permitir exclusivamente el acceso a la política de cookies para que el usuario pueda informarse
            if (targetPage !== 'cookies') {
                if (event) {
                    event.preventDefault();
                    event.stopPropagation();
                }
                return;
            }
        }
        event.preventDefault();
        navigateTo(targetPage);
        if (isMobileViewport()) {
            closeMobileMenu();
        }
        closeMobileSubmenu();
    };

    navLinks.forEach(link => {
        const navLinkHandler = function(e) {
            e.preventDefault();
            e.stopPropagation();
            handleNavClick(this, e);
        };
        link.addEventListener('click', navLinkHandler);
    });
    
    // Category navigation
    categoryLinks.forEach(link => {
        const categoryHandler = function(e) {
            e.preventDefault();
            e.stopPropagation();
            const targetPage = this.getAttribute('data-page');
            navigateTo(targetPage);
        };
        link.addEventListener('click', categoryHandler);
    });
    
    // Dropdown menu functionality
    const dropdownToggles = document.querySelectorAll('.dropdown-toggle');
    
    dropdownToggles.forEach(toggle => {
        const dropdownHandler = function(e) {
            e.preventDefault();
            e.stopPropagation();
            
            if (isMobileViewport()) {
                const submenuItems = this.nextElementSibling?.querySelectorAll('a[data-page]');
                if (!submenuItems || submenuItems.length === 0 || !mobileSubmenuList || !mobileSubmenuTitle) return;

                document.querySelectorAll('.has-dropdown').forEach(item => item.classList.remove('active'));

                if (navMenu) {
                    navMenu.classList.remove('styles-submenu-scroll');
                }

                const toggleText = visibleText(this).toLowerCase();
                const isStylesSubmenu = toggleText === 'estilos' || toggleText === 'styles';
                if (isStylesSubmenu && navMenu) {
                    navMenu.classList.add('styles-submenu-scroll');
                }

                mobileSubmenuTitle.textContent = visibleText(this);
                mobileSubmenuList.innerHTML = '';
                submenuItems.forEach(item => {
                    const li = document.createElement('li');
                    const link = document.createElement('a');
                    link.href = getPathForPage(item.dataset.page);
                    link.dataset.page = item.dataset.page;
                    link.textContent = visibleText(item);
                    link.draggable = false;
                    link.addEventListener('dragstart', (e) => e.preventDefault());
                    const linkHandler = (evt) => {
                        evt.preventDefault();
                        evt.stopPropagation();
                        handleNavClick(link, evt);
                    };
                    link.addEventListener('click', linkHandler);
                    li.appendChild(link);
                    mobileSubmenuList.appendChild(li);
                });

                navMenu.classList.add('show-submenu');
                if (mobileSubmenuWrapper) {
                    mobileSubmenuWrapper.setAttribute('aria-hidden', 'false');
                }
            } else {
                const parentLi = this.parentElement;
                const isActive = parentLi.classList.contains('active');
                
                document.querySelectorAll('.has-dropdown').forEach(item => {
                    if (item !== parentLi) {
                        item.classList.remove('active');
                    }
                });
                
                if (!isActive) {
                    parentLi.classList.add('active');
                } else {
                    parentLi.classList.remove('active');
                }
            }
        };
        
        toggle.addEventListener('click', dropdownHandler);
    });
    
    const galleryItems = document.querySelectorAll('.gallery-item, .card-gallery img, .gallery-main img, .portfolio-section .masonry-item img, .fineline-gallery .masonry-item');
    galleryItems.forEach(item => {
        item.addEventListener('click', function() {
            const img = this.tagName === 'IMG' ? this : this.querySelector('img');
            if (!img) return;

            const lightbox = document.createElement('div');
            lightbox.className = 'lightbox';
            lightbox.innerHTML = `
                <div class="lightbox-content">
                    <span class="lightbox-close">&times;</span>
                    <img src="${img.src}" alt="${img.alt}">
                </div>
            `;
            
            document.body.appendChild(lightbox);
            
            setTimeout(() => {
                lightbox.style.opacity = '1';
            }, 10);
            
            const closeLightbox = () => {
                lightbox.style.opacity = '0';
                setTimeout(() => {
                    document.body.removeChild(lightbox);
                }, 300);
            };
            
            lightbox.querySelector('.lightbox-close').addEventListener('click', closeLightbox);
            lightbox.addEventListener('click', function(e) {
                if (e.target === lightbox) {
                    closeLightbox();
                }
            });
        });
    });
    
    // Scroll-triggered animations for process cards, signature, and piercings page
    const observerOptions = {
        threshold: 0.2, // Trigger when 20% of element is visible
        rootMargin: '0px 0px -50px 0px' // Start animation 50px before element comes into view
    };
    
    const animationObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                // Handle process cards animation
                if (entry.target.classList.contains('process-steps')) {
                    const steps = entry.target.querySelectorAll('.step');
                    steps.forEach((step, index) => {
                        setTimeout(() => {
                            step.classList.add('animate-in');
                        }, index * 200); // 200ms delay between each step
                    });
                }
                
                // Handle signature logo animation
                if (entry.target.classList.contains('signature-divider')) {
                    const logoSvg = entry.target.querySelector('.signature-logo-svg');
                    if (logoSvg) {
                        const text = logoSvg.querySelector('.logo-text');
                        if (text) {
                            text.style.animation = 'none';
                            text.offsetHeight;
                            setTimeout(() => {
                                text.style.animation = 'smoothTextReveal 1.8s ease-out forwards';
                            }, 100);
                        }
                    }
                }

                if (entry.target.classList.contains('piercings-hero')) {
                    entry.target.classList.add('is-visible');
                }

                if (entry.target.classList.contains('piercing-card')) {
                    entry.target.classList.add('is-visible');
                }

                if (entry.target.classList.contains('metric-card')) {
                    entry.target.classList.add('is-visible');
                }
                
                animationObserver.unobserve(entry.target); // Stop observing after animation
            }
        });
    }, observerOptions);
    
    // Observe all process sections (tatuajes, piercings, etc.)
    const processSections = document.querySelectorAll('.process-steps');
    processSections.forEach(section => animationObserver.observe(section));
    
    // Observe the signature section
    const signatureDivider = document.querySelector('.signature-divider');
    if (signatureDivider) {
        animationObserver.observe(signatureDivider);
    }

    // Piercings page animations
    const piercingsHero = document.querySelector('.piercings-hero');
    if (piercingsHero) {
        animationObserver.observe(piercingsHero);
    }

    const piercingCards = document.querySelectorAll('.piercing-card');
    piercingCards.forEach((card, index) => {
        card.style.setProperty('--card-delay', index);
        animationObserver.observe(card);
    });

    const metricCards = document.querySelectorAll('.metric-card');
    metricCards.forEach(card => animationObserver.observe(card));
    
    // Inline galleries (team-profile) 3-image carousel with center highlight
    const profileGalleries = document.querySelectorAll('.team-profile-gallery');
    profileGalleries.forEach(gallery => {
        const thumbs = Array.from(gallery.querySelectorAll('.card-gallery img'));
        const prevBtn = gallery.querySelector('.gallery-nav.prev');
        const nextBtn = gallery.querySelector('.gallery-nav.next');
        if (thumbs.length === 0) return;

        let currentIndex = 1; // Start with center image
        const visibleCount = 3;

        const renderGallery = () => {
            thumbs.forEach((thumb, idx) => {
                thumb.classList.remove('hidden', 'center');
                const startIdx = Math.max(0, currentIndex - 1);
                const endIdx = Math.min(thumbs.length, startIdx + visibleCount);
                if (idx >= startIdx && idx < endIdx) {
                    thumb.classList.remove('hidden');
                    if (idx === currentIndex) {
                        thumb.classList.add('center');
                    }
                } else {
                    thumb.classList.add('hidden');
                }
            });
        };

        const navigateGallery = (direction) => {
            if (direction === 'next') {
                currentIndex = (currentIndex + 1) % thumbs.length;
            } else {
                currentIndex = (currentIndex - 1 + thumbs.length) % thumbs.length;
            }
            renderGallery();
        };

        prevBtn && prevBtn.addEventListener('click', () => navigateGallery('prev'));
        nextBtn && nextBtn.addEventListener('click', () => navigateGallery('next'));

        // Wheel event for scroll navigation on images only
        const galleryImages = gallery.querySelectorAll('.card-gallery img');
        galleryImages.forEach(img => {
            img.addEventListener('wheel', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const direction = e.deltaY > 0 ? 'next' : 'prev';
                navigateGallery(direction);
            }, { passive: false });
        });

        renderGallery();
    });

    // --- Cookie consent banner & Google Consent Mode v2 (RGPD / LSSI-CE) ---
    const cookieBanner = document.getElementById('cookie-banner');
    const cookieBackdrop = document.getElementById('cookie-backdrop');
    if (cookieBanner && window.kaosConsent) {
        const showBanner = () => {
            cookieBanner.classList.add('is-visible');
            if (cookieBackdrop) cookieBackdrop.classList.add('is-visible');
            document.body.classList.add('cookie-modal-open');
        };

        const hideBanner = () => {
            cookieBanner.classList.remove('is-visible');
            if (cookieBackdrop) cookieBackdrop.classList.remove('is-visible');
            document.body.classList.remove('cookie-modal-open');
            document.documentElement.classList.remove('cookie-consent-pending');
        };

        const acceptBtn = document.getElementById('cookie-accept');
        const rejectBtn = document.getElementById('cookie-reject');

        if (acceptBtn) {
            acceptBtn.addEventListener('click', () => {
                window.kaosConsent.set('accepted');
                hideBanner();

                // 1. Actualizar Google Consent Mode v2 a 'granted'
                if (typeof gtag === 'function') {
                    gtag('consent', 'update', {
                        'ad_storage': 'granted',
                        'ad_user_data': 'granted',
                        'ad_personalization': 'granted',
                        'analytics_storage': 'granted'
                    });
                }

                // 2. Disparar evento de aceptación a GTM
                window.dataLayer = window.dataLayer || [];
                window.dataLayer.push({
                    'event': 'consent_ok'
                });

                // Disparar callbacks internos adicionales
                window.kaosConsent.fireAccepted();
            });
        }

        if (rejectBtn) {
            rejectBtn.addEventListener('click', () => {
                window.kaosConsent.set('rejected');
                hideBanner();

                // 1. Actualizar Google Consent Mode v2 a 'denied'
                if (typeof gtag === 'function') {
                    gtag('consent', 'update', {
                        'ad_storage': 'denied',
                        'ad_user_data': 'denied',
                        'ad_personalization': 'denied',
                        'analytics_storage': 'denied'
                    });
                }

                // 2. Disparar evento de rechazo a GTM
                window.dataLayer = window.dataLayer || [];
                window.dataLayer.push({
                    'event': 'consent_ko'
                });
            });
        }

        // Si no hay decisión previa guardada, bloquear la pantalla y mostrar el modal
        if (window.kaosConsent.get() !== 'accepted' && window.kaosConsent.get() !== 'rejected') {
            showBanner();
        } else {
            // Si ya se había decidido previamente, asegurarse de limpiar cualquier bloqueo inicial
            document.documentElement.classList.remove('cookie-consent-pending');
        }

        // Interceptar y anular cualquier clic fuera del modal de cookies si la decisión está pendiente
        document.addEventListener('click', function(e) {
            if (window.kaosConsent && 
                window.kaosConsent.get() !== 'accepted' && 
                window.kaosConsent.get() !== 'rejected') {
                if (!e.target.closest('#cookie-banner')) {
                    e.preventDefault();
                    e.stopPropagation();
                    e.stopImmediatePropagation();
                    return false;
                }
            }
        }, true);

        // "Cambiar mis preferencias de cookies" desde la política de cookies
        document.querySelectorAll('[data-open-cookie-settings]').forEach(btn => {
            btn.addEventListener('click', showBanner);
        });
    }

});
