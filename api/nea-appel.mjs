// Vercel Function : ElevenLabs l'appelle à la fin de chaque conversation avec Néa.
// Un mail part seulement si le visiteur a demandé un rappel ou laissé ses coordonnées.
// Variables d'environnement requises : ELEVENLABS_WEBHOOK_SECRET, GMAIL_APP_PASSWORD

import crypto from 'node:crypto';
import envoyerMail from './_mail.js';

const NEA = 'agent_4901mamhmg1kejh92fnh4rghppzt';
const DELAI_MAX = 30 * 60; // secondes

// En-tête ElevenLabs-Signature : « t=horodatage,v0=empreinte » du corps brut
function signatureValide(corps, entete, secret) {
    const champs = Object.fromEntries((entete || '').split(',').map((c) => c.trim().split('=')));
    if (!champs.t || !champs.v0) return false;
    if (!(Math.abs(Date.now() / 1000 - Number(champs.t)) <= DELAI_MAX)) return false;
    const attendue = Buffer.from(crypto.createHmac('sha256', secret).update(`${champs.t}.${corps}`).digest('hex'));
    const recue = Buffer.from(champs.v0);
    return attendue.length === recue.length && crypto.timingSafeEqual(attendue, recue);
}

export async function POST(request) {
    const secret = process.env.ELEVENLABS_WEBHOOK_SECRET;
    if (!secret) {
        console.error('[nea] ELEVENLABS_WEBHOOK_SECRET manquant');
        return Response.json({ error: 'Configuration serveur manquante' }, { status: 500 });
    }

    const corps = await request.text();
    if (!signatureValide(corps, request.headers.get('elevenlabs-signature'), secret)) {
        return Response.json({ error: 'Signature invalide' }, { status: 401 });
    }

    const { type, data } = JSON.parse(corps);
    if (type !== 'post_call_transcription' || data?.agent_id !== NEA) {
        return Response.json({ ignore: true });
    }

    const recueilli = data.analysis?.data_collection_results || {};
    const lire = (cle) => String(recueilli[cle]?.value ?? '').trim();
    const contact = lire('contact');
    if (recueilli.souhaite_rappel?.value !== true && !contact) {
        return Response.json({ ignore: true });
    }

    const nom = lire('nom') || 'Nom non donné';
    try {
        await envoyerMail({
            sujet: `Néa : ${nom} demande à être rappelé(e)`,
            repondreA: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) ? contact : null,
            texte: [
                `Nom : ${nom}`,
                `Entreprise : ${lire('entreprise') || 'non donnée'}`,
                `Contact : ${contact || 'non donné'}`,
                `Service : ${lire('service') || 'à définir'}`,
                `Besoin : ${lire('besoin') || 'non précisé'}`,
                '',
                'Résumé de la conversation :',
                data.analysis?.transcript_summary || 'aucun',
                '',
                'Coordonnées dictées à voix haute : vérifiez leur orthographe avant de répondre.',
                `Conversation : ${data.conversation_id}`,
            ].join('\n'),
        });
    } catch (err) {
        console.error('[nea] mail non envoyé:', err.message);
        return Response.json({ error: 'Mail non envoyé' }, { status: 502 });
    }
    return Response.json({ success: true });
}
