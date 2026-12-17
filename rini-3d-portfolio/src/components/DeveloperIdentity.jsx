import "./DeveloperIdentity.css";

const technologies = [
  { name: "React", logo: "react/react-original.svg", angle: 0, ring: "outer" },
  {
    name: "Python CGI",
    logo: "python/python-original.svg",
    angle: 90,
    ring: "outer",
  },
  {
    name: "Node.js",
    logo: "nodejs/nodejs-original.svg",
    angle: 180,
    ring: "outer",
  },
  {
    name: "MySQL",
    logo: "mysql/mysql-original.svg",
    angle: 270,
    ring: "outer",
  },
  {
    name: "React Native",
    logo: "react/react-original.svg",
    angle: 45,
    ring: "middle",
  },
  {
    name: "MongoDB",
    logo: "mongodb/mongodb-original.svg",
    angle: 225,
    ring: "middle",
  },
  {
    name: "JavaScript",
    logo: "javascript/javascript-original.svg",
    angle: 135,
    ring: "inner",
  },
  { name: "Git", logo: "git/git-original.svg", angle: 315, ring: "inner" },
];

const cdn = "https://cdn.jsdelivr.net/gh/devicons/devicon/icons/";

function Orbit({ ring, items, duration, reverse }) {
  return (
    <div
      className={`orbit-track ${ring} ${reverse ? "reverse" : ""}`}
      style={{ "--duration": `${duration}s` }}>
      {items.map((tech) => (
        <div
          className="orbit-position"
          key={tech.name}
          style={{
            "--angle": `${tech.angle}deg`,
            "--counter-angle": `${-tech.angle}deg`,
          }}>
          <div className="tech-card">
            <img src={`${cdn}${tech.logo}`} alt={tech.name} />
            <span>{tech.name}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function DeveloperIdentity() {
  return (
    <main className="portfolio-home">
      {/* NAVIGATION */}
      <nav className="portfolio-nav">
        <a href="#home" className="nav-logo">
          HM<span>.</span>
        </a>

        <div className="nav-menu">
          <a href="#home">Home</a>
          <a href="#about">About</a>
          <a href="#skills">Skills</a>
          <a href="#projects">Projects</a>
          <a href="#certificates">Certificates</a>
          <a href="#contact">Contact</a>
        </div>

        <a
          href="https://github.com/hariniharini5456-jpg"
          target="_blank"
          rel="noreferrer"
          className="nav-github">
          GitHub ↗
        </a>
      </nav>

      {/* HERO */}
      <section className="identity-hero" id="home">
        {/* LEFT IDENTITY */}
        <div className="identity-left">
          <span className="portfolio-tag">PORTFOLIO / 2026</span>

          <h1>
            HARINI <span>M.</span>
          </h1>

          <div className="identity-role">FULL STACK DEVELOPER</div>

          <div className="identity-divider" />

          <p className="identity-label">PROFESSIONAL DOMAINS</p>

          <div className="domain-list">
            <span>Web Application Development</span>
            <span>Mobile Application Development</span>
            <span>ERP & Business Solutions</span>
            <span>Full Stack Development</span>
          </div>

          <a
            href="mailto:hariniharini5456@gmail.com"
            className="identity-email">
            ✉ hariniharini5456@gmail.com
          </a>

          <div className="identity-buttons">
            <a href="#projects" className="identity-primary">
              Explore Projects ↗
            </a>

            <a
              href="https://github.com/hariniharini5456-jpg"
              target="_blank"
              rel="noreferrer"
              className="identity-secondary">
              GitHub Profile
            </a>
          </div>

          <div className="identity-location">
            <span className="location-dot" />
            COIMBATORE, INDIA
          </div>
        </div>

        {/* RIGHT 3D UNIVERSE */}
        <div className="identity-right">
          <div className="universe-heading">
            <span>MY TECHNOLOGY UNIVERSE</span>
            <span>01 — 08</span>
          </div>

          <div className="identity-universe">
            <div className="orbit-circle outer-circle" />
            <div className="orbit-circle middle-circle" />
            <div className="orbit-circle inner-circle" />

            {["outer", "middle", "inner"].map((ring) => (
              <Orbit
                key={ring}
                ring={ring}
                items={technologies.filter((t) => t.ring === ring)}
                duration={ring === "outer" ? 38 : ring === "middle" ? 29 : 22}
                reverse={ring === "middle"}
              />
            ))}

            {/* YOUR REAL PHOTO */}
            <div className="identity-photo">
              <div className="photo-glow" />
              <img
                src="/images/harini.jpeg"
                alt="Harini M - Full Stack Developer"
              />
            </div>

            <div className="identity-welcome">
              <span className="welcome-dot" />
              &lt; Welcome to my digital space /&gt;
            </div>

            <div className="universe-spark spark-one">✦</div>
            <div className="universe-spark spark-two">✧</div>
            <div className="universe-spark spark-three">✦</div>
          </div>

          <div className="universe-footer">
            <span>BUILDING WITH TECHNOLOGY</span>
            <span>DRAG YOUR IMAGINATION ↗</span>
          </div>
        </div>
      </section>

      <div className="hero-bottom">
        <span>SCROLL TO EXPLORE</span>
        <div />
        <span>DESIGNED & DEVELOPED BY HARINI</span>
      </div>
    </main>
  );
}
