import Icon from "@/components/Icon";
import { TELEGRAM_URL, ZOOM_URL } from "@/lib/liveclass";
import { supportMailto } from "@/lib/support";

/** For students who bought a live-class course: how to join. The links come from lib/liveclass.js and show only once set. */
export default function LiveClass({ course }) {
  const hasLinks = !!(TELEGRAM_URL || ZOOM_URL);
  return (
    <section className="dx-downloads dx-live">
      <h3><Icon name="headset" size={20} /> Live classes</h3>
      <p className="dx-note" style={{ marginTop: 0 }}>
        Your tutor teaches {course.title} live, on Zoom and Telegram, until the recorded lessons are ready.
      </p>
      {TELEGRAM_URL && <a className="dx-outline-btn full" href={TELEGRAM_URL} target="_blank" rel="noopener noreferrer"><Icon name="users" size={18} /> <span className="dx-btn-text">Join on Telegram</span></a>}
      {ZOOM_URL && <a className="dx-outline-btn full" href={ZOOM_URL} target="_blank" rel="noopener noreferrer"><Icon name="play" size={18} /> <span className="dx-btn-text">Join on Zoom</span></a>}
      {!hasLinks && <p className="dx-note">Your tutor will send you the Telegram and Zoom links soon, to the email you used to buy.</p>}
      <a className="dx-outline-btn full" href={supportMailto({ subject: `Live classes: ${course.title}`, body: `Course: ${course.title}\n\nMy question:\n` })}><Icon name="headset" size={18} /> <span className="dx-btn-text">Email your tutor</span></a>
    </section>
  );
}
