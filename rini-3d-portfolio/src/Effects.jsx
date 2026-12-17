import { useEffect, useRef } from "react";

const css = `
.p{background:linear-gradient(160deg,#020b24,#0a2a6b 50%,#041238);color:#eaf2ff}
.p nav{background:#020b24ee}
.p nav a,.p footer a{color:#7dc4ff}
.p h1,.p h2{color:#8fd0ff;text-shadow:0 1px 0 #3b82f6,0 2px 0 #2563eb,0 3px 0 #1d4ed8,0 4px 0 #1e3a8a,0 12px 24px #000a}
.p .btn{background:linear-gradient(180deg,#3b9bff,#1d4ed8);box-shadow:0 5px 0 #0b2a75}
.p .btn:active{translate:0 4px;box-shadow:0 1px 0 #0b2a75}
.p .path{border-color:#60a5fa88}
.p .me{background:#1d4ed8;border-color:#7dc4ff;box-shadow:0 0 70px #3b9bffaa}
.p .glass{background:#ffffff12;border-left-color:#60a5fa}
.p .intern{background:linear-gradient(135deg,#1d4ed8,#0b1f5c);box-shadow:0 0 55px #3b9bff77}
.p .course,.p .skill,.p .pc{background:#eef6ff;color:#0b1f4d}
.p .course{border-color:#60a5fa;box-shadow:0 0 60px #3b9bff88}
.p .course h3{color:#1d4ed8}
.p .skill small{color:#47618f}
.p .shot{background:linear-gradient(135deg,#0b2a75,#3b9bff)}
.p .tags span{background:#d6e8ff;color:#123a8c}
.p header,.p section,.p footer{position:relative;z-index:1}
.p h1{animation:flip 1.2s ease-out both}
@keyframes flip{from{transform:perspective(600px) rotateX(90deg);opacity:0}}
.stars{position:fixed;inset:0;pointer-events:none;z-index:0}
.scene{position:fixed;right:18px;bottom:24px;width:54px;height:54px;perspective:400px;z-index:5;pointer-events:none}
.cube{width:100%;height:100%;position:relative;transform-style:preserve-3d;animation:turn 9s linear infinite}
.cube b{position:absolute;inset:0;display:grid;place-items:center;font-size:11px;color:#fff;background:#2563ebcc;border:1px solid #9ed0ff}
@keyframes turn{to{transform:rotateX(360deg) rotateY(360deg)}}
@media(prefers-reduced-motion:reduce){.p h1,.cube{animation:none}}
`;

export default function Effects() {
  const canvas = useRef(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const c = canvas.current;
    const ctx = c.getContext("2d");
    const dots = Array.from({ length: 120 }, () => ({
      x: Math.random() - 0.5,
      y: Math.random() - 0.5,
      z: Math.random(),
    }));
    let frame;

    const draw = () => {
      c.width = window.innerWidth;
      c.height = window.innerHeight;
      ctx.fillStyle = "#9ed0ff";
      dots.forEach((d) => {
        d.z -= 0.002;
        if (d.z <= 0.05) d.z = 1;
        ctx.beginPath();
        ctx.arc(
          c.width / 2 + (d.x / d.z) * c.width * 0.5,
          c.height / 2 + (d.y / d.z) * c.height * 0.5,
          (1 - d.z) * 2.5,
          0,
          7,
        );
        ctx.fill();
      });
      frame = requestAnimationFrame(draw);
    };
    draw();

    const seen = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.animate(
            [
              {
                opacity: 0,
                transform: "perspective(900px) rotateX(35deg) translateY(60px)",
              },
              { opacity: 1, transform: "none" },
            ],
            { duration: 900, easing: "ease-out" },
          );
          seen.unobserve(e.target);
        });
      },
      { threshold: 0.1 },
    );
    document.querySelectorAll(".p section").forEach((s) => seen.observe(s));

    const move = (e) => {
      const card = e.target.closest?.(".pc,.course,.intern,.glass");
      if (!card) return;
      const b = card.getBoundingClientRect();
      const x = (e.clientX - b.left) / b.width - 0.5;
      const y = (e.clientY - b.top) / b.height - 0.5;
      card.style.transform = `perspective(900px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg)`;
    };
    const leave = (e) => {
      const card = e.target.closest?.(".pc,.course,.intern,.glass");
      if (card && !card.contains(e.relatedTarget)) card.style.transform = "";
    };
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerout", leave);

    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerout", leave);
    };
  }, []);

  const faces = [
    "rotateY(0deg)",
    "rotateY(90deg)",
    "rotateY(180deg)",
    "rotateY(-90deg)",
    "rotateX(90deg)",
    "rotateX(-90deg)",
  ];
  return (
    <>
      <style>{css}</style>
      <canvas className="stars" ref={canvas} />
      <div className="scene">
        <div className="cube">
          {["React", "Node", "MySQL", "Python", "JS", "CSS"].map((t, i) => (
            <b key={t} style={{ transform: `${faces[i]} translateZ(27px)` }}>
              {t}
            </b>
          ))}
        </div>
      </div>
    </>
  );
}
