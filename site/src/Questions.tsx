import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Player, type PlayerId } from './band/cast';
import type { Translate, TranslationKey } from './i18n';
import type { EraId } from './scenes/sounds.generated.ts';

/** The sixth one sits next to the question it follows from. */
const ASKED: Array<{ n: 1 | 2 | 3 | 4 | 5 | 6; who: PlayerId; hat: EraId }> = [
  { n: 1, who: 'permission', hat: 'vista' },
  { n: 2, who: 'notify', hat: '98' },
  { n: 6, who: 'bin', hat: '95' },
  { n: 3, who: 'error', hat: 'xp' },
  { n: 4, who: 'usb', hat: '7' },
  { n: 5, who: 'minimize', hat: '10' },
];

/**
 * Each question has somebody of the band to answer it, who comes in as it opens. Every answer is in the
 * page from the start, open or not, for search engines and for who has no script.
 */
export function Questions({ t }: { t: Translate }) {
  const [last, setLast] = useState(0);
  const { who, hat } = ASKED[last];

  return (
    <section className="faq container" id="faq">
      <div className="faq-who" aria-hidden="true"><div className="player" key={who}><Player id={who} era={hat} count={1} /></div></div>
      <div>
        <h2>{t('faq.title')} <em>{t('faq.titleEm')}</em></h2>
        {ASKED.map(({ n }, i) => (
          // The shared name closes the others, in the browser itself.
          <details key={n} name="faq" open={i === 0} onToggle={(event) => event.currentTarget.open && setLast(i)}>
            <summary>
              <h3>{t(`faq.q${n}` as TranslationKey)}</h3><Plus size={26} strokeWidth={3.5} aria-hidden="true" />
            </summary>
            <p>{t(`faq.a${n}` as TranslationKey)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
