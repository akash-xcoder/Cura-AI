import { ShieldCheck, Plus, CalendarX2, FlaskConical, CalendarClock } from 'lucide-react';
import './home.css';

// Public homepage shown to signed-out visitors at "/". Log in / Sign up hand off to the auth screens.
export default function HomePage({ onLogin, onSignup }) {
  const scrollTo = (id) => (e) => {
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="home">
      <header className="home-nav">
        <a href="/" className="home-brand" onClick={scrollTo('top')} aria-label="Cura AI home">
          <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
            <rect width="32" height="32" rx="9" fill="var(--home-brand)" />
            <path d="M7 17h5l2.5-6 4 11 2.5-5H25" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Cura AI
        </a>
        <div className="home-nav-cta">
          <button type="button" className="home-btn home-btn-text" onClick={onLogin}>Log in</button>
          <button type="button" className="home-btn home-btn-primary" onClick={onSignup}>Sign up</button>
        </div>
      </header>

      <main>
        <section className="home-hero" id="top">
          <h1>
            Follow-up Care That <span>Never Slips</span> Through
          </h1>

          <div className="home-hero-grid">
            <div className="home-hero-left">
              <span className="home-badge">
                <i aria-hidden="true" /> AI care continuity
              </span>
              <p>
                Cura AI reminds patients on <b>WhatsApp</b> and calls them with an <b>AI voice agent</b> when they don't reply, so no follow-up is missed.
              </p>
              <div className="home-gaps">
                <div className="home-gaps-head">
                  <span className="home-mini-icon"><ShieldCheck size={18} /></span>
                  <div>
                    <b>3 care gaps</b>
                    <small>tracked automatically</small>
                  </div>
                </div>
                <ul>
                  <li><CalendarX2 size={15} /> Missed appointments</li>
                  <li><FlaskConical size={15} /> Pending lab tests</li>
                  <li><CalendarClock size={15} /> Overdue follow-ups</li>
                </ul>
              </div>
            </div>

            <div className="home-hero-art" aria-hidden="true">
              <div className="home-arc home-arc-1" />
              <div className="home-arc home-arc-2" />
              <Plus className="home-plus home-plus-1" size={34} strokeWidth={3} />
              <Plus className="home-plus home-plus-2" size={26} strokeWidth={3} />
              <Plus className="home-plus home-plus-3" size={30} strokeWidth={3} />
              <img src="/doctors/homepage-doctor.webp" alt="" className="home-doctor" />
            </div>

            <div className="home-hero-right">
              <div className="home-stat">
                <b>2-step</b>
                <small>WhatsApp first, then an AI call</small>
              </div>
              <div className="home-stat">
                <b>1 view</b>
                <small>for care team, doctor and patient</small>
              </div>
            </div>
          </div>

          <div className="home-hero-cta">
            <button type="button" className="home-btn home-btn-primary home-btn-lg" onClick={onSignup}>Get started</button>
            <button type="button" className="home-btn home-btn-outline home-btn-lg" onClick={onLogin}>Log in</button>
          </div>
        </section>


      </main>

    </div>
  );
}
