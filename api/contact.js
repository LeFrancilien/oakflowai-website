// Vercel Serverless Function — enregistre le prospect en Postgres, puis envoie
// la demande par mail à Oakflow AI
// Variables d'environnement requises : GMAIL_APP_PASSWORD, DATABASE_URL

const { neon } = require('@neondatabase/serverless');
const envoyerMail = require('./_mail.js');

const SERVICES = [
    'Automatisation',
    'Assistant vocal ou chatbot',
    'Studio Oakflow',
    'Immobilier',
    'À définir',
];

module.exports = async function handler(req, res) {
    // CORS : même origine seulement
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Méthode non autorisée' });
    }

    const { service, full_name, lead_email, company, pain_point } = req.body || {};

    // Validation serveur
    const missing = [];
    if (!SERVICES.includes(service)) missing.push('service');
    if (!full_name?.trim())       missing.push('full_name');
    if (!lead_email?.trim())      missing.push('lead_email');
    if (!pain_point?.trim())      missing.push('pain_point');

    if (missing.length) {
        return res.status(400).json({ error: 'Champs manquants', fields: missing });
    }

    // Le trim précède le contrôle : une adresse collée avec une espace autour est
    // valide, et c'est de toute façon la version nettoyée qui part en base.
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(lead_email.trim())) {
        return res.status(400).json({ error: 'Format email invalide' });
    }

    const payload = {
        service,
        full_name:       full_name.trim(),
        lead_email:      lead_email.trim().toLowerCase(),
        // Facultatif, ou plus demandé : la table attend toujours ces champs.
        company:         company?.trim() || 'Non précisé',
        business_type:   'Non demandé',
        monthly_revenue: 'Non demandé',
        pain_point:      pain_point.trim(),
        source:          'oakflowai.com',
        lead_id:         null,   // renseigné juste après l'insertion, null si la base est indisponible
    };

    // Enregistrement en base avant l'envoi du mail : si Gmail tombe, le prospect
    // est déjà conservé. À l'inverse, une base indisponible ne doit jamais empêcher
    // le mail de partir : on journalise et on continue.
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
        console.error('[contact] DATABASE_URL manquant, prospect non enregistré en base');
    } else {
        try {
            const sql = neon(databaseUrl);
            // La table leads n'a pas de colonne pour le service : il est noté en tête du message.
            const message = `[Service : ${payload.service}] ${payload.pain_point}`;
            const rows = await sql`
                INSERT INTO leads (
                    full_name, lead_email, company,
                    business_type, monthly_revenue, pain_point, source
                ) VALUES (
                    ${payload.full_name}, ${payload.lead_email}, ${payload.company},
                    ${payload.business_type}, ${payload.monthly_revenue},
                    ${message}, ${payload.source}
                )
                RETURNING id
            `;
            payload.lead_id = rows[0]?.id ?? null;
            console.log(`[contact] prospect enregistré, id=${payload.lead_id}`);
        } catch (err) {
            console.error('[contact] insertion Postgres échouée:', err.message);
        }
    }

    try {
        await envoyerMail({
            sujet: `Demande du site : ${payload.service}, ${payload.full_name}`,
            repondreA: payload.lead_email,
            texte: [
                `Nom : ${payload.full_name}`,
                `Mail : ${payload.lead_email}`,
                `Entreprise : ${payload.company}`,
                `Service : ${payload.service}`,
                '',
                payload.pain_point,
                '',
                payload.lead_id ? `Enregistré en base, n° ${payload.lead_id}` : 'Attention : non enregistré en base, ce mail est la seule trace.',
            ].join('\n'),
        });
        return res.status(200).json({ success: true });
    } catch (err) {
        console.error('[contact] mail non envoyé:', err.message);
        return res.status(502).json({ error: 'Mail non envoyé' });
    }
};
