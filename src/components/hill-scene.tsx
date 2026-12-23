import type { ReactNode } from "react";

/* Original artwork for the landing page. Each strip is one tile shown three times and slid by one tile,
   so its left and right edges must meet. All shapes are fixed, so server and browser agree. */

const W = 1600;
const noise = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const n = (v: number) => Math.round(v);

/** A jagged skyline that ends at the height it starts. */
function ridge(seed: number, step: number, base: number, waves: readonly (readonly [number, number, number])[], jag: number) {
  const next = noise(seed);
  const points = Array.from({ length: W / step }, (_, i) => {
    const a = (i * step / W) * Math.PI * 2;
    return [i * step, n(base - waves.reduce((sum, [k, amp, phase]) => sum + amp * (1 - 2 * Math.abs(Math.sin((a * k + phase) / 2))), 0) + (next() - 0.5) * jag)] as const;
  });
  return [...points, [W, points[0]![1]] as const];
}
const line = (points: readonly (readonly [number, number])[]) => points.map(([x, y]) => `${x} ${y}`).join("L");

function Peaks() {
  const top = ridge(11, 16, 165, [[4, 58, 0.6], [7, 34, 2.1], [11, 16, 0.4]], 14);
  const next = noise(5);
  const snow = top.map(([x, y], i) => [x, n(y + Math.max(0, 172 - y) * (i % 2 ? 0.75 : 0.32) + (y < 172 ? next() * 9 : 0))] as const);
  const crests = top.filter(([, y], i) => i > 1 && i < top.length - 2 && y < 160 && y <= top[i - 1]![1] && y <= top[i + 1]![1]);
  return (
    <>
      <path d={`M${line(top)}V340H0Z`} fill="url(#hs-peak)" />
      <path d={`M${line(top)}L${line([...snow].reverse())}Z`} fill="var(--hs-snow)" />
      {crests.map(([x, y]) => (
        <path key={x} d={`M${x} ${y}l10 26-7 20 18 30-9 26 26 44 60 60h52L${x + 70} ${y + 104}l-22-34-16-34z`} fill="var(--hs-shade)" opacity=".28" />
      ))}
    </>
  );
}

/** `fine` marks detail that small screens leave out. */
const fine = (yes: boolean) => (yes ? "hs-fine" : undefined);

function Deodar({ x, y, h, className }: { x: number; y: number; h: number; className?: string }) {
  return <use className={className} href="#hs-deodar" transform={`translate(${n(x)} ${n(y)}) scale(${(h / 100).toFixed(2)})`} />;
}

function Hills() {
  const height = (x: number) => 95 - 42 * Math.sin((x / W) * Math.PI * 4) - 20 * Math.cos((x / W) * Math.PI * 6);
  const top = Array.from({ length: 81 }, (_, i) => [i * 20, n(height((i % 80) * 20))] as const);
  const next = noise(23);
  return (
    <>
      <path d={`M${line(top)}V260H0Z`} fill="url(#hs-hill)" />
      {[34, 58, 82, 106].map((d) => (
        <path key={d} d={`M${line(top.map(([x, y]) => [x, n(y + d + 7 * Math.sin((x / W) * Math.PI * 10 + d))] as const))}`} fill="none" stroke="var(--hs-terrace)" strokeWidth="6" opacity=".5" />
      ))}
      <g fill="var(--hs-forest)">
        {Array.from({ length: 80 }, (_, i) => { const x = 15 + next() * 1570; return <Deodar key={i} className={fine(i % 2 === 1)} x={x} y={height(x) + 6 + next() * 70} h={22 + next() * 24} />; })}
      </g>
    </>
  );
}

function House({ x, y, s, roof, wall = "var(--hs-wall)" }: { x: number; y: number; s: number; roof: string; wall?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-4 66h118v12H-4z" fill="var(--hs-stone)" />
      <path d="M4 24h102v44H4z" fill={wall} />
      <path d="M4 44h102v5H4z" fill="#6b4a2f" />
      <path d="M-8 26 16 0h78l24 26z" fill={roof} />
      <path d="M-8 26h126v4H-8z" fill="#000" opacity=".25" />
      <path d="M14 0h6L-2 26h-6zM54 0h3l2 26h-4z" fill="#fff" opacity=".18" />
      <g fill="var(--hs-window)"><path d="M14 32h14v10H14zM40 32h14v10H40zM66 32h14v10H66zM88 32h12v10H88zM14 52h14v11H14zM66 52h14v11H66z" /></g>
      <path d="M42 51h13v17H42z" fill="#5a3b25" />
      <path d="M4 46h102M12 46v-6M30 46v-6M58 46v-6M84 46v-6M102 46v-6M4 40h102" stroke="#4b3322" strokeWidth="1.5" />
    </g>
  );
}

function Village() {
  const height = (x: number) => 92 + 46 * Math.cos((x / W) * Math.PI * 4) - 14 * Math.sin((x / W) * Math.PI * 6);
  const top = Array.from({ length: 81 }, (_, i) => [i * 20, n(height((i % 80) * 20))] as const);
  const next = noise(41);
  return (
    <>
      <g fill="var(--hs-deodar)">
        {([[330, 120], [368, 88], [560, 76], [596, 112], [1130, 124], [1168, 96], [1430, 108], [1392, 82]] as const).map(([x, h]) => <Deodar key={x} x={x} y={height(x) + 14} h={h} />)}
      </g>
      <path d={`M${line(top)}V230H0Z`} fill="url(#hs-field)" />
      {[18, 38, 60, 84, 110].map((d, i) => (
        <g key={d} fill="none">
          <path d={`M${line(top.map(([x, y]) => [x, n(y + d)] as const))}`} stroke="var(--hs-crop)" strokeWidth={9 + i} opacity=".85" />
          <path d={`M${line(top.map(([x, y]) => [x, n(y + d + 7 + i / 2)] as const))}`} stroke="var(--hs-bank)" strokeWidth="4" />
        </g>
      ))}
      <House x={415} y={-2} s={0.95} roof="#b5532f" />
      <House x={1215} y={0} s={1.05} roof="#3f7fa6" />
      <House x={1310} y={52} s={0.8} roof="#a8452c" wall="#d8c39a" />
      <g fill="var(--hs-bush)">
        {Array.from({ length: 46 }, (_, i) => { const x = 20 + next() * 1560, r = 9 + next() * 15; return <circle key={i} className={fine(i % 2 === 1)} cx={n(x)} cy={n(height(x) + 26 + next() * 120)} r={n(r)} />; })}
      </g>
      <g fill="var(--hs-deodar)">
        {([[70, 130], [250, 104], [700, 134], [742, 100], [1040, 118], [1520, 140]] as const).map(([x, h]) => <Deodar key={x} x={x} y={height(x) + 78} h={h} />)}
      </g>
    </>
  );
}

function Roadside() {
  const next = noise(77);
  return (
    <>
      <path d="M0 40H1600V64H0z" fill="var(--hs-verge)" />
      {Array.from({ length: 90 }, (_, i) => { const x = n(8 + next() * 1580); return <path key={i} className={fine(i % 3 > 0)} d={`M${x} 46l3-${n(8 + next() * 9)} 3 ${n(8 + next() * 4)} 4-10 2 12z`} fill="var(--hs-bush)" />; })}
      {Array.from({ length: 16 }, (_, i) => <path key={i} d={`M${i * 100 + 46} 22h8v30h-8z`} fill="var(--hs-post)" />)}
      <path d="M0 18h1600v15H0z" fill="var(--hs-rail)" />
      <path d="M0 24h1600v3H0z" fill="#000" opacity=".28" /><path d="M0 18h1600v2.5H0z" fill="#fff" opacity=".6" />
      {/* Painted kilometre stone */}
      <path d="M842 56V24q0-12 13-12t13 12v32z" fill="#f6f3e8" /><path d="M842 27v-3q0-12 13-12t13 12v3z" fill="#e9b52b" />
    </>
  );
}

function Bushes() {
  const next = noise(97);
  return (
    <>
      <path d="M0 88Q200 78 400 88T800 88T1200 88T1600 88V110H0z" fill="var(--hs-front)" />
      {[90, 420, 690, 1090, 1370].map((x) => (
        <g key={x} fill="var(--hs-front)">
          {Array.from({ length: 13 }, (_, i) => <circle key={i} cx={n(x + (next() - 0.5) * 150)} cy={n(94 - next() * 34)} r={n(13 + next() * 14)} />)}
          <g className="hs-fine" fill="var(--hs-front-lit)">{Array.from({ length: 8 }, (_, i) => <circle key={i} cx={n(x + (next() - 0.5) * 110)} cy={n(76 - next() * 22)} r={n(6 + next() * 8)} />)}</g>
        </g>
      ))}
    </>
  );
}

function Clouds() {
  const cloud = (x: number, y: number, s: number) => (
    <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M12 92q-34-4-30-30 5-22 32-20 2-34 36-38 26-2 38 20 14-12 32-4 16 8 14 26 32-4 38 20 2 24-28 26z" fill="var(--hs-cloud)" />
      <path d="M12 92q-34-4-30-30 14 18 44 14 22 10 48-2 26 12 52 0 22 6 46-8 0 24-28 26z" fill="var(--hs-cloud-shade)" />
    </g>
  );
  return <>{[cloud(60, 130, 1), cloud(420, 40, 0.6), cloud(760, 150, 0.8), cloud(1120, 30, 1.25), cloud(1400, 170, 0.6)]}</>;
}

/** The drawing is sent once, and the other two tiles point at it. Phones need only two tiles. */
function Strip({ name, height, children }: { name: string; height: number; children: ReactNode }) {
  const box = `0 0 ${W} ${height}`;
  const id = `hs-${name}-tile`;
  return (
    <div className={`hs-strip hs-${name}`}>
      <svg viewBox={box}><g id={id}>{children}</g></svg>
      <svg viewBox={box}><use href={`#${id}`} /></svg>
      <svg viewBox={box} className="hs-wide"><use href={`#${id}`} /></svg>
    </div>
  );
}

type Hair = "bun" | "long" | "short" | "scarf" | "cap";
const PEOPLE: readonly (readonly [x: number, hair: Hair, cloth: string, skin: string])[] = [
  [62, "cap", "#e8e2d2", "#b97f58"], [178, "scarf", "#e08a1e", "#c68a60"], [222, "bun", "#a8323a", "#b97f58"],
  [276, "short", "#6f9a5f", "#a86f4a"], [318, "long", "#28705a", "#cf966c"], [372, "scarf", "#d4537f", "#c08058"],
  [414, "cap", "#7d6a55", "#a86f4a"], [468, "bun", "#8d2f3f", "#cf966c"], [510, "short", "#e4e8ea", "#b97f58"],
  [564, "long", "#2d7f86", "#c68a60"], [606, "scarf", "#7a4fa0", "#b97f58"],
];

function Person({ x, y = 130, hair, cloth, skin }: { x: number; y?: number; hair: Hair; cloth: string; skin: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {hair === "long" && <path d="M-11-4q-4 16-2 30h9q0-16 1-26z" fill="#1c1512" />}
      <path d="M-19 40q-1-24 15-26 18 0 20 26z" fill={cloth} />
      <path d="M-19 40q-1-24 15-26-8 10-6 26z" fill="#000" opacity=".2" />
      <path d="M-5 6h9v10q-5 4-9 0z" fill={skin} /><path d="M-5 9h9v3q-5 2-9 0z" fill="#000" opacity=".2" />
      <path d="M-9-2Q-9-12 1-12 9-12 9-4l3.6 5-3 1.4L9 7Q7 11.500 1 11.500-7 10-9 4z" fill={skin} />
      <path d="M4.500-3.500h4" stroke="#1c1512" strokeWidth="1.300" /><circle cx="6.300" cy="-.8" r="1.100" fill="#1c1512" /><path d="M6 6.300h3" stroke="#7c3a2c" strokeWidth="1.100" />
      {hair === "scarf"
        ? <path d="M-15 26Q-18-16 1-16q10 0 9 9-9-2-11 6-1 9 6 17-8 10-20 10z" fill={cloth} stroke="#0003" />
        : <path d="M-11 4Q-14-14 0-14.500q9.500 0 9.500 8Q3-9.500-1-4q-1 6-4 9-5 2-6-1z" fill={hair === "cap" ? "#6a6560" : "#1c1512"} />}
      {hair === "bun" && <circle cx="-12" cy="-1" r="5.500" fill="#1c1512" />}
      {hair === "cap" && <><path d="M-11-6-9.500-17Q1-20.500 9-16.500L10.500-7Q0-10-11-6z" fill="#8a8c86" /><path d="M-10.700-6.500-10-12Q1-15.500 9.800-12L10.500-7Q0-10-10.700-6.500z" fill="#b3262e" /><path d="M-10.300-9.500Q0-13 10.200-9.500" fill="none" stroke="#f1b632" strokeWidth="1.500" /></>}
    </g>
  );
}

function Wheel({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 262)`}>
      <circle r="37" fill="#15191a" /><circle r="31" fill="none" stroke="#2c3334" strokeWidth="3" />
      <g className="hs-wheel">
        <circle r="22" fill="#8c9697" /><circle r="22" fill="none" stroke="#4c5657" strokeWidth="3" />
        {[0, 60, 120, 180, 240, 300].map((a) => <g key={a} transform={`rotate(${a})`}><ellipse cy="-14.500" rx="4" ry="3" fill="#2a3132" /><circle cx="5.500" cy="-7.500" r="1.700" fill="#dfe5e5" /></g>)}
        <circle r="6.500" fill="#d3dada" /><circle r="3" fill="#5b6566" />
      </g>
    </g>
  );
}

const WINDOWS = [156, 252, 348, 444, 540];

function Bus() {
  return (
    <svg viewBox="0 0 860 304" className="hs-bus">
      <defs>
        <linearGradient id="hs-paint" x2="0" y2="1"><stop stopColor="#fffdf6" /><stop offset=".55" stopColor="#efece0" /><stop offset="1" stopColor="#d9d6c8" /></linearGradient>
        <linearGradient id="hs-green" x2="0" y2="1"><stop stopColor="#137a55" /><stop offset="1" stopColor="#07432f" /></linearGradient>
        <linearGradient id="hs-inside" x2="0" y2="1"><stop stopColor="var(--hs-inside-1)" /><stop offset="1" stopColor="var(--hs-inside-2)" /></linearGradient>
        <linearGradient id="hs-beam"><stop stopColor="#ffe9a8" stopOpacity=".75" /><stop offset="1" stopColor="#ffe9a8" stopOpacity="0" /></linearGradient>
        <clipPath id="hs-body"><path d="M36 60H688q28 0 36 24l19 92q5 16 5 32v42q0 12-12 12H30q-10 0-10-10V78q0-18 16-18z" /></clipPath>
        <clipPath id="hs-panes"><path d="M36 84h52v84H36zM640 84h60v84h-60z" />{WINDOWS.map((x) => <path key={x} d={`M${x} 84h88v84h-88z`} />)}</clipPath>
      </defs>
      <ellipse cx="390" cy="298" rx="385" ry="7" fill="#000" opacity=".38" />
      <path className="hs-beam" d="M742 222 860 190v110l-118-56z" fill="url(#hs-beam)" />
      <g className="hs-body">
        {/* Luggage under the roof rail */}
        <path d="M330 32q0-6 6-6h72q6 0 6 6v28h-84z" fill="#3a3f45" /><path d="M350 26v34M394 26v34" stroke="#1e2226" strokeWidth="4" />
        <path d="M422 30q0-7 7-7h58q7 0 7 7v30h-72z" fill="#b8622a" /><path d="M422 42h72M446 23v37M472 23v37" stroke="#7b3d17" strokeWidth="3" />
        <path d="M502 60q-4-28 26-30 34-2 32 30z" fill="#2d5f95" /><path d="M506 46q26-8 52 0" stroke="#183c63" strokeWidth="3" fill="none" />
        <path d="M118 60V30h466v30M118 44h466M196 30v30M274 30v30M352 30v30M430 30v30M508 30v30" stroke="#252b2d" strokeWidth="3.500" fill="none" />
        <g clipPath="url(#hs-body)">
          <path d="M0 50h780v220H0z" fill="url(#hs-paint)" />
          <path d="M20 60h720v7H20z" fill="#fff" /><path d="M20 67h720v3H20z" fill="#000" opacity=".12" />
          <path d="M28 78h676v96H28z" fill="#14191b" />
          <path d="M20 190h740v5H20z" fill="#e8a21c" /><path d="M20 199h740v14H20z" fill="#3c9a4c" /><path d="M20 217h740v50H20z" fill="url(#hs-green)" />
          <path d="M20 256h740v8H20z" fill="#000" opacity=".25" />
        </g>
        <path d="M36 84h52v84H36zM640 84h60v84h-60z" fill="url(#hs-inside)" />
        {WINDOWS.map((x) => <path key={x} d={`M${x} 84h88v84h-88z`} fill="url(#hs-inside)" />)}
        <g clipPath="url(#hs-panes)">
          {[52, 160, 204, 258, 300, 354, 396, 450, 492, 546, 588].map((x) => <path key={x} d={`M${x - 8} 168v-34q0-7 7-7h6q6 0 6 7v34z`} fill="#2f6f8f" />)}
          {PEOPLE.map(([x, hair, cloth, skin]) => <Person key={x} x={x} hair={hair} cloth={cloth} skin={skin} />)}
          {/* Driver, both hands on the wheel */}
          <Person x={660} y={128} hair="cap" cloth="#a99a6c" skin="#b97f58" />
          <path d="M660 152q14 8 28 1" stroke="#a99a6c" strokeWidth="8" strokeLinecap="round" fill="none" /><circle cx="689" cy="152" r="4" fill="#b97f58" />
          <path d="m685 166 9-28" stroke="#0c0f10" strokeWidth="4" strokeLinecap="round" />
          <path d="M28 105h680" stroke="#14191b" strokeWidth="4" />
          <g fill="#fff" opacity=".13">{[40, 170, 266, 362, 458, 554, 646].map((x) => <path key={x} d={`M${x + 26} 80h20l-34 92h-20z`} />)}</g>
        </g>
        {/* Rear door */}
        <path d="M96 82h52v174H96z" fill="url(#hs-paint)" stroke="#8f8f84" strokeWidth="1.500" /><path d="M102 88h40v78h-40z" fill="url(#hs-inside)" /><path d="M122 88v78" stroke="#14191b" strokeWidth="3" />
        <path d="M97 190h50v5H97z" fill="#e8a21c" /><path d="M97 199h50v14H97z" fill="#3c9a4c" /><path d="M97 217h50v38H97z" fill="url(#hs-green)" /><path d="M136 180h7v3h-7z" fill="#333" />
        {/* Driver's door, seams and side lamps */}
        <path d="M636 176v66M704 176v44M636 176h68" stroke="#000" strokeOpacity=".28" strokeWidth="1.500" fill="none" /><path d="M644 181h9v3h-9z" fill="#333" />
        <path d="M252 217v39M348 217v39M444 217v39" stroke="#000" strokeOpacity=".25" /><g fill="#f29a2e"><path d="M60 226h9v5h-9zM300 226h9v5h-9zM540 226h9v5h-9z" /></g>
        <text x="392" y="250" textAnchor="middle" fill="#fff" fontSize="31" fontWeight="800" letterSpacing="9" style={{ fontFamily: "var(--font-display)" }}>HRTC</text>
        {/* Windscreen, mirror, lamps and bumper */}
        <path d="M708 82h13l19 88h-32z" fill="var(--hs-glass)" stroke="#14191b" strokeWidth="3" /><path d="m713 86 6 0 9 80h-8z" fill="#fff" opacity=".35" />
        <path d="M728 98q22-2 24 14" stroke="#14191b" strokeWidth="3.500" fill="none" /><rect x="746" y="110" width="12" height="28" rx="4" fill="#14191b" />
        <rect x="726" y="218" width="21" height="22" rx="5" fill="#20282a" /><circle cx="738" cy="229" r="7.500" fill="#fff2c2" />
        <path d="M720 246h34q3 0 3 4v9q0 5-5 5h-32z" fill="#23292b" /><path d="M16 246h26v16H20q-4 0-4-4z" fill="#23292b" /><path d="M18 200h6v22h-6z" fill="#c92f22" />
        {/* Wheel arches and mud flaps */}
        <path d="M156 264a49 49 0 0 1 98 0zM561 264a49 49 0 0 1 98 0z" fill="#0b1112" /><path d="M150 262h9v24h-9zM555 262h9v24h-9z" fill="#15191a" />
      </g>
      <Wheel x={205} /><Wheel x={610} />
    </svg>
  );
}

export function HillScene() {
  return (
    <>
      <svg width="0" height="0" className="absolute">
        <defs>
          <linearGradient id="hs-peak" x2="0" y2="1"><stop stopColor="var(--hs-peak-1)" /><stop offset="1" stopColor="var(--hs-peak-2)" /></linearGradient>
          <linearGradient id="hs-hill" x2="0" y2="1"><stop stopColor="var(--hs-hill-1)" /><stop offset="1" stopColor="var(--hs-hill-2)" /></linearGradient>
          <linearGradient id="hs-field" x2="0" y2="1"><stop stopColor="var(--hs-field-1)" /><stop offset="1" stopColor="var(--hs-field-2)" /></linearGradient>
          <path id="hs-deodar" d="M0-100 9-78 5-79 16-58 10-59 23-36 15-38 30-12 4-15V0H-4V-15L-30-12-15-38-23-36-10-59-16-58-5-79-9-78z" />
        </defs>
      </svg>
      <div className="hs-stars" />
      <div className="hs-sun" />
      <Strip name="clouds" height={300}><Clouds /></Strip>
      <Strip name="peaks" height={340}><Peaks /></Strip>
      <Strip name="hills" height={260}><Hills /></Strip>
      <Strip name="village" height={230}><Village /></Strip>
      <Strip name="rail" height={64}><Roadside /></Strip>
      <div className="hs-road"><div className="hs-dashes" /></div>
      <Bus />
      <Strip name="bushes" height={110}><Bushes /></Strip>
    </>
  );
}
