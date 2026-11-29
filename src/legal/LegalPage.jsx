import { useEffect } from 'react';
import { ArrowLeft, ShieldCheck, FileText, PhoneCall } from 'lucide-react';
import './legal.css';

// Public Privacy Policy and Terms of Use, at /privacy and /terms (one page, two sections).
// NOTE: a plain-language starting point describing how Cura actually handles data. Have it reviewed
// by a lawyer and add the clinic's legal name and contact details before launch.
const UPDATED = '29 November 2026';

export default function LegalPage() {
  const onTerms = window.location.pathname.replace(/\/+$/, '') === '/terms';
  useEffect(() => {
    document.title = onTerms ? 'Terms of Use · Cura AI' : 'Privacy Policy · Cura AI';
    if (onTerms) document.getElementById('terms')?.scrollIntoView();
    return () => {
      document.title = 'Cura AI — Patient Follow-up & Care Continuity';
    };
  }, [onTerms]);

  return (
    <div className="legal">
      <div className="legal-frame">
      <header className="legal-nav">
        <a href="/" className="legal-brand" aria-label="Cura AI home">
          <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <rect width="32" height="32" rx="9" fill="#675dff" />
            <path d="M7 17h5l2.5-6 4 11 2.5-5H25" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Cura AI
        </a>
        <a href="/" className="legal-back">
          <ArrowLeft size={16} /> Back to Cura
        </a>
      </header>

      <main className="legal-main">
        <h1>Privacy &amp; Terms</h1>
        <p className="legal-updated">Last updated {UPDATED}</p>
        <nav className="legal-toc" aria-label="On this page">
          <a href="#privacy"><ShieldCheck size={15} /> Privacy Policy</a>
          <a href="#terms"><FileText size={15} /> Terms of Use</a>
        </nav>

        <aside className="legal-emergency">
          <PhoneCall size={18} />
          <p>
            <b>Cura AI is not an emergency service.</b> If you have a medical emergency, call <a href="tel:112">112</a> or <a href="tel:108">108</a> for an ambulance, or go
            to the nearest hospital.
          </p>
        </aside>

        <section id="privacy">
          <h2>Privacy Policy</h2>
          <p>
            Cura AI helps your clinic follow up with you: reminders, AI voice calls, visit booking and care-team follow-up. This policy explains what information is
            used, why, and your choices. Your clinic is responsible for your health information and uses Cura AI to manage it.
          </p>

          <h3>What we collect</h3>
          <ul>
            <li><b>Account details:</b> your name, email address and a password (stored securely, never in plain text).</li>
            <li><b>Patient details:</b> name, age, gender, phone numbers, address, blood group and your assigned doctor.</li>
            <li><b>Health information:</b> your condition, visits and appointments, care gaps, pending tests, lab report status, prescribed medicines and the doses you tick as taken, and notes from your care team.</li>
            <li><b>Calls and messages:</b> when the clinic's AI voice agent calls you, the call is recorded and transcribed, and a summary and key answers (for example why a visit was missed, a preferred visit date, or whether symptoms got worse) are saved to your record. Reminder messages and your replies are also saved.</li>
            <li><b>Requests you make:</b> call-back and emergency requests, and video call links your doctor sends you.</li>
          </ul>

          <h3>How it is used</h3>
          <ul>
            <li>To remind you about visits, tests and follow-ups, and to book or move visits.</li>
            <li>To alert your doctor and care team, especially if you report worsening symptoms or press Emergency.</li>
            <li>To show your doctor and care team your follow-up history so they can care for you.</li>
          </ul>
          <p>Your information is not sold and is not used for advertising.</p>

          <h3>Who can see it</h3>
          <ul>
            <li><b>You</b> see only your own record.</li>
            <li><b>Your clinic's doctors and care team</b> can see patient records to provide care.</li>
            <li>
              <b>Service providers</b> that run Cura AI for the clinic, only as needed: Supabase (secure database and sign-in), Vercel (website hosting) and Bolna with its
              speech and AI providers (AI voice calls, recordings and transcripts). Video consultations happen on Google Meet, Zoom or Microsoft Teams under their own
              privacy policies.
            </li>
          </ul>

          <h3>Security</h3>
          <p>
            Data is sent over encrypted connections. Access is limited by sign-in and by database rules, so each patient account can only read its own record. No system
            is perfectly secure; tell your clinic straight away if you think your account has been misused.
          </p>

          <h3>How long it is kept</h3>
          <p>Records are kept for as long as you are a patient of the clinic and as required by medical record-keeping laws, then deleted or anonymised.</p>

          <h3>Your rights</h3>
          <p>
            Under India's Digital Personal Data Protection Act, 2023, you can ask your clinic to see, correct or delete your information, withdraw consent (for example to
            AI calls), or raise a complaint. Contact your clinic's care team to make a request.
          </p>
        </section>

        <section id="terms">
          <h2>Terms of Use</h2>
          <p>By creating an account or using Cura AI, you agree to these terms.</p>

          <h3>What Cura AI is</h3>
          <p>
            A tool that helps your clinic remind you, check in with you by AI voice call and keep your follow-ups on track. It supports, and does not replace, your doctor.
          </p>

          <h3>Not medical advice, not for emergencies</h3>
          <ul>
            <li>Messages and AI calls are reminders and check-ins, not diagnosis or treatment. Always follow your doctor's advice.</li>
            <li>The AI voice agent can misunderstand or make mistakes. If something it says seems wrong, contact your clinic.</li>
            <li>Do not rely on Cura AI in an emergency. Call 112 or 108, or go to the nearest hospital.</li>
          </ul>

          <h3>Your account</h3>
          <ul>
            <li>Keep your password private and use your own account. You are responsible for activity on it.</li>
            <li>Give accurate details, especially your phone number, so reminders and calls reach you.</li>
          </ul>

          <h3>Calls and recordings</h3>
          <p>
            By using Cura AI you agree that the clinic may call you with an AI voice agent and that these calls are recorded and transcribed for your care. You can ask the
            clinic to stop AI calls at any time.
          </p>

          <h3>Acceptable use</h3>
          <p>Don't misuse the service: no trying to access other people's records, disrupting it, or using it for anything unlawful.</p>

          <h3>Changes</h3>
          <p>These terms and the privacy policy may be updated. The date at the top shows the latest version; continuing to use Cura AI means you accept the changes.</p>

          <h3>Contact</h3>
          <p>For questions or requests about your information or these terms, contact your clinic's care team.</p>
        </section>
      </main>

      <footer className="legal-footer">
        <span>&copy; {new Date().getFullYear()} Cura AI</span>
        <a href="/">Back to Cura</a>
      </footer>
      </div>
    </div>
  );
}
