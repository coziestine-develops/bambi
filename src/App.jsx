import { useState } from 'react';
import Bouquet, { view } from './Bouquet';
import { config } from './config';

const NEXT = {
  bouquet: ['envelope'],
  envelope: ['opening'],
  opening: ['letter'],
  letter: ['bouquet'],
};

// Respect the device's reduced-motion setting: skip long waits when animations are off.
const REDUCED_MOTION =
  typeof window !== 'undefined' &&
  !!window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// "opening" covers the full sequence: seal shake and break, flap flip,
// paper pop-up, then the envelope fading away.
const TIMING = REDUCED_MOTION
  ? { envelope: 300, opening: 300, letter: 300, bouquet: 300 }
  : { envelope: 900, opening: 2800, letter: 900, bouquet: 900 };

const WEBGL = (() => {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
})();

const PARAGRAPHS = [
  "Hi! There's something I'd like to tell you. Honestly, I don't really know how to start, but I want to be honest about how I feel.",
  "I think I'm starting to like you. I know we've only been talking for two days, and it might be too early to say something like this, but I just want to be honest with you. I don't really know how it happened, but somehow, even our simple conversations can make my day a little better. I find myself looking forward to hearing from you and getting to know you more.",
  "I want you to know that I'll do my best to make you feel like I'm always by your side, even when distance keeps us apart. Always remember that you have someone you can lean on, someone who's willing to listen, understand, and support you whenever you need someone. You can always trust me. I won't easily walk away or leave you behind. I'll do my best to remind you that you don't have to face everything alone.",
  "I'm not expecting you to feel the same way, and I don't want you to feel pressured to return my feelings. I just want you to know that I admire you, and I'm genuinely happy that our paths crossed.",
  "I just wanted to gather the courage to tell you all of this. Whatever your response may be, I'll respect it. I don't know where this might lead us, but I hope you'll give me the chance to know you better and show you how sincere my intentions are.",
  "For now, I just want us to enjoy every conversation and every opportunity to get to know each other. No pressure, no expectations, and no rush. I simply want to be genuine with you and see where things go.",
];

const to = config.defaultRecipient.trim() || 'Bambi';
const from = config.defaultSender.trim();

export default function App() {
  const [stage, setStage] = useState('bouquet');
  const [busy, setBusy] = useState(false);

  const go = (next) => {
    if (busy || !NEXT[stage].includes(next)) return;
    setBusy(true);
    setStage(next);
    setTimeout(() => {
      setBusy(false);
      if (next === 'opening') setStage('letter');
    }, TIMING[next]);
  };

  const backToBouquet = () => {
    view.targetRotX = 0;
    view.targetRotY = 0;
    view.zoom = view.baseZoom;
    go('bouquet');
  };

  const canOpen = stage === 'envelope' && !busy;
  const openEnvelope = () => {
    if (canOpen) go('opening');
  };

  // Keyboard: Enter or Space opens the envelope when it is focused.
  const onEnvKey = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openEnvelope();
    }
  };

  // Desktop only: the envelope tilts toward the mouse pointer.
  // Touch and pen input skip this so taps never leave the envelope tilted.
  const onEnvPointerMove = (e) => {
    if (e.pointerType !== 'mouse' || stage !== 'envelope') return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    e.currentTarget.style.setProperty('--rx', `${(-y * 12).toFixed(2)}deg`);
    e.currentTarget.style.setProperty('--ry', `${(x * 14).toFixed(2)}deg`);
  };
  const onEnvPointerLeave = (e) => {
    e.currentTarget.style.setProperty('--rx', '0deg');
    e.currentTarget.style.setProperty('--ry', '0deg');
  };

  const onBouquet = stage === 'bouquet';
  const envShown = stage === 'envelope' || stage === 'opening';
  const envOpen = stage === 'opening';
  const onLetter = stage === 'letter';

  return (
    <>
      {WEBGL && <Bouquet active={onBouquet} />}

      <section className={`screen top${onBouquet ? ' show' : ''}`} aria-labelledby="hero" aria-hidden={!onBouquet}>
        <h1 id="hero">A Lotus Blooms <br /> for You</h1>
        <p className="lede">
          A little piece of my heart, wrapped in Lotus petals and delivered with all my love,
          just to remind you how special you are to me.
        </p>
        <div className="foot">
          <button type="button" disabled={busy} onClick={() => go('envelope')}>
            Read my Letter <i className="fa-solid fa-envelope" aria-hidden="true" />
          </button>
        </div>
      </section>

      <section
        className={`screen env-screen${envShown ? ' show' : ''}`}
        aria-labelledby="envTitle"
        aria-hidden={!envShown}
      >
        <p id="envTitle" className="lede">Tap the envelope to open it.</p>
        <div className="env-wrap">
          <div
            className={`env${envOpen ? ' open' : ''}${stage === 'envelope' ? ' ready' : ''}`}
            role="button"
            tabIndex={stage === 'envelope' ? 0 : -1}
            aria-label="Open the sealed envelope"
            aria-disabled={!canOpen}
            onClick={openEnvelope}
            onKeyDown={onEnvKey}
            onPointerMove={onEnvPointerMove}
            onPointerLeave={onEnvPointerLeave}
          >
            <div className="paper" aria-hidden="true" />
            <div className="flap" aria-hidden="true" />
            <div className="pocket" aria-hidden="true" />
            <span className="seal" aria-hidden="true">
              <i className="fa-solid fa-heart" />
            </span>
          </div>
        </div>
      </section>

      <section className={`screen hide-scrollbar${onLetter ? ' show' : ''}`} aria-label="Love letter" aria-hidden={!onLetter}>
        <article className="letter-card">
          <p className="greet">My Dearest {to},</p>
          {PARAGRAPHS.map((p, i) => <p key={i}>{p}</p>)}
          <p className="sign">
            {`I'm glad I met you, and I hope this is just the beginning of something beautiful. 💙${from ? `\n— ${from}` : ''}`}
          </p>
        </article>
        <button type="button" disabled={busy} onClick={backToBouquet}>
          <i className="fa-solid fa-arrow-left" aria-hidden="true" /> Back
        </button>
      </section>
    </>
  );
}
