import { ArrowUpRight, CalendarX2, FlaskConical, CalendarClock, MessageCircle, PhoneCall, Siren, Users, Stethoscope, Smartphone, ShieldCheck, Plus } from 'lucide-react';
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
        <nav className="home-links" aria-label="Sections">
          <a href="#top" className="on" onClick={scrollTo('top')}>Home</a>
          <a href="#how" onClick={scrollTo('how')}>How it works</a>
          <a href="#features" onClick={scrollTo('features')}>Features</a>
          <a href="#roles" onClick={scrollTo('roles')}>Who it's for</a>
        </nav>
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
              <p>
                Cura AI tracks missed appointments, pending lab tests and overdue follow-ups, reminds patients on WhatsApp, and calls them with an AI voice
                agent when they don't reply.
              </p>
              <a href="#how" className="home-inline-link" onClick={scrollTo('how')}>
                See how it works <ArrowUpRight size={15} />
              </a>
              <div className="home-mini-stat">
                <span className="home-mini-icon"><ShieldCheck size={18} /></span>
                <div>
                  <b>3 care gaps</b>
                  <small>tracked automatically</small>
                </div>
              </div>
            </div>

            <div className="home-hero-art" aria-hidden="true">
              <div className="home-arc home-arc-1" />
              <div className="home-arc home-arc-2" />
              <Plus className="home-plus home-plus-1" size={34} strokeWidth={3} />
              <Plus className="home-plus home-plus-2" size={26} strokeWidth={3} />
              <Plus className="home-plus home-plus-3" size={30} strokeWidth={3} />
              <img src="/doctors/doctor.webp" alt="" className="home-doctor" />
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

        <section className="home-strip" aria-label="What Cura AI covers">
          <span><CalendarX2 size={20} /> Missed appointments</span>
          <span><FlaskConical size={20} /> Pending lab tests</span>
          <span><CalendarClock size={20} /> Overdue follow-ups</span>
          <span><MessageCircle size={20} /> WhatsApp reminders</span>
          <span><PhoneCall size={20} /> AI voice calls</span>
        </section>

        <section className="home-section" id="how">
          <p className="home-eyebrow">How it works</p>
          <h2>From a missed date to a booked visit, automatically</h2>
          <ol className="home-steps">
            <li>
              <span className="home-step-num">1</span>
              <MessageCircle size={22} />
              <h3>WhatsApp reminder</h3>
              <p>On the due date the patient gets a reminder they can answer in one tap: confirm, reschedule or upload a report.</p>
            </li>
            <li>
              <span className="home-step-num">2</span>
              <PhoneCall size={22} />
              <h3>AI voice call</h3>
              <p>If they stay overdue, an AI agent calls, asks why they dropped off and screens for warning symptoms.</p>
            </li>
            <li>
              <span className="home-step-num">3</span>
              <CalendarClock size={22} />
              <h3>Visit booked</h3>
              <p>A preferred date goes straight onto the doctor's calendar, and the care team gets a follow-up task.</p>
            </li>
            <li>
              <span className="home-step-num">4</span>
              <Siren size={22} />
              <h3>Red flags escalated</h3>
              <p>Worsening symptoms move the patient to high risk and alert their doctor immediately.</p>
            </li>
          </ol>
        </section>

        <section className="home-section home-section-tint" id="features">
          <p className="home-eyebrow">Features</p>
          <h2>Everything a clinic needs to keep patients coming back</h2>
          <div className="home-features">
            <article>
              <h3>Care-gap directory</h3>
              <p>Every patient with a clear gap, due date and risk score, filtered by status, doctor or condition.</p>
            </article>
            <article>
              <h3>Outreach in stages</h3>
              <p>Reminders and calls happen on their own, so staff time goes only where automation didn't work.</p>
            </article>
            <article>
              <h3>Live everywhere</h3>
              <p>A change on one screen shows on every other screen within moments, for the whole clinic.</p>
            </article>
            <article>
              <h3>Call analytics</h3>
              <p>See who was reached, why patients dropped off and how many came back.</p>
            </article>
          </div>
        </section>

        <section className="home-section" id="roles">
          <p className="home-eyebrow">Who it's for</p>
          <h2>One platform, three views</h2>
          <div className="home-roles">
            <article>
              <span className="home-role-icon"><Users size={22} /></span>
              <h3>Care team</h3>
              <p>Run day-to-day follow-up: reception, appointments, tasks, outreach and reports.</p>
            </article>
            <article>
              <span className="home-role-icon"><Stethoscope size={22} /></span>
              <h3>Doctors</h3>
              <p>Only what needs clinical judgement: red flags, lab reports, high-risk patients and prescriptions.</p>
            </article>
            <article>
              <span className="home-role-icon"><Smartphone size={22} /></span>
              <h3>Patients</h3>
              <p>Their reminders, next visit and medicines, with one tap to confirm or reschedule.</p>
            </article>
          </div>
        </section>

        <section className="home-final">
          <h2>Bring every patient back on track</h2>
          <p>Create an account and open your dashboard in under a minute.</p>
          <div className="home-final-cta">
            <button type="button" className="home-btn home-btn-light home-btn-lg" onClick={onSignup}>Create an account</button>
            <button type="button" className="home-btn home-btn-ghost-light home-btn-lg" onClick={onLogin}>I already have one</button>
          </div>
        </section>
      </main>

      <footer className="home-footer">
        <span>© {new Date().getFullYear()} Cura AI</span>
        <span>Patient follow-up and care continuity for clinics and hospitals</span>
      </footer>
    </div>
  );
}
