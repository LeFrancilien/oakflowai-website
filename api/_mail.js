// Envoi d'un mail à Oakflow AI par Gmail. Le tiret bas du nom empêche Vercel d'en faire une adresse publique.
// Variable d'environnement requise : GMAIL_APP_PASSWORD (mot de passe d'application Google)

const nodemailer = require('nodemailer');

const ADRESSE = 'oakflowai@gmail.com';

module.exports = async function envoyerMail({ sujet, texte, repondreA }) {
    const pass = process.env.GMAIL_APP_PASSWORD;
    if (!pass) throw new Error('GMAIL_APP_PASSWORD manquant');

    const transport = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: ADRESSE, pass },
        connectionTimeout: 8000,
        greetingTimeout: 8000,
        socketTimeout: 8000,
    });

    await transport.sendMail({
        from: { name: 'Site Oakflow AI', address: ADRESSE },
        to: ADRESSE,
        replyTo: repondreA || undefined,
        subject: sujet,
        text: texte,
    });
};
