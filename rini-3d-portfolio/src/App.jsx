import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";

/* ───────────── CONFIG (edit these) ───────────── */
const GITHUB = "https://github.com/hariniharini5456-jpg";
const GH_USER = "hariniharini5456-jpg";
const LINKEDIN = "https://www.linkedin.com/in/harinim-durai/";
const EMAIL = "hariniharini5456@gmail.com";
const PHONE = "+91 95974 78053";
const PHONE_LINK = "+919597478053";
const LOCATION = "Coimbatore, Tamil Nadu, India";
const repo = (n) => `${GITHUB}/${n}`;
const ALL_REPOS = `${GITHUB}?tab=repositories`;
const GRADUATION = "Expected 2027"; // change to your real graduation year
// Optional: paste a Formspree endpoint (https://formspree.io/f/xxxx) to receive
// messages directly in your inbox. If empty, the form opens the visitor's mail app.
const FORM_ENDPOINT = "";

const ICON = "https://cdn.jsdelivr.net/gh/devicons/devicon@2.16.0/icons/";
const logo = {
  React: "react/react-original",
  "Node.js": "nodejs/nodejs-original",
  MySQL: "mysql/mysql-original",
  Python: "python/python-original",
  HTML: "html5/html5-original",
  CSS: "css3/css3-original",
  JavaScript: "javascript/javascript-original",
  Express: "express/express-original",
  Git: "git/git-original",
  GitHub: "github/github-original",
};
const ring = [
  "React",
  "Node.js",
  "MySQL",
  "Python",
  "HTML",
  "CSS",
  "JavaScript",
  "Git",
  "Express",
];
const MERN = ["React", "Node.js", "Express", "MySQL", "JavaScript", "CSS"];

const projects = [
  {
    title: "Harini Enterprises ERP",
    sub: "AI-powered multi-branch ERP",
    img: "images/harini-ai.png",
    tools: [...MERN, "Python"],
    demo: "https://harini-enterprises-erp-r36z.vercel.app/",
    repo: ALL_REPOS,
    problem:
      "A business with 16 shops and one warehouse was tracking stock, purchasing and production in separate places.",
    solution:
      "One ERP covering inventory, procurement, quality control and production, with an AI Assistant and AI Prediction for faster decisions.",
  },
  {
    title: "ProcureFlow SRM",
    sub: "Supplier relationship management",
    img: "images/srm.png",
    tools: MERN,
    demo: "https://srm-system-three.vercel.app/",
    repo: repo("srm-system"),
    problem:
      "Buying from suppliers involved many manual hand-offs between requests, quotes and orders.",
    solution:
      "The full procurement flow in one system: suppliers, requisitions, RFQ, quotations, purchase orders, quality control and goods receipt.",
  },
  {
    title: "StaffFlow",
    sub: "Employee and location management",
    img: "images/staffflow.png",
    tools: MERN,
    demo: "https://staffflow-harini5456.netlify.app/",
    repo: repo("StaffFlow"),
    problem:
      "Employee records and location details were hard to keep consistent and searchable.",
    solution:
      "A single dashboard that manages employee records along with country, state and district data.",
  },
  {
    title: "StationeryPro ERP",
    sub: "Stationery business management",
    img: "images/stationery.png",
    tools: MERN,
    demo: "https://stationerypro-erp.netlify.app/",
    repo: ALL_REPOS,
    problem:
      "A stationery shop needed faster billing and a reliable record of past invoices.",
    solution:
      "Admin login, dashboard, billing, invoice generation and invoice history in one app.",
  },
  {
    title: "MovieX",
    sub: "Online theatre booking system",
    img: "images/moviex.png",
    tools: ["HTML", "CSS", "JavaScript", "Python", "MySQL"],
    demo: "",
    repo: repo("Theatre-Booking-System"),
    problem:
      "Moviegoers needed a simple way to pick a show and reserve seats without queuing.",
    solution:
      "Registration, login, movie listings, seat booking and booking history.",
  },
];

const skillGroups = [
  {
    name: "Frontend",
    items: ["React", "JavaScript", "HTML", "CSS"],
    note: "Responsive, component-based interfaces",
  },
  {
    name: "Backend",
    items: ["Node.js", "Express"],
    note: "Server logic, REST APIs, authentication",
  },
  {
    name: "Databases",
    items: ["MySQL"],
    note: "Schema design, queries, relational workflows",
  },
  {
    name: "Languages",
    items: ["Python", "JavaScript"],
    note: "AI features, CGI scripting, application logic",
  },
  {
    name: "Tools",
    items: ["Git", "GitHub"],
    note: "Version control and deployment",
  },
];

const journey = [
  {
    when: "Foundation",
    title: "Started B.Sc. Computer Science",
    text: "Built core programming and database fundamentals at Government Arts and Science College for Women.",
  },
  {
    when: "Training",
    title: "Full Stack Web Development at TechVolt",
    text: "Learned HTML, CSS, JavaScript, Python and MySQL, then built MovieX, a theatre booking system.",
  },
  {
    when: "Building",
    title: "Moved to React, Node.js and Express",
    text: "Built StaffFlow, StationeryPro ERP and ProcureFlow SRM and deployed them live.",
  },
  {
    when: "November 2026",
    title: "Software Development Intern, Adhoc Softwares",
    text: "Worked on ERP development, role-based access and AI features, including the Harini Enterprises ERP.",
  },
  {
    when: "Next",
    title: "Junior developer role",
    text: "Looking for a team where I can keep learning and ship real products.",
  },
];

const contribs = [
  {
    repo: "hariniharini5456-jpg/hariniharini5456-jpg",
    url: repo("hariniharini5456-jpg"),
    lang: "",
    date: "Dec 17, 2026",
  },
  {
    repo: "hariniharini5456-jpg/srm-system",
    url: repo("srm-system"),
    lang: "JavaScript",
    date: "Dec 12, 2026",
  },
  {
    repo: "hariniharini5456-jpg/Theatre-Booking-System",
    url: repo("Theatre-Booking-System"),
    lang: "Python",
    date: "Dec 10, 2026",
  },
  {
    repo: "hariniharini5456-jpg/StaffFlow",
    url: repo("StaffFlow"),
    lang: "",
    date: "",
  },
];

// Four certificate cards. Put the image files in your public folder.
// Edit title / by / tags for cards 3 and 4 to match your real certificates.

const certs = [
  {
    title: "Full Stack Web Development",
    by: "TechVolt Software Pvt. Ltd., Coimbatore",
    img: "images/techvolt-certificate-cropped.jpg",
    tags: ["HTML", "CSS", "JavaScript", "Python", "MySQL"],
  },
  {
    title: "Youth Skilling & Livelihood Programme",
    by: "Accenture - Magic Bus",
    img: "images/accenture-magicbus-certificate.jpeg",

    tags: ["Professional Skills", "Career Readiness", "Digital Skills"],
  },
  {
    title: "Oracle AI Database Certified Foundation",
    by: "Oracle",
    img: "images/oracle-ai-database-certificate.jpg",
    tags: ["Oracle", "AI Database", "Database"],
  },
  {
    title: "Cyber Security Course",
    by: "iExplore Foundation",
    img: "images/iexplore-cybersecurity.png",
    tags: ["Cyber Security", "Online Safety", "Security Awareness"],
  },
];

/* ───────────── STYLES ───────────── */
const css = `
@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=Manrope:wght@400;500;600;700&display=swap');
:root{
  --black:#000;--ink:#0a0907;--panel:#12100c;--line:#3a3020;
  --gold:#d4af37;--champ:#f7e7ce;--gold2:#b8912a;--dim:#b9ab94;
  --metal:linear-gradient(135deg,#f7e7ce 0%,#d4af37 35%,#7a5f16 62%,#e9cf86 100%);
  --mx:50vw;--my:30vh;
}
*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth}
body{background:#000}
.p{font-family:'Manrope','Segoe UI',system-ui,sans-serif;background:#000;color:var(--champ);line-height:1.7;overflow-x:hidden;position:relative;min-height:100vh}
.p::before{content:"";position:fixed;inset:0;pointer-events:none;z-index:1;
  background:radial-gradient(520px circle at var(--mx) var(--my),#d4af3714,transparent 65%)}
canvas.fx{position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none}
.p>*:not(canvas):not(nav):not(.prog){position:relative;z-index:2}
a{color:inherit}
h1,h2,h3{font-family:'Cormorant Garamond',Georgia,serif;font-weight:600;line-height:1.15}
:focus-visible{outline:2px solid var(--gold);outline-offset:3px}

nav{position:sticky;top:0;z-index:20;display:flex;gap:6px;justify-content:center;flex-wrap:wrap;padding:12px 10px;
  background:#000000cc;backdrop-filter:blur(14px);border-bottom:1px solid var(--line)}
nav a{text-decoration:none;font-size:.82rem;font-weight:600;color:var(--dim);padding:6px 12px;border-radius:30px;transition:.25s}
nav a:hover{color:#000;background:var(--metal)}

section,header{max-width:1120px;margin:auto;padding:90px 20px;scroll-margin-top:50px}
.head{display:flex;align-items:baseline;gap:18px;margin-bottom:12px}
.num{font-family:'Cormorant Garamond',serif;font-size:3.4rem;font-weight:700;background:var(--metal);-webkit-background-clip:text;background-clip:text;color:transparent;line-height:1}
h2{font-size:clamp(2rem,5vw,3rem);color:var(--champ)}
.lead{color:var(--dim);max-width:60ch;margin-bottom:38px}
.rule{height:1px;background:linear-gradient(90deg,var(--gold),transparent);margin-bottom:30px;max-width:420px}

.btn{display:inline-block;margin:6px 8px 6px 0;padding:11px 24px;border-radius:40px;font-weight:700;font-size:.9rem;text-decoration:none;
  color:#120d00;background:var(--metal);background-size:200% 200%;box-shadow:0 8px 26px #d4af3733;transition:.3s;border:0;cursor:pointer;font-family:inherit}
.btn:hover{background-position:100% 100%;transform:translateY(-2px);box-shadow:0 12px 34px #d4af3766}
.btn.ghost{background:transparent;color:var(--champ);border:1px solid var(--gold);box-shadow:none}
.btn.ghost:hover{background:#d4af3722}

/* HERO */
header{min-height:92vh;display:grid;grid-template-columns:1fr 1fr;gap:20px;align-items:center;padding-top:50px}
header h1{font-size:clamp(2.8rem,7vw,5.2rem);margin-bottom:14px;perspective:700px}
header .role{font-size:1.1rem;color:var(--champ);margin-bottom:8px}
header .sub{color:var(--dim);max-width:46ch;margin-bottom:26px}
.scene{perspective:1100px;width:100%;aspect-ratio:1;max-width:560px;margin:auto;position:relative}
.stage{position:absolute;inset:0;transform-style:preserve-3d;will-change:transform}
.floor{position:absolute;left:50%;top:50%;width:80%;height:80%;translate:-50% -50%;border-radius:50%;
  transform:translateY(46%) rotateX(78deg);background:radial-gradient(circle,#d4af3744,#d4af3711 50%,transparent 70%);transform-style:preserve-3d}
.halo{position:absolute;left:50%;top:50%;border-radius:50%;border:1px solid #d4af3766;transform-style:preserve-3d;translate:-50% -50%}
.halo.a{width:64%;height:64%;transform:rotateX(72deg);animation:spinz 16s linear infinite;box-shadow:0 0 24px #d4af3722,inset 0 0 24px #d4af3722}
.halo.b{width:92%;height:92%;transform:rotateX(72deg) rotateY(14deg);animation:spinz 28s linear infinite reverse;border-style:dashed}
@keyframes spinz{to{rotate:360deg}}
.me{position:absolute;left:50%;top:50%;width:38%;aspect-ratio:1;translate:-50% -50%;border-radius:50%;overflow:hidden;
  background:#1a1407;display:grid;place-items:center;font-family:'Cormorant Garamond',serif;font-size:3.4rem;color:var(--gold);
  border:3px solid transparent;background-clip:padding-box;box-shadow:0 0 0 3px var(--gold),0 0 70px #d4af3777,0 30px 60px #000;
  transform:translateZ(40px);animation:bob 5s ease-in-out infinite}
.me img{width:100%;height:100%;object-fit:cover}
@keyframes bob{50%{translate:-50% calc(-50% - 10px)}}
.chip{position:absolute;left:50%;top:50%;width:54px;height:54px;border-radius:14px;display:grid;place-items:center;
  background:linear-gradient(145deg,#fff7e6,#e9d3a0);box-shadow:0 14px 26px #000a,inset 0 1px 0 #fff;will-change:transform}
.chip img{width:30px}
.cube{position:absolute;transform-style:preserve-3d;animation:cube 14s linear infinite;width:var(--s);height:var(--s)}
.cube i{position:absolute;inset:0;border:1px solid #fff5;background:linear-gradient(135deg,#f7e7ce,#d4af37 40%,#6b5314 72%,#c9a24a);opacity:.8;
  box-shadow:inset 0 0 18px #0008}
.cube i:nth-child(1){transform:translateZ(calc(var(--s)/2))}
.cube i:nth-child(2){transform:rotateY(180deg) translateZ(calc(var(--s)/2));filter:brightness(.6)}
.cube i:nth-child(3){transform:rotateY(90deg) translateZ(calc(var(--s)/2));filter:brightness(.8)}
.cube i:nth-child(4){transform:rotateY(-90deg) translateZ(calc(var(--s)/2));filter:brightness(.7)}
.cube i:nth-child(5){transform:rotateX(90deg) translateZ(calc(var(--s)/2));filter:brightness(1.15)}
.cube i:nth-child(6){transform:rotateX(-90deg) translateZ(calc(var(--s)/2));filter:brightness(.5)}
@keyframes cube{to{transform:rotateX(360deg) rotateY(360deg)}}

/* generic cards with 3D tilt and glare */
.tilt{transform-style:preserve-3d;transition:transform .15s ease-out,box-shadow .3s;will-change:transform;position:relative;
  background:linear-gradient(160deg,#17130b,#0b0905);border:1px solid var(--line);border-radius:20px;padding:26px;
  box-shadow:0 18px 40px #000a}
.tilt::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .3s;
  background:radial-gradient(260px circle at var(--gx,50%) var(--gy,50%),#f7e7ce2e,transparent 60%)}
.tilt:hover{border-color:var(--gold);box-shadow:0 26px 60px #000,0 0 40px #d4af3722}
.tilt:hover::after{opacity:1}
.tilt h3{font-size:1.5rem;color:var(--champ);margin-bottom:6px}

.glass p{margin-bottom:14px;color:#e8dcc6}
.about{display:grid;grid-template-columns:1.4fr 1fr;gap:26px}
.facts{display:grid;gap:12px;align-content:start}
.fact{padding:14px 18px;border-left:2px solid var(--gold);background:#d4af3710;border-radius:0 12px 12px 0}
.fact b{display:block;color:var(--gold);font-size:.82rem;font-weight:600}
.fact span{font-size:.95rem}

.sgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:20px}
.slogos{display:flex;gap:10px;flex-wrap:wrap;margin:14px 0}
.slogos span{display:flex;align-items:center;gap:8px;background:#d4af3714;border:1px solid var(--line);border-radius:30px;padding:5px 12px 5px 8px;font-size:.82rem}
.slogos img{width:20px;height:20px}
.tilt p.d{color:var(--dim);font-size:.92rem}

.pgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:26px}
.shot{height:190px;border-radius:12px;overflow:hidden;background:linear-gradient(135deg,#2a210d,#7a5f16);display:grid;place-items:center;
  font-family:'Cormorant Garamond',serif;font-size:1.8rem;color:var(--champ);margin-bottom:16px;transform:translateZ(30px);border:1px solid var(--line)}
.shot img{width:100%;height:100%;object-fit:cover;object-position:top}
.pc small{color:var(--gold);font-weight:600}
.pc h4{font-size:.8rem;color:var(--gold);margin:12px 0 2px;font-weight:700}
.pc p{font-size:.92rem;color:#e0d4bc}
.tags{display:flex;flex-wrap:wrap;gap:6px;margin:14px 0}
.tags span{background:#d4af3718;border:1px solid #d4af3744;color:var(--champ);border-radius:20px;padding:1px 11px;font-size:.74rem}

.split{display:grid;grid-template-columns:1.1fr 1fr;gap:30px;align-items:center}
.split ul{margin:12px 0 0 20px;color:#e8dcc6}
.split li{margin-bottom:5px}
.meta{color:var(--gold);font-weight:600;margin-bottom:10px}
.cert{width:100%;border-radius:14px;border:2px solid var(--gold);box-shadow:0 0 50px #d4af3733;display:block}
.empty{min-height:230px;border:1px dashed var(--gold2);border-radius:14px;display:grid;place-items:center;text-align:center;padding:14px;color:var(--dim)}
.certbox{display:grid;gap:8px}
.certbox figcaption{font-size:.82rem;color:var(--dim);text-align:center}

.edu{display:grid;grid-template-columns:auto 1fr;gap:26px;align-items:center}
.seal{width:92px;height:92px;border-radius:50%;background:var(--metal);display:grid;place-items:center;color:#120d00;font-family:'Cormorant Garamond',serif;font-weight:700;font-size:1.5rem;box-shadow:0 0 40px #d4af3766}

.cgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:26px}
.ach{margin-top:26px;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px}
.ach div{padding:16px 18px;border:1px solid var(--line);border-radius:14px;background:#d4af3710}
.ach b{display:block;font-family:'Cormorant Garamond',serif;font-size:1.9rem;color:var(--gold);line-height:1.1}

.tl{position:relative;margin-left:14px;padding-left:34px;border-left:1px solid var(--gold2)}
.tl .step{position:relative;margin-bottom:26px}
.tl .step::before{content:"";position:absolute;left:-41px;top:8px;width:13px;height:13px;border-radius:50%;background:var(--metal);box-shadow:0 0 16px var(--gold)}
.tl small{color:var(--gold);font-weight:700}
.tl h3{font-size:1.4rem}
.tl p{color:var(--dim);font-size:.94rem}

.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:16px;margin-bottom:24px}
.stats div{text-align:center;padding:20px 10px;border:1px solid var(--line);border-radius:16px;background:#d4af3710}
.stats b{display:block;font-family:'Cormorant Garamond',serif;font-size:2.4rem;color:var(--gold);line-height:1}
.repos{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;margin-bottom:22px}
.repos a{text-decoration:none;display:block}
.repos small{color:var(--dim)}

.contact{display:grid;grid-template-columns:1fr 1.2fr;gap:30px}
.links a{display:block;text-decoration:none;padding:14px 18px;margin-bottom:12px;border:1px solid var(--line);border-radius:14px;transition:.25s}
.links a:hover{border-color:var(--gold);background:#d4af3714;transform:translateX(6px)}
.links b{display:block;color:var(--gold);font-size:.8rem}
form{display:grid;gap:14px}
label{display:grid;gap:5px;font-size:.84rem;color:var(--dim);font-weight:600}
input,textarea{font:inherit;color:var(--champ);background:#000;border:1px solid var(--line);border-radius:12px;padding:12px 14px;transition:.25s}
input:focus,textarea:focus{outline:none;border-color:var(--gold);box-shadow:0 0 0 3px #d4af3733}
textarea{min-height:130px;resize:vertical}
.msg{font-size:.9rem;color:var(--gold)}
footer{text-align:center;padding:40px 16px;color:var(--dim);border-top:1px solid var(--line);font-size:.85rem}

.rv{opacity:0;translate:0 26px;transition:opacity .8s ease,translate .8s ease}
.rv.in{opacity:1;translate:none}

@media(max-width:860px){
  header{grid-template-columns:1fr;text-align:center;padding-top:30px}
  header .sub{margin-inline:auto}
  .about,.split,.contact{grid-template-columns:1fr}
  .edu{grid-template-columns:1fr;text-align:center}.seal{margin:auto}
  .scene{max-width:380px}.chip{width:42px;height:42px;border-radius:11px}.chip img{width:24px}
  .num{font-size:2.6rem}
}
.p::after{content:"";position:fixed;inset:0;pointer-events:none;z-index:0;
  background-image:linear-gradient(#d4af3709 1px,transparent 1px),linear-gradient(90deg,#d4af3709 1px,transparent 1px);
  background-size:56px 56px;-webkit-mask-image:radial-gradient(ellipse at 50% 30%,#000 25%,transparent 80%);mask-image:radial-gradient(ellipse at 50% 30%,#000 25%,transparent 80%)}
.prog{position:fixed;top:0;left:0;height:2px;width:0;background:var(--metal);z-index:40}
.l{display:inline-block;background:var(--metal);-webkit-background-clip:text;background-clip:text;color:transparent;transform-origin:50% 100%;
  animation:letter 1.1s cubic-bezier(.2,.8,.2,1) both}
@keyframes letter{from{opacity:0;transform:rotateX(-90deg) translateZ(-60px)}}
.ccard{display:flex;flex-direction:column;gap:10px}
.ccard h3{font-size:1.3rem}
.ccard .cert{cursor:zoom-in;transition:transform .3s}
.ccard .cert:hover{transform:scale(1.02)}
.lb{position:fixed;inset:0;z-index:60;background:#000d;backdrop-filter:blur(6px);display:grid;place-items:center;padding:24px;cursor:zoom-out}
.lb img{max-width:min(94vw,1000px);max-height:88vh;border-radius:12px;border:2px solid var(--gold)}
.contribs{list-style:none;display:grid;gap:12px;margin:8px 0 22px}
.contribs a{display:flex;gap:14px;align-items:center;justify-content:space-between;flex-wrap:wrap;text-decoration:none;padding:14px 18px;border:1px solid var(--line);border-radius:14px;background:#d4af3708;transition:.25s}
.contribs a:hover{border-color:var(--gold);background:#d4af3714;transform:translateX(6px)}
.contribs small{color:var(--dim)}
@media(prefers-reduced-motion:reduce){
  .l{animation:none}
  .halo,.cube,.me{animation:none}.rv{opacity:1;translate:none;transition:none}
}
`;

/* ───────────── BACKGROUND: subtle network graph with code glyphs ───────────── */
function Dust() {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c.getContext("2d");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const GLYPHS = ["{ }", "</>", "=>", "01", "SQL", "API"];
    const m = { x: -9999, y: -9999, px: 0, py: 0, tx: 0, ty: 0 };
    let w,
      h,
      pts = [],
      frame;
    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = innerWidth;
      h = innerHeight;
      c.width = w * dpr;
      c.height = h * dpr;
      c.style.width = w + "px";
      c.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = w < 700 ? 32 : Math.min(70, Math.floor((w * h) / 22000));
      pts = Array.from({ length: n }, (_, i) => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.25,
        vy: (Math.random() - 0.5) * 0.25,
        z: Math.random() * 0.8 + 0.2,
        g: i % 5 === 0 ? GLYPHS[(i / 5) % GLYPHS.length] : null,
      }));
    };
    size();
    const move = (e) => {
      m.x = e.clientX;
      m.y = e.clientY;
      m.tx = e.clientX / w - 0.5;
      m.ty = e.clientY / h - 0.5;
    };
    const leave = () => {
      m.x = m.y = -9999;
    };
    addEventListener("resize", size);
    addEventListener("mousemove", move);
    document.addEventListener("mouseleave", leave);
    const draw = () => {
      m.px += (m.tx - m.px) * 0.05;
      m.py += (m.ty - m.py) * 0.05;
      ctx.clearRect(0, 0, w, h);
      pts.forEach((p) => {
        if (!still) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < -20) p.x = w + 20;
          if (p.x > w + 20) p.x = -20;
          if (p.y < -20) p.y = h + 20;
          if (p.y > h + 20) p.y = -20;
        }
        p.X = p.x + m.px * 36 * p.z;
        p.Y = p.y + m.py * 36 * p.z;
      });
      ctx.lineWidth = 1;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        for (let j = i + 1; j < pts.length; j++) {
          const b = pts[j];
          const d = Math.hypot(a.X - b.X, a.Y - b.Y);
          if (d < 140) {
            ctx.strokeStyle = `rgba(212,175,55,${(1 - d / 140) * 0.16})`;
            ctx.beginPath();
            ctx.moveTo(a.X, a.Y);
            ctx.lineTo(b.X, b.Y);
            ctx.stroke();
          }
        }
        const dm = Math.hypot(a.X - m.x, a.Y - m.y);
        if (dm < 190) {
          ctx.strokeStyle = `rgba(247,231,206,${(1 - dm / 190) * 0.3})`;
          ctx.beginPath();
          ctx.moveTo(a.X, a.Y);
          ctx.lineTo(m.x, m.y);
          ctx.stroke();
        }
      }
      ctx.textAlign = "center";
      ctx.font = "12px ui-monospace, Menlo, Consolas, monospace";
      pts.forEach((p) => {
        if (p.g) {
          ctx.fillStyle = `rgba(212,175,55,${0.18 + p.z * 0.17})`;
          ctx.fillText(p.g, p.X, p.Y);
        } else {
          ctx.fillStyle = `rgba(247,231,206,${0.15 + p.z * 0.3})`;
          ctx.beginPath();
          ctx.arc(p.X, p.Y, 0.9 + p.z * 1.2, 0, 6.283);
          ctx.fill();
        }
      });
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("resize", size);
      removeEventListener("mousemove", move);
      document.removeEventListener("mouseleave", leave);
    };
  }, []);
  return <canvas className="fx" ref={ref} aria-hidden="true" />;
}

/* ───────────── HERO: 3D scene, cinematic camera, mouse look ───────────── */
function Cube({ s, style }) {
  return (
    <div className="cube" style={{ "--s": s + "px", ...style }}>
      <i />
      <i />
      <i />
      <i />
      <i />
      <i />
    </div>
  );
}

function Scene() {
  const stage = useRef(null);
  const chips = useRef([]);
  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const m = { x: 0, y: 0, tx: 0, ty: 0 };
    const move = (e) => {
      m.tx = e.clientX / innerWidth - 0.5;
      m.ty = e.clientY / innerHeight - 0.5;
    };
    addEventListener("mousemove", move);
    let frame;
    const draw = (now) => {
      const t = still ? 0 : now / 1000;
      m.x += (m.tx - m.x) * 0.06;
      m.y += (m.ty - m.y) * 0.06;
      // cinematic camera: slow sway + dolly, blended with mouse look
      const ry = m.x * 26 + Math.sin(t * 0.35) * 9;
      const rx = -m.y * 18 + Math.cos(t * 0.28) * 5 - 4;
      const dolly = Math.sin(t * 0.2) * 40;
      if (stage.current)
        stage.current.style.transform = `translateY(${-Math.min(scrollY, 700) * 0.12}px) translateZ(${dolly - Math.min(scrollY, 700) * 0.1}px) rotateX(${rx + Math.min(scrollY, 700) * 0.012}deg) rotateY(${ry}deg)`;
      const box = stage.current ? stage.current.offsetWidth : 500;
      chips.current.forEach((el, i) => {
        if (!el) return;
        const a = (i / ring.length) * Math.PI * 2 + t * 0.45;
        const R = box * 0.42;
        const x = Math.cos(a) * R;
        const z = Math.sin(a) * R;
        const y = z * 0.32;
        el.style.transform = `translate(-50%,-50%) translate3d(${x}px,${y}px,${z}px) rotateY(${-ry * 0.6}deg)`;
        el.style.opacity = 0.55 + ((z / R + 1) / 2) * 0.45;
      });
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("mousemove", move);
    };
  }, []);
  return (
    <div className="scene">
      <div className="stage" ref={stage}>
        <div className="floor" />
        <div className="halo b" />
        <div className="halo a" />
        <div className="me">
          <Pic src="images/harini.webp" alt="Harini M" fallback="HM" />
        </div>
        {ring.map((n, i) => (
          <div className="chip" key={n} ref={(el) => (chips.current[i] = el)}>
            <img src={`${ICON}${logo[n]}.svg`} alt={n} />
          </div>
        ))}
        <Cube
          s={46}
          style={{ left: "10%", top: "16%", transform: "translateZ(120px)" }}
        />
        <Cube
          s={30}
          style={{
            right: "12%",
            top: "60%",
            animationDuration: "10s",
            transform: "translateZ(150px)",
          }}
        />
        <Cube
          s={22}
          style={{
            left: "70%",
            top: "8%",
            animationDuration: "18s",
            transform: "translateZ(-80px)",
          }}
        />
      </div>
    </div>
  );
}

/* ───────────── helpers ───────────── */
function Pic({ src, alt, fallback = null, className, onClick }) {
  const [bad, setBad] = useState(false);
  if (!src || bad) return fallback;
  return (
    <img
      className={className}
      src={`/${src}`}
      alt={alt}
      onClick={onClick}
      onError={() => setBad(true)}
    />
  );
}

function Reveal({ children, className = "", delay = 0 }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const io = new IntersectionObserver(
      ([e]) => e.isIntersecting && (el.classList.add("in"), io.disconnect()),
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      className={`rv ${className}`}
      style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

function Tilt({ children, className = "" }) {
  const ref = useRef(null);
  const move = (e) => {
    const el = ref.current;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    el.style.transform = `perspective(900px) rotateX(${(0.5 - py) * 10}deg) rotateY(${(px - 0.5) * 12}deg) translateZ(6px)`;
    el.style.setProperty("--gx", px * 100 + "%");
    el.style.setProperty("--gy", py * 100 + "%");
  };
  const leave = () => (ref.current.style.transform = "");
  return (
    <div
      ref={ref}
      className={`tilt ${className}`}
      onMouseMove={move}
      onMouseLeave={leave}>
      {children}
    </div>
  );
}

const Heading = ({ n, title, lead }) => (
  <Reveal>
    <div className="head">
      <span className="num">{n}</span>
      <h2>{title}</h2>
    </div>
    <div className="rule" />
    {lead && <p className="lead">{lead}</p>}
  </Reveal>
);

const Btn = ({ href, children, ghost }) => (
  <a
    className={`btn ${ghost ? "ghost" : ""}`}
    href={href}
    target="_blank"
    rel="noreferrer">
    {children}
  </a>
);

const Logos = ({ items }) => (
  <div className="slogos">
    {items.map((t) => (
      <span key={t}>
        <img src={`${ICON}${logo[t]}.svg`} alt="" />
        {t}
      </span>
    ))}
  </div>
);

/* ───────────── GitHub section (live data, graceful fallback) ───────────── */
function GitHubSection() {
  const [repos, setRepos] = useState(null);
  const [user, setUser] = useState(null);
  useEffect(() => {
    let off = false;
    (async () => {
      try {
        const [u, r] = await Promise.all([
          fetch(`https://api.github.com/users/${GH_USER}`).then((x) =>
            x.json(),
          ),
          fetch(
            `https://api.github.com/users/${GH_USER}/repos?sort=updated&per_page=6`,
          ).then((x) => x.json()),
        ]);
        if (!off && Array.isArray(r)) {
          setUser(u);
          setRepos(r);
        } else if (!off) setRepos([]);
      } catch {
        if (!off) setRepos([]);
      }
    })();
    return () => (off = true);
  }, []);
  const stars = repos
    ? repos.reduce((s, r) => s + (r.stargazers_count || 0), 0)
    : 0;
  return (
    <section id="github">
      <Heading
        n="09"
        title="GitHub and contributions"
        lead="My profile, recent repositories and development activity."
      />
      <Reveal>
        <div className="stats">
          <div>
            <b>{user ? user.public_repos : "5+"}</b>Public repositories
          </div>
          <div>
            <b>{user ? user.followers : "—"}</b>Followers
          </div>
          <div>
            <b>{repos ? stars : "—"}</b>Stars earned
          </div>
          <div>
            <b>5</b>Projects built
          </div>
        </div>
      </Reveal>
      <Reveal>
        <div className="repos">
          {repos && repos.length > 0
            ? repos.map((r) => (
                <a
                  key={r.id}
                  href={r.html_url}
                  target="_blank"
                  rel="noreferrer">
                  <Tilt>
                    <h3>{r.name}</h3>
                    <p
                      className="d"
                      style={{ color: "var(--dim)", fontSize: ".9rem" }}>
                      {r.description || "No description yet."}
                    </p>
                    <small>
                      {r.language || "Code"} · updated{" "}
                      {new Date(r.pushed_at).toLocaleDateString("en-GB", {
                        month: "short",
                        year: "numeric",
                      })}
                    </small>
                  </Tilt>
                </a>
              ))
            : projects.map((p) => (
                <a key={p.title} href={p.repo} target="_blank" rel="noreferrer">
                  <Tilt>
                    <h3>{p.title}</h3>
                    <p style={{ color: "var(--dim)", fontSize: ".9rem" }}>
                      {p.sub}
                    </p>
                  </Tilt>
                </a>
              ))}
        </div>
      </Reveal>
      <Reveal>
        <h3 style={{ marginBottom: 12 }}>Recent contributions</h3>
        <ul className="contribs">
          {contribs.map((c) => (
            <li key={c.repo}>
              <a href={c.url} target="_blank" rel="noreferrer">
                <span>
                  <b>{c.repo}</b>
                  {c.lang && <small> · {c.lang}</small>}
                </span>
                <small>{c.date ? `Contributed ${c.date}` : "Repository"}</small>
              </a>
            </li>
          ))}
        </ul>
        <Btn href={GITHUB}>Visit my GitHub</Btn>
      </Reveal>
    </section>
  );
}

/* ───────────── Contact form ───────────── */
function Contact() {
  const [f, setF] = useState({ name: "", email: "", message: "" });
  const [state, setState] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    if (FORM_ENDPOINT) {
      setState("Sending…");
      try {
        const r = await fetch(FORM_ENDPOINT, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(f),
        });
        if (!r.ok) throw new Error();
        setState("Message sent. Thank you, I will reply soon.");
        setF({ name: "", email: "", message: "" });
      } catch {
        setState("Could not send. Please email me directly.");
      }
    } else {
      const body = `${f.message}\n\nFrom: ${f.name} (${f.email})`;
      window.location.href = `mailto:${EMAIL}?subject=${encodeURIComponent("Portfolio message from " + f.name)}&body=${encodeURIComponent(body)}`;
      setState("Opening your email app…");
    }
  };
  return (
    <section id="contact">
      <Heading
        n="10"
        title="Contact me"
        lead="Open to junior developer roles. Send a message and I will reply."
      />
      <div className="contact">
        <Reveal className="links">
          <a href={`tel:${PHONE_LINK}`}>
            <b>Phone</b>
            {PHONE}
          </a>
          <a href={`mailto:${EMAIL}`}>
            <b>Email</b>
            {EMAIL}
          </a>
          <a href={LINKEDIN} target="_blank" rel="noreferrer">
            <b>LinkedIn</b>linkedin.com/in/harinim-durai
          </a>
          <a href={GITHUB} target="_blank" rel="noreferrer">
            <b>GitHub</b>
            {GH_USER}
          </a>
          <a
            href="https://www.google.com/maps/search/Coimbatore,+Tamil+Nadu,+India"
            target="_blank"
            rel="noreferrer">
            <b>Location</b>
            {LOCATION}
          </a>
        </Reveal>
        <Reveal>
          <Tilt>
            <form onSubmit={submit}>
              <label>
                Your name
                <input
                  required
                  value={f.name}
                  onChange={set("name")}
                  autoComplete="name"
                />
              </label>
              <label>
                Your email
                <input
                  required
                  type="email"
                  value={f.email}
                  onChange={set("email")}
                  autoComplete="email"
                />
              </label>
              <label>
                Message
                <textarea
                  required
                  value={f.message}
                  onChange={set("message")}
                />
              </label>
              <div>
                <button className="btn" type="submit">
                  Send message
                </button>
              </div>
              {state && (
                <p className="msg" role="status">
                  {state}
                </p>
              )}
            </form>
          </Tilt>
        </Reveal>
      </div>
    </section>
  );
}

function CertCard({ c }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [open]);
  return (
    <>
      <Tilt className="ccard">
        <h3>{c.title}</h3>
        <p className="meta">{c.by}</p>
        {c.tags.length > 0 && (
          <div className="tags">
            {c.tags.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
        )}
        <figure className="certbox">
          <Pic
            className="cert"
            src={c.img}
            alt={`${c.title} certificate`}
            onClick={() => setOpen(true)}
            fallback={
              <div className="empty">Add {c.img} to your public folder</div>
            }
          />
          <figcaption>Click to enlarge</figcaption>
        </figure>
      </Tilt>
      {open &&
        createPortal(
          <div
            className="lb"
            role="dialog"
            aria-label={c.title}
            onClick={() => setOpen(false)}>
            <img src={`/${c.img}`} alt={c.title} />
          </div>,
          document.body,
        )}
    </>
  );
}

/* ───────────── PAGE ───────────── */
export default function App() {
  const root = useRef(null);
  const bar = useRef(null);
  useEffect(() => {
    const move = (e) => {
      root.current?.style.setProperty("--mx", e.clientX + "px");
      root.current?.style.setProperty("--my", e.clientY + "px");
    };
    addEventListener("mousemove", move);
    const sc = () => {
      const d = document.documentElement;
      if (bar.current)
        bar.current.style.width =
          (scrollY / Math.max(1, d.scrollHeight - innerHeight)) * 100 + "%";
    };
    addEventListener("scroll", sc, { passive: true });
    sc();
    return () => {
      removeEventListener("mousemove", move);
      removeEventListener("scroll", sc);
    };
  }, []);

  return (
    <div className="p" ref={root}>
      <style>{css}</style>
      <Dust />
      <div className="prog" ref={bar} />

      <nav>
        <a href="#home">Home</a>
        <a href="#about">About</a>
        <a href="#skills">Skills</a>
        <a href="#projects">Projects</a>
        <a href="#internship">Internship</a>
        <a href="#education">Education</a>
        <a href="#certifications">Certifications</a>
        <a href="#journey">Journey</a>
        <a href="#github">GitHub</a>
        <a href="#contact">Contact</a>
      </nav>

      {/* 01 HERO */}
      <header id="home">
        <div>
          <p className="role">Full stack developer</p>
          <h1 aria-label="Harini M">
            {[..."Harini M"].map((ch, i) => (
              <span
                className="l"
                aria-hidden="true"
                key={i}
                style={{ animationDelay: `${i * 70}ms` }}>
                {ch === " " ? "\u00a0" : ch}
              </span>
            ))}
          </h1>
          <p className="sub">
            Final-year B.Sc. Computer Science student who turns business
            problems into working web applications with React, Node.js, Express
            and MySQL.
          </p>
          <a className="btn" href="/resume.jpg" download>
            Download resume
          </a>
          <Btn href={GITHUB} ghost>
            GitHub
          </Btn>
          <Btn href={LINKEDIN} ghost>
            LinkedIn
          </Btn>
        </div>
        <Scene />
      </header>

      {/* 02 ABOUT */}
      <section id="about">
        <Heading
          n="02"
          title="About me"
          lead="Who I am, where I study and what I am aiming for."
        />
        <div className="about">
          <Reveal>
            <Tilt className="glass">
              <p>
                I’m Harini M, a final-year B.Sc. Computer Science student at
                Government Arts and Science College for Women, Puliyakulam,
                Coimbatore. I enjoy turning everyday business problems into
                working web applications.
              </p>
              <p>
                My focus is full stack development with React, Node.js, Express
                and MySQL, along with Python. I have built ERP, procurement,
                employee management and booking systems.
              </p>
              <p>
                <b>Career objective:</b> a junior developer role where I can
                keep learning and contribute to real products.
              </p>
            </Tilt>
          </Reveal>
          <Reveal delay={120} className="facts">
            <div className="fact">
              <b>Education</b>
              <span>B.Sc. Computer Science, final year</span>
            </div>
            <div className="fact">
              <b>Strengths</b>
              <span>ERP systems, REST APIs, database design</span>
            </div>
            <div className="fact">
              <b>Experience</b>
              <span>Software Development Intern, Adhoc Softwares</span>
            </div>
            <div className="fact">
              <b>Location</b>
              <span>Coimbatore, Tamil Nadu</span>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 03 SKILLS */}
      <section id="skills">
        <Heading
          n="03"
          title="Technical skills"
          lead="The tools I use across the stack."
        />
        <div className="sgrid">
          {skillGroups.map((g, i) => (
            <Reveal key={g.name} delay={i * 80}>
              <Tilt>
                <h3>{g.name}</h3>
                <Logos items={g.items} />
                <p className="d">{g.note}</p>
              </Tilt>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 04 PROJECTS */}
      <section id="projects">
        <Heading
          n="04"
          title="Featured projects"
          lead="Five projects, each with the problem it solves and how."
        />
        <div className="pgrid">
          {projects.map((p, i) => (
            <Reveal key={p.title} delay={(i % 2) * 100}>
              <Tilt className="pc">
                <div className="shot">
                  <Pic
                    src={p.img}
                    alt={`${p.title} screen`}
                    fallback={p.title}
                  />
                </div>
                <h3>{p.title}</h3>
                <small>{p.sub}</small>
                <h4>Problem</h4>
                <p>{p.problem}</p>
                <h4>Solution</h4>
                <p>{p.solution}</p>
                <div className="tags">
                  {p.tools.map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
                {p.demo && <Btn href={p.demo}>Live demo</Btn>}
                <Btn href={p.repo} ghost>
                  Repository
                </Btn>
              </Tilt>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 05 INTERNSHIP */}
      <section id="internship">
        <Heading
          n="05"
          title="Internship experience"
          lead="Hands-on work on a real ERP product."
        />
        <Reveal>
          <Tilt>
            <div className="split">
              <div>
                <h3>Software Development Intern</h3>
                <p className="meta">
                  Adhoc Softwares Pvt. Ltd., Coimbatore · November 2026
                </p>
                <p>Responsibilities and contributions:</p>
                <ul>
                  <li>ERP development with React.js</li>
                  <li>Database workflows with Node.js, Express and MySQL</li>
                  <li>Authentication and role-based access</li>
                  <li>AI Assistant and AI Prediction features</li>
                </ul>
                <Logos items={["React", "Node.js", "Express", "MySQL"]} />
              </div>
              <figure className="certbox">
                <Pic
                  className="project-image"
                  src="images/harini-ai.png"
                  alt="Harini Enterprises ERP dashboard"
                  fallback={
                    <div className="empty">
                      Add harini-ai.png to your public/images folder
                    </div>
                  }
                />

                <figcaption>
                  Internship certificate, Adhoc Softwares Pvt. Ltd.
                </figcaption>
              </figure>
            </div>
          </Tilt>
        </Reveal>

        {/* TECHVOLT INTERNSHIP */}
        <Reveal>
          <Tilt>
            <div className="split">
              <div>
                <h3>Software Development Intern</h3>
                <p className="meta">TechVolt Software Pvt. Ltd., Coimbatore</p>

                <p>Internship experience:</p>
                <ul>
                  <li>Practical exposure to software development</li>
                  <li>Hands-on learning in web technologies</li>
                  <li>Worked on application development activities</li>
                </ul>

                <p className="meta" style={{ marginTop: "12px" }}>
                  Internship period: Add your actual dates
                </p>
              </div>

              <figure className="certbox">
                <Pic
                  className="cert"
                  src="images/techvolt-internship.jpg"
                  alt="TechVolt internship certificate"
                  fallback={
                    <div className="empty">
                      Add techvolt-internship.jpg to your public folder
                    </div>
                  }
                />
                <figcaption>
                  Internship certificate, TechVolt Software Pvt. Ltd.
                </figcaption>
              </figure>
            </div>
          </Tilt>
        </Reveal>
      </section>

      {/* 06 EDUCATION */}
      <section id="education">
        <Heading n="06" title="Education" />
        <Reveal>
          <Tilt>
            <div className="edu">
              <div className="seal">BSc</div>
              <div>
                <h3>B.Sc. Computer Science</h3>
                <p className="meta">
                  Government Arts and Science College for Women, Puliyakulam,
                  Coimbatore
                </p>
                <p style={{ color: "var(--dim)" }}>Graduation: {GRADUATION}</p>
              </div>
            </div>
          </Tilt>
        </Reveal>
      </section>

      {/* 07 CERTIFICATIONS */}
      <section id="certifications">
        <Heading
          n="07"
          title="Certifications and achievements"
          lead="Verified certificates and training."
        />
        <div className="cgrid">
          {certs.map((c, i) => (
            <Reveal key={c.title} delay={i * 90}>
              <CertCard c={c} />
            </Reveal>
          ))}
        </div>
        <Reveal>
          <div className="ach">
            <div>
              <b>5</b>Projects built
            </div>
            <div>
              <b>4</b>Projects deployed live
            </div>
            <div>
              <b>{certs.length}</b>Certificates earned
            </div>
          </div>
        </Reveal>
      </section>

      {/* 08 JOURNEY */}
      <section id="journey">
        <Heading
          n="08"
          title="Development journey"
          lead="How I went from fundamentals to full stack products."
        />
        <div className="tl">
          {journey.map((s, i) => (
            <Reveal key={s.title} delay={i * 70}>
              <div className="step">
                <small>{s.when}</small>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 09 GITHUB */}
      <GitHubSection />

      {/* 10 CONTACT */}
      <Contact />

      <footer>
        © {new Date().getFullYear()} Harini M · {LOCATION} · {PHONE}
      </footer>
    </div>
  );
}
