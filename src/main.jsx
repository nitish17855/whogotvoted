import React, { useState, useEffect, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig, motion } from "motion/react";
import {
  ArrowRight,
  Play,
  Volume2,
  VolumeX,
  Snowflake,
  ChevronDown,
} from "lucide-react";
import "@fontsource-variable/nunito";
import "@fontsource/fredoka/latin-600.css";
import "@fontsource/fredoka/latin-700.css";
import "@fontsource/caveat/latin-700.css";
import "./style.css";
import "./forms.css";
import "./return.css";
import { useHistory, YourWrapped } from "./History";
import { api, read, save, Art, Countdown } from "./shared";
import { observeVisit } from "./activity";
observeVisit();
const Create = lazy(() => import("./Create"));
const Group = lazy(() => import("./Group"));
const Stories = lazy(() => import("./Stories"));
const Leaderboard = lazy(() => import("./Leaderboard"));

function Snow() {
  return (
    <div className="snow" aria-hidden>
      {Array.from({ length: 74 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 37.3) % 100) + "%",
            animationDelay: -i * 1.77 + "s",
            animationDuration: 9 + (i % 11) + "s",
            width: 2 + (i % 4),
            opacity: 0.22 + (i % 6) / 12,
          }}
        />
      ))}
    </div>
  );
}
function Header({ home }) {
  const [audio, setAudio] = useState(null);
  useEffect(() => {
    if (!audio) return;
    let i = 0;
    function chime() {
      if (document.hidden) return;
      const notes = [
        523, 659, 784, 988, 880, 784, 659, 587, 523, 659, 784, 1047, 988, 784,
        698, 659,
      ];
      const oscillator = audio.createOscillator(),
        gain = audio.createGain();
      oscillator.frequency.value = notes[i++ % notes.length];
      gain.gain.setValueAtTime(0.04, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 1.35);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + 1.5);
    }
    chime();
    const interval = setInterval(chime, 540);
    return () => {
      clearInterval(interval);
      audio.close();
    };
  }, [audio]);
  return (
    <header>
      <a href="/#/" className="brand">
        <Art id={6} size={48} />
        <span>
          Friend Group
          <br />
          <em>Wrapped</em>
        </span>
      </a>
      <div className="flex items-center gap-4">
        {home && (
          <button
            className="how"
            onClick={() =>
              document.querySelector("#how").scrollIntoView({
                behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                  ? "instant"
                  : "smooth",
              })
            }
          >
            How it works <ChevronDown size={16} />
          </button>
        )}
        <button
          className="icon"
          aria-label={audio ? "Mute music" : "Play music"}
          onClick={() => setAudio(audio ? null : new AudioContext())}
        >
          {audio ? <Volume2 /> : <VolumeX />}
        </button>
      </div>
    </header>
  );
}
function Home({ stats }) {
  const history = useHistory();
  const live = history.rows.filter((g) => g.closed).length;
  return (
    <>
      <section className="hero">
        <div className="sparkles" aria-hidden>
          {Array.from({ length: 10 }, (_, i) => (
            <i
              key={i}
              style={{
                left: [16, 24, 11, 28, 18, 78, 86, 80, 91, 74][i] + "%",
                top: [19, 34, 52, 16, 60, 18, 25, 47, 54, 37][i] + "%",
                animationDelay: -0.79 * i + "s",
              }}
            />
          ))}
        </div>
        <div className="intro">
          <div className="eyebrow">
            <Snowflake size={18} /> New Year’s Eve <strong>2027</strong>{" "}
            <Snowflake size={18} />
          </div>
          <h1>
            Your friends have been
            <br />
            <em>judging you all year.</em>
          </h1>
          <p>
            Vote anonymously. Crown your crew.
            <br />
            Unwrap your friend group’s 2026 awards.
          </p>
          <div className="actions">
            <a className="btn primary" href="#/create">
              Create Your Wrapped <ArrowRight />
            </a>
            <a className="btn ghost" href="#/sample">
              <Play fill="currentColor" size={17} /> See a Sample Wrapped
            </a>
          </div>
          {history.rows.length ? (
            <button
              className={"saved-jump " + (live ? "ready" : "")}
              onClick={() =>
                document
                  .getElementById("your-wrapped")
                  .scrollIntoView({
                    behavior: matchMedia("(prefers-reduced-motion: reduce)")
                      .matches
                      ? "instant"
                      : "smooth",
                  })
              }
            >
              🎁{" "}
              {live
                ? live === 1
                  ? "Your Wrapped is live!"
                  : live + " recaps are live!"
                : "Your Wrapped · " + history.rows.length}{" "}
              <ChevronDown size={18} />
            </button>
          ) : (
            <Countdown compact offset={stats?.offset} />
          )}
        </div>
        <img
          className="gang"
          alt="A fox, a polar bear, a penguin and a reindeer celebrating with a sparkler"
          src="/friends.webp"
        />
      </section>
      <YourWrapped {...history} />
      <section id="how">
        {stats && (
          <div className="proof">
            <h3>
              {stats.votes.toLocaleString()}{" "}
              {stats.votes === 1 ? "vote" : "votes"}.{" "}
              {stats.groups.toLocaleString()}{" "}
              {stats.groups === 1 ? "friend group" : "friend groups"}.
            </h3>
            <span>
              {stats.votes
                ? "An alarming amount of honesty."
                : "Democracy is getting personal."}
            </span>
          </div>
        )}
        <div className="metrics">
          {["Online now", "Friends joined"].map((label, i) => (
            <div key={label}>
              <strong>
                {stats
                  ? [stats.online, stats.participants][i].toLocaleString()
                  : "—"}
              </strong>
              <span>{label}</span>
            </div>
          ))}
        </div>
        <h2>How it works</h2>
        <div className="steps">
          {[
            [
              "Add your gang",
              "Enter your friends’ names and make the questions yours.",
            ],
            [
              "Let the chaos begin",
              "Share one link. Everyone picks their name and votes anonymously.",
            ],
            [
              "Discover the verdict",
              "See your awards when everyone votes or at the time your host picked.",
            ],
          ].map(([title, description], i) => (
            <div key={title}>
              <Art id={[8, 4, 0][i]} size={106} />
              <h3>{title}</h3>
              <p>{description}</p>
            </div>
          ))}
        </div>
        <a className="btn primary" href="#/create">
          Create Your Wrapped <ArrowRight />
        </a>
      </section>
      <Suspense fallback={null}>
        <Leaderboard />
      </Suspense>
      <footer className="home-footer">
        Keep your original group link. <a href="#/privacy">Privacy</a>
      </footer>
    </>
  );
}
function Privacy() {
  return (
    <section className="panel stack">
      <h2>Private by link</h2>
      <p>
        Anyone with your invitation can see the roster, choose a name, and view
        the recap after reveal. Share it only with your group. Names aren’t
        verified.
      </p>
      <p>
        Friends can see who finished. We count answers together without saving
        individual ballots. Small groups can sometimes guess a choice.
        Predictions appear without the author’s name.
      </p>
      <p>
        Original 2026 groups and results stay available through their private
        links indefinitely. New groups expire 30 days after creation or, for a
        scheduled reveal, 30 days after that reveal time. Daily cleanup removes
        expired groups. Downloads stay with the recipient. Your browser stores
        drafts, group and participant names, links, last access times, a random
        visitor ID and any host keys. Removing a homepage entry hides it on this
        browser and keeps host access. Clearing site data removes these records
        and ends host access.
      </p>
      <p>
        We estimate online browsers from the last 90 seconds of activity and
        keep anonymous platform totals. If you represent a college, each
        completed ballot counts once toward its public score until the deadline.
        Aggregate college results remain after group deletion. We count sharing
        actions and use a temporary referral token to measure visits that lead
        to a new group. It expires within 24 hours in the browser. We count
        returning browsers using local site storage and a hashed identifier
        retained for 30 days after return. We count recap opens by browser and
        completed roster entry until group deletion. Totals may remain. Name
        selection only personalizes results.
      </p>
      <a className="btn ghost" href="#/">
        Back home
      </a>
    </section>
  );
}
function App() {
  const [path, setPath] = useState(location.hash),
    [stats, setStats] = useState(null);
  useEffect(() => {
    function route() {
      observeVisit();
      setPath(location.hash);
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", route);
    const visitor = read("visitor") || crypto.randomUUID();
    save("visitor", visitor);
    async function beat() {
      if (document.hidden) return;
      try {
        const data = await api("presence", { visitor });
        setStats({ ...data, offset: data.now - Date.now() });
      } catch {
        setStats(null);
      }
    }
    beat();
    const t = setInterval(beat, 30000);
    document.addEventListener("visibilitychange", beat);
    return () => {
      clearInterval(t);
      window.removeEventListener("hashchange", route);
      document.removeEventListener("visibilitychange", beat);
    };
  }, []);
  const [, page, id, view] = path.split("/");
  const leaderboard = location.pathname.replace(/\/$/, "") === "/leaderboard";
  const home = !page && !leaderboard;
  return (
    <MotionConfig reducedMotion="user">
      <div className={"scene " + (home ? "landing" : "inside")}>
        <Snow />
        <Header home={home} />
        <motion.main
          key={path.split("/").slice(0, 3).join("/")}
          initial={home ? false : { opacity: 0.6, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Suspense fallback={<p className="loading">Unwrapping…</p>}>
            {leaderboard ? (
              <Leaderboard full />
            ) : page === "create" ? (
              <Create referral={id} offset={stats?.offset} />
            ) : page === "privacy" ? (
              <Privacy />
            ) : page === "sample" ? (
              <Stories />
            ) : page === "g" ? (
              <Group id={id} view={view} />
            ) : (
              <Home stats={stats} />
            )}
          </Suspense>
        </motion.main>
      </div>
    </MotionConfig>
  );
}
createRoot(document.getElementById("root")).render(<App />);
